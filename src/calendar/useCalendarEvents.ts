import { useCallback, useEffect, useRef, useState } from "react";
import { useHass } from "../hass/HassContext";
import { toAgendaEvents, type AgendaEvent, type GetEventsResponse } from "./events";

const REFRESH_MS = 5 * 60_000;

export interface CalendarEventsState {
  events: AgendaEvent[];
  loading: boolean;
  error?: string;
}

/**
 * Loads events for the given calendars between `start` and `end` with the
 * calendar.get_events action, and refreshes every 5 minutes.
 */
export function useCalendarEvents(calendars: string[], start: Date, end: Date): CalendarEventsState {
  const { hass } = useHass();
  const [state, setState] = useState<CalendarEventsState>({ events: [], loading: true });
  // hass changes on every entity update; keep the latest without refetching.
  const hassRef = useRef(hass);
  hassRef.current = hass;
  const hasHass = Boolean(hass);

  const key = `${calendars.join(",")}|${start.getTime()}|${end.getTime()}`;

  const load = useCallback(async () => {
    const current = hassRef.current;
    if (!current || calendars.length === 0) {
      setState({ events: [], loading: false });
      return;
    }
    setState((s) => ({ ...s, loading: true }));
    try {
      const result = await current.callWS<{ response: GetEventsResponse }>({
        type: "call_service",
        domain: "calendar",
        service: "get_events",
        service_data: { start_date_time: start.toISOString(), end_date_time: end.toISOString() },
        target: { entity_id: calendars },
        return_response: true,
      });
      setState({ events: toAgendaEvents(result?.response), loading: false });
    } catch (err) {
      const message = err instanceof Error ? err.message : (err as { message?: string })?.message ?? String(err);
      setState((s) => ({ ...s, loading: false, error: message }));
    }
  }, [key]);

  useEffect(() => {
    if (!hasHass) return;
    void load();
    const id = setInterval(load, REFRESH_MS);
    return () => clearInterval(id);
  }, [load, hasHass]);

  return state;
}
