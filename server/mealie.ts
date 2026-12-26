import type { MealEntry, Recipe, RecipeSummary } from "../shared/types.ts";
import { fetchFrom, HubError, jsonFrom } from "./errors.ts";

/** The parts of Mealie's API responses that Home Hub uses. */
interface MealieRecipeSummary {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  image?: unknown;
  totalTime?: string | null;
  prepTime?: string | null;
  performTime?: string | null;
  recipeYield?: string | null;
  recipeServings?: number | null;
  orgURL?: string | null;
}

export interface MealieIngredient {
  quantity?: number | null;
  unit?: { name: string; abbreviation?: string | null } | null;
  food?: { name: string } | null;
  note?: string | null;
  title?: string | null;
  display?: string | null;
  originalText?: string | null;
}

interface MealieRecipe extends MealieRecipeSummary {
  recipeIngredient?: MealieIngredient[] | null;
  recipeInstructions?: { title?: string | null; text: string }[] | null;
}

interface MealieMealplan {
  id: number;
  date: string;
  entryType: string;
  title?: string | null;
  text?: string | null;
  recipe?: MealieRecipeSummary | null;
}

export interface MealieConfig {
  url: string;
  linkUrl: string;
  token: string;
}

const UUID = /^[0-9a-f-]{36}$/i;

export class MealieClient {
  private readonly config: MealieConfig;

  constructor(config: MealieConfig) {
    this.config = config;
  }

  private get(path: string): Promise<Response> {
    return fetchFrom("Mealie", `${this.config.url}${path}`, { headers: { Authorization: `Bearer ${this.config.token}` } });
  }

  async check(): Promise<void> {
    await jsonFrom(`Mealie`, await this.get("/api/users/self"));
  }

  /** The plan for `start`..`end`, both "YYYY-MM-DD" and inclusive. */
  async mealPlan(start: string, end: string): Promise<MealEntry[]> {
    const query = new URLSearchParams({ start_date: start, end_date: end, perPage: "-1" });
    const plan = await jsonFrom<{ items?: MealieMealplan[] }>("Mealie", await this.get(`/api/households/mealplans?${query}`));
    if (!Array.isArray(plan.items)) throw new HubError("Mealie sent something unexpected. Check its address in Settings.");
    return plan.items.map((m) => ({
      id: String(m.id),
      date: m.date,
      type: m.entryType.toLowerCase(),
      title: m.title || undefined,
      note: m.text || undefined,
      recipe: m.recipe ? this.summary(m.recipe) : undefined,
    }));
  }

  async recipe(id: string): Promise<Recipe> {
    if (!UUID.test(id)) throw new HubError("Recipe not found", 404);
    const recipe = await jsonFrom<MealieRecipe>("Mealie", await this.get(`/api/recipes/${id}`));
    return {
      ...this.summary(recipe),
      ingredients: (recipe.recipeIngredient ?? [])
        .map((i) => ({ heading: i.title || undefined, text: ingredientText(i) }))
        .filter((i) => i.heading || i.text),
      steps: (recipe.recipeInstructions ?? []).map((s) => ({ heading: s.title || undefined, text: s.text })),
    };
  }

  async recipeImage(id: string): Promise<Response> {
    if (!UUID.test(id)) throw new HubError("Recipe not found", 404);
    return this.get(`/api/media/recipes/${id}/images/min-original.webp`);
  }

  private summary(r: MealieRecipeSummary): RecipeSummary {
    return {
      id: r.id,
      name: r.name,
      description: r.description || undefined,
      hasImage: Boolean(r.image),
      totalTime: r.totalTime || undefined,
      prepTime: r.prepTime || undefined,
      cookTime: r.performTime || undefined,
      servings: r.recipeYield || (r.recipeServings ? `${r.recipeServings} servings` : undefined),
      link: `${this.config.linkUrl || this.config.url}/g/home/r/${encodeURIComponent(r.slug)}`,
    };
  }
}

/** One readable line per ingredient, whichever fields Mealie filled in. */
export function ingredientText(ing: MealieIngredient): string {
  if (ing.display?.trim()) return ing.display.trim();
  if (ing.originalText?.trim()) return ing.originalText.trim();
  return [
    ing.quantity ? formatQuantity(ing.quantity) : "",
    ing.unit?.abbreviation || ing.unit?.name || "",
    ing.food?.name || "",
    ing.note || "",
  ]
    .filter(Boolean)
    .join(" ")
    .trim();
}

const FRACTIONS: [number, string][] = [
  [0.25, "¼"],
  [0.333, "⅓"],
  [0.5, "½"],
  [0.667, "⅔"],
  [0.75, "¾"],
];

function formatQuantity(q: number): string {
  const whole = Math.floor(q);
  const frac = q - whole;
  if (frac < 0.02) return String(whole);
  const match = FRACTIONS.find(([v]) => Math.abs(frac - v) < 0.02);
  if (match) return whole ? `${whole}${match[1]}` : match[1];
  return String(Math.round(q * 100) / 100);
}
