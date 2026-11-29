import { describe, expect, it } from "vitest";

import {
  ALLOWED_EXTERNAL_PROTOCOLS,
  NAVIGATION_SCHEMA_VERSION,
  isSafeExternalUrl,
  isValidNavigationPath,
  validateNavItem,
  validateNavigationConfig,
} from "../../src/index.js";

const validPage = { id: "dashboard", label: "Dashboard", type: "page", path: "/dashboard" };

describe("NavItem validation (Phase 2)", () => {
  it("accepts a minimal valid page item", () => {
    expect(validateNavItem(validPage)).toEqual({ valid: true, errors: [] });
  });

  it("accepts group and external items", () => {
    expect(
      validateNavItem({ id: "g", label: "Group", type: "group", children: [validPage] }).valid,
    ).toBe(true);
    expect(
      validateNavItem({ id: "x", label: "Docs", type: "external", url: "https://example.com" })
        .valid,
    ).toBe(true);
  });

  it("accepts all optional fields from the typedef", () => {
    const item = {
      id: "billing",
      label: "Billing",
      type: "page",
      path: "/billing",
      url: undefined,
      description: "Billing page",
      keywords: ["invoice", "payment"],
      icon: "credit-card",
      parentId: "settings",
      permissions: ["billing.read"],
      featureFlag: "billing.enabled",
      disabled: false,
      children: [],
    };
    expect(validateNavItem(item)).toEqual({ valid: true, errors: [] });
  });

  it.each([
    [{}, "empty object"],
    [{ id: "", label: "X", type: "page" }, "empty id"],
    [{ id: "x", label: "", type: "page" }, "empty label"],
    [{ id: "x", label: "X" }, "missing type"],
    [{ id: "x", label: "X", type: "unknown" }, "unknown type"],
    [{ id: "x", label: "X", type: "page", path: 42 }, "non-string path"],
    [{ id: "x", label: "X", type: "external", url: "javascript:alert(1)" }, "javascript url"],
    [
      { id: "x", label: "X", type: "external", url: "data:text/html,<script>1</script>" },
      "data url",
    ],
    [{ id: "x", label: "X", type: "page", path: "javascript:alert(1)" }, "scheme path"],
    [{ id: "x", label: "X", type: "page", permissions: "admin" }, "permissions not array"],
    [{ id: "x", label: "X", type: "page", permissions: [""] }, "empty permission"],
    [{ id: "x", label: "X", type: "page", keywords: "a" }, "keywords not array"],
    [{ id: "x", label: "X", type: "page", disabled: "yes" }, "disabled not boolean"],
    [{ id: "x", label: "X", type: "group", children: {} }, "children not array"],
    [
      { id: "x", label: "X", type: "group", children: [{ id: "", label: "y", type: "page" }] },
      "invalid child",
    ],
    [null, "null"],
    ["nope", "string"],
    [[], "array"],
  ])("rejects invalid item %# (%s)", (item, _name) => {
    const result = validateNavItem(item);
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors.every((e) => typeof e === "string" && e.length > 0)).toBe(true);
  });

  it("produces clear nested error paths", () => {
    const result = validateNavItem({
      id: "g",
      label: "Group",
      type: "group",
      children: [{ id: "", label: "x", type: "page" }],
    });
    expect(result.errors[0]).toContain("children[0]");
  });
});

describe("NavigationConfig validation", () => {
  it("requires schema version", () => {
    expect(NAVIGATION_SCHEMA_VERSION).toBe(1);
    const result = validateNavigationConfig({ items: [validPage] });
    expect(result.valid).toBe(false);
    expect(result.errors.join(" ")).toContain("version");
  });

  it("rejects unknown schema version", () => {
    expect(validateNavigationConfig({ version: 99, items: [] }).valid).toBe(false);
  });

  it("accepts valid config", () => {
    expect(validateNavigationConfig({ version: 1, items: [validPage] })).toEqual({
      valid: true,
      errors: [],
    });
  });

  it("rejects duplicate ids across the tree", () => {
    const result = validateNavigationConfig({
      version: 1,
      items: [validPage, { id: "dashboard", label: "Other", type: "page", path: "/x" }],
    });
    expect(result.valid).toBe(false);
    expect(result.errors.join(" ")).toContain("duplicate");
  });

  it("rejects unknown parentId", () => {
    const result = validateNavigationConfig({
      version: 1,
      items: [{ id: "a", label: "A", type: "page", parentId: "ghost" }],
    });
    expect(result.valid).toBe(false);
    expect(result.errors.join(" ")).toContain("unknown parentId");
  });

  it("rejects parent cycles", () => {
    const result = validateNavigationConfig({
      version: 1,
      items: [
        { id: "a", label: "A", type: "group", parentId: "b", children: [] },
        { id: "b", label: "B", type: "group", parentId: "a", children: [] },
      ],
    });
    expect(result.valid).toBe(false);
    expect(result.errors.join(" ")).toContain("cycle");
  });
});

describe("path and URL safety", () => {
  it("isValidNavigationPath rejects empty / invalid", () => {
    expect(isValidNavigationPath("")).toBe(false);
    expect(isValidNavigationPath("   ")).toBe(false);
    expect(isValidNavigationPath(null)).toBe(false);
    expect(isValidNavigationPath(undefined)).toBe(false);
    expect(isValidNavigationPath(123)).toBe(false);
    expect(isValidNavigationPath("/dashboard")).toBe(true);
    expect(isValidNavigationPath("dashboard")).toBe(true);
  });

  it("rejects scheme-carrying and protocol-relative paths (no JS execution)", () => {
    expect(isValidNavigationPath("javascript:alert(1)")).toBe(false);
    expect(isValidNavigationPath("data:text/html,x")).toBe(false);
    expect(isValidNavigationPath("https://evil.example")).toBe(false);
    expect(isValidNavigationPath("//evil.example")).toBe(false);
    expect(isValidNavigationPath("/ok\npath")).toBe(false);
  });

  it("isSafeExternalUrl allowlist", () => {
    expect(ALLOWED_EXTERNAL_PROTOCOLS).toContain("https:");
    expect(isSafeExternalUrl("https://example.com/docs")).toBe(true);
    expect(isSafeExternalUrl("http://example.com")).toBe(true);
    expect(isSafeExternalUrl("mailto:a@example.com")).toBe(true);
    expect(isSafeExternalUrl("tel:+123")).toBe(true);
    expect(isSafeExternalUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeExternalUrl("vbscript:x")).toBe(false);
    expect(isSafeExternalUrl("data:text/html,x")).toBe(false);
    expect(isSafeExternalUrl("file:///etc/passwd")).toBe(false);
    expect(isSafeExternalUrl("/relative")).toBe(false);
    expect(isSafeExternalUrl("not a url")).toBe(false);
    expect(isSafeExternalUrl("")).toBe(false);
    expect(isSafeExternalUrl(null)).toBe(false);
  });
});
