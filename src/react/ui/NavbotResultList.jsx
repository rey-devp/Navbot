/** Neo-Brutalism + shadcn-style result list (Phase 4). role=listbox. @module react/ui/NavbotResultList */
import { forwardRef } from "react";
import { cn } from "../../core/navbot-variant.js";

/** @param {Object} props @param {string} [props.className] @param {string} [props.ariaLabel="Search results"] @param {React.ReactNode} props.children */
export const NavbotResultList = forwardRef(function NavbotResultList(
  { className, ariaLabel = "Search results", children, ...rest },
  ref,
) {
  return (
    <ul
      ref={ref}
      role="listbox"
      aria-label={ariaLabel}
      className={cn(
        "navbot-result-list",
        "navbot-palette__list",
        "navbot__palette-list",
        className,
      )}
      {...rest}
    >
      {children}
    </ul>
  );
});
