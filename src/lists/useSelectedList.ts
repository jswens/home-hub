import { useCallback, useState } from "react";

const STORAGE_KEY = "home-hub:selected-list";

/** The list last opened on this device, if it's still one of `available`. */
export function useSelectedList(available: string[]): [string | undefined, (entity: string) => void] {
  const [stored, setStored] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const select = useCallback((entity: string) => {
    setStored(entity);
    try {
      localStorage.setItem(STORAGE_KEY, entity);
    } catch {
      // Storage unavailable; keep the in-memory choice.
    }
  }, []);
  const selected = stored && available.includes(stored) ? stored : available[0];
  return [selected, select];
}
