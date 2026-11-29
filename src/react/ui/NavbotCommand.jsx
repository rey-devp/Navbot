/** Neo-Brutalism + shadcn-style Command container (Phase 2). @module react/ui/NavbotCommand */
import { cn } from "../../core/navbot-variant.js";

/** @param {Object} props @param {string} [props.className] @param {React.ReactNode} props.children plus native props. */
export function NavbotCommand({ className, children, ...rest }) {
  return (
    <div className={cn("navbot-command", className)} {...rest}>
      {children}
    </div>
  );
}
