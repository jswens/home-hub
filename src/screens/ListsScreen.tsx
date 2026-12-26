import { useMemo, useState, type FormEvent } from "react";
import type { ListSummary, TodoItem } from "../../shared/types";
import { useHub } from "../api/HubContext";
import { usePolled } from "../api/usePolled";
import { dueLabel, splitItems } from "../lists/todo";
import { useTodoItems } from "../lists/useTodoItems";
import { useSelectedList } from "../lists/useSelectedList";

/** To-do lists: switch lists, check items off, add items. */
export function ListsScreen({ now }: { now: Date }) {
  const { hub } = useHub();
  const { lists } = hub;
  const { data: summaries, reload: reloadCounts } = usePolled<ListSummary[]>(lists.length ? "/lists" : null, 30_000);
  const counts = useMemo(() => new Map(summaries?.map((l) => [l.id, l.openCount])), [summaries]);
  const [selected, select] = useSelectedList(lists.map((l) => l.id));
  const { items, loading, error, setDone, add } = useTodoItems(selected, reloadCounts);
  const { open, done } = splitItems(items);
  const [showDone, setShowDone] = useState(false);

  return (
    <section className="screen lists" aria-label="Lists">
      <div className="lists__tabs" role="tablist" aria-label="Lists">
        {lists.map((l) => (
          <button key={l.id} type="button" role="tab" className="tab" aria-selected={l.id === selected} onClick={() => select(l.id)}>
            {l.name}
            {counts.has(l.id) && <span className="tab__count">{counts.get(l.id)}</span>}
          </button>
        ))}
      </div>

      {lists.length === 0 && (
        <div className="notice">
          {hub.listsConfigured ? "No lists chosen yet. Pick your Todoist lists in Settings." : "Todoist isn't connected yet. Add it in Settings to see your lists."}
        </div>
      )}
      {error && (
        <div className="notice notice--error" role="alert">
          {error}
        </div>
      )}

      {selected && (
        <div className="lists__body" role="tabpanel" aria-busy={loading || undefined}>
          <AddItem onAdd={add} />
          <ul className="todo">
            {open.map((item) => (
              <TodoRow key={item.id} item={item} now={now} onToggle={() => setDone(item, true)} />
            ))}
          </ul>
          {!loading && !error && open.length === 0 && <p className="placeholder">All done 🎉</p>}
          {done.length > 0 && (
            <>
              <button type="button" className="btn btn--text lists__done-toggle" aria-expanded={showDone} onClick={() => setShowDone((v) => !v)}>
                {showDone ? "Hide" : "Show"} completed ({done.length})
              </button>
              {showDone && (
                <ul className="todo todo--done">
                  {done.map((item) => (
                    <TodoRow key={item.id} item={item} now={now} onToggle={() => setDone(item, false)} />
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}

function TodoRow({ item, now, onToggle }: { item: TodoItem; now: Date; onToggle: () => void }) {
  const { done } = item;
  const due = done ? undefined : dueLabel(item.due, now);
  return (
    <li>
      <button type="button" className="todo__item" role="checkbox" aria-checked={done} onClick={onToggle}>
        <span className="todo__box" aria-hidden="true">
          {done ? "✓" : ""}
        </span>
        <span className="todo__text">
          <span className="todo__summary">{item.summary}</span>
          {item.description && <span className="todo__description">{item.description}</span>}
        </span>
        {due && <span className={`todo__due${due.overdue ? " todo__due--overdue" : ""}`}>{due.text}</span>}
      </button>
    </li>
  );
}

function AddItem({ onAdd }: { onAdd: (summary: string) => Promise<void> }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    try {
      await onAdd(text);
      setText("");
    } catch {
      // Error is shown by the list.
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="todo-add" onSubmit={submit}>
      <input
        className="todo-add__input"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Add an item"
        aria-label="New item"
        enterKeyHint="done"
      />
      <button type="submit" className="btn btn--text" disabled={busy || !text.trim()}>
        Add
      </button>
    </form>
  );
}
