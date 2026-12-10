import { useMemo, useState, type FormEvent } from "react";
import { useHass } from "../hass/HassContext";
import { useHubConfig } from "../hass/ConfigContext";
import { resolveLists } from "../config";
import { dueLabel, splitItems, supports, TodoFeature, type TodoItem } from "../lists/todo";
import { useTodoItems } from "../lists/useTodoItems";
import { useSelectedList } from "../lists/useSelectedList";

/** Todoist (or any HA to-do) lists: switch lists, check items off, add items. */
export function ListsScreen({ now }: { now: Date }) {
  const { hass } = useHass();
  const config = useHubConfig();
  const entityKey = hass ? Object.keys(hass.states).filter((id) => id.startsWith("todo.")).join(",") : "";
  const lists = useMemo(() => resolveLists(config, hass?.states ?? {}), [config, entityKey]);
  const available = useMemo(() => lists.filter((l) => l.available).map((l) => l.entity), [lists]);
  const [selected, select] = useSelectedList(available);
  const { items, loading, error, setDone, add } = useTodoItems(selected);
  const { open, done } = splitItems(items);
  const [showDone, setShowDone] = useState(false);
  const features = selected ? hass?.states[selected]?.attributes.supported_features : undefined;
  const canAdd = supports(features, TodoFeature.CREATE);
  const canUpdate = supports(features, TodoFeature.UPDATE);

  return (
    <section className="screen lists" aria-label="Lists">
      <div className="lists__tabs" role="tablist" aria-label="Lists">
        {lists.map((l) => (
          <button
            key={l.entity}
            type="button"
            role="tab"
            className="tab"
            aria-selected={l.entity === selected}
            disabled={!l.available}
            title={l.available ? undefined : `${l.entity} not found in Home Assistant`}
            onClick={() => select(l.entity)}
          >
            {l.name}
            {l.available && (
              <span className="tab__count">{Number(hass?.states[l.entity]?.state) || 0}</span>
            )}
          </button>
        ))}
      </div>

      {lists.length === 0 && (
        <div className="notice">No to-do lists found. Add the Todoist integration in Home Assistant to see your lists.</div>
      )}
      {error && (
        <div className="notice notice--error" role="alert">
          {error}
        </div>
      )}

      {selected && (
        <div className="lists__body" role="tabpanel" aria-busy={loading || undefined}>
          {canAdd && <AddItem onAdd={add} />}
          <ul className="todo">
            {open.map((item) => (
              <TodoRow key={item.uid} item={item} now={now} disabled={!canUpdate} onToggle={() => setDone(item, true)} />
            ))}
          </ul>
          {!loading && open.length === 0 && <p className="placeholder">All done 🎉</p>}
          {done.length > 0 && (
            <>
              <button type="button" className="btn btn--text lists__done-toggle" aria-expanded={showDone} onClick={() => setShowDone((v) => !v)}>
                {showDone ? "Hide" : "Show"} completed ({done.length})
              </button>
              {showDone && (
                <ul className="todo todo--done">
                  {done.map((item) => (
                    <TodoRow key={item.uid} item={item} now={now} disabled={!canUpdate} onToggle={() => setDone(item, false)} />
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

function TodoRow({ item, now, disabled, onToggle }: { item: TodoItem; now: Date; disabled: boolean; onToggle: () => void }) {
  const done = item.status === "completed";
  const due = done ? undefined : dueLabel(item.due, now);
  return (
    <li>
      <button type="button" className="todo__item" role="checkbox" aria-checked={done} disabled={disabled} onClick={onToggle}>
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
