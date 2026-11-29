/**
 * Neo-Brutalism + shadcn-style design tokens (Phase 0 + Phase 1). CSS variables
 * are the public customization API. Tokens do NOT change core Navbot behavior.
 * @module core/navbot-theme
 */

/**
 * Token names. Override on `.navbot` / host root. `--navbot-*` + shadcn-style aliases.
 * Color minimum: background, foreground, primary, secondary, muted, success, warning, danger, focus.
 * Layout: border-width, radius, shadow-x, shadow-y, shadow-color, spacing, z-index.
 * Typography: font-family, font-size, font-weight, line-height.
 */
export const NAVBOT_THEME_TOKENS = Object.freeze([
  // color (planning)
  "--navbot-background",
  "--navbot-foreground",
  "--navbot-primary",
  "--navbot-secondary",
  "--navbot-muted",
  "--navbot-surface",
  "--navbot-foreground-muted",
  "--navbot-border-color",
  "--navbot-cta",
  "--navbot-success",
  "--navbot-warning",
  "--navbot-danger",
  "--navbot-focus",
  // planning Neo-Brutalism tokens
  "--navbot-border",
  "--navbot-shadow-x",
  "--navbot-shadow-y",
  "--navbot-shadow-color",
  // layout
  "--navbot-radius",
  "--navbot-spacing",
  "--navbot-z-index",
  // typography
  "--navbot-font-family",
  "--navbot-font-size",
  "--navbot-font-weight",
  "--navbot-line-height",
  // shadcn-style aliases
  "--navbot-border-width",
]);

/**
 * Default Neo-Brutalism token values (light). CSS variables in `styles.css` mirror these.
 * `--navbot-border` doubles as border-width token (planning `--navbot-border: 3px`).
 */
export const NAVBOT_DEFAULT_TOKENS = Object.freeze({
  "--navbot-background": "#fffdf5",
  "--navbot-foreground": "#111111",
  "--navbot-primary": "#ffde59",
  "--navbot-secondary": "#ff90e8",
  "--navbot-muted": "#f4f1ea",
  "--navbot-surface": "#fffdf5",
  "--navbot-foreground-muted": "#5c5b54",
  "--navbot-border-color": "#111111",
  "--navbot-cta": "#c83e26",
  "--navbot-success": "#8df5b1",
  "--navbot-warning": "#ffb86b",
  "--navbot-danger": "#ff6b6b",
  "--navbot-focus": "#2563eb",
  "--navbot-border": "3px",
  "--navbot-border-width": "3px",
  "--navbot-shadow-x": "5px",
  "--navbot-shadow-y": "5px",
  "--navbot-shadow-color": "#111111",
  "--navbot-radius": "4px",
  "--navbot-spacing": "0.5rem",
  "--navbot-z-index": "1000",
  "--navbot-font-family": "inherit",
  "--navbot-font-size": "1rem",
  "--navbot-font-weight": "700",
  "--navbot-line-height": "1.4",
});

/** Dark variant tokens (contrast preserved). */
export const NAVBOT_DARK_TOKENS = Object.freeze({
  ...NAVBOT_DEFAULT_TOKENS,
  "--navbot-background": "#11120e",
  "--navbot-foreground": "#f2f0e6",
  "--navbot-primary": "#c9e28c",
  "--navbot-secondary": "#e7ddf8",
  "--navbot-muted": "#22251c",
  "--navbot-surface": "#22251c",
  "--navbot-foreground-muted": "#a3a398",
  "--navbot-cta": "#c83e26",
  "--navbot-shadow-color": "#090a07",
  "--navbot-border-color": "#454a39",
  "--navbot-radius": "8px",
});

/**
 * Read a built-in default token value with fallback. Pure: does NOT read the
 * DOM or computed styles, so host CSS overrides are intentionally not resolved
 * here. Use CSS variables directly for styling.
 * @param {string} name @param {string} [fallback] @returns {string}
 */
export function navbotToken(name, fallback = "") {
  return NAVBOT_DEFAULT_TOKENS[name] ?? fallback;
}

/** Whether reduced motion is requested. Safe in non-DOM. */
export function prefersReducedMotion() {
  try {
    return (
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true
    );
  } catch {
    return false;
  }
}

/** `data-navbot-theme` value normalization. */
export function normalizeTheme(theme) {
  return theme === "dark" ? "dark" : "light";
}
