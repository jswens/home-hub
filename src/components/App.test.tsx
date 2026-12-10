import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { App } from "./App";
import { HassContext } from "../hass/HassContext";
import { createMockHass } from "../hass/mockHass";

function renderApp() {
  return render(
    <HassContext.Provider value={{ hass: createMockHass(), source: "mock" }}>
      <App kiosk={false} />
    </HassContext.Provider>,
  );
}

describe("App", () => {
  it("starts on the agenda with today first", () => {
    renderApp();
    expect(screen.getByRole("region", { name: "Calendar" })).toBeInTheDocument();
    expect(screen.getAllByText("Today").length).toBeGreaterThan(0);
  });

  it("pages days forward and back to today", () => {
    renderApp();
    const todayButton = screen.getByRole("button", { name: "Today" });
    expect(todayButton).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Next day" }));
    expect(todayButton).toBeEnabled();
    expect(screen.getByText("Tomorrow", { selector: ".day__name" })).toBeInTheDocument();
    fireEvent.click(todayButton);
    expect(todayButton).toBeDisabled();
  });

  it("switches screens from the nav", () => {
    renderApp();
    fireEvent.click(screen.getByRole("button", { name: /Home/ }));
    expect(screen.getByText(/2 automations and 1 scripts found/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Lists/ }));
    expect(screen.getByRole("tab", { name: /Chores/ })).toBeInTheDocument();
  });

  it("shows events from each calendar and hides a calendar when its chip is tapped", async () => {
    localStorage.clear();
    renderApp();
    expect(await screen.findByText("Soccer practice")).toBeInTheDocument();
    expect(screen.getByText("Gym")).toBeInTheDocument();
    const johnChip = screen.getByRole("button", { name: "John" });
    expect(johnChip).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(johnChip);
    expect(johnChip).toHaveAttribute("aria-pressed", "false");
    await waitFor(() => expect(screen.queryByText("Gym")).not.toBeInTheDocument());
    expect(screen.getByText("Soccer practice")).toBeInTheDocument();
    localStorage.clear();
  });

  it("shows meals under each day and opens a recipe", async () => {
    renderApp();
    const dinner = await screen.findByRole("button", { name: /Sheet-pan chicken tacos/ });
    expect(screen.getByText("Leftovers")).toBeInTheDocument();
    fireEvent.click(dinner);
    const dialog = screen.getByRole("dialog", { name: "Sheet-pan chicken tacos" });
    expect(dialog).toBeInTheDocument();
    expect(await screen.findByText("2 bell peppers, sliced")).toBeInTheDocument();
    const step = screen.getByRole("button", { name: /Heat the oven/ });
    fireEvent.click(step);
    expect(step).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Close recipe" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("lists the week's meals on the Meals screen", async () => {
    renderApp();
    fireEvent.click(screen.getByRole("button", { name: /Meals/ }));
    expect(await screen.findByText("Overnight oats")).toBeInTheDocument();
    expect(screen.getByText("Lemon garlic pasta")).toBeInTheDocument();
    expect(screen.getByText("Use up the tacos")).toBeInTheDocument();
  });

  it("switches lists, checks items off and adds items", async () => {
    localStorage.clear();
    renderApp();
    fireEvent.click(screen.getByRole("button", { name: /Lists/ }));
    // Lists are sorted by name, so Chores is the default.
    expect(await screen.findByRole("checkbox", { name: /Take out recycling/ })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: /Water the plants/ })).toHaveTextContent("Yesterday");

    fireEvent.click(screen.getByRole("tab", { name: /Groceries/ }));
    const milk = await screen.findByRole("checkbox", { name: /Milk/ });
    expect(milk).toHaveAttribute("aria-checked", "false");
    fireEvent.click(milk);
    await waitFor(() => expect(screen.queryByRole("checkbox", { name: /Milk/ })).not.toBeInTheDocument());

    fireEvent.click(screen.getByRole("button", { name: /Show completed \(2\)/ }));
    expect(screen.getByRole("checkbox", { name: /Milk/ })).toHaveAttribute("aria-checked", "true");

    fireEvent.change(screen.getByRole("textbox", { name: "New item" }), { target: { value: "Paper towels" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(await screen.findByRole("checkbox", { name: /Paper towels/ })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "New item" })).toHaveValue("");
    localStorage.clear();
  });

  it("shows a badge when not running inside Home Assistant", () => {
    renderApp();
    expect(screen.getByText("Mock data")).toBeInTheDocument();
  });
});
