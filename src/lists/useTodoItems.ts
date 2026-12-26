import { useCallback, useState } from "react";
import type { TodoItem } from "../../shared/types";
import { api, errorMessage } from "../api/client";
import { usePolled } from "../api/usePolled";

const REFRESH_MS = 30_000;

export interface TodoState {
  items: TodoItem[];
  loading: boolean;
  error?: string;
  /** Marks an item done or not done. Updates the screen at once, then saves it. */
  setDone(item: TodoItem, done: boolean): Promise<void>;
  add(summary: string): Promise<void>;
}

/** Items of one to-do list, kept fresh. `onChange` runs after a change is saved. */
export function useTodoItems(listId: string | undefined, onChange: () => void): TodoState {
  const path = listId === undefined ? null : `/lists/${encodeURIComponent(listId)}/items`;
  const { data, loading, error, reload, setData } = usePolled<TodoItem[]>(path, REFRESH_MS);
  const [failure, setFailure] = useState<{ path: string; message: string }>();

  const setDone = useCallback(
    async (item: TodoItem, done: boolean) => {
      if (!path) return;
      const mark = (value: boolean) => setData((items) => items?.map((i) => (i.id === item.id ? { ...i, done: value } : i)));
      mark(done);
      try {
        await api.patch(`${path}/${encodeURIComponent(item.id)}`, { done });
        setFailure(undefined);
        onChange();
      } catch (err) {
        mark(item.done);
        setFailure({ path, message: errorMessage(err) });
      }
    },
    [path, setData, onChange],
  );

  const add = useCallback(
    async (summary: string) => {
      if (!path) return;
      try {
        await api.post(path, { summary });
        setFailure(undefined);
      } catch (err) {
        setFailure({ path, message: errorMessage(err) });
        throw err;
      }
      onChange();
      await reload();
    },
    [path, reload, onChange],
  );

  return { items: data ?? [], loading, error: failure && failure.path === path ? failure.message : error, setDone, add };
}
