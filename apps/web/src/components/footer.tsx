'use client';

import Link from 'next/link';
import { useOnboarding } from '@/lib/onboarding-context';

export function Footer() {
  const { startTour } = useOnboarding();
  return (
    <footer className="mt-10 bg-[var(--color-secondary)] text-stone-300 pb-16 md:pb-0">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <Link href="/" className="inline-flex items-center gap-2 text-lg font-extrabold text-white">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[var(--color-primary)] text-white text-sm font-black">
                k
              </span>
              <span>
                krikbuzz<span className="font-normal text-[#f3d49a]">.live</span>
              </span>
            </Link>
            <p className="text-xs leading-relaxed text-stone-300">
              Real-time mobile-first cricket match centre with live ball-by-ball scores, over
              predictions, moderated fan chat, and AI match Q&amp;A.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#f3d49a]">
              Matches &amp; Scores
            </h3>
            <ul className="mt-3 space-y-2 text-xs">
              <li>
                <Link href="/" className="hover:text-white transition">
                  Live Matches Home
                </Link>
              </li>
              <li>
                <Link href="/match/demo" className="hover:text-white transition">
                  Demo Match Centre
                </Link>
              </li>
              <li>
                <Link href="/matches" className="hover:text-white transition">
                  Schedule &amp; Cycle Results
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#f3d49a]">
              Fan Zone &amp; AI
            </h3>
            <ul className="mt-3 space-y-2 text-xs">
              <li>
                <Link href="/match/demo#predict" className="hover:text-white transition">
                  Over Predictions
                </Link>
              </li>
              <li>
                <Link href="/leaderboard" className="hover:text-white transition">
                  Cycle Leaderboard
                </Link>
              </li>
              <li>
                <Link href="/match/demo#chat" className="hover:text-white transition">
                  Moderated Fan Chat
                </Link>
              </li>
              <li>
                <Link href="/match/demo#ask" className="hover:text-white transition">
                  Ask the Match (AI)
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#f3d49a]">
              Platform &amp; Account
            </h3>
            <ul className="mt-3 space-y-2 text-xs">
              <li>
                <Link href="/login" className="hover:text-white transition">
                  Sign In
                </Link>
              </li>
              <li>
                <Link href="/signup" className="hover:text-white transition">
                  Create Fan Account
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-white transition">
                  About &amp; Live Status
                </Link>
              </li>
              <li>
                <Link href="/admin" className="hover:text-white transition">
                  Admin Simulator Control
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => startTour(0)}
                  className="hover:text-white transition text-left"
                >
                  Take a 5-Step Tour
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-white/15 pt-6 text-xs text-stone-400">
          <p>Krikbuzz Live · Real-Time Cricket Match Centre</p>
          <p>Live Scores · Fast Updates · Mobile-First</p>
        </div>
      </div>
    </footer>
  );
}
