/**
 * Permission + feature-flag filtering (Phase 6). Visual filtering only —
 * the backend application remains the source of truth for authorization.
 * @module core/navigation-filter
 */

/**
 * Permission matcher. An item without `permissions` (or an empty list) is
 * visible. An item with one or more permissions is visible only if the user
 * context satisfies ALL of them (AND rule). `user.permissions` defaults to [].
 *
 * @param {import("./navigation-schema.js").NavItem} item
 * @param {import("./navigation-schema.js").NavbotUserContext} [userContext]
 * @returns {boolean}
 */
export function hasRequiredPermissions(item, userContext = {}) {
  const required = Array.isArray(item?.permissions) ? item.permissions : [];
  if (required.length === 0) return true;
  const granted = Array.isArray(userContext?.permissions) ? userContext.permissions : [];
  return required.every((permission) => granted.includes(permission));
}

/**
 * Basic feature flag support. An item without `featureFlag` is unaffected.
 * An item with `featureFlag` is visible only if `userContext.featureFlags`
 * contains that flag. `userContext.featureFlags` defaults to [].
 *
 * @param {import("./navigation-schema.js").NavItem} item
 * @param {import("./navigation-schema.js").NavbotUserContext} [userContext]
 * @returns {boolean}
 */
export function isFeatureEnabled(item, userContext = {}) {
  if (typeof item?.featureFlag !== "string" || item.featureFlag === "") return true;
  const flags = Array.isArray(userContext?.featureFlags) ? userContext.featureFlags : [];
  return flags.includes(item.featureFlag);
}

/**
 * Filter a nested navigation tree by permission context and feature flags.
 *
 * Rules (recommended by the batch planning):
 * - item without permission metadata → visible;
 * - item with `permissions` → visible only if user satisfies ALL of them;
 * - item with `featureFlag` → visible only if flag is enabled;
 * - children are filtered recursively;
 * - a `group` with no remaining visible children is hidden (empty groups hidden);
 * - `disabled` items are NOT removed here (use `filterDisabledItems`);
 * - filtering is NOT a security mechanism; backend must re-authorize.
 *
 * Input is not mutated.
 *
 * @param {import("./navigation-schema.js").NavItem[]} items
 * @param {import("./navigation-schema.js").NavbotUserContext} [userContext]
 * @returns {import("./navigation-schema.js").NavItem[]}
 */
export function filterNavigationByPermissions(items, userContext = {}) {
  if (!Array.isArray(items)) return [];

  /** @type {import("./navigation-schema.js").NavItem[]} */
  const out = [];

  for (const item of items) {
    if (!hasRequiredPermissions(item, userContext)) continue;
    if (!isFeatureEnabled(item, userContext)) continue;

    const children = Array.isArray(item.children)
      ? filterNavigationByPermissions(item.children, userContext)
      : [];

    if (item.type === "group") {
      // Keep groups consistent: hide groups whose children are all hidden
      // (or which have no visible children at all).
      if (children.length === 0) continue;
      out.push({ ...item, children });
    } else {
      out.push(Array.isArray(item.children) ? { ...item, children } : { ...item });
    }
  }

  return out;
}
