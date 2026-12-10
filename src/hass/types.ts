/**
 * The subset of Home Assistant's frontend `hass` object that Home Hub uses.
 * Inside HA, the panel receives the real object; in dev we build a compatible
 * one from home-assistant-js-websocket or from mock data.
 */
export interface HassEntity {
  entity_id: string;
  state: string;
  attributes: Record<string, unknown> & { friendly_name?: string };
  last_changed: string;
  last_updated: string;
}

export type HassEntities = Record<string, HassEntity>;

export interface HassTarget {
  entity_id?: string | string[];
}

export interface HassLike {
  states: HassEntities;
  user?: { name: string; is_admin?: boolean };
  callService(
    domain: string,
    service: string,
    serviceData?: Record<string, unknown>,
    target?: HassTarget,
  ): Promise<unknown>;
  callWS<T>(msg: { type: string; [key: string]: unknown }): Promise<T>;
  /** The live WebSocket connection, for subscriptions (e.g. to-do list updates). */
  connection: HassConnection;
}

export interface HassConnection {
  /** Subscribes to a WebSocket command's events; resolves to an unsubscribe function. */
  subscribeMessage<T>(callback: (event: T) => void, msg: { type: string; [key: string]: unknown }): Promise<() => Promise<void>>;
}

/** Where the hass object came from; shown in the UI during development. */
export type HassSource = "home-assistant" | "dev-live" | "mock";
