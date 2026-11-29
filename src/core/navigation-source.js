/**
 * Navigation source resolution (Phase 4 + Phase 5).
 *
 * Local configuration is mandatory-capable; remote endpoint is optional.
 * Data source priority (recommended by the batch planning):
 *
 * ```
 * Remote endpoint berhasil        → remote items
 * Remote endpoint gagal           → fallbackItems
 * Tidak ada fallback              → konfigurasi kosong + error yang dapat ditangani
 * ```
 *
 * When `items` and `endpoint` are used together: `endpoint` is the source of
 * truth when it succeeds; local `items` (and `fallbackItems`) act as the
 * local fallback when remote fails. See docs.
 *
 * Remote failure (request failed / HTTP error / invalid schema / timeout)
 * always resolves to fallback + `error`; it never throws and never crashes.
 *
 * No JavaScript is ever executed from endpoint data; responses are `JSON.parse`d
 * and validated against the NavItem schema. No credentials are stored.
 *
 * @module core/navigation-source
 */

import {
  NavbotError,
  NavbotFetchError,
  NavbotValidationError,
  validateNavigationConfig,
} from "./navigation-schema.js";
import { normalizeNavigation, tryNormalizeNavigation } from "./navigation-tree.js";

/** Default request timeout in ms. */
export const DEFAULT_TIMEOUT_MS = 5000;

/** Default in-memory cache TTL in ms. `0` disables caching. */
export const DEFAULT_CACHE_TTL_MS = 60000;

/** @returns {import("./navigation-schema.js").NavigationConfig} */
function emptyConfig() {
  return { version: 1, items: [] };
}

/**
 * In-memory cache. Memory-only; nothing persisted; stores only the last
 * validated normalized config per endpoint; never stores request/response
 * headers, credentials, or more entries than needed. @type {Map<string, { config: import("./navigation-schema.js").NavigationConfig, timestamp: number }>}
 */
const navigationCache = new Map();

/**
 * Clear the in-memory navigation cache (all endpoints, or one).
 * @param {string} [endpoint]
 */
export function clearNavigationCache(endpoint) {
  if (endpoint === undefined) navigationCache.clear();
  else navigationCache.delete(endpoint);
}

/**
 * Low-level remote fetcher (Phase 5). `GET` + JSON + timeout + AbortController
 * + schema validation + in-memory cache. Rejects with `NavbotFetchError` /
 * `NavbotValidationError`; callers (`resolveNavigation`) convert that to
 * fallback + error.
 *
 * @param {string} endpoint URL of the navigation endpoint.
 * @param {Object} [options]
 * @param {number} [options.timeoutMs=5000] Request timeout.
 * @param {number} [options.cacheTtlMs=60000] Cache TTL; `0` disables cache reads/writes.
 * @param {AbortSignal} [options.signal] Caller cancellation (e.g. unmount); combined with timeout.
 * @param {Record<string,string>} [options.headers] Extra request headers. Nothing is stored.
 * @param {typeof fetch} [options.fetchImpl] Fetch implementation (testing / custom transports).
 * @param {boolean} [options.bypassCache=false] Skip cache read for this request.
 * @returns {Promise<import("./navigation-schema.js").NavigationConfig>}
 */
export async function fetchNavigation(endpoint, options = {}) {
  const {
    timeoutMs = DEFAULT_TIMEOUT_MS,
    cacheTtlMs = DEFAULT_CACHE_TTL_MS,
    signal,
    headers = {},
    fetchImpl,
    bypassCache = false,
  } = options;

  if (typeof endpoint !== "string" || endpoint.trim() === "") {
    throw new NavbotFetchError(
      "endpoint must be a non-empty string",
      undefined,
      "NAVBOT_INVALID_ENDPOINT",
    );
  }
  const url = endpoint.trim();

  const fetchFn = fetchImpl ?? globalThis.fetch;
  if (typeof fetchFn !== "function") {
    throw new NavbotFetchError("no fetch implementation available", undefined, "NAVBOT_NO_FETCH");
  }

  // Fresh cache hit → no request.
  if (!bypassCache && cacheTtlMs > 0) {
    const hit = navigationCache.get(url);
    if (hit && Date.now() - hit.timestamp < cacheTtlMs) return hit.config;
  }

  const controller = new AbortController();
  let timedOut = false;
  /** @param {unknown} _ */
  const onCallerAbort = (_) => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener("abort", onCallerAbort, { once: true });
  }
  const timer =
    timeoutMs > 0
      ? setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, timeoutMs)
      : null;

  /** @type {Response} */
  let response;
  try {
    response = await fetchFn(url, {
      method: "GET",
      headers: { Accept: "application/json", ...headers },
      signal: controller.signal,
    });
  } catch (cause) {
    if (timedOut) {
      throw new NavbotFetchError(
        `navigation request timed out after ${timeoutMs}ms`,
        cause,
        "NAVBOT_TIMEOUT",
      );
    }
    if (controller.signal.aborted) {
      throw new NavbotFetchError("navigation request was aborted", cause, "NAVBOT_ABORTED");
    }
    throw new NavbotFetchError(
      `navigation request failed: ${cause instanceof Error ? cause.message : String(cause)}`,
      cause,
      "NAVBOT_REQUEST_FAILED",
    );
  } finally {
    if (timer) clearTimeout(timer);
    if (signal) signal.removeEventListener("abort", onCallerAbort);
  }

  if (!response || typeof response.ok !== "boolean") {
    throw new NavbotFetchError(
      "navigation endpoint returned an invalid response",
      undefined,
      "NAVBOT_INVALID_RESPONSE",
    );
  }
  if (!response.ok) {
    throw new NavbotFetchError(
      `navigation endpoint responded with HTTP ${response.status}`,
      undefined,
      "NAVBOT_HTTP_ERROR",
    );
  }

  /** @type {unknown} */
  let payload;
  try {
    payload = await response.json();
  } catch (cause) {
    throw new NavbotFetchError(
      "navigation endpoint returned invalid JSON",
      cause,
      "NAVBOT_INVALID_RESPONSE",
    );
  }

  // Runtime schema validation. Rejects anything not matching the NavItem
  // schema; nothing from the payload is ever executed.
  const result = validateNavigationConfig(payload);
  if (!result.valid) {
    throw new NavbotValidationError(
      `navigation endpoint returned an invalid payload:\n- ${result.errors.join("\n- ")}`,
      result.errors,
    );
  }

  const config = normalizeNavigation(
    /** @type {import("./navigation-schema.js").NavigationConfig} */ (payload),
  );

  if (cacheTtlMs > 0) {
    navigationCache.set(url, { config, timestamp: Date.now() });
  }

  return config;
}

/**
 * @typedef {Object} ResolvedNavigation
 * @property {import("./navigation-schema.js").NavigationConfig} config
 * @property {NavbotError|null} error
 * @property {"local"|"remote"|"fallback"|"empty"} source
 */

/**
 * Resolve navigation from local items and/or remote endpoint, applying the
 * documented source-priority chain. Never throws for remote problems; local
 * problems are reported as `error` with an empty config.
 *
 * Behavior when `items` and `endpoint` are used together: remote success wins;
 * on remote failure, `fallbackItems` first, then `items`, then empty + error.
 *
 * @param {Object} [args]
 * @param {string|null} [args.endpoint]
 * @param {import("./navigation-schema.js").NavItem[]} [args.items]
 * @param {import("./navigation-schema.js").NavItem[]} [args.fallbackItems]
 * @param {number} [args.timeoutMs]
 * @param {number} [args.cacheTtlMs]
 * @param {AbortSignal} [args.signal]
 * @param {Record<string,string>} [args.headers]
 * @param {typeof fetch} [args.fetchImpl]
 * @returns {Promise<ResolvedNavigation>}
 */
export async function resolveNavigation(args = {}) {
  const {
    endpoint = null,
    items = [],
    fallbackItems = [],
    timeoutMs = DEFAULT_TIMEOUT_MS,
    cacheTtlMs = DEFAULT_CACHE_TTL_MS,
    signal,
    headers,
    fetchImpl,
  } = args;

  const local = tryNormalizeNavigation(items ?? []);

  if (!endpoint || typeof endpoint !== "string" || endpoint.trim() === "") {
    // Local-only mode. Invalid local configuration → clear error + empty config.
    if (local.errors.length > 0) {
      return {
        config: emptyConfig(),
        error: new NavbotValidationError(
          `invalid local navigation:\n- ${local.errors.join("\n- ")}`,
          local.errors,
        ),
        source: "empty",
      };
    }
    return { config: local.config, error: null, source: "local" };
  }

  // Endpoint mode.
  try {
    const remote = await fetchNavigation(endpoint.trim(), {
      timeoutMs,
      cacheTtlMs,
      signal,
      headers,
      fetchImpl,
    });
    return { config: remote, error: null, source: "remote" };
  } catch (cause) {
    const error =
      cause instanceof NavbotError
        ? cause
        : new NavbotFetchError(cause instanceof Error ? cause.message : String(cause), cause);

    // Cancellation (unmount / caller abort) is not a user-facing failure;
    // callers discard cancelled results. Still resolve to fallback, not throw.
    const explicitFallback = tryNormalizeNavigation(fallbackItems ?? []);
    if (explicitFallback.errors.length === 0 && (fallbackItems ?? []).length > 0) {
      return { config: explicitFallback.config, error, source: "fallback" };
    }
    if (local.errors.length === 0 && local.config.items.length > 0) {
      return { config: local.config, error, source: "fallback" };
    }
    return { config: emptyConfig(), error, source: "empty" };
  }
}
