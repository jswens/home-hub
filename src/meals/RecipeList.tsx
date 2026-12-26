import { useState } from "react";
import { matchesSearch } from "./meals";
import { useMealsContext } from "./MealsContext";
import { useRecipes } from "./useMeals";

/** Every recipe, with search and a button to write a new one. */
export function RecipeList() {
  const { open } = useMealsContext();
  const { recipes, loading, error } = useRecipes();
  const [search, setSearch] = useState("");
  const shown = recipes.filter((r) => matchesSearch(r.name, search.trim()));
  return (
    <>
      <div className="recipes__bar">
        <input className="input" type="search" placeholder="Search recipes" aria-label="Search recipes" value={search} onChange={(e) => setSearch(e.target.value)} />
        <button type="button" className="btn btn--text btn--primary" onClick={() => open({ kind: "edit-recipe" })}>
          New recipe
        </button>
      </div>
      {error && (
        <div className="notice notice--error" role="alert">
          Couldn't load recipes: {error}
        </div>
      )}
      {!loading && !error && shown.length === 0 && (
        <p className="placeholder">{recipes.length ? "No recipe with that name" : "No recipes yet. Tap New recipe to write your first one."}</p>
      )}
      <div className="recipe-grid" aria-busy={loading || undefined}>
        {shown.map((r) => (
          <button key={r.id} type="button" className="recipe-card" onClick={() => open({ kind: "recipe", id: r.id, name: r.name })}>
            <span className="meal__name">{r.name}</span>
            <span className="meal__note">{[r.prepTime && `Prep ${r.prepTime}`, r.cookTime && `Cook ${r.cookTime}`].filter(Boolean).join(" · ")}</span>
          </button>
        ))}
      </div>
    </>
  );
}
