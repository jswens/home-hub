/**
 * Dev harness: mounts <home-hub-panel> outside Home Assistant.
 * With VITE_HA_URL and VITE_HA_TOKEN in .env.local it talks to your real HA;
 * otherwise it uses mock data.
 */
import "../panel";
import type { HomeHubPanel } from "../panel";
import { createMockHass } from "../hass/mockHass";
import { connectDevHass } from "../hass/devConnection";

const panel = document.createElement("home-hub-panel") as HomeHubPanel;
const url = import.meta.env.VITE_HA_URL as string | undefined;
const token = import.meta.env.VITE_HA_TOKEN as string | undefined;

if (url && token) {
  panel.source = "dev-live";
  document.body.append(panel);
  connectDevHass(url, token, (hass) => {
    panel.hass = hass;
  }).catch((err) => {
    console.error("Could not connect to Home Assistant, falling back to mock data", err);
    panel.source = "mock";
    panel.hass = createMockHass();
  });
} else {
  panel.source = "mock";
  panel.hass = createMockHass();
  document.body.append(panel);
}
