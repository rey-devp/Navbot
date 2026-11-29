import { describe, expect, it } from "vitest";

import {
  addFavorite,
  addRecent,
  clearFavorites,
  clearRecent,
  isFavorite,
  loadFavorites,
  loadRecent,
  removeFavorite,
  removeRecent,
  sanitizeFavoriteList,
  sanitizeRecentList,
  saveFavorites,
  saveRecent,
  toggleFavorite,
} from "../../src/index.js";

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    _map: map,
  };
}

const entry = { id: "a", label: "A", path: "/a" };

describe("recent pages state", () => {
  it("add → front; dedupe by id; bound; sort by visitedAt desc", () => {
    let list = [];
    list = addRecent(list, { ...entry, id: "a" }, 5, 100);
    list = addRecent(list, { ...entry, id: "b", label: "B", path: "/b" }, 5, 200);
    list = addRecent(list, { ...entry, id: "a", label: "A2", path: "/a" }, 5, 300); // re-visit a
    expect(list.map((x) => x.id)).toEqual(["a", "b"]); // dedupe + most recent first
    expect(list[0].label).toBe("A2");
    expect(list[0].visitedAt).toBe(300);
    // bound
    let many = [];
    for (let i = 0; i < 10; i++)
      many = addRecent(many, { id: `id${i}`, label: `L${i}`, path: `/p${i}` }, 3, i);
    expect(many).toHaveLength(3);
  });
  it("removeRecent", () => {
    const list = addRecent(
      addRecent([], { id: "a", label: "A", path: "/a" }, 5, 1),
      { id: "b", label: "B", path: "/b" },
      5,
      2,
    );
    expect(removeRecent(list, "a").map((x) => x.id)).toEqual(["b"]);
  });
  it("persistence via safe storage; invalid handled", () => {
    const s = memoryStorage();
    saveRecent([{ id: "a", label: "A", path: "/a", visitedAt: 1 }], "k", s, 5);
    expect(loadRecent("k", s, 5)).toHaveLength(1);
    expect(loadRecent("k", s, 5)[0].id).toBe("a");
    // invalid stored JSON / entries
    s.setItem("bad", "{not json");
    expect(loadRecent("bad", s, 5)).toEqual([]);
    s.setItem(
      "badlist",
      JSON.stringify([{ nope: 1 }, { id: "a", label: "A", path: "/a", visitedAt: 1 }]),
    );
    expect(loadRecent("badlist", s, 5)).toHaveLength(1); // invalid entries dropped
    // unavailable storage
    expect(loadRecent("k", null, 5)).toEqual([]);
    expect(saveRecent([entry], "k", null, 5)).toEqual([{ ...entry, visitedAt: 0 }]); // doesn't crash; sanitized
  });
  it("clearRecent removes key + list", () => {
    const s = memoryStorage();
    saveRecent([{ id: "a", label: "A", path: "/a", visitedAt: 1 }], "k", s, 5);
    clearRecent("k", s);
    expect(loadRecent("k", s, 5)).toEqual([]);
  });
  it("sanitizeRecentList drops invalid; no sensitive requirement", () => {
    expect(
      sanitizeRecentList(
        [
          { id: "a", label: "A", path: "/a", visitedAt: 1, extra: "x" },
          null,
          {},
          { id: "a", label: "A", path: "/a" },
        ],
        5,
      ),
    ).toHaveLength(1);
  });
});

describe("favorite pages state", () => {
  it("add/remove/toggle; dedupe; bound", () => {
    let list = [];
    list = addFavorite(list, { id: "a", label: "A", path: "/a" }, 20, 1);
    expect(isFavorite(list, "a")).toBe(true);
    list = toggleFavorite(list, { id: "a", label: "A", path: "/a" }, 20, 2); // toggle off
    expect(isFavorite(list, "a")).toBe(false);
    list = toggleFavorite(list, { id: "a", label: "A", path: "/a" }, 20, 3); // toggle on
    expect(list).toHaveLength(1);
    list = addFavorite(list, { id: "a", label: "A2", path: "/a" }, 20, 4); // dedupe
    expect(list).toHaveLength(1);
    list = removeFavorite(list, "a");
    expect(list).toEqual([]);
  });
  it("persistence; invalid cleaned/ignored; unavailable safe", () => {
    const s = memoryStorage();
    saveFavorites([{ id: "a", label: "A", path: "/a" }], "fk", s, 20);
    expect(loadFavorites("fk", s, 20)).toHaveLength(1);
    s.setItem("fk2", JSON.stringify([{ bad: true }, { id: "a", label: "A", path: "/a" }]));
    expect(loadFavorites("fk2", s, 20)).toHaveLength(1);
    s.setItem("fk3", "not json{");
    expect(loadFavorites("fk3", s, 20)).toEqual([]);
    expect(loadFavorites("fk", null, 20)).toEqual([]);
  });
  it("clearFavorites", () => {
    const s = memoryStorage();
    saveFavorites([{ id: "a", label: "A", path: "/a" }], "fk", s, 20);
    clearFavorites("fk", s);
    expect(loadFavorites("fk", s, 20)).toEqual([]);
  });
  it("sanitizeFavoriteList", () => {
    expect(
      sanitizeFavoriteList(
        [{ id: "a", label: "A", path: "/a" }, { id: "a", label: "A", path: "/a" }, {}],
        20,
      ),
    ).toHaveLength(1);
  });
});
