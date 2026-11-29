/**
 * Navbot — public API. No placeholder exports.
 *
 * Package `navbot`. ESM + CommonJS. JSDoc-documented. No runtime dependencies
 * besides the `react` peer. No credentials are stored; no JavaScript is ever
 * executed from navigation configuration.
 *
 * @module navbot
 */

/* ---------------- Core: schema (Phase 0 + Phase 2) ---------------- */

export {
  NAVIGATION_SCHEMA_VERSION,
  NAV_ITEM_TYPES,
  ALLOWED_EXTERNAL_PROTOCOLS,
  NavbotError,
  NavbotValidationError,
  NavbotFetchError,
  isValidNavigationPath,
  isSafeExternalUrl,
  validateNavItem,
  validateNavigationConfig,
} from "./core/navigation-schema.js";

/* ---------------- Core: tree engine (Phase 2) ---------------- */

export {
  normalizeNavigation,
  tryNormalizeNavigation,
  flattenNavigation,
  findNavItemById,
  getParentItem,
  getChildItems,
  filterDisabledItems,
} from "./core/navigation-tree.js";

/* ---------------- Core: permission filtering (Phase 6) ---------------- */

export {
  hasRequiredPermissions,
  isFeatureEnabled,
  filterNavigationByPermissions,
} from "./core/navigation-filter.js";

/* ---------------- Core: sources + remote endpoint (Phase 4 + Phase 5) ---------------- */

export {
  DEFAULT_TIMEOUT_MS,
  DEFAULT_CACHE_TTL_MS,
  fetchNavigation,
  clearNavigationCache,
  resolveNavigation,
} from "./core/navigation-source.js";

/* ---------------- Router adapter (Phase 3) ---------------- */

export {
  assertRouterAdapter,
  createDefaultRouterAdapter,
  openExternalUrl,
} from "./router/router-adapter.js";
export { createRouterAdapter } from "./router/create-router-adapter.js";
export { createReactRouterAdapter } from "./router/create-react-router-adapter.js";

/* ---------------- React integration (Batch 1) ---------------- */

export { NavbotProvider } from "./react/NavbotProvider.jsx";
export { useNavbot } from "./react/useNavbot.js";
export { Navbot } from "./react/Navbot.jsx";

/* ---------------- Batch 2 — search engine (Phase 1) ---------------- */

export {
  RESULT_CATEGORY,
  RESULT_TYPES,
  CATEGORY_ORDER,
  DEFAULT_MAX_RESULTS,
  normalizeQuery,
  isFuzzyMatch,
  matchField,
  buildSearchablePool,
  dedupeResults,
  sortResults,
  groupResultsByCategory,
  searchPool,
  searchNavigation,
  searchAll,
  countPermissionFilteredOut,
  hasValidRoute,
} from "./core/navigation-search.js";

/* ---------------- Batch 2 — custom commands (Phase 6) ---------------- */

export {
  COMMAND_KINDS,
  DEFAULT_COMMAND_CATEGORY,
  validateCommand,
  requiresConfirmation,
  getConfirmation,
  commandPassesPermission,
  filterCommandsByPermission,
  commandToResult,
  createCommandRegistry,
  executeCommand,
} from "./core/command-registry.js";

/* ---------------- Batch 2 — resource search (Phase 7) ---------------- */

export {
  DEFAULT_SEARCH_DEBOUNCE_MS,
  DEFAULT_MIN_SEARCH_LENGTH,
  DEFAULT_RESOURCE_TIMEOUT_MS,
  buildResourceSearchUrl,
  meetsMinSearchLength,
  isValidResourceResult,
  validateResourceResponse,
  fetchResourceSearch,
} from "./core/resource-search.js";

/* ---------------- Batch 2 — recent + favorites (Phase 4 + Phase 5) ---------------- */

export {
  DEFAULT_RECENT_STORAGE_KEY,
  DEFAULT_FAVORITES_STORAGE_KEY,
  DEFAULT_MAX_RECENT_ITEMS,
  DEFAULT_MAX_FAVORITE_ITEMS,
  getSafeStorage,
  sanitizeRecentEntry,
  sanitizeRecentList,
  loadRecent,
  saveRecent,
  addRecent,
  removeRecent,
  clearRecent,
  sanitizeFavoriteEntry,
  sanitizeFavoriteList,
  loadFavorites,
  saveFavorites,
  addFavorite,
  removeFavorite,
  isFavorite,
  toggleFavorite,
  clearFavorites,
} from "./core/preference-store.js";

/* ---------------- Batch 2 — contextual navigation (Phase 8) ---------------- */

export {
  normalizeNavigationContext,
  navigationContextKey,
  resolveNavigationContext,
  buildBreadcrumb,
} from "./core/navigation-context.js";

/* ---------------- Batch 2 — command palette + keyboard (Phase 2 + Phase 3) ---------------- */

export { NavbotCommandPalette } from "./react/NavbotCommandPalette.jsx";
export { useCommandShortcut } from "./react/use-command-shortcut.js";

/* ---------------- UI — Neo-Brutalism design tokens + shadcn/ui helpers ---------------- */

export {
  NAVBOT_THEME_TOKENS,
  NAVBOT_DEFAULT_TOKENS,
  NAVBOT_DARK_TOKENS,
  navbotToken,
  prefersReducedMotion,
  normalizeTheme,
} from "./core/navbot-theme.js";
export {
  cn,
  navbotVariant,
  cn as navbotCn,
  navbotVariant as navbotVariantHelper,
} from "./core/navbot-variant.js";

/* ---------------- UI — source-owned shadcn/ui components (Neo-Brutalism) ---------------- */

export {
  NavbotButton,
  NavbotInput,
  NavbotLabel,
  NavbotBadge,
  NavbotSeparator,
  NavbotAlert,
  NavbotDialog,
  NavbotConfirmDialog,
  NavbotScrollArea,
  NavbotCommand,
  NavbotResultList,
  NavbotResultGroup,
  NavbotResultItem,
  NavbotNavigationTree,
  NavbotToast,
  NavbotFormField,
} from "./react/ui/index.js";

/* ---------------- UI — forms (React Hook Form + Zod, optional) ---------------- */

export {
  validateFormSchema,
  zodErrorToFieldErrors,
  createProjectSchema,
} from "./react/forms/navbot-form-schema.js";
export { useNavbotForm } from "./react/forms/useNavbotForm.js";
export { useNavbotForm as useNavbotFormHeadless } from "./react/forms/useNavbotForm.js";
/* `zod` is an optional peer: apps import `z` from "zod" directly and pass it to `createProjectSchema(z)`. */

/* ---------------- UI — notifications (optional adapter) ---------------- */

export {
  NOTIFICATION_LEVELS,
  DEFAULT_NOTIFICATION_DURATION_MS,
  createNotificationAdapter,
  noopNotificationAdapter,
  disabledNotificationAdapter,
  createSonnerNotificationAdapter,
} from "./react/notifications/notification-adapter.js";
export { useNavbotNotification } from "./react/notifications/useNavbotNotification.js";

/* ---------------- JSDoc typedefs ---------------- */

/**
 * @typedef {import("./core/navigation-schema.js").NavItem} NavItem
 * @typedef {import("./core/navigation-schema.js").NavigationConfig} NavigationConfig
 * @typedef {import("./core/navigation-schema.js").NavbotUserContext} NavbotUserContext
 * @typedef {import("./router/router-adapter.js").RouterAdapter} RouterAdapter
 * @typedef {import("./core/navigation-search.js").SearchResult} SearchResult
 * @typedef {import("./core/command-registry.js").NavbotCommand} NavbotCommand
 * @typedef {import("./core/command-registry.js").CommandContext} CommandContext
 * @typedef {import("./core/navigation-context.js").NavigationContext} NavigationContext
 * @typedef {import("./react/notifications/notification-adapter.js").NotificationAdapter} NotificationAdapter
 */
