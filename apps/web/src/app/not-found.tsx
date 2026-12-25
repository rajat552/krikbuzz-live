import type { Metadata } from 'next';
import Link from 'next/link';
import { Activity, Calendar, Cpu, Home, Trophy } from 'lucide-react';
import { GoBackButton } from '@/components/go-back-button';

export const metadata: Metadata = {
  title: '404 — Page Not Found | Krikbuzz Live',
  description: 'The requested page or match could not be found on Krikbuzz Live.',
};

const QUICK_DESTINATIONS = [
  {
    href: '/match/demo',
    label: 'Demo Match Centre',
    description: 'Live ball-by-ball, predictions & chat',
    icon: Activity,
  },
  {
    href: '/matches',
    label: 'Schedule & Cycles',
    description: 'Live status & completed match cycles',
    icon: Calendar,
  },
  {
    href: '/leaderboard',
    label: 'Stats & Leaderboard',
    description: 'Top run scorers, bowlers & fan points',
    icon: Trophy,
  },
  {
    href: '/about',
    label: 'System Architecture',
    description: 'Live scores, predictions & AI match Q&A',
    icon: Cpu,
  },
] as const;

export default function NotFound() {
  return (
    <section
      aria-labelledby="not-found-heading"
      className="mx-auto max-w-2xl py-8 sm:py-14"
    >
      <div className="overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] shadow-xs">
        {/* Top Scoreboard-Style Status Strip */}
        <div className="flex items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-secondary)] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white">
          <span className="flex items-center gap-2">
            <span className="inline-block h-2 w-2 rounded-full bg-[var(--color-accent)]" aria-hidden="true" />
            <span>Krikbuzz Live · Umpire Call</span>
          </span>
          <span className="rounded bg-[var(--color-primary)] px-2 py-0.5 text-[10px] font-extrabold text-white tabular-nums">
            HTTP 404
          </span>
        </div>

        {/* Main Content */}
        <div className="p-6 sm:p-10">
          <div className="flex flex-col items-center text-center">
            <div className="mb-5 flex items-center justify-center rounded-full border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] p-3">
              <img
                src="/krikbuzz-mascot.svg"
                alt=""
                width={88}
                height={88}
                className="h-20 w-20 sm:h-22 sm:w-22"
              />
            </div>

            <p className="text-5xl font-black tracking-tight tabular-nums text-[var(--color-primary-text)] sm:text-6xl">
              404
            </p>
            <h1
              id="not-found-heading"
              className="mt-2 text-2xl font-extrabold tracking-tight text-[var(--color-text-primary)] sm:text-3xl"
            >
              Page Not Found
            </h1>
            <p className="mt-2.5 max-w-md text-sm leading-relaxed text-[var(--color-text-secondary)]">
              That delivery sailed past the boundary. The page or match you requested does not exist or may have moved.
            </p>

            {/* Primary & Secondary Actions */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/"
                className="inline-flex items-center justify-center gap-2 rounded-md bg-[var(--color-primary)] px-5 py-2.5 text-sm font-bold text-white hover:bg-[var(--color-primary-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus-ring)] focus-visible:ring-offset-2 transition"
              >
                <Home className="h-4 w-4" aria-hidden="true" />
                <span>Back to Home</span>
              </Link>
              <GoBackButton />
            </div>
          </div>

          {/* Useful Navigation Links */}
          <div className="mt-8 border-t border-[var(--color-border)] pt-6">
            <h2 className="text-center text-xs font-extrabold uppercase tracking-wider text-[var(--color-text-muted)]">
              Jump to a live section
            </h2>
            <nav
              aria-label="Helpful destinations"
              className="mt-4 grid gap-3 sm:grid-cols-2"
            >
              {QUICK_DESTINATIONS.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="group flex items-start gap-3 rounded-md border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-3.5 hover:border-[var(--color-primary)] hover:bg-[var(--color-primary-soft)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus-ring)] transition"
                  >
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-primary-text)] group-hover:bg-[var(--color-primary)] group-hover:text-white transition">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-bold text-[var(--color-text-primary)]">
                        {item.label}
                      </span>
                      <span className="block text-xs text-[var(--color-text-secondary)]">
                        {item.description}
                      </span>
                    </span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      </div>
    </section>
  );
}
