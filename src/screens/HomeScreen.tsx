import { useEntitiesOfDomain } from "../hass/HassContext";

export function HomeScreen() {
  const automations = useEntitiesOfDomain("automation");
  const scripts = useEntitiesOfDomain("script");
  return (
    <section className="screen" aria-label="Home">
      <h1>Home</h1>
      <p className="placeholder">Automation and script tiles will appear here (Milestone 5).</p>
      <p>
        Connected: {automations.length} automations and {scripts.length} scripts found.
      </p>
    </section>
  );
}
