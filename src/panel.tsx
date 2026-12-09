import { StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { App } from "./components/App";
import { HassContext } from "./hass/HassContext";
import { ConfigContext } from "./hass/ConfigContext";
import type { HubConfig } from "./config";
import type { HassLike, HassSource } from "./hass/types";
import css from "./styles/app.css?inline";

/**
 * <home-hub-panel>: the custom element Home Assistant loads via panel_custom.
 * HA sets the `hass`, `narrow`, `route` and `panel` properties on it and
 * updates `hass` on every state change; we re-render React with the new value.
 */
export class HomeHubPanel extends HTMLElement {
  private root?: Root;
  private _hass?: HassLike;
  /** Set by the dev harness; inside Home Assistant this stays "home-assistant". */
  source: HassSource = "home-assistant";

  set hass(value: HassLike | undefined) {
    this._hass = value;
    this.render();
  }
  get hass() {
    return this._hass;
  }

  private _panel?: { config?: HubConfig };
  private _config: HubConfig = {};

  /** HA passes the panel_custom entry here; `config` is the user's `config:` block. */
  set panel(value: { config?: HubConfig } | undefined) {
    this._panel = value;
    const config = value?.config ?? {};
    if (JSON.stringify(config) !== JSON.stringify(this._config)) this._config = config;
    this.render();
  }
  get panel() {
    return this._panel;
  }

  // HA also passes these; not used yet but accepted so HA can set them.
  narrow = false;
  route: unknown;

  connectedCallback() {
    if (!this.root) {
      const shadow = this.attachShadow({ mode: "open" });
      const style = document.createElement("style");
      style.textContent = css;
      const mount = document.createElement("div");
      mount.style.height = "100%";
      shadow.append(style, mount);
      this.root = createRoot(mount);
    }
    this.render();
  }

  disconnectedCallback() {
    this.root?.unmount();
    this.root = undefined;
    this.shadowRoot?.replaceChildren();
  }

  private render() {
    this.root?.render(
      <StrictMode>
        <HassContext.Provider value={{ hass: this._hass, source: this.source }}>
          <ConfigContext.Provider value={this._config}>
            <App />
          </ConfigContext.Provider>
        </HassContext.Provider>
      </StrictMode>,
    );
  }
}

if (!customElements.get("home-hub-panel")) {
  customElements.define("home-hub-panel", HomeHubPanel);
}
