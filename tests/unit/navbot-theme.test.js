import { afterEach, describe, expect, it, vi } from "vitest";

import {
  NAVBOT_DEFAULT_TOKENS,
  NAVBOT_DARK_TOKENS,
  NAVBOT_THEME_TOKENS,
  navbotToken,
  normalizeTheme,
  prefersReducedMotion,
} from "../../src/index.js";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("theme token helper (Phase 1)", () => {
  it("exposes Neo-Brutalism token names", () => {
    expect(NAVBOT_THEME_TOKENS).toContain("--navbot-background");
    expect(NAVBOT_THEME_TOKENS).toContain("--navbot-foreground");
    expect(NAVBOT_THEME_TOKENS).toContain("--navbot-primary");
    expect(NAVBOT_THEME_TOKENS).toContain("--navbot-surface");
    expect(NAVBOT_THEME_TOKENS).toContain("--navbot-foreground-muted");
    expect(NAVBOT_THEME_TOKENS).toContain("--navbot-border-color");
    expect(NAVBOT_THEME_TOKENS).toContain("--navbot-cta");
    expect(NAVBOT_THEME_TOKENS).toContain("--navbot-border");
    expect(NAVBOT_THEME_TOKENS).toContain("--navbot-shadow-x");
  });

  it("navbotToken returns default with fallback", () => {
    expect(navbotToken("--navbot-background")).toBe("#fffdf5");
    expect(navbotToken("--navbot-primary")).toBe("#ffde59");
    expect(navbotToken("--navbot-unknown", "#fallback")).toBe("#fallback");
    expect(navbotToken("--navbot-unknown")).toBe("");
  });

  it("navbotToken tetap murni meski ada override CSS di DOM", () => {
    const el = document.createElement("div");
    el.style.setProperty("--navbot-primary", "#0066ff");
    document.body.appendChild(el);
    expect(navbotToken("--navbot-primary")).toBe("#ffde59");
    expect(navbotToken("--navbot-primary", "#fallback")).toBe("#ffde59");
    el.remove();
  });

  it("uses the warm dark palette without changing light defaults", () => {
    expect(NAVBOT_DARK_TOKENS["--navbot-background"]).toBe("#11120e");
    expect(NAVBOT_DARK_TOKENS["--navbot-surface"]).toBe("#22251c");
    expect(NAVBOT_DARK_TOKENS["--navbot-primary"]).toBe("#c9e28c");
    expect(NAVBOT_DARK_TOKENS["--navbot-secondary"]).toBe("#e7ddf8");
    expect(NAVBOT_DARK_TOKENS["--navbot-cta"]).toBe("#c83e26");
    expect(NAVBOT_DARK_TOKENS["--navbot-foreground"]).toBe("#f2f0e6");
    expect(NAVBOT_DARK_TOKENS["--navbot-foreground-muted"]).toBe("#a3a398");
    expect(NAVBOT_DARK_TOKENS["--navbot-border-color"]).toBe("#454a39");
    expect(NAVBOT_DARK_TOKENS["--navbot-radius"]).toBe("8px");
    expect(NAVBOT_DARK_TOKENS["--navbot-border"]).toBe("3px");
    expect(NAVBOT_DARK_TOKENS["--navbot-background"]).not.toBe(
      NAVBOT_DEFAULT_TOKENS["--navbot-background"],
    );
    expect(NAVBOT_DEFAULT_TOKENS["--navbot-background"]).toBe("#fffdf5");
    expect(NAVBOT_DEFAULT_TOKENS["--navbot-primary"]).toBe("#ffde59");
  });

  it("normalizeTheme", () => {
    expect(normalizeTheme("dark")).toBe("dark");
    expect(normalizeTheme("light")).toBe("light");
    expect(normalizeTheme("anything")).toBe("light");
  });

  it("prefersReducedMotion is boolean", () => {
    expect(typeof prefersReducedMotion()).toBe("boolean");
  });

  it("prefersReducedMotion membaca prefers-reduced-motion", () => {
    const matchMedia = vi.fn(() => ({ matches: true }));
    vi.stubGlobal("matchMedia", matchMedia);
    expect(prefersReducedMotion()).toBe(true);
    expect(matchMedia).toHaveBeenCalledWith("(prefers-reduced-motion: reduce)");
  });
});
