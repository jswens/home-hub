import type { ListInfo, TodoItem } from "../shared/types.ts";
import { Cached } from "./cache.ts";
import { fetchFrom, HubError, jsonFrom } from "./errors.ts";

const API = "https://api.todoist.com/api/v1";
/** How far back "Show completed" reaches. */
const COMPLETED_DAYS = 7;
const ID = /^[A-Za-z0-9_-]+$/;

interface TodoistTask {
  id: string;
  content: string;
  description?: string;
  project_id: string;
  child_order?: number;
  due?: { date: string } | null;
}

interface TodoistProject {
  id: string;
  name: string;
}

export class TodoistClient {
  private readonly token: string;
  // Every screen shares these, so more devices don't mean more requests to Todoist.
  private readonly open = new Cached(20_000, () => this.pages<TodoistTask>("/tasks", {}, "results"));
  private readonly completed = new Cached(60_000, () => {
    const until = new Date();
    const since = new Date(until.getTime() - COMPLETED_DAYS * 86_400_000);
    return this.pages<TodoistTask>(
      "/tasks/completed/by_completion_date",
      { since: since.toISOString(), until: until.toISOString() },
      "items",
    );
  });

  constructor(token: string) {
    this.token = token;
  }

  private request(path: string, method = "GET", body?: unknown): Promise<Response> {
    return fetchFrom("Todoist", `${API}${path}`, {
      method,
      headers: { Authorization: `Bearer ${this.token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  }

  /** Follows Todoist's cursors until the last page. */
  private async pages<T>(path: string, params: Record<string, string>, key: "results" | "items"): Promise<T[]> {
    const out: T[] = [];
    let cursor: string | null | undefined;
    do {
      const query = new URLSearchParams({ ...params, limit: "200", ...(cursor ? { cursor } : {}) });
      const page = await jsonFrom<{ results?: T[]; items?: T[]; next_cursor?: string | null }>(
        "Todoist",
        await this.request(`${path}?${query}`),
      );
      out.push(...(page[key] ?? []));
      cursor = page.next_cursor;
    } while (cursor);
    return out;
  }

  async projects(): Promise<ListInfo[]> {
    const projects = await this.pages<TodoistProject>("/projects", {}, "results");
    return projects.map((p) => ({ id: p.id, name: p.name }));
  }

  async openCounts(): Promise<Map<string, number>> {
    const counts = new Map<string, number>();
    for (const t of await this.open.get()) counts.set(t.project_id, (counts.get(t.project_id) ?? 0) + 1);
    return counts;
  }

  async items(projectId: string): Promise<TodoItem[]> {
    const [open, completed] = await Promise.all([this.open.get(), this.completed.get()]);
    const inProject = (t: TodoistTask) => t.project_id === projectId;
    const openHere = open.filter(inProject).sort((a, b) => (a.child_order ?? 0) - (b.child_order ?? 0));
    // A repeating task that was ticked off is open again under the same id; show it once, as open.
    const seen = new Set(openHere.map((t) => t.id));
    const doneHere = completed.filter((t) => inProject(t) && !seen.has(t.id) && Boolean(seen.add(t.id)));
    return [...openHere.map((t) => toItem(t, false)), ...doneHere.map((t) => toItem(t, true))];
  }

  async add(projectId: string, summary: string): Promise<void> {
    await this.request("/tasks", "POST", { content: summary, project_id: projectId });
    this.clear();
  }

  async setDone(projectId: string, itemId: string, done: boolean): Promise<void> {
    // Only touch tasks on a list that Home Hub shows.
    if (!ID.test(itemId) || !(await this.items(projectId)).some((i) => i.id === itemId)) {
      throw new HubError("That item is no longer on the list", 404);
    }
    await this.request(`/tasks/${itemId}/${done ? "close" : "reopen"}`, "POST");
    this.clear();
  }

  private clear() {
    this.open.clear();
    this.completed.clear();
  }
}

function toItem(task: TodoistTask, done: boolean): TodoItem {
  return {
    id: task.id,
    summary: task.content,
    done,
    due: task.due?.date || undefined,
    description: task.description || undefined,
  };
}
