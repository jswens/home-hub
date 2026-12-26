// @vitest-environment node
import { ingredientText, MealieClient } from "./mealie.ts";
import { TodoistClient } from "./todoist.ts";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const RECIPE_ID = "3f2b0a52-7a0e-4d0c-9d38-0d6b7a5f3c11";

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

describe("MealieClient", () => {
  const client = new MealieClient({ url: "http://mealie:9000", linkUrl: "http://kitchen.local:9925", token: "tok" });

  it("reads the plan for a range of days", async () => {
    const calls = fakeService({
      "GET /api/households/mealplans": () =>
        json({
          items: [
            { id: 7, date: "2026-12-08", entryType: "dinner", title: "", text: "", recipe: { id: RECIPE_ID, name: "Tacos", slug: "tacos", image: "x1", totalTime: "35 min", recipeServings: 4 } },
            { id: 8, date: "2026-12-09", entryType: "lunch", title: "Leftovers", text: "Use up tacos", recipe: null },
          ],
        }),
    });
    const [tacos, leftovers] = await client.mealPlan("2026-12-08", "2026-12-10");
    expect(tacos).toMatchObject({
      type: "dinner",
      recipe: { name: "Tacos", hasImage: true, totalTime: "35 min", servings: "4 servings", link: "http://kitchen.local:9925/g/home/r/tacos" },
    });
    expect(leftovers).toMatchObject({ title: "Leftovers", note: "Use up tacos", recipe: undefined });
    expect(Object.fromEntries(calls[0].url.searchParams)).toEqual({ start_date: "2026-12-08", end_date: "2026-12-10", perPage: "-1" });
  });

  it("reads a recipe", async () => {
    fakeService({
      [`GET /api/recipes/${RECIPE_ID}`]: () =>
        json({ id: RECIPE_ID, name: "Tacos", slug: "tacos", recipeIngredient: [{ title: "Filling", display: "1 onion" }, { display: "" }], recipeInstructions: [{ title: "", text: "Chop." }] }),
    });
    expect(await client.recipe(RECIPE_ID)).toMatchObject({ ingredients: [{ heading: "Filling", text: "1 onion" }], steps: [{ text: "Chop." }] });
  });

  it("only asks for ids that look like recipes", async () => {
    const calls = fakeService({});
    await expect(client.recipe("../users/self")).rejects.toThrow("Recipe not found");
    expect(calls).toHaveLength(0);
  });
});

describe("ingredientText", () => {
  it("prefers Mealie's own text, then builds it from parts", () => {
    expect(ingredientText({ display: "2 cups flour", originalText: "two cups flour" })).toBe("2 cups flour");
    expect(ingredientText({ originalText: "a pinch of salt" })).toBe("a pinch of salt");
    expect(ingredientText({ quantity: 1.5, unit: { name: "cup" }, food: { name: "milk" }, note: "warm" })).toBe("1½ cup milk warm");
  });
});
