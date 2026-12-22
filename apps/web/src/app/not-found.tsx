import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md py-14 text-center">
      <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-8 shadow-xs space-y-4">
        <div className="text-5xl font-extrabold text-[var(--color-primary)]">404</div>
        <h1 className="text-2xl font-extrabold text-[var(--color-text-primary)]">Page not found</h1>
        <p className="text-sm text-[var(--color-text-secondary)]">
          The match or page you requested could not be found.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Link
            href="/"
            className="rounded-md bg-[var(--color-primary)] px-4 py-2 text-sm font-bold text-white hover:bg-[var(--color-primary-hover)]"
          >
            Live Matches
          </Link>
          <Link
            href="/match/demo"
            className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface-elevated)] px-4 py-2 text-sm font-bold text-[var(--color-text-primary)] hover:bg-[var(--color-surface-muted)]"
          >
            Demo Match Centre
          </Link>
        </div>
      </div>
    </div>
  );
}
