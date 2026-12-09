import { eventsForDay, occursOn, timeLabel, toAgendaEvents } from "./events";

const day = (n: number) => new Date(2026, 11, n);

describe("toAgendaEvents", () => {
  it("parses all-day events as local dates", () => {
    const [e] = toAgendaEvents({ "calendar.a": { events: [{ start: "2026-12-08", end: "2026-12-09", summary: "Trash" }] } });
    expect(e.allDay).toBe(true);
    expect(e.start).toEqual(day(8));
    expect(e.end).toEqual(day(9));
  });

  it("parses timed events and keeps the calendar", () => {
    const start = new Date(2026, 11, 8, 9).toISOString();
    const end = new Date(2026, 11, 8, 10).toISOString();
    const [e] = toAgendaEvents({ "calendar.b": { events: [{ start, end, summary: "" }] } });
    expect(e).toMatchObject({ calendar: "calendar.b", allDay: false, title: "(No title)" });
    expect(e.start.getHours()).toBe(9);
  });

  it("handles a missing response", () => {
    expect(toAgendaEvents(undefined)).toEqual([]);
  });
});

describe("eventsForDay", () => {
  const events = toAgendaEvents({
    "calendar.a": {
      events: [
        { start: "2026-12-08", end: "2026-12-11", summary: "Visit" },
        { start: new Date(2026, 11, 8, 15).toISOString(), end: new Date(2026, 11, 8, 16).toISOString(), summary: "Late" },
      ],
    },
    "calendar.b": {
      events: [
        { start: new Date(2026, 11, 8, 9).toISOString(), end: new Date(2026, 11, 8, 10).toISOString(), summary: "Early" },
        { start: new Date(2026, 11, 8, 23).toISOString(), end: new Date(2026, 11, 9, 1).toISOString(), summary: "Overnight" },
      ],
    },
  });

  it("puts all-day first and sorts timed events by start", () => {
    const { allDay, timed } = eventsForDay(events, day(8));
    expect(allDay.map((e) => e.title)).toEqual(["Visit"]);
    expect(timed.map((e) => e.title)).toEqual(["Early", "Late", "Overnight"]);
  });

  it("shows multi-day events on each day, but not after the exclusive end", () => {
    expect(eventsForDay(events, day(10)).allDay.map((e) => e.title)).toEqual(["Visit"]);
    expect(eventsForDay(events, day(11)).allDay).toEqual([]);
  });

  it("shows events crossing midnight on both days", () => {
    const overnight = events.find((e) => e.title === "Overnight")!;
    expect(occursOn(overnight, day(8))).toBe(true);
    expect(occursOn(overnight, day(9))).toBe(true);
    expect(timeLabel(overnight, day(9))).toMatch(/^→ /);
    expect(timeLabel(overnight, day(8))).toMatch(/ →$/);
  });
});
