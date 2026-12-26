# Home Hub

A custom kitchen touchscreen dashboard (think Skylight calendar, built for our own needs). It's a self-contained web app: run it on any always-on machine at home, then open it on the kitchen monitor, phones, tablets and computers.

- Several calendars in a day-by-day view (Google, Outlook, iCloud, or anything with an iCal link)
- A built-in meal planner and recipe book: plan the week, tap through to the recipe
- Todoist lists: switch between them, add items, tick them off
- A password-protected Settings page
- Layouts for the portrait kitchen monitor, desktop, tablet and phone

See [docs/PLAN.md](docs/PLAN.md) for the design and what's next.

| Kitchen monitor | Settings | Phone |
|---|---|---|
| <img src="docs/screenshots/kiosk.png" width="260"> | <img src="docs/screenshots/settings.png" width="300"> | <img src="docs/screenshots/phone-lists.png" width="180"> |

## Try it with demo data

Needs [Node](https://nodejs.org) 22.18 or newer.

```bash
npm install
npm run dev:demo     # http://localhost:5173
```

## Install

### With Docker

```bash
docker compose up -d --build
```

Home Hub is then at `http://<machine>:8080`. Set `TZ` in `compose.yaml` to your time zone.

### Without Docker

```bash
npm ci
npm run build
npm start            # http://localhost:8080
```

### Kitchen monitor

Open `http://<machine>:8080/?kiosk=1` in a full-screen browser. `kiosk=1` makes it go back to today when nobody has touched it for a while, and reload by itself after an update.

## First setup

Open **Settings** from a computer, where pasting is easy, and choose a password.

| Section | What to paste | Where to find it |
|---|---|---|
| Calendars | Secret address in iCal format | [Google Calendar](https://calendar.google.com) on a computer: Settings, pick the calendar, Integrate calendar |
| Lists | API token, then pick the lists | Todoist: Settings, Integrations, Developer |

On any screen, tapping a calendar's name hides or shows it on that device only.

## Meals and recipes

Nothing to connect. On the **Meals** screen, **Plan** shows a week at a time and **Recipes** holds your recipes. When writing a recipe, put one ingredient or step on each line; a line ending in a colon ("For the sauce:") becomes a heading. Lists pasted from a website lose their bullets and numbers by themselves.

They're saved in `meals.json`, in the same folder as `settings.json`. **It's the only copy, so back it up.**

## Security

- **Keep Home Hub on your home network.** Anyone who can open it can see your calendars, meals and lists, and change meals, recipes and list items. Only Settings needs the password. To use it away from home, use a VPN such as Tailscale.
- `settings.json` holds your tokens and private calendar links, unencrypted. Treat backups of it as secret.
- Forgot the password? Stop Home Hub, delete the `"admin"` part of `settings.json`, start it again and choose a new one.

## Server options

Set these as environment variables.

| Name | Default | What it does |
|---|---|---|
| `PORT` | `8080` | Port to listen on |
| `HUB_DATA` | `data` (`/data` in Docker) | Folder for `settings.json` and `meals.json` |
| `HUB_HOSTS` | none | Extra host names, comma-separated. IP addresses, single-word names, and names ending in `.local`, `.lan`, `.home`, `.internal`, `.home.arpa` or `.ts.net` always work |
| `HUB_DEMO` | off | `1` shows made-up data and saves nothing |

## Development

```bash
npm run dev          # server and web app with live reload, using your saved settings
npm test
npm run test:live    # checks a hub that's running now; reads only, changes nothing
npm run typecheck
npm run build
```

`test:live` looks at `http://localhost:8080`. To check another hub, set `HUB_URL`. Services that aren't connected yet are skipped.
