import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { addDays, formatLongDate, ymd } from "../../shared/dates";
import { MealStore } from "../../server/meals";
import { renderApp } from "../test-utils";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});

const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const day = (offset: number) => within(screen.getByRole("article", { name: formatLongDate(addDays(new Date(), offset)) }));

async function openMeals(meals?: MealStore) {
  const app = await renderApp({ meals });
  press(/Meals/);
  await screen.findByRole("region", { name: "Meals" });
  return app;
}

describe("meal plan", () => {
  it("plans a recipe with taps only", async () => {
    await openMeals();
    fireEvent.click(day(3).getByRole("button", { name: /Add a meal/ }));
    press("Lunch");
    fireEvent.click(await screen.findByRole("button", { name: "Lemon garlic pasta", pressed: false }));
    press("Save");
    expect(await day(3).findByRole("button", { name: /^Lunch\s*Lemon garlic pasta/ })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("plans something without a recipe, then moves it to next week and removes it", async () => {
    const { meals } = await openMeals();
    fireEvent.click(day(3).getByRole("button", { name: /Add a meal/ }));
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    type(/What are you having/, "Pizza night");
    press("Save");
    fireEvent.click(await day(3).findByRole("button", { name: "Change Pizza night" }));
    const next = addDays(new Date(), 8);
    type(/^Day/, ymd(next));
    press("Save");
    await waitFor(() => expect(screen.queryByText("Pizza night")).not.toBeInTheDocument());
    press("Next week");
    expect(await day(8).findByText("Pizza night")).toBeInTheDocument();

    press("Change Pizza night");
    press("Remove from plan…");
    press("Remove from plan");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(meals.plan(ymd(next), ymd(next))).toEqual([]);
  });

  it("typing over a chosen recipe plans what was typed", async () => {
    const { meals } = await openMeals();
    fireEvent.click(await screen.findByRole("button", { name: "Change Lemon garlic pasta" }));
    type(/What are you having/, "Pasta at Mom's");
    press("Save");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    const tomorrow = ymd(addDays(new Date(), 1));
    expect(meals.plan(tomorrow, tomorrow)).toMatchObject([{ title: "Pasta at Mom's" }]);
    expect(meals.plan(tomorrow, tomorrow)[0].recipe).toBeUndefined();
  });

  it("keeps the form open with what was typed when saving fails", async () => {
    const { network } = await openMeals();
    fireEvent.click(day(3).getByRole("button", { name: /Add a meal/ }));
    type(/What are you having/, "Pizza night");
    network.down = true;
    press("Save");
    expect(await screen.findByRole("alert")).toHaveTextContent("Can't reach Home Hub");
    expect(screen.getByLabelText(/What are you having/)).toHaveValue("Pizza night");
    expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();
  });
});

describe("recipes", () => {
  it("writes, finds, edits, plans and deletes a recipe", async () => {
    const { meals } = await openMeals(new MealStore());
    fireEvent.click(screen.getByRole("tab", { name: "Recipes" }));
    expect(await screen.findByText(/No recipes yet/)).toBeInTheDocument();

    press("New recipe");
    type("Name", "Tomato soup");
    type(/^Ingredients/, "Soup:\n- 2 tomatoes");
    type(/^Steps/, "To start:\n1. Chop\n2. Simmer");
    press("Save");
    fireEvent.click(await screen.findByRole("button", { name: /Tomato soup/ }));
    expect(await screen.findByRole("button", { name: "2 tomatoes" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Soup:" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /1\s*Chop/ })).toBeInTheDocument();

    press("Edit");
    expect(screen.getByLabelText(/^Ingredients/)).toHaveValue("Soup:\n2 tomatoes");
    type("Name", "Roast tomato soup");
    press("Save");
    expect(await screen.findByRole("heading", { name: "Roast tomato soup" })).toBeInTheDocument();

    press("Plan it");
    press("Save");
    const today = ymd(new Date());
    await waitFor(() => expect(meals.plan(today, today)).toMatchObject([{ type: "dinner", recipe: { name: "Roast tomato soup" } }]));

    fireEvent.click(await screen.findByRole("button", { name: "Edit" }));
    press("Delete recipe…");
    press("Delete recipe");
    expect(await screen.findByText(/No recipes yet/)).toBeInTheDocument();
    expect(meals.plan(today, today)).toMatchObject([{ title: "Roast tomato soup" }]);
  });

  it("searches by name", async () => {
    await openMeals();
    fireEvent.click(screen.getByRole("tab", { name: "Recipes" }));
    await screen.findByRole("button", { name: /Overnight oats/ });
    type("Search recipes", "tacos chicken");
    expect(screen.queryByRole("button", { name: /Overnight oats/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Sheet-pan chicken tacos/ })).toBeInTheDocument();
  });
});
