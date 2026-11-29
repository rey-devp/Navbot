/**
 * `useNavbot` hook (Phase 4). Only usable inside `<NavbotProvider>`.
 * @module react/useNavbot
 */

import { useContext } from "react";

import { NavbotError } from "../core/navigation-schema.js";
import { NavbotContext } from "./NavbotProvider.jsx";

/**
 * Read navigation state from the nearest provider.
 *
 * Returns `{ items, navigation, loading, error, router, userContext, schemaVersion }`.
 * `items` are normalized, `disabled`-filtered, permission/feature-flag filtered.
 *
 * @returns {import("./NavbotProvider.jsx").NavbotContextValue}
 * @throws {NavbotError} if used outside `<NavbotProvider>`.
 */
export function useNavbot() {
  const context = useContext(NavbotContext);
  if (context === null || context === undefined) {
    throw new NavbotError(
      "useNavbot() must be used within a <NavbotProvider>. Wrap your app with <NavbotProvider>.",
      "NAVBOT_PROVIDER_MISSING",
    );
  }
  return context;
}
