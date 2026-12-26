import { MEAL_TYPES, type CalendarInfo, type DisplaySettings, type ListInfo } from "../shared/types.ts";
import { JsonFile } from "./files.ts";

export interface Settings {
  admin?: { salt: string; hash: string };
  calendars: (CalendarInfo & { url: string })[];
  meals: { types: string[] };
  todoist: { token: string; lists: ListInfo[] };
  display: DisplaySettings;
}

function defaults(): Settings {
  return {
    calendars: [],
    meals: { types: [...MEAL_TYPES] },
    todoist: { token: "", lists: [] },
    display: { idleMinutes: 2, kioskDays: 3 },
  };
}

/** Settings, kept in settings.json. Without a directory they live in memory only (demo, tests). */
export class SettingsStore {
  private data: Settings;
  private readonly file: JsonFile<Settings>;

  constructor(dir?: string) {
    this.data = defaults();
    this.file = new JsonFile(dir, "settings.json");
    const file = this.file.read() as (Partial<Settings> & { mealie?: unknown }) | undefined;
    if (!file) return;
    // Files from before Home Hub had its own meal planner hold a Mealie address and token. They go at the next save.
    const { mealie: _unused, ...saved } = file;
    this.data = {
      ...this.data,
      ...saved,
      meals: { ...this.data.meals, ...saved.meals },
      todoist: { ...this.data.todoist, ...saved.todoist },
      display: { ...this.data.display, ...saved.display },
    };
  }

  get(): Settings {
    return this.data;
  }

  update(patch: Partial<Settings>) {
    const next = { ...this.data, ...patch };
    this.file.write(next);
    this.data = next;
  }
}
