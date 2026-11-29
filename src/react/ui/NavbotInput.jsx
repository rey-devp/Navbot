/**
 * Neo-Brutalism + shadcn-style Input (Phase 2). `className`, disabled, focus,
 * `aria-invalid`, associated label (NavbotLabel), no global CSS. Native `<input>`.
 * @module react/ui/NavbotInput
 */
import { forwardRef } from "react";
import { cn } from "../../core/navbot-variant.js";

/** @param {Object} props @param {string} [props.className] @param {boolean} [props.invalid] plus native input props. */
export const NavbotInput = forwardRef(function NavbotInput(
  { className, invalid, type = "text", ...rest },
  ref,
) {
  return (
    <input
      ref={ref}
      type={type}
      aria-invalid={invalid || rest["aria-invalid"] || undefined}
      data-invalid={invalid ? "true" : undefined}
      className={cn("navbot-input", invalid && "navbot-input--invalid", className)}
      {...rest}
    />
  );
});
