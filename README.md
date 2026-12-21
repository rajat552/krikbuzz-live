# Krikbuzz Live

Mobile-first, real-time cricket match centre featuring a continuously simulated `demo` match, strictly sequenced delivery persistence, race-free raw WebSocket replay, transactional over predictions with a live leaderboard, rate-limited & AI-moderated fan chat, asynchronous ball commentary, and SQL-grounded Ask the Match Q&A.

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

## Testing

- Unit & API contract/integration tests:
  ```bash
  npm test
  ```
- 50-client raw WebSocket fan-out load test (requires running API server on `:4000`):
  ```bash
  npx tsx tests/load/ws-50-clients.ts
  ```
- Full typecheck & production build:
  ```bash
  npm run typecheck
  npm run build
  ```

## Security Notes

- Never commit `.env` or real API keys/secrets. `.env.example` contains safe placeholders only.
- Admin accounts are provisioned via controlled seed/bootstrap (`ADMIN_BOOTSTRAP_EMAIL` / `ADMIN_BOOTSTRAP_SECRET`), never public signup.
- Chat messages are rendered as plain text and moderated before persistence or WebSocket broadcast.
