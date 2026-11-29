/**
 * Batch 2 — custom commands + command registry (Phase 6). Framework-free.
 *
 * Command model (planning):
 * ```
 * {
 *   id, label, description, keywords, category: "Commands", permissions,
 *   execute: ({ router, userContext }) => { router.navigate("/projects/new"); }
 * }
 * ```
 *
 * Command kinds: navigation | action | external | confirmation.
 *
 * Security (Phase 0 + Phase 6):
 * - `execute` is a function **only from application code**.
 * - Remote endpoints may send **command metadata only**; never functions or executable code.
 * - Permission filtering (Batch 1 `hasRequiredPermissions` + `isFeatureEnabled`).
 * - Destructive / confirmation-required commands need confirmation flow; no dangerous action without validation.
 * - Limited context passed to `execute`. Backend re-validates authorization.
 * - Async commands supported; loading + error state exposed.
 *
 * @module core/command-registry
 */

import { hasRequiredPermissions, isFeatureEnabled } from "./navigation-filter.js";
import { NavbotError, NavbotValidationError } from "./navigation-schema.js";

/** Command kinds. */
export const COMMAND_KINDS = Object.freeze(["navigation", "action", "external", "confirmation"]);

/** Default category. */
export const DEFAULT_COMMAND_CATEGORY = "Commands";

/**
 * @typedef {Object} NavbotCommand
 * @property {string} id
 * @property {string} label
 * @property {string} [description]
 * @property {string[]} [keywords]
 * @property {string} [category="Commands"]
 * @property {string[]} [permissions]
 * @property {string} [featureFlag]
 * @property {boolean} [disabled]
 * @property {"navigation"|"action"|"external"|"confirmation"} [kind="action"]
 * @property {boolean} [destructive=false] requires confirmation
 * @property {boolean|string|{title?:string,message?:string,confirmLabel?:string,cancelLabel?:string}} [confirmation] confirmation requirement
 * @property {(context: CommandContext) => void|Promise<void>} execute app-provided only; never from remote
 * @property {string} [path] convenience for navigation commands (app still uses execute; not auto-executed)
 */

/**
 * @typedef {Object} CommandContext
 * @property {import("../router/router-adapter.js").RouterAdapter} router
 * @property {import("./navigation-schema.js").NavbotUserContext} userContext
 * @property {import("./navigation-context.js").NavigationContext|null} navigationContext
 * @property {() => void} close close the command palette
 * @property {unknown} [command] the command itself
 */

function isNonEmptyString(v) {
  return typeof v === "string" && v.trim() !== "";
}

/**
 * Validate a custom command. `execute` must be a function (app-provided).
 * Never throws; returns `{ valid, errors }`. Pure.
 * @param {unknown} command
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateCommand(command) {
  const errors = [];
  if (typeof command !== "object" || command === null || Array.isArray(command)) {
    return { valid: false, errors: ["command must be an object"] };
  }
  const c = /** @type {NavbotCommand} */ (command);
  if (!isNonEmptyString(c.id)) errors.push("command.id is required and must be a non-empty string");
  if (!isNonEmptyString(c.label))
    errors.push("command.label is required and must be a non-empty string");
  if (c.description !== undefined && typeof c.description !== "string")
    errors.push("command.description must be a string");
  if (
    c.keywords !== undefined &&
    (!Array.isArray(c.keywords) || !c.keywords.every((k) => typeof k === "string"))
  )
    errors.push("command.keywords must be an array of strings");
  if (c.category !== undefined && !isNonEmptyString(c.category))
    errors.push("command.category must be a non-empty string");
  if (
    c.permissions !== undefined &&
    (!Array.isArray(c.permissions) || !c.permissions.every((p) => isNonEmptyString(p)))
  )
    errors.push("command.permissions must be an array of non-empty strings");
  if (c.kind !== undefined && !COMMAND_KINDS.includes(c.kind))
    errors.push(`command.kind must be one of ${COMMAND_KINDS.join("|")}`);
  if (c.disabled !== undefined && typeof c.disabled !== "boolean")
    errors.push("command.disabled must be a boolean");
  if (c.destructive !== undefined && typeof c.destructive !== "boolean")
    errors.push("command.destructive must be a boolean");
  if (typeof c.execute !== "function")
    errors.push("command.execute must be a function (provided by application code only)");
  return { valid: errors.length === 0, errors };
}

/**
 * Does a command require confirmation? (`confirmation` set, or `destructive`, or kind="confirmation".)
 * @param {NavbotCommand} command
 */
export function requiresConfirmation(command) {
  if (command.kind === "confirmation") return true;
  if (command.destructive === true) return true;
  const c = command.confirmation;
  if (c === undefined || c === false) return false;
  return true; // true | string | {...}
}

/** Normalize confirmation info for UI. */
export function getConfirmation(command) {
  const c = command.confirmation;
  const base = {
    title: `Confirm ${command.label}`,
    message: `Are you sure you want to run “${command.label}”?`,
    confirmLabel: "Confirm",
    cancelLabel: "Cancel",
  };
  if (typeof c === "string") return { ...base, message: c };
  if (c && typeof c === "object") return { ...base, ...c };
  return base;
}

/** Permission + feature-flag + disabled filtering for commands. */
export function commandPassesPermission(command, userContext = {}) {
  if (command.disabled === true) return false;
  return hasRequiredPermissions(command, userContext) && isFeatureEnabled(command, userContext);
}

/** @param {NavbotCommand[]} commands @param {import("./navigation-schema.js").NavbotUserContext} [userContext] */
export function filterCommandsByPermission(commands, userContext = {}) {
  return (commands ?? []).filter((c) => commandPassesPermission(c, userContext));
}

/** Map a command to a SearchResult (category Commands; permission pre-filtered by caller). */
export function commandToResult(command, userContext = {}) {
  if (!commandPassesPermission(command, userContext)) return null;
  if (command.disabled === true) return null;
  return {
    id: `command:${command.id}`,
    label: command.label,
    type: "command",
    category: command.category ?? DEFAULT_COMMAND_CATEGORY,
    description: command.description,
    keywords: command.keywords,
    score: 0,
    source: "command",
    permissions: command.permissions,
    featureFlag: command.featureFlag,
    command,
  };
}

/**
 * Command registry (local app commands only). Validates on registration.
 * @param {NavbotCommand[]} [initial]
 */
export function createCommandRegistry(initial = []) {
  /** @type {Map<string, NavbotCommand>} */
  const commands = new Map();
  const add = (command) => {
    const { valid, errors } = validateCommand(command);
    if (!valid)
      throw new NavbotValidationError(`invalid command:\n- ${errors.join("\n- ")}`, errors);
    commands.set(command.id, command);
    return command;
  };
  for (const c of initial) add(c);
  return {
    add,
    remove: (id) => commands.delete(id),
    get: (id) => commands.get(id),
    has: (id) => commands.has(id),
    list: () => [...commands.values()],
    clear: () => commands.clear(),
    size: () => commands.size,
  };
}

/**
 * Execute a command safely. **Caller must have validated + permission-checked +
 * (if needed) obtained confirmation.** Wraps app `execute` in try/catch; supports
 * async; provides limited context. Returns `{ ok, error }`. Never throws.
 *
 * @param {NavbotCommand} command
 * @param {Omit<CommandContext, "command">} context
 * @returns {Promise<{ ok: boolean, error: NavbotError|null }>}
 */
export async function executeCommand(command, context) {
  try {
    const { valid, errors } = validateCommand(command);
    if (!valid)
      throw new NavbotValidationError(
        `cannot execute invalid command:\n- ${errors.join("\n- ")}`,
        errors,
      );
    if (!commandPassesPermission(command, context.userContext ?? {})) {
      throw new NavbotError(`command "${command.id}" not permitted`, "NAVBOT_COMMAND_FORBIDDEN");
    }
    await command.execute({ ...context, command });
    return { ok: true, error: null };
  } catch (cause) {
    const error =
      cause instanceof NavbotError
        ? cause
        : new NavbotError(
            cause instanceof Error ? cause.message : String(cause),
            "NAVBOT_COMMAND_ERROR",
            cause,
          );
    return { ok: false, error };
  }
}
