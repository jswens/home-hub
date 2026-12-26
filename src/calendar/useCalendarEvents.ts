import { useMemo } from "react";
import type { EventsResponse } from "../../shared/types";
import { usePolled } from "../api/usePolled";
import { toAgendaEvents, type AgendaEvent } from "./events";

const REFRESH_MS = 2 * 60_000;

export interface CalendarEventsState {
  events: AgendaEvent[];
  loading: boolean;
  /** Set when the hub itself couldn't be reached. */
  error?: string;
  /** Problems with single calendars, by calendar id. Their last known events are still included. */
  calendarErrors: Record<string, string>;
}

/** Events of every calendar between `start` and `end`, kept fresh. */
export function useCalendarEvents(start: Date, end: Date): CalendarEventsState {
  const query = new URLSearchParams({ start: start.toISOString(), end: end.toISOString() });
  const { data, loading, error } = usePolled<EventsResponse>(`/events?${query}`, REFRESH_MS);
  return useMemo(() => {
    const calendarErrors = Object.fromEntries(
      Object.entries(data?.calendars ?? {}).flatMap(([id, c]) => (c.error ? [[id, c.error]] : [])),
    );
    return { events: toAgendaEvents(data), loading, error, calendarErrors };
  }, [data, loading, error]);
}
