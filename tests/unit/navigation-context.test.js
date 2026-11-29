import { describe, expect, it } from "vitest";

import {
  buildBreadcrumb,
  navigationContextKey,
  normalizeNavigationContext,
  resolveNavigationContext,
} from "../../src/index.js";

describe("navigation context model + resolution", () => {
  it("model { type, id, label }", () => {
    expect(
      normalizeNavigationContext({ type: "project", id: "project-alpha", label: "Project Alpha" }),
    ).toEqual({
      type: "project",
      id: "project-alpha",
      label: "Project Alpha",
    });
  });
  it("invalid context → null (safe)", () => {
    expect(normalizeNavigationContext(null)).toBeNull();
    expect(normalizeNavigationContext({})).toBeNull();
    expect(normalizeNavigationContext({ id: "x" })).toBeNull();
    expect(normalizeNavigationContext("nope")).toBeNull();
    expect(normalizeNavigationContext({ type: "", id: "x" })).toBeNull();
  });
  it("context resolution from active route (planning example)", () => {
    // planning example: `if (pathname.startsWith("/projects/")) return { type: "project" }; return null;`
    const contextResolver = ({ pathname }) =>
      pathname.startsWith("/projects/") ? { type: "project" } : null;
    expect(resolveNavigationContext(contextResolver, "/projects/alpha")).toEqual({
      type: "project",
    });
    expect(resolveNavigationContext(contextResolver, "/other")).toBeNull();
    // full model with id + label
    const full = ({ pathname }) =>
      pathname.startsWith("/projects/")
        ? { type: "project", id: pathname.split("/")[2], label: "Project" }
        : null;
    expect(resolveNavigationContext(full, "/projects/alpha")).toEqual({
      type: "project",
      id: "alpha",
      label: "Project",
    });
    expect(resolveNavigationContext(full, "/other")).toBeNull();
  });
  it("resolver throwing → null (no stale, safe)", () => {
    expect(
      resolveNavigationContext(() => {
        throw new Error("x");
      }, "/x"),
    ).toBeNull();
    expect(resolveNavigationContext(undefined, "/x")).toBeNull();
  });
  it("navigationContextKey stable", () => {
    expect(navigationContextKey({ type: "project", id: "a" })).toBe("project:a");
    expect(navigationContextKey(null)).toBe("");
    expect(navigationContextKey({ type: "project", id: "a" })).toBe(
      navigationContextKey({ type: "project", id: "a", label: "X" }),
    );
  });
  it("simple breadcrumb", () => {
    const bc = buildBreadcrumb({ type: "project", id: "project-alpha", label: "Project Alpha" });
    expect(bc[0].label).toBe("Navigation");
    expect(bc[1].label).toBe("Project Alpha");
    expect(buildBreadcrumb(null)).toHaveLength(1);
  });
});
