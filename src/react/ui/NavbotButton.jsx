/**
 * Source-owned shadcn/ui Button adapted with Navbot Neo-Brutalism tokens (Phase 2). `className` override, variant,
 * size, disabled, loading, pressed, hover, focus, keyboard (native `<button>`),
 * no global CSS dependency, no style leakage. Usable without command palette.
 * @module react/ui/NavbotButton
 */
import { forwardRef } from "react";
import { cn, navbotVariant } from "../../core/navbot-variant.js";

const BUTTON_VARIANTS = {
  variant: {
    primary: "navbot-button--variant-primary",
    secondary: "navbot-button--variant-secondary",
    cta: "navbot-button--variant-cta",
    danger: "navbot-button--variant-danger",
    destructive: "navbot-button--variant-destructive",
    outline: "navbot-button--variant-outline",
    ghost: "navbot-button--variant-ghost",
    default: "navbot-button--variant-default",
  },
  size: {
    default: "navbot-button--size-default",
    sm: "navbot-button--size-sm",
    lg: "navbot-button--size-lg",
    icon: "navbot-button--size-icon",
  },
};

/**
 * @param {Object} props
 * @param {"primary"|"secondary"|"cta"|"danger"|"destructive"|"outline"|"ghost"|"default"} [props.variant="primary"]
 * @param {"default"|"sm"|"lg"|"icon"} [props.size="default"]
 * @param {boolean} [props.disabled=false]
 * @param {boolean} [props.loading=false]
 * @param {boolean} [props.pressed=false]
 * @param {string} [props.className]
 * @param {React.ReactNode} [props.children]
 * plus all native `<button>` props.
 */
export const NavbotButton = forwardRef(function NavbotButton(
  {
    variant = "primary",
    size = "default",
    disabled = false,
    loading = false,
    pressed = false,
    className,
    children,
    type = "button",
    ...rest
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-disabled={disabled || loading || undefined}
      aria-pressed={pressed || undefined}
      aria-busy={loading || undefined}
      data-loading={loading ? "true" : undefined}
      className={navbotVariant(
        "navbot-button",
        { variants: BUTTON_VARIANTS, defaultVariants: { variant: "primary", size: "default" } },
        { variant, size },
        cn(loading && "navbot-button--loading", pressed && "navbot-button--pressed", className),
      )}
      {...rest}
    >
      {loading ? <span className="navbot-button__spinner" aria-hidden="true" /> : null}
      {children}
    </button>
  );
});
