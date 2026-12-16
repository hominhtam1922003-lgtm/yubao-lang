/**
 * Nguồn phiên bản phát hành duy nhất cho App, Service Worker (`public/sw.js`) và Content Vault (`contentVault.ts`).
 * Mọi lần phát hành mới chỉ cần tăng `RELEASE_NUM` và đồng bộ khớp với 3 hằng đầu `public/sw.js`
 * (được kiểm cứng tự động trong `vite.config.ts` và test `blockKReleaseGates.test.ts`).
 */
export const RELEASE_NUM = 22;
export const RELEASE_DATE_TAG = '20261216';

export const SW_CACHE_NAME = `yubao-lang-v${RELEASE_NUM}`;
export const SW_STROKES_CACHE_NAME = `yubao-lang-strokes-v${RELEASE_NUM}`;
// Nâng v8 -> v9 + gắn ?v=v9 cho URL R2 để phá 100% HTTP Disk Cache immutable sau cutover 100% ZH XiaoxiaoNeural + EN AvaMultilingualNeural
export const AUDIO_ASSET_VER = 'v9';
export const SW_AUDIO_CACHE_NAME = `yubao-lang-audio-${AUDIO_ASSET_VER}`;

export const CONTENT_VAULT_VER = `${RELEASE_DATE_TAG}-v${RELEASE_NUM}`;

/**
 * Nguồn cấu hình trần dung lượng cache duy nhất toàn repo (DT2-019):
 * - Tách trần riêng cho `audio` (250 file / 15 MB), `strokes` (180 file / 4 MB) và `shell` (120 file / 12 MB).
 * - Khi chạm trần chỉ dọn LRU mục ít dùng nhất trong Cache Storage — TUYỆT ĐỐI không bao giờ đụng vào
 *   IndexedDB tiến độ (`yubao-lang-db`) hay `localStorage` sao lưu/hồ sơ.
 * - Đồng bộ cứng với `public/sw.js` (kiểm tự động trong `wave5StorageAndWorksheet.test.ts`).
 */
export const CACHE_BUDGET_CONFIG = {
  audio: {
    cacheName: SW_AUDIO_CACHE_NAME,
    maxEntries: 250,
    maxBytes: 15 * 1024 * 1024,
  },
  strokes: {
    cacheName: SW_STROKES_CACHE_NAME,
    maxEntries: 180,
    maxBytes: 4 * 1024 * 1024,
  },
  shell: {
    cacheName: SW_CACHE_NAME,
    maxEntries: 120,
    maxBytes: 12 * 1024 * 1024,
  },
  highPressureRatio: 0.75,
} as const;

export type ManagedCacheBucket = 'audio' | 'strokes' | 'shell';
