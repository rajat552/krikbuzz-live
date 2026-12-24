const CACHE_NAME = 'krikbuzz-offline-v3';
const SHELL_URLS = ['/', '/match/demo', '/matches', '/leaderboard', '/about'];
const PUBLIC_API_CACHE_PATHS = [
  '/api/matches',
  '/api/matches/demo',
  '/api/matches/demo/scorecard',
  '/api/matches/demo/player-stats',
  '/api/matches/demo/leaderboard',
  '/api/matches/demo/commentaries',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_URLS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.pathname.startsWith('/ws')) return;

  // Network-first with cache fallback for public match/scorecard snapshots only (never auth/private endpoints)
  const isPublicMatchApi = PUBLIC_API_CACHE_PATHS.some((p) => url.pathname === p);
  if (url.pathname.startsWith('/api/')) {
    if (!isPublicMatchApi) return;
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          if (res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return res;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res.ok && url.origin === self.location.origin) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
