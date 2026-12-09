import { addDays, daysFrom, isSameDay, relativeDayLabel } from "./dates";

describe("dates", () => {
  const today = new Date(2026, 11, 8, 9, 30);

  it("returns consecutive days at local midnight", () => {
    const days = daysFrom(today, 3);
    expect(days).toHaveLength(3);
    expect(days[0].getHours()).toBe(0);
    expect(days.map((d) => d.getDate())).toEqual([8, 9, 10]);
  });

  it("crosses month and year boundaries", () => {
    const days = daysFrom(new Date(2026, 11, 30), 4);
    expect(days.map((d) => [d.getFullYear(), d.getMonth(), d.getDate()])).toEqual([
      [2026, 11, 30],
      [2026, 11, 31],
      [2027, 0, 1],
      [2027, 0, 2],
    ]);
  });

  it("labels days relative to today", () => {
    expect(relativeDayLabel(today, today)).toBe("Today");
    expect(relativeDayLabel(addDays(today, 1), today)).toBe("Tomorrow");
    expect(relativeDayLabel(addDays(today, -1), today)).toBe("Yesterday");
    expect(relativeDayLabel(addDays(today, 2), today)).toBe(addDays(today, 2).toLocaleDateString(undefined, { weekday: "long" }));
  });

  it("compares calendar days, not times", () => {
    expect(isSameDay(new Date(2026, 11, 8, 0, 1), new Date(2026, 11, 8, 23, 59))).toBe(true);
    expect(isSameDay(new Date(2026, 11, 8), new Date(2026, 11, 9))).toBe(false);
  });
});
