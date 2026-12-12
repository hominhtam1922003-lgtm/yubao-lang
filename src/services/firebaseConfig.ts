/**
 * Cấu hình Firebase phía client (`firebaseConfig.ts`, YL-134):
 * - KHÔNG hardcode Firebase Web API key trong mã nguồn repo công khai.
 * - Toàn bộ cấu hình được nạp ở thời điểm build qua biến môi trường `VITE_FIREBASE_*`
 *   (GitHub Actions Secrets khi deploy, hoặc `.env.local` bị `.gitignore` khi chạy cục bộ).
 * - Khi chưa cấu hình biến môi trường, app tự chạy sạch ở chế độ Khách (Guest/offline)
 *   và `isFirebaseConfigured()` trả `false` thay vì gọi Firebase với khóa rỗng/giả.
 */
export interface FirebaseClientConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

const PLACEHOLDER_RE = /^(?:|CHUA-DIEN|YOUR_[A-Z0-9_]+|REPLACE_ME|EXAMPLE)$/i;

function readViteEnv(): Record<string, string | undefined> {
  try {
    const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    if (metaEnv && typeof metaEnv === 'object') return metaEnv;
  } catch {
    // ignore outside Vite/ESM
  }
  return {};
}

export function getRegistrableSite(hostname: string): string {
  const clean = String(hostname ?? '').trim().toLowerCase().replace(/\.+$/, '');
  if (!clean || clean === 'localhost' || clean === '127.0.0.1' || /^\d+\.\d+\.\d+\.\d+$/.test(clean) || clean.includes(':')) {
    return clean;
  }
  const parts = clean.split('.').filter(Boolean);
  if (parts.length <= 2) return clean;
  return parts.slice(-2).join('.');
}

export function isSameSiteAuthDomain(
  hostname: string | undefined,
  authDomain: string | undefined,
): boolean {
  const host = String(hostname ?? '').trim().toLowerCase();
  const domain = String(authDomain ?? '').trim().toLowerCase();
  if (!host || !domain || host === 'localhost' || host === '127.0.0.1') return true;
  if (host === domain) return true;
  return getRegistrableSite(host) === getRegistrableSite(domain);
}

export function normalizeFirebaseAuthDomain(
  rawAuthDomain: string | undefined,
  projectId: string | undefined,
): string {
  const cleaned = String(rawAuthDomain ?? '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .trim();
  if (cleaned && !PLACEHOLDER_RE.test(cleaned)) {
    return cleaned;
  }
  const cleanProj = String(projectId ?? '').trim();
  if (cleanProj && !PLACEHOLDER_RE.test(cleanProj)) {
    return `${cleanProj}.firebaseapp.com`;
  }
  return '';
}

export function resolveFirebaseConfig(
  env: Record<string, string | undefined> = readViteEnv(),
): FirebaseClientConfig {
  const clean = (v: string | undefined) => String(v ?? '').trim();
  const projectId = clean(env.VITE_FIREBASE_PROJECT_ID);
  return {
    apiKey: clean(env.VITE_FIREBASE_API_KEY),
    authDomain: normalizeFirebaseAuthDomain(env.VITE_FIREBASE_AUTH_DOMAIN, projectId),
    projectId,
    storageBucket: clean(env.VITE_FIREBASE_STORAGE_BUCKET),
    messagingSenderId: clean(env.VITE_FIREBASE_MESSAGING_SENDER_ID),
    appId: clean(env.VITE_FIREBASE_APP_ID),
  };
}

export const FIREBASE_CONFIG: FirebaseClientConfig = resolveFirebaseConfig();

export function isFirebaseConfigured(cfg: FirebaseClientConfig = FIREBASE_CONFIG): boolean {
  return (
    !PLACEHOLDER_RE.test(cfg.apiKey) &&
    !PLACEHOLDER_RE.test(cfg.projectId) &&
    !PLACEHOLDER_RE.test(cfg.appId)
  );
}

/**
 * Cloudflare Turnstile — xác minh chống bot cho form ĐĂNG KÝ.
 * Site key là mã công khai phía widget (có thể ghi đè qua `VITE_TURNSTILE_SITE_KEY`);
 * secret key chỉ nằm ở Cloudflare Worker, tuyệt đối không đưa vào repo.
 */
const viteEnv = readViteEnv();
export const TURNSTILE_SITE_KEY = String(viteEnv.VITE_TURNSTILE_SITE_KEY ?? '0x4AAAAAAGZ-G65L6608YRlo').trim();
export const TURNSTILE_VERIFY_ENDPOINT = String(
  viteEnv.VITE_TURNSTILE_VERIFY_ENDPOINT ?? 'https://yubao-otp.yubao-app.workers.dev/verify-turnstile',
).trim();

export function isTurnstileConfigured(): boolean {
  return TURNSTILE_SITE_KEY.trim() !== '';
}
