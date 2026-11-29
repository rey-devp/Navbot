import { afterEach, describe, expect, it, vi } from "vitest";

import {
  NavbotError,
  NavbotFetchError,
  NavbotValidationError,
  clearNavigationCache,
  fetchNavigation,
  resolveNavigation,
} from "../../src/index.js";

const localItems = [{ id: "dashboard", label: "Dashboard", type: "page", path: "/dashboard" }];
const fallbackItems = [{ id: "fallback", label: "Fallback", type: "page", path: "/fallback" }];

function jsonResponse(payload, init = {}) {
  return {
    ok: init.ok ?? true,
    status: init.status ?? 200,
    json: async () => payload,
  };
}

const remotePayload = {
  version: 1,
  items: [{ id: "remote", label: "Remote", type: "page", path: "/remote" }],
};

afterEach(() => {
  clearNavigationCache();
  vi.restoreAllMocks();
});

describe("local-only resolution (Phase 4)", () => {
  it("resolves local items without endpoint; not loading; no error", async () => {
    const result = await resolveNavigation({ items: localItems });
    expect(result.source).toBe("local");
    expect(result.error).toBeNull();
    expect(result.config.items[0].id).toBe("dashboard");
  });

  it("empty local config when no items", async () => {
    const result = await resolveNavigation({});
    expect(result.config).toEqual({ version: 1, items: [] });
  });

  it("invalid local configuration → clear error + empty config", async () => {
    const result = await resolveNavigation({ items: [{ id: "", label: "x", type: "page" }] });
    expect(result.error).toBeInstanceOf(NavbotValidationError);
    expect(result.config.items).toEqual([]);
  });
});

describe("remote endpoint resolution (Phase 5)", () => {
  it("valid response → remote items", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(remotePayload));
    const result = await resolveNavigation({
      endpoint: "/api/navbot/navigation",
      items: localItems,
      fetchImpl,
    });
    expect(result.source).toBe("remote");
    expect(result.error).toBeNull();
    expect(result.config.items[0].id).toBe("remote");
    expect(fetchImpl).toHaveBeenCalledWith(
      "/api/navbot/navigation",
      expect.objectContaining({ method: "GET", signal: expect.any(AbortSignal) }),
    );
  });

  it("remote endpoint success takes priority when items + endpoint are used together", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(remotePayload));
    const result = await resolveNavigation({ endpoint: "/api/nav", items: localItems, fetchImpl });
    expect(result.config.items[0].id).toBe("remote");
  });

  it("invalid remote payload → fallback + error, no crash", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({ version: 1, items: [{ nope: true }] }));
    const result = await resolveNavigation({ endpoint: "/api/nav", items: localItems, fetchImpl });
    expect(result.error).toBeInstanceOf(NavbotValidationError);
    expect(result.source).toBe("fallback");
    expect(result.config.items[0].id).toBe("dashboard"); // falls back to local items
  });

  it("remote invalid JSON → fallback + error", async () => {
    const fetchImpl = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => {
        throw new Error("bad json");
      },
    }));
    const result = await resolveNavigation({ endpoint: "/api/nav", fallbackItems, fetchImpl });
    expect(result.error).toBeInstanceOf(NavbotFetchError);
    expect(result.config.items[0].id).toBe("fallback");
  });

  it("HTTP error → fallback + error", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({}, { ok: false, status: 500 }));
    const result = await resolveNavigation({ endpoint: "/api/nav", items: localItems, fetchImpl });
    expect(result.error).toBeInstanceOf(NavbotFetchError);
    expect(result.error.code).toBe("NAVBOT_HTTP_ERROR");
    expect(result.config.items[0].id).toBe("dashboard");
  });

  it("request failure → fallback + error", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error("network down");
    });
    const result = await resolveNavigation({ endpoint: "/api/nav", fallbackItems, fetchImpl });
    expect(result.error).toBeInstanceOf(NavbotFetchError);
    expect(result.config.items[0].id).toBe("fallback");
  });

  it("fallbackItems take priority over items on remote failure", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error("down");
    });
    const result = await resolveNavigation({
      endpoint: "/api/nav",
      items: localItems,
      fallbackItems,
      fetchImpl,
    });
    expect(result.config.items[0].id).toBe("fallback");
  });

  it("no fallback → empty config + handleable error", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error("down");
    });
    const result = await resolveNavigation({ endpoint: "/api/nav", fetchImpl });
    expect(result.source).toBe("empty");
    expect(result.config.items).toEqual([]);
    expect(result.error).toBeInstanceOf(NavbotError);
    expect(result.error).not.toBeNull();
  });

  it("timeout → fallback + error (abort)", async () => {
    const fetchImpl = vi.fn(
      (_url, opts) =>
        new Promise((_resolve, reject) => {
          opts.signal.addEventListener("abort", () =>
            reject(new DOMException("Aborted", "AbortError")),
          );
        }),
    );
    const result = await resolveNavigation({
      endpoint: "/api/nav",
      fallbackItems,
      timeoutMs: 5,
      fetchImpl,
    });
    expect(result.error).toBeInstanceOf(NavbotFetchError);
    expect(result.error.code).toBe("NAVBOT_TIMEOUT");
    expect(result.config.items[0].id).toBe("fallback");
  });

  it("does not execute JavaScript from endpoint data", async () => {
    const evil = {
      version: 1,
      items: [
        {
          id: "x",
          label: "X",
          type: "page",
          path: "javascript:globalThis.__pwned=1",
        },
      ],
    };
    const fetchImpl = vi.fn(async () => jsonResponse(evil));
    const result = await resolveNavigation({ endpoint: "/api/nav", fallbackItems, fetchImpl });
    // invalid schema → fallback; and nothing executed
    expect(result.config.items[0]?.id).toBe("fallback");
    expect(globalThis.__pwned).toBeUndefined();
  });
});

describe("fetchNavigation cache strategy", () => {
  it("caches last validated config in memory per endpoint; no extra data", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(remotePayload));
    await fetchNavigation("/api/nav", { fetchImpl });
    await fetchNavigation("/api/nav", { fetchImpl });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("cacheTtlMs=0 disables cache", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(remotePayload));
    await fetchNavigation("/api/nav", { fetchImpl, cacheTtlMs: 0 });
    await fetchNavigation("/api/nav", { fetchImpl, cacheTtlMs: 0 });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("clearNavigationCache forces refetch", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(remotePayload));
    await fetchNavigation("/api/nav", { fetchImpl });
    clearNavigationCache();
    await fetchNavigation("/api/nav", { fetchImpl });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("invalid payloads are not cached", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({ version: 1, items: [{}] }));
    await expect(fetchNavigation("/api/nav", { fetchImpl })).rejects.toBeInstanceOf(
      NavbotValidationError,
    );
    await expect(fetchNavigation("/api/nav", { fetchImpl })).rejects.toBeInstanceOf(
      NavbotValidationError,
    );
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("caller cancellation is handled", async () => {
    const controller = new AbortController();
    const fetchImpl = vi.fn(
      (_url, opts) =>
        new Promise((_resolve, reject) => {
          opts.signal.addEventListener("abort", () =>
            reject(new DOMException("Aborted", "AbortError")),
          );
        }),
    );
    const promise = resolveNavigation({
      endpoint: "/api/nav",
      signal: controller.signal,
      fetchImpl,
    });
    controller.abort();
    const result = await promise; // resolves, never throws
    expect(result.error).not.toBeNull();
  });
});
