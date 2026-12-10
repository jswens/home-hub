# Home Hub

A custom kitchen touchscreen dashboard (think Skylight calendar, built for our own needs). It runs as a **Home Assistant custom panel**, shown full-screen on the portrait kitchen monitor via the HAOSKiosk add-on, and works on any computer, tablet or phone signed in to Home Assistant.

- Multiple Google calendars in a day-by-day view (3+ days)
- Planned meals per day from Mealie, tap through to the recipe
- Todoist lists, switchable
- Touch-first navigation, responsive layouts (kiosk portrait, desktop, tablet, phone)
- Home Assistant automations dashboard

See [docs/PLAN.md](docs/PLAN.md) for the architecture and milestones.

| Kitchen monitor (portrait) | Recipe | Phone: week of meals |
|---|---|---|
| <img src="docs/screenshots/kiosk.png" width="260"> | <img src="docs/screenshots/kiosk-recipe.png" width="260"> | <img src="docs/screenshots/phone-meals.png" width="180"> |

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

1. Build, then copy `dist/home-hub.js`, `dist/home-hub-panel.js` and `dist/version.json` to `/config/www/home-hub/` on the Pi (SSH or Samba add-on). CI also uploads the built files as an artifact on every push.
2. Add to `configuration.yaml` and restart HA:

   ```yaml
   panel_custom:
     - name: home-hub-panel
       sidebar_title: Home Hub
       sidebar_icon: mdi:view-dashboard
       url_path: home-hub
       module_url: /local/home-hub/home-hub.js
       require_admin: false
       config:
         calendars:
           - entity: calendar.family
             name: Family
             color: "#5aa9ff"
           - entity: calendar.john
             color: "#ff8a5b"
         mealie:
           url: http://homeassistant.local:9925
   ```

   `home-hub.js` is a tiny loader that never changes. It reads `version.json` and loads the matching build, so later updates only need the files copied and the page reloaded, without restarting HA. Home Assistant tells browsers to cache `/local` files for a month, and the loader gets around that.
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

### Meals (Mealie)

Meals come from the [Mealie integration](https://www.home-assistant.io/integrations/mealie/) in Home Assistant (Mealie 3.7 or newer). With one Mealie integration set up, Home Hub finds it on its own. Each day's meals show under that day on the calendar, and the **Meals** screen shows the next 7 days. Tap a meal that has a recipe to open it full screen. You can tap ingredients and steps to cross them off, and the screen stays awake while a recipe is open.

| Option under `mealie:` | Default | What it does |
|---|---|---|
| `url` | none | Mealie's own address, e.g. `http://homeassistant.local:9925`. Enables recipe photos and an "Open in Mealie" link. |
| `meal_types` | breakfast, lunch, dinner, side, dessert, snack, drink | Which meal types to show, in this order |
| `config_entry_id` | auto | Only needed if you have more than one Mealie integration |

### Lists (Todoist)

Lists come from Home Assistant's to-do entities. With the [Todoist integration](https://www.home-assistant.io/integrations/todoist/), each Todoist project shows up as a `todo.*` entity. On the **Lists** screen you can switch lists with the tabs, tap an item to check it off, see completed items, and add new ones. Changes sync live in both directions. Each device remembers which list it last showed.

`lists` is optional. Each entry is a plain entity id or `{ entity, name }`, and the first entry is the default list. If you leave it out, every to-do list is shown, sorted by name.

```yaml
config:
  lists:
    - todo.groceries
    - entity: todo.household
      name: Chores
```

### Kiosk mode

`?kiosk=1` turns on kitchen-only behaviour: after 2 minutes without a touch, it returns to the calendar on today.
