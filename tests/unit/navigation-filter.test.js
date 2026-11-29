import { describe, expect, it } from "vitest";

import {
  filterNavigationByPermissions,
  hasRequiredPermissions,
  isFeatureEnabled,
  normalizeNavigation,
} from "../../src/index.js";

const tree = normalizeNavigation([
  { id: "dashboard", label: "Dashboard", type: "page", path: "/dashboard" },
  {
    id: "billing",
    label: "Billing",
    type: "page",
    path: "/billing",
    permissions: ["billing.read"],
  },
  {
    id: "admin",
    label: "Admin",
    type: "group",
    children: [
      {
        id: "users",
        label: "Users",
        type: "page",
        path: "/admin/users",
        permissions: ["admin.users"],
      },
      {
        id: "settings",
        label: "Settings",
        type: "page",
        path: "/admin/settings",
        permissions: ["admin.settings"],
      },
    ],
  },
  { id: "beta", label: "Beta", type: "page", path: "/beta", featureFlag: "beta.feature" },
  { id: "noop-group", label: "Empty", type: "group", children: [] },
]).items;

describe("permission matcher", () => {
  it("item without permission metadata is visible", () => {
    expect(hasRequiredPermissions({ id: "x", label: "x", type: "page" }, {})).toBe(true);
    expect(hasRequiredPermissions({ id: "x", label: "x", type: "page", permissions: [] }, {})).toBe(
      true,
    );
  });

  it("item with permission shown only if user satisfies rule", () => {
    const item = { id: "b", label: "B", type: "page", permissions: ["billing.read"] };
    expect(hasRequiredPermissions(item, { permissions: ["billing.read"] })).toBe(true);
    expect(hasRequiredPermissions(item, { permissions: ["other"] })).toBe(false);
    expect(hasRequiredPermissions(item, {})).toBe(false);
  });

  it("multiple permissions → ALL required (AND)", () => {
    const item = { id: "x", label: "x", type: "page", permissions: ["a", "b"] };
    expect(hasRequiredPermissions(item, { permissions: ["a", "b", "c"] })).toBe(true);
    expect(hasRequiredPermissions(item, { permissions: ["a"] })).toBe(false);
    expect(hasRequiredPermissions(item, { permissions: ["b"] })).toBe(false);
    expect(hasRequiredPermissions(item, { permissions: [] })).toBe(false);
  });

  it("missing user context arrays default to []", () => {
    expect(
      hasRequiredPermissions({ id: "x", label: "x", type: "page", permissions: ["a"] }, undefined),
    ).toBe(false);
    expect(
      hasRequiredPermissions({ id: "x", label: "x", type: "page", permissions: ["a"] }, {}),
    ).toBe(false);
  });
});

describe("feature flag filtering", () => {
  it("item without flag unaffected; flagged item requires flag", () => {
    const flagged = { id: "x", label: "x", type: "page", featureFlag: "beta" };
    expect(isFeatureEnabled({ id: "y", label: "y", type: "page" }, {})).toBe(true);
    expect(isFeatureEnabled(flagged, {})).toBe(false);
    expect(isFeatureEnabled(flagged, { featureFlags: ["beta"] })).toBe(true);
    expect(isFeatureEnabled(flagged, { featureFlags: ["other"] })).toBe(false);
  });
});

describe("filterNavigationByPermissions", () => {
  it("hides inaccessible items, keeps visible ones", () => {
    const out = filterNavigationByPermissions(tree, {});
    const ids = out.map((i) => i.id);
    expect(ids).toContain("dashboard");
    expect(ids).not.toContain("billing");
    expect(ids).not.toContain("beta");
  });

  it("shows permission-matching items", () => {
    const out = filterNavigationByPermissions(tree, { permissions: ["billing.read"] });
    expect(out.map((i) => i.id)).toContain("billing");
  });

  it("shows flagged items when flag enabled", () => {
    const out = filterNavigationByPermissions(tree, { featureFlags: ["beta.feature"] });
    expect(out.map((i) => i.id)).toContain("beta");
  });

  it("hides group when ALL children are hidden (group consistency)", () => {
    const out = filterNavigationByPermissions(tree, {}); // no admin permissions
    expect(out.map((i) => i.id)).not.toContain("admin");
  });

  it("keeps group with at least one visible child, filters hidden children", () => {
    const out = filterNavigationByPermissions(tree, { permissions: ["admin.users"] });
    const admin = out.find((i) => i.id === "admin");
    expect(admin).toBeDefined();
    expect(admin.children.map((c) => c.id)).toEqual(["users"]);
  });

  it("hides empty groups", () => {
    expect(filterNavigationByPermissions(tree, {}).map((i) => i.id)).not.toContain("noop-group");
  });

  it("does not mutate input", () => {
    const snapshot = JSON.parse(JSON.stringify(tree));
    filterNavigationByPermissions(tree, { permissions: ["admin.users"] });
    expect(tree).toEqual(snapshot);
  });

  it("handles empty/invalid input", () => {
    expect(filterNavigationByPermissions([], {})).toEqual([]);
    expect(filterNavigationByPermissions(undefined, {})).toEqual([]);
  });
});
