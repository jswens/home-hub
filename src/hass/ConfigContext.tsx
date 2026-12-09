import { createContext, useContext } from "react";
import type { HubConfig } from "../config";

export const ConfigContext = createContext<HubConfig>({});

export function useHubConfig(): HubConfig {
  return useContext(ConfigContext);
}
