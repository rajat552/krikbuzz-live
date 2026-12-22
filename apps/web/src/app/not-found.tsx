import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md py-16 text-center space-y-4">
      <div className="text-5xl font-extrabold text-emerald-400">404</div>
      <h1 className="text-2xl font-bold text-white">Page not found</h1>
      <p className="text-sm text-slate-400">
        The match or page you requested could not be found.
      </p>
      <div className="flex justify-center gap-3 pt-2">
        <Link
          href="/"
          className="rounded-lg bg-[#009270] px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-600"
        >
          Live Matches
        </Link>
        <Link
          href="/match/demo"
          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-800"
        >
          Demo Match Centre
        </Link>
      </div>
    </div>
  );
}
