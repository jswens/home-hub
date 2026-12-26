import { useState } from "react";
import type { Recipe, RecipeInput } from "../../shared/types";
import { api } from "../api/client";
import { Field } from "../settings/SettingsForm";
import { EditSheet } from "./EditSheet";
import { toLines } from "./meals";

interface Props {
  /** Leave out to write a new recipe. */
  recipe?: Recipe;
  onClose: () => void;
  onChanged: () => void;
  onRemoved: () => void;
}

export function EditRecipe({ recipe, onClose, onChanged, onRemoved }: Props) {
  const [form, setForm] = useState({
    name: recipe?.name ?? "",
    description: recipe?.description ?? "",
    prepTime: recipe?.prepTime ?? "",
    cookTime: recipe?.cookTime ?? "",
    servings: recipe?.servings ?? "",
    link: recipe?.link ?? "",
    ingredients: recipe?.ingredients.join("\n") ?? "",
    steps: recipe?.steps.join("\n") ?? "",
  });
  const input = (key: keyof typeof form) => ({
    className: "input",
    value: form[key],
    onChange: (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value }),
  });

  const save = async () => {
    const next: RecipeInput = { ...form, ingredients: toLines(form.ingredients), steps: toLines(form.steps) };
    if (recipe) await api.put(`/recipes/${encodeURIComponent(recipe.id)}`, next);
    else await api.post("/recipes", next);
    onChanged();
    onClose();
  };
  const remove = async () => {
    await api.delete(`/recipes/${encodeURIComponent(recipe!.id)}`);
    onChanged();
    onRemoved();
  };

  return (
    <EditSheet
      title={recipe ? "Edit recipe" : "New recipe"}
      onCancel={onClose}
      onSave={save}
      canSave={Boolean(form.name.trim())}
      remove={
        recipe && {
          label: "Delete recipe",
          confirm: `Delete ${recipe.name} for good? Days it's planned on keep its name, without the recipe.`,
          run: remove,
        }
      }
    >
      <Field label="Name">
        <input {...input("name")} maxLength={200} />
      </Field>
      <div className="sheet__thirds">
        <Field label="Prep time">
          <input {...input("prepTime")} maxLength={200} placeholder="10 minutes" />
        </Field>
        <Field label="Cook time">
          <input {...input("cookTime")} maxLength={200} placeholder="25 minutes" />
        </Field>
        <Field label="Makes">
          <input {...input("servings")} maxLength={200} placeholder="4 servings" />
        </Field>
      </div>
      <Field label="Ingredients" hint="One per line. End a line with a colon to make it a heading, like For the sauce:">
        <textarea {...input("ingredients")} rows={8} />
      </Field>
      <Field label="Steps" hint="One per line. They're numbered for you.">
        <textarea {...input("steps")} rows={8} />
      </Field>
      <Field label="Description (optional)">
        <textarea {...input("description")} rows={2} />
      </Field>
      <Field label="Web page it came from (optional)">
        <input {...input("link")} type="url" placeholder="https://" />
      </Field>
    </EditSheet>
  );
}
