import { useState, type FormEvent, type ReactNode } from "react";
import { errorMessage } from "../api/client";

interface Props {
  title: string;
  onCancel: () => void;
  onSave: () => Promise<void>;
  canSave: boolean;
  /** Offers a remove button, which asks for a second tap. */
  remove?: { label: string; confirm: string; run: () => Promise<void> };
  children: ReactNode;
}

/** Full-screen form. It covers the navigation too, so a stray tap there can't lose what was typed. */
export function EditSheet({ title, onCancel, onSave, canSave, remove, children }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [confirming, setConfirming] = useState(false);
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(undefined);
    try {
      await action();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void run(onSave);
  };
  return (
    <div className="recipe recipe--edit" role="dialog" aria-modal="true" aria-label={title}>
      <form className="sheet" onSubmit={submit}>
        <header className="recipe__bar">
          <button type="button" className="btn btn--text" onClick={onCancel}>
            Cancel
          </button>
          <h1 className="sheet__title">{title}</h1>
          <button type="submit" className="btn btn--text btn--primary" disabled={busy || !canSave}>
            Save
          </button>
        </header>
        {error && (
          <div className="notice notice--error sheet__error" role="alert">
            {error}
          </div>
        )}
        <div className="recipe__body sheet__body">
          {children}
          {remove &&
            (confirming ? (
              <div className="card">
                <p>{remove.confirm}</p>
                <div className="card__actions">
                  <button type="button" className="btn btn--text btn--danger" disabled={busy} onClick={() => void run(remove.run)}>
                    {remove.label}
                  </button>
                  <button type="button" className="btn btn--text" onClick={() => setConfirming(false)}>
                    Keep it
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" className="btn btn--text sheet__remove" onClick={() => setConfirming(true)}>
                {remove.label}…
              </button>
            ))}
        </div>
      </form>
    </div>
  );
}
