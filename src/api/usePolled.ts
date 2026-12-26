import { useCallback, useEffect, useRef, useState } from "react";
import { api, errorMessage } from "./client";

export interface Polled<T> {
  data?: T;
  loading: boolean;
  /** Set when the last load failed; `data` then still holds the previous result for this path. */
  error?: string;
  reload(): Promise<void>;
  /** Changes the data on screen ahead of the server, e.g. when an item is ticked off. */
  setData(update: (data: T | undefined) => T | undefined): void;
}

/**
 * Loads `path` and keeps it fresh: every `intervalMs`, and when the app comes
 * back into view. Pass null to load nothing.
 */
export function usePolled<T>(path: string | null, intervalMs: number): Polled<T> {
  const [state, setState] = useState<{ path: string | null; data?: T; loading: boolean; error?: string }>({ path, loading: path !== null });
  // Only the newest request may update the screen.
  const latest = useRef(0);

  const reload = useCallback(async () => {
    if (path === null) return;
    const id = ++latest.current;
    try {
      const data = await api.get<T>(path);
      if (id === latest.current) setState({ path, data, loading: false });
    } catch (err) {
      if (id === latest.current) {
        setState((s) => ({ path, data: s.path === path ? s.data : undefined, loading: false, error: errorMessage(err) }));
      }
    }
  }, [path]);

  useEffect(() => {
    setState((s) => ({ ...s, loading: path !== null, error: undefined }));
    void reload();
    const timer = setInterval(() => document.visibilityState === "visible" && void reload(), intervalMs);
    const onVisible = () => document.visibilityState === "visible" && void reload();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      latest.current++;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [reload, intervalMs, path]);

  const setData = useCallback(
    (update: (data: T | undefined) => T | undefined) => {
      latest.current++;
      setState((s) => (s.path === path ? { ...s, data: update(s.data), loading: false } : s));
    },
    [path],
  );

  const current = state.path === path;
  return {
    data: current ? state.data : undefined,
    loading: current ? state.loading : path !== null,
    error: current ? state.error : undefined,
    reload,
    setData,
  };
}
