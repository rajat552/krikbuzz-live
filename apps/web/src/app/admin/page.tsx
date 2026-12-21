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
      <div className="mx-auto max-w-lg py-12">
        <div className="rounded-2xl border border-red-500/30 bg-[var(--bg-surface)] p-6 text-center">
          <Shield className="mx-auto h-8 w-8 text-red-400" />
          <h1 className="mt-3 text-xl font-bold text-white">Admin Access Required</h1>
          <p className="mt-1 text-sm text-slate-400">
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
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
        <h1 className="flex items-center gap-2 text-xl font-bold text-white">
          <Shield className="h-5 w-5 text-amber-400" />
          Simulator Operations
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Ensure the continuous <code className="text-emerald-300">demo</code> match simulator is running.
        </p>

        <div className="mt-5 flex items-center gap-3">
          <button
            type="button"
            disabled={loading}
            onClick={handleEnsureRunning}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            <Play className="h-4 w-4" />
            {loading ? 'Checking...' : 'Ensure Demo Simulator Running'}
          </button>
        </div>

        {statusMsg && (
          <div className="mt-4 rounded-lg bg-emerald-500/15 px-4 py-2.5 text-sm text-emerald-300">
            {statusMsg}
          </div>
        )}
        {errorMsg && (
          <div className="mt-4 rounded-lg bg-red-500/15 px-4 py-2.5 text-sm text-red-300">
            {errorMsg}
          </div>
        )}
      </div>
    </div>
  );
}
