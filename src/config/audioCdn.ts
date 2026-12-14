/**
 * Nguồn cấu hình Cloudflare R2 Audio CDN duy nhất (`audioCdn.ts`):
 * - Toàn bộ 18.264 file MP3 phát âm (350.79 MB) được phục vụ trực tiếp từ Cloudflare R2 (0đ egress, HTTP 206 Range chuẩn, Cache-Control immutable).
 * - Trong môi trường `dev` / `vitest` (`!import.meta.env.PROD`), mặc định trả `''` để dùng `public/audio/` cục bộ & giữ xanh 100% unit test.
 * - Có thể đổi sang Custom Domain (`https://audio.yubao.online`) bất cứ lúc nào bằng biến môi trường `VITE_AUDIO_CDN_ORIGIN`,
 *   hoặc rollback tức thì về đóng gói cục bộ bằng `VITE_AUDIO_CDN_ORIGIN=local` + `VITE_AUDIO_CDN_OFFLOAD=false`.
 */
export const DEFAULT_R2_AUDIO_CDN_ORIGIN = 'https://pub-f60deff3353b453b89413d9d226392b1.r2.dev';

export function getAudioCdnOrigin(): string {
  try {
    const env = (import.meta as unknown as { env?: Record<string, string | boolean | undefined> }).env;
    const raw = typeof env?.VITE_AUDIO_CDN_ORIGIN === 'string' ? env.VITE_AUDIO_CDN_ORIGIN.trim() : '';
    if (raw === 'local' || raw === 'off' || raw === 'none') return '';
    if (/^https?:\/\//i.test(raw)) return raw.replace(/\/+$/, '');
    if (env?.PROD === true) {
      return DEFAULT_R2_AUDIO_CDN_ORIGIN;
    }
  } catch {
    // ignore outside Vite
  }
  return '';
}
