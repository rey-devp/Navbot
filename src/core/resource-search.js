/**
 * Batch 2 — resource search via application endpoint (Phase 7, P2-deferrable; included). Framework-free.
 *
 * Recommended endpoint: `GET /api/navbot/search?q=acme`.
 * Response minimum:
 * ```json
 * { "query": "acme", "results": [ { "id":"project-acme","label":"Acme Project","type":"resource","category":"Projects","description":"Active project","path":"/projects/acme" } ] }
 * ```
 *
 * - `searchEndpoint`. Debounce (caller). Min query length. Abort previous (caller).
 * - Invalid response handled (no crash). Rate limit handled. Local + remote merged + deduped (caller).
 * - Permission applied on response OR backend trust boundary (documented; we also filter).
 * - Fallback when resource endpoint fails (local results remain; caller).
 * - No executable code from remote; safe URLs; no credentials stored.
 *
 * Security (backend wajib): validate session; authorization; workspace/tenant scoping;
 * filter sensitive data; rate limit; return safe URL/identifier.
 *
 * @module core/resource-search
 */

import { isSafeExternalUrl, isValidNavigationPath, NavbotFetchError } from "./navigation-schema.js";
import { hasRequiredPermissions, isFeatureEnabled } from "./navigation-filter.js";
import { RESULT_CATEGORY } from "./navigation-search.js";

/** Default debounce (Phase 7). */
export const DEFAULT_SEARCH_DEBOUNCE_MS = 200;
/** Default min query length (Phase 7). */
export const DEFAULT_MIN_SEARCH_LENGTH = 2;
/** Default resource request timeout. */
export const DEFAULT_RESOURCE_TIMEOUT_MS = 5000;

/**
 * Build the resource search URL. `q` query param; no request for empty query (caller).
 * @param {string} searchEndpoint @param {string} query
 * @returns {string}
 */
export function buildResourceSearchUrl(searchEndpoint, query) {
  const base = String(searchEndpoint ?? "").trim();
  const q = String(query ?? "").trim();
  if (base === "") return "";
  const sep = base.includes("?") ? "&" : "?";
  return `${base}${sep}q=${encodeURIComponent(q)}`;
}

/** Whether a query meets min length + non-empty. */
export function meetsMinSearchLength(query, minSearchLength = DEFAULT_MIN_SEARCH_LENGTH) {
  return String(query ?? "").trim().length >= Math.max(0, minSearchLength);
}

/**
 * Validate a remote resource result. type normalized to `"resource"`. No executable fields.
 * Safe route required (`path` valid internal OR `url` safe external). Permission fields allowed (strings).
 * @param {unknown} result
 * @returns {boolean}
 */
export function isValidResourceResult(result) {
  if (typeof result !== "object" || result === null || Array.isArray(result)) return false;
  const r = /** @type {any} */ (result);
  if (typeof r.id !== "string" || r.id.trim() === "") return false;
  if (typeof r.label !== "string" || r.label.trim() === "") return false;
  if (r.description !== undefined && typeof r.description !== "string") return false;
  if (r.category !== undefined && typeof r.category !== "string") return false;
  if (
    r.keywords !== undefined &&
    (!Array.isArray(r.keywords) || !r.keywords.every((k) => typeof k === "string"))
  )
    return false;
  if (
    r.permissions !== undefined &&
    (!Array.isArray(r.permissions) || !r.permissions.every((p) => typeof p === "string"))
  )
    return false;
  const hasInternal = typeof r.path === "string" && isValidNavigationPath(r.path);
  const hasExternal = typeof r.url === "string" && isSafeExternalUrl(r.url);
  if (!hasInternal && !hasExternal) return false;
  return true;
}

/**
 * Validate + normalize a resource-search response. Invalid → `{ valid:false, results:[] }`. Never throws.
 * Response minimum `{ query, results }`. No executable code accepted. type→`"resource"`.
 * @param {unknown} payload
 * @returns {{ valid: boolean, query: string, results: import("./navigation-search.js").SearchResult[], errors: string[] }}
 */
export function validateResourceResponse(payload) {
  const errors = [];
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    return {
      valid: false,
      query: "",
      results: [],
      errors: ["resource response must be an object"],
    };
  }
  const p = /** @type {any} */ (payload);
  const query = typeof p.query === "string" ? p.query : "";
  if (!Array.isArray(p.results)) {
    return {
      valid: false,
      query,
      results: [],
      errors: ["resource response `results` must be an array"],
    };
  }
  /** @type {import("./navigation-search.js").SearchResult[]} */
  const results = [];
  p.results.forEach((r, i) => {
    if (!isValidResourceResult(r)) {
      errors.push(`results[${i}] invalid`);
      return;
    }
    results.push({
      id: r.id,
      label: r.label,
      type: "resource",
      category:
        typeof r.category === "string" && r.category !== ""
          ? r.category
          : RESULT_CATEGORY.RESOURCES,
      description: r.description,
      keywords: r.keywords,
      path: typeof r.path === "string" ? r.path : undefined,
      url: typeof r.url === "string" ? r.url : undefined,
      score: 0,
      source: "resource",
      permissions: r.permissions,
      featureFlag: typeof r.featureFlag === "string" ? r.featureFlag : undefined,
      icon: typeof r.icon === "string" ? r.icon : undefined,
    });
  });
  return { valid: errors.length === 0, query, results, errors };
}

/**
 * Low-level remote resource search. GET + timeout + AbortController + validation.
 * Rejects `NavbotFetchError`; caller converts to fallback. No JS execution. No credential storage.
 * Permission applied to results (trust boundary; backend also wajib).
 *
 * @param {string} searchEndpoint
 * @param {string} query
 * @param {Object} [options]
 * @param {number} [options.timeoutMs]
 * @param {AbortSignal} [options.signal]
 * @param {Record<string,string>} [options.headers]
 * @param {typeof fetch} [options.fetchImpl]
 * @param {import("./navigation-schema.js").NavbotUserContext} [options.userContext]
 * @returns {Promise<import("./navigation-search.js").SearchResult[]>}
 */
export async function fetchResourceSearch(searchEndpoint, query, options = {}) {
  const {
    timeoutMs = DEFAULT_RESOURCE_TIMEOUT_MS,
    signal,
    headers = {},
    fetchImpl,
    userContext = {},
  } = options;
  const url = buildResourceSearchUrl(searchEndpoint, query);
  if (url === "")
    throw new NavbotFetchError(
      "searchEndpoint must be a non-empty string",
      undefined,
      "NAVBOT_INVALID_ENDPOINT",
    );
  const fetchFn = fetchImpl ?? globalThis.fetch;
  if (typeof fetchFn !== "function")
    throw new NavbotFetchError("no fetch implementation available", undefined, "NAVBOT_NO_FETCH");

  const controller = new AbortController();
  const onCallerAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener("abort", onCallerAbort, { once: true });
  }
  const timer = timeoutMs > 0 ? setTimeout(() => controller.abort(), timeoutMs) : null;

  let response;
  try {
    response = await fetchFn(url, {
      method: "GET",
      headers: { Accept: "application/json", ...headers },
      signal: controller.signal,
    });
  } catch (cause) {
    if (controller.signal.aborted)
      throw new NavbotFetchError("resource search aborted", cause, "NAVBOT_ABORTED");
    throw new NavbotFetchError(
      `resource search failed: ${cause instanceof Error ? cause.message : String(cause)}`,
      cause,
      "NAVBOT_REQUEST_FAILED",
    );
  } finally {
    if (timer) clearTimeout(timer);
    if (signal) signal.removeEventListener("abort", onCallerAbort);
  }

  if (!response || typeof response.ok !== "boolean" || !response.ok) {
    // rate limit (429) and any HTTP error handled without crashing
    throw new NavbotFetchError(
      `resource search HTTP ${response?.status ?? "?"}`,
      undefined,
      response?.status === 429 ? "NAVBOT_RATE_LIMITED" : "NAVBOT_HTTP_ERROR",
    );
  }

  let payload;
  try {
    payload = await response.json();
  } catch (cause) {
    throw new NavbotFetchError(
      "resource search returned invalid JSON",
      cause,
      "NAVBOT_INVALID_RESPONSE",
    );
  }

  const validated = validateResourceResponse(payload);
  // Invalid individual results dropped; whole response invalid → error + fallback (no crash).
  if (!Array.isArray(/** @type {any} */ (payload)?.results)) {
    throw new NavbotFetchError(
      "resource search returned invalid response",
      undefined,
      "NAVBOT_INVALID_RESPONSE",
    );
  }

  // Permission applied on response (trust boundary; backend wajib too).
  return validated.results.filter(
    (r) => hasRequiredPermissions(r, userContext) && isFeatureEnabled(r, userContext),
  );
}
