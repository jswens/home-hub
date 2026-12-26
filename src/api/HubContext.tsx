import { createContext, useContext, type ReactNode } from "react";
import type { HubInfo } from "../../shared/types";
import { usePolled } from "./usePolled";

const REFRESH_MS = 60_000;

interface HubContextValue {
  hub: HubInfo;
  /** Set while the server can't be reached; `hub` is then the last known state. */
  error?: string;
  /** Picks up changed settings at once. */
  reloadHub(): Promise<void>;
}

const HubContext = createContext<HubContextValue | undefined>(undefined);

export function useHub(): HubContextValue {
  const value = useContext(HubContext);
  if (!value) throw new Error("useHub must be used inside HubProvider");
  return value;
}

export function HubProvider({ children }: { children: ReactNode }) {
  const { data, error, reload } = usePolled<HubInfo>("/hub", REFRESH_MS);
  if (!data) {
    return (
      <div className="hub hub--starting">
        <p role="status">{error ?? "Loading…"}</p>
        {error && (
          <button type="button" className="btn btn--text" onClick={() => void reload()}>
            Try again
          </button>
        )}
      </div>
    );
  }
  return <HubContext.Provider value={{ hub: data, error, reloadHub: reload }}>{children}</HubContext.Provider>;
}
