import { formatLongDate } from "../../shared/dates";
import { mealTypeLabel, type PlannedMeal } from "./meals";
import { useMealsContext } from "./MealsContext";

/** Meals for one day. Meals with a recipe open it when tapped. With `editable`, each has a button to change it. */
export function MealList({ meals, compact = false, editable = false }: { meals: PlannedMeal[]; compact?: boolean; editable?: boolean }) {
  const { open } = useMealsContext();
  if (meals.length === 0) return <p className="placeholder">No meals planned</p>;
  return (
    <ul className={`meals${compact ? " meals--compact" : ""}`}>
      {meals.map((meal) => {
        const { id, date, type, name, note, recipe } = meal;
        const content = (
          <>
            <span className="meal__type">{mealTypeLabel(type)}</span>
            <span className="meal__name">{name}</span>
            {note && !compact && <span className="meal__note">{note}</span>}
          </>
        );
        return (
          <li key={id} className="meals__row">
            {recipe ? (
              <button
                type="button"
                className="meal meal--recipe"
                onClick={() => open({ kind: "recipe", ...recipe, context: `${mealTypeLabel(type)} · ${formatLongDate(date)}` })}
              >
                {content}
                <span className="meal__chevron" aria-hidden="true">
                  ›
                </span>
              </button>
            ) : (
              <div className="meal">{content}</div>
            )}
            {editable && (
              <button
                type="button"
                className="btn btn--text"
                aria-label={`Change ${name}`}
                onClick={() => open({ kind: "plan", draft: { id, date, type, name, note, recipeId: recipe?.id } })}
              >
                ✎
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
