import { useMemo } from "react";
import { ymd } from "../../shared/dates";
import type { MealEntry, Recipe } from "../../shared/types";
import { useHub } from "../api/HubContext";
import { usePolled } from "../api/usePolled";
import { toPlannedMeals, type PlannedMeal } from "./meals";

const REFRESH_MS = 5 * 60_000;

export interface MealsState {
  meals: PlannedMeal[];
  loading: boolean;
  error?: string;
  /** False until Mealie is connected in Settings. */
  configured: boolean;
}

/** Planned meals for `start`..`end` (inclusive days), kept fresh. */
export function useMeals(start: Date, end: Date): MealsState {
  const { hub } = useHub();
  const query = new URLSearchParams({ start: ymd(start), end: ymd(end) });
  const { data, loading, error } = usePolled<MealEntry[]>(hub.mealsConfigured ? `/meals?${query}` : null, REFRESH_MS);
  const meals = useMemo(() => toPlannedMeals(data, hub.mealTypes), [data, hub.mealTypes]);
  return { meals, loading, error, configured: hub.mealsConfigured };
}

/** Full recipe (ingredients and steps) for the recipe view. */
export function useRecipe(id: string) {
  const { data, loading, error } = usePolled<Recipe>(`/recipes/${encodeURIComponent(id)}`, 30 * 60_000);
  return { recipe: data, loading, error };
}
