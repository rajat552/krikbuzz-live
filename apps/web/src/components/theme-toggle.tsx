'use client';

import { Moon, Sun } from 'lucide-react';
import { useTheme } from '@/lib/theme-context';

export function ThemeToggle() {
  const { theme, toggleTheme, mounted } = useTheme();
  const isDark = mounted && theme === 'dark';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Dark mode (click for light)' : 'Light mode (click for dark)'}
      onClick={toggleTheme}
      className={`relative inline-flex h-7 w-13 shrink-0 cursor-pointer items-center rounded-full border p-0.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--color-primary)] ${
        isDark
          ? 'border-amber-300/40 bg-[#14161b] hover:bg-[#1e2128]'
          : 'border-white/30 bg-black/20 hover:bg-black/30'
      }`}
    >
      <span className="sr-only">{isDark ? 'Dark mode on' : 'Light mode on'}</span>
      {/* Track Icons */}
      <span className="flex w-full items-center justify-between px-1.5" aria-hidden="true">
        <Sun className={`h-3 w-3 transition-opacity ${isDark ? 'text-stone-400 opacity-50' : 'text-amber-200 opacity-100'}`} />
        <Moon className={`h-3 w-3 transition-opacity ${isDark ? 'text-amber-300 opacity-100' : 'text-white/60 opacity-60'}`} />
      </span>
      {/* Sliding Thumb */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute left-0.5 inline-flex h-5.5 w-5.5 items-center justify-center rounded-full bg-white shadow-sm transition-transform duration-200 ${
          isDark ? 'translate-x-6 text-[#14161b]' : 'translate-x-0 text-[var(--color-primary)]'
        }`}
      >
        {isDark ? <Moon className="h-3 w-3" /> : <Sun className="h-3 w-3" />}
      </span>
    </button>
  );
}
