import { MEAL_TYPES, type MealEntry } from "../../shared/types";
import { matchesSearch, mealsOn, toLines, toPlannedMeals } from "./meals";

const recipe = { id: "r1", name: "Tacos" };
const plan: MealEntry[] = [
  { id: "3", type: "dinner", date: "2026-12-08", recipe },
  { id: "1", type: "breakfast", date: "2026-12-08", title: "Cereal" },
  { id: "2", type: "dinner", date: "2026-12-09", title: "Out", note: "Pizza place" },
  { id: "4", type: "snack", date: "2026-12-08", title: "Apples" },
];

describe("toPlannedMeals", () => {
  it("orders by day, then meal type", () => {
    expect(toPlannedMeals(plan, MEAL_TYPES).map((m) => `${m.date.getDate()} ${m.type} ${m.name}`)).toEqual([
      "8 breakfast Cereal",
      "8 dinner Tacos",
      "8 snack Apples",
      "9 dinner Out",
    ]);
  });

  it("keeps only the chosen meal types, in their order", () => {
    expect(toPlannedMeals(plan, ["dinner", "breakfast"]).map((m) => m.name)).toEqual(["Tacos", "Cereal", "Out"]);
  });

  it("keeps notes for entries without a recipe", () => {
    const out = toPlannedMeals(plan, MEAL_TYPES).find((m) => m.name === "Out")!;
    expect(out).toMatchObject({ note: "Pizza place", recipe: undefined });
  });

  it("dates entries in local time", () => {
    const meals = toPlannedMeals(plan, MEAL_TYPES);
    expect(mealsOn(meals, new Date(2026, 11, 9, 18)).map((m) => m.name)).toEqual(["Out"]);
  });
});

describe("toLines", () => {
  it("cleans up a pasted list without touching amounts", () => {
    expect(toLines("• 2 eggs\n\n1. Chop\n2) Stir\n1.5 cups milk\n1 onion\n- salt\r\nFor the sauce:")).toEqual([
      "2 eggs",
      "Chop",
      "Stir",
      "1.5 cups milk",
      "1 onion",
      "salt",
      "For the sauce:",
    ]);
  });
});

describe("matchesSearch", () => {
  it("finds words in any order", () => {
    expect(matchesSearch("Sheet-pan chicken tacos", "tacos chick")).toBe(true);
    expect(matchesSearch("Overnight oats", "tacos")).toBe(false);
    expect(matchesSearch("Overnight oats", "")).toBe(true);
  });
});
