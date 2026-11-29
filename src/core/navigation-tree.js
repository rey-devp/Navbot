/**
 * Core navigation tree engine (Phase 2). Framework-free; no React.
 * @module core/navigation-tree
 */

import {
  NAVIGATION_SCHEMA_VERSION,
  NavbotValidationError,
  validateNavigationConfig,
} from "./navigation-schema.js";

/** Fields kept by {@link normalizeNavigation}; unknown fields are dropped. */
const KNOWN_FIELDS = [
  "id",
  "label",
  "type",
  "path",
  "url",
  "description",
  "keywords",
  "icon",
  "parentId",
  "permissions",
  "featureFlag",
  "disabled",
];

function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** @returns {import("./navigation-schema.js").NavigationConfig} */
function emptyConfig() {
  return { version: NAVIGATION_SCHEMA_VERSION, items: [] };
}

/**
 * Normalize nested navigation into a canonical tree.
 *
 * Accepts a bare `NavItem[]` or a full `NavigationConfig`. Returns a deep-cloned,
 * canonical `NavigationConfig` (schema version 1). Supports both nested `children`
 * and flat lists using `parentId`; both may be combined. Unknown fields are
 * dropped. Input is never mutated.
 *
 * @param {unknown} input `NavItem[]` or `NavigationConfig`.
 * @returns {import("./navigation-schema.js").NavigationConfig}
 * @throws {NavbotValidationError} on invalid configuration (clear, listed errors).
 */
export function normalizeNavigation(input) {
  let version = NAVIGATION_SCHEMA_VERSION;
  let rawItems;

  if (Array.isArray(input)) {
    rawItems = input;
  } else if (isPlainObject(input)) {
    version = input.version;
    rawItems = input.items;
  } else {
    throw new NavbotValidationError("navigation must be a NavItem[] or a NavigationConfig", [
      "navigation must be a NavItem[] or a NavigationConfig",
    ]);
  }

  // Wrap then validate tree-wide integrity using the shared schema validator.
  const config = { version, items: rawItems };
  const result = validateNavigationConfig(config);
  if (!result.valid) {
    throw new NavbotValidationError(
      `invalid navigation configuration:\n- ${result.errors.join("\n- ")}`,
      result.errors,
    );
  }

  /** @type {Map<string, any>} */
  const clones = new Map();
  /** @type {Map<string, string|null>} */
  const parentOf = new Map();
  /** @type {string[]} */
  const order = [];

  /**
   * @param {any} item
   * @param {string|null} nestedParentId
   */
  const collect = (item, nestedParentId) => {
    /** @type {Record<string, unknown>} */
    const clone = {};
    for (const field of KNOWN_FIELDS) {
      if (item[field] !== undefined) {
        clone[field] = Array.isArray(item[field]) ? [...item[field]] : item[field];
      }
    }
    clone.children = [];
    clones.set(item.id, clone);
    order.push(item.id);

    const explicitParent =
      typeof item.parentId === "string" && item.parentId.trim() !== "" ? item.parentId : null;
    parentOf.set(item.id, explicitParent ?? nestedParentId);

    if (Array.isArray(item.children)) {
      for (const child of item.children) collect(child, item.id);
    }
  };

  for (const item of rawItems) collect(item, null);

  /** @type {Map<string, string[]>} */
  const childrenOf = new Map();
  /** @type {string[]} */
  const roots = [];

  for (const id of order) {
    const parentId = parentOf.get(id) ?? null;
    if (parentId && clones.has(parentId)) {
      const siblings = childrenOf.get(parentId) ?? [];
      siblings.push(id);
      childrenOf.set(parentId, siblings);
    } else {
      roots.push(id);
    }
  }

  // An item nested inside `children` must not also appear as a root.
  /** @param {string} id */
  const build = (id) => {
    const node = clones.get(id);
    const kids = (childrenOf.get(id) ?? []).map(build);
    node.children = kids;
    return node;
  };

  const items = roots.map(build);
  return { version: NAVIGATION_SCHEMA_VERSION, items };
}

/**
 * Normalize without throwing. Returns an empty config + error list on invalid input.
 * @param {unknown} input
 * @returns {{ config: import("./navigation-schema.js").NavigationConfig, errors: string[] }}
 */
export function tryNormalizeNavigation(input) {
  try {
    return { config: normalizeNavigation(input), errors: [] };
  } catch (error) {
    const errors =
      error instanceof NavbotValidationError ? error.errors : [String(error?.message ?? error)];
    return { config: emptyConfig(), errors };
  }
}

/**
 * Flatten a navigation tree into a preorder list. Children links are removed
 * from the returned items. Accepts nested `NavItem[]`.
 * @param {import("./navigation-schema.js").NavItem[]} items
 * @returns {import("./navigation-schema.js").NavItem[]}
 */
export function flattenNavigation(items) {
  /** @type {import("./navigation-schema.js").NavItem[]} */
  const out = [];
  /** @param {import("./navigation-schema.js").NavItem[]} list */
  const walk = (list) => {
    for (const item of list ?? []) {
      const { children, ...rest } = item;
      out.push(rest);
      if (Array.isArray(children)) walk(children);
    }
  };
  walk(items ?? []);
  return out;
}

/**
 * Find a navigation item by `id` (depth-first). Returns null when not found.
 * @param {import("./navigation-schema.js").NavItem[]} items
 * @param {string} id
 * @returns {import("./navigation-schema.js").NavItem|null}
 */
export function findNavItemById(items, id) {
  if (!Array.isArray(items) || typeof id !== "string") return null;
  for (const item of items) {
    if (item.id === id) return item;
    if (Array.isArray(item.children)) {
      const found = findNavItemById(item.children, id);
      if (found) return found;
    }
  }
  return null;
}

/**
 * Find the direct parent of `id`. Returns null for roots / unknown ids.
 * @param {import("./navigation-schema.js").NavItem[]} items
 * @param {string} id
 * @returns {import("./navigation-schema.js").NavItem|null}
 */
export function getParentItem(items, id) {
  if (!Array.isArray(items) || typeof id !== "string") return null;
  for (const item of items) {
    if (Array.isArray(item.children)) {
      if (item.children.some((child) => child.id === id)) return item;
      const found = getParentItem(item.children, id);
      if (found) return found;
    }
  }
  return null;
}

/**
 * Direct children of `id`. Empty array for leaves / unknown ids.
 * @param {import("./navigation-schema.js").NavItem[]} items
 * @param {string} id
 * @returns {import("./navigation-schema.js").NavItem[]}
 */
export function getChildItems(items, id) {
  const node = findNavItemById(items, id);
  return node && Array.isArray(node.children) ? node.children : [];
}

/**
 * Remove `disabled` items (recursively). Groups left with no children are
 * kept here; permission/group consistency lives in navigation-filter.
 * @param {import("./navigation-schema.js").NavItem[]} items
 * @returns {import("./navigation-schema.js").NavItem[]}
 */
export function filterDisabledItems(items) {
  if (!Array.isArray(items)) return [];
  /** @type {import("./navigation-schema.js").NavItem[]} */
  const out = [];
  for (const item of items) {
    if (item.disabled === true) continue;
    const children = Array.isArray(item.children) ? filterDisabledItems(item.children) : undefined;
    out.push(children ? { ...item, children } : { ...item });
  }
  return out;
}
