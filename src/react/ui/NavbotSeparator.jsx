/** Neo-Brutalism + shadcn-style Separator (Phase 2). @module react/ui/NavbotSeparator */
import { cn } from "../../core/navbot-variant.js";

/** @param {Object} props @param {"horizontal"|"vertical"} [props.orientation="horizontal"] @param {string} [props.className] */
export function NavbotSeparator({ orientation = "horizontal", className, ...rest }) {
  return (
    <div
      role="separator"
      aria-orientation={orientation}
      className={cn("navbot-separator", `navbot-separator--${orientation}`, className)}
      {...rest}
    />
  );
}
