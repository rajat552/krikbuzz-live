'use client';

import { usePathname, useRouter } from 'next/navigation';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  ONBOARDING_STEPS,
  ONBOARDING_STORAGE_KEY,
  type OnboardingStepConfig,
} from './onboarding-steps';

interface PersistedOnboardingState {
  completed: boolean;
  dismissedPrompt: boolean;
  activeStep: number | null;
}

const DEFAULT_PERSISTED: PersistedOnboardingState = {
  completed: false,
  dismissedPrompt: false,
  activeStep: null,
};

interface OnboardingContextValue {
  ready: boolean;
  isOpen: boolean;
  showWelcomePrompt: boolean;
  showResumePrompt: boolean;
  showFinishedModal: boolean;
  stepIndex: number;
  totalSteps: number;
  currentStep: OnboardingStepConfig;
  targetMissing: boolean;
  startTour: (fromIndex?: number) => void;
  resumeTour: () => void;
  nextStep: () => void;
  prevStep: () => void;
  skipTour: () => void;
  finishTour: () => void;
  dismissWelcomePrompt: () => void;
  dismissFinishedModal: () => void;
  retryTargetLookup: () => void;
}

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

function readPersistedState(): PersistedOnboardingState {
  if (typeof window === 'undefined') return DEFAULT_PERSISTED;
  try {
    const raw = window.localStorage.getItem(ONBOARDING_STORAGE_KEY);
    if (!raw) return DEFAULT_PERSISTED;
    const parsed = JSON.parse(raw) as Partial<PersistedOnboardingState>;
    return {
      completed: Boolean(parsed.completed),
      dismissedPrompt: Boolean(parsed.dismissedPrompt),
      activeStep:
        typeof parsed.activeStep === 'number' &&
        parsed.activeStep >= 0 &&
        parsed.activeStep < ONBOARDING_STEPS.length
          ? parsed.activeStep
          : null,
    };
  } catch {
    return DEFAULT_PERSISTED;
  }
}

function writePersistedState(state: PersistedOnboardingState) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}

export function OnboardingProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [ready, setReady] = useState(false);
  const [persisted, setPersisted] = useState<PersistedOnboardingState>(DEFAULT_PERSISTED);
  const [isOpen, setIsOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [showResumePrompt, setShowResumePrompt] = useState(false);
  const [showFinishedModal, setShowFinishedModal] = useState(false);
  const [targetMissing, setTargetMissing] = useState(false);
  const [lookupNonce, setLookupNonce] = useState(0);
  const triggerElementRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const initial = readPersistedState();
    setPersisted(initial);
    if (initial.activeStep !== null) {
      setStepIndex(initial.activeStep);
      setShowResumePrompt(true);
    }
    setReady(true);
  }, []);

  const updatePersisted = useCallback((next: PersistedOnboardingState) => {
    setPersisted(next);
    writePersistedState(next);
  }, []);

  const restoreFocus = useCallback(() => {
    const el = triggerElementRef.current;
    if (el && typeof el.focus === 'function' && document.contains(el)) {
      requestAnimationFrame(() => el.focus());
    }
    triggerElementRef.current = null;
  }, []);

  const navigateForStep = useCallback(
    (index: number) => {
      const step = ONBOARDING_STEPS[index];
      if (!step) return;
      setTargetMissing(false);
      if (pathname !== step.route) {
        router.push(step.route);
      }
      if (typeof window !== 'undefined' && step.mobileTab) {
        window.dispatchEvent(
          new CustomEvent('krikbuzz:tour-step', { detail: { mobileTab: step.mobileTab } })
        );
      }
    },
    [pathname, router]
  );

  const startTour = useCallback(
    (fromIndex = 0) => {
      if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
        triggerElementRef.current = document.activeElement;
      }
      const clamped = Math.max(0, Math.min(ONBOARDING_STEPS.length - 1, fromIndex));
      setStepIndex(clamped);
      setIsOpen(true);
      setShowResumePrompt(false);
      setShowFinishedModal(false);
      updatePersisted({
        completed: persisted.completed,
        dismissedPrompt: true,
        activeStep: clamped,
      });
      navigateForStep(clamped);
    },
    [navigateForStep, persisted.completed, updatePersisted]
  );

  const resumeTour = useCallback(() => {
    startTour(stepIndex);
  }, [startTour, stepIndex]);

  const nextStep = useCallback(() => {
    if (stepIndex >= ONBOARDING_STEPS.length - 1) {
      setIsOpen(false);
      setShowFinishedModal(true);
      updatePersisted({
        completed: true,
        dismissedPrompt: true,
        activeStep: null,
      });
      return;
    }
    const nextIdx = stepIndex + 1;
    setStepIndex(nextIdx);
    updatePersisted({
      completed: persisted.completed,
      dismissedPrompt: true,
      activeStep: nextIdx,
    });
    navigateForStep(nextIdx);
  }, [navigateForStep, persisted.completed, stepIndex, updatePersisted]);

  const prevStep = useCallback(() => {
    if (stepIndex <= 0) return;
    const prevIdx = stepIndex - 1;
    setStepIndex(prevIdx);
    updatePersisted({
      completed: persisted.completed,
      dismissedPrompt: true,
      activeStep: prevIdx,
    });
    navigateForStep(prevIdx);
  }, [navigateForStep, persisted.completed, stepIndex, updatePersisted]);

  const skipTour = useCallback(() => {
    setIsOpen(false);
    setShowResumePrompt(false);
    setTargetMissing(false);
    updatePersisted({
      completed: persisted.completed,
      dismissedPrompt: true,
      activeStep: null,
    });
    restoreFocus();
  }, [persisted.completed, restoreFocus, updatePersisted]);

  const finishTour = useCallback(() => {
    setIsOpen(false);
    setShowResumePrompt(false);
    setShowFinishedModal(true);
    setTargetMissing(false);
    updatePersisted({
      completed: true,
      dismissedPrompt: true,
      activeStep: null,
    });
  }, [updatePersisted]);

  const dismissWelcomePrompt = useCallback(() => {
    setShowResumePrompt(false);
    updatePersisted({
      completed: persisted.completed,
      dismissedPrompt: true,
      activeStep: null,
    });
  }, [persisted.completed, updatePersisted]);

  const dismissFinishedModal = useCallback(() => {
    setShowFinishedModal(false);
    restoreFocus();
  }, [restoreFocus]);

  const retryTargetLookup = useCallback(() => {
    setTargetMissing(false);
    setLookupNonce((n) => n + 1);
    navigateForStep(stepIndex);
  }, [navigateForStep, stepIndex]);

  // Keep mobile tab synced whenever pathname reaches the step route
  useEffect(() => {
    if (!isOpen) return;
    const step = ONBOARDING_STEPS[stepIndex];
    if (!step) return;
    if (pathname === step.route && step.mobileTab && typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('krikbuzz:tour-step', { detail: { mobileTab: step.mobileTab } })
      );
    }
  }, [isOpen, pathname, stepIndex, lookupNonce]);

  const showWelcomePrompt =
    ready && !isOpen && !showResumePrompt && !showFinishedModal && !persisted.completed && !persisted.dismissedPrompt;

  return (
    <OnboardingContext.Provider
      value={{
        ready,
        isOpen,
        showWelcomePrompt,
        showResumePrompt: ready && !isOpen && showResumePrompt,
        showFinishedModal,
        stepIndex,
        totalSteps: ONBOARDING_STEPS.length,
        currentStep: ONBOARDING_STEPS[stepIndex] ?? ONBOARDING_STEPS[0],
        targetMissing,
        startTour,
        resumeTour,
        nextStep,
        prevStep,
        skipTour,
        finishTour,
        dismissWelcomePrompt,
        dismissFinishedModal,
        retryTargetLookup,
      }}
    >
      {children}
    </OnboardingContext.Provider>
  );
}

export function useOnboarding() {
  const ctx = useContext(OnboardingContext);
  if (!ctx) {
    throw new Error('useOnboarding must be used inside OnboardingProvider');
  }
  return ctx;
}
