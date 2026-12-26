import type { CalendarEvent, MealEntry, Recipe, TodoItem } from "../shared/types.ts";
import { addDays, startOfDay, ymd } from "../shared/dates.ts";
import { HubError } from "./errors.ts";
import type { Sources } from "./sources.ts";

function at(day: Date, hours: number, minutes = 0) {
  const d = new Date(day);
  d.setHours(hours, minutes, 0, 0);
  return d.toISOString();
}

function demoEvents(base: Date): Record<string, CalendarEvent[]> {
  const d = (n: number) => addDays(startOfDay(base), n);
  return {
    family: [
      { start: ymd(d(0)), end: ymd(d(1)), summary: "Trash & recycling day" },
      { start: at(d(0), 17, 30), end: at(d(0), 18, 30), summary: "Soccer practice", location: "Riverside Park" },
      { start: at(d(1), 9), end: at(d(1), 9, 30), summary: "Dentist" },
      { start: ymd(d(2)), end: ymd(d(4)), summary: "Grandparents visiting" },
      { start: at(d(2), 18), end: at(d(2), 20), summary: "Dinner with the Smiths" },
      { start: at(d(4), 10), end: at(d(4), 12), summary: "Farmers market" },
    ],
    john: [
      { start: at(d(0), 8), end: at(d(0), 8, 45), summary: "Gym" },
      { start: at(d(0), 13), end: at(d(0), 14), summary: "Team sync" },
      { start: at(d(1), 12), end: at(d(1), 13), summary: "Lunch with Alex" },
      { start: at(d(3), 7), end: at(d(3), 8), summary: "Flight to Chicago" },
    ],
  };
}

const lines = (...text: string[]) => text.map((t) => ({ text: t }));

const RECIPES: Record<"tacos" | "oats" | "pasta", Recipe> = {
  tacos: {
    id: "tacos",
    name: "Sheet-pan chicken tacos",
    description: "Weeknight tacos with peppers and onions roasted on one pan.",
    hasImage: false,
    totalTime: "35 minutes",
    prepTime: "10 minutes",
    cookTime: "25 minutes",
    servings: "4 servings",
    ingredients: [
      ...lines("1½ lb boneless chicken thighs", "2 bell peppers, sliced", "1 red onion, sliced", "2 tbsp olive oil", "1 tbsp taco seasoning"),
      { heading: "To serve", text: "8 small tortillas" },
      { text: "Lime wedges, cilantro, sour cream" },
    ],
    steps: lines(
      "Heat the oven to 425°F (220°C).",
      "Toss chicken, peppers and onion with oil and seasoning on a sheet pan.",
      "Roast for 20–25 minutes until the chicken is cooked through.",
      "Slice the chicken and serve in warm tortillas with toppings.",
    ),
  },
  oats: {
    id: "oats",
    name: "Overnight oats",
    hasImage: false,
    totalTime: "5 minutes",
    ingredients: lines("½ cup rolled oats", "½ cup milk", "¼ cup yogurt", "1 tsp maple syrup"),
    steps: lines("Stir everything together in a jar.", "Refrigerate overnight."),
  },
  pasta: {
    id: "pasta",
    name: "Lemon garlic pasta",
    hasImage: false,
    totalTime: "20 minutes",
    ingredients: lines("12 oz spaghetti", "3 cloves garlic", "1 lemon", "Parmesan"),
    steps: lines("Cook pasta.", "Sauté garlic in butter, add lemon and pasta water.", "Toss with pasta and parmesan."),
  },
};

function demoMeals(base: Date): MealEntry[] {
  const d = (n: number) => ymd(addDays(startOfDay(base), n));
  return [
    { id: "1", type: "breakfast", date: d(0), recipe: RECIPES.oats },
    { id: "2", type: "dinner", date: d(0), recipe: RECIPES.tacos },
    { id: "3", type: "dinner", date: d(1), recipe: RECIPES.pasta },
    { id: "4", type: "lunch", date: d(2), title: "Leftovers", note: "Use up the tacos" },
    { id: "5", type: "dinner", date: d(2), title: "Eating out" },
    { id: "6", type: "dinner", date: d(4), recipe: RECIPES.tacos },
  ];
}

function demoItems(base: Date): Record<string, TodoItem[]> {
  const d = (n: number) => ymd(addDays(startOfDay(base), n));
  return {
    groceries: [
      { id: "g1", summary: "Milk", done: false },
      { id: "g2", summary: "Tortillas", done: false, description: "For taco night" },
      { id: "g3", summary: "Bell peppers (2)", done: false },
      { id: "g4", summary: "Coffee beans", done: false },
      { id: "g5", summary: "Bananas", done: true },
    ],
    chores: [
      { id: "c1", summary: "Take out recycling", done: false, due: d(0) },
      { id: "c2", summary: "Water the plants", done: false, due: d(-1) },
      { id: "c3", summary: "Change furnace filter", done: false, due: d(5) },
      { id: "c4", summary: "Vacuum living room", done: true },
    ],
  };
}

/** Made-up data around today, for development, tests and screenshots (HUB_DEMO=1). */
export class DemoSources implements Sources {
  private readonly todo = demoItems(new Date());
  private nextId = 100;

  describe() {
    return {
      calendars: [
        { id: "family", name: "Family", color: "#5aa9ff" },
        { id: "john", name: "John", color: "#ff8a5b" },
      ],
      mealsConfigured: true,
      listsConfigured: true,
      lists: [
        { id: "groceries", name: "Groceries" },
        { id: "chores", name: "Chores" },
      ],
    };
  }

  async events() {
    return { calendars: Object.fromEntries(Object.entries(demoEvents(new Date())).map(([id, events]) => [id, { events }])) };
  }
  async meals(start: string, end: string) {
    return demoMeals(new Date()).filter((m) => m.date >= start && m.date <= end);
  }
  async recipe(id: string) {
    const recipe = Object.values(RECIPES).find((r) => r.id === id);
    if (!recipe) throw new HubError("Recipe not found", 404);
    return recipe;
  }
  async recipeImage(): Promise<Response> {
    throw new HubError("No photo", 404);
  }
  async lists() {
    return this.describe().lists.map((l) => ({ ...l, openCount: this.todo[l.id].filter((i) => !i.done).length }));
  }
  async items(listId: string) {
    if (!Object.hasOwn(this.todo, listId)) throw new HubError("List not found", 404);
    return this.todo[listId];
  }
  async addItem(listId: string, summary: string) {
    (await this.items(listId)).push({ id: `n${this.nextId++}`, summary, done: false });
  }
  async setDone(listId: string, itemId: string, done: boolean) {
    const item = (await this.items(listId)).find((i) => i.id === itemId);
    if (!item) throw new HubError("That item is no longer on the list", 404);
    item.done = done;
  }
}
