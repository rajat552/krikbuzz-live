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
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-xs">
        <div>
          <h1 className="text-xl font-extrabold text-[var(--color-text-primary)]">
            System Architecture &amp; Guarantees
          </h1>
          <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
            How Krikbuzz Live guarantees ordered delivery replay, race-safe predictions, and grounded AI.
          </p>
        </div>

        <button
          type="button"
          onClick={() => healthQuery.refetch()}
          className="inline-flex items-center gap-2 rounded border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-3.5 py-2 text-xs font-bold text-[var(--color-text-primary)] hover:bg-[var(--color-surface-muted)]"
        >
          {healthQuery.data?.status === 'ok' ? (
            <CheckCircle2 className="h-4 w-4 text-[var(--color-success)]" aria-hidden="true" />
          ) : (
            <RefreshCw className="h-4 w-4 text-[var(--color-warning)]" aria-hidden="true" />
          )}
          <span>
            API Health: {healthQuery.isLoading ? 'Checking...' : healthQuery.data?.status ?? 'Unavailable'}
          </span>
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="min-w-0 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-xs">
          <Radio className="h-5 w-5 text-[var(--color-primary-text)]" aria-hidden="true" />
          <h2 className="mt-3 text-base font-bold text-[var(--color-text-primary)]">
            Race-Free WebSocket Replay
          </h2>
          <p className="mt-1.5 break-words text-xs leading-relaxed text-[var(--color-text-secondary)]">
            When a client connects to{' '}
            <code className="break-all rounded bg-[var(--color-surface-elevated)] px-1 font-semibold text-[var(--color-primary-text)]">
              /ws?matchId=demo&amp;since=N
            </code>
            , the hub subscribes the socket in <code className="font-semibold">REPLAYING</code> mode first,
            buffers live frames, queries PostgreSQL for <code className="font-semibold">N &lt; seq &lt;= H</code>,
            flushes deduplicated buffered frames, and transitions to <code className="font-semibold">LIVE</code>.
          </p>
        </div>

        <div className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-xs">
          <Database className="h-5 w-5 text-[var(--color-info-text)]" aria-hidden="true" />
          <h2 className="mt-3 text-base font-bold text-[var(--color-text-primary)]">ACID Ball Persistence</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-text-secondary)]">
            Every delivery allocates a monotonic <code className="font-semibold">seq</code> under a{' '}
            <code className="font-semibold">SELECT ... FOR UPDATE</code> row lock, updates innings totals,
            locks/settles prediction windows, and writes an outbox job before publishing to WebSockets.
          </p>
        </div>

        <div className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-xs">
          <Lock className="h-5 w-5 text-[var(--color-accent)]" aria-hidden="true" />
          <h2 className="mt-3 text-base font-bold text-[var(--color-text-primary)]">
            Atomic Rate Limit &amp; Predictions
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-text-secondary)]">
            Chat rate limiting uses <code className="font-semibold">pg_advisory_xact_lock</code> per user
            (5 msgs / 10s). Abusive messages are blocked with HTTP 422 before storage or broadcast, and moderation
            fails closed with HTTP 503.
          </p>
        </div>

        <div className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-xs">
          <Cpu className="h-5 w-5 text-[var(--color-primary-text)]" aria-hidden="true" />
          <h2 className="mt-3 text-base font-bold text-[var(--color-text-primary)]">
            SQL-Grounded AI &amp; Fallback
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-text-secondary)]">
            Ask the Match maps questions to allowlisted intents and runs parameterized SQL aggregates—never
            letting an LLM invent statistics. Commentary runs asynchronously via an outbox worker with
            deterministic fallback.
          </p>
        </div>
      </div>
    </div>
  );
}
