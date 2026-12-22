'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React, { useState } from 'react';
import { LogOut, Menu, Radio, Shield, User as UserIcon, X } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';

const NAV_LINKS = [
  { href: '/', label: 'Live Matches' },
  { href: '/match/demo', label: 'Match Centre' },
  { href: '/matches', label: 'Cycle Results' },
  { href: '/leaderboard', label: 'Leaderboard' },
  { href: '/about', label: 'Architecture' },
];

export function Navbar() {
  const pathname = usePathname();
  const { user, logout, ready } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 shadow-md">
      {/* Cricbuzz-inspired signature emerald top bar */}
      <div className="bg-[#009270] text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-6">
            <Link
              href="/"
              className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white rounded"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 text-white">
                <Radio className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>
                krikbuzz<span className="font-light text-emerald-100">.live</span>
              </span>
            </Link>

            <nav aria-label="Primary" className="hidden md:flex items-center gap-1 text-sm font-medium">
              {NAV_LINKS.map((item) => {
                const active =
                  item.href === '/'
                    ? pathname === '/'
                    : pathname?.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`rounded-md px-3 py-1.5 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                      active
                        ? 'bg-black/25 text-white font-semibold'
                        : 'text-emerald-50 hover:bg-black/15 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
              {user?.role === 'admin' && (
                <Link
                  href="/admin"
                  className={`flex items-center gap-1 rounded-md px-3 py-1.5 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                    pathname === '/admin'
                      ? 'bg-black/25 text-amber-200 font-semibold'
                      : 'text-amber-100 hover:bg-black/15'
                  }`}
                >
                  <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Admin</span>
                </Link>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            {!ready ? (
              <div className="h-8 w-24 animate-pulse rounded-md bg-white/20" />
            ) : user ? (
              <div className="flex items-center gap-2">
                <div className="hidden sm:flex items-center gap-2 rounded-full bg-black/25 px-3 py-1 text-xs">
                  <UserIcon className="h-3.5 w-3.5 text-emerald-200" aria-hidden="true" />
                  <span className="font-semibold text-white">{user.name}</span>
                  <span className="rounded bg-white/15 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-emerald-100">
                    {user.role}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={logout}
                  className="inline-flex items-center gap-1.5 rounded-md bg-black/25 px-3 py-1.5 text-xs font-semibold text-white hover:bg-black/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sign out</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  className="rounded-md px-3 py-1.5 text-xs sm:text-sm font-semibold text-white hover:bg-black/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  Sign in
                </Link>
                <Link
                  href="/signup"
                  className="rounded-md bg-slate-950 px-3 py-1.5 text-xs sm:text-sm font-semibold text-white hover:bg-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  Sign up
                </Link>
              </div>
            )}

            <button
              type="button"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((prev) => !prev)}
              className="inline-flex items-center justify-center rounded-md p-1.5 text-white hover:bg-black/20 md:hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 md:hidden"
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
                  className={`rounded-lg px-3 py-2 text-sm font-medium ${
                    active
                      ? 'bg-emerald-600/20 text-emerald-300'
                      : 'text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            {user?.role === 'admin' && (
              <Link
                href="/admin"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-amber-300 hover:bg-slate-800"
              >
                Admin Simulator Control
              </Link>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
