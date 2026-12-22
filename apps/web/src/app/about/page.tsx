'use client';

import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Cpu, Database, Lock, Radio, RefreshCw } from 'lucide-react';
import { apiClient } from '@/lib/api-client';

export default function ArchitecturePage() {
  const healthQuery = useQuery({
    queryKey: ['api-health'],
    queryFn: apiClient.getHealth,
  });

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white">System Architecture &amp; Guarantees</h1>
          <p className="mt-1 text-sm text-slate-400">
            How Krikbuzz Live guarantees ordered delivery replay, race-safe predictions, and grounded AI.
          </p>
        </div>

        <button
          type="button"
          onClick={() => healthQuery.refetch()}
          className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
        >
          {healthQuery.data?.status === 'ok' ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          ) : (
            <RefreshCw className="h-4 w-4 text-amber-400" />
          )}
          <span>
            API Health: {healthQuery.isLoading ? 'Checking...' : healthQuery.data?.status ?? 'Unavailable'}
          </span>
        </button>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <Radio className="h-5 w-5 text-[#009270]" />
          <h2 className="mt-3 text-base font-bold text-white">Race-Free WebSocket Replay</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
            When a client connects to <code className="text-emerald-300">/ws?matchId=demo&amp;since=N</code>, the hub
            subscribes the socket in <code className="text-emerald-300">REPLAYING</code> mode first, buffers live frames,
            queries PostgreSQL for <code className="text-emerald-300">N &lt; seq &lt;= H</code>, flushes deduplicated
            buffered frames, and transitions to <code className="text-emerald-300">LIVE</code>.
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <Database className="h-5 w-5 text-sky-400" />
          <h2 className="mt-3 text-base font-bold text-white">ACID Ball Persistence</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
            Every delivery allocates a monotonic <code className="text-emerald-300">seq</code> under a{' '}
            <code className="text-emerald-300">SELECT ... FOR UPDATE</code> row lock, updates innings totals, locks/settles
            prediction windows, and writes an outbox job before publishing to WebSockets.
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <Lock className="h-5 w-5 text-amber-400" />
          <h2 className="mt-3 text-base font-bold text-white">Atomic Rate Limit &amp; Predictions</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
            Chat rate limiting uses <code className="text-emerald-300">pg_advisory_xact_lock</code> per user (5 msgs / 10s).
            Abusive messages are blocked with HTTP 422 before storage or broadcast, and moderation fails closed with HTTP 503.
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <Cpu className="h-5 w-5 text-emerald-400" />
          <h2 className="mt-3 text-base font-bold text-white">SQL-Grounded AI &amp; Fallback</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
            Ask the Match maps questions to allowlisted intents and runs parameterized SQL aggregates—never letting an LLM
            invent statistics. Commentary runs asynchronously via an outbox worker with deterministic fallback.
          </p>
        </div>
      </div>
    </div>
  );
}
