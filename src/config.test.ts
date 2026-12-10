import { CALENDAR_PALETTE, resolveCalendars, resolveLists } from "./config";
import { createMockHass } from "./hass/mockHass";

const { states } = createMockHass();

describe("resolveCalendars", () => {
  it("uses configured calendars in order, with names and colors", () => {
    const result = resolveCalendars(
      { calendars: [{ entity: "calendar.john", color: "red" }, { entity: "calendar.family", name: "Everyone" }] },
      states,
    );
    expect(result).toEqual([
      { entity: "calendar.john", name: "John", color: "red", available: true },
      { entity: "calendar.family", name: "Everyone", color: CALENDAR_PALETTE[1], available: true },
    ]);
  });

  it("accepts plain entity ids", () => {
    expect(resolveCalendars({ calendars: ["calendar.family"] }, states).map((c) => c.entity)).toEqual(["calendar.family"]);
  });

  it("flags calendars that don't exist in Home Assistant", () => {
    const [cal] = resolveCalendars({ calendars: ["calendar.kids_school"] }, states);
    expect(cal).toMatchObject({ name: "Kids School", available: false });
  });

  it("shows every non-Mealie calendar when none are configured", () => {
    expect(resolveCalendars({}, states).map((c) => c.entity)).toEqual(["calendar.family", "calendar.john"]);
    expect(resolveCalendars(undefined, states)).toHaveLength(2);
  });
});

describe("resolveLists", () => {
  it("uses configured lists in order", () => {
    expect(resolveLists({ lists: ["todo.groceries", { entity: "todo.chores", name: "House" }] }, states)).toEqual([
      { entity: "todo.groceries", name: "Groceries", available: true },
      { entity: "todo.chores", name: "House", available: true },
    ]);
  });

  it("shows every to-do list by name when none are configured", () => {
    expect(resolveLists({}, states).map((l) => l.name)).toEqual(["Chores", "Groceries"]);
  });

  it("flags missing lists", () => {
    expect(resolveLists({ lists: ["todo.nope"] }, states)[0].available).toBe(false);
  });
});
