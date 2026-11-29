import { describe, expect, it } from "vitest";

import {
  NavbotValidationError,
  filterDisabledItems,
  findNavItemById,
  flattenNavigation,
  getChildItems,
  getParentItem,
  normalizeNavigation,
} from "../../src/index.js";

const nested = [
  {
    id: "dashboard",
    label: "Dashboard",
    type: "page",
    path: "/dashboard",
  },
  {
    id: "settings",
    label: "Settings",
    type: "group",
    children: [
      { id: "profile-settings", label: "Profile", type: "page", path: "/settings/profile" },
      {
        id: "billing-settings",
        label: "Billing",
        type: "group",
        children: [
          { id: "invoices", label: "Invoices", type: "page", path: "/settings/billing/invoices" },
        ],
      },
    ],
  },
];

describe("normalizeNavigation (nested navigation normalization)", () => {
  it("accepts bare NavItem[] and wraps schema version", () => {
    const config = normalizeNavigation([
      { id: "dashboard", label: "Dashboard", type: "page", path: "/dashboard" },
    ]);
    expect(config.version).toBe(1);
    expect(config.items).toHaveLength(1);
  });

  it("accepts a full NavigationConfig", () => {
    const config = normalizeNavigation({ version: 1, items: nested });
    expect(config.version).toBe(1);
    expect(config.items).toHaveLength(2);
  });

  it("rejects invalid version", () => {
    expect(() => normalizeNavigation({ version: 2, items: [] })).toThrow(NavbotValidationError);
  });

  it("normalizes nested children recursively and clones input (no mutation)", () => {
    const input = [
      {
        id: "g",
        label: "G",
        type: "group",
        children: [{ id: "c", label: "C", type: "page", path: "/c" }],
      },
    ];
    const snapshot = JSON.parse(JSON.stringify(input));
    const config = normalizeNavigation(input);
    expect(input).toEqual(snapshot);
    expect(config.items[0].children[0].id).toBe("c");
    expect(config.items[0].children[0].children).toEqual([]);
    // mutating output does not affect input
    config.items[0].children.push({ id: "x", label: "X", type: "page" });
    expect(input[0].children).toHaveLength(1);
  });

  it("normalizes flat lists with parentId into a tree", () => {
    const config = normalizeNavigation([
      { id: "settings", label: "Settings", type: "group" },
      {
        id: "profile",
        label: "Profile",
        type: "page",
        path: "/settings/profile",
        parentId: "settings",
      },
      { id: "dashboard", label: "Dashboard", type: "page", path: "/dashboard" },
    ]);
    expect(config.items.map((i) => i.id)).toEqual(["settings", "dashboard"]);
    const settings = config.items.find((i) => i.id === "settings");
    expect(settings.children.map((c) => c.id)).toEqual(["profile"]);
  });

  it("supports combining nested children and parentId", () => {
    const config = normalizeNavigation([
      { id: "a", label: "A", type: "group", children: [{ id: "b", label: "B", type: "page" }] },
      { id: "c", label: "C", type: "page", parentId: "a" },
    ]);
    expect(config.items).toHaveLength(1);
    expect(config.items[0].children.map((c) => c.id).sort()).toEqual(["b", "c"]);
  });

  it("throws clear errors for invalid configuration", () => {
    expect(() => normalizeNavigation([{ id: "", label: "x", type: "page" }])).toThrow(
      NavbotValidationError,
    );
    try {
      normalizeNavigation([
        { id: "x", label: "x", type: "page" },
        { id: "x", label: "y", type: "page" },
      ]);
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(NavbotValidationError);
      expect(error.errors.length).toBeGreaterThan(0);
      expect(error.message).toContain("duplicate");
    }
  });

  it("empty input → empty config", () => {
    expect(normalizeNavigation([])).toEqual({ version: 1, items: [] });
  });
});

describe("flattenNavigation", () => {
  it("flattens preorder and removes child links", () => {
    const flat = flattenNavigation(normalizeNavigation(nested).items);
    expect(flat.map((i) => i.id)).toEqual([
      "dashboard",
      "settings",
      "profile-settings",
      "billing-settings",
      "invoices",
    ]);
    expect(flat.every((i) => !("children" in i))).toBe(true);
  });

  it("handles empty input", () => {
    expect(flattenNavigation([])).toEqual([]);
    expect(flattenNavigation(undefined)).toEqual([]);
  });
});

describe("findNavItemById / parent / child", () => {
  const items = normalizeNavigation(nested).items;

  it("finds item by id (depth-first)", () => {
    expect(findNavItemById(items, "invoices")?.label).toBe("Invoices");
    expect(findNavItemById(items, "dashboard")?.path).toBe("/dashboard");
  });

  it("returns null when not found", () => {
    expect(findNavItemById(items, "nope")).toBeNull();
    expect(findNavItemById(items, "")).toBeNull();
    expect(findNavItemById(null, "x")).toBeNull();
  });

  it("getParentItem returns direct parent, null for roots/unknown", () => {
    expect(getParentItem(items, "profile-settings")?.id).toBe("settings");
    expect(getParentItem(items, "invoices")?.id).toBe("billing-settings");
    expect(getParentItem(items, "dashboard")).toBeNull();
    expect(getParentItem(items, "nope")).toBeNull();
  });

  it("getChildItems returns direct children", () => {
    expect(getChildItems(items, "settings").map((c) => c.id)).toEqual([
      "profile-settings",
      "billing-settings",
    ]);
    expect(getChildItems(items, "dashboard")).toEqual([]);
    expect(getChildItems(items, "nope")).toEqual([]);
  });
});

describe("filterDisabledItems", () => {
  it("removes disabled items recursively, keeps order, no mutation", () => {
    const input = [
      { id: "a", label: "A", type: "page", disabled: true },
      {
        id: "g",
        label: "G",
        type: "group",
        children: [
          { id: "b", label: "B", type: "page", disabled: true },
          { id: "c", label: "C", type: "page" },
        ],
      },
    ];
    const out = filterDisabledItems(input);
    expect(out.map((i) => i.id)).toEqual(["g"]);
    expect(out[0].children.map((c) => c.id)).toEqual(["c"]);
    expect(input[1].children).toHaveLength(2);
  });
});
