/**
 * Neo-Brutalism + shadcn-style Confirmation Dialog (Phase 7). Destructive
 * action requires confirmation; danger variant; cancel; loading while action
 * runs; close on success; error shown; keyboard; restore focus.
 * @module react/ui/NavbotConfirmDialog
 */
import { useState } from "react";
import { cn } from "../../core/navbot-variant.js";
import { NavbotDialog } from "./NavbotDialog.jsx";
import { NavbotButton } from "./NavbotButton.jsx";

/**
 * @param {Object} props
 * @param {boolean} props.open
 * @param {() => void} [props.onCancel]
 * @param {() => void|Promise<void>} props.onConfirm
 * @param {React.ReactNode} [props.title="Are you sure?"]
 * @param {React.ReactNode} [props.message]
 * @param {string} [props.confirmLabel="Confirm"]
 * @param {string} [props.cancelLabel="Cancel"]
 * @param {boolean} [props.destructive=false] danger variant
 * @param {string} [props.className]
 * @param {(message: string) => void} [props.onSuccess] called after successful action (notification hook)
 */
export function NavbotConfirmDialog({
  open,
  onCancel,
  onConfirm,
  title = "Are you sure?",
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  className,
  onSuccess,
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleConfirm = async () => {
    setError(null);
    setLoading(true);
    try {
      await onConfirm?.(); // async supported
      setLoading(false);
      onSuccess?.(typeof title === "string" ? title : "Action completed"); // notification result
      // closing handled by caller after success; also call onCancel to close
      onCancel?.(); // close dialog after success
    } catch (e) {
      setLoading(false);
      setError(e instanceof Error ? e.message : String(e)); // error action still displayed; dialog not closed
    }
  };

  return (
    <NavbotDialog
      open={open}
      onClose={loading ? undefined : onCancel}
      title={title}
      description={message}
      className={cn("navbot-confirm-dialog", className)}
      ariaLabel="Confirmation"
      role="alertdialog"
      closeOnEscape={!loading}
    >
      {error ? (
        <p className="navbot-confirm__error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="navbot-confirm__actions">
        <NavbotButton
          variant="outline"
          onClick={onCancel}
          disabled={loading}
          className="navbot-confirm__cancel"
        >
          {cancelLabel}
        </NavbotButton>
        <NavbotButton
          variant={destructive ? "danger" : "primary"}
          onClick={handleConfirm}
          loading={loading}
          className="navbot-confirm__accept"
        >
          {confirmLabel}
        </NavbotButton>
      </div>
    </NavbotDialog>
  );
}
