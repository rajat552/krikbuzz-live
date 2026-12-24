'use client';

import React, { useState } from 'react';
import { Play, Shield } from 'lucide-react';
import { apiClient, ApiError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';

export default function AdminPage() {
  const { user, token } = useAuth();
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!user || user.role !== 'admin') {
    return (
      <div className="mx-auto max-w-lg py-10">
        <div className="rounded-lg border border-[var(--color-danger-border)] bg-[var(--color-surface)] p-6 text-center shadow-xs">
          <Shield className="mx-auto h-8 w-8 text-[var(--color-danger)]" aria-hidden="true" />
          <h1 className="mt-3 text-xl font-extrabold text-[var(--color-text-primary)]">
            Admin Access Required
          </h1>
          <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
            Only authenticated administrators can access simulator controls.
          </p>
        </div>
      </div>
    );
  }

  const handleEnsureRunning = async () => {
    if (!token) return;
    setLoading(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await apiClient.simulateMatch('demo', token);
      setStatusMsg(`Simulator status: ${res.status}`);
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Failed to control simulator.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-xs">
        <h1 className="flex items-center gap-2 text-xl font-extrabold text-[var(--color-text-primary)]">
          <Shield className="h-5 w-5 text-[var(--color-accent)]" aria-hidden="true" />
          <span>Simulator Operations</span>
        </h1>
        <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
          Ensure the continuous{' '}
          <code className="rounded bg-[var(--color-surface-elevated)] px-1.5 py-0.5 font-semibold text-[var(--color-primary-text)]">
            demo
          </code>{' '}
          match simulator is running.
        </p>

        <div className="mt-5 flex items-center gap-3">
          <button
            type="button"
            disabled={loading}
            onClick={handleEnsureRunning}
            className="inline-flex items-center gap-2 rounded-md bg-[var(--color-primary)] px-4 py-2 text-sm font-bold text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-50"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            <span>{loading ? 'Checking...' : 'Ensure Demo Simulator Running'}</span>
          </button>
        </div>

        {statusMsg && (
          <div className="mt-4 rounded-md border border-emerald-300 bg-[var(--color-success-soft)] px-4 py-2.5 text-sm font-medium text-[var(--color-success)]">
            {statusMsg}
          </div>
        )}
        {errorMsg && (
          <div className="mt-4 rounded-md border border-[var(--color-danger-border)] bg-[var(--color-danger-soft)] px-4 py-2.5 text-sm font-medium text-[var(--color-danger)]">
            {errorMsg}
          </div>
        )}
      </div>
    </div>
  );
}
