/**
 * Router adapter contract (Phase 0 + Phase 3). Navbot logic is separated from
 * any concrete router; the host application plugs in its own routing.
 *
 * ```
 * /**
 *  * @typedef {Object} RouterAdapter
 *  * @property {(path: string) => void} navigate            REQUIRED
 *  * @property {() => string} [getCurrentPath]              OPTIONAL
 *  * @property {(url: string) => void} [openExternal]       OPTIONAL
 *  *\/
 * ```
 *
 * - `navigate(path)`: SPA navigation to an internal path; must not refresh the
 *   page if the router supports SPA navigation. Empty/invalid paths are no-ops.
 * - `getCurrentPath()`: current internal path.
 * - `openExternal(url)`: open external links; default opens a new tab
 *   (`noopener noreferrer`). Unsafe URLs (`javascript:`, `data:`, ...) are no-ops.
 *
 * @module router/router-adapter
 */

import {
  isSafeExternalUrl,
  isValidNavigationPath,
  NavbotError,
} from "../core/navigation-schema.js";

/**
 * @typedef {Object} RouterAdapter
 * @property {(path: string) => void} navigate
 * @property {() => string} [getCurrentPath]
 * @property {(url: string) => void} [openExternal]
 */

/**
 * Minimal `window` surface used by the default adapter (injectable for testing).
 * @typedef {Object} WindowLike
 * @property {{ assign?: (path: string) => void, pathname?: string, search?: string, hash?: string }} [location]
 * @property {(url: string, target?: string, features?: string) => unknown} [open]
 */

/**
 * Validate an internal path; invalid → false (no-op, never throws).
 * @param {unknown} path @returns {boolean}
 */
export function isValidPathArgument(path) {
  return isValidNavigationPath(path);
}

/**
 * Open an external URL safely. Unsafe / invalid URLs are no-ops (return false).
 * Opens a new tab with `noopener,noreferrer`.
 *
 * @param {string} url
 * @param {{ target?: string, window?: WindowLike }} [options]
 * @returns {boolean} true if opened.
 */
export function openExternalUrl(url, options = {}) {
  if (!isSafeExternalUrl(url)) return false;
  const target = options.target ?? "_blank";
  const w =
    options.window ??
    (typeof window !== "undefined" ? /** @type {WindowLike} */ (window) : undefined);
  if (!w || typeof w.open !== "function") return false;
  w.open(url.trim(), target, "noopener,noreferrer");
  return true;
}

/**
 * Default adapter based on `window.location` when available (Phase 3).
 * In non-DOM environments every operation is a safe no-op.
 *
 * - `navigate(path)`: `window.location.assign(path)`; invalid/empty → no-op.
 * - `getCurrentPath()`: `pathname + search + hash`, `""` when unavailable.
 * - `openExternal(url)`: `window.open(url, "_blank", "noopener,noreferrer")`; unsafe → no-op.
 *
 * @param {{ window?: WindowLike }} [options] Injectable `window` (testing / non-DOM).
 * @returns {RouterAdapter}
 */
export function createDefaultRouterAdapter(options = {}) {
  const getWindow = () =>
    options.window ??
    (typeof window !== "undefined" ? /** @type {WindowLike} */ (window) : undefined);
  return {
    navigate(path) {
      if (!isValidNavigationPath(path)) return;
      const w = getWindow();
      if (w && w.location && typeof w.location.assign === "function") {
        w.location.assign(/** @type {string} */ (path).trim());
      }
    },
    getCurrentPath() {
      const w = getWindow();
      if (!w || !w.location) return "";
      const { pathname = "", search = "", hash = "" } = w.location;
      return `${pathname}${search}${hash}`;
    },
    openExternal(url) {
      openExternalUrl(url, { window: getWindow() });
    },
  };
}

/**
 * Validate a RouterAdapter. `navigate` is required; `getCurrentPath` /
 * `openExternal` optional. Throws `NavbotError` with a clear message.
 * @param {unknown} adapter @returns {asserts adapter is RouterAdapter}
 */
export function assertRouterAdapter(adapter) {
  if (typeof adapter !== "object" || adapter === null) {
    throw new NavbotError("RouterAdapter must be an object", "NAVBOT_INVALID_ROUTER_ADAPTER");
  }
  if (typeof (/** @type {RouterAdapter} */ (adapter).navigate) !== "function") {
    throw new NavbotError(
      "RouterAdapter.navigate must be a function",
      "NAVBOT_INVALID_ROUTER_ADAPTER",
    );
  }
  const a = /** @type {RouterAdapter} */ (adapter);
  if (a.getCurrentPath !== undefined && typeof a.getCurrentPath !== "function") {
    throw new NavbotError(
      "RouterAdapter.getCurrentPath must be a function",
      "NAVBOT_INVALID_ROUTER_ADAPTER",
    );
  }
  if (a.openExternal !== undefined && typeof a.openExternal !== "function") {
    throw new NavbotError(
      "RouterAdapter.openExternal must be a function",
      "NAVBOT_INVALID_ROUTER_ADAPTER",
    );
  }
}
