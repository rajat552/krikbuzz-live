# Krikbuzz Live

## Problem Statement

Live sports experiences often suffer from out-of-order updates on reconnect, race conditions during high-concurrency predictions/chat, and ungrounded AI hallucinations. **Krikbuzz Live** solves this with a PostgreSQL-authoritative, mobile-first real-time cricket match centre featuring a continuously simulated `demo` match, strictly sequenced delivery persistence, race-free raw WebSocket replay, transactional over predictions with a live leaderboard, rate-limited & AI-moderated fan chat, asynchronous ball commentary, and SQL-grounded Ask the Match Q&A.

## Feature Status

| Feature | Status | Notes |
|---|---|---|
| Auth & RBAC (`fan` / `admin`) | Implemented | Argon2id password hashing, HS256 JWT Bearer auth, server-enforced roles |
| Live Scoreboard & Ball Feed | Implemented | Integer run/ball counters, legal vs illegal delivery rules, cycle transitions |
| Raw WebSocket `/ws` & Replay | Implemented | Subscribe-buffer-replay algorithm, ordered delivery, exponential backoff |
| Continuous `demo` Simulator | Implemented | Persists deliveries every 2.5s in PostgreSQL transactions, resumes on restart |
| Over Predictions & Leaderboard | Implemented | `SELECT ... FOR UPDATE` window lock, 10/3/0 bucket scoring, cycle leaderboard |
| Fan Chat & Moderation | Implemented | Atomic PostgreSQL advisory lock (5 msgs / 10s), AI moderation before broadcast |
| AI Commentary & Ask the Match | Implemented | Async outbox worker with fallback; allowlisted SQL-grounded Q&A + refusal |
| Mobile-First Next.js UI | Implemented | Responsive scoreboard, tabs, loading/empty/error/offline states, accessible labels |

## Tech Stack

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, TanStack Query, Lucide React
- **Backend:** Node.js, Express 5, TypeScript, `ws` (RFC 6455 raw WebSocket), Pino
- **Database:** PostgreSQL 18, Prisma ORM
- **Shared Packages:** `@krikbuzz/contracts` (Zod schemas & DTOs), `@krikbuzz/cricket-domain` (pure scoring/bucket rules)

## Prerequisites

- Node.js 22+ (LTS)
- Docker Desktop (for local PostgreSQL 18)

## Local Setup

1. Copy `.env.example` to `.env` (already configured for local Docker Postgres on port `55433`):
   ```bash
   cp .env.example .env
   ```
2. Start PostgreSQL:
   ```bash
   docker compose up -d
   ```
3. Install dependencies, run migrations, and seed the `demo` match:
   ```bash
   npm install
   npm run db:generate
   npm run db:migrate
   npm run db:seed
   ```
4. Build shared packages and start both API (`:4000`) and Web (`:3000`):
   ```bash
   npm run build -w packages/contracts
   npm run build -w packages/cricket-domain
   npm run dev
   ```

## Environment Variables

See [.env.example](./.env.example) for safe placeholders. Key variables:

| Variable | Scope | Description |
| --- | --- | --- |
| `DATABASE_URL` | API | PostgreSQL connection string (Supabase Session Pooler in prod) |
| `JWT_SECRET` | API | HS256 signing secret (16+ chars) |
| `APP_ORIGIN`, `FRONTEND_ORIGIN` | API | Allowed CORS & WebSocket `Origin` URLs (comma-separated) |
| `ADMIN_BOOTSTRAP_EMAIL`, `ADMIN_BOOTSTRAP_SECRET` | API | Optional controlled admin seed credentials |
| `AI_PROVIDER` | API | `local` (deterministic) or `openai` (OpenAI-compatible endpoint) |
| `AI_API_KEY`, `AI_BASE_URL`, `AI_*_MODEL` | API | External LLM endpoint config when `AI_PROVIDER=openai` |
| `SIMULATOR_ENABLED`, `SIMULATOR_INTERVAL_MS`, `SIMULATOR_OVERS` | API | Continuous `demo` match simulator settings |
| `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_WS_URL` | Web | Backend HTTPS & `wss://` base URLs |

## API & WebSocket Endpoints

- `GET /api/health` — Returns `{ "status": "ok" }`
- `GET /api/ready` — Database and WebSocket readiness diagnostics
- `POST /api/auth/signup` — `{ email, password, name }` -> `{ token, user }` (role forced to `fan`)
- `POST /api/auth/login` — `{ email, password }` -> `{ token, user }`
- `GET /api/matches` — Live match list including `demo`
- `GET /api/matches/:id/balls?since=<seq>` — Ascending persisted ball history where `seq > since`
- `WS /ws?matchId=<id>&since=<seq>` — Raw WebSocket stream with ordered replay before live frames
- `POST /api/matches/:id/predictions` — `{ innings, over, bucket }` (`0-5`, `6-10`, `11+`)
- `GET /api/matches/:id/leaderboard` — Current cycle leaderboard
- `POST /api/matches/:id/chat` — `{ text }` (5 messages / 10s, AI moderated, 422 on abuse, 429 on rate limit)
- `POST /api/matches/:id/ask` — `{ question }` -> `{ answer }` (SQL-grounded, refuses unsupported facts)
- `POST /api/matches/:id/simulate` — Admin-only idempotent simulator start

## Testing & Measured Results

- Unit & API contract/integration tests (`npm test`):
  - `packages/cricket-domain`: **9/9 passed** (`src/scoring.test.ts`)
  - `apps/api`: **10/10 passed** (`src/tests/api.test.ts` against PostgreSQL 18, `AI_PROVIDER=local`)
- 50-client raw WebSocket fan-out load test (`npx tsx tests/load/ws-50-clients.ts` against local `:4000`):
  - `clients`: 50, `observedBalls`: 8, `totalDeliveries`: 400
  - `missingDeliveries`: 0, `duplicateDeliveries`: 0, `outOfOrderDeliveries`: 0
  - `commitToClientMs`: p50 `0ms`, p95 `0ms`, p99 `0ms`, max `0ms`
  - `fanoutSpreadMs`: p50 `1ms`, p95 `2ms`, p99 `2ms`, max `3ms`
- Playwright E2E & Accessibility (`npx playwright test`):
  - **1/1 passed** (`tests/e2e/match-centre.spec.ts` covering signup, live WS feed, prediction, chat moderation, Ask the Match, mobile `375x812` overflow, and keyboard skip link)
- Full typecheck & production build (`npm run typecheck`, `npm run build`): Passed across all 4 workspaces.

## Deployment & Live URLs

- **Live Frontend (Vercel):** https://krikbuzz-live-beta.vercel.app
- **Live Match Centre:** https://krikbuzz-live-beta.vercel.app/match/demo
- **Live Backend API (Render):** https://krikbuzz-live-71lt.onrender.com (health: `/api/health`)
- **Live WebSocket:** `wss://krikbuzz-live-71lt.onrender.com/ws`
- **Database:** Supabase PostgreSQL (Session Pooler)

### Free-Tier Limitations & Demo Access
- **Render Free Spin-Down:** The backend sleeps after 15 minutes of inactivity; the first request after idle takes ~30–50s to wake the container and resume the live simulator.
- **Safe Demo Access:** Public users can sign up at `/signup` (always assigned `fan` role) to test live predictions, moderated chat, and Ask the Match without needing privileged admin credentials.

## Documentation Index

- [ARCHITECTURE.md](./ARCHITECTURE.md) — System architecture, Mermaid diagram, core invariants, and trade-offs
- [TESTING.md](./TESTING.md) — Complete test commands, database isolation policy, and measured results
- [AI_USAGE.md](./AI_USAGE.md) — AI models, fallback/grounding strategy, and 20-minute walkthrough outline

## Screenshot Checklist (Evaluation)

1. Landing page (`/`) showing live `demo` match card
2. Match centre (`/match/demo`) with `LIVE` badge & scoreboard
3. Ball-by-ball feed with sequence numbers & commentary
4. Over prediction submission (`0-5`, `6-10`, `11+`) & live Cycle Leaderboard
5. Fan chat approval & moderation (`422` rejection)
6. Ask the Match grounded answer & unsupported-question refusal
7. Mobile responsive viewport (`375x812`) with zero horizontal overflow

## AI Usage Log

- **Runtime AI Provider:** Supports OpenAI-compatible endpoints (`AI_PROVIDER=openai` with `AI_BASE_URL`, `AI_API_KEY`, `AI_COMMENTARY_MODEL`, `AI_MODERATION_MODEL`, `AI_QA_MODEL`) and a deterministic rule-based local provider (`AI_PROVIDER=local`).
- **Development Assistance:** Antigravity coding assistant was used to scaffold and verify the monorepo, Prisma schema/migrations, Express/WebSocket backend, Next.js frontend, and automated test suites; all authorization, transaction locking, replay ordering, and SQL-grounding paths were verified with automated tests.

## Security Notes

- Never commit `.env` or real API keys/secrets. `.env.example` contains safe placeholders only.
- Admin accounts are provisioned via controlled seed/bootstrap (`ADMIN_BOOTSTRAP_EMAIL` / `ADMIN_BOOTSTRAP_SECRET`), never public signup.
- Chat messages are rendered as plain text and moderated before persistence or WebSocket broadcast.
