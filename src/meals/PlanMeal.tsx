import { useState } from "react";
import { parseYmd, ymd } from "../../shared/dates";
import type { MealInput } from "../../shared/types";
import { api } from "../api/client";
import { useHub } from "../api/HubContext";
import { Field } from "../settings/SettingsForm";
import { EditSheet } from "./EditSheet";
import { matchesSearch, mealTypeLabel } from "./meals";
import type { MealDraft } from "./MealsContext";
import { useRecipes } from "./useMeals";

/** Puts a meal on the plan, or changes one: tap a recipe, or type anything else. */
export function PlanMeal({ draft, onClose, onChanged }: { draft: MealDraft; onClose: () => void; onChanged: () => void }) {
  const { mealTypes } = useHub().hub;
  const { recipes, loading, error } = useRecipes();
  const [date, setDate] = useState(ymd(draft.date));
  const [type, setType] = useState(draft.type ?? (mealTypes.includes("dinner") ? "dinner" : mealTypes[0]));
  const [name, setName] = useState(draft.name ?? "");
  const [recipeId, setRecipeId] = useState(draft.recipeId);
  const [note, setNote] = useState(draft.note ?? "");

  // With a recipe chosen, keep showing them all, so changing your mind takes one tap.
  const shown = recipeId ? recipes : recipes.filter((r) => matchesSearch(r.name, name.trim()));

  const save = async () => {
    const meal: MealInput = { date, type, note, ...(recipeId ? { recipeId } : { title: name }) };
    if (draft.id) await api.put(`/meals/${encodeURIComponent(draft.id)}`, meal);
    else await api.post("/meals", meal);
    onChanged();
    onClose();
  };
  const remove = async () => {
    await api.delete(`/meals/${encodeURIComponent(draft.id!)}`);
    onChanged();
    onClose();
  };

  return (
    <EditSheet
      title={draft.id ? "Change meal" : "Plan a meal"}
      onCancel={onClose}
      onSave={save}
      canSave={Boolean(date && name.trim())}
      remove={draft.id ? { label: "Remove from plan", confirm: `Take ${draft.name} off the plan?`, run: remove } : undefined}
    >
      <div className="sheet__row">
        <Field label={date ? `Day (${parseYmd(date).toLocaleDateString(undefined, { weekday: "long" })})` : "Day"}>
          <input className="input" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <div className="sheet__choices" role="group" aria-label="Meal">
          {mealTypes.map((t) => (
            <button key={t} type="button" className="tab" aria-pressed={t === type} onClick={() => setType(t)}>
              {mealTypeLabel(t)}
            </button>
          ))}
        </div>
      </div>
      <Field label="What are you having?" hint="Tap a recipe below, or type anything, like Leftovers.">
        <input
          className="input"
          value={name}
          maxLength={200}
          onChange={(e) => {
            setName(e.target.value);
            setRecipeId(undefined);
          }}
        />
      </Field>
      <div className="recipe-grid" role="group" aria-label="Recipes">
        {shown.map((r) => (
          <button
            key={r.id}
            type="button"
            className="recipe-card"
            aria-pressed={r.id === recipeId}
            onClick={() => {
              setName(r.name);
              setRecipeId(r.id);
            }}
          >
            {r.name}
          </button>
        ))}
      </div>
      {error && <div className="notice notice--error">Couldn't load recipes: {error}</div>}
      {!loading && !error && recipes.length === 0 && <p className="placeholder">No recipes yet. Add them under Meals, Recipes.</p>}
      <Field label="Note (optional)">
        <input className="input" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
      </Field>
    </EditSheet>
  );
}
