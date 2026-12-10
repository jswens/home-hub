import type { HassLike, HassTarget } from "./types";

/** Calls an action that returns data (`return_response`) and gives back its response. */
export async function callServiceWithResponse<T>(
  hass: HassLike,
  domain: string,
  service: string,
  serviceData: Record<string, unknown> = {},
  target?: HassTarget,
): Promise<T> {
  const result = await hass.callWS<{ response: T }>({
    type: "call_service",
    domain,
    service,
    service_data: serviceData,
    ...(target ? { target } : {}),
    return_response: true,
  });
  return result?.response;
}

export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  const message = (err as { message?: unknown })?.message;
  return typeof message === "string" ? message : String(err);
}
