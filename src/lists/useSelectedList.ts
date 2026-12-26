import { useCallback, useState } from "react";

const STORAGE_KEY = "home-hub:selected-list";

/** The list last opened on this device, if it's still one of `available`. */
export function useSelectedList(available: string[]): [string | undefined, (id: string) => void] {
  const [stored, setStored] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const select = useCallback((id: string) => {
    setStored(id);
    try {
      localStorage.setItem(STORAGE_KEY, id);
    } catch {
      // Storage unavailable; keep the in-memory choice.
    }
  }, []);
  const selected = stored && available.includes(stored) ? stored : available[0];
  return [selected, select];
}
