/**
 * Shapes returned by Home Assistant's Mealie actions (mealie.get_mealplan,
 * mealie.get_recipe). HA serialises aiomealie dataclasses, so keys are snake_case.
 * Only the fields Home Hub uses are typed.
 */
import { addDays, startOfDay } from "../lib/dates";

export interface MealieRecipeSummary {
  recipe_id: string;
  name: string;
  slug: string;
  description?: string;
  image?: string | null;
  total_time?: string | null;
  prep_time?: string | null;
  perform_time?: string | null;
  recipe_yield?: string | null;
  recipe_servings?: number | null;
  original_url?: string | null;
}

export interface MealieIngredient {
  quantity?: number | null;
  note?: string;
  title?: string | null;
  display?: string | null;
  original_text?: string | null;
  unit?: { name: string; abbreviation?: string | null } | null;
  food?: { name: string } | null;
  reference_id?: string;
}

export interface MealieInstruction {
  instruction_id?: string;
  title?: string | null;
  text: string;
}

export interface MealieRecipe extends MealieRecipeSummary {
  ingredients: MealieIngredient[];
  instructions: MealieInstruction[];
}

export interface MealieMealplanEntry {
  mealplan_id: number;
  entry_type: string;
  /** "YYYY-MM-DD" */
  mealplan_date: string;
  title?: string | null;
  description?: string | null;
  recipe?: MealieRecipeSummary | null;
}

export const DEFAULT_MEAL_TYPES = ["breakfast", "lunch", "dinner", "side", "dessert", "snack", "drink"];

export interface PlannedMeal {
  id: string;
  date: Date;
  type: string;
  /** Recipe name, or the free-text title for notes without a recipe. */
  name: string;
  note?: string;
  recipe?: MealieRecipeSummary;
}

function parseYmd(value: string): Date {
  const [y, m, d] = value.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function ymd(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/** Normalises the meal plan, keeping only `mealTypes` and ordering by them. */
export function toPlannedMeals(entries: MealieMealplanEntry[] | undefined, mealTypes: string[] = DEFAULT_MEAL_TYPES): PlannedMeal[] {
  if (!entries) return [];
  const order = mealTypes.map((t) => t.toLowerCase());
  return entries
    .filter((e) => order.includes(String(e.entry_type).toLowerCase()))
    .map((e) => ({
      id: String(e.mealplan_id),
      date: parseYmd(e.mealplan_date),
      type: String(e.entry_type).toLowerCase(),
      name: e.recipe?.name || e.title || "Untitled meal",
      note: e.recipe ? undefined : e.description || undefined,
      recipe: e.recipe ?? undefined,
    }))
    .sort((a, b) => a.date.getTime() - b.date.getTime() || order.indexOf(a.type) - order.indexOf(b.type));
}

export function mealsOn(meals: PlannedMeal[], day: Date): PlannedMeal[] {
  const start = startOfDay(day).getTime();
  const end = addDays(startOfDay(day), 1).getTime();
  return meals.filter((m) => m.date.getTime() >= start && m.date.getTime() < end);
}

export function mealTypeLabel(type: string): string {
  return type.charAt(0).toUpperCase() + type.slice(1);
}

/** One readable line per ingredient, whichever fields Mealie filled in. */
export function ingredientText(ing: MealieIngredient): string {
  if (ing.display?.trim()) return ing.display.trim();
  if (ing.original_text?.trim()) return ing.original_text.trim();
  const parts = [
    ing.quantity ? formatQuantity(ing.quantity) : "",
    ing.unit?.abbreviation || ing.unit?.name || "",
    ing.food?.name || "",
    ing.note || "",
  ].filter(Boolean);
  return parts.join(" ").trim();
}

function formatQuantity(q: number): string {
  const fractions: [number, string][] = [
    [0.25, "¼"],
    [0.333, "⅓"],
    [0.5, "½"],
    [0.667, "⅔"],
    [0.75, "¾"],
  ];
  const whole = Math.floor(q);
  const frac = q - whole;
  const match = fractions.find(([v]) => Math.abs(frac - v) < 0.02);
  if (frac < 0.02) return String(whole);
  if (match) return whole ? `${whole}${match[1]}` : match[1];
  return String(Math.round(q * 100) / 100);
}

/** Recipe photo served by Mealie, if we know Mealie's address. */
export function recipeImageUrl(mealieUrl: string | undefined, recipe: MealieRecipeSummary): string | undefined {
  if (!mealieUrl || !recipe.image) return undefined;
  return `${mealieUrl.replace(/\/+$/, "")}/api/media/recipes/${recipe.recipe_id}/images/min-original.webp`;
}

export function recipePageUrl(mealieUrl: string | undefined, recipe: MealieRecipeSummary): string | undefined {
  if (!mealieUrl) return recipe.original_url || undefined;
  return `${mealieUrl.replace(/\/+$/, "")}/g/home/r/${recipe.slug}`;
}
