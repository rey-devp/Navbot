/**
 * Navigation schema (Phase 0 + Phase 2).
 *
 * NavItem minimum model:
 *
 * ```
 * /**
 *  * Navigation item schema. Runtime validation should be applied to remote data.
 *  * @typedef {Object} NavItem
 *  * @property {string} id
 *  * @property {string} label
 *  * @property {"page"|"group"|"external"} type
 *  * @property {string} [path]
 *  * @property {string} [url]
 *  * @property {string} [description]
 *  * @property {string[]} [keywords]
 *  * @property {string} [icon]
 *  * @property {string} [parentId]
 *  * @property {string[]} [permissions]
 *  * @property {string} [featureFlag]
 *  * @property {boolean} [disabled]
 *  * @property {NavItem[]} [children]
 *  *\/
 * ```
 *
 * @module core/navigation-schema
 */

/** Schema version emitted/accepted by this package. */
export const NAVIGATION_SCHEMA_VERSION = 1;

/** Supported navigation item types. */
export const NAV_ITEM_TYPES = Object.freeze(["page", "group", "external"]);

/** Protocols allowed for external links (`url`). Everything else is rejected. */
export const ALLOWED_EXTERNAL_PROTOCOLS = Object.freeze(["http:", "https:", "mailto:", "tel:"]);

/**
 * Navigation configuration.
 *
 * @typedef {Object} NavigationConfig
 * @property {number} version Schema version. Must equal {@link NAVIGATION_SCHEMA_VERSION}.
 * @property {NavItem[]} items Nested navigation tree.
 */

/**
 * @typedef {Object} NavItem
 * @property {string} id
 * @property {string} label
 * @property {"page"|"group"|"external"} type
 * @property {string} [path]
 * @property {string} [url]
 * @property {string} [description]
 * @property {string[]} [keywords]
 * @property {string} [icon]
 * @property {string} [parentId]
 * @property {string[]} [permissions]
 * @property {string} [featureFlag]
 * @property {boolean} [disabled]
 * @property {NavItem[]} [children]
 */

/**
 * User context for permission filtering (Phase 6). Navbot never stores credentials;
 * the host application supplies this context and the backend remains the source
 * of truth for authorization.
 *
 * @typedef {Object} NavbotUserContext
 * @property {string} [userId]
 * @property {string[]} [roles]
 * @property {string[]} [permissions]
 * @property {string[]} [featureFlags]
 */

/** Error thrown by Navbot. `code` is a stable machine-readable string. */
export class NavbotError extends Error {
  /**
   * @param {string} message Human-readable message.
   * @param {string} [code] Stable error code (e.g. "NAVBOT_VALIDATION_ERROR").
   * @param {unknown} [cause] Underlying cause.
   */
  constructor(message, code = "NAVBOT_ERROR", cause) {
    super(message);
    this.name = "NavbotError";
    this.code = code;
    if (cause !== undefined) this.cause = cause;
  }
}

/** Thrown when navigation configuration is invalid. */
export class NavbotValidationError extends NavbotError {
  /** @param {string} message @param {string[]} [errors] */
  constructor(message, errors = []) {
    super(message, "NAVBOT_VALIDATION_ERROR");
    this.name = "NavbotValidationError";
    /** @type {string[]} */
    this.errors = errors;
  }
}

/** Thrown when a remote navigation request fails. */
export class NavbotFetchError extends NavbotError {
  /** @param {string} message @param {unknown} [cause] @param {string} [code] */
  constructor(message, cause, code = "NAVBOT_FETCH_ERROR") {
    super(message, code, cause);
    this.name = "NavbotFetchError";
  }
}

const SCHEME_PREFIX = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;

/** Detect C0/C1 control characters without a control-character regex. */
function hasControlChars(value) {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

/**
 * Validate an internal navigation path (`path` of a page item / `navigate` argument).
 * Empty, non-string, control-character, scheme-carrying (`javascript:`, `data:`, ...),
 * or protocol-relative (`//host`) values are invalid. Returns false instead of throwing.
 *
 * @param {unknown} path
 * @returns {boolean}
 */
export function isValidNavigationPath(path) {
  if (typeof path !== "string") return false;
  const trimmed = path.trim();
  if (trimmed === "") return false;
  if (hasControlChars(trimmed)) return false;
  if (SCHEME_PREFIX.test(trimmed)) return false;
  if (trimmed.startsWith("//")) return false;
  return true;
}

/**
 * Validate an external URL (`url` of an external item). Absolute URLs only;
 * protocol allowlist (`http:`, `https:`, `mailto:`, `tel:`). `javascript:`,
 * `data:`, `vbscript:`, `file:`, ... are rejected. Returns false instead of throwing.
 *
 * @param {unknown} url
 * @returns {boolean}
 */
export function isSafeExternalUrl(url) {
  if (typeof url !== "string") return false;
  const trimmed = url.trim();
  if (trimmed === "" || hasControlChars(trimmed)) return false;
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }
  return ALLOWED_EXTERNAL_PROTOCOLS.includes(parsed.protocol);
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim() !== "";
}

function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function checkStringArray(value, name, path, errors) {
  if (!Array.isArray(value)) {
    errors.push(`${path}.${name} must be an array of strings`);
    return;
  }
  value.forEach((entry, index) => {
    if (!isNonEmptyString(entry)) {
      errors.push(`${path}.${name}[${index}] must be a non-empty string`);
    }
  });
}

/**
 * Validate a single NavItem (recursively validates `children`). Pure; never throws.
 *
 * Structural rules follow the NavItem typedef: `id`, `label`, `type` required;
 * optional fields type-checked when present. Page items may carry `path`,
 * external items may carry `url`; when present, `path` must not contain a URL
 * scheme (no `javascript:` etc.) and `url` must be a safe absolute URL.
 *
 * @param {unknown} item
 * @param {string} [path] Location used in error messages.
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateNavItem(item, path = "item") {
  /** @type {string[]} */
  const errors = [];

  if (!isPlainObject(item)) {
    return { valid: false, errors: [`${path} must be an object`] };
  }

  if (!isNonEmptyString(item.id)) {
    errors.push(`${path}.id is required and must be a non-empty string`);
  }
  if (!isNonEmptyString(item.label)) {
    errors.push(`${path}.label is required and must be a non-empty string`);
  }
  if (!NAV_ITEM_TYPES.includes(item.type)) {
    errors.push(`${path}.type must be one of ${NAV_ITEM_TYPES.join("|")}`);
  }

  if (item.path !== undefined) {
    if (typeof item.path !== "string") {
      errors.push(`${path}.path must be a string`);
    } else if (item.path.trim() !== "" && !isValidNavigationPath(item.path)) {
      errors.push(`${path}.path is invalid (empty, scheme-carrying, or protocol-relative)`);
    }
  }
  if (item.url !== undefined) {
    if (typeof item.url !== "string") {
      errors.push(`${path}.url must be a string`);
    } else if (item.url.trim() !== "" && !isSafeExternalUrl(item.url)) {
      errors.push(`${path}.url must be an absolute URL with an allowed protocol`);
    }
  }
  if (item.description !== undefined && typeof item.description !== "string") {
    errors.push(`${path}.description must be a string`);
  }
  if (item.icon !== undefined && typeof item.icon !== "string") {
    errors.push(`${path}.icon must be a string`);
  }
  if (item.parentId !== undefined && !isNonEmptyString(item.parentId)) {
    errors.push(`${path}.parentId must be a non-empty string`);
  }
  if (item.featureFlag !== undefined && !isNonEmptyString(item.featureFlag)) {
    errors.push(`${path}.featureFlag must be a non-empty string`);
  }
  if (item.disabled !== undefined && typeof item.disabled !== "boolean") {
    errors.push(`${path}.disabled must be a boolean`);
  }
  if (item.keywords !== undefined) checkStringArray(item.keywords, "keywords", path, errors);
  if (item.permissions !== undefined)
    checkStringArray(item.permissions, "permissions", path, errors);

  if (item.children !== undefined) {
    if (!Array.isArray(item.children)) {
      errors.push(`${path}.children must be an array of NavItem`);
    } else {
      item.children.forEach((child, index) => {
        const childResult = validateNavItem(child, `${path}.children[${index}]`);
        errors.push(...childResult.errors);
      });
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validate a full NavigationConfig (`{ version, items }`) including tree-wide
 * integrity: no duplicate ids, no unknown `parentId` references, no parent
 * cycles. Pure; never throws.
 *
 * @param {unknown} config
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateNavigationConfig(config) {
  /** @type {string[]} */
  const errors = [];

  if (!isPlainObject(config)) {
    return {
      valid: false,
      errors: ["navigation config must be an object with `version` and `items`"],
    };
  }

  if (config.version !== NAVIGATION_SCHEMA_VERSION) {
    errors.push(`navigation config version must be ${NAVIGATION_SCHEMA_VERSION}`);
  }

  if (!Array.isArray(config.items)) {
    errors.push("navigation config `items` must be an array");
    return { valid: false, errors };
  }

  /** @type {Map<string, { nestedParentId: string|null, parentId: string|null }>} */
  const nodes = new Map();

  /**
   * @param {unknown} item
   * @param {string} path
   * @param {string|null} nestedParentId
   */
  const collect = (item, path, nestedParentId) => {
    const result = validateNavItem(item, path);
    errors.push(...result.errors);
    if (!isPlainObject(item)) return;

    if (isNonEmptyString(item.id)) {
      if (nodes.has(item.id)) {
        errors.push(`duplicate navigation id "${item.id}" (at ${path})`);
      } else {
        nodes.set(item.id, {
          nestedParentId,
          parentId: isNonEmptyString(item.parentId) ? item.parentId : null,
        });
      }
    }

    if (Array.isArray(item.children)) {
      const selfId = isNonEmptyString(item.id) ? item.id : nestedParentId;
      item.children.forEach((child, index) => collect(child, `${path}.children[${index}]`, selfId));
    }
  };

  config.items.forEach((item, index) => collect(item, `items[${index}]`, null));

  // parentId references
  for (const [id, node] of nodes) {
    const explicitParent = node.parentId;
    if (explicitParent && !nodes.has(explicitParent)) {
      errors.push(`navigation item "${id}" references unknown parentId "${explicitParent}"`);
    }
  }

  // cycle detection over effective parent edges
  for (const id of nodes.keys()) {
    /** @type {Set<string>} */
    const seen = new Set([id]);
    let cursor = id;
    while (cursor) {
      const node = nodes.get(cursor);
      const parent = node ? (node.parentId ?? node.nestedParentId) : null;
      if (!parent) break;
      if (seen.has(parent)) {
        errors.push(`navigation parent cycle detected involving "${id}"`);
        break;
      }
      if (!nodes.has(parent)) break; // unknown parent already reported
      seen.add(parent);
      cursor = parent;
    }
  }

  return { valid: errors.length === 0, errors };
}
