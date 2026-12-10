import { useCallback, useRef, useState } from "react";
import { useHass } from "../hass/HassContext";
import { isKioskMode, useIdle, useLayout, useNow } from "../lib/hooks";
import { formatClock, formatLongDate } from "../lib/dates";
import { Nav, type ScreenId } from "./Nav";
import { AgendaScreen } from "../screens/AgendaScreen";
import { MealsScreen } from "../screens/MealsScreen";
import { ListsScreen } from "../screens/ListsScreen";
import { HomeScreen } from "../screens/HomeScreen";
import { RecipeContext } from "../meals/RecipeContext";
import { RecipeView } from "../meals/RecipeView";
import type { PlannedMeal } from "../meals/mealie";

const IDLE_RESET_MS = 2 * 60_000;

export function App({ kiosk = isKioskMode() }: { kiosk?: boolean }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const layout = useLayout(rootRef);
  const now = useNow();
  const { source } = useHass();
  const [screen, setScreen] = useState<ScreenId>("agenda");
  // Bumped to make the agenda snap back to today.
  const [agendaResetKey, setAgendaResetKey] = useState(0);

  const [openMeal, setOpenMeal] = useState<PlannedMeal | null>(null);
  const closeRecipe = useCallback(() => setOpenMeal(null), []);

  const selectScreen = useCallback((id: ScreenId) => {
    setOpenMeal(null);
    setScreen(id);
  }, []);

  const goHome = useCallback(() => {
    setOpenMeal(null);
    setScreen("agenda");
    setAgendaResetKey((k) => k + 1);
  }, []);
  useIdle(kiosk, IDLE_RESET_MS, goHome);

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
        {source !== "home-assistant" && <div className="hub__badge">{source === "mock" ? "Mock data" : "Dev"}</div>}
      </header>
      <RecipeContext.Provider value={setOpenMeal}>
        <main className="hub__main">
          {screen === "agenda" && <AgendaScreen key={agendaResetKey} today={now} dayCount={layout.dayCount} />}
          {screen === "meals" && <MealsScreen today={now} />}
          {screen === "lists" && <ListsScreen now={now} />}
          {screen === "home" && <HomeScreen />}
        </main>
        {openMeal && <RecipeView meal={openMeal} onClose={closeRecipe} />}
      </RecipeContext.Provider>
      <Nav current={screen} onSelect={selectScreen} placement={layout.nav} />
    </div>
  );
}
