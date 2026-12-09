import { layoutFor } from "./layout";

describe("layoutFor", () => {
  it.each([
    ["kitchen monitor, 2K portrait", 1440, 2560, "kiosk", 3, "bottom"],
    ["1080p portrait", 1080, 1920, "kiosk", 3, "bottom"],
    ["laptop", 1440, 900, "desktop", 3, "rail"],
    ["wide desktop", 1920, 1080, "desktop", 5, "rail"],
    ["tablet portrait", 820, 1180, "tablet", 2, "bottom"],
    ["small tablet landscape", 1024, 768, "tablet", 3, "bottom"],
    ["phone", 390, 844, "phone", 1, "bottom"],
  ] as const)("%s (%ix%i) → %s", (_name, w, h, kind, dayCount, nav) => {
    expect(layoutFor(w, h)).toEqual({ kind, dayCount, nav });
  });
});
