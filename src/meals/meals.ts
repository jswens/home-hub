import { isSameDay, parseYmd } from "../../shared/dates";
import type { MealEntry, RecipeSummary } from "../../shared/types";

export interface PlannedMeal {
  id: string;
  date: Date;
  type: string;
  /** Recipe name, or the free-text title for notes without a recipe. */
  name: string;
  note?: string;
  recipe?: RecipeSummary;
}

/** Keeps only `mealTypes`, ordered by day and then as `mealTypes` is. */
export function toPlannedMeals(entries: MealEntry[] | undefined, mealTypes: string[]): PlannedMeal[] {
  if (!entries) return [];
  return entries
    .filter((e) => mealTypes.includes(e.type))
    .map((e) => ({
      id: e.id,
      date: parseYmd(e.date),
      type: e.type,
      name: e.recipe?.name || e.title || e.note || "Untitled meal",
      note: e.recipe || !e.title ? undefined : e.note,
      recipe: e.recipe,
    }))
    .sort((a, b) => a.date.getTime() - b.date.getTime() || mealTypes.indexOf(a.type) - mealTypes.indexOf(b.type));
}

export function mealsOn(meals: PlannedMeal[], day: Date): PlannedMeal[] {
  return meals.filter((m) => isSameDay(m.date, day));
}

export function mealTypeLabel(type: string): string {
  return type.charAt(0).toUpperCase() + type.slice(1);
}
