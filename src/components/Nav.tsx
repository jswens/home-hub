export type ScreenId = "agenda" | "meals" | "lists" | "settings";

const ITEMS: { id: ScreenId; label: string; icon: string }[] = [
  { id: "agenda", label: "Calendar", icon: "📅" },
  { id: "meals", label: "Meals", icon: "🍽️" },
  { id: "lists", label: "Lists", icon: "✅" },
  { id: "settings", label: "Settings", icon: "⚙️" },
];

export function Nav({
  current,
  onSelect,
  placement,
}: {
  current: ScreenId;
  onSelect: (id: ScreenId) => void;
  placement: "bottom" | "rail";
}) {
  return (
    <nav className={`nav nav--${placement}`} aria-label="Screens">
      {ITEMS.map((item) => (
        <button
          key={item.id}
          type="button"
          className="nav__item"
          aria-current={current === item.id ? "page" : undefined}
          onClick={() => onSelect(item.id)}
        >
          <span className="nav__icon" aria-hidden="true">
            {item.icon}
          </span>
          <span className="nav__label">{item.label}</span>
        </button>
      ))}
    </nav>
  );
}
