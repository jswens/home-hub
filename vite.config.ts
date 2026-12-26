import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// `npm run dev` serves the web app with live reload and passes /api to the
// Home Hub server. `npm run build` writes dist/, which that server then serves.
export default defineConfig({
  plugins: [react()],
  server: { proxy: { "/api": `http://localhost:${process.env.PORT ?? 8080}` } },
  build: { target: "es2022" },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["src/test-setup.ts"],
    include: ["{src,server,shared}/**/*.test.{ts,tsx}"],
  },
});
