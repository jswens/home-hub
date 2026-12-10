import type { HassEntities } from "./hass/types";

/**
 * Home Hub configuration. Inside Home Assistant it comes from the `config:`
 * block of the panel_custom entry in configuration.yaml (see README).
 */
export interface CalendarConfig {
  /** A calendar entity, e.g. calendar.family */
  entity: string;
  /** Display name; defaults to the entity's friendly name. */
  name?: string;
  /** Any CSS color; defaults to the next color in the palette. */
  color?: string;
}

export interface MealieConfig {
  /** The Mealie integration's config entry. Found automatically when there is only one. */
  config_entry_id?: string;
  /** Mealie's own address (e.g. http://homeassistant.local:9925), used for recipe photos and "Open in Mealie". */
  url?: string;
  /** Meal types to show, in order. Default: breakfast, lunch, dinner, side, dessert, snack, drink. */
  meal_types?: string[];
}

export interface ListConfig {
  /** A to-do list entity, e.g. todo.groceries (Todoist projects appear as todo.* entities). */
  entity: string;
  /** Display name; defaults to the entity's friendly name. */
  name?: string;
}

export interface ResolvedList {
  entity: string;
  name: string;
  available: boolean;
}

export interface HubConfig {
  calendars?: (CalendarConfig | string)[];
  /** To-do lists to show, in order. The first is the default. */
  lists?: (ListConfig | string)[];
  mealie?: MealieConfig;
}

export interface ResolvedCalendar {
  entity: string;
  name: string;
  color: string;
  /** False when the entity doesn't exist in Home Assistant (e.g. a typo). */
  available: boolean;
}

/** Distinct, readable on dark backgrounds. */
export const CALENDAR_PALETTE = ["#5aa9ff", "#ff8a5b", "#7bd88f", "#d58cff", "#ffd166", "#4dd4c6", "#ff6b9a", "#a0a8ff"];

function prettifyEntityId(entity: string): string {
  const name = entity.split(".")[1] ?? entity;
  return name.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Calendars to show, in order. With no `calendars` configured, every calendar
 * entity is shown except Mealie's meal-plan calendars (those feed the meals row).
 */
export function resolveCalendars(config: HubConfig | undefined, states: HassEntities): ResolvedCalendar[] {
  const configured = config?.calendars;
  const entries: CalendarConfig[] = configured?.length
    ? configured.map((c) => (typeof c === "string" ? { entity: c } : c)).filter((c) => typeof c?.entity === "string")
    : Object.keys(states)
        .filter((id) => id.startsWith("calendar.") && !id.startsWith("calendar.mealie"))
        .sort()
        .map((entity) => ({ entity }));

  return entries.map((c, i) => {
    const state = states[c.entity];
    return {
      entity: c.entity,
      name: c.name ?? state?.attributes.friendly_name ?? prettifyEntityId(c.entity),
      color: c.color ?? CALENDAR_PALETTE[i % CALENDAR_PALETTE.length],
      available: Boolean(state),
    };
  });
}

/** To-do lists to show, in order. With no `lists` configured, every to-do entity is shown, sorted by name. */
export function resolveLists(config: HubConfig | undefined, states: HassEntities): ResolvedList[] {
  const configured = config?.lists;
  const entries: ListConfig[] = configured?.length
    ? configured.map((l) => (typeof l === "string" ? { entity: l } : l)).filter((l) => typeof l?.entity === "string")
    : Object.keys(states)
        .filter((id) => id.startsWith("todo."))
        .map((entity) => ({ entity }));
  const resolved = entries.map((l) => {
    const state = states[l.entity];
    return {
      entity: l.entity,
      name: l.name ?? state?.attributes.friendly_name ?? prettifyEntityId(l.entity),
      available: Boolean(state),
    };
  });
  return configured?.length ? resolved : resolved.sort((a, b) => a.name.localeCompare(b.name));
}
