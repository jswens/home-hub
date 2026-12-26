import { randomUUID } from "node:crypto";
import {
  CALENDAR_PALETTE,
  MEAL_TYPES,
  type CalendarInput,
  type DisplaySettings,
  type ListInfo,
  type SettingsView,
  type TodoistInput,
} from "../shared/types.ts";
import { HubError } from "./errors.ts";
import { IcalCalendar, normalizeCalendarUrl } from "./ical.ts";
import type { Settings, SettingsStore } from "./store.ts";
import { TodoistClient } from "./todoist.ts";

const COLOR = /^#[0-9a-f]{6}$/i;

function text(value: unknown, field: string, max = 200): string {
  if (typeof value !== "string" || value.length > max) throw new HubError(`${field} isn't valid`, 400);
  return value.trim();
}

function list<T>(value: unknown, field: string): T[] {
  if (!Array.isArray(value) || value.length > 100) throw new HubError(`${field} isn't valid`, 400);
  return value as T[];
}

/** Reads and changes settings for the Settings page. New sign-ins are tried before they're saved. */
export class SettingsService {
  private readonly store: SettingsStore;

  constructor(store: SettingsStore) {
    this.store = store;
  }

  view(): SettingsView {
    const { calendars, meals, todoist, display } = this.store.get();
    return {
      calendars: calendars.map(({ id, name, color, url }) => ({ id, name, color, source: new URL(url).hostname })),
      meals,
      todoist: { hasToken: Boolean(todoist.token), lists: todoist.lists },
      display,
    };
  }

  async setCalendars(input: unknown) {
    const existing = new Map(this.store.get().calendars.map((c) => [c.id, c]));
    const next: Settings["calendars"] = [];
    for (const [i, c] of list<CalendarInput>(input, "Calendars").entries()) {
      const name = text(c?.name, "Calendar name");
      if (!name) throw new HubError("Give every calendar a name", 400);
      const color = COLOR.test(c.color) ? c.color : CALENDAR_PALETTE[i % CALENDAR_PALETTE.length];
      const saved = c.id ? existing.get(c.id) : undefined;
      if (c.id && !saved) throw new HubError("That calendar was removed. Reload the page.", 409);
      if (saved && next.some((n) => n.id === saved.id)) throw new HubError("A calendar is listed twice", 400);
      let url = saved?.url;
      const typed = text(c.url ?? "", "Calendar address", 2000);
      if (typed) {
        url = normalizeCalendarUrl(typed);
        if (url !== saved?.url) {
          await new IcalCalendar(url).check().catch((err: Error) => {
            throw new HubError(`${name}: ${err.message}`, 400);
          });
        }
      }
      if (!url) throw new HubError(`${name} needs its iCal address`, 400);
      next.push({ id: saved?.id ?? randomUUID(), name, color, url });
    }
    this.store.update({ calendars: next });
  }

  setMeals(input: SettingsView["meals"]) {
    const chosen = list<string>(input?.types, "Meals");
    const types = MEAL_TYPES.filter((t) => chosen.includes(t));
    if (!types.length) throw new HubError("Pick at least one meal", 400);
    this.store.update({ meals: { types } });
  }

  async setTodoist(input: TodoistInput) {
    const saved = this.store.get().todoist;
    const token = input?.token === undefined ? saved.token : text(input.token, "Token", 500);
    let lists = list<ListInfo>(input?.lists, "Lists").map((l) => ({ id: text(l?.id, "List"), name: text(l?.name, "List name") }));
    if (!token) lists = [];
    else if (token !== saved.token || lists.some((l) => !saved.lists.some((s) => s.id === l.id))) {
      const projects = new Set((await new TodoistClient(token).projects()).map((p) => p.id));
      lists = lists.filter((l) => projects.has(l.id));
    }
    this.store.update({ todoist: { token, lists } });
  }

  async todoistProjects(): Promise<ListInfo[]> {
    const { token } = this.store.get().todoist;
    if (!token) throw new HubError("Connect Todoist first", 409);
    return new TodoistClient(token).projects();
  }

  setDisplay(input: DisplaySettings) {
    const { idleMinutes, kioskDays } = input ?? {};
    if (!Number.isInteger(idleMinutes) || idleMinutes < 1 || idleMinutes > 120) throw new HubError("Minutes must be 1 to 120", 400);
    if (!Number.isInteger(kioskDays) || kioskDays < 3 || kioskDays > 7) throw new HubError("Days must be 3 to 7", 400);
    this.store.update({ display: { idleMinutes, kioskDays } });
  }
}
