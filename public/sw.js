/* Tủ Sách Mộc Thư — Versioned Offline-First Service Worker (v30 four additional human recordings; retain existing MP3 cache) */
const CACHE_NAME = 'moc-thu-v50-tts-only-release-2026-12-static-csp1';
const AUDIO_CACHE_NAME = 'moc-thu-audio-v3-tts-only';
const MAX_AUDIO_CACHE_ENTRIES = 360;
const PRECACHE_URLS = ['/', '/index.html', '/favicon.svg', '/manifest.webmanifest', '/audio-credits.html'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== CACHE_NAME && k !== AUDIO_CACHE_NAME)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

async function trimAudioCache(cache) {
  const keys = await cache.keys();
  if (keys.length <= MAX_AUDIO_CACHE_ENTRIES) return;
  const excess = keys.length - MAX_AUDIO_CACHE_ENTRIES;
  for (let i = 0; i < excess; i++) {
    await cache.delete(keys[i]);
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Never cache authenticated API calls
  if (url.pathname.startsWith('/api/')) return;

  // Cache-first with bounded LRU cap for learned MP3 word audio (0ms offline replay!)
  if (url.pathname.startsWith('/audio/v1/')) {
    event.respondWith(
      caches.open(AUDIO_CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        const res = await fetch(req);
        if (res.ok) {
          cache.put(req, res.clone()).then(() => trimAudioCache(cache));
        }
        return res;
      }),
    );
    return;
  }

  // Versioned lesson corpora prefer network so recovery from stale/failed CDN payloads is immediate.
  // If genuinely offline, the versioned cached response remains usable; app validates its schema.
  if (url.pathname.startsWith('/data/') && url.searchParams.has('v')) {
    event.respondWith(caches.open(CACHE_NAME).then(async (cache) => {
      try {
        const res = await fetch(req);
        if (res.ok) await cache.put(req, res.clone());
        return res;
      } catch {
        return (await cache.match(req)) || new Response('', { status: 503, statusText: 'Offline' });
      }
    }));
    return;
  }
  // Stale-while-revalidate for language corpora JSON, images & hashed JS/CSS chunks
  if (url.pathname === '/audio-credits.html' || url.pathname.startsWith('/data/') || url.pathname.startsWith('/images/') || url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(req);
        const netPromise = fetch(req)
          .then((res) => {
            if (res.ok) cache.put(req, res.clone());
            return res;
          })
          .catch(() => cached);
        return cached || netPromise;
      }),
    );
    return;
  }

  // Network-first with offline fallback for navigation shell
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put('/index.html', copy));
          }
          return res;
        })
        .catch(() => caches.match('/index.html')),
    );
  }
});
