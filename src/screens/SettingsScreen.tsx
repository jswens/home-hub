import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { AdminStatus, SettingsView } from "../../shared/types";
import { api, ApiError, errorMessage } from "../api/client";
import { useHub } from "../api/HubContext";
import { CalendarSettings } from "../settings/CalendarSettings";
import { DisplaySettingsForm } from "../settings/DisplaySettingsForm";
import { ListSettings } from "../settings/ListSettings";
import { MealSettings } from "../settings/MealSettings";

/** Password-protected page for connecting services and choosing what the hub shows. */
export function SettingsScreen() {
  const { hub, reloadHub } = useHub();
  const [status, setStatus] = useState<AdminStatus>();
  const [view, setView] = useState<SettingsView>();
  const [error, setError] = useState<string>();

  const load = useCallback(async () => {
    try {
      const next = await api.get<AdminStatus>("/admin");
      setStatus(next);
      setView(next.signedIn ? await api.get<SettingsView>("/settings") : undefined);
      setError(undefined);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);
  useEffect(() => void load(), [load]);

  /** Saves one section. The form shows any error; an expired session goes back to the password. */
  const save = useCallback(
    async (section: string, value: unknown) => {
      try {
        setView(await api.put<SettingsView>(`/settings/${section}`, value));
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          setView(undefined);
          setStatus((s) => s && { ...s, signedIn: false });
        }
        throw err;
      }
      await reloadHub();
    },
    [reloadHub],
  );

  const signOut = async () => {
    try {
      setStatus(await api.post<AdminStatus>("/admin/sign-out"));
      setView(undefined);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <section className="screen settings" aria-label="Settings">
      <div className="settings__title">
        <h1>Settings</h1>
        {view && (
          <button type="button" className="btn btn--text" onClick={() => void signOut()}>
            Sign out
          </button>
        )}
      </div>
      {error && (
        <div className="notice notice--error" role="alert">
          {error}
        </div>
      )}
      {hub.demo && <div className="notice">This is demo data. Settings changed here aren't kept and don't affect the screens.</div>}
      {status && !status.signedIn && <PasswordForm isNew={!status.passwordSet} onDone={load} />}
      {view && (
        <>
          <p className="placeholder">Addresses and tokens are easiest to paste from a computer: open this same page there.</p>
          <CalendarSettings calendars={view.calendars} save={(v) => save("calendars", v)} />
          <MealSettings mealie={view.mealie} save={(v) => save("mealie", v)} />
          <ListSettings todoist={view.todoist} save={(v) => save("todoist", v)} />
          <DisplaySettingsForm display={view.display} save={(v) => save("display", v)} />
        </>
      )}
    </section>
  );
}

function PasswordForm({ isNew, onDone }: { isNew: boolean; onDone: () => Promise<void> }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post(isNew ? "/admin/setup" : "/admin/sign-in", { password });
      await onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="card" onSubmit={submit}>
      <h2>{isNew ? "Choose a settings password" : "Sign in"}</h2>
      {isNew && <p>It keeps guests and kids out of this page. The calendar, meals and lists stay open to anyone on your home network.</p>}
      <label className="field">
        <span>Password</span>
        <input
          className="input"
          type="password"
          autoComplete={isNew ? "new-password" : "current-password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      {error && (
        <div className="notice notice--error" role="alert">
          {error}
        </div>
      )}
      <button type="submit" className="btn btn--text btn--primary" disabled={busy || !password}>
        {isNew ? "Save password" : "Sign in"}
      </button>
    </form>
  );
}
