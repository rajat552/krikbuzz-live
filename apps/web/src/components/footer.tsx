import Link from 'next/link';
import { Radio } from 'lucide-react';

export function Footer() {
  return (
    <footer className="mt-16 border-t border-[var(--border-subtle)] bg-[#0b101b] text-slate-400">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <Link href="/" className="inline-flex items-center gap-2 text-base font-bold text-white">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#009270] text-white">
                <Radio className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>
                krikbuzz<span className="font-light text-emerald-400">.live</span>
              </span>
            </Link>
            <p className="text-xs leading-relaxed text-slate-400">
              Mobile-first real-time cricket match centre with PostgreSQL-backed delivery sequencing,
              ordered WebSocket replay, over predictions, moderated fan chat, and grounded AI Q&amp;A.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
              Matches &amp; Scores
            </h3>
            <ul className="mt-3 space-y-2 text-xs">
              <li>
                <Link href="/" className="hover:text-emerald-400 transition">
                  Live Matches Home
                </Link>
              </li>
              <li>
                <Link href="/match/demo" className="hover:text-emerald-400 transition">
                  Demo Match Centre
                </Link>
              </li>
              <li>
                <Link href="/matches" className="hover:text-emerald-400 transition">
                  Schedule &amp; Cycle Results
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
              Fan Zone &amp; AI
            </h3>
            <ul className="mt-3 space-y-2 text-xs">
              <li>
                <Link href="/match/demo#predict" className="hover:text-emerald-400 transition">
                  Over Predictions
                </Link>
              </li>
              <li>
                <Link href="/leaderboard" className="hover:text-emerald-400 transition">
                  Cycle Leaderboard
                </Link>
              </li>
              <li>
                <Link href="/match/demo#chat" className="hover:text-emerald-400 transition">
                  Moderated Fan Chat
                </Link>
              </li>
              <li>
                <Link href="/match/demo#ask" className="hover:text-emerald-400 transition">
                  Ask the Match (AI)
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
              Platform &amp; Account
            </h3>
            <ul className="mt-3 space-y-2 text-xs">
              <li>
                <Link href="/login" className="hover:text-emerald-400 transition">
                  Sign In
                </Link>
              </li>
              <li>
                <Link href="/signup" className="hover:text-emerald-400 transition">
                  Create Fan Account
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-emerald-400 transition">
                  System Architecture &amp; Health
                </Link>
              </li>
              <li>
                <Link href="/admin" className="hover:text-emerald-400 transition">
                  Admin Simulator Control
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-6 text-xs text-slate-500">
          <p>Krikbuzz Live · Real-Time Cricket Broadcast Engine</p>
          <p>Raw WebSocket /ws · PostgreSQL 18 · Next.js 15</p>
        </div>
      </div>
    </footer>
  );
}
