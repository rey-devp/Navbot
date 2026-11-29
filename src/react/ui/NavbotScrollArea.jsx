/** Neo-Brutalism + shadcn-style Scroll area (Phase 2). @module react/ui/NavbotScrollArea */
import { cn } from "../../core/navbot-variant.js";

/** @param {Object} props @param {string} [props.className] @param {React.ReactNode} props.children */
export function NavbotScrollArea({ className, children, ...rest }) {
  return (
    <div className={cn("navbot-scroll-area", className)} {...rest}>
      {children}
    </div>
  );
}
