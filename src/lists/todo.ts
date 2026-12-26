import { addDays, startOfDay } from "../../shared/dates";
import type { TodoItem } from "../../shared/types";

export interface SplitItems {
  open: TodoItem[];
  done: TodoItem[];
}

/** Open items (keeping the list's own order) and completed items. */
export function splitItems(items: TodoItem[]): SplitItems {
  return {
    open: items.filter((i) => !i.done),
    done: items.filter((i) => i.done),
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
