import { useCallback, useEffect, useRef, useState } from "react";
import { useHub } from "../api/HubContext";
import { isKioskMode, useIdle, useLayout, useNow } from "../lib/hooks";
import { formatClock, formatLongDate } from "../../shared/dates";
import { Nav, type ScreenId } from "./Nav";
import { AgendaScreen } from "../screens/AgendaScreen";
import { MealsScreen } from "../screens/MealsScreen";
import { ListsScreen } from "../screens/ListsScreen";
import { SettingsScreen } from "../screens/SettingsScreen";
import { RecipeContext } from "../meals/RecipeContext";
import { RecipeView } from "../meals/RecipeView";
import type { PlannedMeal } from "../meals/meals";

export function App({ kiosk = isKioskMode() }: { kiosk?: boolean }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const layout = useLayout(rootRef);
  const now = useNow();
  const { hub, error } = useHub();
  const [screen, setScreen] = useState<ScreenId>("agenda");
  // Bumped to make the agenda snap back to today.
  const [agendaResetKey, setAgendaResetKey] = useState(0);

  const [openMeal, setOpenMeal] = useState<PlannedMeal | null>(null);
  const closeRecipe = useCallback(() => setOpenMeal(null), []);

  const selectScreen = useCallback((id: ScreenId) => {
    setOpenMeal(null);
    setScreen(id);
  }, []);

  // The build this page came from, so the kitchen screen can tell when a newer one is installed.
  const loadedVersion = useRef(hub.version);
  const [idle, setIdle] = useState(kiosk);
  useEffect(() => {
    if (kiosk && idle && hub.version !== loadedVersion.current) window.location.reload();
  }, [kiosk, idle, hub.version]);
  useEffect(() => {
    const onTouch = () => setIdle(false);
    window.addEventListener("pointerdown", onTouch, { passive: true });
    return () => window.removeEventListener("pointerdown", onTouch);
  }, []);

  const goHome = useCallback(() => {
    setIdle(true);
    setOpenMeal(null);
    setScreen("agenda");
    setAgendaResetKey((k) => k + 1);
  }, []);
  useIdle(kiosk, hub.display.idleMinutes * 60_000, goHome);

  return (
    <div
      ref={rootRef}
      className={`hub hub--${layout.kind} hub--nav-${layout.nav}`}
      data-layout={layout.kind}
      data-kiosk={kiosk || undefined}
    >
      <header className="hub__header">
        <div className="hub__clock">{formatClock(now)}</div>
        <div className="hub__date">{formatLongDate(now)}</div>
        {error ? <div className="hub__badge">Offline</div> : hub.demo && <div className="hub__badge">Demo data</div>}
      </header>
      <RecipeContext.Provider value={setOpenMeal}>
        <main className="hub__main">
          {screen === "agenda" && <AgendaScreen key={agendaResetKey} today={now} dayCount={layout.kind === "kiosk" ? hub.display.kioskDays : layout.dayCount} />}
          {screen === "meals" && <MealsScreen today={now} />}
          {screen === "lists" && <ListsScreen now={now} />}
          {screen === "settings" && <SettingsScreen />}
        </main>
        {openMeal && <RecipeView meal={openMeal} onClose={closeRecipe} />}
      </RecipeContext.Provider>
      <Nav current={screen} onSelect={selectScreen} placement={layout.nav} />
    </div>
  );
}
