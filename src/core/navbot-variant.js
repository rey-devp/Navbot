/**
 * shadcn/ui-compatible variant helper (Phase 1 + Phase 2 + Phase 10).
 * The shared `cn` utility lives under `src/lib/utils.js`, matching the
 * source-owned shadcn/ui project convention.
 * @module core/navbot-variant
 */

export { cn } from "../lib/utils.js";
import { cn } from "../lib/utils.js";

/**
 * shadcn-style `cva`-lite. `variantClass(base, { variants, defaultVariants }, { variant, size, ... }, className)`.
 * @param {string} base
 * @param {{ variants?: Record<string, Record<string,string>>, defaultVariants?: Record<string,string> }} config
 * @param {Record<string, string|boolean|undefined>} [props]
 * @param {string} [className] extra `className` override
 * @returns {string}
 */
export function navbotVariant(base, config = {}, props = {}, className) {
  const { variants = {}, defaultVariants = {} } = config;
  const classes = [base];
  for (const [variantName, options] of Object.entries(variants)) {
    const value = props[variantName] ?? defaultVariants[variantName];
    if (value !== undefined && value !== null && value !== false && options[String(value)]) {
      classes.push(options[String(value)]);
    }
  }
  return cn(classes, className);
}
