import { useCallback, useEffect, useRef, useState } from "react";
import { useHass } from "../hass/HassContext";
import { useHubConfig } from "../hass/ConfigContext";
import { callServiceWithResponse, errorMessage } from "../hass/serviceResponse";
import { DEFAULT_MEAL_TYPES, toPlannedMeals, ymd, type MealieMealplanEntry, type MealieRecipe, type PlannedMeal } from "./mealie";

const REFRESH_MS = 10 * 60_000;

/**
 * The Mealie integration's config entry id: from config, otherwise the first
 * loaded Mealie entry in Home Assistant. `null` means Mealie isn't set up.
 */
export function useMealieEntryId(): string | null | undefined {
  const { hass } = useHass();
  const configured = useHubConfig().mealie?.config_entry_id;
  const [found, setFound] = useState<string | null | undefined>(undefined);
  const hasHass = Boolean(hass);
  const hassRef = useRef(hass);
  hassRef.current = hass;

  useEffect(() => {
    if (configured || !hasHass) return;
    let cancelled = false;
    hassRef
      .current!.callWS<{ entry_id: string; state: string }[]>({ type: "config_entries/get", domain: "mealie" })
      .then((entries) => {
        if (cancelled) return;
        const entry = entries?.find((e) => e.state === "loaded") ?? entries?.[0];
        setFound(entry?.entry_id ?? null);
      })
      .catch(() => !cancelled && setFound(null));
    return () => {
      cancelled = true;
    };
  }, [configured, hasHass]);

  return configured ?? found;
}

export interface MealsState {
  meals: PlannedMeal[];
  loading: boolean;
  error?: string;
  /** False when no Mealie integration was found. */
  configured: boolean;
}

/** Planned meals from Mealie for `start`..`end` (inclusive days), refreshed every 10 minutes. */
export function useMeals(start: Date, end: Date): MealsState {
  const { hass } = useHass();
  const mealTypes = useHubConfig().mealie?.meal_types ?? DEFAULT_MEAL_TYPES;
  const entryId = useMealieEntryId();
  const [state, setState] = useState<MealsState>({ meals: [], loading: true, configured: true });
  const hassRef = useRef(hass);
  hassRef.current = hass;
  const startKey = ymd(start);
  const endKey = ymd(end);
  const typesKey = mealTypes.join(",");

  const load = useCallback(async () => {
    const current = hassRef.current;
    if (!current || entryId === undefined) return;
    if (entryId === null) {
      setState({ meals: [], loading: false, configured: false });
      return;
    }
    setState((s) => ({ ...s, loading: true }));
    try {
      const response = await callServiceWithResponse<{ mealplan: MealieMealplanEntry[] }>(current, "mealie", "get_mealplan", {
        config_entry_id: entryId,
        start_date: startKey,
        end_date: endKey,
      });
      setState({ meals: toPlannedMeals(response?.mealplan, typesKey.split(",")), loading: false, configured: true });
    } catch (err) {
      setState((s) => ({ ...s, loading: false, error: errorMessage(err) }));
    }
  }, [entryId, startKey, endKey, typesKey]);

  useEffect(() => {
    void load();
    const id = setInterval(load, REFRESH_MS);
    return () => clearInterval(id);
  }, [load]);

  return state;
}

export interface RecipeState {
  recipe?: MealieRecipe;
  loading: boolean;
  error?: string;
}

/** Full recipe (ingredients and steps) for the recipe view. */
export function useRecipe(recipeId: string | undefined): RecipeState {
  const { hass } = useHass();
  const entryId = useMealieEntryId();
  const [state, setState] = useState<RecipeState>({ loading: true });
  const hassRef = useRef(hass);
  hassRef.current = hass;

  useEffect(() => {
    const current = hassRef.current;
    if (!recipeId || !current || !entryId) return;
    let cancelled = false;
    setState({ loading: true });
    callServiceWithResponse<{ recipe: MealieRecipe }>(current, "mealie", "get_recipe", { config_entry_id: entryId, recipe_id: recipeId })
      .then((r) => !cancelled && setState({ recipe: r?.recipe, loading: false }))
      .catch((err) => !cancelled && setState({ loading: false, error: errorMessage(err) }));
    return () => {
      cancelled = true;
    };
  }, [recipeId, entryId]);

  return state;
}
