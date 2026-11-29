/**
 * Batch-2-UI Phase 6 — `useNavbotNotification`. Reads `notificationAdapter`
 * from `<NavbotProvider notificationAdapter={...}>`; default no-op. Safe outside
 * any notification provider (won't crash). NOT called from core.
 * @module react/notifications/useNavbotNotification
 */
import { useCallback, useContext } from "react";
import { NavbotContext } from "../NavbotProvider.jsx";
import { noopNotificationAdapter } from "./notification-adapter.js";

/**
 * @returns {{ notify: import("./notification-adapter.js").NotificationAdapter, success, error, warning, info, adapter }}
 */
export function useNavbotNotification() {
  // Notification is optional; Navbot works without a provider adapter.
  const ctx = useContext(NavbotContext);
  const adapter = ctx?.notificationAdapter ?? noopNotificationAdapter;
  const safe = adapter ?? noopNotificationAdapter;

  const success = useCallback((message, options) => safe.success?.(message, options), [safe]);
  const error = useCallback((message, options) => safe.error?.(message, options), [safe]);
  const warning = useCallback((message, options) => safe.warning?.(message, options), [safe]);
  const info = useCallback((message, options) => safe.info?.(message, options), [safe]);

  return { notify: safe, success, error, warning, info, adapter: safe };
}
