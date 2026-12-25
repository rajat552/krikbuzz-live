# Krikbuzz Live — Architecture

This document explains how Krikbuzz Live works internally based on the actual codebase, Prisma schema, and tests.

---

## 1. Architecture Overview

Krikbuzz Live is a TypeScript monorepo with a Next.js frontend (`apps/web`) and an Express + raw WebSocket backend (`apps/api`) backed by PostgreSQL (`prisma/schema.prisma`).

- The **Match Simulator** runs inside the API process and writes deliveries to PostgreSQL every 2.5 seconds.
- Each delivery is saved in a single database transaction before the **WebSocket Hub** broadcasts it to connected fans.
- The **Outbox Commentary Worker** runs separately from the live ball path so AI latency or quota limits never delay score updates.

```mermaid
flowchart LR
  Browser["Browser / Mobile Client (Next.js 15)"]
  API["Express 5 REST API (apps/api)"]
  WS["Raw WebSocket Hub /ws (ws)"]
  Sim["Match Simulator (2.5s tick)"]
  Worker["Outbox Commentary Worker"]
  DB["PostgreSQL (Supabase / Docker)"]
  AI["AI Provider (OpenAI-Compatible or Local)"]

  Browser -- "HTTPS REST + Bearer JWT" --> API
  Browser -- "WSS /ws?matchId=demo&since=seq" --> WS
  API -- "Prisma Queries & ACID Tx" --> DB
  Sim -- "SELECT ... FOR UPDATE + Ball Insert" --> DB
  Sim -- "Publish After Commit" --> WS
  Worker -- "Poll Pending Outbox" --> DB
  Worker -- "Commentary + Fallback" --> AI
  Worker -- "Broadcast Commentary Frame" --> WS
```

---

## 2. Repository Structure

The repository uses npm workspaces:

- `packages/contracts`: Shared Zod request schemas (`SignupRequestSchema`, `PredictionRequestSchema`, `ChatRequestSchema`, `AskRequestSchema`) and TypeScript types (`BallFrame`, `WsFrame`, `ScoreProjection`). Both `apps/api` and `apps/web` import these so API shapes stay in sync.
- `packages/cricket-domain`: Pure TypeScript cricket rules (`applyDeliveryToInnings`, `formatOvers`, `calculateRunRate`, `scorePrediction`, `getRunBucket`) with unit tests in `src/scoring.test.ts`.
- `apps/api`: Express 5 HTTP routes, Argon2id/JWT auth, raw `ws` hub, match simulator, outbox worker, and Vitest integration tests.
- `apps/web`: Next.js 15 App Router pages (`/`, `/match/[id]`, `/matches`, `/leaderboard`, `/about`, `/login`, `/signup`, `/admin`, `not-found.tsx`, `error.tsx`), TanStack Query client, and PWA service worker (`public/sw.js`).

---

## 3. Request Flow

Normal HTTP requests go through Helmet security headers, request ID logging, CORS origin validation, Zod body validation, optional JWT authentication, and Prisma database queries.

```mermaid
sequenceDiagram
  participant Client as Next.js Client
  participant Express as Express 5 Middleware
  participant Route as Route + Zod Validator
  participant Service as Domain Service
  participant DB as PostgreSQL (Prisma)

  Client->>Express: HTTP Request + Bearer JWT
  Express->>Route: Validate Body / Params (Zod)
  Route->>Service: Execute Business Logic
  Service->>DB: Parameterized Query / ACID Tx
  DB-->>Service: Rows / Updated State
  Service-->>Client: JSON Response (200 / 201 / 4xx)
```

---

## 4. Authentication and Authorization

Implemented in `apps/api/src/modules/auth/` and `apps/api/src/middleware/`:

1. **Signup (`POST /api/auth/signup`):** Normalizes email (`trim().toLowerCase()`), checks uniqueness (`409` on duplicate), hashes the password with **Argon2id**, and forces `role: 'fan'` regardless of any client input.
2. **Login (`POST /api/auth/login`):** Verifies the Argon2id hash and signs an HS256 JWT (`jsonwebtoken`) with `sub`, `email`, `role`, `name`, `iss`, `aud`, and `exp` (`JWT_TTL_SECONDS`, default `3600`s).
3. **Authentication (`authenticate.ts`):** Reads `Authorization: Bearer <token>`, verifies signature/issuer/audience, and attaches `req.user`. Invalid or expired tokens return `401`.
4. **Role Enforcement (`authorize-role.ts`):** Checks `req.user.role` on the server (e.g., `POST /api/matches/:id/simulate` and `GET /api/admin/simulator` require `'admin'`; fans receive `403`).

---

## 5. Database Architecture

Defined in `prisma/schema.prisma` (PostgreSQL 18):

```mermaid
erDiagram
  User ||--o{ Prediction : submits
  User ||--o{ ChatMessage : posts
  User ||--o{ ChatRateEvent : rate_limits
  User ||--o{ AdminAuditEvent : triggers
  Match ||--o{ MatchCycle : has
  Match ||--o{ Team : has
  Match ||--o{ Innings : has
  Match ||--o{ Ball : records
  Match ||--o{ PredictionWindow : opens
  Match ||--o{ Prediction : collects
  Match ||--o{ ChatMessage : hosts
  Match ||--o{ Commentary : attaches
  Team ||--o{ Player : contains

  Match {
    string id PK
    string name
    int formatOvers
    int currentCycleNo
    int currentInningsNo
    bigint nextSeq
    bigint lastSeq
  }
  Ball {
    uuid id PK
    string matchId FK
    bigint seq "Unique (matchId, seq)"
    int cycleNo
    int inningsNo
    int overNo
    int batterRuns
    int extras
    int totalRuns
    boolean isLegal
    boolean isWicket
  }
  PredictionWindow {
    uuid id PK
    string matchId FK
    int cycleNo
    int inningsNo
    int overNo
    enum status "open|locked|settled"
    int actualRuns
  }
  Prediction {
    uuid id PK
    uuid userId FK
    string matchId FK
    int cycleNo
    int inningsNo
    int overNo "Unique per user+match+cycle+innings+over"
    enum bucket
    int pointsAwarded
  }
```

### Key Constraints and Indexes
- `balls`: `@@unique([matchId, seq])` and `@@index([matchId, seq])` guarantee monotonic sequence integrity and fast replay queries (`seq > since`).
- `predictions`: `@@unique([userId, matchId, cycleNo, inningsNo, overNo])` prevents duplicate predictions under concurrent requests.
- `commentaries`: `@@unique([matchId, ballSeq])` ensures idempotent commentary storage per delivery.
- `outbox_events`: `@@unique([aggregateType, aggregateId, aggregateSeq, eventType])` prevents duplicate outbox jobs.
- `chat_rate_events`: `@@index([userId, attemptedAt])` supports fast rolling 10-second rate-limit counts.

---

## 6. Ball Simulator and Scoring

Implemented in `apps/api/src/modules/simulator/simulator.service.ts` and `packages/cricket-domain/src/scoring.ts`:

1. `matchSimulator` runs an interval loop (`2500ms` default) for `demo` and guards against overlapping ticks with an in-memory `inFlight` set plus a PostgreSQL `SELECT ... FOR UPDATE` row lock on `matches`.
2. Pure domain logic (`applyDeliveryToInnings`) distinguishes batter runs, wides, no-balls, byes, leg-byes, and wickets. Only legal deliveries increment `legalBalls` (used for overs notation like `14.2` and run rate `(runs / legalBalls) * 6`).
3. Within one Prisma interactive transaction (`timeout: 15000ms`), the simulator allocates `seq = match.nextSeq`, inserts the `Ball`, updates `Innings` totals and strike rotation, locks/settles `PredictionWindow` rows at over boundaries, handles innings-2 / next-cycle transitions when 20 overs, 10 wickets, or the target is reached, and creates an `OutboxEvent`.

---

## 7. Real-Time WebSocket Architecture

Implemented in `apps/api/src/modules/realtime/hub.ts`:

```mermaid
sequenceDiagram
  participant Client as Browser / WS Client
  participant Hub as RealtimeHub (/ws)
  participant DB as PostgreSQL

  Client->>Hub: Upgrade /ws?matchId=demo&since=N
  Hub->>Hub: Validate Origin & matchId, set mode = REPLAYING
  Note over Hub: Live deliveries arriving now are pushed to client.buffer
  Hub->>DB: Read H = matches.lastSeq and balls WHERE N < seq <= H ORDER BY seq ASC
  DB-->>Hub: Missed balls
  Hub->>Client: Send missed balls (seq N+1 .. H)
  Hub->>Hub: Discard buffer items <= H, sort remaining buffer, send to Client
  Hub->>Hub: Set mode = LIVE
  Hub->>Client: Stream new committed balls (seq > lastSentSeq)
```

- **Persist before publish:** `realtimeHub.publish()` is called only after the Prisma transaction commits.
- **Slow clients & queue bounds:** Each client has a serialized `sendQueue` capped at `500` items (`MAX_CLIENT_QUEUE`). Exceeding the buffer or queue closes the socket cleanly (`1008`) so one slow consumer cannot exhaust server memory.
- **Heartbeats:** A `30,000ms` ping/pong interval terminates dead connections.
- **Multi-instance limitation:** Rooms are stored in memory in `RealtimeHub`, so `demo` runs as a single API instance on Render.

---

## 8. Prediction Architecture

Implemented in `apps/api/src/modules/predictions/predictions.service.ts`:

```mermaid
flowchart LR
  Open["Window Open (Next Over)"] -- "POST /predictions + SELECT FOR UPDATE" --> Saved["Saved (1 per fan/over)"]
  Open -- "First ball of over starts" --> Locked["Window Locked (409 on late POST)"]
  Locked -- "Over completes (6 legal balls or innings ends)" --> Settled["Settled: 10 pts exact, 3 pts adjacent, 0 otherwise"]
  Settled -- "Broadcast leaderboard frame" --> Board["Live Leaderboard Updated"]
```

- Adjacent bucket rules (`scorePrediction` in `cricket-domain`): `0-5` is adjacent to `6-10`; `6-10` is adjacent to both `0-5` and `11+`; `11+` is adjacent to `6-10`.

---

## 9. Chat and Moderation

Implemented in `apps/api/src/modules/chat/chat.service.ts`:

1. `POST /api/matches/:id/chat` acquires `SELECT pg_advisory_xact_lock(hashtext(userId))` and counts `chat_rate_events` in the last 10 seconds. A 6th attempt within 10 seconds throws `429`.
2. Before saving or broadcasting, `provider.classifyChat(text)` runs.
   - Obvious profanity/slurs match `ABUSE_PATTERNS` immediately and return `422`.
   - When `AI_PROVIDER=openai`, the configured model classifies nuanced abuse; if the provider hits `HTTP 429` quota exhaustion, it enters a 60s cooldown and degrades safely to `ABUSE_PATTERNS`. If `AI_PROVIDER=disabled` or `AI_API_KEY` is missing, it fails closed with `503`.
3. Approved messages are saved in `chat_messages` and published over `/ws`.

---

## 10. AI Architecture

Implemented in `apps/api/src/modules/ai/ai-provider.ts`, `outbox/commentary-worker.ts`, `ask-match/ask.service.ts`, and `matches/summary.service.ts`:

```mermaid
flowchart TB
  subgraph Commentary["Async Ball Commentary"]
    BallTx["Ball Committed + OutboxEvent Created"] --> Outbox["CommentaryWorker (1s poll, FIFO batch 20)"]
    Outbox --> LLM1["AI Provider (ball fields only) or Cooldown Fast-Fallback"]
    LLM1 --> Guard1["Validate player names & numbers"]
    Guard1 --> SaveComm["Save Commentary (llm/fallback) -> Broadcast /ws"]
  end

  subgraph Ask["Grounded Ask the Match"]
    Q["User Question"] --> Intent["Classify Intent (Allowlist)"]
    Intent -- "supported" --> SQL["Parameterized SQL Aggregates (balls, innings)"]
    SQL --> Ans["Return Exact DB Facts"]
    Intent -- "unsupported / injection" --> Refuse["Explicit Refusal"]
  end
```

- **Commentary:** Never runs inside the simulator's ball commit/broadcast path. Retries transient errors up to 3 attempts, and immediately stores deterministic `fallback` commentary when `openaiQuotaCooldownUntil` is active on HTTP `429` so live commentary never stalls. `GET /api/matches/:id/commentaries` filters `ballSeq <= match.lastSeq`.
- **Ask the Match:** Supports 11 allowlisted SQL-backed intents (`current_score`, `top_scorer`, `top_bowler`, `batter_stats`, `bowler_stats`, `total_wickets`, `over_runs`, `partnership`, `extras_boundaries`, `recent_over`, `chase_status`). Never lets the LLM invent statistics.
- **Innings Summary (G2):** Triggered on innings completion (`summary.service.ts`), producing 3 evidence-grounded highlights with deterministic fallback.

---

## 11. API and WebSocket Contracts

Exact competition endpoints (validated with Zod in `@krikbuzz/contracts`):
- `GET /api/health` → `{ "status": "ok" }`
- `POST /api/auth/signup` `{ email, password, name }` → `{ token, user }`
- `POST /api/auth/login` `{ email, password }` → `{ token, user }`
- `GET /api/matches`
- `GET /api/matches/:id/balls?since=<seq>` → `{ balls: [...] }`
- `WS /ws?matchId=<id>&since=<seq>` → JSON envelopes with `type: "ball"` and integer `seq`
- `POST /api/matches/:id/predictions` `{ innings, over, bucket }` (`0-5`, `6-10`, `11+`)
- `GET /api/matches/:id/leaderboard`
- `POST /api/matches/:id/chat` `{ text }`
- `POST /api/matches/:id/ask` `{ question }` → `{ answer }`
- `POST /api/matches/:id/simulate` (admin only)

Additive endpoints used by the UI: `GET /api/matches/:id`, `/scorecard`, `/player-stats`, `/commentaries`, `/summary`, `/cycles`, `/leaderboard/overall`, `/predictions/state`, `/predictions/mine`, `/chat`, and `GET /api/me`.

---

## 12. Frontend Architecture

- **Framework:** Next.js 15 App Router (`apps/web/src/app/`), React 19, Tailwind CSS v4.
- **State & Caching:** `AuthProvider` (`auth-context.tsx`) manages Bearer JWTs; TanStack Query (`providers.tsx`) hydrates initial match/leaderboard/scorecard state; `/match/[id]/page.tsx` maintains a `ballMapRef` + `lastSeqRef` reducer so REST gap-fills and `/ws` live frames merge in strict `seq` order without duplicates.
- **Components:** `navbar.tsx` (desktop header, dark `MATCHES` strip, 5-tab mobile bottom nav), `footer.tsx`, `match-analytics.tsx` (Live Chase Win Probability bar, Delivery Outcome Breakdown, interactive Manhattan bar chart, 2-innings Worm cumulative chart with wicket markers, Phase Breakdown), `pin-live-score-button.tsx` + `pinned-score-banner.tsx` + `pinned-score-context.tsx` + `pip-capabilities.ts` (Document PiP on desktop, canvas-stream Video PiP on supported mobile browsers, honest in-app scorebar fallback, single-WS ownership handoff), `onboarding-tour.tsx` + `onboarding-context.tsx` + `onboarding-steps.ts` (5-step cross-route guided tour with `krikbuzz:onboarding:v1` persistence), `go-back-button.tsx`, `not-found.tsx`, `error.tsx`.

---

## 13. Error Handling and Reliability

- **Database pooler resilience:** `scripts/migrate-deploy.mjs` retries `prisma migrate deploy` up to 4 times on pooler saturation (`EMAXCONNSESSION`), and `server.ts` starts listening before retrying Prisma connection so Render health checks succeed during rolling deploys.
- **Transaction timeouts:** Simulator transactions use `{ timeout: 15000, maxWait: 10000 }`.
- **Disconnected WebSocket:** Client reconnects with exponential backoff + jitter and passes `since=lastSeqRef.current` to replay missed deliveries.
- **Frontend boundaries:** Missing routes render `not-found.tsx` (HTTP `404`), missing match IDs show a dedicated `404 · Match Not Found` card, and unexpected runtime errors render `error.tsx`.

---

## 14. Security

- Argon2id password hashing + HS256 JWT verification (`iss`, `aud`, `exp`).
- Server-side `authorizeRole('admin')` middleware on simulation routes.
- Helmet security headers, `64kb` JSON body limit, parameterized Prisma queries, and React JSX text escaping for chat/commentary.
- Explicit CORS & WebSocket `Origin` allowlists.

---

## 15. Deployment Architecture

- **Frontend:** Vercel (`https://krikbuzz-live-beta.vercel.app`) builds `apps/web` with `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_WS_URL`.
- **Backend:** Render Free Web Service (`https://krikbuzz-live-71lt.onrender.com`) runs `npm run db:migrate && npm run start -w apps/api`, hosting Express, `/ws`, simulator, and outbox worker together.
- **Database:** Supabase PostgreSQL accessed via Session Pooler (`connection_limit=5` in `db/client.ts`).

---

## 16. Design Decisions and Trade-offs

| Decision | Why Chosen | Alternative Considered | Trade-off |
|---|---|---|---|
| Raw `ws` over Socket.IO | Matches exact `/ws?matchId=&since=` contract with minimal frame overhead | Socket.IO | Custom reconnect/backoff code in the client |
| PostgreSQL `balls` log as replay source | Survives restarts and guarantees exact `seq` ordering | In-memory ring buffer | Slight DB read on reconnect, indexed by `(matchId, seq)` |
| Outbox pattern for AI commentary | Keeps LLM latency completely out of ball broadcast | Inline `await` before WS publish | Commentary arrives ~0.5–1.5s after the ball |
| Single-instance API on Render Free | Zero Redis ops cost for prototype/demo | Multi-instance + Redis | Free tier sleeps after 15 min idle; single-node WS cap |

---

## 17. Scaling to 50 and 100,000 Fans

- **Measured 50-Client Capacity:** Tested locally (`tests/load/ws-50-clients.ts`) with 50 concurrent raw WS clients over 8 deliveries (`400/400` received, `0` missing/duplicate/out-of-order, `commitToClientMs` `p50=4ms`, `p95=15ms`, `p99=17ms`, `max=17ms`).
- **What Breaks First at 100,000 Fans (Design Analysis — Not Tested):**
  1. **Single Node Process Limits:** One Node.js process cannot hold 100,000 concurrent TLS/WebSocket sockets cleanly without exhausting memory, file descriptors, event-loop time, and outbound bandwidth during simultaneous broadcasts.
  2. **Reconnect Burst on Database:** If 100,000 clients reconnect at once, hitting PostgreSQL directly for `balls?since=` would saturate connection pools (`EMAXCONNSESSION`).
- **Horizontal Scale-Out Path:**
  - Run multiple stateless WS edge nodes behind a load balancer and publish committed `ball` / `chat` frames via **Redis Pub/Sub** (or Kafka/NATS) across nodes.
  - Keep **PostgreSQL** as the durable event log, and serve popular `balls?since=` replay windows from a **Redis cache / read replica** so reconnect storms do not hit the primary writer.
  - Scale the AI outbox workers separately from the WS fan-out tier.
