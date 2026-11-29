/**
 * Batch 2 — `NavbotCommandPalette` (Phase 2 + Phase 3 + Phase 9).
 *
 * Command palette UI: search input, grouped results, shortcut hint, close,
 * loading/empty/error/no-result/no-permission states, keyboard-first,
 * focus trap + restore, `aria-activedescendant`, listbox + option, dialog label.
 * Custom commands (Phase 6) + async + confirmation + loading + error.
 * Recent (Phase 4) + favorites (Phase 5). Resource search (Phase 7). Contextual (Phase 8).
 *
 * Does not break host layout (rendered in a dialog). No layout coupling.
 *
 * @module react/NavbotCommandPalette
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  RESULT_CATEGORY,
  buildSearchablePool,
  countPermissionFilteredOut,
  groupResultsByCategory,
  normalizeQuery,
  searchAll,
} from "../core/navigation-search.js";
import { flattenNavigation } from "../core/navigation-tree.js";
import { hasRequiredPermissions, isFeatureEnabled } from "../core/navigation-filter.js";
import { isValidNavigationPath, isSafeExternalUrl } from "../core/navigation-schema.js";
import {
  commandToResult,
  executeCommand,
  getConfirmation,
  requiresConfirmation,
} from "../core/command-registry.js";
import {
  DEFAULT_MIN_SEARCH_LENGTH,
  DEFAULT_SEARCH_DEBOUNCE_MS,
  fetchResourceSearch,
  meetsMinSearchLength,
} from "../core/resource-search.js";
import { isFavorite as isFavoriteEntry } from "../core/preference-store.js";
import { useNavbot } from "./useNavbot.js";
import { useNavbotNotification } from "./notifications/useNavbotNotification.js";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"]), select, textarea';

/**
 * @param {Object} props
 * @param {boolean} props.open
 * @param {() => void} props.onClose
 * @param {string} [props.placeholder="Search pages, data, or commands..."]
 * @param {(result: any) => void} [props.onSelect] callback when a result is chosen
 * @param {boolean} [props.closeOnSelect=true]
 * @param {boolean} [props.closeOnOutsideClick=false]
 * @param {number} [props.maxResults=50]
 * @param {string} [props.title="Navbot command palette"]
 * @param {React.RefObject<HTMLElement>} [props.restoreFocusTo] element to restore focus to on close
 */
export function NavbotCommandPalette({
  open,
  onClose,
  placeholder = "Search pages, data, or commands...",
  onSelect,
  closeOnSelect = true,
  closeOnOutsideClick = false,
  maxResults,
  title = "Navbot command palette",
  restoreFocusTo,
}) {
  const nav = useNavbot();
  const { notify } = useNavbotNotification();
  const {
    items,
    loading,
    error,
    router,
    userContext,
    commands = [],
    navigationContext = null,
    contextualItems = [],
    recent = [],
    favorites = [],
    searchEndpoint = null,
    searchDebounceMs = DEFAULT_SEARCH_DEBOUNCE_MS,
    minSearchLength = DEFAULT_MIN_SEARCH_LENGTH,
    maxResults: providerMaxResults,
    recordRecent,
    toggleFavorite,
  } = nav;

  const limit = maxResults ?? providerMaxResults ?? 50; // provider `maxResults`; component `maxResults`; default 50

  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  // remote resource search state (Phase 7 + Phase 9 states)
  const [remoteResources, setRemoteResources] = useState([]);
  const [remoteLoading, setRemoteLoading] = useState(false);
  const [remoteError, setRemoteError] = useState(null);

  // command execution state (Phase 6 + Phase 9)
  const [executingId, setExecutingId] = useState(null);
  const [commandError, setCommandError] = useState(null);
  const [pendingConfirmation, setPendingConfirmation] = useState(null); // command awaiting confirm

  const dialogRef = useRef(null);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const previouslyFocusedRef = useRef(null);

  // offline / endpoint unavailable (Phase 9)
  const [offline, setOffline] = useState(
    () => typeof navigator !== "undefined" && navigator.onLine === false,
  );
  useEffect(() => {
    const goOffline = () => setOffline(true);
    const goOnline = () => setOffline(false);
    window.addEventListener("offline", goOffline);
    window.addEventListener("online", goOnline);
    return () => {
      window.removeEventListener("offline", goOffline); // no listener leaks
      window.removeEventListener("online", goOnline);
    };
  }, []);

  /* ---------------- pools ---------------- */

  const flat = useMemo(() => flattenNavigation(items ?? []), [items]);

  const mainPool = useMemo(
    () => buildSearchablePool(items ?? [], userContext, { source: "local" }),
    [items, userContext],
  );

  const commandPool = useMemo(
    () => commands.map((c) => commandToResult(c, userContext)).filter(Boolean),
    [commands, userContext],
  );

  const contextualPool = useMemo(
    () =>
      buildSearchablePool(contextualItems ?? [], userContext, {
        source: "contextual",
        parent: navigationContext
          ? {
              id: navigationContext.id,
              label: navigationContext.label ?? navigationContext.id,
              type: navigationContext.type,
            }
          : undefined,
      }),
    [contextualItems, userContext, navigationContext],
  );

  // reconcile recent + favorites against current navigation + permission; drop invalid/unavailable
  const recentResults = useMemo(
    () => reconcileStored(recent, flat, userContext, RESULT_CATEGORY.RECENT, "recent"),
    [recent, flat, userContext],
  );
  const favoriteResults = useMemo(
    () => reconcileStored(favorites, flat, userContext, RESULT_CATEGORY.FAVORITES, "favorite"),
    [favorites, flat, userContext],
  );

  /* ---------------- remote resource search (debounce + abort + fallback) ---------------- */

  const normalizedQuery = normalizeQuery(query);

  useEffect(() => {
    if (!open) return;
    if (!searchEndpoint) {
      setRemoteResources([]);
      setRemoteError(null);
      setRemoteLoading(false);
      return;
    }
    // no request for empty/short query if not needed
    if (!meetsMinSearchLength(normalizedQuery, minSearchLength)) {
      setRemoteResources([]);
      setRemoteError(null);
      setRemoteLoading(false);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setRemoteLoading(true);
      setRemoteError(null);
      try {
        const results = await fetchResourceSearch(searchEndpoint, normalizedQuery, {
          signal: controller.signal,
          userContext,
        });
        if (!cancelled) setRemoteResources(results);
      } catch (e) {
        if (cancelled) return; // aborted previous request → ignore (no stale)
        // resource endpoint failure → local results remain; surface error (fallback)
        setRemoteError(e instanceof Error ? e.message : String(e));
        setRemoteResources([]);
      } finally {
        if (!cancelled) setRemoteLoading(false);
      }
    }, searchDebounceMs);

    return () => {
      cancelled = true;
      controller.abort(); // abort previous request
      clearTimeout(timer);
    };
  }, [normalizedQuery, searchEndpoint, searchDebounceMs, minSearchLength, open, userContext]);

  /* ---------------- results ---------------- */

  const results = useMemo(() => {
    return searchAll({
      main: mainPool,
      query,
      recent: recentResults,
      favorites: favoriteResults,
      extra: [...commandPool, ...contextualPool, ...remoteResources],
      maxResults: limit,
    });
  }, [
    mainPool,
    query,
    recentResults,
    favoriteResults,
    commandPool,
    contextualPool,
    remoteResources,
    limit,
  ]);

  const groups = useMemo(() => groupResultsByCategory(results), [results]);

  // keyboard order = visual order (grouped)
  const visualResults = useMemo(() => groups.flatMap((g) => g.results), [groups]);

  const permissionFilteredOut = useMemo(
    // count against the UNFILTERED navigation config (provider `items` are already permission-filtered)
    () => countPermissionFilteredOut(nav.navigation?.items ?? [], query, userContext),
    [nav.navigation, query, userContext],
  );

  // active index clamp
  useEffect(() => {
    setActiveIndex((i) => {
      if (visualResults.length === 0) return 0;
      if (i >= visualResults.length) return visualResults.length - 1;
      return i;
    });
  }, [visualResults.length]);

  useEffect(() => {
    setActiveIndex(0);
  }, [normalizedQuery]);

  /* ---------------- focus management (Phase 3 + Phase 9) ---------------- */

  useEffect(() => {
    if (!open) return;
    previouslyFocusedRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    // autofocus input; no focus lost
    const t = setTimeout(() => inputRef.current?.focus(), 0);
    return () => clearTimeout(t);
  }, [open]);

  const close = useCallback(() => {
    setQuery("");
    setPendingConfirmation(null);
    setCommandError(null);
    onClose?.();
    // restore focus to trigger
    const target = restoreFocusTo?.current ?? previouslyFocusedRef.current;
    if (target && typeof target.focus === "function") {
      setTimeout(() => target.focus(), 0);
    }
  }, [onClose, restoreFocusTo]);

  /* ---------------- keep selected visible ---------------- */

  useEffect(() => {
    const el = listRef.current?.querySelector(`[data-result-index="${activeIndex}"]`);
    if (el && typeof el.scrollIntoView === "function") el.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  /* ---------------- selection + command execution ---------------- */

  const runCommand = useCallback(
    async (command) => {
      if (!command) return;
      setCommandError(null);
      setExecutingId(command.id);
      const result = await executeCommand(command, {
        router,
        userContext,
        navigationContext,
        close,
      });
      setExecutingId(null);
      if (!result.ok) {
        const message = result.error?.message ?? "Command failed";
        setCommandError(message);
        notify?.error?.(`Command failed: ${command.label}`); // error notification; not duplicated
        return; // command error shown; palette stays open
      }
      notify?.success?.(`${command.label} completed`); // success notification
      if (closeOnSelect) close();
    },
    [router, userContext, navigationContext, close, closeOnSelect, notify],
  );

  const selectResult = useCallback(
    (result) => {
      if (!result) return;

      onSelect?.(result);

      // command result (Phase 6)
      if (result.type === "command" && result.command) {
        const command = result.command;
        if (requiresConfirmation(command)) {
          setPendingConfirmation(command); // confirmation flow; nothing runs yet
          return;
        }
        void runCommand(command);
        return;
      }

      // page/external/resource navigation
      const originalId =
        result.item?.id ?? result.id.replace(/^(recent|favorite|contextual|command|resource):/, "");
      const targetPath = result.path ?? result.item?.path;
      const targetUrl = result.url ?? result.item?.url;

      if (result.type === "external") {
        if (isSafeExternalUrl(targetUrl)) {
          if (typeof router.openExternal === "function") router.openExternal(targetUrl);
        }
      } else {
        const path = targetPath ?? result.item?.path;
        if (isValidNavigationPath(path)) {
          router.navigate(path);
          // record recent on successful navigation selection (Phase 4)
          recordRecent?.({
            id: originalId,
            label: result.label,
            path,
          });
        }
      }

      if (closeOnSelect) close();
    },
    [onSelect, router, recordRecent, closeOnSelect, close, runCommand],
  );

  const confirmPending = useCallback(() => {
    const command = pendingConfirmation;
    setPendingConfirmation(null);
    if (command) void runCommand(command);
  }, [pendingConfirmation, runCommand]);

  /* ---------------- keyboard (Phase 3) ---------------- */

  const onInputKeyDown = useCallback(
    (event) => {
      const count = visualResults.length;
      switch (event.key) {
        case "ArrowDown":
          event.preventDefault();
          if (count > 0) setActiveIndex((i) => (i + 1) % count); // wrap last→first
          break;
        case "ArrowUp":
          event.preventDefault();
          if (count > 0) setActiveIndex((i) => (i - 1 + count) % count); // wrap first→last
          break;
        case "Enter":
          event.preventDefault();
          if (pendingConfirmation) {
            confirmPending();
          } else if (count > 0) {
            selectResult(visualResults[activeIndex]);
          }
          break;
        case "Escape":
          event.preventDefault();
          event.stopPropagation();
          if (pendingConfirmation) {
            setPendingConfirmation(null); // Escape → back/cancel
          } else {
            close(); // Escape → close
          }
          break;
        case "Tab":
          // focus trap handled at dialog level
          break;
        default:
          break;
      }
    },
    [visualResults, activeIndex, pendingConfirmation, confirmPending, selectResult, close],
  );

  // focus trap on Tab within dialog + Escape close
  const onDialogKeyDown = useCallback(
    (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        if (pendingConfirmation) {
          setPendingConfirmation(null);
        } else {
          close();
        }
        return;
      }
      if (event.key !== "Tab") return;
      const root = dialogRef.current;
      if (!root) return;
      const focusable = Array.from(root.querySelectorAll(FOCUSABLE)).filter(
        (el) => el.offsetParent !== null || el === document.activeElement,
      );
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    },
    [pendingConfirmation, close],
  );

  if (!open) return null;

  const listboxId = "navbot-command-palette-listbox";
  const activeDescendant = visualResults.length > 0 ? `navbot-result-${activeIndex}` : undefined;
  const emptyQuery = normalizedQuery === "";
  const noResults = !loading && visualResults.length === 0;

  return (
    <div
      className="navbot-palette__backdrop navbot__palette-backdrop"
      onMouseDown={(e) => {
        // close on outside click if enabled
        if (closeOnOutsideClick && e.target === e.currentTarget) close();
      }}
    >
      <div
        ref={dialogRef}
        className="navbot-palette navbot__palette"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onKeyDown={onDialogKeyDown}
      >
        <div className="navbot-palette__header navbot__palette-header">
          <input
            ref={inputRef}
            className="navbot-palette__input navbot__palette-input"
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls={listboxId}
            aria-activedescendant={activeDescendant}
            aria-autocomplete="list"
            aria-label={placeholder}
            placeholder={placeholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onInputKeyDown}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
          />
          <button
            type="button"
            className="navbot-palette__close navbot__palette-close"
            aria-label="Close"
            onClick={close}
          >
            ×
          </button>
        </div>

        {/* shortcut hint */}
        <div className="navbot-palette__hint navbot__palette-hint" aria-hidden="true">
          <kbd>↑</kbd> <kbd>↓</kbd> navigate · <kbd>↵</kbd> select · <kbd>Esc</kbd> close ·{" "}
          <kbd>Ctrl/Cmd</kbd>+<kbd>K</kbd>
        </div>

        {/* contextual breadcrumb (Phase 8) */}
        {navigationContext ? (
          <nav className="navbot-palette__breadcrumb navbot__breadcrumb" aria-label="Breadcrumb">
            <span className="navbot__breadcrumb-item">Navigation</span>
            <span aria-hidden="true"> / </span>
            <span
              className="navbot__breadcrumb-item navbot__breadcrumb-current"
              aria-current="page"
            >
              {navigationContext.label ?? navigationContext.id}
            </span>
          </nav>
        ) : null}

        {/* states (Phase 9) */}
        {loading ? (
          <div className="navbot-palette__loading navbot__palette-loading" role="status">
            Loading navigation…
          </div>
        ) : null}
        {error && !loading ? (
          <div className="navbot-palette__error navbot__palette-error" role="alert">
            {error.message}
          </div>
        ) : null}
        {remoteLoading ? (
          <div className="navbot-palette__loading navbot__palette-remote-loading" role="status">
            Searching resources…
          </div>
        ) : null}
        {remoteError ? (
          <div className="navbot-palette__error navbot__palette-remote-error" role="alert">
            {remoteError}
          </div>
        ) : null}
        {commandError ? (
          <div className="navbot-palette__error navbot__palette-command-error" role="alert">
            {commandError}
          </div>
        ) : null}
        {executingId ? (
          <div className="navbot-palette__loading navbot__palette-executing" role="status">
            Running command…
          </div>
        ) : null}

        {/* permission-filtered empty state (Phase 9) */}
        {noResults && permissionFilteredOut > 0 && !emptyQuery ? (
          <div
            className="navbot-palette__no-permission navbot__palette-no-permission"
            role="status"
          >
            No accessible results. {permissionFilteredOut} item(s) hidden by permissions.
          </div>
        ) : null}

        {/* confirmation flow (Phase 6) */}
        {pendingConfirmation ? (
          <div
            className="navbot-palette__confirm navbot__palette-confirm"
            role="alertdialog"
            aria-label={getConfirmation(pendingConfirmation).title}
          >
            <p className="navbot-palette__confirm-message">
              {getConfirmation(pendingConfirmation).message}
            </p>
            <div className="navbot-palette__confirm-actions">
              <button
                type="button"
                className="navbot__palette-confirm-cancel"
                onClick={() => setPendingConfirmation(null)}
              >
                {getConfirmation(pendingConfirmation).cancelLabel}
              </button>
              <button
                type="button"
                className="navbot__palette-confirm-accept"
                onClick={confirmPending}
              >
                {getConfirmation(pendingConfirmation).confirmLabel}
              </button>
            </div>
          </div>
        ) : null}

        <ul
          ref={listRef}
          className="navbot-palette__list navbot__palette-list"
          id={listboxId}
          role="listbox"
          aria-label="Search results"
        >
          {groups.map((group) => (
            <li
              key={group.category}
              className="navbot-palette__group navbot__palette-group"
              role="presentation"
            >
              <div
                className="navbot-palette__group-label navbot__palette-group-label"
                role="presentation"
              >
                {group.category}
              </div>
              <ul
                className="navbot-palette__group-list navbot__palette-group-list"
                role="group"
                aria-label={group.category}
              >
                {group.results.map((result) => {
                  // flat index across groups for keyboard
                  const index = visualResults.indexOf(result);
                  const selected = index === activeIndex;
                  const favId = result.item?.id ?? result.id;
                  const canFavorite = result.type === "page" || result.type === "external";
                  const favorited = isFavoriteEntry(favorites, favId);
                  return (
                    <li
                      key={`${result.category}:${result.id}`}
                      id={`navbot-result-${index}`}
                      data-result-index={index}
                      role="option"
                      aria-selected={selected}
                      className={[
                        "navbot-palette__item",
                        "navbot__palette-item",
                        selected
                          ? "navbot-palette__item--selected navbot__palette-item--selected"
                          : "",
                        `navbot-palette__item--${result.type}`,
                      ]
                        .filter(Boolean)
                        .join(" ")}
                      onMouseDown={(e) => {
                        e.preventDefault(); // keep input focus
                        setActiveIndex(index);
                        selectResult(result);
                      }}
                    >
                      <span className="navbot-palette__item-main">
                        {result.icon ? (
                          <span className="navbot-palette__item-icon" aria-hidden="true">
                            {result.icon}
                          </span>
                        ) : null}
                        <span className="navbot-palette__item-label">{result.label}</span>
                        {result.parent ? (
                          <span className="navbot-palette__item-parent">{result.parent.label}</span>
                        ) : null}
                        {result.description ? (
                          <span className="navbot-palette__item-description">
                            {result.description}
                          </span>
                        ) : null}
                      </span>
                      <span className="navbot-palette__item-meta">
                        {result.type === "command" && executingId === result.command?.id ? (
                          <span role="status">running…</span>
                        ) : null}
                        {canFavorite ? (
                          <button
                            type="button"
                            className="navbot-palette__favorite navbot__palette-favorite"
                            aria-label={
                              favorited
                                ? `Remove ${result.label} from favorites`
                                : `Add ${result.label} to favorites`
                            }
                            aria-pressed={favorited}
                            onMouseDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleFavorite?.({
                                id: favId,
                                label: result.label,
                                path:
                                  result.path ??
                                  result.item?.path ??
                                  result.url ??
                                  result.item?.url ??
                                  "",
                              });
                            }}
                          >
                            {favorited ? "★" : "☆"}
                          </button>
                        ) : null}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>

        {/* empty query state */}
        {emptyQuery && !loading && visualResults.length === 0 && !remoteLoading ? (
          <div className="navbot-palette__empty-query navbot__palette-empty-query" role="status">
            Start typing to search pages, data, or commands…
          </div>
        ) : null}
        {/* no result state */}
        {!emptyQuery && noResults && permissionFilteredOut === 0 ? (
          <div className="navbot-palette__no-result navbot__palette-no-result" role="status">
            No results for “{query}”.
          </div>
        ) : null}
        {/* offline / endpoint unavailable state (Phase 9) */}
        {offline ? (
          <div className="navbot-palette__offline navbot__palette-offline" role="status">
            Offline — showing local results.
          </div>
        ) : null}
        {/* (remote error already shown above; local results remain) */}
      </div>
    </div>
  );
}

/**
 * Reconcile stored recent/favorite entries against current navigation + permission.
 * Drops entries no longer available / not permitted / invalid route. Category/source re-labeled.
 */
function reconcileStored(stored, flatItems, userContext, category, source) {
  const pool = flatItems
    .filter((i) => i.type !== "group" && i.disabled !== true)
    .filter((i) => hasRequiredPermissions(i, userContext) && isFeatureEnabled(i, userContext))
    .filter((i) =>
      i.type === "external" ? isSafeExternalUrl(i.url) : isValidNavigationPath(i.path),
    );

  const byId = new Map(pool.map((i) => [i.id, i]));
  const out = [];
  for (const s of stored ?? []) {
    const current = byId.get(s.id);
    if (!current) continue; // no longer available
    const result = {
      id: `${source}:${s.id}`,
      label: current.label ?? s.label,
      type: current.type === "external" ? "external" : "page",
      category,
      description: current.description,
      keywords: current.keywords,
      path: current.path ?? s.path,
      url: current.url,
      score: 0,
      source,
      permissions: current.permissions,
      featureFlag: current.featureFlag,
      icon: current.icon,
      item: current,
    };
    out.push(result);
  }
  return out;
}
