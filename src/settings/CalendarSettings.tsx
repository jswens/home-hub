import { useEffect, useRef, useState } from "react";
import { CALENDAR_PALETTE, type CalendarInput, type SettingsView } from "../../shared/types";
import { Field, moved, MoveButtons, SettingsForm } from "./SettingsForm";

type Row = CalendarInput & { key: string; url: string; source?: string };

const toRows = (calendars: SettingsView["calendars"]): Row[] => calendars.map((c) => ({ ...c, key: c.id, url: "" }));

export function CalendarSettings({ calendars, save }: { calendars: SettingsView["calendars"]; save: (v: CalendarInput[]) => Promise<void> }) {
  const [rows, setRows] = useState(() => toRows(calendars));
  const nextKey = useRef(0);
  useEffect(() => setRows(toRows(calendars)), [calendars]);

  const change = (key: string, patch: Partial<Row>) => setRows((all) => all.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const add = () =>
    setRows((all) => [
      ...all,
      { key: `new${nextKey.current++}`, name: "", url: "", color: CALENDAR_PALETTE.find((c) => !all.some((r) => r.color === c)) ?? CALENDAR_PALETTE[0] },
    ]);

  return (
    <SettingsForm title="Calendars" onSave={() => save(rows.map(({ id, name, color, url }) => ({ id, name, color, ...(url ? { url } : {}) })))}>
      <p>
        In Google Calendar on a computer, open Settings, pick the calendar, and copy <b>Secret address in iCal format</b>. Links from Outlook,
        iCloud and other calendars work too.
      </p>
      {rows.map((row, i) => (
        <fieldset key={row.key} className="settings__row">
          <legend>{row.name || "New calendar"}</legend>
          <Field label="Name">
            <input className="input" required value={row.name} onChange={(e) => change(row.key, { name: e.target.value })} />
          </Field>
          <Field label="Color">
            <input className="input input--color" type="color" value={row.color} onChange={(e) => change(row.key, { color: e.target.value })} />
          </Field>
          <Field label="iCal address">
            <input
              className="input"
              type="password"
              autoComplete="off"
              required={!row.id}
              placeholder={row.source ? `Saved (${row.source}). Paste to replace.` : "https://calendar.google.com/calendar/ical/…"}
              value={row.url}
              onChange={(e) => change(row.key, { url: e.target.value })}
            />
          </Field>
          <div className="settings__buttons">
            <MoveButtons name={row.name || "calendar"} index={i} count={rows.length} onMove={(by) => setRows((all) => moved(all, i, by))} />
            <button type="button" className="btn btn--text" aria-label={`Remove ${row.name || "calendar"}`} onClick={() => setRows((all) => all.filter((r) => r.key !== row.key))}>
              Remove
            </button>
          </div>
        </fieldset>
      ))}
      <button type="button" className="btn btn--text" onClick={add}>
        Add calendar
      </button>
    </SettingsForm>
  );
}
