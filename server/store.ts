import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DEFAULT_MEAL_TYPES, type CalendarInfo, type DisplaySettings, type ListInfo } from "../shared/types.ts";

export interface Settings {
  admin?: { salt: string; hash: string };
  calendars: (CalendarInfo & { url: string })[];
  mealie: { url: string; linkUrl: string; token: string; mealTypes: string[] };
  todoist: { token: string; lists: ListInfo[] };
  display: DisplaySettings;
}

function defaults(): Settings {
  return {
    calendars: [],
    mealie: { url: "", linkUrl: "", token: "", mealTypes: [...DEFAULT_MEAL_TYPES] },
    todoist: { token: "", lists: [] },
    display: { idleMinutes: 2, kioskDays: 3 },
  };
}

/** Settings, kept in one JSON file. Without a directory they live in memory only (demo, tests). */
export class SettingsStore {
  private data: Settings;
  private readonly file?: string;

  constructor(dir?: string) {
    this.data = defaults();
    if (!dir) return;
    mkdirSync(dir, { recursive: true });
    this.file = join(dir, "settings.json");
    let raw: string;
    try {
      raw = readFileSync(this.file, "utf8");
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return;
      throw err;
    }
    // A damaged file stops the server here instead of being overwritten with defaults.
    const saved = JSON.parse(raw) as Partial<Settings>;
    this.data = {
      ...this.data,
      ...saved,
      mealie: { ...this.data.mealie, ...saved.mealie },
      todoist: { ...this.data.todoist, ...saved.todoist },
      display: { ...this.data.display, ...saved.display },
    };
  }

  get(): Settings {
    return this.data;
  }

  update(patch: Partial<Settings>) {
    const next = { ...this.data, ...patch };
    if (this.file) {
      // Holds secrets, so only the server's user may read it. Write then rename, so a power cut can't truncate it.
      const tmp = `${this.file}.tmp`;
      writeFileSync(tmp, JSON.stringify(next, null, 2) + "\n", { mode: 0o600 });
      renameSync(tmp, this.file);
    }
    this.data = next;
  }
}
