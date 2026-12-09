import { createContext, useContext } from "react";
import type { PlannedMeal } from "./mealie";

/** Opens the full-screen recipe view for a planned meal. */
export const RecipeContext = createContext<(meal: PlannedMeal) => void>(() => {});

export function useOpenRecipe() {
  return useContext(RecipeContext);
}
