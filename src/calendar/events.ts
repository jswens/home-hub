import { addDays, startOfDay } from "../lib/dates";

/** One event as returned by Home Assistant's calendar.get_events action. */
export interface HaCalendarEvent {
  start: string;
  end: string;
  summary: string;
  description?: string;
  location?: string;
}

export type GetEventsResponse = Record<string, { events: HaCalendarEvent[] }>;

export interface AgendaEvent {
  id: string;
  calendar: string;
  title: string;
  start: Date;
  /** Exclusive end. For all-day events this is midnight after the last day. */
  end: Date;
  allDay: boolean;
  location?: string;
  description?: string;
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** "2026-12-08" → local midnight (not UTC, which `new Date()` would give). */
function parseDateOnly(value: string): Date {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function toAgendaEvents(response: GetEventsResponse | undefined): AgendaEvent[] {
  if (!response) return [];
  const out: AgendaEvent[] = [];
  for (const [calendar, { events }] of Object.entries(response)) {
    events?.forEach((e, i) => {
      const allDay = DATE_ONLY.test(e.start);
      const start = allDay ? parseDateOnly(e.start) : new Date(e.start);
      let end = allDay ? parseDateOnly(e.end) : new Date(e.end);
      if (!(end > start)) end = allDay ? addDays(start, 1) : start;
      out.push({
        id: `${calendar}|${e.start}|${e.summary}|${i}`,
        calendar,
        title: e.summary || "(No title)",
        start,
        end,
        allDay,
        location: e.location || undefined,
        description: e.description || undefined,
      });
    });
  }
  return out;
}

/** True if the event overlaps the 24h starting at `day` (local midnight). */
export function occursOn(event: AgendaEvent, day: Date): boolean {
  const dayStart = startOfDay(day);
  const dayEnd = addDays(dayStart, 1);
  if (event.start.getTime() === event.end.getTime()) return event.start >= dayStart && event.start < dayEnd;
  return event.start < dayEnd && event.end > dayStart;
}

export interface DayEvents {
  allDay: AgendaEvent[];
  timed: AgendaEvent[];
}

/** Events for one day: all-day (and multi-day) first, then timed by start time. */
export function eventsForDay(events: AgendaEvent[], day: Date, calendarOrder: string[] = []): DayEvents {
  const order = (e: AgendaEvent) => {
    const i = calendarOrder.indexOf(e.calendar);
    return i === -1 ? calendarOrder.length : i;
  };
  const todays = events.filter((e) => occursOn(e, day));
  const allDay = todays.filter((e) => e.allDay).sort((a, b) => order(a) - order(b) || a.title.localeCompare(b.title));
  const timed = todays
    .filter((e) => !e.allDay)
    .sort((a, b) => a.start.getTime() - b.start.getTime() || order(a) - order(b) || a.title.localeCompare(b.title));
  return { allDay, timed };
}

export function formatTime(date: Date): string {
  return date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

/** Time label for a timed event as seen on `day` (handles events crossing midnight). */
export function timeLabel(event: AgendaEvent, day: Date): string {
  const dayStart = startOfDay(day);
  const dayEnd = addDays(dayStart, 1);
  const startsToday = event.start >= dayStart;
  const endsToday = event.end <= dayEnd;
  if (startsToday && endsToday) {
    return event.start.getTime() === event.end.getTime()
      ? formatTime(event.start)
      : `${formatTime(event.start)} – ${formatTime(event.end)}`;
  }
  if (startsToday) return `${formatTime(event.start)} →`;
  if (endsToday) return `→ ${formatTime(event.end)}`;
  return "All day";
}
