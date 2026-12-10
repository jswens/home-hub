# Home Hub build plan

_Status: in progress (updated 2026-12-09). Milestones 1–4 done; running on HA._

## 1. Goal

A kitchen wall display, similar in spirit to a Skylight calendar, that shows the next few days of family calendars, planned meals with recipes, Todoist lists, and Home Assistant automations. It runs on the existing Raspberry Pi running Home Assistant (HA) and is driven entirely by the monitor's touchscreen.

## 2. Key decision: how to build it

| Option | Pros | Cons |
|---|---|---|
| **A. Lovelace dashboard + custom cards** | Fastest start; lots of community cards (calendar, todo, Mealie); auth handled by HA | Layout is constrained to HA's grid/sections; a polished, Skylight-like multi-day view fights the card model; heavy theming/card-mod hacks |
| **B. Standalone web app on the Pi** (e.g. Next.js in a container/add-on) | Full design freedom; familiar Next.js stack | Has to handle its own auth to HA (long-lived token), its own Google/Todoist OAuth if not going through HA, plus a Node server competing with HA for Pi RAM/CPU |
| **C. Standalone UI hosted as an HA custom panel** (recommended) | Full-screen, fully custom UI; HA passes the logged-in `hass` connection to the panel, so no tokens or OAuth in our code; all data comes from HA integrations; static bundle, no extra server on the Pi | UI must be packaged as a web component; tied to HA (acceptable, HA is the hub) |

**Recommendation: Option C.** Build a React + TypeScript app (Vite) packaged as a single custom element, registered as an HA `panel_custom`. HA becomes the only backend:

- Google Calendar → HA **Google Calendar** integration (`calendar.*` entities, `calendar.get_events`).
- Todoist → HA **Todoist** integration (`todo.*` entities per project, `todo.get_items`, `todo.update_item`).
- Meals/recipes → HA **Mealie** integration (see §4).
- Automations → `automation.*` and `script.*` entities, toggled/triggered via HA services.

This keeps secrets and OAuth in HA, lets the app subscribe to live state over HA's existing WebSocket connection, and avoids running a second server on the Pi. If we ever outgrow it, the same React app can be lifted into a standalone app with `home-assistant-js-websocket` and a token.

### Getting it onto the monitor

The Pi runs **Home Assistant OS** (confirmed), so there is no desktop to run a browser. Use the **HAOSKiosk** add-on, which runs a kiosk browser on the Pi's HDMI output with touch input, pointed at our panel URL (`http://localhost:8123/home-hub`). The monitor is mounted in **portrait**; HAOSKiosk's rotation setting (or the X display rotation it exposes) turns the output 90°, and touch input must be rotated to match. Verify both in Milestone 0.

### Using it on other devices

Because it is an HA panel, the same app opens on any computer, phone or tablet logged into HA: in a browser at `/home-hub` or in the HA Companion app sidebar, including remotely if HA remote access (e.g. Nabu Casa) is set up. No extra hosting or login is needed.

A dedicated HA user (e.g. `kitchen`, non-admin) is used for the kiosk login. The panel can be set `require_admin: false` and hidden from other users' sidebars.

## 3. Screens and interaction

Large touch targets (≥ 56 px), no hover-dependent UI, swipe + buttons for every gesture.

### Responsive layouts

The primary target is the kitchen monitor: **2K in portrait (~1440×2560, to be confirmed)**. The layout is fully responsive, driven by CSS container queries and the viewport's width and orientation, not by device detection:

| Layout | When | Agenda | Navigation |
|---|---|---|---|
| **Kiosk portrait** (primary) | tall, ≥ 1000 px wide | 3 day columns across the top ~60%; meals row under each day; lists/automations preview panel at the bottom | bottom nav bar, large clock header |
| **Desktop / tablet landscape** | wide, ≥ 1100 px | 3–5 day columns; side panel for lists | left nav rail |
| **Tablet portrait** | 700–1000 px wide | 2–3 day columns | bottom nav bar |
| **Phone** | < 700 px wide | 1 day at a time, swipe between days; meals inline | bottom tab bar |

Text and spacing scale with `clamp()` so the kiosk is readable from across the kitchen and the phone view stays compact. Kiosk-only behaviours (idle return-to-home, night dimming, screen-awake) turn on with a `?kiosk=1` URL flag so they don't affect phones and computers.

1. **Home / Agenda (default)**
   - Columns for Today + next 2 days (configurable 3–7); swipe left/right or arrow buttons to move by day; "Today" button to snap back.
   - Each column: date header, weather icon/high-low (from an HA `weather.*` entity, nice-to-have), all-day events strip, timed events list color-coded per calendar.
   - Bottom of each column: meal slots (breakfast/lunch/dinner as planned); tap a meal → recipe view.
   - Calendar filter chips (per person/calendar) to show/hide.
2. **Recipe view** (full-screen overlay): image, ingredients, steps in large type, servings; "keep screen awake" while open; back button.
3. **Lists**: tabs for each Todoist project (e.g. Groceries, Chores); check off items with a tap; add item with on-screen keyboard (stretch).
4. **Home controls / Automations**: grid of tiles for chosen automations and scripts: on/off toggle for automations, "Run" for scripts/scenes, last-triggered time. Optional favourites (lights, thermostat).
5. **Admin page** (Settings): an in-app screen, shown only to Home Assistant admins, to change Home Hub without editing YAML or restarting HA. See §4a.
6. **Persistent chrome**: left or bottom nav rail (Agenda, Meals week view, Lists, Home), clock/date. Idle behaviour: return to Agenda after N minutes; optional dim/photo screensaver at night (stretch).

## 4. Meal planning and recipes

**Decided (2026-12-08): Mealie.** Install the Mealie add-on, add the HA Mealie integration, and read meal plans via `mealie.get_mealplan` and recipes via `mealie.get_recipe`. The options considered are below for reference.

| Source | How it fits | Notes |
|---|---|---|
| **Mealie** (recommended) | Self-hosted recipe manager; runs as an HA add-on; HA integration exposes meal-plan calendars and `mealie.get_mealplan` / `mealie.get_recipe` actions | Recipe import from any URL; we can show the full recipe on the hub. Needs initial recipe import. |
| Google Calendar "Meals" calendar | Plan meals as all-day events, recipe URL in the description | Zero new tools, but recipes open as web pages (ads, poor touch UX) and nothing structured. |
| Todoist "Meal plan" project | Tasks with due dates + recipe links | Same weakness as above. |
| Paprika / Plan to Eat / other app | Depends on API availability | Most lack HA integrations; more custom code. |

## 4a. Admin page

**Requirement (added 2026-12-09):** settings are managed from an admin page inside Home Hub.

- **Who:** visible only to HA users with `is_admin`. The kiosk user (non-admin) and family phones never see it. An admin can open it from a gear icon in the nav.
- **What it manages:**
  - Calendars: pick from HA's `calendar.*` entities, rename, choose a color, reorder, add/remove.
  - Meals: which Mealie integration to use (auto-detected), which meal types to show (breakfast/lunch/dinner/…), Mealie URL for images and "open in Mealie".
  - Lists: which Todoist `todo.*` lists appear, their order and the default list.
  - Home tiles: which automations, scripts and scenes appear, their order and labels.
  - Display: number of days per layout, idle timeout, night dimming hours.
- **Where settings live:** Home Assistant's built-in frontend system storage (`frontend/set_system_data`, key `home_hub`). Only admins can write it; every logged-in user, including the kiosk, can read it and gets changes live via `frontend/subscribe_system_data`. Settings are stored in HA's `.storage`, so they're included in HA backups. No custom integration or extra add-on needed.
- **YAML stays as defaults:** the `config:` block in `panel_custom` is the starting point; anything saved from the admin page overrides it. A "Reset to YAML defaults" button clears the saved settings.
- **Per-device choices** (e.g. hiding a calendar on one screen) stay in that browser's local storage and are separate from admin settings.

## 5. Tech stack

- React 19 + TypeScript, built with Vite in library mode to one ES module defining `<home-hub-panel>`.
- Styling: CSS modules or Tailwind; app ships its own theme (light/dark, kitchen-friendly high contrast).
- Data layer: thin hooks over the `hass` object (`useEntities`, `useCalendarEvents`, `useTodoItems`, `useMealPlan`) using `hass.callWS` / `hass.callService` and WebSocket subscriptions; TanStack Query for caching/refresh.
- Dates: `date-fns` / `Temporal` polyfill.
- Dev loop: `vite dev` against a real HA instance using `home-assistant-js-websocket` + a dev-only long-lived token in `.env.local` (git-ignored), so the UI can be developed on the PC without deploying.
- Tests: Vitest + React Testing Library for data hooks and layout logic; Playwright screenshots at each layout size (kiosk 1440×2560, desktop 1920×1080, tablet 820×1180, phone 390×844).
- Config: a `home-hub.yaml` / JSON in HA `config/www/home-hub/` (or panel `config:` block) listing calendars + colors, Todoist lists, automation tiles, meal sources.

## 6. Deployment

1. `npm run build` → `dist/home-hub-panel.js`.
2. Copy to HA `config/www/home-hub/` (Samba/SSH add-on, or a GitHub Action / script that `scp`s it).
3. Register in `configuration.yaml`:
   ```yaml
   panel_custom:
     - name: home-hub-panel
       sidebar_title: Home Hub
       sidebar_icon: mdi:view-dashboard
       url_path: home-hub
       module_url: /local/home-hub/home-hub-panel.js
       require_admin: false
   ```
4. Point HAOSKiosk at `/home-hub`.
5. Later: cache-busting version query on `module_url`; optionally package as a HACS repo.

## 7. Milestones

| # | Milestone | Done when |
|---|---|---|
| 0 | **Prereqs** | Confirm HA install type, Pi/monitor details; install Mealie add-on and the Google Calendar, Todoist and Mealie integrations; create kiosk user; HAOSKiosk shows a stock dashboard on the monitor with working touch |
| 1 | **Skeleton** | Vite/React/TS repo, panel loads in HA sidebar and on the kiosk, responsive shell (kiosk portrait, desktop, tablet, phone) with nav + 4 empty screens, dev loop against live HA |
| 2 | **Calendar agenda** | 3-day view from multiple calendars, colors, all-day events, swipe/day paging, live refresh |
| 3 | **Meals + recipes** | Meal slots per day, recipe overlay, week meal view |
| 4 | **Todoist lists** | List tabs, check off items, live updates |
| 5 | **Automations** | Configurable tile grid, toggle/run, status |
| 6 | **Admin page** | Admin-only Settings screen editing calendars, meals, lists, home tiles and display options; saved to HA system storage and applied live on every device |
| 7 | **Polish** | Idle return-to-home, night dimming, weather, error/offline states, performance check on the Pi |
| 8 | **Deploy automation** | One command (or GitHub Action) to build + push to HA |

## 8. Open questions for John

1. ~~Meal/recipe source~~ Decided: Mealie.
2. ~~HA install type~~ HA OS. Monitor: 2K, portrait (confirm exact resolution, e.g. 1440×2560). Pi model/RAM still to confirm.
3. Which Google calendars and how many people; are they all in one Google account or several (HA's integration needs one config entry per account)?
4. Which Todoist projects should appear as lists?
5. Which automations/scripts should be on the dashboard?
6. Anything from Skylight you specifically want (chore charts, photo screensaver, rewards)?
