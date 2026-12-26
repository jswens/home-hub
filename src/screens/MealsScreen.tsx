import { useMemo, useState } from "react";
import { addDays, daysFrom, formatLongDate, formatMonthDay, isSameDay, relativeDayLabel } from "../../shared/dates";
import { mealsOn } from "../meals/meals";
import { MealList } from "../meals/MealList";
import { useMealsContext } from "../meals/MealsContext";
import { RecipeList } from "../meals/RecipeList";
import { useMeals } from "../meals/useMeals";

const WEEK = 7;

/** The meal plan, a week at a time, and the recipes. */
export function MealsScreen({ today }: { today: Date }) {
  const [tab, setTab] = useState<"plan" | "recipes">("plan");
  return (
    <section className="screen meals-week" aria-label="Meals">
      <div className="lists__tabs" role="tablist" aria-label="Meals">
        <button type="button" role="tab" className="tab" aria-selected={tab === "plan"} onClick={() => setTab("plan")}>
          Plan
        </button>
        <button type="button" role="tab" className="tab" aria-selected={tab === "recipes"} onClick={() => setTab("recipes")}>
          Recipes
        </button>
      </div>
      {tab === "plan" ? <WeekPlan today={today} /> : <RecipeList />}
    </section>
  );
}

function WeekPlan({ today }: { today: Date }) {
  const { open } = useMealsContext();
  const [week, setWeek] = useState(0);
  const todayKey = today.toDateString();
  const days = useMemo(() => daysFrom(addDays(today, week * WEEK), WEEK), [todayKey, week]);
  const { meals, loading, error } = useMeals(days[0], days[WEEK - 1]);

  return (
    <>
      <div className="agenda__toolbar">
        <h1>
          {formatMonthDay(days[0])} – {formatMonthDay(days[WEEK - 1])}
        </h1>
        <div className="agenda__paging">
          <button type="button" className="btn" onClick={() => setWeek((w) => w - 1)} aria-label="Previous week">
            ‹
          </button>
          <button type="button" className="btn btn--text" onClick={() => setWeek(0)} disabled={week === 0}>
            This week
          </button>
          <button type="button" className="btn" onClick={() => setWeek((w) => w + 1)} aria-label="Next week">
            ›
          </button>
        </div>
      </div>
      {error && (
        <div className="notice notice--error" role="alert">
          Couldn't load meals: {error}
        </div>
      )}
      <div className="meals-week__days" aria-busy={loading || undefined}>
        {days.map((day) => (
          <article key={day.toISOString()} className={`meals-week__day${isSameDay(day, today) ? " day--today" : ""}`} aria-label={formatLongDate(day)}>
            <header>
              <span className="day__name">{relativeDayLabel(day, today)}</span> <span className="day__date">{formatMonthDay(day)}</span>
            </header>
            <MealList meals={mealsOn(meals, day)} editable />
            <button
              type="button"
              className="btn btn--text meals-week__add"
              aria-label={`Add a meal on ${formatLongDate(day)}`}
              onClick={() => open({ kind: "plan", draft: { date: day } })}
            >
              + Add
            </button>
          </article>
        ))}
      </div>
    </>
  );
}
