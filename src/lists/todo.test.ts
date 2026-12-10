import { dueLabel, splitItems, supports, TodoFeature, type TodoItem } from "./todo";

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
      { uid: "1", summary: "a", status: "needs_action" },
      { uid: "2", summary: "b", status: "completed" },
      { uid: "3", summary: "c", status: "needs_action" },
    ];
    const { open, done } = splitItems(items);
    expect(open.map((i) => i.uid)).toEqual(["1", "3"]);
    expect(done.map((i) => i.uid)).toEqual(["2"]);
  });
});

describe("supports", () => {
  it("reads the supported_features bitmask", () => {
    expect(supports(TodoFeature.CREATE | TodoFeature.UPDATE, TodoFeature.UPDATE)).toBe(true);
    expect(supports(TodoFeature.CREATE, TodoFeature.UPDATE)).toBe(false);
    expect(supports(undefined, TodoFeature.CREATE)).toBe(false);
  });
});
