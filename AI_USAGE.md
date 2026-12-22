# Krikbuzz Live — AI Usage, Grounding & Walkthrough Guide

## 1. Runtime AI Architecture

Krikbuzz Live supports two runtime modes via `AI_PROVIDER` in `apps/api/src/config/env.ts`:
- `local`: Deterministic rule-based commentary, regex/lexicon chat moderation, and intent-based SQL Q&A (zero external API cost; used in automated tests).
- `openai`: OpenAI-compatible HTTP endpoint (`AI_BASE_URL`, `AI_API_KEY`, `AI_COMMENTARY_MODEL`, `AI_MODERATION_MODEL`, `AI_QA_MODEL`) with strict `AI_REQUEST_TIMEOUT_MS` (`5000ms` default) and Zod output validation.

---

## 2. AI Features & Reliability Guardrails

### A. Asynchronous Ball Commentary (Outbox Pattern)
- **Non-blocking Feed:** Ball persistence (`matches`, `balls`, `innings`) and WebSocket broadcast happen immediately on transaction commit. Commentary is enqueued into `outbox_events` (`eventType: "ball.commentary"`).
- **Schema & Grounding Validation:** LLM commentary is validated with Zod and checked against known player names and allowed numeric values from the delivery. Any hallucinated player name or number triggers deterministic fallback.
- **Retry & Fallback:** `CommentaryWorker` polls pending outbox events, retries transient failures (`429`/`503`/timeouts) with backoff up to `MAX_ATTEMPTS = 3`, and stores deterministic `fallback` commentary if retries are exhausted so no delivery is left permanently stuck.

### B. Fail-Closed Fan Chat Moderation
- **Pre-Persistence Gate:** Every chat message passes through `provider.classifyChat(text)` *before* database persistence or WebSocket broadcast.
- **Policy Enforcement:** Abusive/prohibited messages return HTTP `422` (`CHAT_MODERATION_REJECTED`) and are never stored or broadcast.
- **Fail-Closed Availability:** If the moderation provider is disabled or unreachable, chat returns HTTP `503` rather than allowing unmoderated content.

### C. SQL-Grounded "Ask the Match" Q&A
- **Allowlisted Intents:** Questions are classified into strict intents (`current_score`, `total_wickets`, `top_scorer`, `batter_stats`, `unsupported`).
- **Parameterized SQL Queries:** Answers are computed exclusively from persisted `innings` and `balls` rows in PostgreSQL.
- **Explicit Refusal:** Out-of-scope or prompt-injection questions (e.g., stadium weather, instructions override) are refused with a clear grounded-data boundary message.

---

## 3. Known Limitations
- On Render Free / quota-limited external LLM endpoints, if `AI_PROVIDER=openai` hits rate limits or timeouts, `CommentaryWorker` automatically falls back to deterministic `fallback` commentary after 3 attempts.
- Chat moderation is fail-closed (`503` if external moderation fails), unless `AI_PROVIDER=local` is configured.

---

## 4. 20-Minute Technical AI Walkthrough Outline

1. **Product Overview (1.5 min):** Live match centre problem statement, mobile-first UX, demo loop.
2. **Architecture & Monorepo (2 min):** `@krikbuzz/contracts`, `@krikbuzz/cricket-domain`, Express 5 + `ws`, Next.js 15, Supabase PostgreSQL.
3. **Live Scoring & ACID Persistence (2.5 min):** `SELECT ... FOR UPDATE` on `matches`, monotonic `seq`, legal vs illegal deliveries, cycle transitions.
4. **Real-Time WebSocket Fan-Out (2 min):** Raw `ws` hub, room management, heartbeat, backpressure queue.
5. **Reconnect & Race-Free Replay (2.5 min):** Subscribe-buffer-replay-flush algorithm (`/ws?matchId=demo&since=<seq>`).
6. **Transactional Over Predictions (2 min):** `0-5`, `6-10`, `11+` buckets, `10/3/0` scoring, lock on first ball of over, cycle leaderboard.
7. **Fan Chat & Moderation (2 min):** `pg_advisory_xact_lock` rolling rate limit (5 msgs / 10s), fail-closed moderation (`422` / `503`).
8. **AI Commentary & Outbox Worker (2 min):** Outbox decoupling, grounding checks, retry/backoff, deterministic fallback.
9. **Grounded Ask the Match (1.5 min):** Intent classification, parameterized SQL aggregates, explicit refusal.
10. **Security & Engineering Decisions (1 min):** Argon2id, HS256 JWT, RBAC, CORS/Origin checks, `seed.ts` idempotency.
11. **Reliability Limitations & Future Improvements (1 min):** Render Free spin-down, Redis Pub/Sub for multi-instance WS, AI innings summary.
