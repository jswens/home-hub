import {
  createConnection,
  createLongLivedTokenAuth,
  subscribeEntities,
  callService,
  type HassEntities as WsEntities,
} from "home-assistant-js-websocket";
import type { HassLike } from "./types";

/**
 * Dev-only: connect to a real Home Assistant with a long-lived token and call
 * `onUpdate` with a fresh hass-like object whenever entity state changes.
 * Never used in the built panel, which receives `hass` from Home Assistant.
 */
export async function connectDevHass(url: string, token: string, onUpdate: (hass: HassLike) => void) {
  const auth = createLongLivedTokenAuth(url, token);
  const connection = await createConnection({ auth });
  subscribeEntities(connection, (states: WsEntities) => {
    onUpdate({
      states: states as unknown as HassLike["states"],
      user: { name: "Dev" },
      callService: (domain, service, data, target) => callService(connection, domain, service, data, target),
      callWS: (msg) => connection.sendMessagePromise(msg),
      connection,
    });
  });
  return connection;
}
