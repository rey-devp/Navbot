/** Neo-Brutalism + shadcn-style Badge (Phase 2). variant, size, className. @module react/ui/NavbotBadge */
import { navbotVariant } from "../../core/navbot-variant.js";

const BADGE_VARIANTS = {
  variant: {
    default: "navbot-badge--default",
    primary: "navbot-badge--primary",
    secondary: "navbot-badge--secondary",
    success: "navbot-badge--success",
    warning: "navbot-badge--warning",
    danger: "navbot-badge--danger",
    outline: "navbot-badge--outline",
  },
};

/** @param {Object} props @param {string} [props.variant] @param {string} [props.className] @param {React.ReactNode} props.children */
export function NavbotBadge({ variant = "default", className, children, ...rest }) {
  return (
    <span
      className={navbotVariant(
        "navbot-badge",
        { variants: BADGE_VARIANTS, defaultVariants: { variant: "default" } },
        { variant },
        className,
      )}
      {...rest}
    >
      {children}
    </span>
  );
}
