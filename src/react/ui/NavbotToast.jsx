/**
 * Neo-Brutalism + shadcn-style Toast (Phase 2 + Phase 6 + Phase 8).
 * success / error / warning / info; `aria-live`; `role=status`/`alert`;
 * `className`; not the only way to convey error. Works standalone.
 * @module react/ui/NavbotToast
 */
import { navbotVariant } from "../../core/navbot-variant.js";

const TOAST_VARIANTS = {
  variant: {
    success: "navbot-toast--success",
    error: "navbot-toast--error",
    warning: "navbot-toast--warning",
    info: "navbot-toast--info",
    default: "navbot-toast--info",
  },
};

/** @param {Object} props @param {"success"|"error"|"warning"|"info"} [props.variant="info"] @param {string} [props.message] @param {string} [props.className] @param {React.ReactNode} [props.children] */
export function NavbotToast({ variant = "info", message, className, children, ...rest }) {
  const isError = variant === "error";
  return (
    <div
      role={isError ? "alert" : "status"}
      aria-live={isError ? "assertive" : "polite"}
      className={navbotVariant(
        "navbot-toast",
        { variants: TOAST_VARIANTS, defaultVariants: { variant: "info" } },
        { variant },
        className,
      )}
      {...rest}
    >
      {message ?? children}
    </div>
  );
}
