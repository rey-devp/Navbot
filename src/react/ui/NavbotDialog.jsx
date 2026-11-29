/**
 * Neo-Brutalism + shadcn-style Dialog (Phase 2 + Phase 4 + Phase 8).
 * `role=dialog`, `aria-modal`, title + description, keyboard, **focus trap**,
 * **restore focus**, Escape, not breaking layout. Lightweight (no Radix runtime).
 * @module react/ui/NavbotDialog
 */
import { useEffect, useId, useRef } from "react";
import { cn } from "../../core/navbot-variant.js";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"]), select, textarea';

/**
 * @param {Object} props
 * @param {boolean} props.open
 * @param {() => void} [props.onClose]
 * @param {React.ReactNode} [props.title]
 * @param {React.ReactNode} [props.description]
 * @param {React.ReactNode} props.children
 * @param {string} [props.className]
 * @param {boolean} [props.closeOnEscape=true]
 * @param {string} [props.ariaLabel] fallback label when no title
 * @param {"dialog"|"alertdialog"} [props.role="dialog"] ARIA role; alertdialog for confirmations
 */
export function NavbotDialog({
  open,
  onClose,
  title,
  description,
  children,
  className,
  closeOnEscape = true,
  ariaLabel,
  role = "dialog",
}) {
  const dialogRef = useRef(null);
  const previouslyFocusedRef = useRef(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    if (!open) return undefined;
    previouslyFocusedRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const t = setTimeout(() => {
      const first = dialogRef.current?.querySelector(FOCUSABLE);
      (first ?? dialogRef.current)?.focus?.();
    }, 0);
    return () => {
      clearTimeout(t);
      const target = previouslyFocusedRef.current; // restore focus
      if (target && typeof target.focus === "function") setTimeout(() => target.focus(), 0);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape" && closeOnEscape) {
        event.preventDefault();
        onClose?.();
        return;
      }
      if (event.key !== "Tab") return; // focus trap
      const root = dialogRef.current;
      if (!root) return;
      const focusable = Array.from(root.querySelectorAll(FOCUSABLE)).filter(
        (el) => el.offsetParent !== null || el === document.activeElement,
      );
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true); // cleanup; no leak
  }, [open, closeOnEscape, onClose]);

  if (!open) return null;

  return (
    <div
      className="navbot-dialog__backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        ref={dialogRef}
        role={role}
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-label={!title ? ariaLabel : undefined}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className={cn("navbot-dialog", className)}
      >
        {title ? (
          <h2 id={titleId} className="navbot-dialog__title">
            {title}
          </h2>
        ) : null}
        {description ? (
          <p id={descId} className="navbot-dialog__description">
            {description}
          </p>
        ) : null}
        {children}
      </div>
    </div>
  );
}
