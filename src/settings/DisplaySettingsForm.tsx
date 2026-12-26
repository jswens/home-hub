import { useEffect, useState } from "react";
import type { DisplaySettings } from "../../shared/types";
import { Field, SettingsForm } from "./SettingsForm";

export function DisplaySettingsForm({ display, save }: { display: DisplaySettings; save: (v: DisplaySettings) => Promise<void> }) {
  const [form, setForm] = useState(display);
  useEffect(() => setForm(display), [display]);
  return (
    <SettingsForm title="Kitchen screen" onSave={() => save(form)}>
      <Field label="Days shown side by side">
        <input className="input" type="number" min={3} max={7} value={form.kioskDays} onChange={(e) => setForm({ ...form, kioskDays: e.target.valueAsNumber || 0 })} />
      </Field>
      <Field label="Minutes without a touch before going back to today">
        <input className="input" type="number" min={1} max={120} value={form.idleMinutes} onChange={(e) => setForm({ ...form, idleMinutes: e.target.valueAsNumber || 0 })} />
      </Field>
    </SettingsForm>
  );
}
