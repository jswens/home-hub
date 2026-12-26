import { useEffect, useState } from "react";
import type { ListInfo, SettingsView, TodoistInput } from "../../shared/types";
import { api, errorMessage } from "../api/client";
import { Field, moved, MoveButtons, SettingsForm } from "./SettingsForm";

export function ListSettings({ todoist, save }: { todoist: SettingsView["todoist"]; save: (v: TodoistInput) => Promise<void> }) {
  const [token, setToken] = useState("");
  const [lists, setLists] = useState(todoist.lists);
  const [projects, setProjects] = useState<ListInfo[]>([]);
  const [error, setError] = useState<string>();
  useEffect(() => {
    setToken("");
    setLists(todoist.lists);
    if (!todoist.hasToken) return setProjects([]);
    let cancelled = false;
    api
      .get<ListInfo[]>("/settings/todoist/projects")
      .then((p) => !cancelled && (setProjects(p), setError(undefined)))
      .catch((err) => !cancelled && setError(errorMessage(err)));
    return () => {
      cancelled = true;
    };
  }, [todoist]);

  const unused = projects.filter((p) => !lists.some((l) => l.id === p.id));

  return (
    <SettingsForm title="Lists (Todoist)" onSave={() => save({ lists, ...(token ? { token } : {}) })}>
      <Field label="API token" hint="In Todoist, open Settings, Integrations, Developer.">
        <input
          className="input"
          type="password"
          autoComplete="off"
          placeholder={todoist.hasToken ? "Saved. Paste to replace." : ""}
          value={token}
          onChange={(e) => setToken(e.target.value)}
        />
      </Field>
      {error && <div className="notice notice--error">{error}</div>}
      {!todoist.hasToken && <p>Save the token, then pick which lists to show.</p>}
      {lists.map((l, i) => (
        <div key={l.id} className="settings__item">
          <span>{l.name}</span>
          <MoveButtons name={l.name} index={i} count={lists.length} onMove={(by) => setLists((all) => moved(all, i, by))} />
          <button type="button" className="btn btn--text" aria-label={`Remove ${l.name}`} onClick={() => setLists((all) => all.filter((x) => x.id !== l.id))}>
            Remove
          </button>
        </div>
      ))}
      {unused.length > 0 && (
        <div className="settings__checks" role="group" aria-label="Lists to add">
          {unused.map((p) => (
            <button key={p.id} type="button" className="btn btn--text" onClick={() => setLists((all) => [...all, p])}>
              + {p.name}
            </button>
          ))}
        </div>
      )}
      {todoist.hasToken && (
        <button type="button" className="btn btn--text" onClick={() => void save({ token: "", lists: [] }).catch((err) => setError(errorMessage(err)))}>
          Disconnect Todoist
        </button>
      )}
    </SettingsForm>
  );
}
