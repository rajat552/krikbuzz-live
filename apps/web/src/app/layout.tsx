import type { Metadata, Viewport } from 'next';
import React from 'react';
import { Footer } from '@/components/footer';
import { Navbar } from '@/components/navbar';
import { Providers } from '@/components/providers';
import './globals.css';

export const metadata: Metadata = {
  title: 'Krikbuzz Live — Real-Time Cricket Match Centre',
  description:
    'Mobile-first real-time cricket match centre with sequenced ball feed, reconnect replay, over predictions, moderated fan chat, and grounded AI Q&A.',
  manifest: '/manifest.webmanifest',
};

export const viewport: Viewport = {
  themeColor: '#8b1e24',
};

const THEME_INIT_SCRIPT = `(function(){try{var k='krikbuzz_theme';var s=localStorage.getItem(k);var m=(s==='dark'||s==='light')?s:(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');document.documentElement.dataset.theme=m;document.documentElement.style.colorScheme=m;}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-screen flex-col bg-[var(--color-background)] text-[var(--color-text-primary)]">
        <Providers>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-[var(--color-primary)] focus:px-3 focus:py-2 focus:text-white"
          >
            Skip to main content
          </a>
          <Navbar />
          <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-3 py-4 sm:px-6 sm:py-5">
            {children}
          </main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
