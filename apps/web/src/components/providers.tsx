'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React, { useState } from 'react';
import { AuthProvider } from '@/lib/auth-context';
import { OnboardingProvider } from '@/lib/onboarding-context';
import { PinnedScoreProvider } from '@/lib/pinned-score-context';
import { ThemeProvider } from '@/lib/theme-context';
import { OnboardingTour } from '@/components/onboarding-tour';
import { PinnedScoreBanner } from '@/components/pinned-score-banner';

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 5_000,
            retry: 1,
          },
        },
      })
  );

  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <PinnedScoreProvider>
            <OnboardingProvider>
              {children}
              <PinnedScoreBanner />
              <OnboardingTour />
            </OnboardingProvider>
          </PinnedScoreProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
