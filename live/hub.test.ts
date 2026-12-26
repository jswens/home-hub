import { addDays, startOfDay, ymd } from "../shared/dates.ts";
import type { EventsResponse, HubInfo, ListSummary, MealEntry, Recipe, RecipeSummary, TodoItem } from "../shared/types.ts";

/**
 * Checks the hub that is running now, with whatever it's connected to. Only
 * reads, so it's safe on the real one. Messages name no event, meal or item.
 */
const HUB_URL = (process.env.HUB_URL ?? "http://localhost:8080").replace(/\/+$/, "");

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${HUB_URL}/api${path}`);
  const body = await res.json();
  if (!res.ok) throw new Error(`${path.split("?")[0]} answered ${res.status}: ${body.error}`);
  return body as T;
}

const today = startOfDay(new Date());
const hub = await get<HubInfo>("/hub").catch((err: Error) => {
  throw new Error(`No Home Hub at ${HUB_URL}. Start it with "npm start", or set HUB_URL. (${err.message})`);
});

describe(`Home Hub at ${HUB_URL}`, () => {
  it("serves the built web app", async () => {
    const page = await (await fetch(HUB_URL)).text();
    const script = page.match(/src="(\/assets\/[^"]+\.js)"/)?.[1];
    expect(script, "the page has no app script; run npm run build").toBeTruthy();
    expect((await fetch(HUB_URL + script)).status).toBe(200);
  });

  it("keeps settings behind the password", async () => {
    expect((await fetch(`${HUB_URL}/api/settings`)).status).toBe(401);
  });

  it.skipIf(!hub.calendars.length)("reads every calendar", async () => {
    const query = new URLSearchParams({ start: addDays(today, -7).toISOString(), end: addDays(today, 30).toISOString() });
    const { calendars } = await get<EventsResponse>(`/events?${query}`);
    for (const { id, name } of hub.calendars) {
      expect(calendars[id]?.error, name).toBeUndefined();
      const bad = calendars[id].events.filter((e) => !(new Date(e.end) >= new Date(e.start)));
      expect(bad.length, `${name}: events with a bad start or end`).toBe(0);
    }
  });

  it("reads the meal plan and opens every recipe", async () => {
    const recipes = await get<RecipeSummary[]>("/recipes");
    for (const { id } of recipes) expect((await get<Recipe>(`/recipes/${id}`)).id).toBe(id);
    const meals = await get<MealEntry[]>(`/meals?start=${ymd(addDays(today, -14))}&end=${ymd(addDays(today, 14))}`);
    const unknown = meals.filter((m) => m.recipe && !recipes.some((r) => r.id === m.recipe!.id));
    expect(unknown.length, "planned meals whose recipe is missing").toBe(0);
  });

  it.skipIf(!hub.lists.length)("reads every list, with matching counts", async () => {
    for (const list of await get<ListSummary[]>("/lists")) {
      const items = await get<TodoItem[]>(`/lists/${list.id}/items`);
      expect(items.filter((i) => !i.done).length, list.name).toBe(list.openCount);
    }
  });
});
