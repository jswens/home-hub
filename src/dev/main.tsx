/**
 * Dev harness: mounts <home-hub-panel> outside Home Assistant.
 * With VITE_HA_URL and VITE_HA_TOKEN in .env.local it talks to your real HA;
 * otherwise it uses mock data. VITE_HUB_CONFIG (JSON) stands in for the
 * panel's `config:` block from configuration.yaml.
 */
import "../panel";
import type { HomeHubPanel } from "../panel";
import type { HubConfig } from "../config";
import { createMockHass } from "../hass/mockHass";
import { connectDevHass } from "../hass/devConnection";

const panel = document.createElement("home-hub-panel") as HomeHubPanel;
const url = import.meta.env.VITE_HA_URL as string | undefined;
const token = import.meta.env.VITE_HA_TOKEN as string | undefined;
const rawConfig = import.meta.env.VITE_HUB_CONFIG as string | undefined;

const mockConfig: HubConfig = {
  calendars: [
    { entity: "calendar.family", name: "Family", color: "#5aa9ff" },
    { entity: "calendar.john", name: "John", color: "#ff8a5b" },
  ],
};

function parseConfig(): HubConfig | undefined {
  if (!rawConfig) return undefined;
  try {
    return JSON.parse(rawConfig) as HubConfig;
  } catch (err) {
    console.error("VITE_HUB_CONFIG is not valid JSON", err);
    return undefined;
  }
}

if (url && token) {
  panel.source = "dev-live";
  panel.panel = { config: parseConfig() ?? {} };
  document.body.append(panel);
  connectDevHass(url, token, (hass) => {
    panel.hass = hass;
  }).catch((err) => {
    console.error("Could not connect to Home Assistant, falling back to mock data", err);
    panel.source = "mock";
    panel.panel = { config: mockConfig };
    panel.hass = createMockHass();
  });
} else {
  panel.source = "mock";
  panel.panel = { config: parseConfig() ?? mockConfig };
  panel.hass = createMockHass();
  document.body.append(panel);
}
