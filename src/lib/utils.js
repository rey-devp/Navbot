/**
 * shadcn/ui-compatible class name utility.
 *
 * Navbot keeps this utility local so the core package does not require a
 * runtime class utility dependency. UI components remain source-owned and can
 * be copied or extended through the aliases in `components.json`.
 *
 * @param {...(string|false|null|undefined|Record<string, boolean>|Array<unknown>)} parts
 * @returns {string}
 */
export function cn(...parts) {
  const classes = [];

  const append = (part) => {
    if (!part) return;
    if (typeof part === "string") {
      classes.push(part);
      return;
    }
    if (Array.isArray(part)) {
      part.forEach(append);
      return;
    }
    if (typeof part === "object") {
      Object.entries(part).forEach(([name, enabled]) => {
        if (enabled) classes.push(name);
      });
    }
  };

  parts.forEach(append);
  return classes.join(" ");
}
