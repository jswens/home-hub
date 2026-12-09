import type { HassEntity, HassLike } from "./types";
import type { GetEventsResponse, HaCalendarEvent } from "../calendar/events";
import { addDays, startOfDay } from "../lib/dates";

const now = new Date().toISOString();

function entity(entity_id: string, state: string, friendly_name: string, extra: Record<string, unknown> = {}): HassEntity {
  return { entity_id, state, attributes: { friendly_name, ...extra }, last_changed: now, last_updated: now };
}

function ymd(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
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

/** Mock Home Assistant used when no dev token is configured, and in tests. */
export function createMockHass(base: Date = new Date()): HassLike {
  const states = Object.fromEntries(
    [
      entity("calendar.family", "off", "Family"),
      entity("calendar.john", "off", "John"),
      entity("calendar.mealie_dinner", "off", "Mealie Dinner"),
      entity("todo.groceries", "4", "Groceries"),
      entity("todo.chores", "2", "Chores"),
      entity("automation.morning_lights", "on", "Morning lights", { last_triggered: now }),
      entity("automation.away_mode", "off", "Away mode"),
      entity("script.goodnight", "off", "Goodnight"),
      entity("weather.home", "sunny", "Home", { temperature: 41, temperature_unit: "°F" }),
    ].map((e) => [e.entity_id, e]),
  );
  const events = mockEvents(base);
  return {
    states,
    user: { name: "Mock user" },
    async callService(domain, service, data, target) {
      console.info("[mock] callService", domain, service, data, target);
      return undefined;
    },
    async callWS<T>(msg: { type: string; [key: string]: unknown }) {
      if (msg.type === "call_service" && msg.domain === "calendar" && msg.service === "get_events") {
        const ids = ((msg.target as { entity_id?: string[] })?.entity_id ?? []) as string[];
        const response: GetEventsResponse = Object.fromEntries(ids.map((id) => [id, { events: events[id] ?? [] }]));
        return { response } as T;
      }
      return undefined as T;
    },
  };
}
