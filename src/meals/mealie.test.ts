import { ingredientText, mealsOn, recipeImageUrl, recipePageUrl, toPlannedMeals, type MealieMealplanEntry } from "./mealie";

const recipe = { recipe_id: "r1", name: "Tacos", slug: "tacos", image: "x" };
const plan: MealieMealplanEntry[] = [
  { mealplan_id: 3, entry_type: "dinner", mealplan_date: "2026-12-08", recipe },
  { mealplan_id: 1, entry_type: "breakfast", mealplan_date: "2026-12-08", title: "Cereal", recipe: null },
  { mealplan_id: 2, entry_type: "dinner", mealplan_date: "2026-12-09", title: "Out", description: "Pizza place", recipe: null },
  { mealplan_id: 4, entry_type: "snack", mealplan_date: "2026-12-08", title: "Apples", recipe: null },
];

describe("toPlannedMeals", () => {
  it("orders by day, then meal type", () => {
    expect(toPlannedMeals(plan).map((m) => `${m.date.getDate()} ${m.type} ${m.name}`)).toEqual([
      "8 breakfast Cereal",
      "8 dinner Tacos",
      "8 snack Apples",
      "9 dinner Out",
    ]);
  });

  it("keeps only the configured meal types, in their order", () => {
    expect(toPlannedMeals(plan, ["dinner", "breakfast"]).map((m) => m.name)).toEqual(["Tacos", "Cereal", "Out"]);
  });

  it("keeps notes for entries without a recipe", () => {
    const out = toPlannedMeals(plan).find((m) => m.name === "Out")!;
    expect(out).toMatchObject({ note: "Pizza place", recipe: undefined });
  });

  it("dates entries in local time", () => {
    const meals = toPlannedMeals(plan);
    expect(mealsOn(meals, new Date(2026, 11, 9)).map((m) => m.name)).toEqual(["Out"]);
  });
});

describe("ingredientText", () => {
  it("prefers Mealie's display text", () => {
    expect(ingredientText({ display: "2 cups flour", original_text: "two cups flour" })).toBe("2 cups flour");
  });
  it("falls back to the original text, then to parts", () => {
    expect(ingredientText({ original_text: "a pinch of salt" })).toBe("a pinch of salt");
    expect(ingredientText({ quantity: 1.5, unit: { name: "cup" }, food: { name: "milk" }, note: "warm" })).toBe("1½ cup milk warm");
  });
});

describe("Mealie links", () => {
  it("builds image and page URLs only when Mealie's address is known", () => {
    expect(recipeImageUrl(undefined, recipe)).toBeUndefined();
    expect(recipeImageUrl("http://mealie.local:9925/", recipe)).toBe("http://mealie.local:9925/api/media/recipes/r1/images/min-original.webp");
    expect(recipePageUrl("http://mealie.local:9925", recipe)).toBe("http://mealie.local:9925/g/home/r/tacos");
    expect(recipePageUrl(undefined, { ...recipe, original_url: "https://example.com/tacos" })).toBe("https://example.com/tacos");
  });
});
