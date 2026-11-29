/** Neo-Brutalism + shadcn-style Alert (Phase 2 + visual state). @module react/ui/NavbotAlert */
import { navbotVariant } from "../../core/navbot-variant.js";

const ALERT_VARIANTS = {
  variant: {
    default: "navbot-alert--default",
    success: "navbot-alert--success",
    warning: "navbot-alert--warning",
    danger: "navbot-alert--danger",
    error: "navbot-alert--danger",
    info: "navbot-alert--info",
  },
};

/** @param {Object} props @param {string} [props.variant] @param {string} [props.className] @param {React.ReactNode} [props.title] @param {React.ReactNode} props.children */
export function NavbotAlert({
  variant = "default",
  className,
  title,
  children,
  role = "alert",
  ...rest
}) {
  return (
    <div
      role={role}
      className={navbotVariant(
        "navbot-alert",
        { variants: ALERT_VARIANTS, defaultVariants: { variant: "default" } },
        { variant },
        className,
      )}
      {...rest}
    >
      {title ? <div className="navbot-alert__title">{title}</div> : null}
      <div className="navbot-alert__body">{children}</div>
    </div>
  );
}
