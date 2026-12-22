# Krikbuzz Live — Testing & Verification Report

## 1. Database Isolation Policy

- **Production Database:** Hosted on Supabase PostgreSQL (`aws-0-eu-central-1.pooler.supabase.com:5432`). Never run mutating tests (`api.test.ts`, `ws-50-clients.ts`, `playwright test`) against production Supabase.
- **Disposable Local Test Database:** Provided via `docker-compose.yml` (`postgres:18-alpine` on `localhost:55433`, database `krikbuzz`).
- **Running Isolated Tests:**
  ```powershell
  $env:DATABASE_URL="postgresql://krikbuzz:krikbuzz_dev_pass@localhost:55433/krikbuzz?schema=public"
  $env:AI_PROVIDER="local"
  npx prisma migrate deploy --schema=prisma/schema.prisma
  npm run test -w apps/api
  ```

---

## 2. Test Commands

| Suite | Command | Target |
| --- | --- | --- |
| Prisma Schema Validation | `npx prisma validate --schema=prisma/schema.prisma` | Schema |
| TypeScript Typecheck | `npm run typecheck` | All 4 workspaces |
| Cricket Domain Unit Tests | `npm run test -w packages/cricket-domain` | Pure scoring/bucket logic |
| API & Realtime Integration Tests | `npm run test -w apps/api` | Local disposable Postgres |
| 50-Client WebSocket Load Test | `npx tsx tests/load/ws-50-clients.ts` | Local API (`:4000`) |
| Playwright E2E & Accessibility | `npx playwright test` | Local Web (`:3000`) + API (`:4000`) |
| Production Build | `npm run build` | All 4 workspaces |

---

## 3. Measured Results

### A. Domain Unit Tests (`packages/cricket-domain`)
- **Result:** **9/9 PASS** (`src/scoring.test.ts`)
- **Coverage:** Legal/illegal delivery rules (`wide`, `noball`, `bye`, `legbye`), overs formatting (`47` balls → `7.5`), run rate calculation, and prediction bucket scoring (`10` exact / `3` adjacent / `0` miss).

### B. API & Realtime Integration Tests (`apps/api/src/tests/api.test.ts`)
- **Environment:** Disposable local Docker PostgreSQL 18 (`localhost:55433`), `AI_PROVIDER=local`
- **Result:** **11/11 PASS**
  - `API-001`..`M1` (`10` core tests): Auth/RBAC, scoring/balls, WS replay + Origin, concurrent predictions + settlement, chat rate limit + moderation + `503` fail-closed, Ask the Match grounding + refusal
  - `M6-OUTBOX`: `CommentaryWorker` processes pending outbox events (`pending` → `delivered`), serves `GET /api/matches/demo/commentaries`, and stores deterministic `fallback` commentary on retry-budget exhaustion (`AI_PROVIDER=disabled`)

### C. Seed Recovery & Conflict Tests (Disposable Local DB)
- **Result:** **6/6 PASS**
  - Valid partial-player recovery (missing `batOrder`s, missing `innings 1`, missing prediction window `overNo: 2`)
  - Incorrect player name/role conflict detection (`Seed conflict`)
  - Invalid innings player references (`striker === nonStriker`, wrong team player)
  - Duplicate and unexpected `batOrder` roster entries
  - Team metadata mismatch detection
  - Idempotency & live-state preservation (`lastSeq`, `nextSeq`, `runs`, `wickets`, `legalBalls`, `settled` windows untouched)

### D. 50-Client Raw WebSocket Load Test (`tests/load/ws-50-clients.ts`)
- **Environment:** Local API (`:4000`) backed by disposable Docker PostgreSQL (`localhost:55433`), `AI_PROVIDER=local`
- **Result:** **PASS** (`underOneSecond: true`)
  - `clients`: `50`, `observedBalls`: `8`, `totalDeliveries`: `400`
  - `missingDeliveries`: `0`, `duplicateDeliveries`: `0`, `outOfOrderDeliveries`: `0`
  - `commitToClientMs`: p50 `4ms`, p95 `11ms`, p99 `12ms`, max `12ms`
  - `fanoutSpreadMs`: p50 `1ms`, p95 `8ms`, p99 `9ms`, max `9ms`

### E. Playwright E2E & Accessibility (`tests/e2e/match-centre.spec.ts`)
- **Environment:** Local Web (`:3000`) + Local API (`:4000`) backed by disposable Docker PostgreSQL (`localhost:55433`), `AI_PROVIDER=local`
- **Result:** **1/1 PASS** (`5.3s`) — covers homepage match ticker & quick-access strip, keyboard skip link, signup + password show/hide toggle, live `LIVE` WS badge & scoreboard, prediction submission, chat approval + `422` moderation rejection, grounded Ask the Match (suggested chip) + refusal, and zero horizontal overflow at `360x800`, `375x812`, and `768x1024`.

### F. Production Read-Only Verification (`https://krikbuzz-live-71lt.onrender.com` & `https://krikbuzz-live-beta.vercel.app`)
- `GET /api/health` (`200`), `GET /api/ready` (`200`, `db: "ok"`), `GET /api/matches` (`200`), `GET /api/matches/demo` (`200`), `GET /api/matches/demo/balls?since=0` (`200`, contiguous `seq` from `1`), `GET /api/matches/demo/leaderboard` (`200`).
- CORS `Access-Control-Allow-Origin` verified for `https://krikbuzz-live-beta.vercel.app`.
- Supabase `prisma migrate status`: `Database schema is up to date!`.
- Browser verification: Landing page & `/match/demo` loaded with `0` console errors, `0` failed HTTP requests, live `wss://` sequence progression, and `0px` horizontal overflow at `375x812`.
