/**
 * Layout is chosen from the panel's own size (not the device type), so the
 * same app works on the portrait kitchen monitor, computers, tablets and phones.
 */
export type LayoutKind = "kiosk" | "desktop" | "tablet" | "phone";

export interface Layout {
  kind: LayoutKind;
  /** Number of day columns on the agenda. */
  dayCount: number;
  /** Where navigation lives. */
  nav: "bottom" | "rail";
}

export function layoutFor(width: number, height: number): Layout {
  const portrait = height >= width;
  if (width < 700) return { kind: "phone", dayCount: 1, nav: "bottom" };
  if (portrait && width >= 1000) return { kind: "kiosk", dayCount: 3, nav: "bottom" };
  if (!portrait && width >= 1100) return { kind: "desktop", dayCount: width >= 1600 ? 5 : 3, nav: "rail" };
  return { kind: "tablet", dayCount: portrait ? 2 : 3, nav: "bottom" };
}
