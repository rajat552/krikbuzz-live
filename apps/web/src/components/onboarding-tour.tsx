'use client';

import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Compass,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { useOnboarding } from '@/lib/onboarding-context';

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function OnboardingTour() {
  const router = useRouter();
  const pathname = usePathname();
  const {
    isOpen,
    showWelcomePrompt,
    showResumePrompt,
    showFinishedModal,
    stepIndex,
    totalSteps,
    currentStep,
    startTour,
    resumeTour,
    nextStep,
    prevStep,
    skipTour,
    finishTour,
    dismissWelcomePrompt,
    dismissFinishedModal,
    retryTargetLookup,
  } = useOnboarding();

  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const [lookupFailed, setLookupFailed] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const cardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const checkViewport = () => setIsMobile(window.innerWidth < 768);
    checkViewport();
    window.addEventListener('resize', checkViewport);
    return () => window.removeEventListener('resize', checkViewport);
  }, []);

  // Escape key closes active tour or modals
  useEffect(() => {
    if (!isOpen && !showFinishedModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isOpen) skipTour();
        else if (showFinishedModal) dismissFinishedModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dismissFinishedModal, isOpen, showFinishedModal, skipTour]);

  // Focus tour dialog when opened or step changes
  useEffect(() => {
    if (isOpen && cardRef.current) {
      cardRef.current.focus({ preventScroll: true });
    }
  }, [isOpen, stepIndex]);

  // Locate, scroll to, and track spotlight target across route/tab transitions
  useEffect(() => {
    if (!isOpen) {
      setTargetRect(null);
      setLookupFailed(false);
      return;
    }

    let cancelled = false;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let timeoutTimer: ReturnType<typeof setTimeout> | null = null;
    let scrolledIntoView = false;

    const findElement = (): HTMLElement | null => {
      const primary = document.querySelector(currentStep.targetSelector);
      if (primary instanceof HTMLElement && primary.getBoundingClientRect().height > 0) {
        return primary;
      }
      if (currentStep.fallbackSelector) {
        const fallback = document.querySelector(currentStep.fallbackSelector);
        if (fallback instanceof HTMLElement && fallback.getBoundingClientRect().height > 0) {
          return fallback;
        }
      }
      return null;
    };

    const syncRect = () => {
      if (cancelled) return;
      const el = findElement();
      if (!el) return;
      setLookupFailed(false);
      if (!scrolledIntoView) {
        scrolledIntoView = true;
        const prefersReduced =
          typeof window !== 'undefined' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const mobileViewport = window.innerWidth < 768;
        if (mobileViewport) {
          const y = window.scrollY + el.getBoundingClientRect().top - 60;
          window.scrollTo({
            top: Math.max(0, y),
            behavior: prefersReduced ? 'auto' : 'smooth',
          });
        } else {
          el.scrollIntoView({
            behavior: prefersReduced ? 'auto' : 'smooth',
            block: 'center',
          });
        }
      }
      const r = el.getBoundingClientRect();
      const mobileViewport = window.innerWidth < 768;
      const top = Math.max(mobileViewport ? 52 : 8, r.top - 6);
      const maxH = mobileViewport ? Math.max(96, window.innerHeight * 0.45 - top) : r.height + 12;
      setTargetRect({
        top,
        left: Math.max(8, r.left - 6),
        width: Math.min(window.innerWidth - 16, r.width + 12),
        height: mobileViewport ? Math.min(r.height + 12, maxH) : r.height + 12,
      });
    };

    setTargetRect(null);
    setLookupFailed(false);
    syncRect();

    pollTimer = setInterval(syncRect, 180);
    timeoutTimer = setTimeout(() => {
      if (!cancelled && !findElement()) {
        setLookupFailed(true);
      }
    }, 4500);

    window.addEventListener('scroll', syncRect, true);
    window.addEventListener('resize', syncRect);

    return () => {
      cancelled = true;
      if (pollTimer) clearInterval(pollTimer);
      if (timeoutTimer) clearTimeout(timeoutTimer);
      window.removeEventListener('scroll', syncRect, true);
      window.removeEventListener('resize', syncRect);
    };
  }, [currentStep, isOpen, pathname]);

  // 1. First-visit non-blocking Welcome Prompt
  if (showWelcomePrompt) {
    return (
      <aside
        aria-label="Welcome onboarding prompt"
        className="fixed bottom-16 right-4 z-[65] w-[calc(100vw-2rem)] max-w-sm rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-4 shadow-xl md:bottom-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary-soft)] text-[var(--color-primary-text)]">
              <Compass className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-extrabold text-[var(--color-text-primary)]">
                New to Krikbuzz Live?
              </h2>
              <p className="text-xs text-[var(--color-text-secondary)]">
                Take a 2-minute, 5-step tour of live scores, predictions, and AI Q&amp;A.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={dismissWelcomePrompt}
            aria-label="Dismiss welcome prompt"
            className="rounded p-1 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-elevated)] hover:text-[var(--color-text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-3.5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => startTour(0)}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded bg-[var(--color-primary)] px-3 py-2 text-xs font-bold text-white hover:bg-[var(--color-primary-hover)] transition"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Take a Quick Tour</span>
          </button>
          <button
            type="button"
            onClick={dismissWelcomePrompt}
            className="inline-flex items-center justify-center rounded border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-3 py-2 text-xs font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition"
          >
            Explore on My Own
          </button>
        </div>
      </aside>
    );
  }

  // 2. Midway-reload Resume Prompt
  if (showResumePrompt) {
    return (
      <aside
        aria-label="Resume onboarding tour"
        className="fixed bottom-16 right-4 z-[65] w-[calc(100vw-2rem)] max-w-sm rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-4 shadow-xl md:bottom-5"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-[var(--color-text-primary)]">
              Resume your Krikbuzz Tour?
            </h2>
            <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
              You left off at Step {stepIndex + 1} of {totalSteps}: {currentStep.title}.
            </p>
          </div>
          <button
            type="button"
            onClick={dismissWelcomePrompt}
            aria-label="Dismiss resume prompt"
            className="rounded p-1 text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={resumeTour}
            className="rounded bg-[var(--color-primary)] px-3 py-1.5 text-xs font-bold text-white hover:bg-[var(--color-primary-hover)]"
          >
            Resume Step {stepIndex + 1}
          </button>
          <button
            type="button"
            onClick={() => startTour(0)}
            className="rounded border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--color-text-secondary)]"
          >
            Restart
          </button>
          <button
            type="button"
            onClick={dismissWelcomePrompt}
            className="px-2 py-1.5 text-xs font-medium text-[var(--color-text-muted)] hover:underline"
          >
            Dismiss
          </button>
        </div>
      </aside>
    );
  }

  // 3. Completion Modal
  if (showFinishedModal) {
    return (
      <div
        className="fixed inset-0 z-[75] flex items-center justify-center bg-black/55 p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-complete-title"
      >
        <div className="w-full max-w-md rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-5 shadow-2xl">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 id="tour-complete-title" className="text-base font-extrabold text-[var(--color-text-primary)]">
                Tour Complete!
              </h2>
            </div>
            <button
              type="button"
              onClick={dismissFinishedModal}
              aria-label="Close completion dialog"
              className="rounded p-1 text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-[var(--color-text-secondary)]">
            You&apos;re all set! Explore the match, follow every delivery, make predictions and
            enjoy the game with Krikbuzz Live.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={dismissFinishedModal}
              className="rounded border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                dismissFinishedModal();
                router.push('/match/demo');
              }}
              className="inline-flex items-center gap-1.5 rounded bg-[var(--color-primary)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--color-primary-hover)]"
            >
              <span>Explore Live Match</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!isOpen) return null;

  const isLastStep = stepIndex === totalSteps - 1;
  const progressPct = ((stepIndex + 1) / totalSteps) * 100;

  // Compute smart desktop card position around spotlight target
  const desktopCardStyle: React.CSSProperties = (() => {
    if (isMobile || !targetRect) {
      return {};
    }
    const cardW = 390;
    const estH = Math.min(440, cardRef.current?.offsetHeight || 430);
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;

    const spaceBelow = vh - (targetRect.top + targetRect.height);
    const spaceAbove = targetRect.top;

    let top = targetRect.top + targetRect.height + 14;
    if (spaceBelow < estH + 16 && spaceAbove > estH + 16) {
      top = Math.max(16, targetRect.top - estH - 14);
    } else if (top + estH > vh - 16) {
      top = Math.max(16, vh - estH - 16);
    }

    const left = Math.max(16, Math.min(vw - cardW - 16, targetRect.left));
    return { top, left, width: cardW };
  })();

  return (
    <>
      {/* Backdrop & Spotlight (Desktop and Mobile) */}
      {targetRect ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-[60] rounded-lg border-2 border-dashed border-[var(--color-accent)] ring-2 ring-white/90 transition-all duration-200 motion-reduce:transition-none"
          style={{
            top: targetRect.top,
            left: targetRect.left,
            width: targetRect.width,
            height: targetRect.height,
            boxShadow: '0 0 0 9999px rgba(15, 12, 11, 0.58)',
          }}
        />
      ) : (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[60] bg-black/55"
        />
      )}

      {/* Tour Card: Desktop Smart Popover / Compact Mobile Bottom Sheet */}
      <div
        ref={cardRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="false"
        aria-labelledby="onboarding-step-title"
        aria-describedby="onboarding-step-desc"
        style={!isMobile && targetRect ? desktopCardStyle : undefined}
        className={`fixed z-[70] flex flex-col rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-3.5 sm:p-5 shadow-2xl focus:outline-none ${
          isMobile
            ? 'inset-x-2.5 bottom-16 max-h-[46vh]'
            : !targetRect
              ? 'left-1/2 top-1/2 w-[calc(100vw-2rem)] max-w-md max-h-[calc(100vh-2rem)] -translate-x-1/2 -translate-y-1/2'
              : 'max-h-[calc(100vh-2rem)]'
        }`}
      >
        {/* Top Bar: Step Badge + Progress + Close */}
        <div className="flex shrink-0 items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[var(--color-primary-soft)] px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--color-primary-text)]">
              {currentStep.badge}
            </span>
            <span aria-live="polite" className="text-[11px] font-bold tabular-nums text-[var(--color-text-muted)]">
              0{stepIndex + 1} / 0{totalSteps}
            </span>
          </div>
          <button
            type="button"
            onClick={skipTour}
            aria-label="Close tour"
            className="rounded p-1 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-elevated)] hover:text-[var(--color-text-primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Progress Bar */}
        <div className="mt-2.5 h-1.5 w-full shrink-0 overflow-hidden rounded-full bg-[var(--color-surface-elevated)]">
          <div
            className="h-full rounded-full bg-[var(--color-primary)] transition-all duration-300 motion-reduce:transition-none"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Scrollable Title & Explanation */}
        <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
        <h2
          id="onboarding-step-title"
          className="mt-3 text-base font-extrabold text-[var(--color-text-primary)]"
        >
          {currentStep.title}
        </h2>
        <p
          id="onboarding-step-desc"
          className="mt-1.5 text-xs leading-relaxed text-[var(--color-text-secondary)]"
        >
          {currentStep.summary}
        </p>

        <ul className="mt-2.5 space-y-1.5 text-xs text-[var(--color-text-primary)]">
          {currentStep.bullets.map((b, i) => (
            <li key={i} className="flex items-start gap-2">
              <span
                aria-hidden="true"
                className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--color-primary)]"
              />
              <span>{b}</span>
            </li>
          ))}
        </ul>

        {currentStep.techNote && (
          <p className="mt-2.5 rounded border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-2.5 py-2 text-[11px] leading-relaxed text-[var(--color-text-secondary)]">
            {currentStep.techNote}
          </p>
        )}

        {/* Recovery state if target took too long or route failed */}
        {lookupFailed && (
          <div className="mt-2.5 flex items-center justify-between gap-2 rounded border border-[var(--color-warning-border)] bg-[var(--color-warning-soft)] px-2.5 py-2 text-[11px] text-[var(--color-warning)]">
            <span>Section is still loading. You can retry or continue.</span>
            <button
              type="button"
              onClick={retryTargetLookup}
              className="inline-flex shrink-0 items-center gap-1 font-bold underline"
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        )}
        </div>

        {/* Sticky Navigation Controls */}
        <div className="mt-3 flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)] pt-2.5">
          <button
            type="button"
            onClick={skipTour}
            className="text-xs font-semibold text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] rounded px-1 py-1"
          >
            Skip Tour
          </button>

          <div className="flex items-center gap-2">
            {stepIndex > 0 && (
              <button
                type="button"
                onClick={prevStep}
                className="inline-flex items-center gap-1 rounded border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--color-text-primary)] hover:bg-[var(--color-surface-muted)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Back</span>
              </button>
            )}
            <button
              type="button"
              onClick={isLastStep ? finishTour : nextStep}
              className="inline-flex items-center gap-1.5 rounded bg-[var(--color-primary)] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[var(--color-primary-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
            >
              <span>{isLastStep ? 'Finish Tour' : 'Next'}</span>
              {!isLastStep && <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
