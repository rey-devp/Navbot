import { describe, expect, it, vi } from "vitest";

import {
  createNotificationAdapter,
  createSonnerNotificationAdapter,
  DEFAULT_NOTIFICATION_DURATION_MS,
  disabledNotificationAdapter,
  noopNotificationAdapter,
  NOTIFICATION_LEVELS,
} from "../../src/index.js";

describe("notification adapter (Phase 6)", () => {
  it("levels", () => {
    expect(NOTIFICATION_LEVELS).toEqual(["success", "error", "warning", "info"]);
  });

  it("noop adapter does nothing", () => {
    expect(() => {
      noopNotificationAdapter.success("x");
      noopNotificationAdapter.error("x");
      noopNotificationAdapter.warning("x");
      noopNotificationAdapter.info("x");
    }).not.toThrow();
  });

  it("disabled adapter does nothing", () => {
    expect(() => disabledNotificationAdapter.success("x")).not.toThrow();
  });

  it("createNotificationAdapter wraps methods with duration", () => {
    const success = vi.fn();
    const error = vi.fn();
    const adapter = createNotificationAdapter({ success, error }, { durationMs: 1000 });
    adapter.success("hi");
    expect(success).toHaveBeenCalledWith("hi", { duration: 1000 });
    adapter.error("boom");
    expect(error).toHaveBeenCalledWith("boom", { duration: 1000 });
    expect(typeof adapter.warning).toBe("function");
    expect(typeof adapter.info).toBe("function");
  });

  it("createNotificationAdapter disabled", () => {
    const success = vi.fn();
    const adapter = createNotificationAdapter({ success }, { enabled: false });
    adapter.success("x");
    expect(success).not.toHaveBeenCalled();
  });

  it("default duration constant", () => {
    expect(typeof DEFAULT_NOTIFICATION_DURATION_MS).toBe("number");
    expect(DEFAULT_NOTIFICATION_DURATION_MS).toBeGreaterThan(0);
  });

  it("createSonnerNotificationAdapter maps methods", () => {
    const toast = {
      success: vi.fn(),
      error: vi.fn(),
      warning: vi.fn(),
      info: vi.fn(),
    };
    const adapter = createSonnerNotificationAdapter(toast);
    adapter.success("s");
    expect(toast.success).toHaveBeenCalledWith(
      "s",
      expect.objectContaining({ duration: DEFAULT_NOTIFICATION_DURATION_MS }),
    );
    adapter.error("e");
    expect(toast.error).toHaveBeenCalledWith("e", expect.anything());
  });
});
