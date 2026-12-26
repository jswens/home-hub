/** Shapes exchanged between the Home Hub server and the web app. */

export interface CalendarInfo {
  id: string;
  name: string;
  color: string;
}

export interface ListInfo {
  id: string;
  name: string;
}

export interface DisplaySettings {
  /** Kitchen screen: minutes without a touch before going back to today. */
  idleMinutes: number;
  /** Kitchen screen: number of days shown side by side. */
  kioskDays: number;
}

/** Everything the app needs to draw its frame. Never contains secrets. */
export interface HubInfo {
  /** Changes when a new build is installed; the kitchen screen reloads itself. */
  version: string;
  demo: boolean;
  calendars: CalendarInfo[];
  /** The meals shown and offered when planning, in order. */
  mealTypes: string[];
  listsConfigured: boolean;
  lists: ListInfo[];
  display: DisplaySettings;
}

/** `start` and `end` are "YYYY-MM-DD" (all-day, end exclusive) or ISO date-times. */
export interface CalendarEvent {
  start: string;
  end: string;
  summary: string;
  description?: string;
  location?: string;
}

export interface EventsResponse {
  calendars: Record<string, { events: CalendarEvent[]; error?: string }>;
}

/** What the recipe form sends. */
export interface RecipeInput {
  name: string;
  description?: string;
  prepTime?: string;
  cookTime?: string;
  servings?: string;
  /** Web page the recipe came from. */
  link?: string;
  /** One line each. A line ending in ":" is a heading, such as "For the sauce:". */
  ingredients: string[];
  steps: string[];
}

export interface Recipe extends RecipeInput {
  id: string;
}

export type RecipeSummary = Omit<Recipe, "ingredients" | "steps">;

/** A planned meal: a recipe or, for things like "Leftovers", just a title. */
export interface MealEntry {
  id: string;
  /** "YYYY-MM-DD" */
  date: string;
  type: string;
  title?: string;
  note?: string;
  recipe?: { id: string; name: string };
}

export interface MealInput {
  date: string;
  type: string;
  recipeId?: string;
  /** Used when there's no recipe. */
  title?: string;
  note?: string;
}

export interface TodoItem {
  id: string;
  summary: string;
  done: boolean;
  /** "YYYY-MM-DD" or an ISO date-time. */
  due?: string;
  description?: string;
}

export interface ListSummary extends ListInfo {
  openCount: number;
}

export const MEAL_TYPES = ["breakfast", "lunch", "dinner", "snack"];

/** Distinct, readable on dark backgrounds. */
export const CALENDAR_PALETTE = ["#5aa9ff", "#ff8a5b", "#7bd88f", "#d58cff", "#ffd166", "#4dd4c6", "#ff6b9a", "#a0a8ff"];

export interface AdminStatus {
  /** False until someone has chosen the settings password. */
  passwordSet: boolean;
  signedIn: boolean;
}

/** Settings as the Settings page sees them. Secrets are only reported as present. */
export interface SettingsView {
  calendars: (CalendarInfo & { source: string })[];
  meals: { types: string[] };
  todoist: { hasToken: boolean; lists: ListInfo[] };
  display: DisplaySettings;
}

export interface CalendarInput {
  /** Present for a calendar that already exists. */
  id?: string;
  name: string;
  color: string;
  /** The calendar's iCal address. Leave out to keep the saved one. */
  url?: string;
}

export interface TodoistInput {
  /** Leave out to keep the saved one; empty disconnects Todoist. */
  token?: string;
  lists: ListInfo[];
}
