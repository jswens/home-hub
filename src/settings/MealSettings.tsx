import { useEffect, useState } from "react";
import { MEAL_TYPES, type SettingsView } from "../../shared/types";
import { mealTypeLabel } from "../meals/meals";
import { SettingsForm } from "./SettingsForm";

export function MealSettings({ meals, save }: { meals: SettingsView["meals"]; save: (v: SettingsView["meals"]) => Promise<void> }) {
  const [types, setTypes] = useState(meals.types);
  useEffect(() => setTypes(meals.types), [meals]);

  return (
    <SettingsForm title="Meals" onSave={() => save({ types })}>
      <p>Which meals to plan and show. Meals you turn off stay saved. Recipes and the plan itself are on the Meals screen.</p>
      <div className="settings__checks" role="group" aria-label="Meals to show">
        {MEAL_TYPES.map((type) => (
          <label key={type} className="check">
            <input
              type="checkbox"
              checked={types.includes(type)}
              onChange={(e) => setTypes(MEAL_TYPES.filter((t) => (t === type ? e.target.checked : types.includes(t))))}
            />
            {mealTypeLabel(type)}
          </label>
        ))}
      </div>
    </SettingsForm>
  );
}
