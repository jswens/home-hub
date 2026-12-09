import { useCallback, useMemo, useState } from "react";
import { addDays, daysFrom, formatMonthDay, isSameDay, relativeDayLabel } from "../lib/dates";
import { useSwipe } from "../lib/hooks";

/**
 * Day-by-day agenda. Milestone 1 renders the day columns and paging; calendar
 * events (Milestone 2) and meals (Milestone 3) fill the placeholders.
 */
export function AgendaScreen({ today, dayCount }: { today: Date; dayCount: number }) {
  const [offset, setOffset] = useState(0);
  const days = useMemo(() => daysFrom(addDays(today, offset), dayCount), [today, offset, dayCount]);
  const page = useCallback((dir: "left" | "right") => setOffset((o) => o + (dir === "left" ? 1 : -1)), []);
  const swipeRef = useSwipe<HTMLDivElement>(page);

  return (
    <section className="agenda" aria-label="Calendar">
      <div className="agenda__toolbar">
        <button type="button" className="btn" onClick={() => page("right")} aria-label="Previous day">
          ‹
        </button>
        <button type="button" className="btn btn--text" onClick={() => setOffset(0)} disabled={offset === 0}>
          Today
        </button>
        <button type="button" className="btn" onClick={() => page("left")} aria-label="Next day">
          ›
        </button>
      </div>
      <div ref={swipeRef} className="agenda__days" style={{ gridTemplateColumns: `repeat(${dayCount}, minmax(0, 1fr))` }}>
        {days.map((day) => (
          <article key={day.toISOString()} className={`day${isSameDay(day, today) ? " day--today" : ""}`}>
            <header className="day__header">
              <div className="day__name">{relativeDayLabel(day, today)}</div>
              <div className="day__date">{formatMonthDay(day)}</div>
            </header>
            <div className="day__events">
              <p className="placeholder">Events will appear here</p>
            </div>
            <div className="day__meals">
              <p className="placeholder">Meals</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
