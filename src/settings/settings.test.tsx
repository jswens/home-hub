import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { LiveSources } from "../../server/sources";
import { SettingsStore } from "../../server/store";
import { renderApp } from "../test-utils";

const ICS = "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR\r\n";

/** A fresh hub on the Settings page, signed in, with fake calendar and Todoist services. */
async function openSettings() {
  const store = new SettingsStore();
  await renderApp({
    store,
    sources: new LiveSources(store),
    outside: (url) => {
      if (url.pathname.endsWith(".ics")) return new Response(ICS);
      if (url.pathname === "/api/v1/projects") return Response.json({ results: [{ id: "p1", name: "Groceries" }, { id: "p2", name: "Chores" }] });
      return Response.json({ results: [], items: [] });
    },
  });
  fireEvent.click(screen.getByRole("button", { name: /Settings/ }));
  fireEvent.change(await screen.findByLabelText("Password"), { target: { value: "correct horse" } });
  fireEvent.click(screen.getByRole("button", { name: "Save password" }));
  await screen.findByRole("form", { name: "Calendars" });
  return store;
}

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

const press = (scope: ReturnType<typeof within>, name: string | RegExp) => fireEvent.click(scope.getByRole("button", { name }));

describe("calendar settings", () => {
  it("adds, reorders and removes calendars, and the calendar screen follows", async () => {
    const store = await openSettings();
    const names = () => store.get().calendars.map((c) => c.name);
    const form = within(screen.getByRole("form", { name: "Calendars" }));

    for (const name of ["Family", "Work"]) {
      press(form, "Add calendar");
      const row = within(form.getByRole("group", { name: "New calendar" }));
      fireEvent.change(row.getByLabelText("iCal address"), { target: { value: `https://example.com/${name}.ics` } });
      fireEvent.change(row.getByLabelText("Name"), { target: { value: name } });
    }
    press(form, "Save");
    await waitFor(() => expect(names()).toEqual(["Family", "Work"]));
    expect(new Set(store.get().calendars.map((c) => c.color)).size).toBe(2);
    await waitFor(() => expect(form.getAllByPlaceholderText(/Saved \(example\.com\)/)).toHaveLength(2));

    press(form, "Move Work up");
    press(form, "Save");
    await waitFor(() => expect(names()).toEqual(["Work", "Family"]));

    press(form, "Remove Family");
    press(form, "Save");
    await waitFor(() => expect(names()).toEqual(["Work"]));
    expect(store.get().calendars[0].url).toBe("https://example.com/Work.ics");

    fireEvent.click(screen.getByRole("button", { name: /Calendar$/ }));
    expect(await screen.findByRole("button", { name: "Work" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Family" })).not.toBeInTheDocument();
  });
});

describe("list settings", () => {
  it("connects Todoist, picks lists, and disconnects", async () => {
    const store = await openSettings();
    const form = within(screen.getByRole("form", { name: "Lists (Todoist)" }));
    fireEvent.change(form.getByLabelText(/API token/), { target: { value: "tok" } });
    press(form, "Save");
    fireEvent.click(await form.findByRole("button", { name: "+ Chores" }));
    press(form, "+ Groceries");
    press(form, "Save");
    await waitFor(() => expect(store.get().todoist).toEqual({ token: "tok", lists: [{ id: "p2", name: "Chores" }, { id: "p1", name: "Groceries" }] }));

    press(form, "Disconnect Todoist");
    await waitFor(() => expect(store.get().todoist).toEqual({ token: "", lists: [] }));
  });
});
