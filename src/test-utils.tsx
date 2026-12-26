import { render, screen } from "@testing-library/react";
import { createApp } from "../server/app";
import { demoMeals, DemoSources } from "../server/demo";
import { MealStore } from "../server/meals";
import type { Sources } from "../server/sources";
import { SettingsStore } from "../server/store";
import { HubProvider } from "./api/HubContext";
import { App } from "./components/App";

interface Options {
  store?: SettingsStore;
  sources?: Sources;
  meals?: MealStore;
  kiosk?: boolean;
  /** Answers requests the server makes to outside services. */
  outside?: (url: URL, init: RequestInit) => Response | Promise<Response>;
}

/** Runs the real server in memory (demo data by default) and sends the app's requests to it. */
export async function renderApp({ store = new SettingsStore(), sources = new DemoSources(), meals = new MealStore(undefined, demoMeals()), kiosk = false, outside }: Options = {}) {
  const server = createApp({ store, sources, meals, demo: sources instanceof DemoSources });
  let cookie = "";
  const network = { down: false };
  vi.stubGlobal("fetch", async (path: string, init: RequestInit = {}) => {
    if (!path.startsWith("/")) return outside ? outside(new URL(path), init) : new Response(null, { status: 404 });
    if (network.down) throw new TypeError("Failed to fetch");
    const res = await server.request(`http://hub.local${path}`, { ...init, headers: { ...init.headers, cookie } });
    cookie = res.headers.get("set-cookie")?.split(";")[0] ?? cookie;
    return res;
  });
  render(
    <HubProvider>
      <App kiosk={kiosk} />
    </HubProvider>,
  );
  await screen.findByRole("navigation");
  return { store, meals, network };
}
