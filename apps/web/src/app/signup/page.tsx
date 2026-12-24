'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  Mail,
  Trophy,
  User as UserIcon,
} from 'lucide-react';
import { apiClient, ApiError } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';

export default function SignupPage() {
  const router = useRouter();
  const { user, ready, setSession, logout } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDuplicate, setIsDuplicate] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsDuplicate(false);
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiClient.signup({
        name: name.trim(),
        email: email.trim(),
        password,
      });
      setSession(res.token, res.user);
      router.push('/match/demo');
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        if (err.status === 409 || err.code === 'EMAIL_EXISTS') {
          setIsDuplicate(true);
        }
      } else {
        setError('Unable to create account. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  if (ready && user) {
    return (
      <div className="mx-auto max-w-md py-10">
        <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--color-primary)] text-white shadow-sm">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-[var(--color-text-primary)]">
            You&apos;re Already Signed In
          </h1>
          <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
            Signed in as <strong className="text-[var(--color-text-primary)]">{user.name}</strong> ({user.email})
          </p>
          <div className="mt-2 inline-block rounded-full bg-[var(--color-primary-soft)] px-3 py-0.5 text-xs font-bold uppercase tracking-wider text-[var(--color-primary-text)]">
            {user.role}
          </div>

          <div className="mt-6 space-y-2.5">
            <Link
              href="/match/demo"
              className="block w-full rounded-md bg-[var(--color-primary)] px-4 py-2.5 text-sm font-bold text-white hover:bg-[var(--color-primary-hover)] transition"
            >
              Go to Live Match Centre
            </Link>
            <button
              type="button"
              onClick={logout}
              className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-4 py-2.5 text-sm font-semibold text-[var(--color-text-primary)] hover:bg-[var(--color-surface-muted)] transition"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Sign out &amp; create another account</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md py-8">
      <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-7 sm:p-8 shadow-sm">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--color-primary)] text-white shadow-sm">
            <Trophy className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-[var(--color-text-primary)]">
            Create your fan account
          </h1>
          <p className="mt-1.5 text-sm text-[var(--color-text-secondary)]">
            Join the live match centre to compete on the prediction leaderboard.
          </p>
        </div>

        {error && (
          <div
            id="signup-error"
            role="alert"
            className="mt-5 rounded-md border border-[var(--color-danger-border)] bg-[var(--color-danger-soft)] px-4 py-3 text-xs font-medium text-[var(--color-danger)]"
          >
            <span>{error}</span>
            {isDuplicate && (
              <Link
                href="/login"
                className="ml-2 font-bold text-[var(--color-primary-text)] underline hover:text-[var(--color-primary-hover)]"
              >
                Sign in instead →
              </Link>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="signup-name" className="block text-xs font-bold text-[var(--color-text-primary)]">
              Display name
            </label>
            <div className="relative mt-1.5">
              <UserIcon
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]"
                aria-hidden="true"
              />
              <input
                id="signup-name"
                type="text"
                required
                maxLength={80}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'signup-error' : undefined}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-surface-elevated)] py-2.5 pl-10 pr-3.5 text-sm text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)] focus:border-[var(--color-primary)] focus:bg-[var(--color-surface)] focus:outline-none focus:ring-2 focus:ring-[#8b1e24]/25"
                placeholder="Aarav Sharma"
              />
            </div>
          </div>

          <div>
            <label htmlFor="signup-email" className="block text-xs font-bold text-[var(--color-text-primary)]">
              Email address
            </label>
            <div className="relative mt-1.5">
              <Mail
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]"
                aria-hidden="true"
              />
              <input
                id="signup-email"
                type="email"
                required
                autoComplete="email"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'signup-error' : undefined}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-surface-elevated)] py-2.5 pl-10 pr-3.5 text-sm text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)] focus:border-[var(--color-primary)] focus:bg-[var(--color-surface)] focus:outline-none focus:ring-2 focus:ring-[#8b1e24]/25"
                placeholder="aarav@example.com"
              />
            </div>
          </div>

          <div>
            <label htmlFor="signup-password" className="block text-xs font-bold text-[var(--color-text-primary)]">
              Password (min 8 characters)
            </label>
            <div className="relative mt-1.5">
              <Lock
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]"
                aria-hidden="true"
              />
              <input
                id="signup-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'signup-error' : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-surface-elevated)] py-2.5 pl-10 pr-10 text-sm text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)] focus:border-[var(--color-primary)] focus:bg-[var(--color-surface)] focus:outline-none focus:ring-2 focus:ring-[#8b1e24]/25"
                placeholder="Enter your password"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] focus:outline-none"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-2 w-full rounded-md bg-[var(--color-primary)] px-4 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-[var(--color-primary-hover)] disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] transition"
          >
            {loading ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[var(--color-text-secondary)]">
          Already have an account?{' '}
          <Link href="/login" className="font-bold text-[var(--color-primary-text)] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
