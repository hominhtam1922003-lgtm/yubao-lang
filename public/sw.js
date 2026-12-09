const CACHE_NAME = 'yubao-lang-v12';
const STROKES_CACHE = 'yubao-lang-strokes-v12';
const AUDIO_CACHE = 'yubao-lang-audio-v3';
const ACTIVE_CACHES = new Set([CACHE_NAME, STROKES_CACHE, AUDIO_CACHE]);
const MAX_AUDIO_CACHE_ENTRIES = 600;

async function trimCache(cacheName, maxEntries) {
  try {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    if (keys.length <= maxEntries) return;
    const excess = keys.length - maxEntries;
    await Promise.all(keys.slice(0, excess).map((req) => cache.delete(req)));
  } catch {
    // ignore cache trim errors
  }
}

self.addEventListener('install', (event) => {
  // YL-119: Đệm sẵn khung ứng dụng cốt lõi để mở lại vẫn chạy offline khi GitHub Pages/CDN sập
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(['./', './index.html']).catch(() => {}))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => !ACTIVE_CACHES.has(k)).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

// YL-118: Khi client phát hiện lệch bản phát hành nguyên tử, cho phép xóa sạch mọi cache SW trước khi nạp lại trọn bộ
self.addEventListener('message', (event) => {
  if (event?.data?.type === 'YUBAO_ATOMIC_PURGE') {
    event.waitUntil(
      caches
        .keys()
        .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
        .then(() => self.skipWaiting()),
    );
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // YL-040: Metadata phát hành & sw.js luôn đi thẳng mạng (no-store), không bao giờ lưu vào CACHE_NAME
  if (
    url.pathname.endsWith('/release-meta.json') ||
    url.pathname.endsWith('/release-manifest.json') ||
    url.pathname.endsWith('/sw.js')
  ) {
    event.respondWith(fetch(req, { cache: 'no-store' }));
    return;
  }

  // Dữ liệu nét chữ dùng URL không gắn hash (<ký tự>.json): network-first (no-cache) để bản sửa tới máy ngay lập tức,
  // rơi về STROKES_CACHE khi mất mạng HOẶC CDN trả 5xx/429 (YL-119); không bao giờ cache phản hồi lỗi hoặc không phải JSON.
  if (url.pathname.includes('/strokes/')) {
    event.respondWith(
      fetch(req, { cache: 'no-cache' })
        .then((res) => {
          const ct = res.headers.get('content-type') || '';
          if (res.ok && ct.includes('json')) {
            const copy = res.clone();
            caches.open(STROKES_CACHE).then((c) => c.put(req, copy));
            return res;
          }
          if (res.status >= 500 || res.status === 429) {
            return caches.open(STROKES_CACHE).then((c) => c.match(req).then((hit) => hit || res));
          }
          return res;
        })
        .catch(() => caches.open(STROKES_CACHE).then((c) => c.match(req))),
    );
    return;
  }

  // YL-118: Chỉ file audio đã băm nội dung (<hash>.mp3) mới dùng cache-first trong AUDIO_CACHE.
  // Riêng `/audio/.../manifest.json` KHÔNG bao giờ bị kẹt trong AUDIO_CACHE — đi network-first ở nhánh dưới cùng CACHE_NAME.
  if (url.pathname.includes('/audio/') && url.pathname.endsWith('.mp3')) {
    event.respondWith(
      caches.open(AUDIO_CACHE).then((cache) =>
        cache.match(req).then(
          (hit) =>
            hit ||
            fetch(req).then((res) => {
              if (res.ok && res.status === 200) {
                cache.put(req, res.clone()).then(() => trimCache(AUDIO_CACHE, MAX_AUDIO_CACHE_ENTRIES));
              }
              return res;
            }),
        ),
      ),
    );
    return;
  }

  // YL-119: Khi CDN/GitHub Pages trả 5xx/429 hoặc mất mạng -> tự động phục vụ bản đệm CACHE_NAME để học tiếp offline
  event.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then((res) => {
        if (
          res.ok &&
          (url.pathname.endsWith('.ybc') ||
            url.pathname.endsWith('.json') ||
            url.pathname.endsWith('.js') ||
            url.pathname.endsWith('.css') ||
            req.mode === 'navigate' ||
            url.pathname.endsWith('/index.html'))
        ) {
          caches.open(CACHE_NAME).then((c) => c.put(req, res.clone()));
          return res;
        }
        if (res.status >= 500 || res.status === 429) {
          return caches.match(req).then((hit) => hit || res);
        }
        return res;
      })
      .catch(() => caches.match(req)),
  );
});
