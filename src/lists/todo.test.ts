import type { TodoItem } from "../../shared/types";
import { dueLabel, splitItems } from "./todo";

const now = new Date(2026, 11, 10, 10, 0);

describe("dueLabel", () => {
  it("labels nearby dates", () => {
    expect(dueLabel("2026-12-10", now)).toEqual({ text: "Today", overdue: false });
    expect(dueLabel("2026-12-11", now)).toEqual({ text: "Tomorrow", overdue: false });
    expect(dueLabel("2026-12-09", now)).toEqual({ text: "Yesterday", overdue: true });
  });

  it("marks a time earlier today as overdue", () => {
    const label = dueLabel(new Date(2026, 11, 10, 8, 30).toISOString(), now)!;
    expect(label.text).toMatch(/^Today /);
    expect(label.overdue).toBe(true);
  });

  it("ignores missing or invalid dates", () => {
    expect(dueLabel(undefined, now)).toBeUndefined();
    expect(dueLabel("not a date", now)).toBeUndefined();
  });
});

describe("splitItems", () => {
  it("separates open and completed items, keeping order", () => {
    const items: TodoItem[] = [
      { id: "1", summary: "a", done: false },
      { id: "2", summary: "b", done: true },
      { id: "3", summary: "c", done: false },
    ];
    const { open, done } = splitItems(items);
    expect(open.map((i) => i.id)).toEqual(["1", "3"]);
    expect(done.map((i) => i.id)).toEqual(["2"]);
  });
});
