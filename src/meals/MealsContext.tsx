import { createContext, useContext } from "react";
import type { Recipe } from "../../shared/types";

/** A planned meal being added, or changed when it has an `id`. */
export interface MealDraft {
  id?: string;
  date: Date;
  type?: string;
  name?: string;
  note?: string;
  recipeId?: string;
}

/** Full-screen views that open on top of a screen. */
export type MealView =
  | { kind: "recipe"; id: string; name: string; /** Shown at the top, e.g. "Dinner · Friday". */ context?: string }
  | { kind: "edit-recipe"; recipe?: Recipe }
  | { kind: "plan"; draft: MealDraft };

interface MealsContextValue {
  open(view: MealView): void;
  /** Goes up by one whenever recipes or the plan are changed here, so lists reload at once. */
  revision: number;
}

export const MealsContext = createContext<MealsContextValue>({ open: () => {}, revision: 0 });

export function useMealsContext() {
  return useContext(MealsContext);
}
