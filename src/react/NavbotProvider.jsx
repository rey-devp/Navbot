/**
 * NavbotProvider (Phase 4). React context + navigation source resolution +
 * permission filtering. Mounted at root layout.
 *
 * ```jsx
 * <NavbotProvider items={navigationItems} router={routerAdapter}>
 *   <App />
 * </NavbotProvider>
 *
 * <NavbotProvider endpoint="/api/navbot/navigation" fallbackItems={navigationItems} router={routerAdapter}>
 *   <App />
 * </NavbotProvider>
 * ```
 *
 * @module react/NavbotProvider
 */

import { createContext, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { NavbotError, NAVIGATION_SCHEMA_VERSION } from "../core/navigation-schema.js";
import { resolveNavigation, DEFAULT_TIMEOUT_MS } from "../core/navigation-source.js";
import { filterDisabledItems } from "../core/navigation-tree.js";
import { filterNavigationByPermissions } from "../core/navigation-filter.js";
import { fetchNavigation } from "../core/navigation-source.js";
import {
  DEFAULT_MAX_FAVORITE_ITEMS,
  DEFAULT_MAX_RECENT_ITEMS,
  DEFAULT_FAVORITES_STORAGE_KEY,
  DEFAULT_RECENT_STORAGE_KEY,
  addFavorite,
  addRecent,
  clearFavorites as clearFavoritesStorage,
  clearRecent as clearRecentStorage,
  isFavorite,
  loadFavorites,
  loadRecent,
  removeFavorite,
  removeRecent,
  saveFavorites,
  saveRecent,
  toggleFavorite,
} from "../core/preference-store.js";
import {
  buildBreadcrumb,
  navigationContextKey,
  normalizeNavigationContext,
  resolveNavigationContext,
} from "../core/navigation-context.js";
import { DEFAULT_MAX_RESULTS } from "../core/navigation-search.js";
import { noopNotificationAdapter } from "./notifications/notification-adapter.js";
import {
  createDefaultRouterAdapter,
  createRouterAdapter,
} from "../router/create-router-adapter.js";

/** @typedef {import("../core/navigation-schema.js").NavItem} NavItem */
/** @typedef {import("../core/navigation-schema.js").NavigationConfig} NavigationConfig */
/** @typedef {import("../core/navigation-schema.js").NavbotUserContext} NavbotUserContext */
/** @typedef {import("../router/router-adapter.js").RouterAdapter} RouterAdapter */

/**
 * @typedef {Object} NavbotContextValue
 * @property {NavItem[]} items Normalized + filtered (disabled removed, permission/feature-flag filtered) navigation tree.
 * @property {NavigationConfig} navigation Full resolved config (unfiltered).
 * @property {boolean} loading Remote request in flight (always false in local-only mode).
 * @property {NavbotError|null} error Informative error (remote failure + fallback, invalid config, ...).
 * @property {RouterAdapter} router Active router adapter.
 * @property {NavbotUserContext} userContext Permission context.
 * @property {number} schemaVersion Navigation schema version.
 */

/** @type {import("react").Context<NavbotContextValue|null>} */
export const NavbotContext = createContext(null);

const EMPTY_USER_CONTEXT = Object.freeze({});
const EMPTY_ITEMS = Object.freeze([]);
const EMPTY_COMMANDS = Object.freeze([]);

function jsonEqual(a, b) {
  if (a === b) return true;
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return false;
  }
}

/**
 * Keep a stable reference while the JSON-serializable value is unchanged, so
 * inline `items={[...]}` / `fallbackItems={[...]}` props don't re-trigger work.
 * @template T @param {T} value @returns {T}
 */
function useStableValue(value) {
  const ref = useRef(value);
  if (!jsonEqual(ref.current, value)) ref.current = value;
  return ref.current;
}
/** @returns {NavigationConfig} */
const emptyConfig = () => ({ version: NAVIGATION_SCHEMA_VERSION, items: [] });

/**
 * @param {Object} props
 * @param {NavItem[]} [props.items] Local navigation items (mandatory feature; used alone or as fallback).
 * @param {string} [props.endpoint] Optional remote navigation endpoint (GET, `{version:1, items}`).
 * @param {NavItem[]} [props.fallbackItems] Local fallback used when remote fails (before `items`, then empty).
 * @param {RouterAdapter} [props.router] Router adapter; default `window.location` adapter.
 * @param {NavbotUserContext} [props.userContext] Permission context; defaults to `{}`.
 * @param {number} [props.timeoutMs] Remote request timeout. Default 5000.
 * @param {(error: NavbotError) => void} [props.onError] Callback on error/fallback.
 * @param {(loading: boolean) => void} [props.onLoadingChange] Callback on loading transitions.
 *
 * Batch 2 (all optional; additive; Batch 1 behavior unchanged):
 * @param {import("../core/command-registry.js").NavbotCommand[]} [props.commands] custom commands (app-provided `execute`; never remote code).
 * @param {string} [props.searchEndpoint] resource search endpoint `GET ...?q=`.
 * @param {number} [props.searchDebounceMs=200] resource search debounce.
 * @param {number} [props.minSearchLength=2] min query length for resource search.
 * @param {number} [props.maxResults=50] max result limit.
 * @param {string} [props.recentStorageKey="navbot.recent"] localStorage key.
 * @param {number} [props.maxRecentItems=5]
 * @param {string} [props.favoritesStorageKey="navbot.favorites"] localStorage key.
 * @param {number} [props.maxFavoriteItems=20]
 * @param {import("../core/navigation-context.js").NavigationContext|null} [props.navigationContext] explicit contextual navigation context.
 * @param {(input: { pathname: string }) => (import("../core/navigation-context.js").NavigationContext|null)} [props.contextResolver] derive context from active route.
 * @param {NavItem[]} [props.contextualItems] contextual navigation items (local).
 * @param {string} [props.contextualEndpoint] contextual items endpoint (GET `{version:1,items}`); context passed as query; no stale.
 * @param {React.ReactNode} props.children
 */
export function NavbotProvider({
  items = EMPTY_ITEMS,
  endpoint,
  fallbackItems = EMPTY_ITEMS,
  router,
  userContext = EMPTY_USER_CONTEXT,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  onError,
  onLoadingChange,
  // Batch 2
  commands = EMPTY_COMMANDS,
  searchEndpoint = null,
  searchDebounceMs = 200,
  minSearchLength = 2,
  maxResults = DEFAULT_MAX_RESULTS,
  recentStorageKey = DEFAULT_RECENT_STORAGE_KEY,
  maxRecentItems = DEFAULT_MAX_RECENT_ITEMS,
  favoritesStorageKey = DEFAULT_FAVORITES_STORAGE_KEY,
  maxFavoriteItems = DEFAULT_MAX_FAVORITE_ITEMS,
  navigationContext = null,
  contextResolver = null,
  contextualItems = EMPTY_ITEMS,
  contextualEndpoint = null,
  // UI Batch: notification adapter (optional; default no-op; never from core; no server; not required)
  notificationAdapter = noopNotificationAdapter,
  children,
}) {
  const [state, setState] = useState(() => ({
    config: emptyConfig(),
    loading: typeof endpoint === "string" && endpoint.trim() !== "",
    error: /** @type {NavbotError|null} */ (null),
  }));

  // Keep latest callbacks without re-triggering resolution.
  const onErrorRef = useRef(onError);
  const onLoadingChangeRef = useRef(onLoadingChange);
  useEffect(() => {
    onErrorRef.current = onError;
    onLoadingChangeRef.current = onLoadingChange;
  });

  const hasEndpoint = typeof endpoint === "string" && endpoint.trim() !== "";

  // Stable identities so inline props don't re-trigger resolution.
  const stableItems = useStableValue(items);
  const stableFallbackItems = useStableValue(fallbackItems);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    setState((s) => ({ ...s, loading: hasEndpoint }));
    if (hasEndpoint) onLoadingChangeRef.current?.(true);

    resolveNavigation({
      endpoint: hasEndpoint ? /** @type {string} */ (endpoint).trim() : null,
      items: stableItems,
      fallbackItems: stableFallbackItems,
      timeoutMs,
      signal: controller.signal,
    })
      .then((result) => {
        if (cancelled) return;
        setState({ config: result.config, loading: false, error: result.error });
        if (hasEndpoint) onLoadingChangeRef.current?.(false);
        if (result.error) onErrorRef.current?.(result.error);
      })
      .catch((cause) => {
        // resolveNavigation is designed not to throw; defensive fallback.
        if (cancelled) return;
        const error =
          cause instanceof NavbotError
            ? cause
            : new NavbotError(cause instanceof Error ? cause.message : String(cause));
        setState({ config: emptyConfig(), loading: false, error });
        if (hasEndpoint) onLoadingChangeRef.current?.(false);
        onErrorRef.current?.(error);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
    // `stableItems`/`stableFallbackItems` are reactive: re-resolve when content changes.
  }, [endpoint, stableItems, stableFallbackItems, timeoutMs, hasEndpoint]);

  /** @type {RouterAdapter} */
  const activeRouter = useMemo(() => {
    if (router) return createRouterAdapter(router);
    return createDefaultRouterAdapter();
  }, [router]);

  const items_ = useMemo(
    () => filterNavigationByPermissions(filterDisabledItems(state.config.items), userContext),
    [state.config, userContext],
  );

  /* ---------------- Batch 2: recent pages (Phase 4) ---------------- */

  const [recent, setRecent] = useState([]);
  useEffect(() => {
    setRecent(loadRecent(recentStorageKey, undefined, maxRecentItems));
  }, [recentStorageKey, maxRecentItems]);

  const persistRecent = useCallback(
    (updater) => {
      setRecent((prev) => {
        const next = typeof updater === "function" ? updater(prev) : updater;
        saveRecent(next, recentStorageKey, undefined, maxRecentItems);
        return next;
      });
    },
    [recentStorageKey, maxRecentItems],
  );

  const recordRecent = useCallback(
    (entry) => persistRecent((prev) => addRecent(prev, entry, maxRecentItems)),
    [persistRecent, maxRecentItems],
  );
  const removeRecentEntry = useCallback(
    (id) => persistRecent((prev) => removeRecent(prev, id, maxRecentItems)),
    [persistRecent, maxRecentItems],
  );
  const clearRecentPages = useCallback(() => {
    clearRecentStorage(recentStorageKey, undefined);
    setRecent([]);
  }, [recentStorageKey]);

  /* ---------------- Batch 2: favorites (Phase 5) ---------------- */

  const [favorites, setFavorites] = useState([]);
  useEffect(() => {
    setFavorites(loadFavorites(favoritesStorageKey, undefined, maxFavoriteItems));
  }, [favoritesStorageKey, maxFavoriteItems]);

  const persistFavorites = useCallback(
    (updater) => {
      setFavorites((prev) => {
        const next = typeof updater === "function" ? updater(prev) : updater;
        saveFavorites(next, favoritesStorageKey, undefined, maxFavoriteItems);
        return next;
      });
    },
    [favoritesStorageKey, maxFavoriteItems],
  );

  const addFavoriteEntry = useCallback(
    (entry) => persistFavorites((prev) => addFavorite(prev, entry, maxFavoriteItems)),
    [persistFavorites, maxFavoriteItems],
  );
  const removeFavoriteEntry = useCallback(
    (id) => persistFavorites((prev) => removeFavorite(prev, id, maxFavoriteItems)),
    [persistFavorites, maxFavoriteItems],
  );
  const toggleFavoriteEntry = useCallback(
    (entry) => persistFavorites((prev) => toggleFavorite(prev, entry, maxFavoriteItems)),
    [persistFavorites, maxFavoriteItems],
  );
  const clearFavoritePages = useCallback(() => {
    clearFavoritesStorage(favoritesStorageKey, undefined);
    setFavorites([]);
  }, [favoritesStorageKey]);
  const isFavoriteEntry = useCallback((id) => isFavorite(favorites, id), [favorites]);

  /* ---------------- Batch 2: contextual navigation (Phase 8) ---------------- */

  const currentPathname =
    typeof activeRouter.getCurrentPath === "function" ? activeRouter.getCurrentPath() : "";

  const navigationContextResolved = useMemo(() => {
    // explicit controlled context wins; else resolve from active route
    if (navigationContext !== null && navigationContext !== undefined)
      return normalizeNavigationContext(navigationContext);
    return resolveNavigationContext(contextResolver, currentPathname ?? "");
  }, [navigationContext, contextResolver, currentPathname]);

  const contextKey = navigationContextKey(navigationContextResolved);

  const [contextualRemote, setContextualRemote] = useState([]);
  const stableContextualItems = useStableValue(contextualItems);

  useEffect(() => {
    // reset on context change; no stale context after route change
    setContextualRemote([]);
    if (!contextualEndpoint || contextKey === "") return undefined;

    let cancelled = false;
    const controller = new AbortController();
    const ctx = navigationContextResolved;
    const sep = contextualEndpoint.includes("?") ? "&" : "?";
    const params = new URLSearchParams();
    if (ctx) {
      params.set("contextType", ctx.type);
      params.set("contextId", ctx.id);
      if (ctx.label) params.set("contextLabel", ctx.label);
    }
    const url = `${contextualEndpoint}${sep}${params.toString()}`;

    fetchNavigation(url, { signal: controller.signal })
      .then((config) => {
        if (!cancelled) setContextualRemote(config.items); // keyed + cancellation → no stale
      })
      .catch(() => {
        if (!cancelled) setContextualRemote([]); // safe; no crash
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [contextualEndpoint, contextKey, navigationContextResolved]);

  const contextualItemsAll = useMemo(() => {
    // contextual results only in matching context; none when no context; no stale
    if (!navigationContextResolved) return [];
    const local = stableContextualItems ?? [];
    const merged = [...local, ...contextualRemote];
    return filterNavigationByPermissions(filterDisabledItems(merged), userContext);
  }, [navigationContextResolved, stableContextualItems, contextualRemote, userContext]);

  const breadcrumb = useMemo(
    () => buildBreadcrumb(navigationContextResolved),
    [navigationContextResolved],
  );

  /** @type {NavbotContextValue} */
  const value = useMemo(
    () => ({
      items: items_,
      navigation: state.config,
      loading: state.loading,
      error: state.error,
      router: activeRouter,
      userContext,
      schemaVersion: state.config.version,
      // Batch 2
      commands,
      searchEndpoint,
      searchDebounceMs,
      minSearchLength,
      maxResults,
      recent,
      favorites,
      navigationContext: navigationContextResolved,
      contextualItems: contextualItemsAll,
      breadcrumb,
      recordRecent,
      clearRecent: clearRecentPages,
      removeRecent: removeRecentEntry,
      addFavorite: addFavoriteEntry,
      removeFavorite: removeFavoriteEntry,
      toggleFavorite: toggleFavoriteEntry,
      isFavorite: isFavoriteEntry,
      clearFavorites: clearFavoritePages,
      // UI Batch: notification adapter
      notificationAdapter: notificationAdapter ?? noopNotificationAdapter,
    }),
    [
      items_,
      state.config,
      state.loading,
      state.error,
      activeRouter,
      userContext,
      commands,
      searchEndpoint,
      searchDebounceMs,
      minSearchLength,
      maxResults,
      recent,
      favorites,
      navigationContextResolved,
      contextualItemsAll,
      breadcrumb,
      recordRecent,
      clearRecentPages,
      removeRecentEntry,
      addFavoriteEntry,
      removeFavoriteEntry,
      toggleFavoriteEntry,
      isFavoriteEntry,
      clearFavoritePages,
      notificationAdapter,
    ],
  );

  return <NavbotContext.Provider value={value}>{children}</NavbotContext.Provider>;
}
