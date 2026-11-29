import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

/**
 * Vite library mode (Phase 1) + Vitest configuration (Phase 8).
 * Output: ESM (`navbot.js`) + CommonJS (`navbot.cjs`).
 * `react` and `react/jsx-runtime` stay external — no bundled runtime dependencies.
 */
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    lib: {
      entry: "src/index.js",
      name: "Navbot",
      formats: ["es", "cjs"],
      fileName: (format) => (format === "es" ? "navbot.js" : "navbot.cjs"),
    },
    rollupOptions: {
      external: ["react", "react-dom", "react/jsx-runtime"],
    },
  },
  test: {
    environment: "jsdom",
    globals: false,
    setupFiles: ["tests/setup.js"],
    include: ["tests/**/*.test.{js,jsx}"],
  },
});
