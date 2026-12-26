import { useEffect, useMemo, useRef } from "react";
import { ymd } from "../../shared/dates";
import type { MealEntry, Recipe, RecipeSummary } from "../../shared/types";
import { useHub } from "../api/HubContext";
import { usePolled } from "../api/usePolled";
import { useMealsContext } from "./MealsContext";
import { toPlannedMeals, type PlannedMeal } from "./meals";

const REFRESH_MS = 60_000;

/** usePolled that also reloads as soon as a recipe or the plan is changed on this device. */
function useMealData<T>(path: string) {
  const { revision } = useMealsContext();
  const polled = usePolled<T>(path, REFRESH_MS);
  const { reload } = polled;
  const seen = useRef(revision);
  useEffect(() => {
    if (seen.current === revision) return;
    seen.current = revision;
    void reload();
  }, [revision, reload]);
  return polled;
}

export interface MealsState {
  meals: PlannedMeal[];
  loading: boolean;
  error?: string;
}

/** Planned meals for `start`..`end` (inclusive days), kept fresh. */
export function useMeals(start: Date, end: Date): MealsState {
  const { hub } = useHub();
  const query = new URLSearchParams({ start: ymd(start), end: ymd(end) });
  const { data, loading, error } = useMealData<MealEntry[]>(`/meals?${query}`);
  const meals = useMemo(() => toPlannedMeals(data, hub.mealTypes), [data, hub.mealTypes]);
  return { meals, loading, error };
}

/** Every recipe, by name. */
export function useRecipes() {
  const { data, loading, error } = useMealData<RecipeSummary[]>("/recipes");
  return { recipes: data ?? [], loading, error };
}

/** Full recipe (ingredients and steps) for the recipe view. */
export function useRecipe(id: string) {
  const { data, loading, error } = useMealData<Recipe>(`/recipes/${encodeURIComponent(id)}`);
  return { recipe: data, loading, error };
}
