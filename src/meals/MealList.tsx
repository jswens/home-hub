import { mealTypeLabel, type PlannedMeal } from "./mealie";
import { useOpenRecipe } from "./RecipeContext";

/** Meals for one day. Meals with a recipe open the recipe view when tapped. */
export function MealList({ meals, compact = false }: { meals: PlannedMeal[]; compact?: boolean }) {
  const openRecipe = useOpenRecipe();
  if (meals.length === 0) return <p className="placeholder">No meals planned</p>;
  return (
    <ul className={`meals${compact ? " meals--compact" : ""}`}>
      {meals.map((meal) => {
        const content = (
          <>
            <span className="meal__type">{mealTypeLabel(meal.type)}</span>
            <span className="meal__name">{meal.name}</span>
            {meal.note && !compact && <span className="meal__note">{meal.note}</span>}
          </>
        );
        return (
          <li key={meal.id}>
            {meal.recipe ? (
              <button type="button" className="meal meal--recipe" onClick={() => openRecipe(meal)}>
                {content}
                <span className="meal__chevron" aria-hidden="true">
                  ›
                </span>
              </button>
            ) : (
              <div className="meal">{content}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
