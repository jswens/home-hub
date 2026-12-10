import type { HassEntity, HassLike } from "./types";
import type { GetEventsResponse, HaCalendarEvent } from "../calendar/events";
import { addDays, startOfDay } from "../lib/dates";
import { ymd } from "../meals/mealie";

const now = new Date().toISOString();

function entity(entity_id: string, state: string, friendly_name: string, extra: Record<string, unknown> = {}): HassEntity {
  return { entity_id, state, attributes: { friendly_name, ...extra }, last_changed: now, last_updated: now };
}


function at(day: Date, hours: number, minutes = 0) {
  const d = new Date(day);
  d.setHours(hours, minutes, 0, 0);
  return d.toISOString();
}

/** A repeating fake week of events, relative to `base`. */
function mockEvents(base: Date): Record<string, HaCalendarEvent[]> {
  const d = (n: number) => addDays(startOfDay(base), n);
  return {
    "calendar.family": [
      { start: ymd(d(0)), end: ymd(d(1)), summary: "Trash & recycling day" },
      { start: at(d(0), 17, 30), end: at(d(0), 18, 30), summary: "Soccer practice", location: "Riverside Park" },
      { start: at(d(1), 9), end: at(d(1), 9, 30), summary: "Dentist" },
      { start: ymd(d(2)), end: ymd(d(4)), summary: "Grandparents visiting" },
      { start: at(d(2), 18), end: at(d(2), 20), summary: "Dinner with the Smiths" },
      { start: at(d(4), 10), end: at(d(4), 12), summary: "Farmers market" },
    ],
    "calendar.john": [
      { start: at(d(0), 8), end: at(d(0), 8, 45), summary: "Gym" },
      { start: at(d(0), 13), end: at(d(0), 14), summary: "Team sync" },
      { start: at(d(1), 12), end: at(d(1), 13), summary: "Lunch with Alex" },
      { start: at(d(3), 7), end: at(d(3), 8), summary: "Flight to Chicago" },
    ],
  };
}

const RECIPES = {
  tacos: {
    recipe_id: "r-tacos",
    name: "Sheet-pan chicken tacos",
    slug: "sheet-pan-chicken-tacos",
    description: "Weeknight tacos with peppers and onions roasted on one pan.",
    image: "abc",
    total_time: "35 minutes",
    prep_time: "10 minutes",
    perform_time: "25 minutes",
    recipe_yield: "4 servings",
    ingredients: [
      { display: "1½ lb boneless chicken thighs" },
      { display: "2 bell peppers, sliced" },
      { display: "1 red onion, sliced" },
      { display: "2 tbsp olive oil" },
      { display: "1 tbsp taco seasoning" },
      { title: "To serve", display: "8 small tortillas" },
      { display: "Lime wedges, cilantro, sour cream" },
    ],
    instructions: [
      { text: "Heat the oven to 425°F (220°C)." },
      { text: "Toss chicken, peppers and onion with oil and seasoning on a sheet pan." },
      { text: "Roast for 20–25 minutes until the chicken is cooked through." },
      { text: "Slice the chicken and serve in warm tortillas with toppings." },
    ],
  },
  oats: {
    recipe_id: "r-oats",
    name: "Overnight oats",
    slug: "overnight-oats",
    description: "",
    image: null,
    total_time: "5 minutes",
    ingredients: [{ display: "½ cup rolled oats" }, { display: "½ cup milk" }, { display: "¼ cup yogurt" }, { display: "1 tsp maple syrup" }],
    instructions: [{ text: "Stir everything together in a jar." }, { text: "Refrigerate overnight." }],
  },
  pasta: {
    recipe_id: "r-pasta",
    name: "Lemon garlic pasta",
    slug: "lemon-garlic-pasta",
    description: "",
    image: null,
    total_time: "20 minutes",
    ingredients: [{ display: "12 oz spaghetti" }, { display: "3 cloves garlic" }, { display: "1 lemon" }, { display: "Parmesan" }],
    instructions: [{ text: "Cook pasta." }, { text: "Sauté garlic in butter, add lemon and pasta water." }, { text: "Toss with pasta and parmesan." }],
  },
};

function mockMealplan(base: Date) {
  const d = (n: number) => ymd(addDays(startOfDay(base), n));
  const summary = (r: (typeof RECIPES)[keyof typeof RECIPES]) => {
    const { ingredients: _i, instructions: _s, ...rest } = r;
    return rest;
  };
  return [
    { mealplan_id: 1, entry_type: "breakfast", mealplan_date: d(0), recipe: summary(RECIPES.oats) },
    { mealplan_id: 2, entry_type: "dinner", mealplan_date: d(0), recipe: summary(RECIPES.tacos) },
    { mealplan_id: 3, entry_type: "dinner", mealplan_date: d(1), recipe: summary(RECIPES.pasta) },
    { mealplan_id: 4, entry_type: "lunch", mealplan_date: d(2), title: "Leftovers", description: "Use up the tacos", recipe: null },
    { mealplan_id: 5, entry_type: "dinner", mealplan_date: d(2), title: "Eating out", recipe: null },
    { mealplan_id: 6, entry_type: "dinner", mealplan_date: d(4), recipe: summary(RECIPES.tacos) },
  ];
}

type MockTodo = { uid: string; summary: string; status: "needs_action" | "completed"; due?: string; description?: string };

function mockTodos(base: Date): Record<string, MockTodo[]> {
  const d = (n: number) => ymd(addDays(startOfDay(base), n));
  return {
    "todo.groceries": [
      { uid: "g1", summary: "Milk", status: "needs_action" },
      { uid: "g2", summary: "Tortillas", status: "needs_action", description: "For taco night" },
      { uid: "g3", summary: "Bell peppers (2)", status: "needs_action" },
      { uid: "g4", summary: "Coffee beans", status: "needs_action" },
      { uid: "g5", summary: "Bananas", status: "completed" },
    ],
    "todo.chores": [
      { uid: "c1", summary: "Take out recycling", status: "needs_action", due: d(0) },
      { uid: "c2", summary: "Water the plants", status: "needs_action", due: d(-1) },
      { uid: "c3", summary: "Change furnace filter", status: "needs_action", due: d(5) },
      { uid: "c4", summary: "Vacuum living room", status: "completed" },
    ],
  };
}

/** Mock Home Assistant used when no dev token is configured, and in tests. */
export function createMockHass(base: Date = new Date()): HassLike {
  const states = Object.fromEntries(
    [
      entity("calendar.family", "off", "Family"),
      entity("calendar.john", "off", "John"),
      entity("calendar.mealie_dinner", "off", "Mealie Dinner"),
      entity("todo.groceries", "4", "Groceries", { supported_features: 127 }),
      entity("todo.chores", "3", "Chores", { supported_features: 127 }),
      entity("automation.morning_lights", "on", "Morning lights", { last_triggered: now }),
      entity("automation.away_mode", "off", "Away mode"),
      entity("script.goodnight", "off", "Goodnight"),
      entity("weather.home", "sunny", "Home", { temperature: 41, temperature_unit: "°F" }),
    ].map((e) => [e.entity_id, e]),
  );
  const events = mockEvents(base);
  const todos = mockTodos(base);
  const listeners = new Map<string, Set<(e: { items: MockTodo[] }) => void>>();
  const notify = (entity: string) => listeners.get(entity)?.forEach((cb) => cb({ items: todos[entity].map((i) => ({ ...i })) }));
  let nextUid = 100;
  return {
    states,
    user: { name: "Mock user" },
    async callService(domain, service, data, target) {
      const ids = target?.entity_id;
      const entity = Array.isArray(ids) ? ids[0] : ids;
      if (domain === "todo" && entity && todos[entity]) {
        if (service === "update_item") {
          const item = todos[entity].find((i) => i.uid === data?.item || i.summary === data?.item);
          if (item && (data?.status === "completed" || data?.status === "needs_action")) item.status = data.status;
        } else if (service === "add_item") {
          todos[entity].push({ uid: `n${nextUid++}`, summary: String(data?.item), status: "needs_action" });
        }
        notify(entity);
        return undefined;
      }
      console.info("[mock] callService", domain, service, data, target);
      return undefined;
    },
    connection: {
      async subscribeMessage<T>(callback: (event: T) => void, msg: { type: string; [key: string]: unknown }) {
        if (msg.type !== "todo/item/subscribe") throw new Error(`[mock] unsupported subscription ${msg.type}`);
        const entity = String(msg.entity_id);
        if (!todos[entity]) throw { code: "invalid_entity_id", message: `To-do list entity not found: ${entity}` };
        const cb = callback as unknown as (e: { items: MockTodo[] }) => void;
        if (!listeners.has(entity)) listeners.set(entity, new Set());
        listeners.get(entity)!.add(cb);
        queueMicrotask(() => cb({ items: todos[entity].map((i) => ({ ...i })) }));
        return async () => {
          listeners.get(entity)?.delete(cb);
        };
      },
    },
    async callWS<T>(msg: { type: string; [key: string]: unknown }) {
      if (msg.type === "call_service" && msg.domain === "calendar" && msg.service === "get_events") {
        const ids = ((msg.target as { entity_id?: string[] })?.entity_id ?? []) as string[];
        const response: GetEventsResponse = Object.fromEntries(ids.map((id) => [id, { events: events[id] ?? [] }]));
        return { response } as T;
      }
      if (msg.type === "config_entries/get" && msg.domain === "mealie") {
        return [{ entry_id: "mock-mealie", domain: "mealie", title: "Mealie", state: "loaded" }] as T;
      }
      if (msg.type === "call_service" && msg.domain === "mealie" && msg.service === "get_mealplan") {
        return { response: { mealplan: mockMealplan(base) } } as T;
      }
      if (msg.type === "call_service" && msg.domain === "mealie" && msg.service === "get_recipe") {
        const id = (msg.service_data as { recipe_id: string }).recipe_id;
        const recipe = Object.values(RECIPES).find((r) => r.recipe_id === id);
        return { response: { recipe } } as T;
      }
      return undefined as T;
    },
  };
}
