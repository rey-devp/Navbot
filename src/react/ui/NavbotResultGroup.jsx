/** Neo-Brutalism + shadcn-style result group (Phase 4). role=group. @module react/ui/NavbotResultGroup */
import { cn } from "../../core/navbot-variant.js";

/** @param {Object} props @param {string} [props.label] @param {string} [props.className] @param {React.ReactNode} props.children */
export function NavbotResultGroup({ label, className, children, ...rest }) {
  return (
    <ul role="group" aria-label={label} className={cn("navbot-result-group", className)} {...rest}>
      {children}
    </ul>
  );
}
