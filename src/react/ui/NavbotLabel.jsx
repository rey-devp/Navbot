/** Neo-Brutalism + shadcn-style Label (Phase 2). Native `<label>`. @module react/ui/NavbotLabel */
import { forwardRef } from "react";
import { cn } from "../../core/navbot-variant.js";

/** @param {Object} props @param {string} [props.className] plus native label props. */
export const NavbotLabel = forwardRef(function NavbotLabel({ className, children, ...rest }, ref) {
  return (
    <label ref={ref} className={cn("navbot-label", className)} {...rest}>
      {children}
    </label>
  );
});
