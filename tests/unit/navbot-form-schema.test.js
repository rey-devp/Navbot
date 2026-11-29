import { describe, expect, it } from "vitest";

import { z } from "zod";
import { createProjectSchema, validateFormSchema, zodErrorToFieldErrors } from "../../src/index.js";

describe("form validation schema (Phase 5)", () => {
  const schema = createProjectSchema(z);

  it("createProjectSchema factory", () => {
    expect(typeof schema.safeParse).toBe("function");
    const ok = schema.safeParse({ name: "Alpha", description: "A" });
    expect(ok.success).toBe(true);
    const bad = schema.safeParse({});
    expect(bad.success).toBe(false);
  });

  it("validateFormSchema success", () => {
    const r = validateFormSchema(schema, { name: "Alpha", description: "Desc" });
    expect(r.success).toBe(true);
    expect(r.errors).toEqual({});
    expect(r.formErrors).toEqual([]);
  });

  it("validateFormSchema failure -> field errors", () => {
    const r = validateFormSchema(schema, { name: "", description: "x".repeat(600) });
    expect(r.success).toBe(false);
    expect(r.errors.name).toBe("Project name is required");
    expect(typeof r.errors.description).toBe("string");
    expect(r.errors.description.length).toBeGreaterThan(0);
    expect(Array.isArray(r.formErrors)).toBe(true);
  });

  it("validateFormSchema without schema -> success", () => {
    const r = validateFormSchema(undefined, { anything: 1 });
    expect(r.success).toBe(true);
  });

  it("zodErrorToFieldErrors maps issues", () => {
    const err = {
      issues: [
        { path: ["name"], message: "name required" },
        { path: ["name"], message: "name also bad" },
        { path: [], message: "form level" },
      ],
    };
    const out = zodErrorToFieldErrors(err);
    expect(out.name).toBe("name required");
    expect(out._form).toBe("form level");
    expect(zodErrorToFieldErrors(null)).toEqual({});
  });
});
