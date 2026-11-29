import { afterEach, describe, expect, it, vi } from "vitest";

import {
  NavbotError,
  createDefaultRouterAdapter,
  createReactRouterAdapter,
  createRouterAdapter,
  openExternalUrl,
} from "../../src/index.js";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("RouterAdapter contract (Phase 3)", () => {
  it("createRouterAdapter requires navigate", () => {
    expect(() => createRouterAdapter({})).toThrow(NavbotError);
    expect(() => createRouterAdapter(null)).toThrow(NavbotError);
    expect(() => createRouterAdapter({ navigate: "nope" })).toThrow(NavbotError);
  });

  it("rejects invalid optional members", () => {
    expect(() => createRouterAdapter({ navigate: () => {}, getCurrentPath: 1 })).toThrow(
      NavbotError,
    );
    expect(() => createRouterAdapter({ navigate: () => {}, openExternal: 1 })).toThrow(NavbotError);
  });

  it("internal item calls navigate", () => {
    const navigate = vi.fn();
    const router = createRouterAdapter({ navigate });
    router.navigate("/dashboard");
    expect(navigate).toHaveBeenCalledWith("/dashboard");
  });

  it("empty or invalid paths are no-ops (path empty or invalid)", () => {
    const navigate = vi.fn();
    const router = createRouterAdapter({ navigate });
    router.navigate("");
    router.navigate("   ");
    router.navigate(null);
    router.navigate(undefined);
    router.navigate("javascript:alert(1)");
    router.navigate(123);
    expect(navigate).not.toHaveBeenCalled();
  });

  it("router can be replaced by developer", () => {
    const navigate = vi.fn();
    const router = createRouterAdapter({
      navigate,
      getCurrentPath: () => "/x",
      openExternal: () => {},
    });
    expect(router.getCurrentPath()).toBe("/x");
    router.navigate("/y");
    expect(navigate).toHaveBeenCalledWith("/y");
  });

  it("default external opening is safe", () => {
    const openSpy = vi.spyOn(window, "open").mockImplementation(() => null);
    const router = createDefaultRouterAdapter();
    router.openExternal("https://example.com");
    expect(openSpy).toHaveBeenCalledWith("https://example.com", "_blank", "noopener,noreferrer");
    router.openExternal("javascript:alert(1)");
    expect(openSpy).toHaveBeenCalledTimes(1);
  });

  it("openExternalUrl rejects unsafe URLs", () => {
    const openSpy = vi.spyOn(window, "open").mockImplementation(() => null);
    expect(openExternalUrl("javascript:alert(1)")).toBe(false);
    expect(openSpy).not.toHaveBeenCalled();
    expect(openExternalUrl("https://example.com")).toBe(true);
  });
});

describe("default adapter based on window.location", () => {
  it("navigate uses location.assign for valid paths; no-op invalid", () => {
    const assignSpy = vi.fn();
    const router = createDefaultRouterAdapter({ window: { location: { assign: assignSpy } } });
    router.navigate("/dashboard");
    expect(assignSpy).toHaveBeenCalledWith("/dashboard");
    router.navigate("");
    router.navigate("javascript:x");
    expect(assignSpy).toHaveBeenCalledTimes(1);
  });

  it("getCurrentPath returns pathname + search + hash", () => {
    const router = createDefaultRouterAdapter();
    expect(typeof router.getCurrentPath()).toBe("string");
  });
});

describe("React Router adapter (Phase 3)", () => {
  it("wraps React Router navigate (SPA, no refresh)", () => {
    const navigate = vi.fn();
    const router = createReactRouterAdapter(navigate);
    router.navigate("/settings/profile");
    expect(navigate).toHaveBeenCalledWith("/settings/profile");
    expect(navigate).toHaveBeenCalledTimes(1);
  });

  it("invalid paths are no-ops", () => {
    const navigate = vi.fn();
    const router = createReactRouterAdapter(navigate);
    router.navigate("");
    router.navigate("javascript:x");
    expect(navigate).not.toHaveBeenCalled();
  });

  it("supports custom getCurrentPath / openExternal", () => {
    const openExternal = vi.fn();
    const router = createReactRouterAdapter(vi.fn(), {
      getCurrentPath: () => "/now",
      openExternal,
    });
    expect(router.getCurrentPath()).toBe("/now");
    router.openExternal("https://example.com");
    expect(openExternal).toHaveBeenCalledWith("https://example.com");
  });

  it("requires a navigate function", () => {
    expect(() => createReactRouterAdapter("nope")).toThrow();
  });
});
