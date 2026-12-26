# Outage Tracker

[![build](https://github.com/lvlilvliri/outage-tracker/actions/workflows/build.yml/badge.svg)](https://github.com/lvlilvliri/outage-tracker/actions/workflows/build.yml)

Power outage schedules for Odesa, Ukraine: a website with a live countdown and a Telegram bot that warns you 30 minutes before the lights go out.

**[Website](https://outage-odesa.duckdns.org)** · **[Telegram bot](https://t.me/bezsvitla_odesa_bot)** (both in Ukrainian)

![Schedule page for queue 3.1](docs/screenshot.png)

## Features

- **Website**: current power status, countdown to the next change, and hourly schedules for today and tomorrow for each of the 12 queues.
- **Telegram bot**: subscribe to one or more queues and get a message 30 minutes before each scheduled outage.
- **Emergency mode**: when the operator announces that schedules are not in effect, the site shows a dialog and hides the countdown, and bot messages carry a warning.
- **Automatic updates**: the schedule is checked every 15 minutes.

### Bot commands

| Command | Description |
| --- | --- |
| `/start` | Register and get started |
| `/add` | Subscribe to a queue |
| `/now` | Current status and nearest outage for your queues |
| `/list` | Show your subscriptions |
| `/remove` | Unsubscribe from a queue |

## Tech stack

| Area | Technologies |
| --- | --- |
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS 4, EVA-UI components |
| Backend | NestJS 12, Prisma 7, PostgreSQL 17 |
| Background jobs | BullMQ, Redis 7 |
| Bot | grammY |
| Infrastructure | Docker, Docker Compose, Caddy, GitHub Actions, GHCR |
| Monorepo | pnpm workspaces |

## Architecture

```mermaid
flowchart LR
    source[Open dataset] -->|every 15 min| worker[worker]
    worker --> db[(PostgreSQL)]
    worker <--> redis[(Redis)]
    worker <--> telegram[Telegram]
    browser[Browser] -->|HTTPS| caddy[Caddy]
    caddy --> web[web]
    web -->|"/api/*"| api[api]
    api --> db
```

| Service | Responsibility |
| --- | --- |
| `web` | Next.js site, proxies `/api/*` to `api` |
| `api` | Read-only REST API over the stored schedules |
| `worker` | Fetches schedules, runs the bot, sends notifications |
| `migrate` | One-shot container: applies migrations, seeds the queues, exits |

### How a notification is sent

```mermaid
flowchart LR
    schedule[schedule queue] -->|new version saved| notify[notify queue]
    notify -->|30 min before outage| send[send queue]
    send -->|max 25 messages/s| telegram[Telegram]
```

1. **`schedule`** fetches the source. If its update time has changed, the worker saves a new schedule version and its outage intervals.
2. **`notify`** gets one delayed job per outage, due 30 minutes before it starts.
3. **`send`** gets one job per subscriber, so a failed message is retried on its own.

### Design decisions

- **Versioned schedules.** Every source update is stored as a new version. When a delayed job fires, it checks that its outage belongs to the latest version and skips it otherwise, so an outdated schedule triggers no messages.
- **Separate `notify` and `send` queues.** Sending is rate-limited to 25 messages per second and retried up to 3 times with exponential backoff. If a user has blocked the bot, their subscriptions are removed.
- **Outages across midnight are merged.** The source splits data by day, so 22:00–24:00 and 00:00–02:00 become a single outage with a single notification.
- **Same-origin API.** The browser only calls `/api/*` on the site itself and Next.js proxies it, so there is no CORS setup and `api` is not exposed to the internet.
- **Smaller images.** Multi-stage builds plus [`docker/prune-deps.mjs`](docker/prune-deps.mjs), which removes the Prisma CLI and other packages not needed at runtime.

## Project structure

```
apps/
  web/        Next.js site
  api/        NestJS REST API
  worker/     NestJS worker: schedule sync, bot, notifications
packages/
  db/         Prisma schema, migrations, seed, client
  shared/     Types and queue names shared by the apps
docker/       Image build helpers
```

## Getting started

You need [Docker](https://docs.docker.com/get-docker/) and a bot token from [@BotFather](https://t.me/BotFather). For local development you also need Node.js 22 and pnpm 10.

Create a `.env` file in the project root:

```env
POSTGRES_USER=outage
POSTGRES_PASSWORD=change_me
POSTGRES_DB=outage

# used when running outside Docker
DATABASE_URL=postgresql://outage:change_me@localhost:5433/outage
REDIS_HOST=localhost
REDIS_PORT=6379

TELEGRAM_BOT_TOKEN=your_token
```

`DATABASE_URL` must use the same user, password and database name as the `POSTGRES_*` variables.

### Run everything in Docker

```bash
docker compose --profile app up -d --build
```

Open http://localhost:3000. Migrations and seeding run automatically.

### Run for development

```bash
pnpm install
pnpm infra:up                                       # PostgreSQL and Redis
pnpm --filter @outage/db exec prisma generate
pnpm --filter @outage/db exec prisma migrate deploy
pnpm --filter @outage/db exec prisma db seed
pnpm dev                                            # web :3000, api :4000, worker :4001
```

### Tests

```bash
pnpm --filter worker test
```

Unit tests cover schedule parsing and interval merging.

## API

| Endpoint | Description |
| --- | --- |
| `GET /subqueues` | List of queues |
| `GET /schedules/:code` | Latest schedule for a queue, e.g. `GPV3.1` |
| `GET /notice` | Current operator notice, or `null` |

On the website these are available under `/api`, e.g. [`/api/schedules/GPV3.1`](https://outage-odesa.duckdns.org/api/schedules/GPV3.1).

## Deployment

Every push to `main` triggers [GitHub Actions](.github/workflows/build.yml):

1. Four images (`web`, `api`, `worker`, `migrate`) are built in parallel and pushed to GHCR.
2. The workflow connects to the server over SSH, pulls the new images and restarts the changed containers.

Production runs from [`docker-compose.prod.yml`](docker-compose.prod.yml) on a 1 GB Oracle Cloud VM. Only Caddy is exposed to the internet; it obtains and renews the TLS certificate automatically.

## Data source and disclaimer

Schedules come from the open dataset [outage-data-ua](https://github.com/uapowerguardkit/outage-data-ua). This is an unofficial project and is not affiliated with DTEK. Always check the [operator's website](https://www.dtek-oem.com.ua/ua/shutdowns) for official information.
