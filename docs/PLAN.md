# Home Hub build plan

_Status: standalone redesign, 2026-12-26. Replaces the Home Assistant panel design of 2026-12-08. Meals moved from Mealie into Home Hub the same day._

## 1. Goal

A kitchen wall display, similar in spirit to a Skylight calendar, that shows the next few days of family calendars, planned meals with recipes, and Todoist lists. It is driven by the monitor's touchscreen and also works on phones, tablets and computers at home.

**Decision (John, 2026-12-26): Home Hub does not depend on Home Assistant.** It is its own app. Connecting to Home Assistant through its API is a possible later addition (§7).

**Decision (John, 2026-12-26): Home Hub has its own meal and recipe planner.** It replaces the Mealie connection.

## 2. Architecture

```
 Kitchen screen ─┐                                   ┌─ Google and other calendars (iCal addresses)
 Phones, tablets ├─ browser ── Home Hub server ──────┴─ Todoist (lists)
 Computers      ─┘             web app + /api
                               settings.json, meals.json
```

One small Node server does two jobs: it serves the web app, and it talks to the outside services on the app's behalf.

- **Why a server at all?** Tokens and private calendar addresses must not sit in every browser, and the services don't allow direct calls from a web page. The server also shares results between screens, so more devices don't mean more requests.
- **Web app:** React and TypeScript, built with Vite. The screens are the ones built for the Home Assistant version.
- **Server:** Node 22.18 or newer runs the TypeScript directly, with no build step of its own. Hono handles requests.
- **Storage:** two JSON files, `settings.json` (holds secrets) and `meals.json` (recipes and the meal plan). No database: a household's recipes fit easily in a file that's read once at startup.
- **Updates on screen:** the app asks again regularly (lists every 30 seconds, meals every minute, calendars every 2).

| Folder | What it holds |
|---|---|
| `server/` | API, settings, password, meals and recipes (`meals.ts`), and one file per outside service (`ical.ts`, `todoist.ts`) |
| `shared/` | The data shapes the server and app agree on |
| `src/` | The web app |

## 3. Reaching each service

| Service | How | What's needed |
|---|---|---|
| Calendars | Each calendar's secret iCal address, read-only | Paste one link per calendar |
| Lists | Todoist API v1: read, add, tick off | A Todoist API token |

### Why iCal links and not Google sign-in

| | iCal link (chosen) | Google sign-in (OAuth) | Google service account |
|---|---|---|---|
| Setup | Copy a link per calendar | Create a Google Cloud project; approve access | Create a Google Cloud project; share each calendar with it |
| On a home network | Works | Google [rejects redirect addresses](https://developers.google.com/identity/protocols/oauth2/web-server#uri-validation) that are raw IPs or `.local` names, so it needs a workaround | Works |
| Other calendars (Outlook, iCloud, school) | Yes | No | No |
| Add or edit events from the hub | No | Yes | Yes |

Showing calendars is all the hub does today, so the simplest option wins. Two limits to know: the link is only offered for calendars you manage, and Google doesn't say how quickly a change reaches it. If changes turn out to arrive too slowly, or we want to add events from the kitchen, a service account is the next step. It would replace only `server/ical.ts`'s role for those calendars.

## 4. Settings and access

- The **Settings page** (John's admin page requirement) manages calendars, which meals to show, Todoist lists and the kitchen screen. New addresses and tokens are tried before they're saved.
- It's behind one password, chosen on first use. Sign-in lasts 30 minutes without use, because the kitchen screen is open to anyone walking past.
- **Everything else is open to anyone on the home network**, as a wall calendar is: they can see events, meals and lists, plan meals, change recipes, and add or tick off list items. Home Hub must not be exposed to the internet as it is. For use away from home, put it behind a VPN such as Tailscale.
- Saved tokens and calendar addresses are never sent back to a browser. The file is readable only by the server's user, but isn't encrypted.

## 5. Screens

Large touch targets, no hover, and a button for every swipe. The layout follows the window's size:

| Layout | When | Calendar | Navigation |
|---|---|---|---|
| Kitchen (2K portrait) | tall, 1000 px or wider | 3 days (up to 7 in Settings), meals under each | bottom |
| Desktop | wide, 1100 px or wider | 3 to 5 days | left |
| Tablet | in between | 2 to 3 days | bottom |
| Phone | under 700 px | 1 day, swipe between days | bottom |

`?kiosk=1` turns on kitchen-only behavior: going back to today when idle, and reloading by itself after an update.

## 6. Where it runs

Home Hub needs one always-on machine at home that runs Docker or Node, plus a browser on the kitchen monitor. They can be the same machine.

The current Pi runs **Home Assistant OS**, which is built to run Home Assistant and its add-ons, not other apps. Options:

1. **A second Raspberry Pi behind the monitor** (recommended): runs Home Hub and the full-screen browser. Fully separate from Home Assistant.
2. **An always-on PC or NAS** runs Home Hub. The monitor stays on the current Pi, whose HAOSKiosk add-on just opens Home Hub's address. Nothing new to buy, but the screen still depends on the Home Assistant Pi.

**Open: John to choose.** Nothing in the code depends on the answer.

## 7. Home Assistant, later

The automations dashboard is parked until then. When we want it, the server gets one more file next to the others, holding a Home Assistant address and token and using its REST or WebSocket API. The app gets a "Home" screen that appears only when that's set up. Home Hub keeps working when Home Assistant is off.

## 8. Milestones

| # | Milestone | Status |
|---|---|---|
| 1 | Standalone server; calendars, meals and lists without Home Assistant | Built |
| 2 | Settings page with password | Built |
| 2b | Own meal planner and recipes, replacing Mealie | Built |
| 3 | Choose the machine; install; connect real calendars and Todoist | Next |
| 4 | Kitchen screen: full-screen browser at startup, portrait, touch | |
| 5 | Polish: night dimming, weather, offline behavior, speed on the real hardware | |
| 6 | One-step updates | |
| 7 | Home Assistant connection and automations screen | Later |

## 9. Open questions for John

1. Which machine should run it (§6)?
2. The kitchen monitor's exact resolution.
3. Do you manage every calendar you want to show? For ones you don't, their owner has to send you the link.
4. When the new hub is running, should the old panel be removed from Home Assistant? It's untouched for now.
