import { DEFAULT_MEAL_TYPES, type MealEntry } from "../../shared/types";
import { mealsOn, toPlannedMeals } from "./meals";

const recipe = { id: "r1", name: "Tacos", hasImage: false };
const plan: MealEntry[] = [
  { id: "3", type: "dinner", date: "2026-12-08", recipe },
  { id: "1", type: "breakfast", date: "2026-12-08", title: "Cereal" },
  { id: "2", type: "dinner", date: "2026-12-09", title: "Out", note: "Pizza place" },
  { id: "4", type: "snack", date: "2026-12-08", title: "Apples" },
];

describe("toPlannedMeals", () => {
  it("orders by day, then meal type", () => {
    expect(toPlannedMeals(plan, DEFAULT_MEAL_TYPES).map((m) => `${m.date.getDate()} ${m.type} ${m.name}`)).toEqual([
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
    const out = toPlannedMeals(plan, DEFAULT_MEAL_TYPES).find((m) => m.name === "Out")!;
    expect(out).toMatchObject({ note: "Pizza place", recipe: undefined });
  });

  it("dates entries in local time", () => {
    const meals = toPlannedMeals(plan, DEFAULT_MEAL_TYPES);
    expect(mealsOn(meals, new Date(2026, 11, 9, 18)).map((m) => m.name)).toEqual(["Out"]);
  });
});
