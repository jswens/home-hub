# Home Hub

A custom kitchen touchscreen dashboard (think Skylight calendar, built for our own needs). It runs as a **Home Assistant custom panel**, shown full-screen on the portrait kitchen monitor via the HAOSKiosk add-on, and works on any computer, tablet or phone signed in to Home Assistant.

- Multiple Google calendars in a day-by-day view (3+ days)
- Planned meals per day from Mealie, tap through to the recipe
- Todoist lists, switchable
- Touch-first navigation, responsive layouts (kiosk portrait, desktop, tablet, phone)
- Home Assistant automations dashboard

See [docs/PLAN.md](docs/PLAN.md) for the architecture and milestones.

| Kitchen monitor (portrait) | Phone |
|---|---|
| <img src="docs/screenshots/kiosk.png" width="300"> | <img src="docs/screenshots/phone.png" width="200"> |

## Development

Requires Node 22+.

```bash
npm install
npm run dev        # http://localhost:5173 with mock data
```

To develop against your real Home Assistant, copy `.env.example` to `.env.local` (git-ignored) and fill in `VITE_HA_URL` and a long-lived access token (HA → Profile → Security). The badge in the header shows whether you're on mock data or live dev data; it disappears inside Home Assistant.

Resize the browser window (or use device emulation) to see each layout. Layout is picked from the panel's size: phone < 700 px wide, kiosk = portrait ≥ 1000 px wide, desktop = landscape ≥ 1100 px wide, tablet otherwise.

```bash
npm test           # unit tests (Vitest)
npm run typecheck
npm run build      # → dist/home-hub-panel.js
```

## Install in Home Assistant

1. Build, then copy `dist/home-hub-panel.js` to `/config/www/home-hub/` on the Pi (Samba share or SSH add-on). CI also uploads the built file as an artifact on every push.
2. Add to `configuration.yaml` and restart HA:

   ```yaml
   panel_custom:
     - name: home-hub-panel
       sidebar_title: Home Hub
       sidebar_icon: mdi:view-dashboard
       url_path: home-hub
       module_url: /local/home-hub/home-hub-panel.js?v=1
       require_admin: false
       config:
         calendars:
           - entity: calendar.family
             name: Family
             color: "#5aa9ff"
           - entity: calendar.john
             color: "#ff8a5b"
   ```

   Bump `?v=` after each update so browsers pick up the new file.
3. Open **Home Hub** in the HA sidebar.
4. Kitchen monitor: in the HAOSKiosk add-on, set the URL to `http://localhost:8123/home-hub?kiosk=1` and rotate the display and touch input to portrait.

## Configuration

Settings live under `config:` in the `panel_custom` entry above. Home Assistant reads them at startup, so restart HA after changing them.

### Calendars

`calendars` is a list in display order. Each entry is a calendar entity, either as a plain id (`- calendar.family`) or with options:

| Option | Required | Default |
|---|---|---|
| `entity` | yes | |
| `name` | no | the entity's friendly name |
| `color` | no | next color in the built-in palette |

To add a calendar later, first add it to Home Assistant (for Google, add the account or calendar through the Google Calendar integration), then add its entity here and restart. If `calendars` is left out, every calendar entity is shown except Mealie's meal-plan calendars. An entity that doesn't exist shows as a dashed chip, so typos are easy to spot.

On each screen you can tap a calendar's chip to hide or show it. That choice is saved in that browser only, so the kitchen screen and your phone can show different calendars.

### Kiosk mode

`?kiosk=1` turns on kitchen-only behaviour: after 2 minutes without a touch, it returns to the calendar on today.
