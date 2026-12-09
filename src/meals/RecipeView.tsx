import { useEffect, useState } from "react";
import { useHubConfig } from "../hass/ConfigContext";
import { formatLongDate } from "../lib/dates";
import { ingredientText, mealTypeLabel, recipeImageUrl, recipePageUrl, type PlannedMeal } from "./mealie";
import { useRecipe } from "./useMeals";

/** Full-screen recipe: ingredients and steps in large type. Tap items to cross them off. */
export function RecipeView({ meal, onClose }: { meal: PlannedMeal; onClose: () => void }) {
  const summary = meal.recipe!;
  const { recipe, loading, error } = useRecipe(summary.recipe_id);
  const mealieUrl = useHubConfig().mealie?.url;
  const [done, setDone] = useState<Set<string>>(new Set());
  const toggle = (key: string) =>
    setDone((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  useKeepAwake();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const data = recipe ?? summary;
  const image = recipeImageUrl(mealieUrl, data);
  const link = recipePageUrl(mealieUrl, data);
  const facts = [
    data.total_time && `Total ${data.total_time}`,
    data.prep_time && `Prep ${data.prep_time}`,
    data.perform_time && `Cook ${data.perform_time}`,
    data.recipe_yield || (data.recipe_servings ? `${data.recipe_servings} servings` : ""),
  ].filter(Boolean) as string[];

  return (
    <div className="recipe" role="dialog" aria-modal="true" aria-label={data.name}>
      <header className="recipe__bar">
        <button type="button" className="btn" onClick={onClose} aria-label="Close recipe">
          ‹ Back
        </button>
        <div className="recipe__context">
          {mealTypeLabel(meal.type)} · {formatLongDate(meal.date)}
        </div>
      </header>
      <div className="recipe__body">
        <div className="recipe__intro">
          {image && <img className="recipe__image" src={image} alt="" />}
          <div>
            <h1 className="recipe__title">{data.name}</h1>
            {facts.length > 0 && <p className="recipe__facts">{facts.join(" · ")}</p>}
            {data.description && <p className="recipe__description">{data.description}</p>}
            {link && (
              <a className="recipe__link" href={link} target="_blank" rel="noreferrer">
                Open in {mealieUrl ? "Mealie" : "original site"}
              </a>
            )}
          </div>
        </div>
        {loading && <p className="placeholder">Loading recipe…</p>}
        {error && (
          <div className="notice notice--error" role="alert">
            Couldn't load the recipe: {error}
          </div>
        )}
        {recipe && (
          <div className="recipe__columns">
            <section aria-label="Ingredients">
              <h2>Ingredients</h2>
              <ul className="checklist">
                {recipe.ingredients.map((ing, i) => {
                  const key = `i${i}`;
                  if (ing.title && !ingredientText(ing)) return <li key={key} className="checklist__heading">{ing.title}</li>;
                  return (
                    <li key={key}>
                      {ing.title && <div className="checklist__heading">{ing.title}</div>}
                      <button type="button" className="checklist__item" aria-pressed={done.has(key)} onClick={() => toggle(key)}>
                        {ingredientText(ing)}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
            <section aria-label="Steps">
              <h2>Steps</h2>
              <ol className="checklist checklist--steps">
                {recipe.instructions.map((step, i) => {
                  const key = `s${i}`;
                  return (
                    <li key={key}>
                      {step.title && <div className="checklist__heading">{step.title}</div>}
                      <button type="button" className="checklist__item" aria-pressed={done.has(key)} onClick={() => toggle(key)}>
                        <span className="checklist__number">{i + 1}</span>
                        <span>{step.text}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}

/** Keeps the screen on while a recipe is open, where the browser supports it. */
function useKeepAwake() {
  useEffect(() => {
    const nav = navigator as Navigator & { wakeLock?: { request(type: "screen"): Promise<{ release(): Promise<void> }> } };
    if (!nav.wakeLock) return;
    let lock: { release(): Promise<void> } | undefined;
    let released = false;
    nav.wakeLock
      .request("screen")
      .then((l) => {
        if (released) void l.release();
        else lock = l;
      })
      .catch(() => {});
    return () => {
      released = true;
      void lock?.release();
    };
  }, []);
}
