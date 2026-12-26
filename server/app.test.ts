// @vitest-environment node
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp, isHomeHost } from "./app.ts";
import { MealStore } from "./meals.ts";
import { LiveSources } from "./sources.ts";
import { SettingsStore } from "./store.ts";

const ICS = "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:1\r\nDTSTART:20261208T140000Z\r\nDTEND:20261208T150000Z\r\nSUMMARY:Dentist\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n";
const SECRET = "https://calendar.google.com/calendar/ical/private-abc123/basic.ics";

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "home-hub-"));
});
afterEach(() => {
  rmSync(dir, { recursive: true });
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function hub() {
  const store = new SettingsStore(dir);
  const app = createApp({ store, sources: new LiveSources(store), meals: new MealStore(dir) });
  let cookie = "";
  const call = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
    const res = await app.request(`http://hub.local:8080/api${path}`, {
      method,
      headers: { cookie, ...(method === "GET" ? {} : { "Content-Type": "application/json" }), ...headers },
      ...(method === "GET" ? {} : { body: JSON.stringify(body ?? {}) }),
    });
    cookie = res.headers.get("set-cookie")?.split(";")[0] ?? cookie;
    return { status: res.status, body: await res.json() };
  };
  return { call, store, forgetCookie: () => (cookie = "") };
}

describe("settings password", () => {
  it("can be chosen once, and is needed for settings", async () => {
    const { call, forgetCookie } = hub();
    expect((await call("GET", "/settings")).status).toBe(401);
    expect((await call("PUT", "/settings/display", { idleMinutes: 5, kioskDays: 4 })).status).toBe(401);
    expect((await call("POST", "/admin/setup", { password: "short" })).status).toBe(400);
    expect((await call("POST", "/admin/setup", { password: "correct horse" })).body).toEqual({ passwordSet: true, signedIn: true });
    expect((await call("GET", "/settings")).status).toBe(200);
    forgetCookie();
    expect((await call("POST", "/admin/setup", { password: "someone else" })).status).toBe(409);
    expect((await call("POST", "/admin/sign-in", { password: "wrong" })).status).toBe(401);
    expect((await call("POST", "/admin/sign-in", { password: "correct horse" })).status).toBe(200);
  });

  it("signs out after half an hour without use", async () => {
    const { call } = hub();
    await call("POST", "/admin/setup", { password: "correct horse" });
    vi.useFakeTimers({ now: Date.now() + 31 * 60_000, toFake: ["Date"] });
    expect((await call("GET", "/settings")).status).toBe(401);
  });

  it("blocks guessing for a minute after five wrong tries", async () => {
    const { call } = hub();
    await call("POST", "/admin/setup", { password: "correct horse" });
    await Promise.all(Array.from({ length: 5 }, () => call("POST", "/admin/sign-in", { password: "wrong" })));
    expect((await call("POST", "/admin/sign-in", { password: "correct horse" })).status).toBe(429);
    vi.useFakeTimers({ now: Date.now() + 61_000, toFake: ["Date"] });
    expect((await call("POST", "/admin/sign-in", { password: "correct horse" })).status).toBe(200);
  });
});

describe("calendars", () => {
  it("saves a calendar, serves its events, and never shows the address again", async () => {
    vi.stubGlobal("fetch", async () => new Response(ICS));
    const { call } = hub();
    await call("POST", "/admin/setup", { password: "correct horse" });
    const saved = await call("PUT", "/settings/calendars", [{ name: "Family", color: "#5aa9ff", url: SECRET }]);
    expect(saved.body.calendars).toMatchObject([{ name: "Family", source: "calendar.google.com" }]);
    const { id } = saved.body.calendars[0];

    const events = await call("GET", "/events?start=2026-12-08T05:00:00Z&end=2026-12-09T05:00:00Z");
    expect(events.body.calendars[id].events).toMatchObject([{ summary: "Dentist" }]);

    // Renaming keeps the saved address, also after a restart.
    await call("PUT", "/settings/calendars", [{ id, name: "Us", color: "#5aa9ff" }]);
    expect(new SettingsStore(dir).get().calendars).toEqual([{ id, name: "Us", color: "#5aa9ff", url: SECRET }]);
    const seen = JSON.stringify([saved.body, events.body, (await call("GET", "/hub")).body, (await call("GET", "/settings")).body]);
    expect(seen).not.toContain("private-abc123");
    if (process.platform !== "win32") expect(statSync(join(dir, "settings.json")).mode & 0o777).toBe(0o600);
  });

  it("refuses an address that doesn't work", async () => {
    vi.stubGlobal("fetch", async () => new Response("<html>"));
    const { call, store } = hub();
    await call("POST", "/admin/setup", { password: "correct horse" });
    const res = await call("PUT", "/settings/calendars", [{ name: "Family", color: "#5aa9ff", url: SECRET }]);
    expect(res).toMatchObject({ status: 400, body: { error: expect.stringContaining("Family: ") } });
    expect(store.get().calendars).toEqual([]);
  });
});

describe("meals", () => {
  const tacos = { name: " Tacos ", ingredients: ["Filling:", "1 onion", " "], steps: ["Chop."], link: "https://example.com/tacos" };

  it("keeps recipes and the plan through a restart", async () => {
    const first = hub();
    const { body: recipe } = await first.call("POST", "/recipes", tacos);
    expect(recipe).toMatchObject({ name: "Tacos", ingredients: ["Filling:", "1 onion"], steps: ["Chop."] });
    await first.call("POST", "/meals", { date: "2026-12-28", type: "dinner", recipeId: recipe.id });
    await first.call("POST", "/meals", { date: "2026-12-29", type: "lunch", title: "Leftovers", note: "Use up the tacos" });

    const { call } = hub();
    expect((await call("GET", "/recipes")).body).toEqual([{ id: recipe.id, name: "Tacos", link: "https://example.com/tacos" }]);
    expect((await call("GET", "/meals?start=2026-12-28&end=2026-12-29")).body).toMatchObject([
      { date: "2026-12-28", type: "dinner", recipe: { id: recipe.id, name: "Tacos" } },
      { date: "2026-12-29", type: "lunch", title: "Leftovers", note: "Use up the tacos" },
    ]);
    expect((await call("GET", "/meals?start=2026-12-29&end=2026-12-29")).body).toHaveLength(1);
  });

  it("moves, renames and removes", async () => {
    const { call } = hub();
    const plan = async () => (await call("GET", "/meals?start=2026-12-01&end=2026-12-31")).body;
    const { body: recipe } = await call("POST", "/recipes", tacos);
    const { body: meal } = await call("POST", "/meals", { date: "2026-12-28", type: "dinner", recipeId: recipe.id });
    await call("PUT", `/meals/${meal.id}`, { date: "2026-12-30", type: "lunch", recipeId: recipe.id });
    await call("PUT", `/recipes/${recipe.id}`, { ...tacos, name: "Fish tacos" });
    expect(await plan()).toEqual([{ id: meal.id, date: "2026-12-30", type: "lunch", recipe: { id: recipe.id, name: "Fish tacos" } }]);

    // A planned meal outlives its recipe, by name.
    await call("DELETE", `/recipes/${recipe.id}`);
    expect(await plan()).toEqual([{ id: meal.id, date: "2026-12-30", type: "lunch", title: "Fish tacos" }]);
    expect((await call("GET", `/recipes/${recipe.id}`)).status).toBe(404);
    await call("DELETE", `/meals/${meal.id}`);
    expect(await plan()).toEqual([]);
    expect((await call("DELETE", `/meals/${meal.id}`)).status).toBe(404);
  });

  it("refuses what it can't show", async () => {
    const { call } = hub();
    for (const bad of [{ name: " " }, { link: "javascript:alert(1)" }, { steps: "Chop." }, { ingredients: [1] }]) {
      expect((await call("POST", "/recipes", { ...tacos, ...bad })).status, JSON.stringify(bad)).toBe(400);
    }
    const meal = { date: "2026-12-28", type: "dinner", title: "Out" };
    for (const bad of [{ date: "2026-02-30" }, { type: "brunch" }, { title: "" }]) {
      expect((await call("POST", "/meals", { ...meal, ...bad })).status, JSON.stringify(bad)).toBe(400);
    }
    expect((await call("POST", "/meals", { ...meal, recipeId: "gone" })).status).toBe(404);
    expect((await call("GET", "/recipes")).body).toEqual([]);
  });
});

describe("requests from other websites", () => {
  it("are refused", async () => {
    const { call } = hub();
    expect((await call("GET", "/hub", undefined, { host: "evil.example" })).status).toBe(403);
    expect((await call("POST", "/admin/setup", { password: "correct horse" }, { origin: "https://evil.example" })).status).toBe(403);
    expect((await call("POST", "/admin/setup", { password: "correct horse" }, { "Content-Type": "text/plain" })).status).toBe(400);
  });

  it("knows which addresses belong to a home network", () => {
    for (const host of ["192.168.1.20:8080", "localhost:8080", "kitchen", "hub.local:8080", "[::1]:8080", "pi.tail1.ts.net"]) expect(isHomeHost(host)).toBe(true);
    for (const host of ["evil.example", "192.168.1.20.nip.io", "", undefined]) expect(isHomeHost(host)).toBe(false);
    expect(isHomeHost("hub.example.com", ["hub.example.com"])).toBe(true);
  });
});

describe("SettingsStore", () => {
  it("drops a saved Mealie address and token at the next save", () => {
    const file = join(dir, "settings.json");
    writeFileSync(file, JSON.stringify({ mealie: { url: "http://mealie:9000", token: "tok", mealTypes: ["dinner"] }, display: { idleMinutes: 9, kioskDays: 4 } }));
    const store = new SettingsStore(dir);
    expect(store.get().display.idleMinutes).toBe(9);
    store.update({ meals: { types: ["dinner"] } });
    expect(readFileSync(file, "utf8")).not.toMatch(/mealie/);
  });

  it("stops on a damaged file instead of replacing it", () => {
    const file = join(dir, "settings.json");
    writeFileSync(file, "{oops");
    expect(() => new SettingsStore(dir)).toThrow();
    expect(readFileSync(file, "utf8")).toBe("{oops");
  });
});
