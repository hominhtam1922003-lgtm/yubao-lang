/**
 * BẢN NHÁP PHƯƠNG ÁN B (CHƯA TRIỂN KHAI — CHỜ GAIA DUYỆT) — Yubao Lang (`UAT-BUG-003`)
 * Cloudflare Worker Reverse Proxy cho `/__/auth/*` và `/__/firebase/init.json` trên `yubao.online`
 * theo hồ sơ `docs/audit/NGHIEN-CUU-DANG-NHAP.md` (Cách A2 / Firebase Docs Option 3).
 *
 * Mục đích:
 * - Khắc phục tận gốc lỗi Chrome 115+ / Safari 16.1+ / iOS PWA Standalone / Firefox 109+
 *   bật Third-Party Storage Partitioning làm `getRedirectResult()` trả `null` khi `authDomain`
 *   khác miền gốc (`baobao-b23ad.firebaseapp.com` vs `yubao.online`).
 * - Proxy trong suốt (transparent reverse proxy — KHÔNG trả HTTP 302 tự điều hướng) để trình duyệt
 *   xem `https://yubao.online/__/auth/handler` & `/__/auth/iframe` là same-origin (first-party).
 * - Chi phí: $0 (Cloudflare DNS Free + Cloudflare Workers Free 100.000 req/ngày — giữ trọn luật D-14).
 *
 * Bảo mật & an toàn vận hành:
 * - Kill-switch fail-closed: chỉ hoạt động khi `PROXY_ENABLED === "true"` (mặc định bản nháp là `"false"`).
 * - Whitelist đường dẫn chặt: CHỈ cho phép `/__/auth/*` và `/__/firebase/init.json`, chặn path traversal
 *   (`..`, `%2e`, `//`, `\`), không bao giờ biến thành open proxy.
 * - Khóa cứng upstream `https://<project>.firebaseapp.com` (chặn SSRF) và khóa `ALLOWED_PROXY_HOSTS`.
 * - Dùng `redirect: 'manual'` để chuyển nguyên vẹn `302` OAuth về trình duyệt, tự viết lại `Location`
 *   nếu upstream trỏ về `*.firebaseapp.com/__/auth/*` và gỡ `Domain=` trên `Set-Cookie` để cookie gắn đúng `yubao.online`.
 */

export interface AuthProxyEnv {
  /** Công tắc bật/tắt nhanh: phải đặt `"true"` mới chuyển tiếp (mặc định fail-closed `"false"`). */
  PROXY_ENABLED?: string;
  /** Origin gốc của Firebase Auth Hosting (mặc định `https://baobao-b23ad.firebaseapp.com`). */
  FIREBASE_AUTH_UPSTREAM?: string;
  /** Danh sách hostname được phép đi qua proxy, cách nhau bởi dấu phẩy (mặc định `yubao.online,www.yubao.online`). */
  ALLOWED_PROXY_HOSTS?: string;
}

export const DEFAULT_FIREBASE_AUTH_UPSTREAM = 'https://baobao-b23ad.firebaseapp.com';
export const DEFAULT_ALLOWED_PROXY_HOSTS = 'yubao.online,www.yubao.online,auth.yubao.online';

const ALLOWED_METHODS = new Set(['GET', 'HEAD', 'POST', 'OPTIONS']);
const ALLOWED_UPSTREAM_RE = /^https:\/\/[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.firebaseapp\.com$/i;

const HOP_BY_HOP_REQUEST_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailers',
  'transfer-encoding',
  'upgrade',
  'host',
  'cf-connecting-ip',
  'cf-ipcountry',
  'cf-ray',
  'cf-visitor',
  'cf-worker',
  'x-forwarded-host',
  'x-forwarded-proto',
]);

const HOP_BY_HOP_RESPONSE_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailers',
  'transfer-encoding',
  'upgrade',
  'content-encoding',
  'content-length',
]);

export function isProxyEnabled(env: AuthProxyEnv): boolean {
  return String(env.PROXY_ENABLED ?? '').trim().toLowerCase() === 'true';
}

export function resolveAllowedHosts(env: AuthProxyEnv): Set<string> {
  const raw = String(env.ALLOWED_PROXY_HOSTS ?? DEFAULT_ALLOWED_PROXY_HOSTS);
  return new Set(
    raw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  );
}

export function resolveValidatedUpstreamOrigin(env: AuthProxyEnv): string | null {
  const raw = String(env.FIREBASE_AUTH_UPSTREAM ?? DEFAULT_FIREBASE_AUTH_UPSTREAM)
    .trim()
    .replace(/\/+$/, '');
  if (!ALLOWED_UPSTREAM_RE.test(raw)) return null;
  return raw;
}

/**
 * Kiểm tra đường dẫn có nằm trong whitelist chặt của Firebase Auth helper hay không:
 * - `/__/auth` hoặc `/__/auth/*`
 * - `/__/firebase/init.json`
 * - Chặn tuyệt đối path traversal (`..`, `%2e`, `%2f`, `\`, `//`).
 */
export function isAllowedFirebaseAuthPath(rawPathname: string): boolean {
  if (!rawPathname || rawPathname.includes('\\') || rawPathname.includes('//')) return false;
  if (/%2e|%2f|%5c|%00/i.test(rawPathname)) return false;

  let decoded: string;
  try {
    decoded = decodeURIComponent(rawPathname);
  } catch {
    return false;
  }

  if (decoded.includes('..') || decoded.includes('\\') || decoded.includes('//') || decoded.includes('\0')) {
    return false;
  }

  if (decoded === '/__/firebase/init.json') return true;
  if (decoded === '/__/auth' || decoded.startsWith('/__/auth/')) return true;
  return false;
}

/**
 * Loại bỏ thuộc tính `Domain=...` trên `Set-Cookie` khi upstream gắn `*.firebaseapp.com`
 * để trình duyệt lưu cookie dạng host-only trên chính `yubao.online` (first-party).
 */
export function rewriteSetCookieForFirstParty(rawCookie: string): string {
  return rawCookie
    .split(';')
    .map((part) => part.trim())
    .filter((part) => part.length > 0 && !/^domain=/i.test(part))
    .join('; ');
}

/**
 * Nếu upstream trả `Location` trỏ thẳng về `https://<project>.firebaseapp.com/__/auth/...`
 * hoặc `/__/firebase/init.json`, viết lại sang cùng origin `https://<requestHost>/...`.
 * Mọi `Location` sang `https://accounts.google.com/...` được giữ nguyên 100%.
 */
export function rewriteUpstreamLocation(
  locationHeader: string,
  upstreamOrigin: string,
  requestOrigin: string,
): string {
  try {
    const parsed = new URL(locationHeader, upstreamOrigin);
    if (parsed.origin.toLowerCase() === upstreamOrigin.toLowerCase() && isAllowedFirebaseAuthPath(parsed.pathname)) {
      return `${requestOrigin}${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
  } catch {
    // Giữ nguyên nếu là chuỗi tương đối hoặc định dạng đặc biệt
  }
  return locationHeader;
}

function buildForwardRequestHeaders(incoming: Headers, upstreamHost: string): Headers {
  const out = new Headers();
  incoming.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (HOP_BY_HOP_REQUEST_HEADERS.has(lower)) return;
    out.set(key, value);
  });
  out.set('Host', upstreamHost);
  return out;
}

function buildProxyResponseHeaders(
  upstreamHeaders: Headers,
  upstreamOrigin: string,
  requestOrigin: string,
  pathname: string,
): Headers {
  const out = new Headers();
  const rawSetCookies: string[] = [];

  // Runtime chuẩn (Cloudflare Workers / Undici) có getSetCookie() để giữ trọn nhiều cookie riêng biệt
  const headersWithGetSetCookie = upstreamHeaders as Headers & { getSetCookie?: () => string[] };
  if (typeof headersWithGetSetCookie.getSetCookie === 'function') {
    rawSetCookies.push(...headersWithGetSetCookie.getSetCookie());
  }

  upstreamHeaders.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (HOP_BY_HOP_RESPONSE_HEADERS.has(lower)) return;
    if (lower === 'set-cookie') {
      if (rawSetCookies.length === 0) {
        out.append('Set-Cookie', rewriteSetCookieForFirstParty(value));
      }
      return;
    }
    if (lower === 'location') {
      out.set('Location', rewriteUpstreamLocation(value, upstreamOrigin, requestOrigin));
      return;
    }
    if (lower === 'x-frame-options' && pathname.startsWith('/__/auth/iframe') && value.trim().toUpperCase() === 'DENY') {
      // Tuyệt đối không đặt X-Frame-Options: DENY cho /__/auth/iframe vì Firebase SDK nhúng iframe ẩn cùng miền
      out.set('X-Frame-Options', 'SAMEORIGIN');
      return;
    }
    out.set(key, value);
  });

  for (const cookie of rawSetCookies) {
    out.append('Set-Cookie', rewriteSetCookieForFirstParty(cookie));
  }

  if (pathname === '/__/auth/handler' || pathname === '/__/auth/action') {
    out.set('Cache-Control', 'private, no-store, max-age=0');
  }
  out.set('X-Content-Type-Options', 'nosniff');
  out.set('X-Yubao-Auth-Proxy', 'active');
  return out;
}

export async function handleFirebaseAuthProxyRequest(
  request: Request,
  env: AuthProxyEnv,
  fetchImpl: typeof fetch = fetch,
): Promise<Response> {
  if (!isProxyEnabled(env)) {
    return new Response('Firebase auth reverse proxy is disabled (draft mode).', {
      status: 503,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Yubao-Auth-Proxy': 'disabled',
      },
    });
  }

  if (!ALLOWED_METHODS.has(request.method.toUpperCase())) {
    return new Response('Method Not Allowed', {
      status: 405,
      headers: {
        Allow: 'GET, HEAD, POST, OPTIONS',
        'Cache-Control': 'no-store',
        'X-Yubao-Auth-Proxy': 'rejected',
      },
    });
  }

  const reqUrl = new URL(request.url);
  const allowedHosts = resolveAllowedHosts(env);
  if (allowedHosts.size > 0 && !allowedHosts.has(reqUrl.hostname.toLowerCase())) {
    return new Response('Forbidden Host', {
      status: 403,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Yubao-Auth-Proxy': 'rejected-host',
      },
    });
  }

  if (!isAllowedFirebaseAuthPath(reqUrl.pathname)) {
    return new Response('Not Found', {
      status: 404,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Yubao-Auth-Proxy': 'rejected-path',
      },
    });
  }

  const upstreamOrigin = resolveValidatedUpstreamOrigin(env);
  if (!upstreamOrigin) {
    return new Response('Invalid upstream Firebase Auth configuration.', {
      status: 500,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Yubao-Auth-Proxy': 'misconfigured',
      },
    });
  }

  const upstreamUrl = new URL(`${reqUrl.pathname}${reqUrl.search}`, upstreamOrigin);
  const forwardHeaders = buildForwardRequestHeaders(request.headers, upstreamUrl.host);
  const method = request.method.toUpperCase();
  const hasBody = method !== 'GET' && method !== 'HEAD';

  try {
    const upstreamRes = await fetchImpl(upstreamUrl.toString(), {
      method,
      headers: forwardHeaders,
      body: hasBody ? request.body : undefined,
      redirect: 'manual',
    });

    const responseHeaders = buildProxyResponseHeaders(
      upstreamRes.headers,
      upstreamOrigin,
      reqUrl.origin,
      reqUrl.pathname,
    );

    return new Response(method === 'HEAD' ? null : upstreamRes.body, {
      status: upstreamRes.status,
      statusText: upstreamRes.statusText,
      headers: responseHeaders,
    });
  } catch {
    return new Response('Upstream Firebase Auth service temporarily unavailable.', {
      status: 502,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Yubao-Auth-Proxy': 'upstream-error',
      },
    });
  }
}

export default {
  async fetch(request: Request, env: AuthProxyEnv): Promise<Response> {
    return handleFirebaseAuthProxyRequest(request, env);
  },
};
