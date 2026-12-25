'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Calendar,
  ChevronDown,
  Cpu,
  HelpCircle,
  Home,
  LogOut,
  Menu,
  Shield,
  Trophy,
  User as UserIcon,
  X,
} from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { useOnboarding } from '@/lib/onboarding-context';
import { ThemeToggle } from '@/components/theme-toggle';

const NAV_LINKS = [
  { href: '/', label: 'Live Scores' },
  { href: '/match/demo', label: 'Match Centre' },
  { href: '/matches', label: 'Schedule & Cycles' },
  { href: '/leaderboard', label: 'Leaderboard' },
  { href: '/about', label: 'Architecture' },
];

export function Navbar() {
  const pathname = usePathname();
  const { user, logout, ready } = useAuth();
  const { startTour } = useOnboarding();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [allMenuOpen, setAllMenuOpen] = useState(false);
  const allMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (allMenuRef.current && !allMenuRef.current.contains(e.target as Node)) {
        setAllMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAllMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const matchesQuery = useQuery({
    queryKey: ['nav-matches-ticker'],
    queryFn: apiClient.getMatches,
    refetchInterval: 8000,
  });

  const demoMatch = matchesQuery.data?.matches?.[0];

  return (
    <>
      <header data-tour="main-navigation" className="sticky top-0 z-40 shadow-sm">
        {/* Primary Heritage Crimson Bar (#8B1E24) */}
        <div className="bg-[var(--color-primary)] text-[var(--color-text-inverse)]">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-1.5 px-2.5 py-2 sm:px-6 sm:py-2.5">
            <div className="flex items-center gap-1.5 sm:gap-6 min-w-0">
              <button
                type="button"
                aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={mobileOpen}
                onClick={() => setMobileOpen((prev) => !prev)}
                className="inline-flex shrink-0 items-center justify-center rounded p-1 text-white hover:bg-black/15 md:hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>

              <Link
                href="/"
                className="flex shrink-0 items-center gap-1.5 sm:gap-2 text-[15px] sm:text-xl font-extrabold tracking-tight text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white rounded whitespace-nowrap"
              >
                <span className="inline-flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-full bg-white text-[var(--color-primary)] font-black text-xs sm:text-sm">
                  k
                </span>
                <span>
                  krikbuzz<span className="font-normal text-[#f9d6d8]">.live</span>
                </span>
              </Link>

              <nav aria-label="Primary" className="hidden md:flex items-center gap-1 text-[13px] font-medium">
                {NAV_LINKS.map((item) => {
                  const active =
                    item.href === '/'
                      ? pathname === '/'
                      : pathname?.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`rounded px-2.5 py-1.5 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                        active
                          ? 'bg-black/25 text-white font-semibold'
                          : 'text-white/90 hover:bg-black/15 hover:text-white'
                      }`}
                    >
                      {item.label}
                    </Link>
                  );
                })}
                {user?.role === 'admin' && (
                  <Link
                    href="/admin"
                    className={`flex items-center gap-1 rounded px-2.5 py-1.5 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                      pathname === '/admin'
                        ? 'bg-black/25 text-[#fde68a] font-semibold'
                        : 'text-[#fde68a] hover:bg-black/15'
                    }`}
                  >
                    <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Admin</span>
                  </Link>
                )}
              </nav>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => startTour(0)}
                aria-label="Take a 5-step tour"
                title="Take a 5-step tour"
                className="hidden md:inline-flex shrink-0 items-center gap-1 rounded-full border border-white/30 bg-black/15 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-black/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-white whitespace-nowrap"
              >
                <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tour</span>
              </button>
              <ThemeToggle />
              {!ready ? (
                <div className="h-8 w-24 animate-pulse rounded-full bg-white/20" />
              ) : user ? (
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <div className="hidden sm:flex items-center gap-1.5 rounded-full bg-[var(--color-surface)] px-3 py-1 text-xs font-semibold text-[var(--color-text-primary)] shadow-sm">
                    <UserIcon className="h-3.5 w-3.5 text-[var(--color-primary-text)]" aria-hidden="true" />
                    <span>{user.name}</span>
                    <span className="rounded bg-[var(--color-primary-soft)] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--color-primary-text)]">
                      {user.role}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={logout}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/40 bg-black/15 px-3 py-1 text-xs font-semibold text-white hover:bg-black/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-white whitespace-nowrap"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Sign out</span>
                  </button>
                </div>
              ) : (
                <div className="flex shrink-0 items-center gap-1 sm:gap-2">
                  <Link
                    href="/login"
                    className="shrink-0 whitespace-nowrap rounded-full px-2 sm:px-3 py-1 sm:py-1.5 text-[11px] sm:text-[13px] font-semibold text-white hover:bg-black/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/signup"
                    className="shrink-0 whitespace-nowrap rounded-full bg-white px-2.5 sm:px-3.5 py-1 sm:py-1.5 text-[11px] sm:text-[13px] font-bold text-[var(--color-primary)] shadow-sm hover:bg-[var(--color-primary-soft)] focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    Sign up
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Secondary Espresso Ink Match Ticker Bar (#1F1B1A) */}
        <div className="hidden md:block bg-[var(--color-secondary)] text-white text-xs">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6">
            <div className="flex items-center overflow-x-auto">
              <span className="bg-[var(--color-secondary-dark)] px-3 py-2 font-bold tracking-wider uppercase text-[11px] text-[#f3d49a]">
                MATCHES
              </span>
              <Link
                href="/match/demo"
                className="flex items-center gap-2 px-3 py-2 text-stone-100 hover:bg-white/10 transition whitespace-nowrap"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#e5a93c] animate-pulse" />
                <span>
                  {demoMatch
                    ? `MUM vs BLR - ${demoMatch.battingTeam?.shortName ?? 'LIVE'} ${demoMatch.score.runs}/${demoMatch.score.wickets} (${demoMatch.score.overs})`
                    : 'MUM vs BLR - Live Demo Match'}
                </span>
              </Link>
              <Link
                href="/matches"
                className="px-3 py-2 text-stone-300 hover:bg-white/10 hover:text-white transition whitespace-nowrap"
              >
                {demoMatch ? `Cycle #${demoMatch.currentCycle} · T20` : 'Cycle History'}
              </Link>
              <Link
                href="/leaderboard"
                className="px-3 py-2 text-stone-300 hover:bg-white/10 hover:text-white transition whitespace-nowrap"
              >
                Prediction Rankings
              </Link>
            </div>

            <div className="relative" ref={allMenuRef}>
              <button
                type="button"
                aria-expanded={allMenuOpen}
                aria-haspopup="menu"
                onClick={() => setAllMenuOpen((prev) => !prev)}
                className="inline-flex items-center gap-1 px-3 py-2 font-semibold text-stone-200 hover:bg-white/10 hover:text-white whitespace-nowrap transition"
              >
                <span>ALL</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${allMenuOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>

              {allMenuOpen && (
                <div
                  role="menu"
                  aria-label="All matches and quick links"
                  className="absolute right-0 top-full z-50 mt-0.5 w-72 rounded-b-md border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)] shadow-lg"
                >
                  <div className="border-b border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                    Active Match
                  </div>
                  <Link
                    role="menuitem"
                    href="/match/demo"
                    onClick={() => setAllMenuOpen(false)}
                    className="block px-3.5 py-2.5 hover:bg-[var(--color-primary-soft)] transition"
                  >
                    <div className="flex items-center justify-between text-xs font-bold text-[var(--color-text-primary)]">
                      <span>Mumbai Mavericks vs Bengaluru Strikers</span>
                      <span className="rounded bg-[var(--color-danger)] px-1.5 py-0.5 text-[10px] text-white">
                        LIVE
                      </span>
                    </div>
                    {demoMatch && (
                      <div className="mt-1 text-[11px] tabular-nums text-[var(--color-primary)] font-semibold">
                        {demoMatch.battingTeam?.shortName} {demoMatch.score.runs}/
                        {demoMatch.score.wickets} ({demoMatch.score.overs} ov) · Cycle #
                        {demoMatch.currentCycle}
                      </div>
                    )}
                  </Link>

                  <div className="border-y border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                    Quick Sections
                  </div>
                  <div className="grid grid-cols-2 gap-1 p-2 text-xs font-semibold">
                    <Link
                      role="menuitem"
                      href="/match/demo#predict"
                      onClick={() => setAllMenuOpen(false)}
                      className="rounded px-2.5 py-1.5 hover:bg-[var(--color-surface-elevated)] text-[var(--color-text-primary)]"
                    >
                      Over Predictions
                    </Link>
                    <Link
                      role="menuitem"
                      href="/match/demo#chat"
                      onClick={() => setAllMenuOpen(false)}
                      className="rounded px-2.5 py-1.5 hover:bg-[var(--color-surface-elevated)] text-[var(--color-text-primary)]"
                    >
                      Fan Chat
                    </Link>
                    <Link
                      role="menuitem"
                      href="/match/demo#ask"
                      onClick={() => setAllMenuOpen(false)}
                      className="rounded px-2.5 py-1.5 hover:bg-[var(--color-surface-elevated)] text-[var(--color-text-primary)]"
                    >
                      Ask the Match
                    </Link>
                    <Link
                      role="menuitem"
                      href="/matches"
                      onClick={() => setAllMenuOpen(false)}
                      className="rounded px-2.5 py-1.5 hover:bg-[var(--color-surface-elevated)] text-[var(--color-primary)]"
                    >
                      All Cycles →
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileOpen && (
          <nav
            aria-label="Mobile navigation"
            className="border-b border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 shadow-md md:hidden"
          >
            <div className="flex flex-col gap-1">
              {NAV_LINKS.map((item) => {
                const active =
                  item.href === '/'
                    ? pathname === '/'
                    : pathname?.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`rounded-md px-3 py-2 text-sm font-medium ${
                      active
                        ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)] font-semibold'
                        : 'text-[var(--color-text-primary)] hover:bg-[var(--color-surface-elevated)]'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  startTour(0);
                }}
                className="mt-1 flex items-center gap-2 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-3 py-2 text-left text-sm font-semibold text-[var(--color-primary-text)] hover:bg-[var(--color-primary-soft)]"
              >
                <HelpCircle className="h-4 w-4" aria-hidden="true" />
                <span>Take a 5-Step Tour</span>
              </button>
              {user?.role === 'admin' && (
                <Link
                  href="/admin"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-md px-3 py-2 text-sm font-medium text-[var(--color-warning)] hover:bg-[var(--color-accent-soft)]"
                >
                  Admin Simulator Control
                </Link>
              )}
            </div>
          </nav>
        )}
      </header>

      {/* Mobile Sticky Bottom Navigation Bar */}
      <nav
        aria-label="Mobile bottom navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-[var(--color-border)] bg-[var(--color-surface)] shadow-[0_-2px_10px_rgba(0,0,0,0.06)] md:hidden"
      >
        <div className="grid grid-cols-5 text-[11px] font-medium">
          {[
            { href: '/', label: 'Home', icon: Home },
            { href: '/match/demo', label: 'Matches', icon: Activity },
            { href: '/matches', label: 'Cycles', icon: Calendar },
            { href: '/leaderboard', label: 'Leaders', icon: Trophy },
            { href: '/about', label: 'System', icon: Cpu },
          ].map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/'
                ? pathname === '/'
                : pathname?.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center py-2 transition ${
                  active
                    ? 'text-[var(--color-primary)] font-bold'
                    : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
                }`}
              >
                <Icon className="h-4 w-4 mb-0.5" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
