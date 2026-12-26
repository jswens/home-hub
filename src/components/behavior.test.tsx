import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { DemoSources } from "../../server/demo";
import { HubError } from "../../server/errors";
import { SettingsStore } from "../../server/store";
import { renderApp } from "../test-utils";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});

const open = (name: RegExp) => fireEvent.click(screen.getByRole("button", { name }));

describe("kitchen screen", () => {
  it("goes back to today after the chosen idle time, but not while someone is using it", async () => {
    const store = new SettingsStore();
    store.update({ display: { idleMinutes: 5, kioskDays: 3 } });
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await renderApp({ kiosk: true, store });
    open(/Lists/);
    act(() => void vi.advanceTimersByTime(4 * 60_000));
    fireEvent.pointerDown(document.body);
    act(() => void vi.advanceTimersByTime(4 * 60_000));
    expect(screen.getByRole("region", { name: "Lists" })).toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(61_000));
    expect(screen.getByRole("region", { name: "Calendar" })).toBeInTheDocument();
  });

  it("stays put on other devices", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await renderApp({ kiosk: false });
    open(/Lists/);
    act(() => void vi.advanceTimersByTime(60 * 60_000));
    expect(screen.getByRole("region", { name: "Lists" })).toBeInTheDocument();
  });
});

describe("calendar", () => {
  const swipe = (from: [number, number], to: [number, number]) => {
    const target = screen.getAllByRole("article")[0];
    fireEvent(target, new MouseEvent("pointerdown", { bubbles: true, clientX: from[0], clientY: from[1] }));
    fireEvent(target, new MouseEvent("pointerup", { bubbles: true, clientX: to[0], clientY: to[1] }));
  };

  it("pages on a sideways swipe and ignores scrolling and taps", async () => {
    await renderApp();
    const today = screen.getByRole("button", { name: "Today" });
    swipe([300, 100], [290, 400]);
    swipe([300, 100], [280, 100]);
    expect(today).toBeDisabled();
    swipe([300, 100], [100, 110]);
    expect(today).toBeEnabled();
    swipe([100, 100], [300, 110]);
    expect(today).toBeDisabled();
  });

  it("names the calendar that couldn't be refreshed and still shows the rest", async () => {
    const sources = new DemoSources();
    const { calendars } = await sources.events();
    vi.spyOn(sources, "events").mockResolvedValue({ calendars: { ...calendars, john: { events: [], error: "Couldn't reach the calendar" } } } as never);
    await renderApp({ sources });
    expect(await screen.findByRole("alert")).toHaveTextContent("John may be out of date: Couldn't reach the calendar");
    expect(screen.getByText("Soccer practice")).toBeInTheDocument();
  });
});

describe("when something fails", () => {
  it("keeps the last events on screen and says it's offline", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { network } = await renderApp();
    await screen.findByText("Soccer practice");
    network.down = true;
    await act(async () => void (await vi.advanceTimersByTimeAsync(3 * 60_000)));
    expect(screen.getByText("Offline")).toBeInTheDocument();
    expect(screen.getByText("Soccer practice")).toBeInTheDocument();
    network.down = false;
    await act(async () => void (await vi.advanceTimersByTimeAsync(3 * 60_000)));
    expect(screen.queryByText("Offline")).not.toBeInTheDocument();
  });

  it("puts an item back when ticking it off didn't save", async () => {
    const sources = new DemoSources();
    vi.spyOn(sources, "setDone").mockRejectedValue(new HubError("Couldn't reach Todoist"));
    await renderApp({ sources });
    open(/Lists/);
    fireEvent.click(await screen.findByRole("checkbox", { name: /Milk/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't reach Todoist");
    expect(screen.getByRole("checkbox", { name: /Milk/ })).toHaveAttribute("aria-checked", "false");
  });

  it("keeps what was typed when adding an item fails", async () => {
    const sources = new DemoSources();
    vi.spyOn(sources, "addItem").mockRejectedValue(new HubError("Couldn't reach Todoist"));
    await renderApp({ sources });
    open(/Lists/);
    const input = await screen.findByRole("textbox", { name: "New item" });
    fireEvent.change(input, { target: { value: "Paper towels" } });
    open(/^Add$/);
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    await waitFor(() => expect(input).toHaveValue("Paper towels"));
  });
});
