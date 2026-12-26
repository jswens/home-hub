import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/**
 * One JSON file in the data folder. Without a folder nothing is read or kept
 * (demo, tests).
 */
export class JsonFile<T> {
  private readonly path?: string;

  constructor(dir: string | undefined, name: string) {
    if (!dir) return;
    mkdirSync(dir, { recursive: true });
    this.path = join(dir, name);
  }

  /** The saved data, or undefined when there's none yet. A damaged file throws, so it's never overwritten. */
  read(): T | undefined {
    if (!this.path) return undefined;
    let raw: string;
    try {
      raw = readFileSync(this.path, "utf8");
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return undefined;
      throw err;
    }
    return JSON.parse(raw) as T;
  }

  /** Readable only by the server's user. Writes then renames, so a power cut can't truncate the file. */
  write(data: T) {
    if (!this.path) return;
    const tmp = `${this.path}.tmp`;
    writeFileSync(tmp, JSON.stringify(data, null, 2) + "\n", { mode: 0o600 });
    renameSync(tmp, this.path);
  }
}
