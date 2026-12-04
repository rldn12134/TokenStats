# TokenStats

Embeddable per-project AI token usage banners and stats pages, powered by a
[token-monitor](https://github.com/Javis603/token-monitor) Hub.

token-monitor collects usage from every device into a Hub. TokenStats reads that Hub,
stores per-folder history in SQLite, lets you **merge folders into projects**, and
serves a customisable **SVG banner** plus an optional **detail page** per project.

```md
[![TokenStats token usage](https://stats.example.com/embed/tokenstats.svg)](https://stats.example.com/p/tokenstats)
```

## Features

- **Project grouping** – token-monitor tracks each working folder separately
  (case-insensitively, so `App` and `app` are already one folder). In `/admin`
  you can merge differently named folders (`my-app`, `my-app-old`, …) into one
  project. Grouping applies retroactively to all stored history. A folder can
  belong to only one project.
- **Banner** (`/embed/<slug>.svg`) – total tokens, cost, active time, models used,
  model ranking, tokens per model and a GitHub-style activity graph. Every part
  can be shown or hidden. Banners are always embeddable, even for private projects.
- **Detail page** (`/p/<slug>`) – period tabs, currency selector, activity graph,
  daily trend, model/client breakdown, token components (input/output/cache)
  and recent sessions. Pages are **private by default**: only the admin can
  view them until you mark the project public. Source folder names are only
  shown to the admin.
- **Admin** (`/admin`) – password login, Hub sync status and "Sync now",
  project management, and a live banner builder that copies Markdown/HTML.

## Quick start

```bash
cp .env.example .env.local   # then edit it
npm install
npm run build
npm start                    # http://localhost:3000
```

Or with Docker:

```bash
ADMIN_PASSWORD=change-me HUB_URL=http://hub-host:17321 HUB_SECRET=... docker compose up -d
```

Then open `/admin`, sign in, wait for the first sync (or press **Sync now**),
select the folders that belong together and create a project.

### Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `HUB_URL` | – | token-monitor Hub base URL, e.g. `http://127.0.0.1:17321`. Sync is off when unset. |
| `HUB_SECRET` | – | The Hub's `TOKEN_MONITOR_SECRET`, sent as a Bearer token. |
| `HUB_POLL_INTERVAL_MS` | `60000` | Poll interval. TokenStats also listens to the Hub's live stream. |
| `ADMIN_PASSWORD` | – | Password for `/admin`. The admin area is disabled when unset. |
| `SESSION_SECRET` | derived | Secret for signing admin cookies. Changing the password logs everyone out. |
| `DATABASE_PATH` | `./data/tokenstats.db` | SQLite file. |
| `STATS_TIMEZONE` | system | Time zone for "today", "last 30 days" and the activity graph. |
| `PUBLIC_BASE_URL` | request origin | Base URL used in generated embed snippets. |

## Banner options

Each project stores default banner settings (set them in the builder and press
**Save as default**). Any of them can be overridden per embed via the query string:

| Parameter | Values | Default |
| --- | --- | --- |
| `theme` | `dark`, `light`, `auto` (follows the viewer's color scheme) | `dark` |
| `accent` | hex color without `#`, e.g. `ff7a00` | `39d353` |
| `period` | `today`, `month`, `last30`, `allTime` | `allTime` |
| `tokens` | `compact` (1.2M) or `full` (1,234,567) | `compact` |
| `cost` | `compact` ($1.2K) or `full` ($1,234.50) | `full` |
| `currency` | `USD AUD BRL CAD CHF CNY EUR GBP HKD INR JPY KRW SGD TWD` | `USD` |
| `maxModels` | 1–10 | `3` |
| `weeks` | 4–53 weeks in the activity graph | `26` |
| `show` / `hide` | comma list of `tokens,cost,activeTime,models,modelRank,modelTokens,graph` | all shown |

Example: `/embed/tokenstats.svg?theme=auto&currency=KRW&hide=cost,modelTokens`

Currency conversion uses the same fixed rates as token-monitor.

## How data is collected

On every sync TokenStats reads, per device:

1. `GET /api/stats` – today / this month / all-time totals per folder, and today's sessions.
2. `GET /api/fixed-ranges?daily=1` – the last 31 days per folder and session (only when the revision changed).
3. `GET /api/all-time-projects` – paged all-time folder totals, when the device publishes them.

Daily rows are kept, so history keeps growing beyond the Hub's 31-day window
while TokenStats is running. The activity graph and "last 30 days" are built from
these rows; today, this month and all time use the Hub's own totals.

**Active time** is estimated per session: token-monitor's measured generation time
when available, otherwise the session's time span capped at 15 minutes per message.
It is hidden when no session data exists.

## Development

```bash
npm run dev      # Next.js dev server (syncs from HUB_URL as well)
npm test         # Vitest
npm run lint     # TypeScript type check
```

Code layout:

- `src/shared` – formatters, banner config and SVG renderer (used by the server and the builder preview)
- `src/server/sync` – Hub client, ingestion and the background sync worker (started from `src/instrumentation.ts`)
- `src/server/projects` – project groups and aggregation queries
- `src/server/http` – route handlers; `src/app` – Next.js pages and API routes

## License

MIT
