import "@testing-library/jest-dom/vitest";

// Silence Node experimental `localStorage` warning in test workers; we provide our own safe storage.
if (typeof process !== "undefined" && typeof process.removeAllListeners === "function") {
  process.removeAllListeners("warning");
}

// Provide a working in-memory localStorage when the environment lacks one
// (Node 26 experimental localStorage + jsdom). Production code already
// handles unavailable storage safely via getSafeStorage().
function createMemoryStorage() {
  const map = new Map();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k) => (map.has(String(k)) ? map.get(String(k)) : null),
    key: (i) => [...map.keys()][i] ?? null,
    removeItem: (k) => map.delete(String(k)),
    setItem: (k, v) => map.set(String(k), String(v)),
  };
}

if (typeof window !== "undefined") {
  let hasStorage = false;
  try {
    const s = window.localStorage;
    hasStorage = !!s && typeof s.getItem === "function" && typeof s.setItem === "function";
  } catch {
    hasStorage = false;
  }
  if (!hasStorage) {
    Object.defineProperty(window, "localStorage", {
      value: createMemoryStorage(),
      configurable: true,
    });
  }
}
