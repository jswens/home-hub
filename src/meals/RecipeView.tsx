import { useEffect, useState } from "react";
import { formatLongDate } from "../../shared/dates";
import { mealTypeLabel, type PlannedMeal } from "./meals";
import { useRecipe } from "./useMeals";

/** Full-screen recipe: ingredients and steps in large type. Tap items to cross them off. */
export function RecipeView({ meal, onClose }: { meal: PlannedMeal; onClose: () => void }) {
  const summary = meal.recipe!;
  const { recipe, loading, error } = useRecipe(summary.id);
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
  const facts = [
    data.totalTime && `Total ${data.totalTime}`,
    data.prepTime && `Prep ${data.prepTime}`,
    data.cookTime && `Cook ${data.cookTime}`,
    data.servings,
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
          {data.hasImage && <img className="recipe__image" src={`/api/recipes/${encodeURIComponent(data.id)}/image`} alt="" />}
          <div>
            <h1 className="recipe__title">{data.name}</h1>
            {facts.length > 0 && <p className="recipe__facts">{facts.join(" · ")}</p>}
            {data.description && <p className="recipe__description">{data.description}</p>}
            {data.link && (
              <a className="recipe__link" href={data.link} target="_blank" rel="noreferrer">
                Open in Mealie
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
                  if (!ing.text) return <li key={key} className="checklist__heading">{ing.heading}</li>;
                  return (
                    <li key={key}>
                      {ing.heading && <div className="checklist__heading">{ing.heading}</div>}
                      <button type="button" className="checklist__item" aria-pressed={done.has(key)} onClick={() => toggle(key)}>
                        {ing.text}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
            <section aria-label="Steps">
              <h2>Steps</h2>
              <ol className="checklist checklist--steps">
                {recipe.steps.map((step, i) => {
                  const key = `s${i}`;
                  return (
                    <li key={key}>
                      {step.heading && <div className="checklist__heading">{step.heading}</div>}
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
