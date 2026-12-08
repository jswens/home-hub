import { createContext, useContext } from "react";
import type { HassLike, HassSource } from "./types";

export interface HassContextValue {
  hass: HassLike | undefined;
  source: HassSource;
}

export const HassContext = createContext<HassContextValue>({ hass: undefined, source: "mock" });

export function useHass(): HassContextValue {
  return useContext(HassContext);
}

/** Entities whose id starts with `domain.`. */
export function useEntitiesOfDomain(domain: string) {
  const { hass } = useHass();
  if (!hass) return [];
  return Object.values(hass.states).filter((e) => e.entity_id.startsWith(`${domain}.`));
}
