import { describe, expect, it } from "vitest";

import { cn, navbotVariant } from "../../src/index.js";

describe("variant class helper (Phase 2)", () => {
  it("cn joins class names and filters falsy", () => {
    expect(cn("a", null, undefined, false, "b")).toBe("a b");
    expect(cn(["x", "y"], { z: true })).toBe("x y z");
    expect(cn("")).toBe("");
  });

  it("navbotVariant merges base + variant + size + defaultVariants + className", () => {
    const out = navbotVariant(
      "navbot-button",
      {
        variants: {
          variant: { primary: "b--primary", danger: "b--danger" },
          size: { sm: "b--sm", default: "b--default" },
        },
        defaultVariants: { variant: "primary", size: "default" },
      },
      { variant: "danger", size: "sm" },
      "extra",
    );
    expect(out).toBe("navbot-button b--danger b--sm extra");
  });

  it("navbotVariant uses defaultVariants when prop omitted", () => {
    const out = navbotVariant(
      "base",
      { variants: { variant: { primary: "p" } }, defaultVariants: { variant: "primary" } },
      {},
    );
    expect(out).toBe("base p");
  });

  it("navbotVariant ignores unknown variant values", () => {
    const out = navbotVariant(
      "base",
      { variants: { variant: { primary: "p" } }, defaultVariants: {} },
      { variant: "nope" },
    );
    expect(out).toBe("base");
  });
});
