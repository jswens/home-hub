import { useEffect, useState } from "react";
import { DEFAULT_MEAL_TYPES, type MealieInput, type SettingsView } from "../../shared/types";
import { mealTypeLabel } from "../meals/meals";
import { Field, SettingsForm } from "./SettingsForm";

export function MealSettings({ mealie, save }: { mealie: SettingsView["mealie"]; save: (v: MealieInput) => Promise<void> }) {
  const [form, setForm] = useState({ ...mealie, token: "" });
  useEffect(() => setForm({ ...mealie, token: "" }), [mealie]);
  const { url, linkUrl, token, mealTypes } = form;

  return (
    <SettingsForm title="Meals (Mealie)" onSave={() => save({ url, linkUrl, mealTypes, ...(token ? { token } : {}) })}>
      <Field label="Mealie address" hint="As the Home Hub computer reaches it. Leave empty to turn meals off.">
        <input className="input" type="url" placeholder="http://192.168.1.20:9925" value={url} onChange={(e) => setForm({ ...form, url: e.target.value })} />
      </Field>
      <Field label="API token" hint="In Mealie, open your profile and choose API Tokens.">
        <input
          className="input"
          type="password"
          autoComplete="off"
          placeholder={mealie.hasToken ? "Saved. Paste to replace." : ""}
          value={token}
          onChange={(e) => setForm({ ...form, token: e.target.value })}
        />
      </Field>
      <Field label="Address for links (optional)" hint="Only if your phones and computers open Mealie at a different address.">
        <input className="input" type="url" value={linkUrl} onChange={(e) => setForm({ ...form, linkUrl: e.target.value })} />
      </Field>
      <div className="settings__checks" role="group" aria-label="Meals to show">
        {DEFAULT_MEAL_TYPES.map((type) => (
          <label key={type} className="check">
            <input
              type="checkbox"
              checked={mealTypes.includes(type)}
              onChange={(e) =>
                setForm({ ...form, mealTypes: DEFAULT_MEAL_TYPES.filter((t) => (t === type ? e.target.checked : mealTypes.includes(t))) })
              }
            />
            {mealTypeLabel(type)}
          </label>
        ))}
      </div>
    </SettingsForm>
  );
}
