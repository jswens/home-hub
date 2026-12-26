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
  mealsConfigured: boolean;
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

export interface RecipeSummary {
  id: string;
  name: string;
  description?: string;
  hasImage: boolean;
  totalTime?: string;
  prepTime?: string;
  cookTime?: string;
  servings?: string;
  /** The recipe's page in Mealie, or the site it was imported from. */
  link?: string;
}

export interface Recipe extends RecipeSummary {
  ingredients: { heading?: string; text: string }[];
  steps: { heading?: string; text: string }[];
}

export interface MealEntry {
  id: string;
  /** "YYYY-MM-DD" */
  date: string;
  type: string;
  title?: string;
  note?: string;
  recipe?: RecipeSummary;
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

export const DEFAULT_MEAL_TYPES = ["breakfast", "lunch", "dinner", "side", "dessert", "snack", "drink"];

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
  mealie: { url: string; linkUrl: string; hasToken: boolean; mealTypes: string[] };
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

export interface MealieInput {
  url: string;
  /** Address used for "Open in Mealie" links, when browsers need a different one than the server. */
  linkUrl?: string;
  /** Leave out to keep the saved one. */
  token?: string;
  mealTypes: string[];
}

export interface TodoistInput {
  /** Leave out to keep the saved one; empty disconnects Todoist. */
  token?: string;
  lists: ListInfo[];
}
