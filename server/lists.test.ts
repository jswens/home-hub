// @vitest-environment node
import { createApp } from "./app.ts";
import { MealStore } from "./meals.ts";
import { LiveSources } from "./sources.ts";
import { SettingsStore } from "./store.ts";

afterEach(() => vi.unstubAllGlobals());

/** A hub connected to a small pretend Todoist that remembers its tasks. */
function hub({ connected = true } = {}) {
  const tasks = [
    { id: "t1", content: "Milk", project_id: "p1", child_order: 1, done: false },
    { id: "t2", content: "Private", project_id: "hidden", child_order: 1, done: false },
  ];
  const todoist = { status: 200 };
  vi.stubGlobal("fetch", async (input: string, init: RequestInit = {}) => {
    const { pathname } = new URL(input);
    if (todoist.status !== 200) return new Response("{}", { status: todoist.status });
    const action = pathname.match(/\/tasks\/(\w+)\/(close|reopen)$/);
    if (action) {
      tasks.find((t) => t.id === action[1])!.done = action[2] === "close";
      return new Response(null, { status: 204 });
    }
    if (init.method === "POST") {
      const { content, project_id } = JSON.parse(String(init.body));
      tasks.push({ id: `t${tasks.length + 1}`, content, project_id, child_order: 9, done: false });
      return Response.json({});
    }
    return pathname.endsWith("/tasks") ? Response.json({ results: tasks.filter((t) => !t.done) }) : Response.json({ items: tasks.filter((t) => t.done) });
  });
  const store = new SettingsStore();
  if (connected) store.update({ todoist: { token: "tok", lists: [{ id: "p1", name: "Groceries" }] } });
  const app = createApp({ store, sources: new LiveSources(store), meals: new MealStore() });
  const call = async (method: string, path: string, body?: unknown) => {
    const res = await app.request(`http://hub.local/api/lists${path}`, {
      method,
      ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
    });
    return { status: res.status, body: await res.json() };
  };
  return { call, tasks, todoist };
}

describe("lists API", () => {
  it("adds an item, ticks it off and brings it back", async () => {
    const { call } = hub();
    expect((await call("GET", "")).body).toEqual([{ id: "p1", name: "Groceries", openCount: 1 }]);
    await call("POST", "/p1/items", { summary: "  Eggs " });
    expect((await call("GET", "/p1/items")).body).toMatchObject([{ summary: "Milk" }, { id: "t3", summary: "Eggs", done: false }]);
    await call("PATCH", "/p1/items/t3", { done: true });
    expect((await call("GET", "/p1/items")).body).toMatchObject([{ summary: "Milk" }, { summary: "Eggs", done: true }]);
    await call("PATCH", "/p1/items/t3", { done: false });
    expect((await call("GET", "")).body[0].openCount).toBe(2);
  });

  it("keeps lists that weren't chosen in Settings private", async () => {
    const { call, tasks } = hub();
    expect((await call("GET", "/hidden/items")).status).toBe(404);
    expect((await call("POST", "/hidden/items", { summary: "x" })).status).toBe(404);
    expect((await call("PATCH", "/p1/items/t2", { done: true })).status).toBe(404);
    expect(tasks).toHaveLength(2);
    expect(tasks[1].done).toBe(false);
  });

  it("refuses empty or malformed input", async () => {
    const { call } = hub();
    expect((await call("POST", "/p1/items", { summary: "   " })).status).toBe(400);
    expect((await call("PATCH", "/p1/items/t1", { done: "yes" })).status).toBe(400);
  });

  it.each([
    [401, "refused the saved sign-in"],
    [429, "limiting requests"],
    [500, "answered with an error (500)"],
  ])("explains a %i from Todoist", async (status, message) => {
    const { call, todoist } = hub();
    todoist.status = status;
    expect(await call("GET", "")).toMatchObject({ status: 502, body: { error: expect.stringContaining(message) } });
  });

  it("says when Todoist isn't connected", async () => {
    const { call } = hub({ connected: false });
    expect(await call("GET", "")).toMatchObject({ status: 409, body: { error: "Todoist isn't set up yet" } });
  });
});
