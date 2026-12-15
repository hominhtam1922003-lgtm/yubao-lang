const CACHE_NAME = 'yubao-lang-v18';
const STROKES_CACHE = 'yubao-lang-strokes-v18';
const AUDIO_CACHE = 'yubao-lang-audio-v6';
const ACTIVE_CACHES = new Set([CACHE_NAME, STROKES_CACHE, AUDIO_CACHE]);
const TRUSTED_AUDIO_CDN_ORIGINS = new Set([
  'https://pub-f60deff3353b453b89413d9d226392b1.r2.dev',
  'https://audio.yubao.online',
]);

// Đồng bộ cứng với `CACHE_BUDGET_CONFIG` trong `src/config/releaseVersion.ts` (DT2-019)
const CACHE_BUDGET = {
  audio: { maxEntries: 250, maxBytes: 15 * 1024 * 1024 },
  strokes: { maxEntries: 180, maxBytes: 4 * 1024 * 1024 },
  shell: { maxEntries: 120, maxBytes: 12 * 1024 * 1024 },
};

async function estimateCachedResponseBytes(res) {
  if (!res) return 0;
  try {
    const cl = res.headers && typeof res.headers.get === 'function' ? res.headers.get('content-length') : null;
    if (cl) {
      const n = Number(cl);
      if (Number.isFinite(n) && n > 0) return n;
    }
  } catch {
    // Fallback ước lượng bảo thủ an toàn (không bao giờ gọi arrayBuffer() toàn cache gây khựng GC trên iPad)
  }
  return 24 * 1024;
}

const lastTouchAt = new Map();
const lastTrimAt = new Map();
const TOUCH_THROTTLE_MS = 60_000;
const TRIM_THROTTLE_MS = 20_000;

async function touchCacheEntry(cache, req, hit) {
  try {
    if (!hit || typeof hit.clone !== 'function') return;
    const key = typeof req === 'string' ? req : req?.url || '';
    const now = Date.now();
    if (key && now - (lastTouchAt.get(key) || 0) < TOUCH_THROTTLE_MS) return;
    if (key) {
      lastTouchAt.set(key, now);
      if (lastTouchAt.size > 400) lastTouchAt.clear();
    }
    const copy = hit.clone();
    await cache.delete(req);
    await cache.put(req, copy);
  } catch {
    // ignore LRU touch errors
  }
}

async function trimCacheLru(cacheName, budget, force = false) {
  try {
    const now = Date.now();
    if (!force && now - (lastTrimAt.get(cacheName) || 0) < TRIM_THROTTLE_MS) return;
    lastTrimAt.set(cacheName, now);
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    if (!Array.isArray(keys) || keys.length === 0) return;
    if (!force && keys.length <= Math.floor(budget.maxEntries * 0.85)) return;
    const sizes = [];
    let totalBytes = 0;
    for (const req of keys) {
      const res = await cache.match(req);
      const sz = await estimateCachedResponseBytes(res);
      sizes.push(sz);
      totalBytes += sz;
    }
    let remaining = keys.length;
    let i = 0;
    while (i < keys.length && (remaining > budget.maxEntries || totalBytes > budget.maxBytes)) {
      await cache.delete(keys[i]);
      remaining -= 1;
      totalBytes = Math.max(0, totalBytes - sizes[i]);
      i += 1;
    }
  } catch {
    // ignore cache trim errors; không bao giờ chạm IndexedDB tiến độ
  }
}

self.addEventListener('install', (event) => {
  // YL-119 + Cập nhật nóng (PHẦN 6): Đệm sẵn khung ứng dụng cốt lõi.
  // Không ép skipWaiting() khi đã có phiên cũ đang chạy (để người học không bị giật tải lại giữa bài);
  // bản mới chờ ở trạng thái `waiting` và áp ngay khi người dùng bấm thanh thông báo (`YUBAO_SKIP_WAITING`).
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(['./', './index.html']).catch(() => {}))
      .then(() => {
        if (!self.registration || !self.registration.active) {
          return self.skipWaiting();
        }
        return undefined;
      }),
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

// YL-118 + Cập nhật nóng: hỗ trợ áp bản mới theo yêu cầu người học (`YUBAO_SKIP_WAITING`), xoá cache nguyên tử và quản lý trần dung lượng
self.addEventListener('message', (event) => {
  if (event?.data?.type === 'YUBAO_SKIP_WAITING') {
    event.waitUntil(self.skipWaiting());
  } else if (event?.data?.type === 'YUBAO_ATOMIC_PURGE') {
    event.waitUntil(
      caches
        .keys()
        .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
        .then(() => self.skipWaiting()),
    );
  } else if (event?.data?.type === 'YUBAO_ENFORCE_CACHE_BUDGET') {
    event.waitUntil(
      Promise.all([
        trimCacheLru(AUDIO_CACHE, CACHE_BUDGET.audio, true),
        trimCacheLru(STROKES_CACHE, CACHE_BUDGET.strokes, true),
        trimCacheLru(CACHE_NAME, CACHE_BUDGET.shell, true),
      ]),
    );
  } else if (event?.data?.type === 'YUBAO_PURGE_MEDIA_CACHES') {
    // YL-056: Khi bộ nhớ trình duyệt chạm ngưỡng >= 80% quota, xả sạch chỉ cache media (audio + strokes),
    // tuyệt đối không chạm CACHE_NAME hay IndexedDB tiến độ người học.
    event.waitUntil(
      Promise.all([caches.delete(AUDIO_CACHE), caches.delete(STROKES_CACHE)]),
    );
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const isTrustedAudioCdn = TRUSTED_AUDIO_CDN_ORIGINS.has(url.origin);
  if (url.origin !== self.location.origin && !isTrustedAudioCdn) return;

  // Khi audio MP3 đi qua Cloudflare R2 CDN (cross-origin đáng tin cậy), áp dụng cache-first trong AUDIO_CACHE (giữ nguyên Content-Length)
  if (isTrustedAudioCdn) {
    if (!url.pathname.includes('/audio/') || !url.pathname.endsWith('.mp3')) return;
    event.respondWith(
      caches.open(AUDIO_CACHE).then((cache) =>
        cache.match(req).then((hit) => {
          if (hit) {
            void touchCacheEntry(cache, req, hit);
            return hit;
          }
          return fetch(req).then((res) => {
            if (res.ok && res.status === 200) {
              cache
                .put(req, res.clone())
                .then(() => trimCacheLru(AUDIO_CACHE, CACHE_BUDGET.audio));
            }
            return res;
          });
        }),
      ),
    );
    return;
  }

  // Khi dùng authDomain cùng miền yubao.online (/__/auth/* & /__/firebase/*), bypass hoàn toàn SW để 302 OAuth / iframe đi thẳng mạng
  if (
    url.pathname === '/__/auth' ||
    url.pathname.startsWith('/__/auth/') ||
    url.pathname.startsWith('/__/firebase/')
  ) {
    return;
  }

  // YL-040 + Cờ tính năng từ xa: Metadata phát hành, flags.json & sw.js luôn đi thẳng mạng (no-store), không bao giờ lưu vào CACHE_NAME
  if (
    url.pathname.endsWith('/release-meta.json') ||
    url.pathname.endsWith('/release-manifest.json') ||
    url.pathname.endsWith('/flags.json') ||
    url.pathname.endsWith('/sw.js')
  ) {
    event.respondWith(fetch(req, { cache: 'no-store' }));
    return;
  }

  // Tài nguyên tĩnh có hash nội dung trong /assets/ (.js, .css, .woff2),
  // tệp nội dung niêm phong có gắn phiên bản (.ybc?v=...) và gói minh hoạ tĩnh Fluent:
  // cache-first để chuyển màn/mở bài tức thì 0ms không chờ mạng.
  const isImmutableAsset =
    (url.pathname.includes('/assets/') &&
      (url.pathname.endsWith('.js') || url.pathname.endsWith('.css') || url.pathname.endsWith('.woff2'))) ||
    (url.pathname.endsWith('.ybc') && url.searchParams.has('v')) ||
    (url.pathname.includes('/audio/') && url.pathname.endsWith('/manifest.json') && url.searchParams.has('v')) ||
    (url.pathname.includes('/illustrations/fluent/pack-') && url.pathname.endsWith('.json'));
  if (isImmutableAsset) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(req).then((hit) => {
          if (hit) {
            return hit;
          }
          return fetch(req).then((res) => {
            const ct = (res.headers && res.headers.get('content-type')) || '';
            const isHtmlFallback = /text\/html/i.test(ct);
            if (res.ok && res.status === 200 && !isHtmlFallback) {
              const bgWrite = cache
                .put(req, res.clone())
                .then(() => trimCacheLru(CACHE_NAME, CACHE_BUDGET.shell));
              if (typeof event.waitUntil === 'function') event.waitUntil(bgWrite);
            }
            return res;
          });
        }),
      ),
    );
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
            caches
              .open(STROKES_CACHE)
              .then((c) => c.delete(req).catch(() => false).then(() => c.put(req, copy)))
              .then(() => trimCacheLru(STROKES_CACHE, CACHE_BUDGET.strokes));
            return res;
          }
          if (res.status >= 500 || res.status === 429) {
            return caches.open(STROKES_CACHE).then((c) =>
              c.match(req).then((hit) => {
                if (hit) void touchCacheEntry(c, req, hit);
                return hit || res;
              }),
            );
          }
          return res;
        })
        .catch(() =>
          caches.open(STROKES_CACHE).then((c) =>
            c.match(req).then((hit) => {
              if (hit) void touchCacheEntry(c, req, hit);
              return hit;
            }),
          ),
        ),
    );
    return;
  }

  // YL-118: Chỉ file audio đã băm nội dung (<hash>.mp3) mới dùng cache-first trong AUDIO_CACHE.
  // Riêng `/audio/.../manifest.json` KHÔNG bao giờ bị kẹt trong AUDIO_CACHE — đi network-first ở nhánh dưới cùng CACHE_NAME.
  if (url.pathname.includes('/audio/') && url.pathname.endsWith('.mp3')) {
    event.respondWith(
      caches.open(AUDIO_CACHE).then((cache) =>
        cache.match(req).then((hit) => {
          if (hit) {
            // Đẩy mục vừa phát lên cuối hàng LRU để ưu tiên giữ âm thanh hay dùng
            void touchCacheEntry(cache, req, hit);
            return hit;
          }
          return fetch(req).then((res) => {
            if (res.ok && res.status === 200) {
              cache
                .put(req, res.clone())
                .then(() => trimCacheLru(AUDIO_CACHE, CACHE_BUDGET.audio));
            }
            return res;
          });
        }),
      ),
    );
    return;
  }

  // YL-119: Khi CDN/GitHub Pages trả 5xx/429 hoặc mất mạng -> tự động phục vụ bản đệm CACHE_NAME để học tiếp offline
  event.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then((res) => {
        const ct = (res.headers && res.headers.get('content-type')) || '';
        const isHtmlResponse = /text\/html/i.test(ct);
        const isStaticAssetExt = url.pathname.endsWith('.js') || url.pathname.endsWith('.css') || url.pathname.endsWith('.json') || url.pathname.endsWith('.ybc');
        if (
          res.ok &&
          !(isStaticAssetExt && isHtmlResponse) &&
          (url.pathname.endsWith('.ybc') ||
            url.pathname.endsWith('.json') ||
            url.pathname.endsWith('.js') ||
            url.pathname.endsWith('.css') ||
            req.mode === 'navigate' ||
            url.pathname.endsWith('/index.html'))
        ) {
          caches
            .open(CACHE_NAME)
            .then((c) => c.put(req, res.clone()))
            .then(() => trimCacheLru(CACHE_NAME, CACHE_BUDGET.shell));
          return res;
        }
        if (res.status >= 500 || res.status === 429) {
          return caches.match(req).then((hit) => hit || res);
        }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || (req.mode === 'navigate' ? caches.match('/') : undefined))),
  );
});
