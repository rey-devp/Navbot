import { describe, expect, it, vi } from "vitest";

import {
  DEFAULT_MIN_SEARCH_LENGTH,
  DEFAULT_SEARCH_DEBOUNCE_MS,
  buildResourceSearchUrl,
  fetchResourceSearch,
  isValidResourceResult,
  meetsMinSearchLength,
  validateResourceResponse,
} from "../../src/index.js";

describe("resource search query builder", () => {
  it("GET ...?q=", () => {
    expect(buildResourceSearchUrl("/api/navbot/search", "acme")).toBe("/api/navbot/search?q=acme");
    expect(buildResourceSearchUrl("/api/navbot/search?x=1", "a b")).toBe(
      "/api/navbot/search?x=1&q=a%20b",
    );
    expect(buildResourceSearchUrl("", "x")).toBe("");
  });
  it("defaults", () => {
    expect(DEFAULT_SEARCH_DEBOUNCE_MS).toBe(200);
    expect(DEFAULT_MIN_SEARCH_LENGTH).toBe(2);
  });
  it("min search length", () => {
    expect(meetsMinSearchLength("a", 2)).toBe(false);
    expect(meetsMinSearchLength("ab", 2)).toBe(true);
    expect(meetsMinSearchLength("", 0)).toBe(true);
    expect(meetsMinSearchLength("  ", 2)).toBe(false);
  });
});

describe("resource response validation", () => {
  const ok = {
    query: "acme",
    results: [
      {
        id: "project-acme",
        label: "Acme Project",
        type: "resource",
        category: "Projects",
        description: "Active project",
        path: "/projects/acme",
      },
    ],
  };
  it("valid minimum response", () => {
    const r = validateResourceResponse(ok);
    expect(r.valid).toBe(true);
    expect(r.results[0].id).toBe("project-acme");
    expect(r.results[0].type).toBe("resource");
    expect(r.results[0].category).toBe("Projects");
  });
  it("invalid response no crash; invalid results dropped", () => {
    expect(validateResourceResponse(null).valid).toBe(false);
    expect(validateResourceResponse({}).valid).toBe(false);
    expect(validateResourceResponse({ query: "x", results: "no" }).valid).toBe(false);
    const r = validateResourceResponse({
      query: "x",
      results: [{ id: "a", label: "A", path: "/a" }, { bad: 1 }],
    });
    expect(r.results).toHaveLength(1); // invalid result dropped
    expect(r.results[0].type).toBe("resource");
  });
  it("safe URL; no executable code; permission fields kept", () => {
    expect(isValidResourceResult({ id: "a", label: "A", path: "javascript:1" })).toBe(false);
    expect(isValidResourceResult({ id: "a", label: "A", url: "https://x.com" })).toBe(true);
    expect(isValidResourceResult({ id: "a", label: "A", path: "/a", permissions: ["p"] })).toBe(
      true,
    );
    expect(isValidResourceResult({ id: "a", label: "A", path: "/a", execute: "x" })).toBe(true); // unknown fields ignored, not executed
    expect(isValidResourceResult({ id: "a", label: "A" })).toBe(false); // no route
  });
});

describe("fetchResourceSearch", () => {
  function jsonResponse(payload, init = {}) {
    return { ok: init.ok ?? true, status: init.status ?? 200, json: async () => payload };
  }

  it("GET endpoint; results; permission applied", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({
        query: "acme",
        results: [{ id: "a", label: "A", type: "resource", path: "/a" }],
      }),
    );
    const out = await fetchResourceSearch("/api/navbot/search", "acme", { fetchImpl });
    expect(fetchImpl).toHaveBeenCalledWith(
      expect.stringContaining("q=acme"),
      expect.objectContaining({ method: "GET" }),
    );
    expect(out[0].id).toBe("a");
  });

  it("permission filtering on response", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({
        query: "x",
        results: [{ id: "a", label: "A", path: "/a", permissions: ["admin"] }],
      }),
    );
    expect(await fetchResourceSearch("/s", "x", { fetchImpl, userContext: {} })).toEqual([]);
    expect(
      (await fetchResourceSearch("/s", "x", { fetchImpl, userContext: { permissions: ["admin"] } }))
        .length,
    ).toBe(1);
  });

  it("rate limit handled", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({}, { ok: false, status: 429 }));
    await expect(fetchResourceSearch("/s", "x", { fetchImpl })).rejects.toMatchObject({
      code: "NAVBOT_RATE_LIMITED",
    });
  });

  it("invalid response no crash; HTTP error", async () => {
    await expect(
      fetchResourceSearch("/s", "x", { fetchImpl: async () => jsonResponse({ nope: 1 }) }),
    ).rejects.toMatchObject({ code: "NAVBOT_INVALID_RESPONSE" });
    await expect(
      fetchResourceSearch("/s", "x", {
        fetchImpl: async () => jsonResponse({}, { ok: false, status: 500 }),
      }),
    ).rejects.toMatchObject({ code: "NAVBOT_HTTP_ERROR" });
  });

  it("abort previous / caller cancellation", async () => {
    const controller = new AbortController();
    const fetchImpl = vi.fn(
      (_u, opts) =>
        new Promise((_res, rej) =>
          opts.signal.addEventListener("abort", () =>
            rej(new DOMException("Aborted", "AbortError")),
          ),
        ),
    );
    const p = fetchResourceSearch("/s", "x", { fetchImpl, signal: controller.signal });
    controller.abort();
    await expect(p).rejects.toMatchObject({ code: "NAVBOT_ABORTED" });
  });
});
