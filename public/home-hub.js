// Home Hub loader. Home Assistant loads this small file via panel_custom's
// module_url and caches it for a month; it never changes. It reads
// version.json (never cached) and imports the matching app build, so a new
// build shows up on every screen after a page reload, with no HA restart.
const base = new URL(".", import.meta.url);
let version = "";
try {
  const res = await fetch(new URL(`version.json?t=${Date.now()}`, base), { cache: "no-store" });
  if (res.ok) version = (await res.json()).version ?? "";
} catch {
  // Fall back to whatever build the browser has.
}
await import(new URL(`home-hub-panel.js${version ? `?v=${encodeURIComponent(version)}` : ""}`, base).href);
