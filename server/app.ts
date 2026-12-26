import { isIP } from "node:net";
import { Hono, type Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import type { AdminStatus, HubInfo } from "../shared/types.ts";
import { Admin, SESSION_MS } from "./auth.ts";
import { HubError } from "./errors.ts";
import type { MealStore } from "./meals.ts";
import { SettingsService } from "./settings.ts";
import type { Sources } from "./sources.ts";
import type { SettingsStore } from "./store.ts";

const COOKIE = "home_hub_session";
const YMD = /^\d{4}-\d{2}-\d{2}$/;
const MAX_RANGE_MS = 62 * 86_400_000;
const MAX_BODY = 256 * 1024;

export interface AppOptions {
  store: SettingsStore;
  sources: Sources;
  meals: MealStore;
  version?: string;
  demo?: boolean;
  /** Extra host names the hub is reached by, e.g. hub.example.com. */
  hosts?: string[];
}

/**
 * True for the kinds of address a home network uses. Turning other names away
 * stops a website from pointing its own domain at the hub and reading it
 * through a visitor's browser (DNS rebinding).
 */
export function isHomeHost(host: string | undefined, extra: string[] = []): boolean {
  if (!host) return false;
  let name: string;
  try {
    name = new URL(`http://${host}`).hostname.toLowerCase();
  } catch {
    return false;
  }
  if (isIP(name.replace(/^\[|\]$/g, ""))) return true;
  if (!name.includes(".")) return true;
  return /\.(local|lan|home|internal|localhost|home\.arpa|ts\.net)$/.test(name) || extra.includes(name);
}

export function createApp({ store, sources, meals, version = "dev", demo = false, hosts = [] }: AppOptions) {
  const app = new Hono();
  const admin = new Admin(store);
  const settings = new SettingsService(store);

  app.onError((err, c) => {
    if (err instanceof HubError) return c.json({ error: err.message }, err.status);
    console.error(err);
    return c.json({ error: "Something went wrong in Home Hub" }, 500);
  });

  app.use("*", async (c, next) => {
    const host = c.req.header("host") ?? new URL(c.req.url).host;
    if (!isHomeHost(host, hosts)) throw new HubError("Unknown address. Add it to HUB_HOSTS to use it.", 403);
    if (c.req.method !== "GET" && c.req.method !== "HEAD") {
      // Other websites can't send JSON here without a permission check that this server never grants.
      if (!c.req.header("content-type")?.startsWith("application/json")) throw new HubError("Expected JSON", 400);
      const origin = c.req.header("origin");
      if (origin && !(URL.canParse(origin) && new URL(origin).host === host)) throw new HubError("Request from another site", 403);
    }
    await next();
    c.header("X-Content-Type-Options", "nosniff");
    c.header("X-Frame-Options", "SAMEORIGIN");
    c.header("Referrer-Policy", "no-referrer");
    if (c.req.path.startsWith("/api/") && !c.res.headers.has("Cache-Control")) c.header("Cache-Control", "no-store");
  });

  async function body<T>(c: Context): Promise<T> {
    if (Number(c.req.header("content-length") ?? 0) > MAX_BODY) throw new HubError("That's too much data", 400);
    let data: unknown;
    try {
      data = await c.req.json();
    } catch {
      throw new HubError("Expected JSON", 400);
    }
    if (typeof data !== "object" || data === null) throw new HubError("Expected JSON", 400);
    return data as T;
  }

  // What the screens read and change. Open to anyone on the home network.

  app.get("/api/hub", (c) => {
    const settings = store.get();
    const info: HubInfo = { version, demo, ...sources.describe(), mealTypes: settings.meals.types, display: settings.display };
    return c.json(info);
  });

  app.get("/api/events", async (c) => {
    const start = new Date(c.req.query("start") ?? "");
    const end = new Date(c.req.query("end") ?? "");
    if (!(end > start) || end.getTime() - start.getTime() > MAX_RANGE_MS) throw new HubError("Bad date range", 400);
    return c.json(await sources.events(start, end));
  });

  app.get("/api/meals", (c) => {
    const start = c.req.query("start") ?? "";
    const end = c.req.query("end") ?? "";
    if (!YMD.test(start) || !YMD.test(end)) throw new HubError("Bad date range", 400);
    return c.json(meals.plan(start, end));
  });
  app.post("/api/meals", async (c) => c.json(meals.addMeal(await body(c))));
  app.put("/api/meals/:id", async (c) => c.json(meals.changeMeal(c.req.param("id"), await body(c))));
  app.delete("/api/meals/:id", (c) => {
    meals.removeMeal(c.req.param("id"));
    return c.json({ ok: true });
  });

  app.get("/api/recipes", (c) => c.json(meals.recipes()));
  app.post("/api/recipes", async (c) => c.json(meals.addRecipe(await body(c))));
  app.get("/api/recipes/:id", (c) => c.json(meals.recipe(c.req.param("id"))));
  app.put("/api/recipes/:id", async (c) => c.json(meals.changeRecipe(c.req.param("id"), await body(c))));
  app.delete("/api/recipes/:id", (c) => {
    meals.removeRecipe(c.req.param("id"));
    return c.json({ ok: true });
  });

  app.get("/api/lists", async (c) => c.json(await sources.lists()));
  app.get("/api/lists/:id/items", async (c) => c.json(await sources.items(c.req.param("id"))));

  app.post("/api/lists/:id/items", async (c) => {
    const { summary } = await body<{ summary?: unknown }>(c);
    if (typeof summary !== "string" || !summary.trim() || summary.length > 500) throw new HubError("Type something to add", 400);
    await sources.addItem(c.req.param("id"), summary.trim());
    return c.json({ ok: true });
  });

  app.patch("/api/lists/:id/items/:item", async (c) => {
    const { done } = await body<{ done?: unknown }>(c);
    if (typeof done !== "boolean") throw new HubError("Expected done to be true or false", 400);
    await sources.setDone(c.req.param("id"), c.req.param("item"), done);
    return c.json({ ok: true });
  });

  // Signing in to Settings.

  const status = (signedIn: boolean): AdminStatus => ({ passwordSet: admin.passwordSet, signedIn });
  const remember = (c: Context, session: string) =>
    setCookie(c, COOKIE, session, { httpOnly: true, sameSite: "Strict", path: "/api", maxAge: SESSION_MS / 1000 });
  const password = async (c: Context) => {
    const { password } = await body<{ password?: unknown }>(c);
    if (typeof password !== "string" || password.length > 200) throw new HubError("Type a password", 400);
    return password;
  };

  app.get("/api/admin", (c) => c.json(status(admin.check(getCookie(c, COOKIE)))));
  app.post("/api/admin/setup", async (c) => {
    remember(c, await admin.setup(await password(c)));
    return c.json(status(true));
  });
  app.post("/api/admin/sign-in", async (c) => {
    remember(c, await admin.signIn(await password(c)));
    return c.json(status(true));
  });
  app.post("/api/admin/sign-out", (c) => {
    admin.signOut(getCookie(c, COOKIE));
    deleteCookie(c, COOKIE, { path: "/api" });
    return c.json(status(false));
  });

  // Everything under /api/settings needs a signed-in session.

  app.use("/api/settings/*", async (c, next) => {
    const session = getCookie(c, COOKIE);
    if (!admin.check(session)) throw new HubError("Sign in to change settings", 401);
    remember(c, session!);
    await next();
  });

  app.get("/api/settings", (c) => c.json(settings.view()));
  app.put("/api/settings/calendars", async (c) => {
    await settings.setCalendars(await body(c));
    return c.json(settings.view());
  });
  app.put("/api/settings/meals", async (c) => {
    settings.setMeals(await body(c));
    return c.json(settings.view());
  });
  app.put("/api/settings/todoist", async (c) => {
    await settings.setTodoist(await body(c));
    return c.json(settings.view());
  });
  app.get("/api/settings/todoist/projects", async (c) => c.json(await settings.todoistProjects()));
  app.put("/api/settings/display", async (c) => {
    settings.setDisplay(await body(c));
    return c.json(settings.view());
  });

  app.all("/api/*", () => {
    throw new HubError("Not found", 404);
  });

  return app;
}
