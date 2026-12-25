# Krikbuzz Live

```text
██╗  ██╗██████╗ ██╗██╗  ██╗██████╗ ██╗   ██╗███████╗███████╗    ██╗     ██╗██╗   ██╗███████╗
██║ ██╔╝██╔══██╗██║██║ ██╔╝██╔══██╗██║   ██║╚══███╔╝╚══███╔╝    ██║     ██║██║   ██║██╔════╝
█████╔╝ ██████╔╝██║█████╔╝ ██████╔╝██║   ██║  ███╔╝   ███╔╝     ██║     ██║██║   ██║█████╗
██╔═██╗ ██╔══██╗██║██╔═██╗ ██╔══██╗██║   ██║ ███╔╝   ███╔╝      ██║     ██║╚██╗ ██╔╝██╔══╝
██║  ██╗██║  ██║██║██║  ██╗██████╔╝╚██████╔╝███████╗███████╗    ███████╗██║ ╚████╔╝ ███████╗
╚═╝  ╚═╝╚═╝  ╚═╝╚═╝╚═╝  ╚═╝╚═════╝  ╚═════╝ ╚══════╝╚══════╝    ╚══════╝╚═╝  ╚═══╝  ╚══════╝
```

<div align="center">

### Real-Time Cricket Match Centre with Ordered WebSocket Replay, Predictions, Fan Chat & Grounded AI

**Full Stack Developer · Build — Live Cricket Match Centre with AI**

![Next.js](https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=nextdotjs)
![React](https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-353535?style=flat-square&logo=express)
![WebSocket](https://img.shields.io/badge/WebSocket-Raw_ws-0F5E6E?style=flat-square)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-18-336791?style=flat-square&logo=postgresql&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-6-2D3748?style=flat-square&logo=prisma)
![Tests](https://img.shields.io/badge/Tests-23%2F23_Passed-15693F?style=flat-square)
![Playwright](https://img.shields.io/badge/E2E-Playwright_Pass-15693F?style=flat-square)
![WS Benchmark](https://img.shields.io/badge/50--Client_WS-Max_17ms-8B1E24?style=flat-square)

[🚀 Live Demo (Vercel)](https://krikbuzz-live-beta.vercel.app) · [🏗️ Architecture](./ARCHITECTURE.md)

</div>

---

## Introduction

When a cricket match is live, thousands of fans watch on their phones and expect the score to update right away. If their mobile network drops for a few seconds, they should catch up on every missed ball without losing order or seeing duplicate deliveries.

I built **Krikbuzz Live** to solve this cleanly. Every delivery from the continuous `demo` match simulator is saved to PostgreSQL with a strictly increasing sequence number before it is broadcast over a raw WebSocket (`/ws`). AI commentary runs in the background so slow model responses never delay the live score, and **Ask the Match** answers questions strictly from stored match data.

## Live Demo

- **Frontend (Vercel):** https://krikbuzz-live-beta.vercel.app
- **Live Match Centre:** https://krikbuzz-live-beta.vercel.app/match/demo
- **Backend API (Render):** https://krikbuzz-live-71lt.onrender.com
- **Health Endpoint:** https://krikbuzz-live-71lt.onrender.com/api/health (`{ "status": "ok" }`)
- **WebSocket Endpoint:** `wss://krikbuzz-live-71lt.onrender.com/ws?matchId=demo&since=0`

> Note: The backend runs on Render's free tier, which sleeps after 15 minutes of inactivity. The first request after idle takes ~30–50 seconds to wake the server and resume the `demo` simulator.

## Screenshots

### Mobile-First Responsive Views (`375px–390px`)

| Mobile Home (Light) | Mobile Home (Dark) | Mobile Match Centre | Mobile Live Dashboard |
|---|---|---|---|
| ![Mobile Light Theme](docs/screenshots/mobile-theme-light.png) | ![Mobile Dark Theme](docs/screenshots/mobile-theme-dark.png) | ![Mobile Match Centre](docs/screenshots/mobile-match-centre.png) | ![Mobile Dashboard](docs/screenshots/mobile-dashboard.png) |

### Light & Dark Theme Toggle

| Light Mode Switch | Dark Mode Switch |
|---|---|
| ![Theme Toggle Light](docs/screenshots/theme-toggle-light.png) | ![Theme Toggle Dark](docs/screenshots/theme-toggle-dark.png) |

| Home Dashboard (Light) | Home Dashboard (Dark) |
|---|---|
| ![Home Light](docs/screenshots/home-light.png) | ![Home Dark](docs/screenshots/home-dark.png) |

| Match Centre (Light) | Match Centre (Dark) |
|---|---|
| ![Match Centre Light](docs/screenshots/match-centre-light.png) | ![Match Centre Dark](docs/screenshots/match-centre-dark.png) |

### Desktop Match Centre & Analytics Gallery

| Home Dashboard | Live Match Centre |
|---|---|
| ![Krikbuzz Live Home Dashboard](docs/screenshots/home-dashboard.png) | ![Krikbuzz Live Match Centre](docs/screenshots/live-match-centre.png) |

| Innings Scorecard & Partnerships | Match Analytics (Manhattan & Worm) |
|---|---|
| ![Innings Scorecard](docs/screenshots/scorecard.png) | ![Match Analytics](docs/screenshots/analytics.png) |

| Stats & Prediction Leaderboard | 5-Step Guided Onboarding Tour | Pin Live Score (Match Centre) |
|---|---|---|
| ![Leaderboard](docs/screenshots/leaderboard.png) | ![Onboarding Tour](docs/screenshots/onboarding-step-2-live-match.png) | ![Pin Live Score](docs/screenshots/pin-live-score.png) |

## Features

### Implemented
- **Auth & Roles (`fan` / `admin`):** Sign up and log in with Argon2id password hashing and HS256 JWT Bearer tokens. Public signups are always `fan`; admin simulation endpoints are enforced on the server.
- **Continuous `demo` Ball Simulator:** Generates a valid cricket delivery every 2.5 seconds (`SIMULATOR_INTERVAL_MS=2500`), handling wides, no-balls, byes, leg-byes, wickets, innings transitions, and continuous match cycles.
- **Live Scoreboard & Match Pulse:** Displays runs, wickets, legal-ball overs (`14.2`), CRR, target/RRR when chasing, live batter/bowler figures, `Updated Xs ago` freshness, a sticky mobile mini-scorebar on scroll, `Copy Score` / `Share` / `Follow` watchlist controls, and a deterministic **Match Pulse** strip (3-over momentum badge, last 6 legal balls, unbroken partnership, boundary tally, and projected score / chase equation).
- **Raw WebSocket Fan-Out & Replay (`/ws`):** Broadcasts every committed ball in order. Reconnecting clients send `since=<lastSeq>` and receive every missed ball from PostgreSQL before live events resume.
- **Ball-by-Ball, Scorecard, Overs & Analytics Tabs:** Filter deliveries (`All`, `4s & 6s`, `Wickets`, `Extras`), toggle density (`Compact` / `Expanded`), jump to `Latest`, toggle sort (`Newest First` / `Oldest First`) with inline over-summary dividers, view Innings 1/2 batting/bowling tables (`O/M/R/W/0s/Econ`), dismissals, Extras, Total, Yet to Bat, Playing XI Squads, Fall of Wickets, Partnerships, Over-by-Over cards, and interactive **Analytics** (Live Chase Win Probability bar in 2nd innings, Phase Breakdown, Delivery Outcome Breakdown, tap-to-inspect Manhattan, and 2-innings Worm with wicket markers).
- **Over Predictions & Live Leaderboard:** Fans predict `0-5`, `6-10`, or `11+` runs before an over starts. Predictions lock atomically on the first ball of the over, allow one pick per fan per over, show recent over settlements, and score `10` (exact) or `3` (adjacent) points with personal `"You"` row highlighting. `/leaderboard` also displays Current Cycle & All-Time batting/bowling tables with **Orange Cap**, **Purple Cap**, and deterministic **Impact** scores.
- **Moderated Fan Chat:** Per-match realtime chat limited to 5 messages per 10 seconds per user, with AI/pattern moderation blocking abuse with HTTP `422` before persistence or broadcast.
- **AI Commentary, Ask the Match & Innings Summary:**
  - Async outbox worker (`FIFO` batch `20`) generates one commentary line per ball without blocking the live feed (clearly tagged `llm` or `fallback`, with module-level 429 cooldown fast-fallback so live commentary never stalls).
  - **Ask the Match** answers questions across 11 SQL-backed intents (`current_score`, `top_scorer`, `top_bowler`, `batter_stats`, `bowler_stats`, `total_wickets`, `over_runs`, `partnership`, `extras_boundaries`, `recent_over`, `chase_status`) and refuses unsupported or prompt-injection questions. Includes browser Voice input/read-aloud toggles and session Q&A history.
  - **Innings Summary (G2):** Generates 3 highlights from stored innings data when an innings finishes.
- **Offline PWA Scorecard:** Service worker (`sw.js` `krikbuzz-offline-v3`) caches the app shell and public match/scorecard/leaderboard/commentary responses while `localStorage` keeps a timestamped offline snapshot with `krikbuzz-offline.svg` and automatic online resync.
- **Global Light & Dark Theme Toggle:** Accessible header switch (`role="switch"`) with Warm Ivory Light Mode and Obsidian Dark Mode, zero-flash `<head>` initialization, system preference detection, and `localStorage` persistence.
- **5-Step Interactive Onboarding Tour:** Guided cross-route tour (`/` → `/match/demo`) with spotlight highlights, first-visit welcome prompt, `localStorage` persistence (`krikbuzz:onboarding:v1`), keyboard `Escape` support, mobile bottom-sheet layout, and restart triggers in the header/menu/footer.
- **Pin Live Score (Floating Scoreboard):** Available on live match cards and the Match Centre header. Uses the **Document Picture-in-Picture API** on supported desktop browsers (Chrome/Edge 116+, Firefox 151+, Opera 102+) to float an always-on-top mini scoreboard while multitasking, **Video Picture-in-Picture** (`canvas.captureStream` → `<video>`) on supported mobile browsers (e.g., Chrome Android 105+, iOS Safari 13.4+), and falls back honestly to an **In-App Scorebar** when browser PiP is unavailable. (Note: standard web apps/PWAs cannot draw OS-level system overlay bubbles over all mobile apps without a native Android app.)

### Planned / Not Implemented
- **Multi-instance Redis Pub/Sub (G1):** The WebSocket hub currently runs on a single Node.js instance. Horizontal scale-out with Redis is documented in [ARCHITECTURE.md](./ARCHITECTURE.md).
- **Background VAPID Web Push:** Wicket alerts currently use the in-tab Browser `Notification` API opt-in rather than background VAPID push subscriptions.

## Technology Stack

| Layer | Technology | What it does |
|---|---|---|
| Frontend | Next.js 15, React 19, Tailwind CSS v4 | Mobile-first UI, App Router pages, and responsive layouts |
| Data Fetching | TanStack Query, Native WebSocket | REST hydration, caching, and live `/ws` stream with backoff |
| Backend | Node.js 22, Express 5, `ws`, Pino | REST API, raw WebSocket hub, simulator, and outbox worker |
| Database & ORM | PostgreSQL 18 (Supabase in prod), Prisma 6 | Stores users, balls, predictions, chat, and outbox jobs |
| Shared Packages | Zod (`@krikbuzz/contracts`), `@krikbuzz/cricket-domain` | Shared request/frame validation and pure cricket scoring rules |
| AI | OpenAI-compatible adapter (Gemini) + Local fallback | Ball commentary, chat moderation, and grounded Q&A intent |
| Testing | Vitest, Supertest, Playwright | Domain unit tests, API contract tests, E2E, and 50-client load test |

## How the Application Works

1. A fan opens Krikbuzz Live (`/` or `/match/demo`).
2. Next.js fetches the latest match snapshot, recent balls, scorecard, chat, and leaderboard from Express (`GET /api/matches/demo`, `/balls`, `/scorecard`).
3. The browser opens a raw WebSocket connection to `/ws?matchId=demo&since=<lastSeq>`.
4. Every 2.5 seconds, the server simulator picks a cricket delivery outcome and runs one PostgreSQL transaction: it locks the `matches` row, allocates the next `seq`, inserts into `balls`, updates `innings`, locks/settles `prediction_windows`, and writes an `outbox_events` row.
5. Only after the transaction commits does the WebSocket hub broadcast `{ "type": "ball", "seq": ... }` to connected clients.
6. The commentary worker polls `outbox_events` separately, generates a line of commentary (or deterministic fallback), saves it, and broadcasts `{ "type": "commentary" }` so AI latency never delays the scoreboard.

## Project Structure

```text
krikbuzz-live/
├── apps/
│   ├── api/                 # Express 5 API, raw WS hub, simulator, outbox worker, Vitest tests
│   └── web/                 # Next.js 15 App Router frontend, PWA sw.js, SVG mascot & charts
├── packages/
│   ├── contracts/           # Shared Zod schemas and TypeScript DTOs
│   └── cricket-domain/      # Pure cricket scoring, overs formatting, and prediction bucket rules
├── prisma/                  # schema.prisma and SQL migrations
├── scripts/                 # Migration deploy retry script for pooler environments
├── tests/
│   ├── e2e/                 # Playwright end-to-end & mobile accessibility tests
│   └── load/                # 50-client raw WebSocket latency benchmark
├── docker-compose.yml       # Local PostgreSQL 18 container (port 55433)
└── .env.example             # Safe environment variable template
```

## Getting Started (Local Setup)

### Prerequisites
- Node.js 22+
- Docker Desktop (for local PostgreSQL 18)

### Steps
1. Clone the repository and install dependencies:
   ```bash
   git clone https://github.com/rajat552/krikbuzz-live.git
   cd krikbuzz-live
   npm install
   ```
2. Copy `.env.example` to `.env` (configured for local Docker PostgreSQL on port `55433`):
   ```bash
   cp .env.example .env
   ```
   > Never point local development or tests at your production Supabase `DATABASE_URL`.
3. Start local PostgreSQL:
   ```bash
   docker compose up -d
   ```
4. Generate Prisma client, apply migrations, and seed the `demo` match:
   ```bash
   npm run db:generate
   npm run db:migrate
   npm run db:seed
   ```
5. Build the shared workspace packages and start both servers (`:4000` API and `:3000` Web):
   ```bash
   npm run build -w packages/contracts
   npm run build -w packages/cricket-domain
   npm run dev
   ```

## Environment Variables

See [`.env.example`](./.env.example) for safe placeholders. Never commit `.env` or real secrets.

| Variable | Purpose | Required |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection string (local Docker or Supabase Session Pooler) | Yes |
| `JWT_SECRET` | HS256 signing secret (16+ characters) | Yes |
| `APP_ORIGIN`, `FRONTEND_ORIGIN` | Allowed CORS and WebSocket `Origin` URLs | Yes |
| `AI_PROVIDER` | `local` (deterministic) or `openai` (OpenAI-compatible endpoint) | Yes |
| `AI_API_KEY`, `AI_BASE_URL` | Provider API key and base URL when `AI_PROVIDER=openai` | Only for `openai` |
| `AI_COMMENTARY_MODEL`, `AI_MODERATION_MODEL`, `AI_QA_MODEL` | Model names for each AI task | Only for `openai` |
| `SIMULATOR_ENABLED`, `SIMULATOR_INTERVAL_MS`, `SIMULATOR_OVERS` | Controls the continuous `demo` simulator (`2500` ms, `20` overs) | No |
| `ADMIN_BOOTSTRAP_EMAIL`, `ADMIN_BOOTSTRAP_SECRET` | Optional admin user seeded on startup | No |
| `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_WS_URL` | Backend HTTP and WebSocket URLs for the Next.js client | Yes |

## API Documentation

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api/health` | Public | Returns `{ "status": "ok" }` |
| `GET` | `/api/ready` | Public | Checks PostgreSQL connectivity and active WS room counts |
| `POST` | `/api/auth/signup` | Public | `{ email, password, name }` → `{ token, user }` (forces `role: "fan"`) |
| `POST` | `/api/auth/login` | Public | `{ email, password }` → `{ token, user }` |
| `GET` | `/api/matches` | Public | Lists matches with current score projection |
| `GET` | `/api/matches/:id/balls?since=<seq>` | Public | Returns `{ "balls": [...] }` for `seq > since` in ascending order |
| `GET` | `/api/matches/:id/scorecard` | Public | Per-innings batting, bowling, extras, FOW, partnerships, and overs |
| `GET` | `/api/matches/:id/player-stats` | Public | Current-cycle and all-time batting & bowling leaderboards |
| `POST` | `/api/matches/:id/predictions` | Bearer (`fan`/`admin`) | `{ innings, over, bucket }` where `bucket` is `0-5`, `6-10`, or `11+` |
| `GET` | `/api/matches/:id/leaderboard` | Public | `{ cycle, leaderboard }` for current cycle (`overall` available at `/leaderboard/overall`) |
| `POST` | `/api/matches/:id/chat` | Bearer (`fan`/`admin`) | `{ text }` (5 msgs / 10s rate limit → `429`; moderation block → `422`) |
| `POST` | `/api/matches/:id/ask` | Public | `{ question }` → `{ "answer": "..." }` |
| `POST` | `/api/matches/:id/simulate` | Bearer (`admin` only) | Starts/ensures simulation for a match (`403` for fans, `401` if unauthenticated) |

## WebSocket

Connect to:
```text
ws://localhost:4000/ws?matchId=demo&since=0
```
Every ball delivery is sent as JSON with `type: "ball"` and a monotonically increasing integer `seq`:
```json
{
  "type": "ball",
  "matchId": "demo",
  "seq": 14815,
  "cycle": 60,
  "innings": 1,
  "over": 15,
  "delivery": 2,
  "legalBallNo": 2,
  "batter": "I. Kishan",
  "nonStriker": "R. Sharma",
  "bowler": "M. Siraj",
  "batterRuns": 4,
  "wideRuns": 0,
  "noballRuns": 0,
  "byeRuns": 0,
  "legbyeRuns": 0,
  "totalRuns": 4,
  "isLegal": true,
  "isWicket": false,
  "wicketType": null,
  "dismissedBatter": null,
  "score": { "runs": 165, "wickets": 0, "legalBalls": 86, "overs": "14.2", "runRate": 11.51, "targetRuns": null }
}
```
On reconnect, the client passes its last processed `seq` in `since`. The server subscribes the socket and buffers live frames, replays all persisted balls with `seq > since` from PostgreSQL, discards any buffered frames already covered by the replay, flushes remaining buffered frames in order, and then streams live updates.

## Database

Data is stored in PostgreSQL using Prisma (`prisma/schema.prisma`). Core tables include `users`, `matches`, `match_cycles`, `teams`, `players`, `innings`, `balls` (unique on `(match_id, seq)`), `prediction_windows`, `predictions` (unique on `(user_id, match_id, cycle_no, innings_no, over_no)`), `chat_messages`, `chat_rate_events`, `commentaries`, `outbox_events`, and `admin_audit_events`. See [ARCHITECTURE.md](./ARCHITECTURE.md) for the full ER diagram.

## Testing

All tests were run against an isolated local PostgreSQL 18 container (`localhost:55433`) with `AI_PROVIDER=local`:

- **Typecheck:** `npm run typecheck` — **PASS** across all 4 workspaces
- **Unit & API Integration Tests:** `npm test`
  - `packages/cricket-domain`: **9/9 passed** (`src/scoring.test.ts`)
  - `apps/web`: **8/8 passed** (`npx vitest run apps/web/src/lib/pip-capabilities.test.ts`)
  - `apps/api`: **14/14 passed** (`src/tests/api.test.ts`)
- **Production Build:** `npm run build` — **PASS** (`contracts`, `cricket-domain`, `api`, `web` 11/11 routes)
- **50-Client WS Benchmark:** `npx tsx tests/load/ws-50-clients.ts` — **PASS** (`50` clients, `8` balls, `400/400` deliveries, `0` missing/duplicate/out-of-order, `commitToClientMs` `p50=4ms`, `p95=15ms`, `p99=17ms`, `max=17ms`, `fanoutSpreadMs` `max=15ms`)
- **Playwright E2E:** `npx playwright test` — **PASS** (`1/1` passed in `tests/e2e/match-centre.spec.ts`, verifying signup, live WS, Scorecard + Playing XI Squads, Partnerships, Overs, Analytics + Delivery Outcome Breakdown, Ball-by-Ball sort/filters, predictions, moderated chat, Ask the Match grounded chips, offline PWA banner + resync, keyboard skip link, and `360x800` / `375x812` / `768x1024` mobile/tablet overflow)

## Security

- Passwords are hashed with **Argon2id** (`argon2`) and never returned in API responses.
- JWTs are signed with HS256 and verified for `iss`, `aud`, and `exp`.
- Role checks (`fan` / `admin`) are enforced by server middleware on protected routes.
- All request bodies are validated with **Zod** (`@krikbuzz/contracts`).
- Chat messages are moderated before persistence/broadcast and rendered as escaped text in React.
- CORS and WebSocket `Origin` headers are checked against an explicit allowlist.

## AI Usage

- **Ball Commentary:** Asynchronous outbox worker formats single-ball facts (`striker`, `bowler`, `runs`, `extras`, `wicketType`, `score`) and validates names/numbers before saving. Falls back to deterministic commentary on timeout or quota exhaustion (`HTTP 429`).
- **Ask the Match:** Maps questions to allowlisted intents and runs parameterized SQL/Prisma aggregates against `balls` and `innings`. Unsupported or prompt-injection questions receive an explicit refusal.
- **Chat Moderation:** Checks messages before persistence; returns `422` on abuse. When `AI_PROVIDER=openai` hits a `429` free-tier daily quota limit (e.g. `gemini-3.8-flash` 20 RPD), it falls back to the deterministic `ABUSE_PATTERNS` filter and applies a 60s cooldown; `AI_PROVIDER=disabled` or missing API keys fail closed with `503`.

## Deployment & Known Limitations

- **Hosting:** Frontend on Vercel Hobby, API/WebSocket on Render Free, PostgreSQL on Supabase Free (Session Pooler).
- **Known Limitations:**
  - Render Free spins down after 15 minutes of inactivity, pausing the simulator until woken.
  - Gemini Free Tier (`gemini-3.8-flash`) has a 20 requests/day quota, so live LLM commentary falls back to deterministic commentary once exhausted.
  - Single-instance WebSocket hub (no Redis multi-instance Pub/Sub yet).
  - Wicket alerts use in-tab browser notifications rather than background VAPID Web Push.

## Future Improvements

- Add Redis Pub/Sub adapter behind `realtimeHub` for horizontal WebSocket scaling across multiple API instances (`G1`).
- Add VAPID Web Push subscription storage and service-worker push handler for background wicket alerts.
- Upgrade API hosting to an always-on instance so the `demo` simulator never sleeps.

## Author

Built and maintained by **Rajat** (`rajat552/krikbuzz-live`).
