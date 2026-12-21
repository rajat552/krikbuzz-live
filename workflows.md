# Krikbuzz Live — Master Engineering Blueprint

> **Document status:** Implementation-ready technical specification  
> **Prepared for:** India AI Open 2026 · Round 2 · Full Stack Developer · Build  
> **Recommended repository:** `krikbuzz-live`  
> **Document date:** 21 December 2026  
> **Purpose:** Single source of truth for product scope, architecture, contracts, data model, workflows, tests, deployment and walkthrough preparation.

## How to read this document

Decision labels:

- **CONFIRMED** — explicitly stated in the user's dashboard or problem statement.
- **VERIFIED** — supported by an official technical source linked in References.
- **PROPOSED** — a recommended implementation decision, not an organiser-mandated detail.
- **ASSUMPTION** — temporary design choice because the brief is silent.
- **OPEN DECISION** — must be resolved before the affected implementation is finalized.
- **FUTURE** — outside minimum scope unless mandatory requirements are already reliable.

Response fields proposed for routes whose response schema is not specified by the competition are proposals. Do not change route names, request fields or any explicitly specified response shape.

**Implementation-agent instruction:** Before modifying or generating code, inspect the actual repository, branch, files, manifests, architecture, environment templates, migrations, tests, deployment configuration and recent commits. Preserve valid work. This document is a specification, not proof that features have been implemented. Never report a requirement complete until code, tests and the live deployment demonstrate it.

---

# 1. Project understanding

## 1.1 Product summary

**CONFIRMED:** Krikbuzz Live is a mobile-first, real-time cricket match centre. It must keep a live scoreboard and ball-by-ball feed synchronized for connected fans, recover every missed delivery after reconnect, support over predictions and a leaderboard, provide real-time fan chat with rate limiting and AI moderation, and expose AI commentary and grounded match Q&A.

The application is driven by a continuously running simulator for a match whose public identifier is exactly `demo`. It must emit at least one delivery every three seconds and loop indefinitely. Submission requires a public GitHub repository and a working live URL; the live application must remain available until 31 January 2027 according to the supplied dashboard/rules context.

## 1.2 Problem and value

A live sports product must remain correct under three simultaneous pressures:

1. **High fan concurrency:** many clients open the same match at nearly the same time.
2. **Unreliable networks:** clients disconnect during a delivery and must catch up without losing or duplicating events.
3. **Interactive intelligence:** predictions, chat and AI operate on authoritative match state without delaying or corrupting the live score.

The product's value is not the number of screens. It is trustworthiness: score, delivery sequence, prediction state and AI answers must agree with persisted match events.

## 1.3 Actors and stakeholders

| Actor | Goal | Capabilities |
|---|---|---|
| Visitor / anonymous fan | Follow the live demo | Read match list, scoreboard, ball history; read-only WebSocket |
| Registered fan | Participate | Predict, chat, ask match questions, view leaderboard |
| Admin | Operate demo | Fan capabilities plus admin-only simulator control |
| Evaluator | Verify contract | Exact routes, 50 WebSocket clients, replay, auth, predictions, chat and AI |
| Walkthrough interviewer | Assess ownership | Review architecture, failure handling, AI use and scale trade-offs |
| Operator / developer | Keep service online | Inspect health, logs, simulator, AI provider and deployment |

No separate moderator, team manager, real-world scorer or multi-tenant role is confirmed. Do not invent roles for the competition build.

## 1.4 Success outcomes

- Exact required HTTP routes and response contracts work on the live URL.
- `demo` continuously generates persisted delivery events without manual intervention.
- Every delivery has a sequence; scoreboard is correct to the delivery.
- Reconnecting clients receive every missed ball in strict order before live balls.
- 50 concurrent WebSocket clients receive every ball within one second in a measured test.
- Predictions lock at the target over's first delivery and are scored exactly once.
- Chat enforces five messages per user per rolling ten-second window; AI-flagged abuse returns HTTP 422 and is not broadcast.
- Every ball eventually has one line of commentary; commentary never blocks the live ball path.
- Ask the Match answers only from stored match data and refuses unsupported questions.
- Mobile-first UI covers loading, empty, error, keyboard and screen-reader basics.
- Secrets are not committed; writes are transaction-safe; README and ARCHITECTURE describe actual implementation and test evidence honestly.

---

# 2. Competition context, constraints and difficulty

## 2.1 Rules and timeline

**CONFIRMED from the supplied dashboard/problem statement:**

- India AI Open, Round 2; track/level: Full Stack Developer · Build.
- Participant is shortlisted.
- Solo only; no teams.
- AI coding tools are allowed, but the participant must understand every line shipped and explain AI usage.
- A fresh public repository must be created after 21 December 2026, 12:00 AM IST.
- Submission requires a public repository, working live URL and a three-line project description (form displays a 600-character maximum).
- Live link must remain available until 31 January 2027.
- Logged-in dashboard deadline: **Sunday, 27 December 2026, 11:59 PM IST**.
- Dashboard describes 50% project / 50% walkthrough and a 20-minute AI walkthrough. Previously researched official rules described a 15–20-minute walkthrough.

**OPEN discrepancy:** Dashboard says “Solo, 5 days” but states a window from 21 December 12:00 AM to 27 December 11:59 PM, which spans almost seven calendar days. The previously researched official rules page surfaced a 26 December deadline, while the user's logged-in dashboard says 27 December. Use the authenticated dashboard date (27 December) as the working deadline, but verify with AccioJob. Do not wait until the final day.

Prior research found official AccioJob material about the event's structure, timeline and rules. It did **not** establish a reliable public record of earlier India AI Open editions, prior winner projects, participant counts or acceptance rates. Do not invent a previous-year edition, likely competitor count, acceptance rate or rank. Difficulty ratings below are engineering analysis, not selectivity statistics.

Official competition pages:
- https://acciojob.com/aiopen
- https://acciojob.com/aiopen/rules

## 2.2 Difficulty and strategic priorities

This is a high-complexity solo full-stack build under time pressure. The main challenge is proving correctness across persisted event ordering, WebSocket fan-out/replay, race-safe prediction state, AI guardrails and deployment—not merely creating CRUD routes.

| Area | Difficulty | Main risk |
|---|---|---|
| Auth and roles | Medium | Secure password/JWT flow and server-side role enforcement |
| Cricket event/scoring | High | Extras, legal balls, over/innings transitions, score projection |
| WebSocket and replay | Very high | 50 clients, <1-second fan-out, replay/live race, ordering |
| Predictions | High | Over lifecycle, concurrent submissions, locking, idempotent settlement |
| Chat/moderation | Medium–high | Atomic rate limit, provider outages, moderation before publication |
| AI commentary/Q&A | High | Async jobs, provider timeouts, grounded answers and refusal |
| Frontend/accessibility | Medium–high | Multiple live panels, mobile interaction and state recovery |
| Deployment | High operational risk | Persistent WebSocket, simulator lifetime, secrets and uptime |
| Walkthrough | High ownership requirement | Explain code, failures, AI usage and scale honestly |

Official rubric: auth/roles 10, live feed/data model 12, realtime 20, predictions/leaderboard 15, chat 10, AI 18, engineering 15, bonus up to +30. Realtime + AI + engineering represent 53 of the 100 mandatory points. Prioritize these alongside core dependencies. Bonus work must not destabilize mandatory features.

**Strategy:** Build a reliable modular monolith first. Do not start with microservices, multi-region infrastructure, voice, push notifications or Redis. The specified evaluator test is 50 concurrent clients; design extension points for 100,000 fans but prove the 50-client case first.

---

# 3. Requirements inventory and scope

## 3.1 Mandatory

| ID | Requirement | Priority | Acceptance summary |
|---|---|---:|---|
| M1 | Auth and roles | P0 | Signup/login, JWT, Bearer auth, server-enforced `fan`/`admin` |
| M2 | Live feed/data model | P0 | Persist every delivery with integer sequence; accurate runs, wickets, legal overs, run rate |
| M3 | Realtime | P0 | Exact raw WS endpoint; <1-second fan-out; ordered missed-ball replay before live events |
| M4 | Predictions/leaderboard | P0 | Next-over buckets; lock at first delivery; one per fan/over; 10/3/0 scoring |
| M5 | Fan chat | P0 | Match chat; 5 messages/10 seconds/user; AI moderation; abuse returns 422 |
| M6a | AI commentary | P0 | One line per ball, based only on ball data, generated asynchronously |
| M6b | Ask the Match | P0 | Stored-data answers only; no invented numbers; refuse unknown facts |
| M7 | Product quality | P0 | Mobile-first responsive UI, loading/empty/error, keyboard and screen-reader basics |

## 3.2 Good-to-have and bonus

| ID | Feature | Priority | Gate |
|---|---|---:|---|
| G1 | Two WebSocket instances using Redis Pub/Sub | P1 | Only after single-instance ordering/replay and 50-client tests pass |
| G2 | Three-highlight AI innings summary | P1 | After innings lifecycle, commentary and Q&A are reliable |
| B1 | Wicket push notifications | P2 | After PWA/service worker and permission UX |
| B2 | Offline scorecard PWA | P2 | Cache last known score and clearly mark stale/offline |
| B3 | Voice Ask the Match | P3 | Only if all P0 work and deployment are complete |

## 3.3 Recommended additions beyond the brief

These are reliability proposals, not organiser-mandated features.

| ID | Addition | Value | Priority / complexity |
|---|---|---|---|
| R1 | Database outbox for ball events/AI jobs | Recover publication or AI work after process crash | P1 / Medium |
| R2 | Match cycle identifier | Infinite `demo` loop without reusing prediction keys | P0 design / Low–medium |
| R3 | Visible connection state and replay cursor | Makes network recovery explicit | P1 / Low |
| R4 | AI provider adapter with timeout/fallback | Avoid vendor coupling and stalled feed | P1 / Medium |
| R5 | Secure admin bootstrap/audit | Prevent public role escalation | P0 security / Low |
| R6 | Structured logs and latency evidence | Debugging and measured 50-client proof | P1 / Medium |
| R7 | Simulator lease/singleton guard | Prevent duplicate loops on multiple replicas | P1 if multi-replica / Medium |
| R8 | Idempotent prediction settlement | Prevent duplicate awards after retries | P0 / Medium |
| R9 | Separate readiness endpoint | DB/worker diagnosis without changing health contract | P2 / Low |
| R10 | Contract-test fixtures | Protect exact route names and response envelopes | P0 / Low |

Do not add email verification, password recovery, social login, real cricket-provider ingestion, payments, subscriptions, multi-league/fantasy support or elaborate admin analytics in the competition window unless explicitly requested later.

---

# 4. Roles, access and permissions

## 4.1 Role behaviour

**Visitor:** can read public match list, scoreboard and ball history and establish a read-only WebSocket. Cannot predict, chat or use authenticated actions.

**Fan:** authenticated visitor; can predict, chat and ask questions; can view leaderboard; cannot control the simulator or change roles/points.

**Admin:** all fan capabilities plus `POST /api/matches/:id/simulate` and any explicitly added protected diagnostics. Admin is provisioned through a controlled seed/bootstrap, never public signup.

The brief does not explicitly require login for WebSocket reads. **PROPOSED:** keep match feed read-only/public to preserve compatibility with a client that supplies only `matchId` and `since`; protect all mutations with JWT.

## 4.2 Permission matrix

| Action | Visitor | Fan | Admin |
|---|:---:|:---:|:---:|
| Health, match list, ball history | Yes | Yes | Yes |
| Read-only `/ws` | Yes | Yes | Yes |
| Signup/login | Yes | Yes | Yes |
| Submit prediction | No | Yes | Yes |
| View leaderboard | Yes | Yes | Yes |
| Send chat / Ask | No | Yes | Yes |
| Simulate/control demo | No | No | Yes |
| Change role | No | No | Controlled operator only |

**Authorization invariants:** backend derives ID/role from verified token or trusted session; never trusts `role`, `userId`, `points`, `seq` or ownership in a request body. New signups always get `fan`. A fan calling simulator control receives HTTP 403. Public serializers never expose password hashes, tokens or private moderation metadata.

---

# 5. Technology stack and decisions

## 5.1 Recommended stack

**PROPOSED:** TypeScript across the frontend and API; separate Next.js frontend and long-running Express backend. This preserves the raw WebSocket contract while keeping frontend deployment independent.

| Layer | Selection | Purpose |
|---|---|---|
| Frontend | Next.js App Router + React + TypeScript | Routing, layouts, Server/Client Component split |
| Styling | Tailwind CSS | Responsive design tokens and component styling |
| UI primitives | shadcn/ui / accessible Radix primitives where useful | Reusable accessible controls; customize to product design |
| Icons | Lucide React | Consistent iconography |
| Server state | TanStack Query | Fetch/cache/refetch/mutation state |
| Local UI state | React state/context; Zustand only if proven necessary | Avoid redundant state layers |
| Forms/validation | React Hook Form + Zod | Client forms and shared schema validation |
| API | Node.js Active LTS + Express 5 + TypeScript | Modular REST backend |
| WebSocket | `ws` raw WebSocket attached to the same HTTP server | Exact `/ws` endpoint, compatible with native browser WebSocket |
| Database | PostgreSQL | Transactions, uniqueness constraints, locking and aggregates |
| Data access | Prisma ORM plus parameterized SQL where required | Migrations and typed access; PostgreSQL advisory locks may need raw SQL |
| Auth | JWT + Argon2id password hashing | Required Bearer-token authentication |
| Background jobs | PostgreSQL outbox/job rows + worker loop | Durable commentary and event dispatch without broker initially |
| Cache / multi-instance | None initially; Redis Pub/Sub optional | G1 only after baseline passes |
| Tests | Vitest, Supertest, `ws`, Playwright, k6/autocannon or purpose-built WS harness | Unit, contract, E2E, load |
| Logging | Pino or equivalent structured logger | Correlated JSON logs with redaction |
| Hosting | Next.js host + persistent Node backend + managed PostgreSQL | Long-lived WS and simulator process |

## 5.2 Version policy (checked 21 December 2026)

Official Node.js release information lists 26.x as Active LTS, 24.x and 22.x as Maintenance LTS, and 27.x as Alpha. Express 5.x requires Node.js 18 or higher. Next.js support policy lists 16.x as Active LTS and 15.x as Maintenance LTS. PostgreSQL's version policy lists supported major releases, including 19 (newly released November 2026) and 18. A conservative project choice is Node.js 26.x and PostgreSQL 18.x, subject to hosting/ORM compatibility. Do not use Node.js 27 Alpha.

Use current patch releases when the repository is initialized and commit the lockfile. Do not pin blindly to `latest` for production. Re-check the selected Next.js/Prisma/native-module compatibility before installing; provider support and release status can change.

## 5.3 Why a modular monolith

One match, one solo developer and a short delivery window favour a single deployable backend with clear modules. It avoids distributed transaction and deployment complexity while leaving a clean path to separate workers or add Redis when measured need exists. Do not create separate auth, match, chat, AI and WebSocket microservices during the competition window.

## 5.4 Important trade-offs

| Pattern | Decision | Reason |
|---|---|---|
| Socket.IO-only | Avoid | Socket.IO framing is not the required raw WebSocket protocol |
| Microservices | Avoid initially | Adds operational complexity without demonstrated need |
| Redis from day one | Defer | Single instance is sufficient to target the stated 50-client test; Redis is G1 |
| Serverless-only API | Avoid for socket/simulator | These require long-lived execution or a separate persistent service |
| LLM-computed scores | Prohibited | Match truth must come from database/domain calculation |
| In-memory-only ball history | Prohibited | Replay requires durable history |
| Process-local rate limiter only | Avoid | Resets on restart and fails across replicas |

---

# 6. System architecture

## 6.1 High-level diagram

```mermaid
flowchart TB
  Fan[Fan Browser / Mobile]
  Admin[Admin Browser]
  Web[Next.js Web App]
  API[Express REST API]
  WS[Raw WebSocket Hub /ws]
  Sim[Demo Simulator]
  Worker[Outbox and AI Worker]
  DB[(PostgreSQL)]
  LLM[Configured LLM Provider]
  Redis[(Redis - optional G1)]
  Fan --> Web
  Admin --> Web
  Web -->|HTTPS REST| API
  Web <-->|WSS| WS
  API --> DB
  WS --> DB
  Sim --> DB
  Sim -->|publish after commit| WS
  Sim -->|durable jobs/outbox| DB
  Worker --> DB
  Worker --> LLM
  Worker -->|commentary event| WS
  WS -.-> Redis
  Redis -.-> WS
```

## 6.2 Module boundaries

| Module | Owns | Must not own |
|---|---|---|
| `auth` | Signup/login, password hash, JWT, role middleware, admin bootstrap | Score logic/client-only access control |
| `matches` | Public match list, current snapshot, ball-history queries | Random simulator logic/LLM prompts |
| `cricket` | Delivery validation, legal-ball rules, score/innings/cycle transitions | HTTP formatting or React state |
| `simulator` | Scheduling next delivery and invoking domain service | Broadcasting before persistence |
| `realtime` | Upgrade, subscriptions, replay, ordered fan-out, heartbeat | Independent score writes |
| `predictions` | Window open/lock/settle, uniqueness, scoring, leaderboard | Trusting UI state or client points |
| `chat` | Rate limit, moderation, persistence and publication | Publishing unmoderated message |
| `ai` | Provider adapter, prompt, structured output, retries/refusal | Mutating score or authoritative stats |
| `outbox` | Retryable event/job dispatch | Business rules |
| `observability` | Request IDs, logs, metrics, health | Exposing secrets |

## 6.3 Critical event ordering

1. Validate simulator/domain state.
2. In one database transaction allocate sequence, persist ball, update match/innings aggregate and create outbox/job records.
3. Commit.
4. Immediately publish committed `ball` to sockets (fast path), with outbox retry if the process stops between commit and publication.
5. Generate commentary asynchronously.

**Never call the LLM before publishing the ball. Never broadcast an uncommitted ball.**

---

# 7. Cricket domain model and scoring rules

## 7.1 Core terminology

- **Delivery / ball event:** one delivery attempt. A wide or no-ball is still a delivery event and receives a `seq`.
- **Legal ball:** a delivery that counts towards the six legal balls of an over.
- **Over:** six legal deliveries. Illegal deliveries increase delivery attempts but do not advance the legal-ball count.
- **Innings:** one side's batting turn.
- **Cycle:** one complete simulated match. `demo` loops forever, so cycle distinguishes repeated innings/over identifiers.
- **Sequence:** monotonically increasing integer per match; never resets at innings or cycle boundaries.

## 7.2 Delivery data contract

Every stored delivery needs enough facts to calculate the scoreboard and answer supported questions.

| Field | Type | Meaning |
|---|---|---|
| `id` | UUID | Internal primary key |
| `match_id` | text/FK | Match identifier, including `demo` |
| `seq` | bigint/integer | Strictly increasing per-match sequence |
| `cycle_no` | integer | Infinite-loop cycle number |
| `innings_no` | integer | Innings number in cycle |
| `over_no` | integer | Internal over number; external serialization must be consistent |
| `delivery_attempt_no` | integer | Attempt within over, including illegal deliveries |
| `legal_ball_no` | integer/null | Legal-ball position; derived according to event semantics |
| `striker_id` / `striker_name` | nullable FK/text | Batter on strike |
| `non_striker_id` / `non_striker_name` | nullable FK/text | Other batter |
| `bowler_id` / `bowler_name` | nullable FK/text | Bowler |
| `batter_runs` | smallint | Runs credited to batter |
| `wide_runs` | smallint | Wide extras |
| `noball_runs` | smallint | No-ball extras, excluding batter runs |
| `bye_runs` | smallint | Bye extras |
| `legbye_runs` | smallint | Leg-bye extras |
| `penalty_runs` | smallint | Penalty extras if modelled |
| `extras` | smallint | Sum of extras |
| `total_runs` | smallint | `batter_runs + extras` |
| `is_legal` | boolean | Whether delivery counts as a legal ball |
| `is_wicket` | boolean | Whether a wicket occurred |
| `wicket_type` | enum/text/null | Dismissal type |
| `dismissed_batter_id` | nullable | Dismissed batter |
| `created_at` | timestamptz | Persisted event time |

Use integer run counts and legal-ball counters, never floating point.

## 7.3 Scoring invariants

1. `total_runs = batter_runs + extras`.
2. `extras` equals the sum of stored extra subtypes.
3. `legal_ball_count` increments only when `is_legal = true`.
4. Wides and no-balls are delivery events but not legal balls.
5. Byes and leg-byes normally count as legal balls when the delivery itself is legal.
6. Wickets increment innings wickets at most once per delivery; dismissal type determines whether it can occur on a no-ball.
7. Innings total is the sum of `total_runs`.
8. Overs are display notation, not decimal arithmetic. 47 legal balls display as `7.5 overs`, not `7.83`.
9. Run rate is `total_runs * 6 / legal_ball_count`; define a zero/empty display before the first legal ball.
10. Ball insert and match/innings projection update commit atomically.
11. `UNIQUE(match_id, seq)`.
12. Sequence does not reset between innings or cycles.

## 7.4 Scoreboard projection

Persist a compact current snapshot to avoid aggregating full history on every UI refresh. The ball event table remains the authoritative replay/audit source.

Recommended active-innings projection: total runs, wickets, legal balls, extras breakdown, current striker/non-striker, batter and bowler figures if supported, current over, innings status, target/chase state, cycle number and last processed sequence. Update it in the same transaction as the ball. Rebuild snapshots from persisted deliveries and verify consistency if a repair is needed.

## 7.5 Simulator behaviour

**CONFIRMED:** Match id `demo`; continuous simulator; at least one delivery every three seconds; loops forever.

**PROPOSED default:** T20-style two-innings match, 20 overs maximum or 10 wickets per innings. Second innings ends when target is reached or innings ends. After result, start a new cycle while retaining match id and globally increasing `seq`.

**ASSUMPTION:** T20 is a practical demo format, not a competition-mandated format; keep it configurable.

```mermaid
stateDiagram-v2
  [*] --> Initializing
  Initializing --> PredictionOpen: load or seed match/innings
  PredictionOpen --> OverInProgress: first delivery commits; window locks
  OverInProgress --> OverInProgress: delivery does not complete over
  OverInProgress --> PredictionOpen: six legal balls completed
  OverInProgress --> InningsComplete: 10 wickets or max overs
  InningsComplete --> SecondInnings: first innings complete
  SecondInnings --> MatchComplete: target reached or innings completed
  MatchComplete --> NewCycle: persist result and increment cycle
  NewCycle --> PredictionOpen
```

Simulator rules:

- Use an async loop with one in-flight delivery; avoid overlapping `setInterval` callbacks.
- Target one delivery event every 2–3 seconds. Never await AI in the simulator loop.
- On restart, reconstruct state from DB; never reset `seq` or overwrite match history.
- Use a simulator lease/advisory lock if multiple replicas may start; one backend replica is safest initially.
- `POST /api/matches/:id/simulate` is idempotent and must not create duplicate loops.
- Each delivery attempt gets a sequence, including illegal deliveries.
- Generate bounded, internally valid dots, singles, doubles, boundaries, wickets, wides and no-balls.
- Model strike changes, over-end strike, supported run-outs and valid dismissal restrictions.
- If innings ends mid-over: recommended rule is to settle a started partial over on actual runs; cancel a prediction window for an over that never started. The brief does not specify this; document and test the selected rule.
- On cycle completion, increment `cycle_no`, reset innings/over state, retain `seq`, and create a new cycle record.

## 7.6 Prediction window lifecycle

The target over is open until its first delivery commits.

Recommended lifecycle:

- At match initialization open cycle 1 / innings 1 / over 1.
- While over N is being played, fans may predict the next upcoming over N+1, giving them time before the next over starts.
- When the first delivery of target over N is about to commit, lock its prediction-window row in the same database transaction boundary used by prediction submission.
- At over completion, open the next target window unless the innings ends.
- If innings ends before a target over starts, mark it cancelled; do not award points.

**Concurrency invariant:** Prediction submission and simulator locking serialize on the same `prediction_windows` row (for example, `SELECT ... FOR UPDATE`). If the lock transaction commits first, the prediction is rejected. If the prediction transaction locks and commits first, it is accepted. Backend transaction order is authoritative; the frontend disabled state is only a convenience.

## 7.7 Bucket scoring

Buckets from the problem statement:

- `0-5`: 0 through 5 runs inclusive.
- `6-10`: 6 through 10 inclusive.
- `11+`: 11 or more.

Award 10 for exact bucket, 3 for immediately adjacent bucket, 0 otherwise. Treat buckets as ordered `[0-5, 6-10, 11+]`. Actual over runs include batter runs and all extras. Settlement is idempotent and updates each prediction exactly once.

---

# 8. Realtime architecture and exact WebSocket contract

## 8.1 Required protocol

**CONFIRMED endpoint:**

```text
GET /ws?matchId=<id>&since=<seq>
```

This must be a **raw WebSocket** endpoint. Do not require a Socket.IO client/framing. The browser uses the standard WebSocket API; backend uses `ws` or another raw RFC 6455 implementation.

Every ball frame must be JSON with `type: "ball"` and an increasing integer `seq`. Additional event facts may be included. Example schema (illustrative values only):

```json
{
  "type": "ball",
  "seq": 105,
  "matchId": "demo",
  "cycle": 1,
  "innings": 1,
  "over": 3,
  "delivery": 2,
  "batter": "A. Batter",
  "bowler": "B. Bowler",
  "batterRuns": 4,
  "extras": 0,
  "totalRuns": 4,
  "isLegal": true,
  "isWicket": false,
  "score": { "runs": 27, "wickets": 1, "legalBalls": 20, "overs": "3.2", "runRate": 8.1 }
}
```

## 8.2 Race-free reconnect algorithm

Querying history and subscribing afterwards can lose a ball arriving between those operations. Subscribe and buffer first, then replay.

```mermaid
sequenceDiagram
  participant C as Reconnecting client
  participant W as WebSocket hub
  participant D as PostgreSQL
  participant P as Publisher / outbox
  C->>W: Upgrade /ws?matchId=demo&since=100
  W->>W: Validate; subscribe socket in REPLAYING mode
  W->>W: Buffer new live events
  W->>D: Read persisted high-water seq H
  W->>D: Query seq > 100 and seq <= H ORDER BY seq
  D-->>W: 101...H
  W-->>C: Send replay 101...H in order
  P-->>W: Events committed while replay ran
  W->>W: Drop buffered seq <= H; sort remaining events
  W-->>C: Send buffered seq > H
  W->>W: Switch socket to LIVE mode
  P-->>W: New committed ball
  W-->>C: Send next ball
```

Algorithm:

1. Validate `matchId` and parse `since` as a non-negative safe integer/bigint. If omitted, default to 0 only if implementation explicitly supports it. Reject malformed, negative or unsafe values.
2. Register socket in match room immediately with state `REPLAYING`. Buffer all newly published balls for it.
3. Read persisted high-water mark `H` after subscription is active.
4. Query all persisted balls `since < seq <= H`, ordered ascending. Do not silently truncate replay. REST history must also return every ball after `since` as specified.
5. Send database replay in ascending order.
6. Sort buffered events; discard buffered `seq <= H` (already replayed); send remaining events in order.
7. Switch to `LIVE`; continue through a serialized per-client queue.
8. Track last contiguous sequence. Deduplicate publication by `(matchId, seq)`. If a gap is detected, fill it from DB before resuming score advancement.

Use bounded replay/send buffers. Disconnect persistently slow clients and require reconnect from their last contiguous sequence; never allow unbounded memory queues.

## 8.3 Persistence and publisher ordering

- PostgreSQL is authoritative; WebSocket frames notify clients about committed rows.
- Allocate sequence in a transaction under a match-row lock or equivalent atomic counter.
- Never broadcast an uncommitted ball.
- Commit outbox event with the ball. Fast path may publish immediately after commit; dispatcher recovers after process interruption.
- Use stable event IDs; duplicate publishes are safe because clients deduplicate by sequence.
- Preserve per-match ordering; do not dispatch seq 105 before 104.

## 8.4 Additional WebSocket event types

The brief fixes ball event type/sequence only. Additional events are proposed and must not change the `ball` frame:

| `type` | Purpose | Suggested fields |
|---|---|---|
| `commentary` | AI line ready | `ballSeq`, `text`, `source`, `createdAt` |
| `chat` | Approved message | `messageId`, `userId`, `name`, `text`, `createdAt` |
| `leaderboard` | Ranking changed | `items`, `cycle`, `innings` |
| `prediction_locked` | Window closed | `cycle`, `innings`, `over` |
| `match_state` | Innings/cycle/status transition | `cycle`, `innings`, `status`, `score` |
| `error` | Non-fatal protocol issue | `code`, `message` |

Do not use ball `seq` as a chat sequence. Commentary is linked through `ballSeq`.

## 8.5 Connection management and security

- Use `wss://` in production.
- Validate `Origin` against an explicit allowlist during upgrade.
- Set a maximum frame payload (e.g. 64 KiB); chat text goes through REST, not arbitrary WS commands.
- Send ping frames and require pong; remove dead sockets.
- Set connection limits that do not block the evaluator's 50-client test.
- Fan out each ball once per match room; do not query DB once per client for every ball.
- Use per-client queues/backpressure checks; close slow clients safely.
- Log connection counts, replay duration, latency, abnormal closes and overflows; never log tokens or full private chat content.

## 8.6 Horizontal scaling (G1)

Only after single-instance correctness:

- Run multiple WS gateways/backend instances.
- Publish committed outbox events to Redis Pub/Sub match channels.
- Each instance subscribes and broadcasts to local sockets.
- PostgreSQL remains authoritative for replay and state.
- Preserve per-match ordering explicitly; Pub/Sub is not durable replay.
- If durable cross-instance consumption is needed, use Redis Streams or another durable broker rather than assuming Pub/Sub retains missed events.
- Maintain one simulator leader/lease, never one simulator per API replica.

---

# 9. API design — required contract and supporting routes

## 9.1 Global conventions

- Base path `/api`; JSON request bodies.
- Timestamps ISO 8601 UTC; runs, wickets, sequence numbers and legal-ball counts are integers.
- Validation errors are predictable and do not leak stack traces.
- Authenticated requests support `Authorization: Bearer <token>`.
- Do not add fields to an explicitly exact success response.
- Do not rename, version or proxy away the required route names.

## 9.2 Exact required routes

### `GET /api/health`

Public; HTTP 200; **exact body** `{ "status": "ok" }`. Keep this body unchanged. Add a separate optional readiness endpoint if needed.

### `POST /api/auth/signup`

Public. Request `{email,password,name}`. Proposed success HTTP 201 with `{ "token": "...", "user": {...} }`. Canonicalize email; validate fields; hash password with Argon2id; assign `fan` on server; reject duplicate canonical email with HTTP 409; never return password hash. Ignore/reject any client-supplied role.

### `POST /api/auth/login`

Public. Request `{email,password}`. Success HTTP 200 with `{ "token": "...", "user": {...} }`. Invalid credentials return HTTP 401 with a generic message; do not reveal whether email exists.

### `GET /api/matches`

Public. Proposed response `{ "matches": [...] }`, including `demo`, current score projection, match/cycle/innings state and status. Values must come from DB, not hardcoded UI data.

### `GET /api/matches/:id/balls?since=<seq>`

Public. Required response `{ "balls": [...] }`. Return every persisted ball where `seq > since`, sorted ascending. Validate `since` as non-negative integer. Default to 0 only if explicitly supported. Do not silently impose a small default limit that truncates replay.

### Raw WebSocket `/ws?matchId=<id>&since=<seq>`

Standard raw WebSocket handshake. Required ball message `{ "type": "ball", "seq": <increasing integer>, ... }`. Replay all missed balls in order before later live events. Socket.IO is not a substitute.

### `POST /api/matches/:id/predictions`

Authenticated fan/admin. Exact request `{innings,over,bucket}` where bucket is `0-5`, `6-10` or `11+`. Proposed success HTTP 201 `{ "prediction": {...} }`. Reject invalid bucket, closed/started over or duplicate user prediction. DB uniqueness is mandatory.

### `GET /api/matches/:id/leaderboard`

Public read is proposed. Suggested response `{ "leaderboard": [{ "rank": 1, "userId": "...", "name": "...", "points": 10 }] }`. Sort points descending; deterministic tie-breaker (exact predictions, then stable name/ID). Decide scope (recommended: current cycle) and include cycle context.

### `POST /api/matches/:id/chat`

Authenticated fan/admin. Request `{text}`. Proposed success HTTP 201 `{ "message": {...} }`. Max 5 messages per user per rolling 10 seconds. AI-flagged abuse returns HTTP 422 and is not broadcast. Suggested other errors: 400 invalid, 401 unauthenticated, 404 unknown match, 429 rate limited, 503 moderation provider unavailable (fail closed).

### `POST /api/matches/:id/ask`

Authenticated fan/admin. Request `{question}`. Required response `{ "answer": "..." }`. An unsupported/unknown fact receives a refusal inside `answer`; do not guess statistics.

### `POST /api/matches/:id/simulate`

Admin only. Proposed success HTTP 202 `{ "status": "running" }`. Idempotently ensure one simulator loop is running. Simulator should auto-start on backend deployment so evaluator need not trigger it manually.

## 9.3 Supporting routes (proposed only)

| Method | Path | Purpose | Auth |
|---|---|---|---|
| GET | `/api/matches/:id` | Current match snapshot | Public |
| GET | `/api/matches/:id/chat` | Recent approved chat history | Public/fan |
| GET | `/api/me` | Current user profile | Authenticated |
| GET | `/api/ready` | DB/worker readiness diagnostics | Internal/protected |
| GET | `/api/admin/simulator` | Simulator status, last seq/tick | Admin |

These are not competition requirements. Add only where the UI or operator workflow needs them.

## 9.4 Error envelope (proposed for unspecified errors)

```json
{
  "error": {
    "code": "PREDICTION_LOCKED",
    "message": "Predictions for this over are closed."
  }
}
```

Do not wrap explicitly required success bodies inside a generic `{data: ...}` envelope.

---

# 10. Database architecture

## 10.1 Core entities

### `users`

| Field | Type | Constraint |
|---|---|---|
| `id` | UUID | Primary key |
| `email` | citext or normalized varchar | Unique canonical email, not null |
| `name` | varchar | Not null, bounded length |
| `password_hash` | text | Argon2id hash, not null |
| `role` | enum | `fan` / `admin`, default `fan` |
| `created_at`, `updated_at` | timestamptz | Not null |
| `disabled_at` | timestamptz nullable | Optional account disable |

Never store plaintext passwords or serialize `password_hash` to clients/logs.

### `matches`

| Field | Type | Constraint |
|---|---|---|
| `id` | varchar | Primary key; seeded row exactly `demo` |
| `name` | varchar | Not null |
| `format_overs` | smallint | Proposed default 20 |
| `status` | enum | scheduled/live/completed |
| `current_cycle_no`, `current_innings_no` | integer | Not null |
| `next_seq`, `last_seq` | bigint | Atomic sequence counter / last committed sequence |
| `created_at`, `updated_at` | timestamptz | Not null |

### `match_cycles`

| Field | Type | Constraint |
|---|---|---|
| `id` | UUID | Primary key |
| `match_id` | varchar FK | References matches |
| `cycle_no` | integer | Unique with match_id |
| `status` | enum | live/completed |
| `started_at`, `completed_at` | timestamptz | |
| `result_summary` | jsonb nullable | Derived display result, not authoritative delivery history |

### `teams`

- `id` UUID primary key; `match_id` FK; `team_code` and `name`; optional short name/colour; `created_at`.
- Unique `(match_id, team_code)` so a team is scoped to a simulated match.
- The demo seed creates the two teams and must be repeatable.

### `players`

- `id` UUID primary key; `team_id` FK; `name`; optional batting/bowling style fields only if actually used; `created_at`.
- Index `(team_id, name)`; player identities must be stable across deliveries so Q&A aggregates do not rely on fuzzy display-name matching.
- Do not add real-world player facts unless sourced; fictional/demo player names are sufficient.

### `innings`

| Field | Type | Constraint |
|---|---|---|
| `id` | UUID | Primary key |
| `match_id` | varchar FK | Not null |
| `cycle_no` | integer | Not null |
| `innings_no` | smallint | 1 or 2 for assumed T20 format |
| `batting_team_id`, `bowling_team_id` | UUID FKs | Not null |
| `runs`, `wickets`, `legal_balls`, `extras` | integer | Non-negative, not null |
| `status` | enum | scheduled/live/completed |
| `target_runs` | integer nullable | Target for chase |
| `last_seq` | bigint | Last delivery affecting innings |
| `started_at`, `completed_at` | timestamptz | |
| Unique | `(match_id, cycle_no, innings_no)` | Prevent duplicate innings |

### `balls`

Use the delivery fields from §7.2. Required constraints and indexes:

- Primary key `id`.
- `UNIQUE(match_id, seq)`.
- Index `(match_id, seq)` for replay.
- Index `(match_id, cycle_no, innings_no, over_no)` for over aggregates.
- Foreign keys to match/cycle/innings where represented separately.
- Checks for non-negative batter runs, extras and total runs.
- Check `total_runs = batter_runs + extras` via a check/generated constraint where practical.

### `prediction_windows`

| Field | Type | Constraint |
|---|---|---|
| `id` | UUID | Primary key |
| `match_id` | varchar FK | Not null |
| `cycle_no`, `innings_no`, `over_no` | integers | Not null |
| `status` | enum | open/locked/settled/cancelled |
| `opened_at` | timestamptz | |
| `locked_at`, `settled_at` | timestamptz nullable | |
| `actual_runs` | integer nullable | Includes extras |
| `actual_bucket` | enum nullable | `0-5`, `6-10`, `11+` |
| Unique | `(match_id, cycle_no, innings_no, over_no)` | One window per target over |

### `predictions`

| Field | Type | Constraint |
|---|---|---|
| `id` | UUID | Primary key |
| `window_id` | UUID FK | Not null |
| `match_id` | varchar FK | Not null for efficient queries |
| `cycle_no`, `innings_no`, `over_no` | integers | Denormalized key fields, kept consistent |
| `user_id` | UUID FK | Not null |
| `bucket` | enum | Only allowed buckets |
| `points_awarded` | smallint | Default 0 |
| `status` | enum | submitted/scored/cancelled |
| `created_at`, `settled_at` | timestamptz | |
| Unique | `(user_id, match_id, cycle_no, innings_no, over_no)` | Prevent double prediction |

### `chat_messages`

- `id` UUID primary key.
- `match_id` FK, `user_id` FK.
- `text` bounded varchar (proposed max 500), plain text.
- `moderation_status` for internal audit if rejected records are retained separately; public history contains approved messages only.
- `created_at` timestamptz.
- Index `(match_id, created_at)`.

### `chat_rate_events`

- `id` UUID primary key, `user_id` FK, `attempted_at` timestamptz.
- Index `(user_id, attempted_at)`.
- Retain only what is needed for rolling rate calculation and short diagnostics.
- PostgreSQL transaction/advisory locking can serialize attempts per user across backend replicas sharing the DB. Redis atomic counters are a future option.

### `commentaries`

- `id` UUID primary key; `match_id`; `ball_seq`; `text`; `source` (`llm`/`fallback`); `status`; timestamps.
- Unique `(match_id, ball_seq)` for one final commentary per ball.
- Commentary references the ball's sequence; it is not a new delivery event.

### `outbox_events`

- `id` UUID, aggregate type/id, event type, aggregate sequence, JSON payload, status (`pending`/`processing`/`delivered`/`dead_letter`), attempt count, retry time, timestamps.
- Index `(status, available_at, created_at)` and `(aggregate_id, aggregate_seq)`.
- Commit outbox event with the business write; never expose its internal payload directly.

### `ai_jobs`

Can be represented by outbox events; avoid duplicate job storage unless a distinct lifecycle is needed. If separate, include job type, match, ball sequence, typed input payload, status, attempts, lease, retry time, error code and timestamps. Unique `(job_type, match_id, ball_seq)` for commentary job idempotency. Never persist provider API keys.

### `admin_audit_events` (recommended)

Record admin actor, simulator action, match, timestamp and result. Do not store tokens. If omitted under time pressure, at least log admin operations structurally.

## 10.2 ER diagram

```mermaid
erDiagram
  USERS ||--o{ PREDICTIONS : submits
  USERS ||--o{ CHAT_MESSAGES : writes
  USERS ||--o{ CHAT_RATE_EVENTS : generates
  MATCHES ||--o{ MATCH_CYCLES : contains
  MATCHES ||--o{ TEAMS : has
  TEAMS ||--o{ PLAYERS : includes
  MATCHES ||--o{ INNINGS : has
  MATCHES ||--o{ BALLS : records
  MATCHES ||--o{ PREDICTION_WINDOWS : opens
  MATCHES ||--o{ CHAT_MESSAGES : hosts
  MATCHES ||--o{ COMMENTARIES : produces
  MATCH_CYCLES ||--o{ INNINGS : groups
  TEAMS ||--o{ INNINGS : bats_or_bowls
  PLAYERS ||--o{ BALLS : participates
  MATCH_CYCLES ||--o{ BALLS : groups
  PREDICTION_WINDOWS ||--o{ PREDICTIONS : accepts
  BALLS ||--o| COMMENTARIES : receives
  MATCHES ||--o{ OUTBOX_EVENTS : emits
  USERS {
    uuid id PK
    string email UK
    string name
    string password_hash
    enum role
  }
  MATCHES {
    string id PK
    int current_cycle_no
    int current_innings_no
    bigint next_seq
    bigint last_seq
    enum status
  }
  TEAMS {
    uuid id PK
    string match_id FK
    string team_code
    string name
  }
  PLAYERS {
    uuid id PK
    uuid team_id FK
    string name
  }
  MATCH_CYCLES {
    uuid id PK
    string match_id FK
    int cycle_no
    enum status
  }
  INNINGS {
    uuid id PK
    string match_id FK
    int cycle_no
    int innings_no
    int runs
    int wickets
    int legal_balls
  }
  BALLS {
    uuid id PK
    string match_id FK
    bigint seq
    int cycle_no
    int innings_no
    int over_no
    int total_runs
    boolean is_legal
    boolean is_wicket
  }
  PREDICTION_WINDOWS {
    uuid id PK
    string match_id FK
    int cycle_no
    int innings_no
    int over_no
    enum status
  }
  PREDICTIONS {
    uuid id PK
    uuid window_id FK
    uuid user_id FK
    enum bucket
    int points_awarded
    enum status
  }
  CHAT_MESSAGES {
    uuid id PK
    string match_id FK
    uuid user_id FK
    string text
    datetime created_at
  }
  CHAT_RATE_EVENTS {
    uuid id PK
    uuid user_id FK
    datetime attempted_at
  }
  COMMENTARIES {
    uuid id PK
    string match_id FK
    bigint ball_seq
    string text
    enum source
  }
  OUTBOX_EVENTS {
    uuid id PK
    string aggregate_id
    bigint aggregate_seq
    string event_type
    enum status
  }
```

## 10.3 Transaction boundaries

### Ball commit

- Lock match row or atomically allocate sequence.
- Verify simulator and innings/over state.
- Lock target prediction window and close it when its first delivery starts.
- Allocate `seq`; insert ball.
- Update innings aggregate and match snapshot.
- If over/innings completes, update state and open next prediction window or settle current window.
- Insert outbox event and commentary job.
- Commit. Any failure rolls back; no client is notified of an uncommitted delivery.

### Prediction submission

- Authenticate fan.
- Begin transaction; lock target `prediction_windows` row.
- Verify open/not started; insert prediction; unique constraint prevents duplicate.
- Commit and return stored prediction.

### Prediction settlement

- Lock window; verify completed and not already settled.
- Aggregate deliveries in target cycle/innings/over.
- Determine actual bucket; update predictions to 10/3/0; mark window settled.
- Commit; publish updated leaderboard after commit.

### Chat rate-limit and moderation

- Serialize attempts for one user (e.g. PostgreSQL advisory transaction lock keyed by user ID).
- Count attempts in rolling ten seconds; if five already exist, reject 429; otherwise insert attempt.
- Moderate before public persistence/broadcast.
- If flagged, return 422 and do not publish. Attempt may still count toward rate limit.
- If provider unavailable, fail closed with 503.
- If approved, persist message then publish.

## 10.4 Migrations, indexes and recovery

- Commit every schema migration; do not rely on untracked production schema changes.
- Apply migrations in a controlled release step.
- Index replay, over aggregation, user predictions, leaderboard, chat history and pending outbox queries.
- Enable backups according to the chosen host and test a restore, not just the backup toggle.
- Use transactions/idempotent workers so restarts do not duplicate scores or sequences.
- Do not delete ball history while full reconnect replay is promised. Archival/retention requires a separately defined replay-retention contract.

---

# 11. End-to-end workflows

## WF-01 — Startup and demo initialization

**Trigger:** Backend starts/redeploys. **Preconditions:** Valid environment, DB reachable, migrations applied.

1. Validate env vars; abort if required values missing/invalid.
2. Connect to DB and verify migration state.
3. Seed `demo`, teams/players, cycle, initial innings and prediction window only if absent.
4. Never reset `next_seq` or delete historical balls during seed.
5. Reconstruct simulator state from persisted DB state.
6. Acquire simulator lease/advisory lock if multiple replicas exist.
7. Start simulator if this process is leader; start outbox/AI worker.
8. Start HTTP server and attach raw WS upgrade handling.
9. Mark readiness only after DB and critical modules initialize.
10. Log build SHA, environment, migration version and simulator leadership; never log secrets.

**Recovery:** DB unavailable means readiness fails and host restart policy applies; do not run an in-memory-only demo. AI unavailable does not stop ball simulation/feed; commentary retries and eventually falls back. Outbox rows remain durable after worker failure.

**Tests:** Fresh DB creates one `demo`; second startup does not duplicate/reset it; simulator leader uniqueness; missing env aborts; DB outage fails readiness; sequence resumes after restart.

## WF-02 — Signup

**Trigger:** Visitor submits name, email and password.

**Frontend:** Validate required fields; show field errors; send exact `{email,password,name}` body; prevent duplicate clicks.

**Backend:** Validate; canonicalize email; check duplicate; Argon2id hash; insert role `fan`; issue JWT; return `{token,user}`. Never accept request role.

**Success:** Establish session according to selected secure token strategy and route to match centre.

**Failures/tests:** Duplicate email 409; invalid input 400/422; generic server error; no plaintext password log; test role escalation payload; verify hash and exact response keys.

## WF-03 — Login, logout and session

**Backend:** Fetch canonical email; verify password hash; issue signed short-lived JWT with subject, role and expiry; return `{token,user}`. Invalid credentials return generic 401.

**Token recommendation:** Bearer token must work for evaluator/API clients. In browser, prefer Secure, HttpOnly, SameSite cookie if same-site deployment permits, while preserving required `token` response field. Protect cookie-authenticated mutations with strict Origin/CSRF checks. If using in-memory Bearer token instead, avoid long-lived localStorage storage and document reload/re-login UX. Do not change response contract.

**Logout:** Clear cookie/session and frontend state. JWT without revocation remains valid until expiry; keep expiry short. Refresh-token rotation is optional, not mandatory.

**Tests:** valid/invalid credentials, invalid/expired token, missing token, disabled account, role tampering, logout clears state.

## WF-04 — Match centre initialization

**Trigger:** Visitor opens `/` or `/match/demo`.

**Frontend:** Render shell/skeleton; call `GET /api/matches`, optionally match snapshot route; render persisted scoreboard/latest balls; open `/ws?matchId=demo&since=<lastSeq>`.

**Backend:** Return match/cycle/innings, team names, score projection, legal-ball count, overs, run rate and state from DB.

**Client:** Maintain highest contiguous `seq`; apply only next event; ignore duplicates; if a gap appears, pause score advancement and retrieve missing balls from REST.

**Recovery:** Show stale/disconnected state; reconnect with exponential backoff+jitter using last contiguous `seq`; retain last confirmed score labelled stale; refetch snapshot after recovery.

**Tests:** first load, empty/error, slow API, WS unavailable, duplicate frame, gap, reload with known sequence.

## WF-05 — Ball simulation and persistence

**Trigger:** Simulator loop schedules a delivery.

1. Generate internally valid outcome (runs, extras, legal flag, wicket facts).
2. Execute ball commit transaction (§10.3).
3. On commit, immediately publish `type: ball` with assigned `seq` and resulting score projection.
4. Outbox recovers delivery if process stops after commit but before publish.
5. Commentary job runs independently.
6. Schedule next delivery at target interval ≤3 seconds while backend/DB are healthy.

**Failure:** If transaction fails, do not publish. Log context, retry safely without duplicate ball; if state is uncertain, reload DB before generating another event.

**Tests:** normal delivery, wide, no-ball, bye, leg-bye, wicket, boundary, over/innings end, chase, restart, duplicate simulator start, sequence uniqueness.

## WF-06 — REST ball history

**Request:** `GET /api/matches/:id/balls?since=<seq>`.

**Backend:** Validate match and `since`; query every ball with `seq > since` ordered ascending; return `{ "balls": [...] }`.

**Frontend:** Merge by sequence, deduplicate, apply only contiguous events. Use authoritative snapshot as initial base if client has no cursor.

**Tests:** since 0, since N, no records, invalid negative, unknown match, ascending order, no omitted boundary records, exact envelope.

## WF-07 — WebSocket connect, fan-out and replay

**Handshake:** Validate path/query, match, Origin, connection and payload limits. Read-only public access is proposed to preserve contract compatibility. If a cookie exists it may identify a user, but identity is not needed for public live reads.

**Replay:** Use the subscribe/buffer/high-water/replay/flush algorithm in §8.2. Then continue live fan-out via serialized per-client queue. Never query DB separately for every client on every ball.

**Frontend:** Parse defensively; require `type === "ball"` and integer `seq`; apply in order; reconnect from last contiguous sequence.

**Failure cases:** stale socket, DB replay failure, buffer overflow, slow client, malformed frame, bad Origin, reconnect storm, duplicate publish, missed publisher event. On detected gap, fill from DB before score advances.

**Tests:** 50 clients; each ball under one second; delivery commits during replay; duplicate/out-of-order publish; slow client; dead socket; Origin rejection.

## WF-08 — Prediction submission

**Frontend:** Show target over, innings and buckets exactly `0-5`, `6-10`, `11+`; fetch window status; disable closed windows. This UI state is not authoritative.

**API:** `POST /api/matches/:id/predictions` with `{innings,over,bucket}` and Bearer JWT.

**Backend:** Resolve active cycle from DB because required body has no `cycle`; authenticate fan/admin; validate bucket; transactionally lock target window; verify open/not started; insert; rely on unique constraint; commit.

**Errors:** 401, 404, 409 duplicate/locked, 422 invalid bucket or target. Never accept client-supplied points.

**Tests:** allowed submission, duplicate, concurrent duplicate, request racing first ball, wrong innings, invalid bucket, unauthenticated, cycle transition.

## WF-09 — Prediction lock and settlement

**Lock:** In the first-delivery transaction, lock the corresponding `prediction_windows` row and change `open` to `locked`. Submission requests lock the same row, so race resolves transactionally.

**Settlement:** At six legal balls or innings completion for an over that has started, calculate total runs including extras, map bucket and award exact=10/adjacent=3/other=0. Update points and window status once in a transaction. Cancel a target over that never started.

**Leaderboard:** Aggregate stored points for current cycle (recommended) and publish leaderboard after commit.

**Tests:** exact/adjacent/non-adjacent; 11+; extras included; six legal balls; partial innings over; duplicate settlement; tie-break; unopened window cancellation.

## WF-10 — Leaderboard

`GET /api/matches/:id/leaderboard` aggregates persisted points; return proposed `{leaderboard:[...]}`. Sort points descending, then exact-prediction count, then stable name/ID. Scope to current cycle unless product requirements change. Broadcast a refreshed snapshot after settlement.

## WF-11 — Chat and moderation

**Frontend:** Trim, reject empty text, cap at 500 characters (proposed), show pending/success/rejection state, render plain text only.

**Backend order:** authenticate → validate → atomic rolling rate limit → AI moderation → if flagged return 422 → if approved persist → broadcast chat event → return message. Sixth request inside 10 seconds returns 429. Use DB advisory lock + rate-event ledger or Redis atomic script; no process-local map as only deployed mechanism. Count attempts even if rejected where practical to reduce moderation spam. Provider timeout/failure returns 503 fail-closed; do not silently bypass AI moderation.

**Tests:** five allowed; sixth 429; window expiry; six concurrent requests; abuse 422/no history/no WS; provider outage 503; XSS rendered as text; oversized content rejected.

## WF-12 — AI ball commentary

Ball transaction creates durable job. Ball event is broadcast before any LLM call. Commentary is a separate event keyed by `ballSeq`.

Input only typed committed-delivery facts. Prompt: one concise factual line; use only supplied names and runs/extras/wicket; do not infer shot placement, emotion, pressure, field, records or history; return structured `{text}`. Validate schema/length, names and numbers. Worker uses timeout, bounded concurrency and retries; one final row is unique per `(match_id,ball_seq)`. After retry budget, store a deterministic factual fallback marked `source=fallback`—do not claim it is AI-generated.

**Tests:** slow provider does not delay ball; timeout; invalid JSON; long output; unsupported name/number fallback; retry; duplicate job; exactly one final line per ball.

## WF-13 — Ask the Match

`POST /api/matches/:id/ask` with `{question}`; response `{answer}`.

Pipeline:

1. Validate and bound question.
2. Use configured LLM/constrained parser to map to an allowlisted structured intent and entity.
3. Validate intent and resolve player names from match data.
4. Execute deterministic SQL aggregates.
5. Refuse if fact is unsupported or unavailable.
6. Optionally ask LLM to phrase answer using only exact query facts; treat output as untrusted, validate all numbers/names, otherwise use deterministic response.
7. Return `{answer}`.

Initial intents may include current score/overs/run rate, top scorer, batter runs/fours/sixes, total wickets, bowler wickets/conceded runs and over runs—but enable only metrics the schema actually stores. Never allow unrestricted LLM-generated SQL. If intent is ambiguous, ask a clarifying question or refuse.

**Tests:** top scorer, batter lookup, tie, no balls yet, zero legal-ball run rate, unsupported fact, unknown player, prompt injection, malformed model response, empty DB query.

## WF-14 — Admin simulator control

Admin calls `POST /api/matches/:id/simulate`. Verify JWT and trusted role; require admin; confirm match; acquire/confirm simulator lease; if already running return idempotent state; otherwise resume DB state. Missing token 401, fan 403, unknown match 404, DB error 5xx. Repeated calls must not spawn loops. Simulator also auto-starts on deployment.

## WF-15 — Match cycle transition

On innings end: complete innings; settle a started partial over under documented rule; cancel unopened over; record match result; close cycle; create optional summary job; increment cycle; create new innings/window; retain global `seq`; publish `match_state` after commit. UI distinguishes new cycle from history.

**Tests:** 10 wickets, max overs, chase target reached, second innings all out, partial over, sequence continuity, prediction isolation across cycles.

## WF-16 — Reconnect UX / offline fallback

Mark stale on WS loss; retain last confirmed score and contiguous seq; retry with exponential backoff and jitter; reconnect with exact path/query; merge replay in order; if WS remains down poll REST with conservative backoff; stop polling when WS resumes. If PWA is added, cached score must be labelled offline/stale, never presented as live.

## WF-17 — Admin bootstrap

Create admin only through controlled environment/seed command; make seed idempotent; rotate/remove bootstrap secret after setup; no public admin registration. Log simulator admin actions without tokens. Test normal signup always remains fan.

## WF-18 — Deployment and recovery

Run lint/typecheck/unit/contract tests; build; apply migrations once; deploy persistent API and Next frontend; verify health/readiness, simulator tick and WSS. Incognito smoke test: signup/login, Bearer call, socket, observe balls, disconnect/reconnect, prediction, allowed/abusive chat, supported/unsupported Ask. Test backend restart and sequence continuity. Keep service live through 31 January 2027; verify hosting plan does not sleep or terminate WebSockets.

---

# 12. Frontend information architecture and UX

## 12.1 Pages/routes

| Route | Purpose | Access |
|---|---|---|
| `/` | Product landing / live match entry | Public |
| `/match/[id]` | Main live match centre | Public read; authenticated interactions |
| `/login` | Sign in | Public |
| `/signup` | Create fan account | Public |
| `/admin` | Optional simulator/operations controls | Admin only |
| Framework not-found | Unknown route/match | Public |

Keep the product focused. Do not build a large marketing site or a separate admin dashboard unless it supports a real workflow.

## 12.2 Main match centre

**Desktop:** header with brand/match state/connection indicator/auth; primary scoreboard; ball feed and commentary as primary content; predictions, leaderboard, chat and Ask panels alongside or below.

**Mobile:** score at top; compact live/connection state; tabs or sections for Commentary, Predictions, Leaderboard, Chat and Ask; no horizontal overflow; retain important score context while switching tabs.

## 12.3 Component inventory

| Component | Data/API | Responsibility |
|---|---|---|
| `MatchHeader` | Match snapshot | Teams, cycle, innings and status |
| `ConnectionBadge` | WS client state | Live / reconnecting / offline / stale |
| `Scoreboard` | Match snapshot | Runs, wickets, overs, run rate and target |
| `OverProgress` | Legal-ball count | Six legal-ball progression; extras do not advance it |
| `BallFeed` | REST history + WS | Ordered delivery feed |
| `CommentaryLine` | Commentary keyed by `ballSeq` | AI/fallback line and pending state |
| `PredictionPanel` | Prediction-window query/mutation | Target over, bucket, submitted/locked state |
| `LeaderboardPanel` | Leaderboard query + WS | Rank, fan name and points |
| `ChatPanel` | History + WS | Chat, rate-limit/moderation feedback, safe text rendering |
| `AskMatchPanel` | Ask POST | Question, answer and refusal state |
| Auth pages | Signup/login APIs | Form validation and errors |
| `AdminSimulatorControl` | Simulate endpoint | Admin-only ensure-running action |
| Skeleton/empty/error components | Query/socket states | Meaningful feedback and retry |

## 12.4 Design system (proposed)

The product should feel like a polished sports broadcast interface, not a generic admin dashboard.

| Token | Direction |
|---|---|
| Brand primary | Deep cricket green / emerald |
| Background | Dark navy/charcoal option; light neutral option |
| Surface | Distinct cards, restrained borders/shadows |
| Accent | Amber for live/attention; reserve red for wickets/errors |
| Typography | Readable sans-serif; tabular numerals for scores |
| Score | Large, high contrast, tabular-nums to avoid jitter |
| Spacing | Consistent 4/8-point scale |
| Radius | Consistent medium card/input radius |
| Motion | Subtle updates; respect `prefers-reduced-motion` |

These are design proposals, not official competition branding. Use CSS variables/design tokens.

## 12.5 UX states

Every data-dependent component must cover:

- **Loading:** skeleton/progress; do not show a fake zero as if it were live data.
- **Empty:** explain no predictions/chat/commentary and offer the next action.
- **Error:** clear message and retry; keep last score marked stale where safe.
- **Success:** confirmation and disable duplicate submission where appropriate.
- **Offline:** persistent disconnected/stale badge.
- **Locked prediction:** show target over and reason submission is disabled.
- **Moderation rejection:** concise neutral explanation; do not expose classifier prompt/details.
- **Rate limit:** explain when user can retry without stack details.

## 12.6 Accessibility

- Semantic landmarks, headings and buttons.
- Persistent visible labels and programmatic names for form controls.
- Keyboard access and visible focus ring.
- Sufficient text/background contrast; do not signal wicket/status by colour alone.
- `aria-live="polite"` for concise status/score updates; do not announce the whole feed each delivery.
- Text alternatives for icons and meaningful tab labels.
- Focus management for dialogs/errors; reduced-motion support.
- Test keyboard-only and at least one screen-reader/browser combination where feasible.
- Use WCAG 2.2 as reference; do not claim conformance without audit.

---

# 13. Frontend architecture and state ownership

## 13.1 Suggested structure

```text
apps/web/
  src/
    app/
      layout.tsx
      page.tsx
      login/page.tsx
      signup/page.tsx
      match/[id]/page.tsx
      admin/page.tsx
      error.tsx
      not-found.tsx
    components/
      layout/ match/ scoreboard/ feed/ predictions/
      leaderboard/ chat/ ask-match/ auth/ ui/ states/
    features/
      auth/ matches/ realtime/ predictions/ chat/ ask-match/
    hooks/
    lib/
      api-client.ts
      auth.ts
      query-client.ts
      schemas/
      formatters/
    styles/
```

## 13.2 State ownership

- **Server state:** TanStack Query for match snapshot, balls, leaderboard, chat history and mutation status.
- **Realtime state:** one WS client/service owns connection state, `lastContiguousSeq` and event subscriptions; it feeds normalized events into a store/query cache.
- **Local UI state:** active tab, expanded panels, form drafts, toasts and modals remain local React state.
- **Authentication:** secure cookie where feasible; otherwise short-lived in-memory Bearer token with deliberate session UX. Never trust a decoded-but-unverified frontend role.
- **Score:** display server snapshot plus contiguous events. Client-side calculation may be used as a consistency check, not a competing source of truth.

## 13.3 Client event reducer

1. Receive `ball` frame and validate schema/integer `seq`.
2. If `seq <= lastContiguousSeq`, ignore duplicate.
3. If `seq === lastContiguousSeq + 1`, apply and advance cursor.
4. If `seq > lastContiguousSeq + 1`, buffer and fetch gap from REST; do not advance over it.
5. After gap fills, apply buffered frames in order.
6. Store commentary keyed by `ballSeq`; it may arrive later.
7. Store chat by message ID; deduplicate.
8. Treat leaderboard as replaceable current snapshot, not append-only stream.

---

# 14. Backend structure and coding standards

## 14.1 Suggested layout

```text
apps/api/
  src/
    server.ts
    app.ts
    config/ env.ts constants.ts
    modules/
      auth/ auth.routes.ts auth.controller.ts auth.service.ts auth.repository.ts auth.schemas.ts
      matches/ matches.routes.ts matches.controller.ts matches.service.ts matches.repository.ts
      cricket/ cricket.types.ts scoring.ts delivery-validator.ts innings-state.ts match-cycle.ts
      simulator/ simulator.service.ts simulator.loop.ts simulator.lock.ts simulator.generator.ts
      realtime/ websocket.server.ts match-room.ts replay.service.ts client-queue.ts protocol.ts
      predictions/ predictions.routes.ts predictions.controller.ts predictions.service.ts settlement.service.ts
      chat/ chat.routes.ts chat.controller.ts chat.service.ts moderation.service.ts rate-limit.service.ts
      ask-match/ ask.routes.ts ask.controller.ts intent.service.ts query.service.ts answer-verifier.ts
      ai/ ai-provider.interface.ts provider.factory.ts prompts/ output-validator.ts
      outbox/ outbox.worker.ts outbox.repository.ts job.worker.ts
      observability/ logger.ts request-id.ts metrics.ts
    middleware/ authenticate.ts authorize-role.ts validate-request.ts error-handler.ts
    db/ client.ts migrations/ seed.ts
    shared/ errors.ts schemas/ serializers/
    tests/
```

## 14.2 Request pipeline

```mermaid
flowchart LR
  Req[HTTP Request] --> Id[Request ID]
  Id --> Origin[CORS / Origin / Security Headers]
  Origin --> Parse[Parse Body and Query]
  Parse --> Validate[Zod Validation]
  Validate --> Auth[JWT / Session]
  Auth --> Role[Role / Ownership]
  Role --> Controller[Controller]
  Controller --> Service[Domain Service]
  Service --> Tx[DB Transaction]
  Tx --> Serialize[Contract Serializer]
  Serialize --> Client[HTTP Response]
  Validate --> Err[Central Error Handler]
  Auth --> Err
  Role --> Err
  Tx --> Err
```

Controllers are thin. Business rules and transaction boundaries belong in services/repositories. Serializers protect exact response contracts from accidental ORM/schema changes.

## 14.3 Backend standards

- TypeScript strict mode; avoid `any` in domain contracts.
- Parse all external input: params, query, body, env and provider output.
- Use parameterized SQL; never interpolate user values.
- Explicit transaction boundaries for multi-record state changes.
- Typed domain errors mapped centrally to HTTP status.
- Request correlation IDs; redact credentials, tokens and sensitive content.
- Do not swallow simulator/outbox/AI worker errors.
- Bounded retries/queues; provider calls have explicit timeouts.

---

# 15. AI architecture and guardrails

## 15.1 Provider adapter

Define an adapter conceptually equivalent to:

```ts
interface AIProvider {
  generateCommentary(input: CommentaryInput): Promise<CommentaryResult>;
  classifyChat(input: ModerationInput): Promise<ModerationResult>;
  classifyQuestion(input: QuestionInput): Promise<QuestionIntentResult>;
  phraseGroundedAnswer(input: GroundedAnswerInput): Promise<GroundedAnswerResult>;
}
```

This isolates vendor-specific auth, endpoints, quotas, structured output and errors. The actual provider/key/model are **OPEN** until selected and tested. Example env names (keep only those actually used):

```dotenv
AI_PROVIDER=
AI_API_KEY=
AI_BASE_URL=
AI_COMMENTARY_MODEL=
AI_MODERATION_MODEL=
AI_QA_MODEL=
AI_REQUEST_TIMEOUT_MS=5000
```

A keyword list is not AI moderation. If the provider does not offer a dedicated moderation endpoint, use a documented LLM classification model or another actual service.

## 15.2 Commentary

Input is a typed server-created delivery snapshot. Prompt constraints:

- One short line for this delivery only.
- Use only supplied player names and facts.
- Mention only runs, extras and wicket facts included.
- Do not infer shot placement, player intent, emotion, field, pressure, records or match result.
- Do not introduce unsupported numeric facts.
- Return `{ "text": "..." }` with no extra keys.

Validate JSON, length, plain-text output, names and numbers. Even strict prompts are probabilistic; validators and deterministic fallback are mandatory. A fallback must be labelled `source=fallback`, never falsely described as AI output.

## 15.3 Ask the Match

Use an allowlisted intent enum rather than open-ended SQL generation. Initial possible intents: current score/overs/run rate, top scorer, batter runs/fours/sixes, wickets, bowler figures and over runs—but enable only metrics actually stored. For each enabled intent, document the deterministic SQL aggregate and refusal conditions. Never allow the model to write unrestricted SQL. If name resolution is ambiguous, clarify/refuse.

Recommended pipeline: LLM/constrained parser → structured intent → schema/entity validation → deterministic DB query → facts-only answer phrasing → validate all names/numbers or use deterministic template → `{answer}`. Unsupported/missing data is explicitly refused. Model instructions alone are not sufficient anti-hallucination protection.

## 15.4 Moderation

- Moderate before public persistence/broadcast.
- Send only message text and minimum policy context; never send user credentials/profile secrets.
- Define abuse categories and threshold; ordinary cricket disagreement should not automatically be treated as abuse.
- Flagged message: HTTP 422, no accepted chat record/history item or WS event.
- Provider unavailable: fail closed with HTTP 503; never silently accept unmoderated chat.
- Do not expose prompt, model reasoning or other users' moderation metadata.
- Retain only the moderation metadata necessary for operational audit.

## 15.5 AI reliability and cost

- Per-call timeout/output-token cap; bounded commentary concurrency.
- Retry only transient failures with capped exponential backoff and jitter.
- Circuit breaker for provider outage.
- Commentary never blocks ball generation/publication.
- Log model/provider, latency, status and job ID, not full user content by default.
- README AI usage log identifies where AI helped, model/provider used and what was reviewed. Be truthful.

---

# 16. Security architecture

## 16.1 Authentication/passwords

- Prefer Argon2id with parameters aligned to current OWASP guidance and benchmarked for host resources.
- Hash library provides unique per-password salt.
- JWT signing secret generated securely, stored in deployment secrets, never committed.
- Validate signature, expiry, issuer/audience where configured and an algorithm allowlist; reject `alg=none`/arbitrary algorithm selection.
- Keep token lifetime short for demo; no signing secret in browser bundle.
- Generic invalid-credential message avoids account enumeration.

## 16.2 Authorization

- Enforce RBAC on backend routes.
- Re-read user/role from DB or use short-lived signed role claim with clear invalidation policy.
- Every signup is `fan`.
- `/simulate` is admin-only.
- Prevent mass assignment of `role`, `points_awarded`, status, `seq`, timestamps and ownership fields.

## 16.3 HTTP/browser security

- HTTPS only in production.
- Explicit CORS allowlist; do not combine wildcard origin with credentials.
- Secure headers (Helmet/equivalent); validate content type and body size.
- Parameterized SQL/ORM to prevent injection.
- Render chat as plain text; no arbitrary HTML.
- If cookies are used: Secure, HttpOnly, SameSite plus CSRF/Origin checks.
- Rate-limit signup/login and sensitive endpoints.
- No stack traces or raw provider errors to clients.

## 16.4 WebSocket security

- Validate explicit Origin allowlist during upgrade; use WSS in production.
- Set max frame size, connection limit, heartbeat and idle timeout.
- Public sockets are read-only under the proposed contract; predictions/chat remain authenticated REST mutations.
- If WS mutations are ever added, authenticate connection and authorize every action.
- Never log auth headers, cookies, tokens or full private message bodies.
- Bound replay and per-client send queues.

## 16.5 AI-specific security

Treat chat/questions as untrusted; resist prompt injection. The model must not access secrets, call arbitrary tools or generate SQL. Use allowlisted intents, typed payloads and deterministic DB queries. Bound question/output lengths. Do not expose system prompts or internal stack/provider metadata.

## 16.6 Repository secrets hygiene

`.env.example` contains names and safe placeholders only. `.gitignore` covers `.env`, `.env.*` except `.env.example`, local DBs, logs, builds, coverage, artifacts and IDE secrets. Scan Git history before submission: deleting a key in a later commit does not remove it from history. Rotate any exposed secret immediately.

---

# 17. Reliability, performance and scaling

## 17.1 Required objectives

| Objective | Target |
|---|---|
| Simulator | At least one delivery every 3 seconds while backend/DB are healthy |
| WS fan-out | Every ball to every one of 50 test clients within 1 second |
| Replay | Every ball with `seq > since`, ordered before newer live events |
| UI | Apply each ball once; never jump over sequence gaps |
| Commentary | Does not delay feed; eventual AI or explicitly labelled fallback line per ball |
| Chat | Rate limit and AI moderation before publication |

For measured performance record server commit time, publish time and client receive time. Report p50/p95/p99 and maximum. The stated requirement is every ball/client under one second in the specified 50-client test; report actual conditions and failures, do not infer success from local single-client behaviour.

## 17.2 Likely bottlenecks at 100,000 fans

Reasoned scale analysis, not a benchmark result:

1. **Network egress and socket queues:** each ball is broadcast to many connections; bandwidth, TLS overhead and slow consumers dominate.
2. **File descriptors/connection memory:** 100,000 long-lived sockets may exhaust one host's connection or memory budget.
3. **WebSocket CPU:** serialization, fan-out loops, TLS and heartbeat work compete for CPU.
4. **Cross-instance distribution:** in-process rooms cannot reach sockets on other instances; shared pub/sub or streaming is needed.
5. **Database pressure:** ball writes, snapshots, chat, predictions and replay queries compete; indexing, read replicas, partitioning/archival and query control may be necessary.
6. **AI throughput/cost:** one commentary per ball and moderation calls can hit provider rate/usage limits; use bounded workers, queues and graceful fallback.
7. **Hot-match imbalance:** one match may attract most clients, causing a hot channel and uneven shard load.

A credible future design scales WS gateways horizontally, distributes committed events with Redis Pub/Sub or a durable stream, keeps PostgreSQL authoritative for replay, bounds client queues, partitions by match/region as necessary and moves high-volume AI work to dedicated workers. Do not claim this competition build already supports 100,000 fans.

## 17.3 Failure behaviour

| Failure | Required behaviour |
|---|---|
| Database unavailable | Do not create/broadcast unpersisted balls; readiness fails; simulator retries after DB recovery |
| AI provider down | Feed continues; commentary retries/fallback; chat fails closed with 503 if moderation unavailable |
| Backend restart | Simulator reloads DB state; `seq` continues; outbox retries; clients replay from last sequence |
| Slow WS client | Bounded queue; disconnect and allow replay on reconnect |
| Duplicate outbox delivery | Deduplicate by event ID/sequence |
| Prediction worker repeats | Window state/transaction prevents double score |
| Multiple simulator instances | One lease/leader only |
| Host sleeps | Choose persistent plan and validate long-running process behaviour |
| Invalid AI output | Schema validation, bounded retry, fallback/refusal |

---

# 18. Observability and operations

## 18.1 Structured logging

Use JSON logs with timestamp, level, service, environment, build SHA, request ID, connection ID, match ID, cycle, innings, `seq`, event, duration, result and error code. Include user ID only where operationally needed. Never log passwords, JWTs, cookies, provider secrets, full chat by default or sensitive provider payloads.

## 18.2 Minimum metrics

- HTTP request count/status/latency by route.
- Active sockets per match/instance; connect/disconnect/abnormal close counts.
- Ball commit-to-publish latency.
- Publish-to-client receive latency in load tests.
- Replay duration, replayed-ball count and buffer high-water mark.
- Simulator last tick, interval, errors and leader status.
- Outbox pending count and oldest pending age.
- Commentary queue age, completion/fallback count and provider latency.
- Moderation latency, flagged count and provider failures.
- Prediction submission conflicts and settlement delay.
- DB pool saturation and slow queries.

For this demo, metrics may be logged or captured in test output; a public metrics dashboard is not mandatory.

## 18.3 Health and readiness

- Keep `GET /api/health` exactly `{ "status": "ok" }` when the process is alive.
- Optional `/api/ready` checks DB/migrations/critical workers; do not change the required health response.
- AI provider outage should not make the live feed unavailable. Expose AI readiness separately from core match readiness.

---

# 19. Testing and QA strategy

## 19.1 Layers

1. **Unit:** cricket rules, bucket scoring, validators, authorization rules, event reducer, AI output validation.
2. **Integration:** API + PostgreSQL, transactions, locks, outbox, simulator restart.
3. **Contract:** exact route names, request/response keys, raw WS handshake and ball schema.
4. **Realtime/load:** 50 raw WS clients, replay race and latency.
5. **E2E:** signup/login → match → prediction → chat → Ask → reconnect.
6. **Security:** role escalation, invalid JWT, SQL injection, XSS, Origin validation, oversized frames, rate-limit concurrency.
7. **UX/accessibility:** mobile viewport, keyboard-only, focus, labels and live regions.
8. **Deployment smoke:** incognito and external clients against live URL.

## 19.2 Test matrix

| ID | Scenario | Expected result |
|---|---|---|
| API-001 | `GET /api/health` | HTTP 200; exact `{status:"ok"}` |
| API-002 | Valid signup | `{token,user}`; role fan |
| API-003 | Signup sends `role:admin` | Role remains fan or request rejected |
| API-004 | Duplicate email | HTTP 409 |
| API-005 | Invalid login | HTTP 401; generic message |
| API-006 | Fan calls simulate | HTTP 403 |
| BALL-001 | Normal legal delivery | Seq increments; score/run rate correct |
| BALL-002 | Wide | Runs increase; legal count unchanged |
| BALL-003 | No-ball with batter runs | Extras/total correct; legal count unchanged |
| BALL-004 | Bye/leg-bye | Extras correct; legal count advances if delivery legal |
| BALL-005 | Wicket | Wickets increment exactly once |
| BALL-006 | Six legal balls with illegal attempts | Over ends only after six legal deliveries |
| BALL-007 | 47 legal balls | Display `7.5` overs |
| BALL-008 | Match cycle reset | `seq` continues; `cycle_no` increments |
| REST-001 | `since=0` | All balls ascending |
| REST-002 | `since=N` | Only balls with seq greater than N |
| REST-003 | Malformed since | Validation error; no wrong query |
| WS-001 | Raw WebSocket connection | Standard handshake succeeds |
| WS-002 | New ball | `type=ball`; increasing integer seq |
| WS-003 | 50 clients | Every measured ball to every client under 1 second |
| WS-004 | Reconnect from seq N | N+1…H replayed before later live events |
| WS-005 | Ball commits during replay | No missing/out-of-order event |
| WS-006 | Duplicate outbox publish | Client applies event once |
| WS-007 | Slow client | Bounded queue; recoverable disconnect |
| PRED-001 | Valid open-window prediction | Stored once |
| PRED-002 | Duplicate same user/over | Rejected by unique constraint |
| PRED-003 | First-ball race | Lock order decides; no late prediction accepted |
| PRED-004 | Exact bucket | 10 points |
| PRED-005 | Adjacent bucket | 3 points |
| PRED-006 | Non-adjacent bucket | 0 points |
| PRED-007 | Wide/no-ball in over | Extras included in actual bucket |
| PRED-008 | Duplicate settlement job | Points awarded once |
| PRED-009 | Innings ends mid-over | Selected partial-over rule applied |
| CHAT-001 | Five messages / 10 seconds | Accepted if moderation allows |
| CHAT-002 | Sixth message / 10 seconds | HTTP 429 |
| CHAT-003 | Flagged abuse | HTTP 422; no public history/WS event |
| CHAT-004 | Moderation provider down | HTTP 503 fail-closed |
| CHAT-005 | HTML/script input | Rendered as plain text or rejected |
| AI-001 | Slow commentary model | Ball frame arrives without waiting |
| AI-002 | Commentary provider failure | Retry then factual fallback; one final row |
| AI-003 | Invalid commentary JSON | Rejected, then retry/fallback |
| ASK-001 | Top scorer | Answer matches SQL aggregate |
| ASK-002 | Unsupported fact | Explicit refusal |
| ASK-003 | Prompt injection asks model to invent | No invented score/name/stat |
| ASK-004 | Unknown/ambiguous player | Clarification or refusal |
| UI-001 | Mobile viewport | No horizontal overflow; score remains clear |
| UI-002 | Keyboard-only | Actions reachable, visible focus |
| UI-003 | WS disconnect | Visible stale/reconnecting state |
| DEP-001 | Incognito page load | No dependence on developer session |
| DEP-002 | Backend restart | Simulator resumes from DB |
| DEP-003 | Soak run | Service stays awake; simulator continues |

## 19.3 50-client live load-test protocol

1. Deploy the same backend/runtime as the submission link.
2. Start 50 raw WebSocket clients at `/ws?matchId=demo&since=<currentSeq>`.
3. Each client records receive timestamp for each ball `seq`.
4. Ensure all clients finish replay and enter live mode before the measured window.
5. Observe at least 20–50 consecutive deliveries or a representative longer window.
6. Compare server commit/publish and client receive timestamps. Use one load-test process where possible to reduce clock-skew risk.
7. Verify every connected client received every measured sequence under one second and in order.
8. Record CPU, memory, sockets, queue depth, reconnects, missing/duplicate sequences and DB pool status.
9. Repeat during reconnect burst.
10. Save actual conditions/results in README; do not claim success until measured against the live URL.

Use a native WebSocket-capable script/tool. A REST-only load test does not prove realtime performance.

---

# 20. Deployment architecture and checklist

## 20.1 Deployment topology

```mermaid
flowchart TB
  Browser[Fan Browser]
  CDN[Next.js Hosting / CDN]
  APIHost[Persistent Node API + WS + Simulator]
  DB[(Managed PostgreSQL)]
  AI[LLM Provider]
  Browser -->|HTTPS| CDN
  Browser <-->|WSS /ws| APIHost
  CDN -->|HTTPS API / same-site proxy| APIHost
  APIHost --> DB
  APIHost --> AI
```

The backend must support long-lived WebSocket connections and a persistent process. Short-lived serverless request handlers alone are unsuitable for the simulator and WS hub unless a separate durable service is provided.

## 20.2 Environment variables

`.env.example` can use safe placeholders such as:

```dotenv
NODE_ENV=development
PORT=4000
APP_ORIGIN=http://localhost:3000
FRONTEND_ORIGIN=http://localhost:3000
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/krikbuzz
JWT_SECRET=replace-with-generated-random-secret
JWT_ISSUER=krikbuzz-live
JWT_AUDIENCE=krikbuzz-client
JWT_TTL_SECONDS=3600
ADMIN_BOOTSTRAP_EMAIL=
ADMIN_BOOTSTRAP_SECRET=
AI_PROVIDER=
AI_API_KEY=
AI_BASE_URL=
AI_COMMENTARY_MODEL=
AI_MODERATION_MODEL=
AI_QA_MODEL=
AI_REQUEST_TIMEOUT_MS=5000
SIMULATOR_ENABLED=true
SIMULATOR_INTERVAL_MS=2500
SIMULATOR_OVERS=20
REDIS_URL=
LOG_LEVEL=info
```

Keep only variables actually consumed in the final template. Never ship realistic-looking demo credentials or actual secrets. Do not mark AI integration complete with an empty/fake provider configuration.

## 20.3 Deployment sequence

1. Provision PostgreSQL; verify region, connection limits and backup capability.
2. Provision persistent WS-capable backend; configure secrets.
3. Run migrations through a controlled release step.
4. Deploy backend; check health/readiness.
5. Verify simulator starts once and DB sequence advances.
6. Deploy Next.js frontend with correct API/WSS origin.
7. Configure TLS, CORS and WS Origin allowlist.
8. Verify REST via browser and independent HTTP client.
9. Verify raw WSS and 50-client test.
10. Test signup/login, predictions, chat/moderation, commentary and Ask against production provider.
11. Restart backend and verify sequence/simulator recovery.
12. Use incognito/private browser to confirm no developer-local state is required.
13. Check plan quotas, cost, sleep policy, connection timeouts, memory, bandwidth and DB lifecycle.
14. Keep the service available until 31 January 2027.

## 20.4 Submission checklist

- Fresh public repository created after 21 December 2026, 12:00 AM IST.
- Public source contains README, ARCHITECTURE, `.env.example` and test log.
- No secrets in current tree or Git history.
- Genuine focused commits across the allowed build window; no fake timestamps or shared/copied code.
- Required API routes and WS contract unchanged.
- Live URL works in incognito without developer intervention.
- Backend is persistent and WS-capable; simulator runs continuously.
- 50-client test is run and evidence recorded honestly.
- Live link remains active through 31 January 2027.
- Three-line submission summary is truthful and within 600 characters.
- Participant can explain every shipped subsystem, including AI-generated code retained.

---

# 21. Repository structure and development standards

## 21.1 Suggested monorepo

```text
krikbuzz-live/
  apps/
    web/                    # Next.js frontend
    api/                    # Express REST + raw WS + simulator
  packages/
    contracts/              # Shared Zod schemas and TypeScript DTOs
    cricket-domain/         # Pure scoring/bucket/state logic
  prisma/
    schema.prisma
    migrations/
    seed.ts
  tests/
    contract/
    load/
    e2e/
  docs/
    architecture-diagrams/
    test-results/
  .env.example
  .gitignore
  package.json
  package-lock.json
  README.md
  ARCHITECTURE.md
  workflows.md
```

This is proposed. If an existing repository has a sound layout, preserve it rather than reorganizing for appearance.

## 21.2 Naming conventions

- Use consistent framework file naming; avoid mixing styles arbitrarily.
- React components: PascalCase exports.
- Functions/variables: camelCase.
- UPPER_SNAKE_CASE only for true constants.
- SQL fields: snake_case; map consistently in ORM.
- API request/response: camelCase unless evaluator contract states otherwise.
- Stable event discriminants: `ball`, `commentary`, `chat`.
- Distinguish UUID record IDs from integer delivery sequence.

## 21.3 Git standards

- Commit focused, reviewable changes with meaningful messages, e.g. `feat(realtime): add ordered ball replay`.
- Do not squash away all meaningful build history if the competition checks commits.
- Never commit `.env`, keys, tokens, database dumps or private demo-user data.
- Run relevant tests before risky commits.
- Do not inflate commit count; each commit must represent real work.

## 21.4 AI-assisted development standards

- Ask coding agent to inspect current files before modifying.
- Work subsystem-by-subsystem; request changed-file summary and actual test output.
- Review authorization, SQL/transactions, WebSocket replay and AI prompt/validator diffs personally.
- Reject tests that mock away the evaluated behaviour.
- Record AI tool usage truthfully in README.
- Be able to explain every dependency, schema, workflow and failure mode.

## 21.5 `.gitignore` baseline

The actual `.gitignore` should include at least the following categories (adapt to the generated toolchain):

```gitignore
node_modules/
.next/
dist/
build/
coverage/
playwright-report/
test-results/
*.log
logs/
.env
.env.*
!.env.example
.DS_Store
Thumbs.db
.vscode/
.idea/
*.local
*.sqlite
*.sqlite3
*.dump
```

Do not ignore migration files, source tests, lockfiles, `.env.example`, screenshots intentionally included in README, or architecture documentation. Verify `git status --ignored` and scan staged files before each push.

---

# 22. Five-day implementation sequence and critical path

The dashboard's “5 days” label and 21–27 December window are not perfectly aligned. This plan uses five focused build phases and reserves remaining time for integration, deployment, fixes and submission.

## Day 1 — Foundation and exact contract

**Deliverables:** repository/toolchain, environment validation, PostgreSQL/migrations, health, signup/login, roles, demo seed, API contract test harness.

**Exit criteria:** exact health body; signup/login exact `token`/`user`; no role self-assignment; fan denied from simulate; migrations and seed repeatable.

## Day 2 — Cricket engine, persistence and simulator

**Deliverables:** typed ball domain, scoring invariants, innings/cycle model, demo simulator, persistent deliveries, match list and ball-history route.

**Exit criteria:** legal/illegal deliveries correct; score correct to ball; sequence unique/monotonic; simulator emits ≤3-second interval while healthy and resumes after restart.

## Day 3 — WebSocket replay and predictions

**Deliverables:** raw `/ws`, subscribe-buffer-replay ordering, 50-client harness, prediction windows, submission, settlement and leaderboard.

**Exit criteria:** standard raw WS clients connect; no replay gaps; 50-client evidence recorded; lock/scoring/idempotency tests pass.

## Day 4 — Chat, AI and main UI

**Deliverables:** moderation/rate limit, realtime chat, asynchronous commentary, grounded Ask, responsive match centre.

**Exit criteria:** AI delay does not block ball; moderation 422; rate 429; Ask uses stored facts/refuses unsupported; main UI usable on mobile.

## Day 5 — Integration, UX, deployment and docs

**Deliverables:** end-to-end integration, accessibility pass, tests, deployment, README, ARCHITECTURE, AI usage log and walkthrough rehearsal.

**Exit criteria:** incognito works; no secrets in Git; simulator/WS survive restart/soak test; contracts match; summary is truthful and <=600 chars.

**Contingency:** reserve time for hidden-contract fixes, host instability, provider quotas, latency and submission. Do not spend contingency on voice/PWA extras until all mandatory criteria pass.

**Critical path:** `database + domain events` → `simulator + scoreboard` → `raw WS + replay` → `predictions` → `chat/moderation` → `AI jobs + Q&A` → `frontend polish` → `load/deployment/docs`.

---

# 23. Requirements traceability matrix

| Requirement | Priority | Frontend | Backend/API | Database | Workflow | Test group |
|---|---:|---|---|---|---|---|
| M1 Auth/signup/login | P0 | Login/signup, auth state | Auth routes, JWT middleware | `users` | WF-02/03 | API-002…006, security |
| M1 Roles | P0 | Hide admin affordance; never rely on visibility alone | Role middleware/bootstrap | `users.role`, audit | WF-14/17 | API-003/006 |
| M2 Persist balls | P0 | Feed | Simulator/ball transaction | `balls`, `innings`, `matches` | WF-05 | BALL-* |
| M2 Correct score | P0 | Scoreboard/overs/run rate | Scoring projection | `innings`, `matches`, `balls` | WF-04/05 | BALL-* |
| M3 Raw WS | P0 | Native WebSocket client | `/ws` hub | `balls`, outbox | WF-07 | WS-* |
| M3 Fan-out <1s | P0 | Event reducer | Match-room broadcast | Event log | WF-07 | WS-003/load |
| M3 Ordered replay | P0 | Cursor/gap recovery | Subscribe-buffer-replay | Indexed `(match_id,seq)` | WF-06/07/16 | WS-004…006 |
| Simulator loop | P0 | Match status | Simulator loop/leader lock | Match/cycle/innings/balls | WF-01/05/15 | BALL-006…008, DEP |
| M4 Prediction | P0 | Bucket form/locked state | Prediction API/window service | `prediction_windows`, `predictions` | WF-08 | PRED-001…003 |
| M4 Scoring/leaderboard | P0 | Leaderboard panel | Settlement/API/event | `predictions`, windows | WF-09/10 | PRED-004…009 |
| M5 Chat/rate | P0 | Chat and feedback | Chat API/atomic limiter | `chat_messages`, rate events | WF-11 | CHAT-001/002/005 |
| M5 AI moderation | P0 | 422/503 feedback | Moderation adapter | Approved chat / optional audit | WF-11 | CHAT-003/004 |
| M6a Commentary | P0 | Line keyed by ball seq | Async job/validator/fallback | Commentary/outbox | WF-12 | AI-* |
| M6b Ask | P0 | Question/answer | Intent/query/verifier | Ball facts/stats | WF-13 | ASK-* |
| M7 Responsive UI | P0 | Responsive layout | Stable data APIs | — | WF-04…16 | UI-001 |
| M7 Accessibility | P0 | Labels, keyboard, live regions | Accessible response state | — | All UI flows | UI-002/003 |
| G1 Redis | P1 | No major UI change | Pub/Sub adapter | PostgreSQL remains source of truth | §8.6 | Multi-instance test |
| G2 Innings summary | P1 | Summary panel | End-innings worker | Summary table/JSON | WF-15 extension | Summary tests |
| B1 Push | P2 | Permission UX | Push worker | Subscriptions | Future | Push E2E |
| B2 Offline PWA | P2 | Service worker/cache | Latest score API | Server remains source of truth | WF-16 extension | Offline E2E |
| B3 Voice | P3 | Speech UI | Speech-to-text + grounded Ask | No mandatory schema change | Future | Device/browser tests |
| R1 Outbox | P1 | — | Durable dispatcher | `outbox_events` | WF-05/12 | Retry/duplicate tests |
| R2 Cycle identity | P0 design | Show cycle | Cycle resolution | `match_cycles`, composite keys | WF-15 | BALL-008/PRED-009 |
| R6 Observability | P1 | Connection indicator | Logs/metrics | Optional audit | WF-18 | DEP/load evidence |

---

# 24. Gap analysis and open decisions

## 24.1 Specification gaps requiring implementation choices

| Gap ID | Missing definition | Impact | Recommended resolution | Priority |
|---|---|---|---|---:|
| GAP-01 | Match format/innings rules | Simulator and settlement | Configurable T20 two-innings default; label as assumption | P0 |
| GAP-02 | Whether WS reads require login | Contract compatibility | Public read-only live feed; JWT for mutations | P0 |
| GAP-03 | Full ball event schema beyond `type`/`seq` | Client/evaluator serialization | Define stable schema; preserve required keys | P0 |
| GAP-04 | `over` indexing (0 vs 1 based) | Off-by-one risk | Use 1-based API/display unless organiser clarifies | P0 |
| GAP-05 | Infinite-loop cycle semantics | Prediction key collisions | Internal `cycle_no`; derive from current DB state because required body omits cycle | P0 |
| GAP-06 | When next-over prediction opens | UX/race semantics | Open window for upcoming over; lock at its first ball | P0 |
| GAP-07 | Partial-over settlement on innings end | Scoring ambiguity | Settle started partial over from actual runs; cancel unopened over | P0 |
| GAP-08 | Leaderboard exact response/scope | Possible evaluator assumptions | Minimal `{leaderboard:[...]}` with rank/name/points; confirm if possible | P1 |
| GAP-09 | AI provider/model/quota | Live AI may fail | Pick real provider early; verify quota and deployed call | P0 |
| GAP-10 | Abuse categories/moderation threshold | False positives/negatives | Document categories/threshold; fail closed on outage | P0 |
| GAP-11 | Supported Ask questions | Unsupported stats risk hallucination | Allowlist only facts stored; refuse others | P0 |
| GAP-12 | Admin bootstrap | Privilege security | Controlled seed/env process; no public admin signup | P0 |
| GAP-13 | Hosting sleep/WS policy | Demo uptime risk | Persistent host and real soak test | P0 |
| GAP-14 | Deadline conflict (26 vs 27 Dec) | Late submission | Work to dashboard's 27 Dec; ask organiser to confirm | P0 |
| GAP-15 | “5 days” label vs Dec 21–27 window | Planning ambiguity | Five focused implementation phases plus contingency | P1 |
| GAP-16 | 50-client measurement method | Evidence quality | Live native-WS harness with timestamps and recorded conditions | P0 |

## 24.2 Open technical decisions

Resolve in implementation rather than repeatedly redesigning:

1. Which real AI provider/key/models serve commentary, Q&A intent and moderation? Choose one with confirmed access and acceptable quota.
2. Which managed PostgreSQL service remains available through 31 January and supports required connections/backups?
3. Which backend plan supports long-lived raw WS, persistent simulator and no sleep?
4. Can frontend/API be same-site or same-origin behind a proxy? This affects cookie and CSRF design.
5. Leaderboard scope: current cycle or all cycles. Recommended current cycle.
6. Confirm 1-based API over numbering; don't change after client implementation.
7. Tune simulator outcome distribution without affecting scoring correctness.
8. Confirm partial-over scoring with organiser if possible; otherwise document the selected assumption.

## 24.3 Blocker / scope limitation

No project source repository, schema or deployment configuration was attached with this document-generation task. This is a design blueprint, not a codebase audit. The next implementation task must inspect the actual project workspace/repository before creating or changing files.

---

# 25. README, ARCHITECTURE and submission content

## 25.1 README.md outline

1. Product name and concise description.
2. Competition/track attribution if appropriate.
3. Live URL and real screenshots.
4. Feature status (`Implemented`, `Partial`, `Not implemented`) kept honest.
5. Technology stack.
6. Architecture overview/diagram.
7. Local prerequisites and setup.
8. Environment variables and `.env.example`.
9. Migration/seed commands.
10. Development and production commands.
11. Test commands and actual logs/results.
12. Demo test-login instructions that do not expose secrets.
13. API route list.
14. WebSocket protocol/reconnect explanation.
15. Simulator behaviour.
16. AI providers/models and guardrails.
17. AI coding/tool usage log.
18. Deployment and uptime note.
19. Known limitations/open issues.
20. Security note: no real credentials in repository.

## 25.2 ARCHITECTURE.md outline

- System diagram and module boundaries.
- Database ER diagram/constraints.
- Ball event lifecycle and transaction boundary.
- Sequence allocation and cycle semantics.
- Race-free WebSocket replay design.
- Prediction window and settlement/idempotency.
- Chat rate limiter/moderation flow.
- AI commentary worker/fallback.
- Ask-the-Match grounding and refusal.
- Simulator lifecycle/restart recovery.
- Deployment topology.
- 50-client test method/results.
- Security, secrets and limitations.

## 25.3 Three-line submission description template

Use only after implementation; replace bracketed values with truthful details:

> Krikbuzz Live is a mobile-first real-time cricket match centre with a continuously simulated demo match, sequenced ball feed and reconnect replay.  
> Built with [actual frontend], [actual backend], PostgreSQL and raw WebSockets, with predictions, moderated fan chat and data-grounded AI commentary/Q&A.  
> Next: [one genuine next improvement], while keeping the live demo available through 31 January 2027.

Do not claim Redis scale, 50-client success, PWA, voice, AI moderation or provider integration unless implemented and tested.

---

# 26. Walkthrough preparation

The participant must understand the shipped code, not memorize this document. Rehearse by opening the real repository and tracing explanations to code and tests.

## 26.1 Reconnecting fan

“Each committed delivery has a unique monotonically increasing `seq` stored in PostgreSQL. A reconnecting client sends its last contiguous sequence. The hub subscribes and buffers live events first, then reads a high-water mark and replays persisted events in ascending order. Buffered events at or below the high-water mark are duplicates and are dropped; newer buffered events are flushed in order. This avoids the query-then-subscribe gap. If a client still detects a sequence gap, it uses the REST history route to fill it before advancing its cursor.”

Show: WS upgrade handler, replay/buffer code, DB query/index, client reducer and a test that commits a ball during replay.

## 26.2 Preventing AI from inventing stats

“The model never owns match truth. Supported questions map to an allowlisted intent. PostgreSQL computes the statistic. The model may classify the question or phrase a response using only query facts. We validate structured output and every number/name; if a requested fact is not stored or the output fails validation, we refuse or use a deterministic answer. Commentary uses a typed delivery payload and runs asynchronously after persistence and broadcast.”

Show: intent schema, SQL aggregate for top scorer, unsupported-question test, commentary worker/fallback and provider timeout test.

## 26.3 What breaks at 100,000 fans

“A single Node process becomes constrained by socket memory/file descriptors, send queues, TLS/JSON fan-out CPU and network egress. For multiple instances I would use horizontally scaled WS gateways, distribute committed match events using Redis Pub/Sub or a durable stream, keep PostgreSQL authoritative for replay, bound slow-client queues and separate higher-volume workers. This competition build targets the specified 50-client test; I would not claim it has been tested at 100,000.”

## 26.4 Additional questions to rehearse

- Why raw WebSocket instead of Socket.IO?
- Why persist before broadcast?
- How is a sequence allocated safely under concurrency?
- What happens if process crashes after DB commit but before publish?
- Why use an outbox?
- How does a wide/no-ball affect over count?
- Why are overs not decimal fractions?
- How does prediction locking race with the first ball?
- How is settlement idempotent?
- Why does rate limiting need an atomic shared mechanism?
- What if moderation provider is unavailable?
- Why is commentary a separate job?
- How are unsupported names/numbers detected or prevented?
- What if simulator starts twice or restarts?
- Which metrics prove the 50-client target?
- What is implemented, tested and still a limitation?
- What does the AI usage log disclose?

## 26.5 Demonstration sequence

1. Show public match centre and live score.
2. Open second incognito client and show identical deliveries.
3. Disconnect/reload one client and show replay from its last sequence.
4. Sign in as fan; submit prediction during open window; show lock at over start and later settlement.
5. Send a normal chat and show realtime update.
6. Send abusive test fixture and show HTTP 422/no broadcast.
7. Send sixth chat attempt in ten seconds and show HTTP 429.
8. Ask a supported question and compare with DB-backed stats.
9. Ask an unsupported question and show refusal.
10. Delay/fail commentary provider and show balls continue.
11. Show actual tests and architecture diagram.

Do not use fabricated screenshots or test logs, or claim a test passed unless reproducible.

---

# 27. Definition of done

## P0 product and contract

- [ ] `GET /api/health` returns exactly `{ "status": "ok" }`.
- [ ] Signup/login accept required bodies and return `{token,user}`.
- [ ] Bearer token auth works; role is server-enforced.
- [ ] New signups are fans; admin is securely bootstrapped.
- [ ] Fan cannot call `/api/matches/:id/simulate`.
- [ ] `GET /api/matches` includes live `demo`.
- [ ] Ball history returns every ball after `since`, ascending.
- [ ] Raw `/ws?matchId=demo&since=N` works with standard clients.
- [ ] Every ball frame has `type:"ball"` and increasing integer `seq`.
- [ ] Every ball persists before broadcast.
- [ ] Legal/illegal delivery score logic is correct.
- [ ] Simulator emits at least one ball every three seconds while healthy, loops and resumes after restart.
- [ ] 50 clients receive every measured ball under one second in a recorded live test.
- [ ] Replay is complete, ordered and race-free.
- [ ] Prediction validation, locking, uniqueness and 10/3/0 scoring work.
- [ ] Leaderboard derives from stored awarded points.
- [ ] Chat is persisted/broadcast only after moderation.
- [ ] Rate limit is five per ten seconds per user.
- [ ] AI-flagged chat returns 422 and is not broadcast.
- [ ] Commentary is asynchronous with one final line per ball.
- [ ] Ask answers stored facts only and refuses unsupported questions.
- [ ] UI is responsive and includes loading/empty/error/connection states.
- [ ] Keyboard and basic screen-reader behaviour is verified.

## P1 operational and docs

- [ ] Outbox retries jobs/events after restart.
- [ ] Structured logs and latency/load report exist.
- [ ] README and ARCHITECTURE match actual code.
- [ ] `.env.example` complete, no real secrets.
- [ ] Migrations and seed are reproducible.
- [ ] Deployment uses persistent WS-capable backend.
- [ ] Live URL passes incognito smoke test.
- [ ] Service monitored and available through 31 January 2027.
- [ ] AI usage log is accurate.

## P2/P3 extras

- [ ] Redis two-instance test (G1), only after mandatory success.
- [ ] Three-highlight AI innings summary (G2).
- [ ] Push, offline PWA or voice only if time/reliability permit.

---

# 28. Assumptions, limitations and governance

## 28.1 Confirmed from user-provided material

- Project/problem statement: Krikbuzz Live.
- Competition: India AI Open 2026, Round 2, Full Stack Developer · Build.
- Solo-only; AI tools allowed subject to understanding shipped code.
- Required HTTP routes and request/response contracts in §9.
- Match ID `demo`; simulator runs continuously, at least one delivery every three seconds, loop forever.
- Mandatory M1–M7, G1–G2, bonus features and rubric in §3.
- 50 clients, under-one-second delivery and ordered replay.
- Walkthrough probes reconnect, AI hallucination and 100,000-fan scaling.
- Dashboard says deadline 27 December 2026, 11:59 PM IST and live link until 31 January 2027.

## 28.2 Verified from technical documentation checked 21 December 2026

- Node.js 26.x is listed Active LTS; 24.x/22.x Maintenance LTS; 27.x Alpha.
- Express 5.x requires Node.js 18 or higher.
- Next.js support policy lists 16.x Active LTS and 15.x Maintenance LTS.
- PostgreSQL's version support page lists supported major releases; 19 was listed as supported and released in November 2026. PostgreSQL 18 is selected conservatively, subject to host/ORM compatibility.
- OWASP password storage guidance recommends slow hashes including Argon2id, bcrypt and PBKDF2.
- OWASP WebSocket guidance recommends WSS, explicit Origin allowlist, heartbeat/dead-connection handling, backpressure, payload limits and secure logging.
- WCAG 2.2 is a W3C Recommendation.
- RFC 6455 defines the WebSocket protocol.

## 28.3 Proposed decisions

- TypeScript + Next.js App Router + Express 5 + raw `ws` + PostgreSQL + Prisma/typed SQL.
- Modular monolith, one persistent backend replica first.
- T20 two-innings simulator assumption.
- Infinite `demo` cycle number with monotonic match sequence.
- Public read-only WS and authenticated REST mutations.
- Database outbox and async AI worker.
- Transaction-safe prediction windows/settlement.
- Grounded Ask pipeline and deterministic fallback.
- Moderation fails closed when provider is unavailable.

## 28.4 Not established

- No project source repository/schema/deployment configuration was supplied with this document task; current implementation status is unknown.
- No AI provider, API key, model or quota is confirmed.
- No hosting/database provider or paid plan is confirmed.
- No live 50-client load test has been executed as part of document generation.
- No prior-year India AI Open winners, participant count or acceptance rate was verified.
- Organiser has not clarified over indexing, exact leaderboard schema, partial-over settlement or date discrepancy.

These are open verification items, not reasons to invent facts.

---

# 29. References

## Official competition sources

- AccioJob India AI Open: https://acciojob.com/aiopen
- AccioJob India AI Open rules: https://acciojob.com/aiopen/rules

## Official technical documentation / standards

- Node.js release schedule: https://github.com/nodejs/Release
- Node.js previous releases/status: https://nodejs.org/en/about/previous-releases
- Express 5 API reference: https://expressjs.com/en/api/
- Next.js App Router: https://nextjs.org/docs/app
- Next.js support policy: https://nextjs.org/support-policy
- Next.js deployment: https://nextjs.org/docs/app/getting-started/deploying
- Tailwind CSS with Next.js: https://tailwindcss.com/docs/installation/framework-guides/nextjs
- TanStack Query React overview: https://tanstack.com/query/latest/docs/framework/react/overview
- Zod: https://zod.dev/
- PostgreSQL versioning policy: https://www.postgresql.org/support/versioning/
- Prisma transactions: https://www.prisma.io/docs/orm/fundamentals/transactions
- OWASP Password Storage Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
- OWASP WebSocket Security Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/WebSocket_Security_Cheat_Sheet.html
- W3C WCAG 2.2 Recommendation: https://www.w3.org/TR/WCAG22/
- IETF RFC 6455 — The WebSocket Protocol: https://www.rfc-editor.org/rfc/rfc6455

External links are references, not evidence that a service account, integration or dependency has been configured. Re-check release status and platform pricing before deployment.

---

# 30. Final instructions to the implementation agent

This document is the project baseline. Before every implementation task:

1. Inspect the actual repository and conversation context available to that task.
2. Identify requirements already implemented and evidenced by tests.
3. Compare actual behaviour against the traceability matrix and acceptance checklist.
4. State the smallest coherent implementation plan for the requested scope.
5. Make only in-scope changes; preserve unrelated working code.
6. Keep required HTTP paths, request bodies, response envelopes and raw WS contract unchanged.
7. Add tests for each business rule/race condition changed.
8. Run relevant tests and report exact commands/results.
9. Update README/ARCHITECTURE/workflows only when implementation genuinely changes.
10. Never claim production readiness, grounding, moderation, 50-client success or uptime without evidence.

**Primary engineering invariant:** PostgreSQL records the truth; sequence numbers define delivery order; the WebSocket hub distributes committed events; the client replays gaps; prediction state is locked transactionally; AI is an asynchronous, untrusted assistant constrained by stored facts. The application is complete only when these properties are demonstrable on the live deployment.
