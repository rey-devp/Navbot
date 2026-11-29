/**
 * Neo-Brutalism + shadcn-style nested navigation tree (Phase 3). Batch1 router
 * adapter; nested groups collapse; page + external; **active route**; disabled;
 * icon slot; `className`. Keeps Batch1 `navbot__*` hooks. Safe external.
 * @module react/ui/NavbotNavigationTree
 */
import { useState } from "react";
import { isSafeExternalUrl, isValidNavigationPath } from "../../core/navigation-schema.js";
import { openExternalUrl } from "../../router/router-adapter.js";
import { cn } from "../../core/navbot-variant.js";

function cx(...parts) {
  return parts.filter(Boolean).join(" ");
}

function isActiveRoute(itemPath, currentPath) {
  if (!itemPath || !currentPath) return false;
  const norm = (p) => p.replace(/\/+$/, "") || "/";
  return norm(itemPath) === norm(currentPath);
}

/** @param {{ item: any, router: any, currentPath: string }} props */
function NavbotTreeGroup({ item, router, currentPath }) {
  const [expanded, setExpanded] = useState(true);
  const children = Array.isArray(item.children) ? item.children : [];
  return (
    <li
      className={cn(
        "navbot__group",
        "navbot-group",
        expanded ? "navbot__group--expanded" : "navbot__group--collapsed",
      )}
    >
      <button
        type="button"
        className="navbot__group-toggle navbot-group__toggle"
        aria-expanded={expanded}
        disabled={item.disabled}
        onClick={() => setExpanded((v) => !v)}
      >
        {item.icon ? (
          <span className="navbot__icon" aria-hidden="true">
            {item.icon}
          </span>
        ) : null}
        <span className="navbot__label">{item.label}</span>
      </button>
      {expanded && children.length > 0 ? (
        <ul className="navbot__list navbot__group-children navbot-group__children">
          {children.map((child) => (
            <NavbotTreeItem key={child.id} item={child} router={router} currentPath={currentPath} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

/** @param {{ item: any, router: any, currentPath: string }} props */
function NavbotTreeItem({ item, router, currentPath }) {
  if (item.type === "group")
    return <NavbotTreeGroup item={item} router={router} currentPath={currentPath} />;
  const active = item.type === "page" && isActiveRoute(item.path, currentPath);
  const disabled = item.disabled === true;

  if (item.type === "external") {
    const safeUrl = isSafeExternalUrl(item.url);
    return (
      <li
        className={cx(
          "navbot__item-wrapper",
          "navbot__item-wrapper--external",
          disabled && "navbot__item-wrapper--disabled",
        )}
      >
        <a
          className={cx(
            "navbot__item",
            "navbot__item--external",
            "navbot-item",
            disabled && "navbot__item--disabled",
          )}
          href={safeUrl ? item.url : undefined}
          target="_blank"
          rel="noopener noreferrer"
          aria-disabled={disabled || undefined}
          onClick={(event) => {
            event.preventDefault();
            if (disabled || !safeUrl) return;
            if (typeof router.openExternal === "function") router.openExternal(item.url);
            else openExternalUrl(item.url);
          }}
        >
          {item.icon ? (
            <span className="navbot__icon" aria-hidden="true">
              {item.icon}
            </span>
          ) : null}
          <span className="navbot__label">{item.label}</span>
        </a>
      </li>
    );
  }

  const validPath = isValidNavigationPath(item.path);
  return (
    <li
      className={cx(
        "navbot__item-wrapper",
        "navbot__item-wrapper--page",
        active && "navbot__item-wrapper--active",
        disabled && "navbot__item-wrapper--disabled",
      )}
    >
      <a
        className={cx(
          "navbot__item",
          "navbot__item--page",
          "navbot-item",
          active && "navbot__item--active",
          disabled && "navbot__item--disabled",
        )}
        href={validPath ? item.path : undefined}
        aria-current={active ? "page" : undefined}
        aria-disabled={disabled || undefined}
        onClick={(event) => {
          event.preventDefault();
          if (disabled || !validPath) return;
          router.navigate(item.path);
        }}
      >
        {item.icon ? (
          <span className="navbot__icon" aria-hidden="true">
            {item.icon}
          </span>
        ) : null}
        <span className="navbot__label">{item.label}</span>
      </a>
    </li>
  );
}

/** @param {Object} props @param {any[]} props.items @param {any} props.router @param {string} [props.className] */
export function NavbotNavigationTree({ items, router, className }) {
  const currentPath = typeof router?.getCurrentPath === "function" ? router.getCurrentPath() : "";
  return (
    <ul className={cn("navbot__list", "navbot-navigation-tree", className)}>
      {(items ?? []).map((item) => (
        <NavbotTreeItem key={item.id} item={item} router={router} currentPath={currentPath ?? ""} />
      ))}
    </ul>
  );
}
