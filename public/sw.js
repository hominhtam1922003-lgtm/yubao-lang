/* Tủ Sách Mộc Thư — Versioned Offline-First Service Worker (v30 four additional human recordings; retain existing MP3 cache) */
const CACHE_NAME = 'moc-thu-v57-tts-only-release-2026-12-completion-transaction';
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

function offlineResponse() {
  return new Response('', { status: 503, statusText: 'Offline' });
}

function isFullAudioResponse(response) {
  return response?.status === 200 && !response.headers.has('Content-Range');
}

async function cachedAudioRange(request, cached) {
  const range = request.headers.get('Range');
  if (!range || !isFullAudioResponse(cached) || request.headers.has('If-Range')) return null;
  // Fetch exposes decoded bytes. Do not manufacture offsets for an encoded representation.
  const encoding = cached.headers.get('Content-Encoding');
  if (encoding && encoding.toLowerCase() !== 'identity') return null;
  if (cached.type === 'opaque' || cached.type === 'opaqueredirect') return null;
  const match = /^bytes=(\d*)-(\d*)$/i.exec(range.trim());
  if (!match || (!match[1] && !match[2])) return null;
  const bytes = await cached.arrayBuffer();
  const size = bytes.byteLength;
  if (!size) return null;
  const first = match[1] ? Number(match[1]) : null;
  const last = match[2] ? Number(match[2]) : null;
  if ((first !== null && !Number.isSafeInteger(first)) || (last !== null && !Number.isSafeInteger(last))) return null;
  const start = first === null ? Math.max(0, size - last) : first;
  const end = first === null || last === null ? size - 1 : Math.min(last, size - 1);
  if (start >= size || start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  const headers = new Headers();
  const type = cached.headers.get('Content-Type');
  if (type) headers.set('Content-Type', type);
  headers.set('Accept-Ranges', 'bytes');
  headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
  headers.set('Content-Length', String(end - start + 1));
  return new Response(bytes.slice(start, end + 1), { status: 206, headers });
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
      (async () => {
        const range = req.headers.has('Range');
        const cache = await caches.open(AUDIO_CACHE_NAME).catch(() => null);
        const cached = cache ? await cache.match(req).catch(() => null) : null;
        if (isFullAudioResponse(cached) && !range) return cached;
        if (isFullAudioResponse(cached) && range) {
          // Cache only complete files; synthesize the requested byte range from their exact bytes.
          const partial = await cachedAudioRange(req, cached).catch(() => null);
          if (partial) return partial;
        }
        try {
          const res = await fetch(req);
          if (cache && !range && isFullAudioResponse(res)) {
            // A quota/Cache API failure must not discard a valid network response.
            await cache.put(req, res.clone()).then(() => trimAudioCache(cache)).catch(() => {});
          }
          return res;
        } catch {
          return offlineResponse();
        }
      })(),
    );
    return;
  }

  // Versioned lesson corpora prefer network so recovery from stale/failed CDN payloads is immediate.
  // If genuinely offline, the versioned cached response remains usable; app validates its schema.
  if (url.pathname.startsWith('/data/') && url.searchParams.has('v')) {
    event.respondWith(caches.open(CACHE_NAME).then(async (cache) => {
      try {
        const res = await fetch(req);
        if (res.status === 200) await cache.put(req, res.clone()).catch(() => {});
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
            if (res.status === 200) cache.put(req, res.clone()).catch(() => {});
            return res;
          })
          .catch(() => cached || new Response('', { status: 503, statusText: 'Offline' }));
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
            caches.open(CACHE_NAME).then((c) => c.put('/index.html', copy)).catch(() => {});
          }
          return res;
        })
        .catch(async () => {
          const cachedShell = await caches.match('/index.html');
          return (
            cachedShell ||
            new Response('Đang ngoại tuyến — kết nối mạng rồi tải lại trang.', {
              status: 503,
              headers: { 'Content-Type': 'text/plain; charset=utf-8' },
            })
          );
        }),
    );
  }
});
