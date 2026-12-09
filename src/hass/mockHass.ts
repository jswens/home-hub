import type { HassEntity, HassLike } from "./types";

const now = new Date().toISOString();

function entity(entity_id: string, state: string, friendly_name: string, extra: Record<string, unknown> = {}): HassEntity {
  return { entity_id, state, attributes: { friendly_name, ...extra }, last_changed: now, last_updated: now };
}

/** Mock Home Assistant used when no dev token is configured, and in tests. */
export function createMockHass(): HassLike {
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
  return {
    states,
    user: { name: "Mock user" },
    async callService(domain, service, data, target) {
      console.info("[mock] callService", domain, service, data, target);
      return undefined;
    },
    async callWS<T>(msg: { type: string }) {
      console.info("[mock] callWS", msg);
      return undefined as T;
    },
  };
}
