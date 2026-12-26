import type { CalendarInfo, EventsResponse, ListInfo, ListSummary, MealEntry, Recipe, TodoItem } from "../shared/types.ts";
import { HubError } from "./errors.ts";
import { IcalCalendar } from "./ical.ts";
import { MealieClient } from "./mealie.ts";
import type { SettingsStore } from "./store.ts";
import { TodoistClient } from "./todoist.ts";

/**
 * Where the hub's data comes from. LiveSources uses the real services and
 * DemoSources made-up data. A new service (Home Assistant, say) plugs in here.
 */
export interface Sources {
  describe(): { calendars: CalendarInfo[]; mealsConfigured: boolean; listsConfigured: boolean; lists: ListInfo[] };
  events(start: Date, end: Date): Promise<EventsResponse>;
  meals(start: string, end: string): Promise<MealEntry[]>;
  recipe(id: string): Promise<Recipe>;
  recipeImage(id: string): Promise<Response>;
  lists(): Promise<ListSummary[]>;
  items(listId: string): Promise<TodoItem[]>;
  addItem(listId: string, summary: string): Promise<void>;
  setDone(listId: string, itemId: string, done: boolean): Promise<void>;
}

export class LiveSources implements Sources {
  private readonly store: SettingsStore;
  private readonly calendars = new Map<string, IcalCalendar>();
  private todoistClient?: { token: string; client: TodoistClient };

  constructor(store: SettingsStore) {
    this.store = store;
  }

  describe() {
    const { calendars, mealie, todoist } = this.store.get();
    return {
      calendars: calendars.map(({ id, name, color }) => ({ id, name, color })),
      mealsConfigured: Boolean(mealie.url && mealie.token),
      listsConfigured: Boolean(todoist.token),
      lists: todoist.token ? todoist.lists : [],
    };
  }

  private calendar(id: string, url: string): IcalCalendar {
    let calendar = this.calendars.get(id);
    if (calendar?.url !== url) {
      calendar = new IcalCalendar(url);
      this.calendars.set(id, calendar);
    }
    return calendar;
  }

  async events(start: Date, end: Date): Promise<EventsResponse> {
    const entries = await Promise.all(
      this.store.get().calendars.map(async (c) => [c.id, await this.calendar(c.id, c.url).events(start, end)] as const),
    );
    return { calendars: Object.fromEntries(entries) };
  }

  private mealie(): MealieClient {
    const { mealie } = this.store.get();
    if (!mealie.url || !mealie.token) throw new HubError("Mealie isn't set up yet", 409);
    return new MealieClient(mealie);
  }

  meals(start: string, end: string) {
    return this.mealie().mealPlan(start, end);
  }
  recipe(id: string) {
    return this.mealie().recipe(id);
  }
  recipeImage(id: string) {
    return this.mealie().recipeImage(id);
  }

  private todoist(listId?: string): TodoistClient {
    const { token, lists } = this.store.get().todoist;
    if (!token) throw new HubError("Todoist isn't set up yet", 409);
    if (listId !== undefined && !lists.some((l) => l.id === listId)) throw new HubError("List not found", 404);
    if (this.todoistClient?.token !== token) this.todoistClient = { token, client: new TodoistClient(token) };
    return this.todoistClient!.client;
  }

  async lists(): Promise<ListSummary[]> {
    const counts = await this.todoist().openCounts();
    return this.store.get().todoist.lists.map((l) => ({ ...l, openCount: counts.get(l.id) ?? 0 }));
  }
  async items(listId: string) {
    return this.todoist(listId).items(listId);
  }
  async addItem(listId: string, summary: string) {
    await this.todoist(listId).add(listId, summary);
  }
  async setDone(listId: string, itemId: string, done: boolean) {
    await this.todoist(listId).setDone(listId, itemId, done);
  }
}
