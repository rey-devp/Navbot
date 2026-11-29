/**
 * `<Navbot />` — minimal lightweight navigation UI (Batch 1 Phase 7) + Batch 2
 * `commandPalette`. Reads items, loading and error from `<NavbotProvider>`.
 * Batch 1 inline list by default; `commandPalette` renders the Batch 2 command
 * palette (`Ctrl/Cmd+K`, search, keyboard, recent, favorites, commands, ...).
 * Styling hooks: `className`, stable `navbot__*` classes, `data-navbot-theme`;
 * see `styles.css`. Does not break host layout.
 *
 * @module react/Navbot
 */

import { useCallback, useId, useRef, useState } from "react";

import { isSafeExternalUrl, isValidNavigationPath } from "../core/navigation-schema.js";
import { openExternalUrl } from "../router/router-adapter.js";
import { useNavbot } from "./useNavbot.js";
import { NavbotCommandPalette } from "./NavbotCommandPalette.jsx";
import { useCommandShortcut } from "./use-command-shortcut.js";

/** @typedef {import("../core/navigation-schema.js").NavItem} NavItem */
/** @typedef {import("../router/router-adapter.js").RouterAdapter} RouterAdapter */

function cx(...parts) {
  return parts.filter(Boolean).join(" ");
}

/** @param {{ item: NavItem, router: RouterAdapter }} props */
function NavbotPageLink({ item, router }) {
  const validPath = isValidNavigationPath(item.path);
  return (
    <a
      className={cx("navbot__item", "navbot__item--page")}
      href={validPath ? /** @type {string} */ (item.path) : undefined}
      onClick={(event) => {
        event.preventDefault();
        if (validPath) router.navigate(/** @type {string} */ (item.path));
      }}
    >
      {item.icon ? (
        <span className="navbot__icon" aria-hidden="true">
          {item.icon}
        </span>
      ) : null}
      <span className="navbot__label">{item.label}</span>
    </a>
  );
}

/** @param {{ item: NavItem, router: RouterAdapter }} props */
function NavbotExternalLink({ item, router }) {
  const safeUrl = isSafeExternalUrl(item.url);
  return (
    <a
      className={cx("navbot__item", "navbot__item--external")}
      href={safeUrl ? /** @type {string} */ (item.url) : undefined}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(event) => {
        event.preventDefault();
        if (!safeUrl) return;
        if (typeof router.openExternal === "function")
          router.openExternal(/** @type {string} */ (item.url));
        else openExternalUrl(/** @type {string} */ (item.url));
      }}
    >
      {item.icon ? (
        <span className="navbot__icon" aria-hidden="true">
          {item.icon}
        </span>
      ) : null}
      <span className="navbot__label">{item.label}</span>
    </a>
  );
}

/** @param {{ item: NavItem, router: RouterAdapter }} props */
function NavbotGroup({ item, router }) {
  const [expanded, setExpanded] = useState(true);
  const children = Array.isArray(item.children) ? item.children : [];
  return (
    <li
      className={cx(
        "navbot__group",
        expanded ? "navbot__group--expanded" : "navbot__group--collapsed",
      )}
    >
      <button
        type="button"
        className="navbot__group-toggle"
        aria-expanded={expanded}
        onClick={() => setExpanded((value) => !value)}
      >
        {item.icon ? (
          <span className="navbot__icon" aria-hidden="true">
            {item.icon}
          </span>
        ) : null}
        <span className="navbot__label">{item.label}</span>
      </button>
      {expanded && children.length > 0 ? (
        <ul className="navbot__list navbot__group-children">
          {children.map((child) => (
            <NavbotItem key={child.id} item={child} router={router} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

/** @param {{ item: NavItem, router: RouterAdapter }} props */
function NavbotItem({ item, router }) {
  if (item.type === "group") return <NavbotGroup item={item} router={router} />;
  return (
    <li className={cx("navbot__item-wrapper", `navbot__item-wrapper--${item.type}`)}>
      {item.type === "external" ? (
        <NavbotExternalLink item={item} router={router} />
      ) : (
        <NavbotPageLink item={item} router={router} />
      )}
    </li>
  );
}

/**
 * @param {Object} props
 * @param {string} [props.className] Extra class on the root element.
 * @param {string} [props.theme] Basic theme name → `data-navbot-theme` + `navbot--theme-<name>`. Default "light".
 * @param {string} [props.label] Accessible label for the navigation landmark. Default "Navigation".
 * @param {string} [props.triggerLabel] Text for the trigger button. Default "Navbot".
 * @param {boolean} [props.defaultOpen] Whether the panel starts open. Default false.
 *
 * Batch 2 (optional; additive):
 * @param {boolean} [props.commandPalette=false] render the command palette instead of the inline list.
 * @param {string|false} [props.shortcut="mod+k"] keyboard shortcut; `false` disables. `Ctrl/Cmd + K`.
 * @param {string} [props.placeholder="Search pages, data, or commands..."]
 * @param {(result: any) => void} [props.onSelect] callback when a palette result is chosen.
 * @param {boolean} [props.closeOnOutsideClick=false] close palette on outside click.
 */
export function Navbot({
  className,
  theme = "light",
  label = "Navigation",
  triggerLabel = "Navbot",
  defaultOpen = false,
  // Batch 2
  commandPalette = false,
  shortcut = "mod+k",
  placeholder = "Search pages, data, or commands...",
  onSelect,
  closeOnOutsideClick = false,
}) {
  const { items, loading, error, router } = useNavbot();
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();
  const triggerRef = useRef(null);

  /* Batch 2: `Ctrl/Cmd + K` opens palette; conflicts prevented; cleanup on unmount. */
  const openPalette = useCallback(() => {
    if (commandPalette) setOpen(true);
  }, [commandPalette]);
  useCommandShortcut(commandPalette ? shortcut : false, openPalette);

  const closePalette = useCallback(() => setOpen(false), []);

  const empty = !loading && items.length === 0;

  return (
    <div
      className={cx("navbot", `navbot--theme-${theme}`, className)}
      data-navbot-theme={theme}
      data-navbot-loading={loading ? "true" : "false"}
    >
      <button
        ref={triggerRef}
        type="button"
        className="navbot__trigger"
        aria-expanded={open}
        aria-controls={commandPalette ? undefined : panelId}
        onClick={() => setOpen((value) => !value)}
      >
        {triggerLabel}
      </button>

      {/* Batch 2: command palette mode */}
      {commandPalette ? (
        <NavbotCommandPalette
          open={open}
          onClose={closePalette}
          placeholder={placeholder}
          onSelect={onSelect}
          closeOnOutsideClick={closeOnOutsideClick}
          restoreFocusTo={triggerRef}
        />
      ) : null}

      {open && !commandPalette ? (
        <div className="navbot__panel" id={panelId} role="navigation" aria-label={label}>
          {loading ? (
            <div className="navbot__loading" role="status" aria-live="polite">
              Loading navigation…
            </div>
          ) : null}

          {!loading && error ? (
            <div className="navbot__error" role="alert">
              {error.message}
            </div>
          ) : null}

          {items.length > 0 ? (
            <ul className="navbot__list">
              {items.map((item) => (
                <NavbotItem key={item.id} item={item} router={router} />
              ))}
            </ul>
          ) : null}

          {empty && !error ? (
            <div className="navbot__empty" role="status">
              No navigation items.
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
