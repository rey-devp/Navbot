/**
 * Adapter construction helpers (Phase 3).
 * @module router/create-router-adapter
 */

import {
  assertRouterAdapter,
  createDefaultRouterAdapter,
  isValidPathArgument,
  openExternalUrl,
} from "./router-adapter.js";

/**
 * Build a complete `RouterAdapter`. Required `navigate` comes from `partial`;
 * `getCurrentPath` / `openExternal` fall back to the default `window.location`
 * implementations when omitted. `navigate` wraps the provided function with
 * invalid-path no-op handling. Input partial adapters are validated.
 *
 * @param {Partial<import("./router-adapter.js").RouterAdapter> & { navigate: (path: string) => void }} partial
 * @returns {import("./router-adapter.js").RouterAdapter}
 */
export function createRouterAdapter(partial) {
  assertRouterAdapter(partial);
  const defaults = createDefaultRouterAdapter();
  const { navigate, getCurrentPath, openExternal } = partial;
  return {
    navigate(path) {
      if (!isValidPathArgument(path)) return;
      navigate(/** @type {string} */ (path).trim());
    },
    getCurrentPath: getCurrentPath ?? defaults.getCurrentPath,
    openExternal: openExternal ?? defaults.openExternal,
  };
}

export { createDefaultRouterAdapter, openExternalUrl };
