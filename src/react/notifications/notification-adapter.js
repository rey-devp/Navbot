/**
 * Batch-2-UI Phase 6 — Notification system. Abstraction layer; NOT called from
 * core engine; provider optional; **default no-op adapter**; can be disabled;
 * notification NOT sent to server; no duplicate for one action; default duration;
 * `aria-live`. `success/error/warning/info`.
 *
 * Sonner adapter `createSonnerNotificationAdapter(toast)` (sonner optional peer;
 * app installs sonner + renders `<Toaster/>`).
 * @module react/notifications/notification-adapter
 */

/** Notification levels. */
export const NOTIFICATION_LEVELS = Object.freeze(["success", "error", "warning", "info"]);

/** Default duration in ms (`0` = sticky). */
export const DEFAULT_NOTIFICATION_DURATION_MS = 4000;

/**
 * @typedef {Object} NotificationAdapter
 * @property {(message: string, options?: object) => void} success
 * @property {(message: string, options?: object) => void} error
 * @property {(message: string, options?: object) => void} warning
 * @property {(message: string, options?: object) => void} info
 */

/** No-op adapter: Navbot works without a notification library. */
export const noopNotificationAdapter = Object.freeze({
  success() {},
  error() {},
  warning() {},
  info() {},
});

/**
 * Build a complete adapter; missing methods no-op. `enabled=false` → all no-op (notification can be disabled).
 * @param {Partial<NotificationAdapter>} [partial]
 * @param {{ enabled?: boolean, durationMs?: number }} [options]
 * @returns {NotificationAdapter}
 */
export function createNotificationAdapter(partial = {}, options = {}) {
  const enabled = options.enabled !== false;
  const wrap = (fn) => (message, opts) => {
    if (!enabled || typeof fn !== "function") return;
    fn(message, { duration: options.durationMs ?? DEFAULT_NOTIFICATION_DURATION_MS, ...opts });
  };
  return {
    success: wrap(partial.success),
    error: wrap(partial.error),
    warning: wrap(partial.warning),
    info: wrap(partial.info),
  };
}

/** Disabled adapter (notification disabled). */
export const disabledNotificationAdapter = Object.freeze({
  success() {},
  error() {},
  warning() {},
  info() {},
});

/**
 * Sonner adapter (optional `sonner`). App installs sonner + renders `<Toaster />`.
 * `createSonnerNotificationAdapter(toast)`.
 * @param {{ success: Function, error: Function, warning: Function, info: Function, message?: Function }} toast
 * @returns {NotificationAdapter}
 */
export function createSonnerNotificationAdapter(toast) {
  return createNotificationAdapter({
    success: (message, options) => toast.success(message, options),
    error: (message, options) => toast.error(message, options),
    warning: (message, options) => toast.warning(message, options),
    info: (message, options) => (toast.info ?? toast.message ?? toast)(message, options),
  });
}
