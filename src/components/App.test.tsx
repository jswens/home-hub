import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createApp } from "../../server/app";
import { DemoSources } from "../../server/demo";
import { SettingsStore } from "../../server/store";
import { HubProvider } from "../api/HubContext";
import { App } from "./App";

/** Runs the real server in memory with demo data, and sends the app's requests to it. */
async function renderApp() {
  const store = new SettingsStore();
  const server = createApp({ store, sources: new DemoSources(), demo: true });
  let cookie = "";
  vi.stubGlobal("fetch", async (path: string, init: RequestInit = {}) => {
    const res = await server.request(`http://hub.local${path}`, { ...init, headers: { ...init.headers, cookie } });
    cookie = res.headers.get("set-cookie")?.split(";")[0] ?? cookie;
    return res;
  });
  render(
    <HubProvider>
      <App kiosk={false} />
    </HubProvider>,
  );
  await screen.findByRole("navigation");
  return { store };
}

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("App", () => {
  it("starts on the agenda with today first", async () => {
    await renderApp();
    expect(screen.getByRole("region", { name: "Calendar" })).toBeInTheDocument();
    expect(screen.getAllByText("Today").length).toBeGreaterThan(0);
  });

  it("pages days forward and back to today", async () => {
    await renderApp();
    const todayButton = screen.getByRole("button", { name: "Today" });
    expect(todayButton).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Next day" }));
    expect(todayButton).toBeEnabled();
    expect(screen.getByText("Tomorrow", { selector: ".day__name" })).toBeInTheDocument();
    fireEvent.click(todayButton);
    expect(todayButton).toBeDisabled();
  });

  it("switches screens from the nav", async () => {
    await renderApp();
    fireEvent.click(screen.getByRole("button", { name: /Lists/ }));
    expect(await screen.findByRole("tab", { name: /Chores\s*3/ })).toBeInTheDocument();
  });

  it("shows events from each calendar and hides a calendar when its chip is tapped", async () => {
    await renderApp();
    expect(await screen.findByText("Soccer practice")).toBeInTheDocument();
    expect(screen.getByText("Gym")).toBeInTheDocument();
    const johnChip = screen.getByRole("button", { name: "John" });
    expect(johnChip).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(johnChip);
    expect(johnChip).toHaveAttribute("aria-pressed", "false");
    await waitFor(() => expect(screen.queryByText("Gym")).not.toBeInTheDocument());
    expect(screen.getByText("Soccer practice")).toBeInTheDocument();
  });

  it("shows meals under each day and opens a recipe", async () => {
    await renderApp();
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
    await renderApp();
    fireEvent.click(screen.getByRole("button", { name: /Meals/ }));
    expect(await screen.findByText("Overnight oats")).toBeInTheDocument();
    expect(screen.getByText("Lemon garlic pasta")).toBeInTheDocument();
    expect(screen.getByText("Use up the tacos")).toBeInTheDocument();
  });

  it("switches lists, checks items off and adds items", async () => {
    await renderApp();
    fireEvent.click(screen.getByRole("button", { name: /Lists/ }));
    fireEvent.click(screen.getByRole("tab", { name: /Chores/ }));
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
  });

  it("says when it's showing demo data", async () => {
    await renderApp();
    expect(screen.getByText("Demo data")).toBeInTheDocument();
  });

  it("asks for a password before showing settings, then saves changes", async () => {
    const { store } = await renderApp();
    fireEvent.click(screen.getByRole("button", { name: /Settings/ }));
    fireEvent.change(await screen.findByLabelText("Password"), { target: { value: "correct horse" } });
    expect(screen.queryByRole("form", { name: "Kitchen screen" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save password" }));

    const form = within(await screen.findByRole("form", { name: "Kitchen screen" }));
    fireEvent.change(form.getByLabelText("Days shown side by side"), { target: { value: "4" } });
    fireEvent.click(form.getByRole("button", { name: "Save" }));
    expect(await form.findByText("Saved")).toBeInTheDocument();
    expect(store.get().display.kioskDays).toBe(4);

    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(await screen.findByRole("button", { name: "Sign in" })).toBeInTheDocument();
  });

  it("shows what the server said when saving fails", async () => {
    await renderApp();
    fireEvent.click(screen.getByRole("button", { name: /Settings/ }));
    fireEvent.change(await screen.findByLabelText("Password"), { target: { value: "correct horse" } });
    fireEvent.click(screen.getByRole("button", { name: "Save password" }));
    const form = within(await screen.findByRole("form", { name: "Meals (Mealie)" }));
    fireEvent.change(form.getByLabelText(/Mealie address/), { target: { value: "http://mealie.local:9925" } });
    fireEvent.click(form.getByRole("button", { name: "Save" }));
    expect(await form.findByRole("alert")).toHaveTextContent("Paste a Mealie API token");
  });
});
