/**
 * Nguồn phiên bản phát hành duy nhất cho App, Service Worker (`public/sw.js`) và Content Vault (`contentVault.ts`).
 * Mọi lần phát hành mới chỉ cần tăng `RELEASE_NUM` và đồng bộ khớp với 3 hằng đầu `public/sw.js`
 * (được kiểm cứng tự động trong `vite.config.ts` và test `blockKReleaseGates.test.ts`).
 */
export const RELEASE_NUM = 12;
export const RELEASE_DATE_TAG = '20261209';

export const SW_CACHE_NAME = `yubao-lang-v${RELEASE_NUM}`;
export const SW_STROKES_CACHE_NAME = `yubao-lang-strokes-v${RELEASE_NUM}`;
export const SW_AUDIO_CACHE_NAME = 'yubao-lang-audio-v2';

export const CONTENT_VAULT_VER = `${RELEASE_DATE_TAG}-v${RELEASE_NUM}`;
