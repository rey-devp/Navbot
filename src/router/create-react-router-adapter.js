/**
 * React Router adapter (Phase 3). No `react-router` dependency is added by
 * Navbot; pass the `navigate` function from React Router's `useNavigate`
 * (React Router v6/v7) — SPA navigation without page refresh.
 *
 * ```jsx
 * import { useNavigate } from "react-router-dom";
 * import { createReactRouterAdapter } from "navbot";
 *
 * function AppLayout() {
 *   const navigate = useNavigate();
 *   const router = createReactRouterAdapter(navigate);
 *   return <NavbotProvider router={router}>...</NavbotProvider>;
 * }
 * ```
 *
 * @module router/create-react-router-adapter
 */

import { createRouterAdapter } from "./create-router-adapter.js";

/**
 * @param {(path: string) => void} navigate React Router `navigate` function.
 * @param {Object} [options]
 * @param {() => string} [options.getCurrentPath] e.g. `() => window.location.pathname`.
 * @param {(url: string) => void} [options.openExternal] custom external opener.
 * @returns {import("./router-adapter.js").RouterAdapter}
 */
export function createReactRouterAdapter(navigate, options = {}) {
  if (typeof navigate !== "function") {
    throw new TypeError("createReactRouterAdapter requires a React Router `navigate` function");
  }
  return createRouterAdapter({
    navigate,
    getCurrentPath: options.getCurrentPath,
    openExternal: options.openExternal,
  });
}
