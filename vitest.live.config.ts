import { defineConfig } from "vitest/config";

// `npm run test:live`: checks a running hub and the services it's connected to.
export default defineConfig({
  test: { environment: "node", globals: true, include: ["live/**/*.test.ts"], testTimeout: 30_000 },
});
