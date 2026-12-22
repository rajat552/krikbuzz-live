# Krikbuzz Live — Architecture

## System Overview

Krikbuzz Live is structured as a modular monolith with shared TypeScript packages:

- `packages/contracts`: Zod schemas and TypeScript types for REST and WebSocket frames.
- `packages/cricket-domain`: Pure cricket scoring, overs formatting (`47` legal balls -> `7.5`), delivery validation, and prediction bucket scoring (`10 / 3 / 0`).
- `apps/api`: Express 5 REST API, raw `ws` WebSocket hub, continuous match simulator, and PostgreSQL outbox commentary worker.
- `apps/web`: Next.js App Router frontend with TanStack Query and native browser WebSocket client.

```mermaid
flowchart LR
  User["Browser / Mobile Client (Vercel Next.js 15)"]
  API["Express 5 REST API (Render Node.js 22)"]
  WS["Raw WebSocket Hub /ws (Render Node.js 22)"]
  Sim["Match Simulator Loop (2.5s tick)"]
  Worker["Outbox Commentary Worker"]
  DB["PostgreSQL (Supabase Session Pooler)"]
  AI["AI Provider (OpenAI-Compatible or Local)"]

  User -- "HTTPS REST + JWT" --> API
  User -- "WSS /ws?matchId=demo&since=seq" --> WS
  API -- "Prisma ACID Tx" --> DB
  Sim -- "SELECT ... FOR UPDATE + Ball Insert" --> DB
  Sim -- "Publish After Commit" --> WS
  Worker -- "Poll Pending Outbox" --> DB
  Worker -- "Commentary Gen + Fallback" --> AI
  Worker -- "Broadcast Ready Commentary" --> WS
```

## Core Invariants

1. **PostgreSQL is authoritative:** Every delivery allocates a strictly monotonic `seq` under a `SELECT ... FOR UPDATE` lock on `matches`, inserts into `balls`, updates `innings`, locks/settles `prediction_windows`, and enqueues an `outbox_events` row in a single ACID transaction.
2. **Publish only after commit:** The WebSocket hub broadcasts `type: "ball"` frames only after the PostgreSQL transaction commits.
3. **Race-free WebSocket replay (`/ws?matchId=<id>&since=<seq>`):**
   - Registers the socket in `REPLAYING` mode and buffers incoming live frames.
   - Reads the persisted high-water mark `H` (`matches.last_seq`).
   - Queries `balls` where `seq > since AND seq <= H ORDER BY seq ASC` and sends them.
   - Discards buffered frames with `seq <= H`, sorts remaining buffered frames, flushes them, and transitions to `LIVE` mode.
4. **Transactional Prediction Locking:** Both `submitPrediction` and the simulator's first-ball lock acquire `SELECT ... FOR UPDATE` on the same `prediction_windows` row. Unique constraint `(user_id, match_id, cycle_no, innings_no, over_no)` prevents duplicate submissions.
5. **Atomic Chat Rate Limit & Fail-Closed Moderation:** Uses `pg_advisory_xact_lock(hashtext(user_id))` to enforce 5 messages per rolling 10 seconds across instances, followed by AI moderation before persistence/broadcast (HTTP 422 on abuse, HTTP 503 if moderation provider is unavailable).
6. **Grounded Ask the Match:** Maps questions to allowlisted intents, executes parameterized SQL aggregates against persisted `balls` and `innings`, and explicitly refuses unsupported or out-of-scope questions.

## Deployment Topology & Trade-offs

- **Frontend (Vercel Hobby):** Serves Next.js static/dynamic routes (`apps/web`) and connects via `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_WS_URL`.
- **Backend (Render Free Web Service):** Hosts Express 5 + raw `ws` + simulator + outbox worker in a single persistent Node.js process.
  - *Trade-off:* Render Free spins down after 15 minutes of inactivity (pausing the simulator and closing WS connections until the next request wakes it), and single-instance in-memory WS rooms avoid Redis operational overhead.
- **Database (Supabase Free PostgreSQL):** Accessed via Session Pooler (`aws-0-eu-central-1.pooler.supabase.com:5432`) with Prisma `6.19.3`.
