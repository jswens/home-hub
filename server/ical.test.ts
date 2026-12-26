// @vitest-environment node
import { IcalCalendar, normalizeCalendarUrl, parseCalendar } from "./ical.ts";

const NEW_YORK = `BEGIN:VTIMEZONE
TZID:America/New_York
BEGIN:DAYLIGHT
TZOFFSETFROM:-0500
TZOFFSETTO:-0400
DTSTART:19700308T020000
RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU
END:DAYLIGHT
BEGIN:STANDARD
TZOFFSETFROM:-0400
TZOFFSETTO:-0500
DTSTART:19701101T020000
RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU
END:STANDARD
END:VTIMEZONE`;

const calendar = (...events: string[]) =>
  ["BEGIN:VCALENDAR", "VERSION:2.0", NEW_YORK, ...events.map((e) => `BEGIN:VEVENT\n${e}\nEND:VEVENT`), "END:VCALENDAR", ""].join("\n").replace(/\n/g, "\r\n");

const range = [new Date("2026-12-07T05:00:00Z"), new Date("2026-12-12T05:00:00Z")] as const;
const starts = (text: string) => parseCalendar(text).expand(...range).map((e) => e.start);

const WEEKDAYS = `UID:standup
DTSTART;TZID=America/New_York:20200106T090000
DTEND;TZID=America/New_York:20200106T093000
RRULE:FREQ=WEEKLY;BYDAY=TU,TH
SUMMARY:Standup`;

describe("parseCalendar", () => {
  it("keeps the local time of repeating events across daylight saving", () => {
    expect(starts(calendar(WEEKDAYS))).toEqual(["2026-12-08T14:00:00.000Z", "2026-12-10T14:00:00.000Z"]);
    const july = parseCalendar(calendar(WEEKDAYS)).expand(new Date("2026-07-07T04:00:00Z"), new Date("2026-07-08T04:00:00Z"));
    expect(july.map((e) => e.start)).toEqual(["2026-07-07T13:00:00.000Z"]);
  });

  it("gives the same answer when paging forward and then back", () => {
    const feed = parseCalendar(calendar(WEEKDAYS));
    const week = (d: string) => feed.expand(new Date(`${d}T05:00:00Z`), new Date(new Date(`${d}T05:00:00Z`).getTime() + 86_400_000)).map((e) => e.start);
    const first = week("2026-12-08");
    week("2027-03-09");
    expect(week("2024-12-10")).toEqual(["2024-12-10T14:00:00.000Z"]);
    expect(week("2026-12-08")).toEqual(first);
  });

  it("leaves out deleted occurrences and uses the new time of moved ones", () => {
    const text = calendar(
      `${WEEKDAYS}\nEXDATE;TZID=America/New_York:20261208T090000`,
      `UID:standup
RECURRENCE-ID;TZID=America/New_York:20261210T090000
DTSTART;TZID=America/New_York:20261211T110000
DTEND;TZID=America/New_York:20261211T113000
SUMMARY:Standup (moved)`,
    );
    expect(starts(text)).toEqual(["2026-12-11T16:00:00.000Z"]);
  });

  it("leaves out cancelled events and occurrences", () => {
    const text = calendar(
      WEEKDAYS,
      `UID:standup\nRECURRENCE-ID:20261208T140000Z\nDTSTART:20261208T140000Z\nDTEND:20261208T143000Z\nSTATUS:CANCELLED`,
      `UID:x\nDTSTART:20261209T140000Z\nDTEND:20261209T143000Z\nSTATUS:CANCELLED`,
    );
    expect(starts(text)).toEqual(["2026-12-10T14:00:00.000Z"]);
  });

  it("keeps all-day events as dates, including a yearly birthday", () => {
    const text = calendar(`UID:b\nDTSTART;VALUE=DATE:19850609\nDTEND;VALUE=DATE:19850610\nRRULE:FREQ=YEARLY\nSUMMARY:Birthday`);
    const june = parseCalendar(text).expand(new Date("2026-06-09T04:00:00Z"), new Date("2026-06-10T04:00:00Z"));
    expect(june).toEqual([{ start: "2026-06-09", end: "2026-06-10", summary: "Birthday" }]);
  });

  it("includes a long repeating event that started before the range", () => {
    const text = calendar(`UID:t\nDTSTART;VALUE=DATE:20261201\nDTEND;VALUE=DATE:20261210\nRRULE:FREQ=MONTHLY\nSUMMARY:Trip`);
    expect(starts(text)).toEqual(["2026-12-01"]);
  });

  it("rejects something that isn't a calendar", () => {
    expect(() => parseCalendar("<html>Sign in</html>")).toThrow(/didn't return a calendar/);
  });
});

describe("normalizeCalendarUrl", () => {
  it("accepts webcal links and refuses other schemes", () => {
    expect(normalizeCalendarUrl(" webcal://example.com/a.ics ")).toBe("https://example.com/a.ics");
    expect(() => normalizeCalendarUrl("file:///etc/passwd")).toThrow();
    expect(() => normalizeCalendarUrl("nope")).toThrow();
  });
});

describe("IcalCalendar", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("keeps showing the last good copy when a download fails, without leaking the address", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(new Response(calendar(WEEKDAYS))).mockRejectedValue(new Error("connect https://secret.example"));
    vi.stubGlobal("fetch", fetch);
    const cal = new IcalCalendar("https://secret.example/a.ics", 0);
    expect((await cal.events(...range)).error).toBeUndefined();
    expect(await cal.events(...range)).toMatchObject({ events: [{}, {}], error: "Couldn't reach the calendar" });
  });

  it("downloads once for requests close together", async () => {
    const fetch = vi.fn(async () => new Response(calendar(WEEKDAYS)));
    vi.stubGlobal("fetch", fetch);
    const cal = new IcalCalendar("https://example.com/a.ics");
    await Promise.all([cal.events(...range), cal.events(...range)]);
    await cal.events(...range);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
