import ICAL from "ical.js";
import type { CalendarEvent } from "../shared/types.ts";
import { fetchFrom, HubError } from "./errors.ts";

const DAY_MS = 86_400_000;
/** Stops a malformed or endless rule from tying up the server (about 100 years of daily events). */
const MAX_OCCURRENCES = 40_000;

/** Calendar apps hand out webcal:// addresses, which are plain https. */
export function normalizeCalendarUrl(url: string): string {
  const trimmed = url.trim().replace(/^webcals?:\/\//i, "https://");
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new HubError("That calendar address isn't a valid link", 400);
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new HubError("A calendar address must start with https://", 400);
  }
  return parsed.toString();
}

export interface CalendarFeed {
  expand(start: Date, end: Date): CalendarEvent[];
}

function stamp(time: ICAL.Time): string {
  return time.isDate ? time.toString() : time.toJSDate().toISOString();
}

/**
 * One repeating event. Working out occurrences is slow and has to start from
 * the first one ever, so they're worked out once and kept.
 */
class Series {
  readonly event: ICAL.Event;
  private readonly replaced: Map<string, Set<number>>;
  private iterator?: ICAL.RecurExpansion;
  private steps = 0;
  private occurrences: { at: number; start: ICAL.Time; end: ICAL.Time }[] = [];
  /** `occurrences` covers this time up to `reached`. */
  private floor = Date.now() - 40 * DAY_MS;
  private reached = -Infinity;

  constructor(event: ICAL.Event, replaced: Map<string, Set<number>>) {
    this.event = event;
    this.replaced = replaced;
  }

  /** Occurrences that may overlap `from`..`to`, except those replaced by an edited copy. */
  between(from: number, to: number): [ICAL.Time, ICAL.Time][] {
    const duration = this.event.duration;
    const earliest = from - Math.max(0, duration.toSeconds()) * 1000;
    if (earliest < this.floor) {
      this.floor = earliest;
      this.iterator = undefined;
    }
    if (!this.iterator) {
      this.iterator = this.event.iterator();
      this.steps = 0;
      this.occurrences = [];
      this.reached = -Infinity;
    }
    // Compared by calendar date first, because time zone math is the slow part. Two days covers any zone.
    const roughFloor = this.floor - 2 * DAY_MS;
    while (this.reached < to) {
      const next = this.steps++ < MAX_OCCURRENCES ? this.iterator.next() : undefined;
      if (!next) {
        this.reached = Infinity;
        break;
      }
      if (Date.UTC(next.year, next.month - 1, next.day) < roughFloor) continue;
      const at = next.toJSDate().getTime();
      this.reached = at;
      const end = next.clone();
      end.addDuration(duration);
      this.occurrences.push({ at, start: next, end });
    }
    const skip = this.replaced.get(this.event.uid);
    return this.occurrences.filter((o) => o.at >= earliest && o.at < to && !skip?.has(o.at)).map((o) => [o.start, o.end]);
  }
}

export function parseCalendar(text: string): CalendarFeed {
  let root: ICAL.Component;
  try {
    root = new ICAL.Component(ICAL.parse(text));
  } catch {
    throw new HubError("That address didn't return a calendar. Copy the secret address in iCal format.", 400);
  }
  if (root.name !== "vcalendar") {
    throw new HubError("That address didn't return a calendar. Copy the secret address in iCal format.", 400);
  }

  const masters: Series[] = [];
  const singles: ICAL.Event[] = [];
  /** Per event UID, the original start times of occurrences that were moved, edited or cancelled. */
  const replaced = new Map<string, Set<number>>();
  for (const vevent of root.getAllSubcomponents("vevent")) {
    if (!vevent.getFirstProperty("dtstart")) continue;
    const event = new ICAL.Event(vevent);
    if (event.isRecurrenceException()) {
      const times = replaced.get(event.uid) ?? new Set<number>();
      times.add(event.recurrenceId.toJSDate().getTime());
      replaced.set(event.uid, times);
    }
    if (vevent.getFirstPropertyValue("status") === "CANCELLED") continue;
    if (!event.isRecurrenceException() && event.isRecurring()) masters.push(new Series(event, replaced));
    else singles.push(event);
  }

  return {
    expand(start, end) {
      // All-day dates have no time zone, so allow a day either side; the app keeps the right ones.
      const from = start.getTime() - DAY_MS;
      const to = end.getTime() + DAY_MS;
      const out: CalendarEvent[] = [];
      const add = (event: ICAL.Event, startsAt: ICAL.Time, endsAt: ICAL.Time) => {
        const s = startsAt.toJSDate().getTime();
        const e = endsAt.toJSDate().getTime();
        if (s >= to || (e <= from && s < from)) return;
        out.push({
          start: stamp(startsAt),
          end: stamp(endsAt),
          summary: event.summary ?? "",
          ...(event.location ? { location: event.location } : {}),
          ...(event.description ? { description: event.description } : {}),
        });
      };

      for (const event of singles) add(event, event.startDate, event.endDate);

      for (const series of masters) {
        for (const [startsAt, endsAt] of series.between(from, to)) add(series.event, startsAt, endsAt);
      }
      return out;
    },
  };
}

/** One subscribed calendar: re-downloads at most every `ttlMs`, and only if it changed. */
export class IcalCalendar {
  private feed?: CalendarFeed;
  private checkedAt = 0;
  private etag?: string;
  private text?: string;
  private lastError?: string;
  private pending?: Promise<void>;
  readonly url: string;
  private readonly ttlMs: number;

  constructor(url: string, ttlMs = 2 * 60_000) {
    this.url = url;
    this.ttlMs = ttlMs;
  }

  /** Events in the range. If the download fails, the last good copy is used and `error` is set. */
  async events(start: Date, end: Date): Promise<{ events: CalendarEvent[]; error?: string }> {
    if (Date.now() - this.checkedAt >= this.ttlMs) {
      this.pending ??= this.refresh().finally(() => (this.pending = undefined));
      await this.pending;
    }
    return { events: this.feed?.expand(start, end) ?? [], ...(this.lastError ? { error: this.lastError } : {}) };
  }

  /** Downloads now and throws if the address doesn't work. Used when saving settings. */
  async check(): Promise<void> {
    await this.refresh();
    if (this.lastError) throw new HubError(this.lastError, 400);
  }

  private async refresh() {
    try {
      const res = await fetchFrom("the calendar", this.url, { headers: this.etag ? { "If-None-Match": this.etag } : {} });
      if (res.status !== 304) {
        const text = await res.text();
        if (text !== this.text) this.feed = parseCalendar(text);
        this.text = text;
        this.etag = res.headers.get("etag") ?? undefined;
      }
      this.lastError = undefined;
    } catch (err) {
      this.lastError = err instanceof HubError ? err.message : "The calendar couldn't be read";
    }
    this.checkedAt = Date.now();
  }
}
