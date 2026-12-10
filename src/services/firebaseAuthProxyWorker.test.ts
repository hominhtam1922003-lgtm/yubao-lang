/**
 * Kiểm định bản nháp Phương án B — Cloudflare Worker Reverse Proxy cho `/__/auth/*` & `/__/firebase/init.json`
 * trên `yubao.online` (theo `docs/audit/NGHIEN-CUU-DANG-NHAP.md` Cách A2 / Firebase Option 3).
 *
 * Bảo đảm trước khi Gaia duyệt triển khai:
 * 1. Kill-switch fail-closed (`PROXY_ENABLED !== "true"`) chặn sạch với HTTP 503 và 0 lần gọi upstream.
 * 2. Whitelist đường dẫn chặt: chỉ cho `/__/auth/*` và `/__/firebase/init.json`, chặn path traversal,
 *    chặn phương thức không hợp lệ, chặn host ngoài `yubao.online`, chặn SSRF upstream không phải `*.firebaseapp.com`.
 * 3. Transparent reverse proxy thật: giữ nguyên query string OAuth, dùng `redirect: 'manual'`, giữ `302`
 *    sang `accounts.google.com`, viết lại `Location` nội bộ sang `yubao.online`, gỡ `Domain=` trên `Set-Cookie`,
 *    và không bao giờ gắn `X-Frame-Options: DENY` lên `/__/auth/iframe`.
 * 4. Tương thích 100% với cấu hình phía app (`normalizeFirebaseAuthDomain('yubao.online', ...)`,
 *    `isCrossOriginAuthDomain('yubao.online', 'yubao.online') === false`) và tệp `wrangler.firebase-auth-proxy.toml`
 *    mặc định ở trạng thái bản nháp chưa kích hoạt (`PROXY_ENABLED = "false"`, route đang đóng).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import workerDefault, {
  handleFirebaseAuthProxyRequest,
  isAllowedFirebaseAuthPath,
  rewriteSetCookieForFirstParty,
  rewriteUpstreamLocation,
  type AuthProxyEnv,
} from '../../workers/firebase-auth-proxy';
import { isCrossOriginAuthDomain } from './authService';
import { normalizeFirebaseAuthDomain } from './firebaseConfig';

const REPO_ROOT = process.cwd();

function makeEnabledEnv(overrides: Partial<AuthProxyEnv> = {}): AuthProxyEnv {
  return {
    PROXY_ENABLED: 'true',
    FIREBASE_AUTH_UPSTREAM: 'https://baobao-b23ad.firebaseapp.com',
    ALLOWED_PROXY_HOSTS: 'yubao.online,www.yubao.online',
    ...overrides,
  };
}

describe('Phương án B (bản nháp) — Cloudflare Worker Reverse Proxy /__/auth trên yubao.online', () => {
  it('1. Kill-switch fail-closed: PROXY_ENABLED != "true" trả HTTP 503 và gọi 0 request upstream', async () => {
    const mockFetch = vi.fn();
    const req = new Request('https://yubao.online/__/auth/handler?apiKey=mock&authType=signInViaRedirect');

    const resDisabled = await handleFirebaseAuthProxyRequest(
      req,
      { PROXY_ENABLED: 'false' },
      mockFetch as unknown as typeof fetch,
    );
    expect(resDisabled.status).toBe(503);
    expect(resDisabled.headers.get('X-Yubao-Auth-Proxy')).toBe('disabled');
    expect(mockFetch).not.toHaveBeenCalled();

    // Thiếu biến PROXY_ENABLED -> cũng mặc định fail-closed
    const resUnset = await handleFirebaseAuthProxyRequest(req, {}, mockFetch as unknown as typeof fetch);
    expect(resUnset.status).toBe(503);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('2. Whitelist chặt: chỉ cho /__/auth/* & /__/firebase/init.json; chặn traversal, host lạ, method cấm và SSRF', async () => {
    expect(isAllowedFirebaseAuthPath('/__/auth/handler')).toBe(true);
    expect(isAllowedFirebaseAuthPath('/__/auth/iframe')).toBe(true);
    expect(isAllowedFirebaseAuthPath('/__/auth/iframe.js')).toBe(true);
    expect(isAllowedFirebaseAuthPath('/__/firebase/init.json')).toBe(true);

    expect(isAllowedFirebaseAuthPath('/')).toBe(false);
    expect(isAllowedFirebaseAuthPath('/admin')).toBe(false);
    expect(isAllowedFirebaseAuthPath('/__/firebase/other.json')).toBe(false);
    expect(isAllowedFirebaseAuthPath('/__/auth/../secret')).toBe(false);
    expect(isAllowedFirebaseAuthPath('/__/auth/%2e%2e/secret')).toBe(false);
    expect(isAllowedFirebaseAuthPath('/__/auth//handler')).toBe(false);
    expect(isAllowedFirebaseAuthPath('/__/auth\\handler')).toBe(false);

    const mockFetch = vi.fn();
    const env = makeEnabledEnv();

    // Đường dẫn ngoài whitelist -> 404
    const badPathRes = await handleFirebaseAuthProxyRequest(
      new Request('https://yubao.online/content/stage-1/words.json'),
      env,
      mockFetch as unknown as typeof fetch,
    );
    expect(badPathRes.status).toBe(404);

    // Path traversal mã hoá -> 404
    const traversalRes = await handleFirebaseAuthProxyRequest(
      new Request('https://yubao.online/__/auth/%2e%2e/secret'),
      env,
      mockFetch as unknown as typeof fetch,
    );
    expect(traversalRes.status).toBe(404);

    // Host ngoài danh sách cho phép -> 403
    const badHostRes = await handleFirebaseAuthProxyRequest(
      new Request('https://evil.example/__/auth/handler'),
      env,
      mockFetch as unknown as typeof fetch,
    );
    expect(badHostRes.status).toBe(403);

    // Method không cho phép -> 405
    const badMethodRes = await handleFirebaseAuthProxyRequest(
      new Request('https://yubao.online/__/auth/handler', { method: 'DELETE' }),
      env,
      mockFetch as unknown as typeof fetch,
    );
    expect(badMethodRes.status).toBe(405);

    // Chống SSRF: upstream không phải https://*.firebaseapp.com -> 500
    const ssrfRes = await handleFirebaseAuthProxyRequest(
      new Request('https://yubao.online/__/auth/handler'),
      makeEnabledEnv({ FIREBASE_AUTH_UPSTREAM: 'https://internal.evil.example' }),
      mockFetch as unknown as typeof fetch,
    );
    expect(ssrfRes.status).toBe(500);

    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('3. Proxy trong suốt: giữ nguyên query OAuth, redirect:manual, rewrite Location nội bộ & Set-Cookie first-party', async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const mockFetch = vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, init });
      if (url.includes('/__/auth/handler')) {
        return new Response(null, {
          status: 302,
          headers: {
            Location: 'https://accounts.google.com/o/oauth2/auth?client_id=test&redirect_uri=https%3A%2F%2Fyubao.online%2F__%2Fauth%2Fhandler',
            'Set-Cookie': '__session=abc123; Path=/; Domain=baobao-b23ad.firebaseapp.com; Secure; HttpOnly; SameSite=Lax',
          },
        });
      }
      if (url.includes('/__/auth/iframe')) {
        return new Response('<!doctype html><script src="/__/auth/iframe.js"></script>', {
          status: 200,
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'X-Frame-Options': 'DENY',
          },
        });
      }
      return new Response(JSON.stringify({ projectId: 'baobao-b23ad', authDomain: 'yubao.online' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const env = makeEnabledEnv();

    // (a) /__/auth/handler giữ nguyên query & trả thẳng 302 sang accounts.google.com + Set-Cookie gắn yubao.online
    const handlerReq = new Request(
      'https://yubao.online/__/auth/handler?apiKey=mockKey&appName=%5BDEFAULT%5D&authType=signInViaRedirect',
      { headers: { Cookie: 'fb_state=xyz', 'User-Agent': 'Mozilla/5.0' } },
    );
    const handlerRes = await handleFirebaseAuthProxyRequest(handlerReq, env, mockFetch as unknown as typeof fetch);
    expect(handlerRes.status).toBe(302);
    expect(handlerRes.headers.get('X-Yubao-Auth-Proxy')).toBe('active');
    expect(handlerRes.headers.get('Cache-Control')).toContain('no-store');
    expect(handlerRes.headers.get('Location')).toContain('https://accounts.google.com/o/oauth2/auth');
    const rewrittenCookie = handlerRes.headers.get('Set-Cookie') ?? '';
    expect(rewrittenCookie).toContain('__session=abc123');
    expect(rewrittenCookie.toLowerCase()).not.toContain('firebaseapp.com');

    expect(calls[0].url).toBe(
      'https://baobao-b23ad.firebaseapp.com/__/auth/handler?apiKey=mockKey&appName=%5BDEFAULT%5D&authType=signInViaRedirect',
    );
    expect(calls[0].init?.redirect).toBe('manual');
    const sentHeaders = calls[0].init?.headers as Headers;
    expect(sentHeaders.get('Host')).toBe('baobao-b23ad.firebaseapp.com');
    expect(sentHeaders.get('Cookie')).toBe('fb_state=xyz');

    // (b) /__/auth/iframe không bao giờ trả X-Frame-Options: DENY (chuyển về SAMEORIGIN)
    const iframeRes = await handleFirebaseAuthProxyRequest(
      new Request('https://yubao.online/__/auth/iframe'),
      env,
      mockFetch as unknown as typeof fetch,
    );
    expect(iframeRes.status).toBe(200);
    expect(iframeRes.headers.get('X-Frame-Options')).toBe('SAMEORIGIN');
    expect(await iframeRes.text()).toContain('/__/auth/iframe.js');

    // (c) /__/firebase/init.json trả HTTP 200 JSON từ upstream
    const initRes = await handleFirebaseAuthProxyRequest(
      new Request('https://yubao.online/__/firebase/init.json'),
      env,
      mockFetch as unknown as typeof fetch,
    );
    expect(initRes.status).toBe(200);
    expect(await initRes.json()).toEqual({ projectId: 'baobao-b23ad', authDomain: 'yubao.online' });

    // (d) Helper rewrite Location nội bộ + giữ nguyên Google OAuth & rewrite Set-Cookie
    expect(
      rewriteUpstreamLocation(
        'https://baobao-b23ad.firebaseapp.com/__/auth/handler?code=123',
        'https://baobao-b23ad.firebaseapp.com',
        'https://yubao.online',
      ),
    ).toBe('https://yubao.online/__/auth/handler?code=123');
    expect(
      rewriteUpstreamLocation(
        'https://accounts.google.com/o/oauth2/v2/auth?state=abc',
        'https://baobao-b23ad.firebaseapp.com',
        'https://yubao.online',
      ),
    ).toBe('https://accounts.google.com/o/oauth2/v2/auth?state=abc');
    expect(rewriteSetCookieForFirstParty('sid=1; Domain=baobao-b23ad.firebaseapp.com; Path=/; Secure')).toBe(
      'sid=1; Path=/; Secure',
    );
  });

  it('4. Chịu lỗi upstream 502 + khớp cấu hình app same-origin + tệp wrangler bản nháp đang ở trạng thái tắt an toàn', async () => {
    const failingFetch = vi.fn(async () => {
      throw new Error('upstream network down');
    });
    const res502 = await handleFirebaseAuthProxyRequest(
      new Request('https://yubao.online/__/firebase/init.json'),
      makeEnabledEnv(),
      failingFetch as unknown as typeof fetch,
    );
    expect(res502.status).toBe(502);
    expect(res502.headers.get('X-Yubao-Auth-Proxy')).toBe('upstream-error');
    expect(await res502.text()).not.toContain('upstream network down');

    // Export default handler khớp chữ ký Cloudflare Worker
    expect(typeof workerDefault.fetch).toBe('function');

    // Khi bật Phương án B (VITE_FIREBASE_AUTH_DOMAIN=yubao.online), app nhận diện đúng same-origin
    expect(normalizeFirebaseAuthDomain('yubao.online', 'baobao-b23ad')).toBe('yubao.online');
    expect(isCrossOriginAuthDomain('yubao.online', 'yubao.online')).toBe(false);

    // Kiểm tĩnh tệp cấu hình bản nháp: đang khoá tắt PROXY_ENABLED = "false", không có secret, routes đang comment
    const toml = fs.readFileSync(path.resolve(REPO_ROOT, 'workers/wrangler.firebase-auth-proxy.toml'), 'utf8');
    expect(toml).toContain('PROXY_ENABLED = "false"');
    expect(toml).toContain('FIREBASE_AUTH_UPSTREAM = "https://baobao-b23ad.firebaseapp.com"');
    expect(toml).toContain('yubao.online/__/auth/*');
    expect(toml).toContain('yubao.online/__/firebase/init.json');
    expect(toml).not.toMatch(/^\s*routes\s*=/m);
    expect(toml).not.toMatch(/AIza[0-9A-Za-z\-_]{16,}/);
  });
});
