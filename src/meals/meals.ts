import { isSameDay, parseYmd } from "../../shared/dates";
import type { MealEntry } from "../../shared/types";

export interface PlannedMeal {
  id: string;
  date: Date;
  type: string;
  /** Recipe name, or what was typed for a meal without a recipe. */
  name: string;
  note?: string;
  recipe?: MealEntry["recipe"];
}

/** Keeps only `mealTypes`, ordered by day and then as `mealTypes` is. */
export function toPlannedMeals(entries: MealEntry[] | undefined, mealTypes: string[]): PlannedMeal[] {
  if (!entries) return [];
  return entries
    .filter((e) => mealTypes.includes(e.type))
    .map((e) => ({ id: e.id, date: parseYmd(e.date), type: e.type, name: e.recipe?.name ?? e.title ?? "", note: e.note, recipe: e.recipe }))
    .sort((a, b) => a.date.getTime() - b.date.getTime() || mealTypes.indexOf(a.type) - mealTypes.indexOf(b.type));
}

export function mealsOn(meals: PlannedMeal[], day: Date): PlannedMeal[] {
  return meals.filter((m) => isSameDay(m.date, day));
}

export function mealTypeLabel(type: string): string {
  return type.charAt(0).toUpperCase() + type.slice(1);
}

/** One entry per line, without the bullets or numbers that come along when pasting from a website. */
export function toLines(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.replace(/^\s*(?:[-*•▢]|\d+[.)])\s+/, "").trim())
    .filter(Boolean);
}

/** "For the sauce:" starts a group of ingredients or steps. */
export function isHeading(line: string): boolean {
  return line.endsWith(":");
}

export function matchesSearch(name: string, search: string): boolean {
  const lower = name.toLowerCase();
  return search.toLowerCase().split(/\s+/).every((word) => lower.includes(word));
}
