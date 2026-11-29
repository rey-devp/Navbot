import { describe, expect, it, vi } from "vitest";

import {
  COMMAND_KINDS,
  commandToResult,
  createCommandRegistry,
  executeCommand,
  filterCommandsByPermission,
  getConfirmation,
  requiresConfirmation,
  validateCommand,
} from "../../src/index.js";

const baseCtx = {
  router: { navigate: () => {} },
  userContext: {},
  navigationContext: null,
  close: () => {},
};

describe("command validation", () => {
  it("requires id, label, execute function", () => {
    expect(validateCommand({ id: "x", label: "X", execute: () => {} }).valid).toBe(true);
    expect(validateCommand({ label: "X", execute: () => {} }).valid).toBe(false);
    expect(validateCommand({ id: "x", execute: () => {} }).valid).toBe(false);
    expect(validateCommand({ id: "x", label: "X" }).valid).toBe(false); // no execute
    expect(validateCommand({ id: "x", label: "X", execute: "nope" }).valid).toBe(false); // execute not fn
    expect(validateCommand(null).valid).toBe(false);
  });
  it("kinds", () => {
    expect(COMMAND_KINDS).toEqual(["navigation", "action", "external", "confirmation"]);
  });
  it("no remote executable code — execute must be function from app", () => {
    expect(validateCommand({ id: "x", label: "X", execute: "globalThis.x=1" }).valid).toBe(false);
  });
});

describe("command permission filtering", () => {
  const cmds = [
    { id: "a", label: "A", execute: () => {}, permissions: ["p"] },
    { id: "b", label: "B", execute: () => {} },
    { id: "c", label: "C", execute: () => {}, permissions: ["p", "q"] },
    { id: "d", label: "D", execute: () => {}, featureFlag: "f" },
    { id: "e", label: "E", execute: () => {}, disabled: true },
  ];
  it("hides no-permission / disabled", () => {
    expect(filterCommandsByPermission(cmds, {}).map((c) => c.id)).toEqual(["b"]);
    expect(filterCommandsByPermission(cmds, { permissions: ["p", "q"] }).map((c) => c.id)).toEqual([
      "a",
      "b",
      "c",
    ]);
    expect(filterCommandsByPermission(cmds, { featureFlags: ["f"] }).map((c) => c.id)).toEqual([
      "b",
      "d",
    ]);
  });
  it("commandToResult null when not permitted", () => {
    expect(commandToResult(cmds[1], {}).id).toBe("command:b"); // no permission requirement
    expect(commandToResult(cmds[0], { permissions: ["p"] }).id).toBe("command:a"); // satisfied
    expect(commandToResult(cmds[0], {})).toBeNull(); // not satisfied → hidden
    expect(
      commandToResult({ id: "a", label: "A", execute: () => {}, permissions: ["p"] }, {}),
    ).toBeNull();
    expect(commandToResult({ id: "a", label: "A", execute: () => {} }, {}).category).toBe(
      "Commands",
    );
  });
});

describe("confirmation rules", () => {
  it("destructive / confirmation / kind=confirmation require confirmation", () => {
    expect(requiresConfirmation({ id: "x", label: "x", execute: () => {} })).toBe(false);
    expect(
      requiresConfirmation({ id: "x", label: "x", execute: () => {}, destructive: true }),
    ).toBe(true);
    expect(
      requiresConfirmation({ id: "x", label: "x", execute: () => {}, confirmation: true }),
    ).toBe(true);
    expect(
      requiresConfirmation({ id: "x", label: "x", execute: () => {}, confirmation: "Sure?" }),
    ).toBe(true);
    expect(
      requiresConfirmation({ id: "x", label: "x", execute: () => {}, kind: "confirmation" }),
    ).toBe(true);
  });
  it("confirmation info", () => {
    expect(
      getConfirmation({ id: "x", label: "Delete", execute: () => {}, confirmation: "Really?" })
        .message,
    ).toBe("Really?");
    expect(
      getConfirmation({ id: "x", label: "Delete", execute: () => {}, destructive: true })
        .confirmLabel,
    ).toBe("Confirm");
  });
});

describe("command registry", () => {
  it("add/remove/get/list + validation", () => {
    const reg = createCommandRegistry([{ id: "a", label: "A", execute: () => {} }]);
    expect(reg.has("a")).toBe(true);
    expect(reg.size()).toBe(1);
    reg.add({ id: "b", label: "B", execute: () => {} });
    expect(reg.list().map((c) => c.id)).toEqual(["a", "b"]);
    reg.remove("a");
    expect(reg.has("a")).toBe(false);
    expect(() => reg.add({ id: "x" })).toThrow();
  });
});

describe("async command state + safe execution", () => {
  it("executes app callback with limited context; async awaited", async () => {
    const navigate = vi.fn();
    const execute = vi.fn(async () => {});
    const res = await executeCommand(
      { id: "x", label: "X", execute },
      {
        router: { navigate },
        userContext: { userId: "u" },
        navigationContext: null,
        close: () => {},
      },
    );
    expect(res.ok).toBe(true);
    expect(execute).toHaveBeenCalledTimes(1);
    const ctx = execute.mock.calls[0][0];
    expect(ctx.router).toBeDefined();
    expect(ctx.userContext).toEqual({ userId: "u" });
    expect(typeof ctx.close).toBe("function");
    expect(ctx.command.id).toBe("x");
  });

  it("navigation command example", async () => {
    const navigate = vi.fn();
    await executeCommand(
      {
        id: "create-project",
        label: "Create Project",
        execute: ({ router }) => router.navigate("/projects/new"),
      },
      { ...baseCtx, router: { navigate } },
    );
    expect(navigate).toHaveBeenCalledWith("/projects/new");
  });

  it("async command error → { ok:false, error }, never throws", async () => {
    const res = await executeCommand(
      {
        id: "x",
        label: "X",
        execute: async () => {
          throw new Error("boom");
        },
      },
      baseCtx,
    );
    expect(res.ok).toBe(false);
    expect(res.error.message).toContain("boom");
  });

  it("permission re-checked at execution", async () => {
    const execute = vi.fn();
    const res = await executeCommand(
      { id: "x", label: "X", execute, permissions: ["admin"] },
      { ...baseCtx, userContext: {} },
    );
    expect(res.ok).toBe(false);
    expect(execute).not.toHaveBeenCalled();
  });
});
