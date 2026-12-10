import { useMemo } from "react";
import { addDays, daysFrom, formatMonthDay, isSameDay, relativeDayLabel } from "../lib/dates";
import { mealsOn } from "../meals/mealie";
import { MealList } from "../meals/MealList";
import { useMeals } from "../meals/useMeals";

const WEEK = 7;

/** The next seven days of planned meals. */
export function MealsScreen({ today }: { today: Date }) {
  const todayKey = today.toDateString();
  const days = useMemo(() => daysFrom(today, WEEK), [todayKey]);
  const { meals, loading, error, configured } = useMeals(days[0], addDays(days[0], WEEK - 1));

  return (
    <section className="screen meals-week" aria-label="Meals">
      <h1>Meals this week</h1>
      {!configured && <div className="notice">Mealie isn't set up in Home Assistant yet. Add the Mealie integration to see meal plans.</div>}
      {error && (
        <div className="notice notice--error" role="alert">
          Couldn't load meals: {error}
        </div>
      )}
      <div className="meals-week__days" aria-busy={loading || undefined}>
        {days.map((day) => (
          <article key={day.toISOString()} className={`meals-week__day${isSameDay(day, today) ? " day--today" : ""}`}>
            <header>
              <span className="day__name">{relativeDayLabel(day, today)}</span> <span className="day__date">{formatMonthDay(day)}</span>
            </header>
            {configured && <MealList meals={mealsOn(meals, day)} />}
          </article>
        ))}
      </div>
    </section>
  );
}
