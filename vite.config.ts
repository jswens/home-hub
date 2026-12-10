import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { createHash } from "node:crypto";
import type { Plugin } from "vite";

/**
 * Writes dist/version.json with a hash of the app bundle. The loader
 * (public/home-hub.js) reads it to import the current build, which avoids
 * Home Assistant's month-long browser cache on /local files.
 */
function versionFile(): Plugin {
  return {
    name: "home-hub-version-file",
    apply: "build",
    generateBundle(_options, bundle) {
      const app = Object.values(bundle).find((f) => f.type === "chunk" && f.fileName === "home-hub-panel.js");
      if (!app || app.type !== "chunk") return;
      const version = createHash("sha256").update(app.code).digest("hex").slice(0, 12);
      this.emitFile({ type: "asset", fileName: "version.json", source: JSON.stringify({ version, built: new Date().toISOString() }) + "\n" });
    },
  };
}

// `npm run dev` serves index.html (src/dev/main.tsx) for local development.
// `npm run build` produces a single ES module, dist/home-hub-panel.js, that
// Home Assistant loads as a custom panel (see README).
export default defineConfig({
  plugins: [react(), versionFile()],
  define: {
    "process.env.NODE_ENV": JSON.stringify(process.env.NODE_ENV ?? "production"),
  },
  build: {
    lib: {
      entry: "src/panel.tsx",
      formats: ["es"],
      fileName: () => "home-hub-panel.js",
    },
    target: "es2022",
    minify: true,
    sourcemap: true,
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["src/test-setup.ts"],
  },
});
