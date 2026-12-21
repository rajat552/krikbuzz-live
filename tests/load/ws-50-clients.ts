import WebSocket from 'ws';

const WS_URL = process.env.WS_URL || 'ws://localhost:4000';
const API_URL = process.env.API_URL || 'http://localhost:4000';
const CLIENT_COUNT = 50;
const OBSERVE_BALLS = 8;

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return -1;
  const idx = Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p));
  return sorted[idx];
}

async function main() {
  const res = await fetch(`${API_URL}/api/matches/demo`);
  if (!res.ok) {
    throw new Error(`Failed to fetch demo match: ${res.status}`);
  }
  const { match } = (await res.json()) as { match: { lastSeq: number } };
  const startSeq = match.lastSeq;

  console.log(`Starting 50-client WS load test from seq=${startSeq} on ${WS_URL}...`);
  const startedAt = Date.now();

  const clientReceipts = new Map<number, Map<number, number>>();
  const commitTsBySeq = new Map<number, number>();
  const firstSeenBySeq = new Map<number, number>();
  const sockets: WebSocket[] = [];
  let duplicateCount = 0;
  let outOfOrderCount = 0;
  const lastSeqPerClient = new Map<number, number>();

  await Promise.all(
    Array.from({ length: CLIENT_COUNT }, (_, idx) => {
      return new Promise<void>((resolve, reject) => {
        const ws = new WebSocket(`${WS_URL}/ws?matchId=demo&since=${startSeq}`);
        sockets.push(ws);
        const received = new Map<number, number>();
        clientReceipts.set(idx, received);
        lastSeqPerClient.set(idx, startSeq);

        ws.on('open', () => resolve());
        ws.on('error', reject);
        ws.on('message', (raw) => {
          const frame = JSON.parse(raw.toString()) as {
            type: string;
            seq?: number;
            createdAt?: string;
          };
          if (frame.type === 'ball' && typeof frame.seq === 'number' && frame.seq > startSeq) {
            const now = Date.now();
            if (received.has(frame.seq)) {
              duplicateCount += 1;
              return;
            }
            const prev = lastSeqPerClient.get(idx)!;
            if (frame.seq <= prev) {
              outOfOrderCount += 1;
            }
            lastSeqPerClient.set(idx, Math.max(prev, frame.seq));
            received.set(frame.seq, now);

            if (!firstSeenBySeq.has(frame.seq)) {
              firstSeenBySeq.set(frame.seq, now);
            }
            if (!commitTsBySeq.has(frame.seq) && frame.createdAt) {
              commitTsBySeq.set(frame.seq, Date.parse(frame.createdAt));
            }
          }
        });
      });
    })
  );

  console.log(`All ${CLIENT_COUNT} raw WebSocket clients connected. Observing ${OBSERVE_BALLS} balls...`);

  const targetSeq = startSeq + OBSERVE_BALLS;
  const deadline = Date.now() + 45_000;

  while (Date.now() < deadline) {
    let allDone = true;
    for (let i = 0; i < CLIENT_COUNT; i++) {
      const rec = clientReceipts.get(i)!;
      for (let s = startSeq + 1; s <= targetSeq; s++) {
        if (!rec.has(s)) {
          allDone = false;
          break;
        }
      }
      if (!allDone) break;
    }
    if (allDone) break;
    await new Promise((r) => setTimeout(r, 100));
  }

  for (const ws of sockets) {
    ws.close();
  }

  const endToEndLatenciesMs: number[] = [];
  const fanoutSpreadsMs: number[] = [];
  let missingCount = 0;

  for (let s = startSeq + 1; s <= targetSeq; s++) {
    const commitTs = commitTsBySeq.get(s);
    const t0 = firstSeenBySeq.get(s);
    if (!t0) {
      missingCount += CLIENT_COUNT;
      continue;
    }
    for (let i = 0; i < CLIENT_COUNT; i++) {
      const t = clientReceipts.get(i)!.get(s);
      if (!t) {
        missingCount += 1;
      } else {
        fanoutSpreadsMs.push(t - t0);
        if (commitTs) {
          endToEndLatenciesMs.push(Math.max(0, t - commitTs));
        }
      }
    }
  }

  endToEndLatenciesMs.sort((a, b) => a - b);
  fanoutSpreadsMs.sort((a, b) => a - b);
  const durationMs = Date.now() - startedAt;

  const summary = {
    clients: CLIENT_COUNT,
    observedBalls: OBSERVE_BALLS,
    durationMs,
    totalDeliveries: fanoutSpreadsMs.length,
    missingDeliveries: missingCount,
    duplicateDeliveries: duplicateCount,
    outOfOrderDeliveries: outOfOrderCount,
    commitToClientMs: {
      p50: percentile(endToEndLatenciesMs, 0.5),
      p95: percentile(endToEndLatenciesMs, 0.95),
      p99: percentile(endToEndLatenciesMs, 0.99),
      max: endToEndLatenciesMs[endToEndLatenciesMs.length - 1] ?? -1,
    },
    fanoutSpreadMs: {
      p50: percentile(fanoutSpreadsMs, 0.5),
      p95: percentile(fanoutSpreadsMs, 0.95),
      p99: percentile(fanoutSpreadsMs, 0.99),
      max: fanoutSpreadsMs[fanoutSpreadsMs.length - 1] ?? -1,
    },
    underOneSecond:
      missingCount === 0 &&
      duplicateCount === 0 &&
      outOfOrderCount === 0 &&
      (endToEndLatenciesMs[endToEndLatenciesMs.length - 1] ?? 9999) < 1000,
  };

  console.log(JSON.stringify(summary, null, 2));

  if (!summary.underOneSecond) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
