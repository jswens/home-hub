import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { HubError } from "./errors.ts";
import type { SettingsStore } from "./store.ts";

const derive = promisify(scrypt) as (password: string, salt: Buffer, length: number) => Promise<Buffer>;

/** Short, because the kitchen screen is open to anyone walking past. */
export const SESSION_MS = 30 * 60_000;
const MAX_FAILURES = 5;
const LOCK_MS = 60_000;
export const MIN_PASSWORD = 8;

/** The single password that protects the Settings page. */
export class Admin {
  private readonly store: SettingsStore;
  private readonly sessions = new Map<string, number>();
  private failures = 0;
  private lockedUntil = 0;

  constructor(store: SettingsStore) {
    this.store = store;
  }

  get passwordSet(): boolean {
    return Boolean(this.store.get().admin);
  }

  /** Chooses the password. Only possible while none is set; to reset it, see the README. */
  async setup(password: string): Promise<string> {
    if (password.length < MIN_PASSWORD) throw new HubError(`Use at least ${MIN_PASSWORD} characters`, 400);
    const salt = randomBytes(16);
    const hash = await derive(password, salt, 32);
    // Checked after the slow hash, so two requests at once can't both succeed.
    if (this.passwordSet) throw new HubError("A password is already set", 409);
    this.store.update({ admin: { salt: salt.toString("hex"), hash: hash.toString("hex") } });
    return this.startSession();
  }

  async signIn(password: string): Promise<string> {
    const admin = this.store.get().admin;
    if (!admin) throw new HubError("Choose a password first", 409);
    if (Date.now() < this.lockedUntil) throw new HubError("Too many tries. Wait a minute and try again.", 429);
    // Counted before the slow hash, so parallel guesses can't slip past the limit.
    if (++this.failures >= MAX_FAILURES) {
      this.failures = 0;
      this.lockedUntil = Date.now() + LOCK_MS;
    }
    const hash = await derive(password, Buffer.from(admin.salt, "hex"), 32);
    if (!timingSafeEqual(hash, Buffer.from(admin.hash, "hex"))) throw new HubError("That password isn't right", 401);
    this.failures = 0;
    this.lockedUntil = 0;
    return this.startSession();
  }

  signOut(session: string | undefined) {
    if (session) this.sessions.delete(session);
  }

  /** True for a live session, which it also extends. */
  check(session: string | undefined): boolean {
    const now = Date.now();
    for (const [id, expires] of this.sessions) if (expires <= now) this.sessions.delete(id);
    if (!session || !this.sessions.has(session)) return false;
    this.sessions.set(session, now + SESSION_MS);
    return true;
  }

  private startSession(): string {
    const id = randomBytes(32).toString("hex");
    this.sessions.set(id, Date.now() + SESSION_MS);
    return id;
  }
}
