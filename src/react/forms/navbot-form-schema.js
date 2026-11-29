/**
 * Batch-2-UI Phase 5 — Zod schema integration helpers (Phase 0 recommendation: `zed` = `zod`).
 * `zod` is an OPTIONAL peer dependency: this module does NOT import `zod` statically, so
 * basic Navbot works without it. Pass an existing Zod schema instance from the app.
 * NOT added to core navigation engine.
 * @module react/forms/navbot-form-schema
 */

/**
 * Map a Zod error to a flat field-error object `{ [fieldName]: message }`
 * (form error mapping; error associated with field). Never throws.
 * @param {unknown} error ZodError or anything
 * @returns {Record<string, string>}
 */
export function zodErrorToFieldErrors(error) {
  /** @type {Record<string, string>} */
  const out = {};
  const issues = /** @type {any} */ (error)?.issues ?? /** @type {any} */ (error)?.errors ?? [];
  if (Array.isArray(issues)) {
    for (const issue of issues) {
      const key =
        Array.isArray(issue?.path) && issue.path.length > 0 ? issue.path.join(".") : "_form";
      if (out[key] === undefined && typeof issue?.message === "string") out[key] = issue.message;
    }
  }
  return out;
}

/**
 * Validate `data` against a Zod schema. Returns `{ success, data, errors }`. Never throws.
 * @param {any} schema Zod schema instance provided by the app (optional peer `zod`).
 * @param {unknown} data
 * @returns {{ success: boolean, data: any, errors: Record<string, string>, formErrors: string[] }}
 */
export function validateFormSchema(schema, data) {
  if (!schema || typeof schema.safeParse !== "function") {
    return { success: true, data, errors: {}, formErrors: [] };
  }
  const result = schema.safeParse(data);
  if (result.success) return { success: true, data: result.data, errors: {}, formErrors: [] };
  const errors = zodErrorToFieldErrors(result.error);
  return { success: false, data, errors, formErrors: Object.values(errors) };
}

/**
 * Factory for a `createProject`-style Zod schema. App must pass its own `zod` instance.
 * Example:
 *   import { z } from "zod";
 *   import { createProjectSchema } from "navbot";
 *   const schema = createProjectSchema(z);
 * @param {any} z Zod instance from the app's optional `zod` peer.
 * @returns {any} Zod schema object.
 */
export function createProjectSchema(z) {
  return z.object({
    name: z.string().min(1, "Project name is required"),
    description: z.string().max(500).optional(),
  });
}
