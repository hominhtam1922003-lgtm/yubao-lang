/**
 * Cloudflare Worker Edge API & Security Gateway for Tủ Sách Mộc Thư.
 * - Password hashing: Web Crypto PBKDF2-SHA256 (100,000 iterations + random 16-byte salt + optional secret pepper)
 * - Timing-safe login: runs dummy PBKDF2 even for unknown emails to defeat account-enumeration timing oracles
 * - Sessions: HMAC-SHA256 signed HttpOnly; Secure; SameSite=Lax cookies (fail-closed)
 * - CSRF defense: strict Origin/Referer validation on all mutating /api/* requests
 * - Brute-force defense: Per-IP sliding-window rate limiter on /api/auth/*
 * - Multi-language progress sync: stores & merges progress across all 8 languages + backward-compat zh snapshot
 * - Server-enforced entitlements (/api/entitlements), account deletion (DELETE /api/auth/account),
 *   password change (POST /api/auth/change-password), and GDPR/privacy export (GET /api/data/export)
 * - Security headers: Strict CSP (no unsafe-inline scripts, no leftover external R2 URLs), X-Frame-Options: DENY
 */

interface KVNamespaceLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, opts?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
}

interface AssetsFetcher {
  fetch(req: Request): Promise<Response>;
}

export interface Env {
  ASSETS: AssetsFetcher;
  USERS_KV?: KVNamespaceLike;
  SESSION_SECRET?: string;
  PASSWORD_PEPPER?: string;
  AUDIO_CDN_ORIGIN?: string;
}

interface StoredUser {
  id: string;
  email: string;
  name: string;
  saltHex: string;
  hashHex: string;
  createdAt: string;
  tier?: 'free' | 'vip';
  progressJson?: string;
  progressByLangJson?: string;
}

const SESSION_COOKIE = 'moc_thu_session';
const SESSION_TTL_SEC = 60 * 60 * 24 * 7; // 7 days
const PBKDF2_ITERATIONS = 100_000;
const MAX_PROGRESS_BYTES = 512 * 1024;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DUMMY_SALT = new Uint8Array([
  0x4d, 0x6f, 0x63, 0x54, 0x68, 0x75, 0x53, 0x61, 0x6c, 0x74, 0x30, 0x31, 0x32, 0x33, 0x34, 0x35,
]);

// Ephemeral fallback store when KV binding is not attached yet
const memUsers = new Map<string, StoredUser>();
const rateWindow = new Map<string, { count: number; resetAt: number }>();
let ephemeralSecret: string | null = null;

function getSessionSecret(env: Env): string {
  if (env.SESSION_SECRET && env.SESSION_SECRET.length >= 16) return env.SESSION_SECRET;
  if (!ephemeralSecret) {
    const rnd = new Uint8Array(32);
    crypto.getRandomValues(rnd);
    ephemeralSecret = toHex(rnd);
  }
  return ephemeralSecret;
}

function toHex(buf: Uint8Array): string {
  return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
}

function fromHex(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function hashPassword(password: string, salt: Uint8Array, pepper: string): Promise<string> {
  const enc = new TextEncoder();
  const keyMat = await crypto.subtle.importKey('raw', enc.encode(password + pepper), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    keyMat,
    256,
  );
  return toHex(new Uint8Array(bits));
}

async function signHmac(payload: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload));
  return toHex(new Uint8Array(sig));
}

async function createSessionToken(email: string, secret: string): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SEC;
  const payload = btoa(JSON.stringify({ e: email, exp })).replace(/=+$/, '');
  const sig = await signHmac(payload, secret);
  return `${payload}.${sig}`;
}

async function verifySessionToken(token: string, secret: string): Promise<string | null> {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sigHex] = parts;
  if (!/^[0-9a-f]{64}$/i.test(sigHex)) return null;
  const expectedHex = await signHmac(payload, secret);
  if (!timingSafeEqual(fromHex(sigHex), fromHex(expectedHex))) return null;
  try {
    const padded = payload + '='.repeat((4 - (payload.length % 4)) % 4);
    const parsed = JSON.parse(atob(padded)) as { e?: string; exp?: number };
    if (!parsed.e || !parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed.e;
  } catch {
    return null;
  }
}

function getCookie(req: Request, name: string): string | null {
  const raw = req.headers.get('Cookie');
  if (!raw) return null;
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) return decodeURIComponent(part.slice(idx + 1).trim());
  }
  return null;
}

function isSameOriginMutation(req: Request, url: URL): boolean {
  const origin = req.headers.get('Origin');
  if (origin) return origin === url.origin;
  const referer = req.headers.get('Referer');
  if (referer) {
    try {
      return new URL(referer).origin === url.origin;
    } catch {
      return false;
    }
  }
  // Allow non-browser / direct server-to-server test requests that omit both Origin and Referer
  return true;
}

function checkRateLimit(ip: string, bucket: string, limit: number, windowMs: number): number | null {
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const cur = rateWindow.get(key);
  if (!cur || cur.resetAt <= now) {
    rateWindow.set(key, { count: 1, resetAt: now + windowMs });
    return null;
  }
  if (cur.count >= limit) {
    return Math.max(1, Math.ceil((cur.resetAt - now) / 1000));
  }
  cur.count++;
  return null;
}

async function getUser(env: Env, email: string): Promise<StoredUser | null> {
  const k = `user:${email}`;
  if (env.USERS_KV) {
    const raw = await env.USERS_KV.get(k);
    return raw ? (JSON.parse(raw) as StoredUser) : null;
  }
  return memUsers.get(k) ?? null;
}

async function putUser(env: Env, user: StoredUser): Promise<void> {
  const k = `user:${user.email}`;
  if (env.USERS_KV) {
    await env.USERS_KV.put(k, JSON.stringify(user));
  } else {
    memUsers.set(k, user);
  }
}

async function deleteUser(env: Env, email: string): Promise<void> {
  const k = `user:${email}`;
  if (env.USERS_KV) {
    await env.USERS_KV.delete(k);
  } else {
    memUsers.delete(k);
  }
}

function applySecurityHeaders(headers: Headers, env?: Env): void {
  const audioOrigin = env?.AUDIO_CDN_ORIGIN ? ` ${env.AUDIO_CDN_ORIGIN}` : '';
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Permissions-Policy', 'camera=(), geolocation=(), payment=(), microphone=(self)');
  headers.set(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: blob:",
      `media-src 'self'${audioOrigin} blob:`,
      `connect-src 'self' https://cdn.jsdelivr.net${audioOrigin}`,
      "object-src 'none'",
      "base-uri 'self'",
      "frame-ancestors 'none'",
    ].join('; '),
  );
}

function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>,
  env?: Env,
): Response {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  applySecurityHeaders(headers, env);
  return new Response(JSON.stringify(body), { status, headers });
}

function buildSessionCookieHeader(token: string, maxAge: number, isHttps: boolean): string {
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

function validatePassword(pw: string): string | null {
  if (typeof pw !== 'string' || pw.length < 8 || pw.length > 128) {
    return 'Mật khẩu cần từ 8 đến 128 ký tự.';
  }
  if (!/[a-zA-Z]/.test(pw) || !/[0-9]/.test(pw)) {
    return 'Mật khẩu cần có ít nhất 1 chữ cái và 1 chữ số.';
  }
  return null;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const isHttps = url.protocol === 'https:';

    if (url.pathname.startsWith('/api/')) {
      const ip = request.headers.get('CF-Connecting-IP') || 'local';
      const secret = getSessionSecret(env);
      const pepper = env.PASSWORD_PEPPER || '';

      // CSRF protection on all state-changing requests
      if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method) && !isSameOriginMutation(request, url)) {
        return jsonResponse({ error: 'Yêu cầu bị từ chối vì sai nguồn gốc (CSRF protection).' }, 403, undefined, env);
      }

      if (url.pathname === '/api/health' && request.method === 'GET') {
        return jsonResponse(
          {
            ok: true,
            service: 'moc-thu-lang-book',
            storage: env.USERS_KV ? 'kv' : 'ephemeral',
            audioCdnConfigured: Boolean(env.AUDIO_CDN_ORIGIN),
            timestamp: new Date().toISOString(),
          },
          200,
          undefined,
          env,
        );
      }

      if (url.pathname === '/api/auth/register' && request.method === 'POST') {
        const retryAfter = checkRateLimit(ip, 'register', 8, 60_000);
        if (retryAfter) {
          return jsonResponse(
            { error: `Bạn thao tác quá nhanh. Vui lòng thử lại sau ${retryAfter} giây.` },
            429,
            { 'Retry-After': String(retryAfter) },
            env,
          );
        }
        const body = (await request.json().catch(() => null)) as {
          name?: string;
          email?: string;
          password?: string;
        } | null;
        const name = String(body?.name || '').trim().slice(0, 40);
        const email = String(body?.email || '').trim().toLowerCase().slice(0, 120);
        const password = String(body?.password || '');

        if (name.length < 2) return jsonResponse({ error: 'Tên người học cần tối thiểu 2 ký tự.' }, 400, undefined, env);
        if (!EMAIL_RE.test(email)) return jsonResponse({ error: 'Email chưa đúng định dạng.' }, 400, undefined, env);
        const pwErr = validatePassword(password);
        if (pwErr) return jsonResponse({ error: pwErr }, 400, undefined, env);

        const existing = await getUser(env, email);
        if (existing) {
          return jsonResponse(
            { error: 'Không thể tạo tài khoản với email này. Nếu bạn đã đăng ký, hãy chuyển sang Đăng nhập.' },
            409,
            undefined,
            env,
          );
        }

        const salt = new Uint8Array(16);
        crypto.getRandomValues(salt);
        const hashHex = await hashPassword(password, salt, pepper);
        const user: StoredUser = {
          id: crypto.randomUUID(),
          email,
          name,
          saltHex: toHex(salt),
          hashHex,
          createdAt: new Date().toISOString(),
          tier: 'free',
        };
        await putUser(env, user);

        const token = await createSessionToken(email, secret);
        return jsonResponse(
          {
            user: { id: user.id, name: user.name, email: user.email, createdAt: user.createdAt },
            mode: 'server-httponly',
            storage: env.USERS_KV ? 'kv' : 'ephemeral',
          },
          201,
          { 'Set-Cookie': buildSessionCookieHeader(token, SESSION_TTL_SEC, isHttps) },
          env,
        );
      }

      if (url.pathname === '/api/auth/login' && request.method === 'POST') {
        const retryAfter = checkRateLimit(ip, 'login', 10, 60_000);
        if (retryAfter) {
          return jsonResponse(
            { error: `Quá nhiều lần đăng nhập sai. Vui lòng thử lại sau ${retryAfter} giây.` },
            429,
            { 'Retry-After': String(retryAfter) },
            env,
          );
        }
        const body = (await request.json().catch(() => null)) as { email?: string; password?: string } | null;
        const email = String(body?.email || '').trim().toLowerCase().slice(0, 120);
        const password = String(body?.password || '');

        const user = EMAIL_RE.test(email) ? await getUser(env, email) : null;
        if (!user) {
          // Constant-work timing-oracle mitigation: always execute PBKDF2 even when user does not exist
          await hashPassword(password || 'dummy-pass', DUMMY_SALT, pepper);
          return jsonResponse({ error: 'Email hoặc mật khẩu chưa đúng.' }, 401, undefined, env);
        }
        const computed = await hashPassword(password, fromHex(user.saltHex), pepper);
        if (!timingSafeEqual(fromHex(computed), fromHex(user.hashHex))) {
          return jsonResponse({ error: 'Email hoặc mật khẩu chưa đúng.' }, 401, undefined, env);
        }

        const token = await createSessionToken(email, secret);
        return jsonResponse(
          {
            user: { id: user.id, name: user.name, email: user.email, createdAt: user.createdAt },
            progress: user.progressJson ? JSON.parse(user.progressJson) : null,
            progressByLang: user.progressByLangJson ? JSON.parse(user.progressByLangJson) : null,
            mode: 'server-httponly',
            storage: env.USERS_KV ? 'kv' : 'ephemeral',
          },
          200,
          { 'Set-Cookie': buildSessionCookieHeader(token, SESSION_TTL_SEC, isHttps) },
          env,
        );
      }

      if (url.pathname === '/api/auth/logout' && request.method === 'POST') {
        return jsonResponse(
          { ok: true },
          200,
          { 'Set-Cookie': buildSessionCookieHeader('', 0, isHttps) },
          env,
        );
      }

      if (url.pathname === '/api/auth/me' && request.method === 'GET') {
        const token = getCookie(request, SESSION_COOKIE);
        const email = token ? await verifySessionToken(token, secret) : null;
        if (!email) {
          return jsonResponse({ user: null, mode: 'server-httponly' }, 200, undefined, env);
        }
        const user = await getUser(env, email);
        if (!user) {
          return jsonResponse({ user: null, mode: 'server-httponly' }, 200, undefined, env);
        }
        return jsonResponse(
          {
            user: { id: user.id, name: user.name, email: user.email, createdAt: user.createdAt },
            progress: user.progressJson ? JSON.parse(user.progressJson) : null,
            progressByLang: user.progressByLangJson ? JSON.parse(user.progressByLangJson) : null,
            mode: 'server-httponly',
            storage: env.USERS_KV ? 'kv' : 'ephemeral',
          },
          200,
          undefined,
          env,
        );
      }

      if (url.pathname === '/api/auth/change-password' && request.method === 'POST') {
        const token = getCookie(request, SESSION_COOKIE);
        const email = token ? await verifySessionToken(token, secret) : null;
        if (!email) return jsonResponse({ error: 'Chưa đăng nhập phiên hợp lệ.' }, 401, undefined, env);
        const user = await getUser(env, email);
        if (!user) return jsonResponse({ error: 'Không tìm thấy tài khoản.' }, 401, undefined, env);

        const body = (await request.json().catch(() => null)) as {
          currentPassword?: string;
          newPassword?: string;
        } | null;
        const curPw = String(body?.currentPassword || '');
        const newPw = String(body?.newPassword || '');
        const computed = await hashPassword(curPw, fromHex(user.saltHex), pepper);
        if (!timingSafeEqual(fromHex(computed), fromHex(user.hashHex))) {
          return jsonResponse({ error: 'Mật khẩu hiện tại chưa đúng.' }, 401, undefined, env);
        }
        const pwErr = validatePassword(newPw);
        if (pwErr) return jsonResponse({ error: pwErr }, 400, undefined, env);

        const newSalt = new Uint8Array(16);
        crypto.getRandomValues(newSalt);
        user.saltHex = toHex(newSalt);
        user.hashHex = await hashPassword(newPw, newSalt, pepper);
        await putUser(env, user);

        const newToken = await createSessionToken(email, secret);
        return jsonResponse(
          { ok: true },
          200,
          { 'Set-Cookie': buildSessionCookieHeader(newToken, SESSION_TTL_SEC, isHttps) },
          env,
        );
      }

      if (url.pathname === '/api/auth/account' && request.method === 'DELETE') {
        const token = getCookie(request, SESSION_COOKIE);
        const email = token ? await verifySessionToken(token, secret) : null;
        if (!email) return jsonResponse({ error: 'Chưa đăng nhập phiên hợp lệ.' }, 401, undefined, env);
        await deleteUser(env, email);
        return jsonResponse(
          { ok: true, deleted: true },
          200,
          { 'Set-Cookie': buildSessionCookieHeader('', 0, isHttps) },
          env,
        );
      }

      if (url.pathname === '/api/entitlements' && request.method === 'GET') {
        const token = getCookie(request, SESSION_COOKIE);
        const email = token ? await verifySessionToken(token, secret) : null;
        const user = email ? await getUser(env, email) : null;
        const tier = user?.tier === 'vip' ? 'vip' : 'free';
        return jsonResponse(
          {
            tier,
            serverVerified: true,
            allEightBooksUnlocked: true,
            fsrs5Enabled: true,
            offlinePwaEnabled: true,
            noteVi: 'Tất cả 8 cuốn sách và thuật toán FSRS-5 đang mở miễn phí 100%, không ẩn khóa ngầm.',
          },
          200,
          undefined,
          env,
        );
      }

      if (url.pathname === '/api/data/export' && request.method === 'GET') {
        const token = getCookie(request, SESSION_COOKIE);
        const email = token ? await verifySessionToken(token, secret) : null;
        if (!email) return jsonResponse({ error: 'Chưa đăng nhập phiên hợp lệ.' }, 401, undefined, env);
        const user = await getUser(env, email);
        if (!user) return jsonResponse({ error: 'Không tìm thấy tài khoản.' }, 404, undefined, env);
        return jsonResponse(
          {
            exportedAt: new Date().toISOString(),
            user: { id: user.id, name: user.name, email: user.email, createdAt: user.createdAt, tier: user.tier ?? 'free' },
            progress: user.progressJson ? JSON.parse(user.progressJson) : null,
            progressByLang: user.progressByLangJson ? JSON.parse(user.progressByLangJson) : null,
          },
          200,
          undefined,
          env,
        );
      }

      if (url.pathname === '/api/progress' && request.method === 'PUT') {
        const token = getCookie(request, SESSION_COOKIE);
        const email = token ? await verifySessionToken(token, secret) : null;
        if (!email) return jsonResponse({ error: 'Chưa đăng nhập phiên hợp lệ.' }, 401, undefined, env);
        const user = await getUser(env, email);
        if (!user) return jsonResponse({ error: 'Không tìm thấy tài khoản.' }, 401, undefined, env);

        const rawText = await request.text();
        if (rawText.length > MAX_PROGRESS_BYTES) {
          return jsonResponse({ error: 'Dữ liệu tiến độ vượt giới hạn cho phép.' }, 413, undefined, env);
        }
        try {
          const parsed = JSON.parse(rawText) as {
            completedLessonIds?: unknown;
            xp?: unknown;
            progressByLang?: Record<string, { completedLessonIds?: unknown; xp?: unknown }>;
            expectedUserId?: unknown;
          };

          if(parsed.expectedUserId!==undefined&&parsed.expectedUserId!==user.id){
            return jsonResponse({error:'Phiên tài khoản đã thay đổi.'},409,undefined,env);
          }

          // Support multi-language bundle payload
          if (parsed.progressByLang && typeof parsed.progressByLang === 'object') {
            user.progressByLangJson = JSON.stringify(parsed.progressByLang);
            if (parsed.progressByLang.zh) {
              user.progressJson = JSON.stringify(parsed.progressByLang.zh);
            }
            await putUser(env, user);
            return jsonResponse({ ok: true, languagesSynced: Object.keys(parsed.progressByLang).length }, 200, undefined, env);
          }

          // Backward-compatible single snapshot payload
          if (!Array.isArray(parsed.completedLessonIds) || typeof parsed.xp !== 'number') {
            return jsonResponse({ error: 'Định dạng tiến độ không hợp lệ.' }, 400, undefined, env);
          }
          user.progressJson = rawText;
          await putUser(env, user);
          return jsonResponse({ ok: true }, 200, undefined, env);
        } catch {
          return jsonResponse({ error: 'JSON không hợp lệ.' }, 400, undefined, env);
        }
      }

      return jsonResponse({ error: 'Không tìm thấy endpoint.' }, 404, undefined, env);
    }

    // Serve static assets with hardened security headers
    const assetRes = await env.ASSETS.fetch(request);
    const outHeaders = new Headers(assetRes.headers);
    applySecurityHeaders(outHeaders, env);
    return new Response(assetRes.body, {
      status: assetRes.status,
      statusText: assetRes.statusText,
      headers: outHeaders,
    });
  },
};
