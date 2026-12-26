import { useState, type FormEvent, type ReactNode } from "react";
import { errorMessage } from "../api/client";

/** One section of the Settings page, with its own Save button and result message. */
export function SettingsForm({ title, onSave, children }: { title: string; onSave: () => Promise<void>; children: ReactNode }) {
  const [state, setState] = useState<{ busy?: boolean; saved?: boolean; error?: string }>({});
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setState({ busy: true });
    try {
      await onSave();
      setState({ saved: true });
    } catch (err) {
      setState({ error: errorMessage(err) });
    }
  };
  return (
    <form className="card" aria-label={title} onSubmit={submit} onChange={() => state.saved && setState({})}>
      <h2>{title}</h2>
      {children}
      {state.error && (
        <div className="notice notice--error" role="alert">
          {state.error}
        </div>
      )}
      <div className="card__actions">
        <button type="submit" className="btn btn--text btn--primary" disabled={state.busy}>
          {state.busy ? "Checking…" : "Save"}
        </button>
        {state.saved && <span role="status">Saved</span>}
      </div>
    </form>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

/** `items` with the one at `index` moved one place up or down. */
export function moved<T>(items: T[], index: number, by: -1 | 1): T[] {
  const next = [...items];
  const [item] = next.splice(index, 1);
  next.splice(index + by, 0, item);
  return next;
}

export function MoveButtons({ name, index, count, onMove }: { name: string; index: number; count: number; onMove: (by: -1 | 1) => void }) {
  return (
    <>
      <button type="button" className="btn btn--text" aria-label={`Move ${name} up`} disabled={index === 0} onClick={() => onMove(-1)}>
        ↑
      </button>
      <button type="button" className="btn btn--text" aria-label={`Move ${name} down`} disabled={index === count - 1} onClick={() => onMove(1)}>
        ↓
      </button>
    </>
  );
}
