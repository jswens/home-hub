import { randomUUID } from "node:crypto";
import { parseYmd, ymd } from "../shared/dates.ts";
import { MEAL_TYPES, type MealEntry, type MealInput, type Recipe, type RecipeInput, type RecipeSummary } from "../shared/types.ts";
import { HubError } from "./errors.ts";
import { JsonFile } from "./files.ts";

/** A planned meal as saved: either a recipe or, without one, a title. */
interface SavedMeal {
  id: string;
  date: string;
  type: string;
  recipeId?: string;
  title?: string;
  note?: string;
}

export interface MealData {
  recipes: Recipe[];
  plan: SavedMeal[];
}

const MAX_LINES = 200;

function text(value: unknown, field: string, max = 200): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string") throw new HubError(`${field} isn't valid`, 400);
  const trimmed = value.trim();
  if (trimmed.length > max) throw new HubError(`${field} is too long`, 400);
  return trimmed || undefined;
}

function lines(value: unknown, field: string): string[] {
  if (!Array.isArray(value)) throw new HubError(`${field} aren't valid`, 400);
  if (value.length > MAX_LINES) throw new HubError(`${field}: at most ${MAX_LINES} lines`, 400);
  return value.map((line) => text(line, field, 2000)).filter((line) => line !== undefined);
}

function link(value: unknown): string | undefined {
  const raw = text(value, "The link", 2000);
  if (!raw) return undefined;
  // It's shown as a link, so anything but a web address (javascript:, say) is turned away.
  if (!URL.canParse(raw) || !/^https?:$/.test(new URL(raw).protocol)) throw new HubError("The link must start with http:// or https://", 400);
  return raw;
}

function checkRecipe(input: RecipeInput): RecipeInput {
  const name = text(input.name, "The name");
  if (!name) throw new HubError("Give the recipe a name", 400);
  return {
    name,
    description: text(input.description, "The description", 2000),
    prepTime: text(input.prepTime, "Prep time"),
    cookTime: text(input.cookTime, "Cook time"),
    servings: text(input.servings, "Servings"),
    link: link(input.link),
    ingredients: lines(input.ingredients, "Ingredients"),
    steps: lines(input.steps, "Steps"),
  };
}

/** Recipes and the meal plan, kept in meals.json. Without a directory they live in memory only (demo, tests). */
export class MealStore {
  private data: MealData;
  private readonly file: JsonFile<MealData>;

  constructor(dir?: string, start: MealData = { recipes: [], plan: [] }) {
    this.file = new JsonFile(dir, "meals.json");
    this.data = this.file.read() ?? start;
  }

  private save(patch: Partial<MealData>) {
    const next = { ...this.data, ...patch };
    this.file.write(next);
    this.data = next;
  }

  recipes(): RecipeSummary[] {
    return this.data.recipes
      .map(({ ingredients: _i, steps: _s, ...summary }) => summary)
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
  }

  recipe(id: string): Recipe {
    const recipe = this.data.recipes.find((r) => r.id === id);
    if (!recipe) throw new HubError("Recipe not found", 404);
    return recipe;
  }

  addRecipe(input: RecipeInput): Recipe {
    const recipe = { id: randomUUID(), ...checkRecipe(input) };
    this.save({ recipes: [...this.data.recipes, recipe] });
    return recipe;
  }

  changeRecipe(id: string, input: RecipeInput): Recipe {
    this.recipe(id);
    const recipe = { id, ...checkRecipe(input) };
    this.save({ recipes: this.data.recipes.map((r) => (r.id === id ? recipe : r)) });
    return recipe;
  }

  /** Meals planned with the recipe stay on the plan, by name only. */
  removeRecipe(id: string) {
    const { name } = this.recipe(id);
    this.save({
      recipes: this.data.recipes.filter((r) => r.id !== id),
      plan: this.data.plan.map(({ recipeId, ...meal }) => (recipeId === id ? { ...meal, title: name } : { ...meal, recipeId })),
    });
  }

  /** The plan for `start`..`end`, both "YYYY-MM-DD" and inclusive. */
  plan(start: string, end: string): MealEntry[] {
    return this.data.plan.filter((m) => m.date >= start && m.date <= end).map((m) => this.entry(m));
  }

  addMeal(input: MealInput): MealEntry {
    const meal = { id: randomUUID(), ...this.checkMeal(input) };
    this.save({ plan: [...this.data.plan, meal] });
    return this.entry(meal);
  }

  changeMeal(id: string, input: MealInput): MealEntry {
    this.meal(id);
    const meal = { id, ...this.checkMeal(input) };
    this.save({ plan: this.data.plan.map((m) => (m.id === id ? meal : m)) });
    return this.entry(meal);
  }

  removeMeal(id: string) {
    this.meal(id);
    this.save({ plan: this.data.plan.filter((m) => m.id !== id) });
  }

  private meal(id: string): SavedMeal {
    const meal = this.data.plan.find((m) => m.id === id);
    if (!meal) throw new HubError("That meal is no longer on the plan", 404);
    return meal;
  }

  private checkMeal(input: MealInput): Omit<SavedMeal, "id"> {
    const { date, type } = input;
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || ymd(parseYmd(date)) !== date) throw new HubError("Pick a day", 400);
    if (!MEAL_TYPES.includes(type)) throw new HubError("Pick a meal, such as dinner", 400);
    const note = text(input.note, "The note", 500);
    const recipeId = text(input.recipeId, "The recipe");
    if (recipeId) return { date, type, recipeId: this.recipe(recipeId).id, note };
    const title = text(input.title, "The meal");
    if (!title) throw new HubError("Pick a recipe or type a meal", 400);
    return { date, type, title, note };
  }

  private entry({ recipeId, ...meal }: SavedMeal): MealEntry {
    if (!recipeId) return meal;
    const { id, name } = this.recipe(recipeId);
    return { ...meal, recipe: { id, name } };
  }
}
