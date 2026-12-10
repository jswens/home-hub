import { addDays, startOfDay } from "../lib/dates";

/** A to-do item as Home Assistant sends it (todo/item/subscribe, todo/item/list). */
export interface TodoItem {
  uid: string;
  summary: string;
  status: "needs_action" | "completed";
  /** "YYYY-MM-DD" or an ISO date-time. */
  due?: string | null;
  description?: string | null;
}

/** Bits of a todo entity's supported_features attribute. */
export const TodoFeature = {
  CREATE: 1,
  DELETE: 2,
  UPDATE: 4,
  MOVE: 8,
  SET_DUE_DATE: 16,
  SET_DUE_DATETIME: 32,
  SET_DESCRIPTION: 64,
} as const;

export function supports(features: unknown, feature: number): boolean {
  return typeof features === "number" && (features & feature) === feature;
}

export interface SplitItems {
  open: TodoItem[];
  done: TodoItem[];
}

/** Open items (keeping the list's own order) and completed items. */
export function splitItems(items: TodoItem[]): SplitItems {
  return {
    open: items.filter((i) => i.status !== "completed"),
    done: items.filter((i) => i.status === "completed"),
  };
}

function parseDue(due: string): { date: Date; hasTime: boolean } {
  if (/^\d{4}-\d{2}-\d{2}$/.test(due)) {
    const [y, m, d] = due.split("-").map(Number);
    return { date: new Date(y, m - 1, d), hasTime: false };
  }
  return { date: new Date(due), hasTime: true };
}

export interface DueLabel {
  text: string;
  overdue: boolean;
}

/** "Today", "Tomorrow 5:00 PM", "Mon, Dec 14"…; overdue when the date or time has passed. */
export function dueLabel(due: string | null | undefined, now: Date): DueLabel | undefined {
  if (!due) return undefined;
  const { date, hasTime } = parseDue(due);
  if (Number.isNaN(date.getTime())) return undefined;
  const today = startOfDay(now);
  const day = startOfDay(date);
  let text: string;
  if (day.getTime() === today.getTime()) text = "Today";
  else if (day.getTime() === addDays(today, 1).getTime()) text = "Tomorrow";
  else if (day.getTime() === addDays(today, -1).getTime()) text = "Yesterday";
  else text = date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  if (hasTime) text += ` ${date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`;
  const overdue = hasTime ? date < now : day < today;
  return { text, overdue };
}
