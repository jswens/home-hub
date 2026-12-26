import { useEffect, useState } from "react";
import { isHeading } from "./meals";
import { useMealsContext } from "./MealsContext";
import { useRecipe } from "./useMeals";

interface Props {
  id: string;
  /** Shown until the recipe has loaded. */
  name: string;
  context?: string;
  onClose: () => void;
}

/** Full-screen recipe: ingredients and steps in large type. Tap items to cross them off. */
export function RecipeView({ id, name, context, onClose }: Props) {
  const { open } = useMealsContext();
  const { recipe, loading, error } = useRecipe(id);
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

  const title = recipe?.name ?? name;
  const facts = [recipe?.prepTime && `Prep ${recipe.prepTime}`, recipe?.cookTime && `Cook ${recipe.cookTime}`, recipe?.servings].filter(Boolean);
  let stepNumber = 0;

  return (
    <div className="recipe" role="dialog" aria-modal="true" aria-label={title}>
      <header className="recipe__bar">
        <button type="button" className="btn" onClick={onClose} aria-label="Close recipe">
          ‹ Back
        </button>
        <div className="recipe__context">{context}</div>
        {recipe && (
          <>
            <button type="button" className="btn btn--text" onClick={() => open({ kind: "plan", draft: { date: new Date(), name: recipe.name, recipeId: id } })}>
              Plan it
            </button>
            <button type="button" className="btn btn--text" onClick={() => open({ kind: "edit-recipe", recipe })}>
              Edit
            </button>
          </>
        )}
      </header>
      <div className="recipe__body">
        <div className="recipe__intro">
          <h1 className="recipe__title">{title}</h1>
          {facts.length > 0 && <p className="recipe__facts">{facts.join(" · ")}</p>}
          {recipe?.description && <p className="recipe__description">{recipe.description}</p>}
          {recipe?.link && (
            <a className="recipe__link" href={recipe.link} target="_blank" rel="noreferrer">
              Open the original page
            </a>
          )}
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
                {recipe.ingredients.map((line, i) => {
                  const key = `i${i}`;
                  if (isHeading(line)) return <li key={key} className="checklist__heading">{line}</li>;
                  return (
                    <li key={key}>
                      <button type="button" className="checklist__item" aria-pressed={done.has(key)} onClick={() => toggle(key)}>
                        {line}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
            <section aria-label="Steps">
              <h2>Steps</h2>
              <ol className="checklist checklist--steps">
                {recipe.steps.map((line, i) => {
                  const key = `s${i}`;
                  if (isHeading(line)) return <li key={key} className="checklist__heading">{line}</li>;
                  return (
                    <li key={key}>
                      <button type="button" className="checklist__item" aria-pressed={done.has(key)} onClick={() => toggle(key)}>
                        <span className="checklist__number">{++stepNumber}</span>
                        <span>{line}</span>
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
