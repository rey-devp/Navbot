import { describe, expect, it } from "vitest";

import {
  CATEGORY_ORDER,
  RESULT_CATEGORY,
  buildSearchablePool,
  countPermissionFilteredOut,
  dedupeResults,
  groupResultsByCategory,
  hasValidRoute,
  isFuzzyMatch,
  normalizeQuery,
  searchNavigation,
  searchPool,
  sortResults,
} from "../../src/index.js";

const items = [
  {
    id: "users",
    label: "Users",
    type: "page",
    path: "/users",
    description: "Manage application users",
    keywords: ["members", "accounts"],
  },
  { id: "reports", label: "Reports", type: "page", path: "/reports", keywords: ["analytics"] },
  { id: "user-settings", label: "User Settings", type: "page", path: "/settings/users" },
  { id: "docs", label: "Docs", type: "external", url: "https://example.com/docs" },
  {
    id: "g",
    label: "Group",
    type: "group",
    children: [{ id: "nested", label: "Nested", type: "page", path: "/nested" }],
  },
  { id: "off", label: "Off", type: "page", path: "/off", disabled: true },
  { id: "nopath", label: "NoPath", type: "page" },
  { id: "secret", label: "Secret", type: "page", path: "/secret", permissions: ["admin"] },
];

describe("query normalization", () => {
  it("trims leading/trailing + collapses whitespace + lowercases", () => {
    expect(normalizeQuery("  Hello   World  ")).toBe("hello world");
    expect(normalizeQuery("USERS")).toBe("users");
    expect(normalizeQuery("")).toBe("");
    expect(normalizeQuery("   ")).toBe("");
    expect(normalizeQuery(null)).toBe("");
  });
});

describe("matching priority (exact > prefix > keyword > description > fuzzy)", () => {
  const pool = buildSearchablePool(items, {});

  it("exact label match highest", () => {
    const r = searchPool(pool, "users");
    expect(r[0].id).toBe("users");
    expect(r[0].score).toBe(100);
  });

  it("prefix label match", () => {
    const r = searchPool(pool, "user");
    expect(r.map((x) => x.id)).toContain("users");
    expect(r.map((x) => x.id)).toContain("user-settings");
  });
  it("exact beats prefix", () => {
    const r = searchPool(pool, "users"); // 'Users' exact > 'User Settings' prefix
    expect(r[0].id).toBe("users");
  });

  it("keyword match", () => {
    const r = searchPool(pool, "members");
    expect(r.map((x) => x.id)).toContain("users");
    const r2 = searchPool(pool, "analytics");
    expect(r2.map((x) => x.id)).toContain("reports");
  });

  it("description match", () => {
    const r = searchPool(pool, "manage application");
    expect(r.map((x) => x.id)).toContain("users");
  });

  it("fuzzy match simple", () => {
    expect(isFuzzyMatch("users", "urs")).toBe(true);
    expect(isFuzzyMatch("users", "xyz")).toBe(false);
    const r = searchPool(pool, "urs"); // fuzzy on label
    expect(r.map((x) => x.id)).toContain("users");
  });

  it("case-insensitive + trimmed", () => {
    expect(searchPool(pool, "  USERS  ")[0].id).toBe("users");
  });
});

describe("scoring + consistent ordering + dedupe + limit", () => {
  it("sorts score desc then label", () => {
    const sorted = sortResults([
      { id: "b", label: "B", score: 1, type: "page", category: "Pages" },
      { id: "a", label: "A", score: 1, type: "page", category: "Pages" },
      { id: "c", label: "C", score: 5, type: "page", category: "Pages" },
    ]);
    expect(sorted.map((x) => x.id)).toEqual(["c", "a", "b"]);
  });

  it("dedupe by id keeps first", () => {
    const d = dedupeResults([
      { id: "x", label: "X", score: 1 },
      { id: "x", label: "X2", score: 9 },
    ]);
    expect(d).toHaveLength(1);
    expect(d[0].label).toBe("X");
  });

  it("max result limit", () => {
    const pool = buildSearchablePool(items, {});
    expect(searchPool(pool, "", { maxResults: 2 })).toHaveLength(2);
  });
});

describe("ignore disabled + invalid route; permission retained", () => {
  it("ignores disabled items", () => {
    expect(buildSearchablePool(items, {}).map((r) => r.id)).not.toContain("off");
  });
  it("ignores items without valid route", () => {
    expect(buildSearchablePool(items, {}).map((r) => r.id)).not.toContain("nopath");
  });
  it("ignores groups (not results)", () => {
    expect(buildSearchablePool(items, {}).map((r) => r.id)).not.toContain("g");
    expect(buildSearchablePool(items, {}).map((r) => r.id)).toContain("nested"); // nested page kept
  });
  it("permission-restricted results hidden", () => {
    expect(buildSearchablePool(items, {}).map((r) => r.id)).not.toContain("secret");
    expect(buildSearchablePool(items, { permissions: ["admin"] }).map((r) => r.id)).toContain(
      "secret",
    );
    expect(searchNavigation(items, "secret", { userContext: {} }).map((r) => r.id)).not.toContain(
      "secret",
    );
  });
  it("hasValidRoute", () => {
    expect(hasValidRoute({ id: "x", label: "x", type: "page", path: "/x" })).toBe(true);
    expect(hasValidRoute({ id: "x", label: "x", type: "page" })).toBe(false);
    expect(hasValidRoute({ id: "x", label: "x", type: "external", url: "https://x.com" })).toBe(
      true,
    );
    expect(hasValidRoute({ id: "x", label: "x", type: "external", url: "javascript:1" })).toBe(
      false,
    );
  });
  it("countPermissionFilteredOut", () => {
    expect(countPermissionFilteredOut(items, "secret", {})).toBe(1);
    expect(countPermissionFilteredOut(items, "secret", { permissions: ["admin"] })).toBe(0);
  });
});

describe("empty query + grouping", () => {
  it("empty query returns pool (consistent), searchNavigation", () => {
    const r = searchNavigation(items, "");
    expect(r.length).toBeGreaterThan(0);
  });
  it("grouping by category; known order; empty removed", () => {
    const groups = groupResultsByCategory([
      { id: "1", label: "a", type: "page", category: RESULT_CATEGORY.PAGES, score: 1 },
      { id: "2", label: "b", type: "command", category: RESULT_CATEGORY.COMMANDS, score: 1 },
      { id: "3", label: "c", type: "page", category: RESULT_CATEGORY.PAGES, score: 1 },
    ]);
    expect(groups.map((g) => g.category)).toEqual([
      RESULT_CATEGORY.PAGES,
      RESULT_CATEGORY.COMMANDS,
    ]);
    expect(groups.find((g) => g.category === RESULT_CATEGORY.PAGES).results).toHaveLength(2);
    expect(CATEGORY_ORDER).toContain(RESULT_CATEGORY.RECENT);
    expect(CATEGORY_ORDER).toContain(RESULT_CATEGORY.EXTERNAL_LINKS);
  });
});
