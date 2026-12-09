import { useCallback, useState } from "react";

const STORAGE_KEY = "home-hub:hidden-calendars";

function read(): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(value) ? value.filter((v) => typeof v === "string") : [];
  } catch {
    return [];
  }
}

/** Calendars hidden on this device (kept in localStorage, so each screen can differ). */
export function useHiddenCalendars() {
  const [hidden, setHidden] = useState<string[]>(read);
  const toggle = useCallback((entity: string) => {
    setHidden((prev) => {
      const next = prev.includes(entity) ? prev.filter((e) => e !== entity) : [...prev, entity];
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Storage unavailable (private mode); keep the in-memory value.
      }
      return next;
    });
  }, []);
  return { hidden, toggle };
}
