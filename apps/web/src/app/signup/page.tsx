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
      <div className="mx-auto max-w-md py-12">
        <div className="rounded-2xl border border-[#1e293b] bg-[#0f172a] p-8 text-center shadow-2xl">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#00a870] text-white shadow-lg shadow-emerald-950/50">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-white">You&apos;re Already Signed In</h1>
          <p className="mt-2 text-sm text-slate-400">
            Signed in as <strong className="text-white">{user.name}</strong> ({user.email})
          </p>
          <div className="mt-2 inline-block rounded-full bg-emerald-500/15 px-3 py-0.5 text-xs font-semibold uppercase tracking-wider text-emerald-300">
            {user.role}
          </div>

          <div className="mt-6 space-y-3">
            <Link
              href="/match/demo"
              className="block w-full rounded-lg bg-[#00a870] px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 transition"
            >
              Go to Live Match Centre
            </Link>
            <button
              type="button"
              onClick={logout}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#1e293b] bg-[#090d16] px-4 py-2.5 text-sm font-medium text-slate-300 hover:bg-slate-800 transition"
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
    <div className="mx-auto max-w-md py-10">
      <div className="rounded-2xl border border-[#1e293b] bg-[#0f172a] p-7 sm:p-8 shadow-2xl">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#00a870] text-white shadow-lg shadow-emerald-950/50">
            <Trophy className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-white">
            Create your fan account
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">
            Join the live match centre to compete on the prediction leaderboard.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-5 rounded-lg border border-red-500/40 bg-red-950/40 px-4 py-3 text-xs text-red-200"
          >
            <span>{error}</span>
            {isDuplicate && (
              <Link
                href="/login"
                className="ml-2 font-semibold text-emerald-300 underline hover:text-emerald-200"
              >
                Sign in instead →
              </Link>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="signup-name" className="block text-xs font-semibold text-slate-200">
              Display name
            </label>
            <div className="relative mt-1.5">
              <UserIcon
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="signup-name"
                type="text"
                required
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-[#1e293b] bg-[#090d16] py-2.5 pl-10 pr-3.5 text-sm text-white placeholder-slate-500 focus:border-[#00a870] focus:outline-none focus:ring-2 focus:ring-[#00a870]/30"
                placeholder="Aarav Sharma"
              />
            </div>
          </div>

          <div>
            <label htmlFor="signup-email" className="block text-xs font-semibold text-slate-200">
              Email address
            </label>
            <div className="relative mt-1.5">
              <Mail
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="signup-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-[#1e293b] bg-[#090d16] py-2.5 pl-10 pr-3.5 text-sm text-white placeholder-slate-500 focus:border-[#00a870] focus:outline-none focus:ring-2 focus:ring-[#00a870]/30"
                placeholder="aarav@example.com"
              />
            </div>
          </div>

          <div>
            <label htmlFor="signup-password" className="block text-xs font-semibold text-slate-200">
              Password (min 8 characters)
            </label>
            <div className="relative mt-1.5">
              <Lock
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="signup-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-[#1e293b] bg-[#090d16] py-2.5 pl-10 pr-10 text-sm text-white placeholder-slate-500 focus:border-[#00a870] focus:outline-none focus:ring-2 focus:ring-[#00a870]/30"
                placeholder="Enter your password"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 focus:outline-none"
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
            className="mt-2 w-full rounded-lg bg-[#00a870] px-4 py-2.5 text-sm font-semibold text-white shadow-md hover:bg-emerald-500 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 transition"
          >
            {loading ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-400">
          Already have an account?{' '}
          <Link href="/login" className="font-semibold text-[#00a870] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
