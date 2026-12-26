import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { createApp } from "./app.ts";
import { demoMeals, DemoSources } from "./demo.ts";
import { MealStore } from "./meals.ts";
import { LiveSources } from "./sources.ts";
import { SettingsStore } from "./store.ts";

const port = Number(process.env.PORT ?? 8080);
const demo = process.env.HUB_DEMO === "1";
const dataDir = resolve(process.env.HUB_DATA ?? "data");
const hosts = (process.env.HUB_HOSTS ?? "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);

/** The built web app. Missing during `npm run dev`, where Vite serves it. */
const dist = resolve(import.meta.dirname, "../dist");
let version = "dev";
try {
  version = createHash("sha256").update(readFileSync(resolve(dist, "index.html"))).digest("hex").slice(0, 12);
} catch {
  console.warn("No built web app found; run `npm run build`, or use `npm run dev`.");
}

const store = new SettingsStore(demo ? undefined : dataDir);
const meals = demo ? new MealStore(undefined, demoMeals()) : new MealStore(dataDir);
const app = createApp({ store, meals, sources: demo ? new DemoSources() : new LiveSources(store), version, demo, hosts });

app.use(
  "*",
  serveStatic({
    root: relative(process.cwd(), dist) || ".",
    onFound: (path, c) => {
      // Built files have a hash in their name, so only the page itself needs re-checking.
      c.header("Cache-Control", path.includes("assets") ? "public, max-age=31536000, immutable" : "no-cache");
    },
  }),
);

const server = serve({ fetch: app.fetch, port }, () => {
  console.log(`Home Hub is running on http://localhost:${port}${demo ? " with demo data" : `, saving to ${dataDir}`}`);
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    server.close();
    process.exit(0);
  });
}
