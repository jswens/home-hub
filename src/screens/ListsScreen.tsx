import { useEntitiesOfDomain } from "../hass/HassContext";

export function ListsScreen() {
  const lists = useEntitiesOfDomain("todo");
  return (
    <section className="screen" aria-label="Lists">
      <h1>Lists</h1>
      <p className="placeholder">Todoist lists will be shown and checked off here (Milestone 4).</p>
      <p>Lists found in Home Assistant: {lists.length ? lists.map((l) => l.attributes.friendly_name ?? l.entity_id).join(", ") : "none yet"}</p>
    </section>
  );
}
