import { useCallback, useEffect, useRef, useState } from "react";
import { useHass } from "../hass/HassContext";
import { errorMessage } from "../hass/serviceResponse";
import type { TodoItem } from "./todo";

export interface TodoState {
  items: TodoItem[];
  loading: boolean;
  error?: string;
  /** Mark an item done or not done. Updates the screen at once, then syncs with HA. */
  setDone(item: TodoItem, done: boolean): Promise<void>;
  add(summary: string): Promise<void>;
}

/** Live items of one to-do list via todo/item/subscribe. */
export function useTodoItems(entity: string | undefined): TodoState {
  const { hass } = useHass();
  const hassRef = useRef(hass);
  hassRef.current = hass;
  const hasHass = Boolean(hass);
  const [items, setItems] = useState<TodoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();

  useEffect(() => {
    const current = hassRef.current;
    if (!entity || !current) return;
    let unsubscribe: (() => Promise<void>) | undefined;
    let cancelled = false;
    setLoading(true);
    setError(undefined);
    setItems([]);
    current.connection
      .subscribeMessage<{ items: TodoItem[] }>(
        (event) => {
          if (cancelled) return;
          setItems(event.items ?? []);
          setLoading(false);
        },
        { type: "todo/item/subscribe", entity_id: entity },
      )
      .then((unsub) => {
        if (cancelled) void unsub();
        else unsubscribe = unsub;
      })
      .catch((err) => {
        if (cancelled) return;
        setError(errorMessage(err));
        setLoading(false);
      });
    return () => {
      cancelled = true;
      void unsubscribe?.().catch(() => {});
    };
  }, [entity, hasHass]);

  const setDone = useCallback(
    async (item: TodoItem, done: boolean) => {
      const current = hassRef.current;
      if (!current || !entity) return;
      const status = done ? "completed" : "needs_action";
      setItems((prev) => prev.map((i) => (i.uid === item.uid ? { ...i, status } : i)));
      try {
        await current.callService("todo", "update_item", { item: item.uid, status }, { entity_id: entity });
        setError(undefined);
      } catch (err) {
        setItems((prev) => prev.map((i) => (i.uid === item.uid ? { ...i, status: item.status } : i)));
        setError(errorMessage(err));
      }
    },
    [entity],
  );

  const add = useCallback(
    async (summary: string) => {
      const current = hassRef.current;
      const text = summary.trim();
      if (!current || !entity || !text) return;
      try {
        await current.callService("todo", "add_item", { item: text }, { entity_id: entity });
        setError(undefined);
      } catch (err) {
        setError(errorMessage(err));
        throw err;
      }
    },
    [entity],
  );

  return { items, loading, error, setDone, add };
}
