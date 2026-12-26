import { useCallback, useMemo, useState } from "react";
import { addDays, daysFrom, formatMonthDay, isSameDay, relativeDayLabel } from "../../shared/dates";
import { useSwipe } from "../lib/hooks";
import type { CalendarInfo } from "../../shared/types";
import { useHub } from "../api/HubContext";
import { eventsForDay, timeLabel, type AgendaEvent } from "../calendar/events";
import { useCalendarEvents } from "../calendar/useCalendarEvents";
import { useHiddenCalendars } from "../calendar/useHiddenCalendars";
import { useMeals } from "../meals/useMeals";
import { mealsOn } from "../meals/meals";
import { MealList } from "../meals/MealList";

/** Day-by-day agenda of the configured calendars, with each day's planned meals underneath. */
export function AgendaScreen({ today, dayCount }: { today: Date; dayCount: number }) {
  const { calendars } = useHub().hub;
  const [offset, setOffset] = useState(0);
  const page = useCallback((dir: "left" | "right") => setOffset((o) => o + (dir === "left" ? 1 : -1)), []);
  const swipeRef = useSwipe<HTMLDivElement>(page);

  const { hidden, toggle } = useHiddenCalendars();
  const visibleIds = useMemo(() => calendars.map((c) => c.id).filter((id) => !hidden.includes(id)), [calendars, hidden]);
  const byId = useMemo(() => new Map(calendars.map((c) => [c.id, c])), [calendars]);

  const todayKey = today.toDateString();
  const days = useMemo(() => daysFrom(addDays(today, offset), dayCount), [todayKey, offset, dayCount]);
  const rangeStart = days[0];
  const rangeEnd = addDays(days[days.length - 1], 1);
  const { events, loading, error, calendarErrors } = useCalendarEvents(rangeStart, rangeEnd);
  const shown = useMemo(() => events.filter((e) => visibleIds.includes(e.calendar)), [events, visibleIds]);
  const mealsState = useMeals(rangeStart, days[days.length - 1]);

  return (
    <section className="agenda" aria-label="Calendar">
      <div className="agenda__toolbar">
        <div className="chips" role="group" aria-label="Calendars">
          {calendars.map((c) => (
            <CalendarChip key={c.id} calendar={c} on={!hidden.includes(c.id)} onToggle={() => toggle(c.id)} />
          ))}
        </div>
        <div className="agenda__paging">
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
      </div>
      {error && (
        <div className="notice notice--error" role="alert">
          Couldn't load calendar events: {error}
        </div>
      )}
      {calendars
        .filter((c) => calendarErrors[c.id] && !hidden.includes(c.id))
        .map((c) => (
          <div key={c.id} className="notice notice--error" role="alert">
            {c.name} may be out of date: {calendarErrors[c.id]}
          </div>
        ))}
      {mealsState.error && (
        <div className="notice notice--error" role="alert">
          Couldn't load meals: {mealsState.error}
        </div>
      )}
      {calendars.length === 0 && <div className="notice">No calendars yet. Add them in Settings.</div>}
      <div
        ref={swipeRef}
        className="agenda__days"
        aria-busy={loading || undefined}
        style={{ gridTemplateColumns: `repeat(${dayCount}, minmax(0, 1fr))` }}
      >
        {days.map((day) => {
          const { allDay, timed } = eventsForDay(shown, day, visibleIds);
          const isToday = isSameDay(day, today);
          return (
            <article key={day.toISOString()} className={`day${isToday ? " day--today" : ""}`} aria-label={formatMonthDay(day)}>
              <header className="day__header">
                <div className="day__name">{relativeDayLabel(day, today)}</div>
                <div className="day__date">{formatMonthDay(day)}</div>
              </header>
              <div className="day__events">
                {allDay.map((e) => (
                  <EventPill key={e.id} event={e} calendar={byId.get(e.calendar)} />
                ))}
                {timed.map((e) => (
                  <EventRow
                    key={e.id}
                    event={e}
                    day={day}
                    calendar={byId.get(e.calendar)}
                    past={isToday && e.end <= today}
                  />
                ))}
                {!loading && allDay.length === 0 && timed.length === 0 && <p className="placeholder">Nothing planned</p>}
              </div>
              {mealsState.configured && (
                <div className="day__meals" aria-label={`Meals ${formatMonthDay(day)}`}>
                  <MealList meals={mealsOn(mealsState.meals, day)} compact />
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

function CalendarChip({ calendar, on, onToggle }: { calendar: CalendarInfo; on: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      className="chip"
      aria-pressed={on}
      onClick={onToggle}
      style={{ ["--cal" as string]: calendar.color }}
    >
      <span className="chip__dot" aria-hidden="true" />
      {calendar.name}
    </button>
  );
}

function EventPill({ event, calendar }: { event: AgendaEvent; calendar?: CalendarInfo }) {
  return (
    <div className="event event--allday" style={{ ["--cal" as string]: calendar?.color }} title={calendar?.name}>
      <span className="event__title">{event.title}</span>
    </div>
  );
}

function EventRow({ event, day, calendar, past }: { event: AgendaEvent; day: Date; calendar?: CalendarInfo; past: boolean }) {
  return (
    <div className={`event event--timed${past ? " event--past" : ""}`} style={{ ["--cal" as string]: calendar?.color }} title={calendar?.name}>
      <div className="event__time">{timeLabel(event, day)}</div>
      <div className="event__title">{event.title}</div>
      {event.location && <div className="event__location">{event.location}</div>}
    </div>
  );
}
