/**
 * Batch 2 — contextual navigation (Phase 8). Framework-free.
 *
 * Navigation context model (planning):
 * ```
 * { type, id, label }
 * ```
 *
 * - Context from active route (`contextResolver({ pathname })`) or explicit prop.
 * - Invalid context handled safely (→ null). No stale context after route change.
 * - Permission filtering applied to contextual items. Simple breadcrumb.
 *
 * @module core/navigation-context
 */

/**
 * @typedef {Object} NavigationContext
 * @property {string} type e.g. "project" (required)
 * @property {string} [id] e.g. "project-alpha" (model field; optional per planning `contextResolver` example)
 * @property {string} [label] e.g. "Project Alpha"
 */

function isNonEmptyString(v) {
  return typeof v === "string" && v.trim() !== "";
}

/**
 * Validate + normalize a navigation context. `type` required; `id`,`label`
 * optional (planning model `{type,id,label}`; `contextResolver` example may
 * return `{type}` only). Invalid → null (safe). Never throws.
 * @param {unknown} context
 * @returns {NavigationContext|null}
 */
export function normalizeNavigationContext(context) {
  if (typeof context !== "object" || context === null || Array.isArray(context)) return null;
  const c = /** @type {any} */ (context);
  if (!isNonEmptyString(c.type)) return null;
  /** @type {NavigationContext} */
  const out = { type: c.type.trim() };
  if (isNonEmptyString(c.id)) out.id = c.id.trim();
  if (isNonEmptyString(c.label)) out.label = c.label.trim();
  return out;
}

/** Stable key for a context (for async stale-prevention). `""` for null. */
export function navigationContextKey(context) {
  const c = normalizeNavigationContext(context);
  return c ? `${c.type}:${c.id ?? ""}` : "";
}

/**
 * Resolve context from active route. `contextResolver({ pathname })`. Resolver
 * throwing or returning invalid → null. Never throws. (No stale handling here;
 * caller discards async results keyed by `navigationContextKey`.)
 * @param {((input: { pathname: string }) => unknown)|null|undefined} contextResolver
 * @param {string} pathname
 * @returns {NavigationContext|null}
 */
export function resolveNavigationContext(contextResolver, pathname) {
  if (typeof contextResolver !== "function") return null;
  let raw;
  try {
    raw = contextResolver({ pathname: pathname ?? "" });
  } catch {
    return null; // invalid context handled safely
  }
  return normalizeNavigationContext(raw);
}

/**
 * Simple breadcrumb for current context. Returns ordered crumbs. Contextual
 * navigation (Phase 8). No stale.
 * @param {NavigationContext|null} context
 * @param {{ label?: string, path?: string }} [root] optional root crumb (default "Navigation")
 * @returns {{ label: string, path?: string, type?: string, id?: string }[]}
 */
export function buildBreadcrumb(context, root) {
  const crumbs = [{ label: root?.label ?? "Navigation", path: root?.path }];
  const c = normalizeNavigationContext(context);
  if (c) crumbs.push({ label: c.label ?? c.id ?? c.type, type: c.type, id: c.id });
  return crumbs;
}
