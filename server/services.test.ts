// @vitest-environment node
import { TodoistClient } from "./todoist.ts";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/** Stands in for a service: answers by "METHOD path" and records what was sent. */
function fakeService(routes: Record<string, (url: URL, init: RequestInit) => Response>) {
  const calls: { route: string; url: URL; init: RequestInit }[] = [];
  vi.stubGlobal("fetch", async (input: string, init: RequestInit = {}) => {
    const url = new URL(input);
    const route = `${init.method ?? "GET"} ${url.pathname}`;
    calls.push({ route, url, init });
    return routes[route]?.(url, init) ?? json({}, 404);
  });
  return calls;
}

afterEach(() => vi.unstubAllGlobals());

describe("TodoistClient", () => {
  const task = (id: string, project_id: string, child_order = 1) => ({ id, project_id, child_order, content: `Task ${id}`, description: "", due: null });

  function todoist() {
    return fakeService({
      "GET /api/v1/tasks": (url) =>
        url.searchParams.get("cursor") ? json({ results: [task("a", "p1", 1)], next_cursor: null }) : json({ results: [task("b", "p1", 2), task("z", "p2")], next_cursor: "next" }),
      "GET /api/v1/tasks/completed/by_completion_date": () => json({ items: [task("a", "p1"), task("d", "p1"), task("d", "p1"), task("y", "p2")], next_cursor: null }),
      "POST /api/v1/tasks/b/close": () => new Response(null, { status: 204 }),
      "POST /api/v1/tasks": () => json(task("n", "p1")),
    });
  }

  it("reads every page, in list order, showing a repeating task once", async () => {
    const calls = todoist();
    const client = new TodoistClient("tok");
    expect((await client.items("p1")).map((i) => [i.id, i.done])).toEqual([["a", false], ["b", false], ["d", true]]);
    expect(Object.fromEntries(await client.openCounts())).toEqual({ p1: 2, p2: 1 });
    expect(calls).toHaveLength(3);
    expect(new Headers(calls[0].init.headers).get("authorization")).toBe("Bearer tok");
  });

  it("completes an item and then reads the list again", async () => {
    const calls = todoist();
    const client = new TodoistClient("tok");
    await client.setDone("p1", "b", true);
    await client.items("p1");
    expect(calls.filter((c) => c.route === "POST /api/v1/tasks/b/close")).toHaveLength(1);
    expect(calls.filter((c) => c.route === "GET /api/v1/tasks")).toHaveLength(4);
  });

  it("won't touch a task on another list", async () => {
    todoist();
    await expect(new TodoistClient("tok").setDone("p1", "z", true)).rejects.toThrow(/no longer on the list/);
  });

  it("explains a refused token", async () => {
    fakeService({ "GET /api/v1/projects": () => json({}, 401) });
    await expect(new TodoistClient("bad").projects()).rejects.toThrow("Todoist refused the saved sign-in");
  });
});
