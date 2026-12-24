import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker/index.ts';

function createMockEnv() {
  const kv = new Map();
  return {
    kv,
    env: {
      SESSION_SECRET: 'test-super-secret-signing-key-32-chars!!',
      PASSWORD_PEPPER: 'test-pepper-value',
      USERS_KV: {
        async get(k) {
          return kv.get(k) ?? null;
        },
        async put(k, v) {
          kv.set(k, v);
        },
        async delete(k) {
          kv.delete(k);
        },
      },
      ASSETS: {
        async fetch() {
          return new Response('<html>ok</html>', {
            status: 200,
            headers: { 'Content-Type': 'text/html' },
          });
        },
      },
    },
  };
}

function extractCookiePair(res) {
  const setCookie = res.headers.get('Set-Cookie') || '';
  return setCookie.split(';')[0] || '';
}

test('Worker Auth API: full register -> HttpOnly cookie -> me -> tampered cookie fail-closed -> progress sync -> logout', async () => {
  const { env, kv } = createMockEnv();

  // 1. Weak password rejected (400)
  const weakRes = await worker.fetch(
    new Request('https://mocthu.app/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '10.0.0.1' },
      body: JSON.stringify({ name: 'An', email: 'an@mocthu.vn', password: '123' }),
    }),
    env,
  );
  assert.equal(weakRes.status, 400);

  // 2. Valid registration succeeds (201), hashes password (no plaintext in KV), sets HttpOnly+Secure+SameSite cookie
  const regRes = await worker.fetch(
    new Request('https://mocthu.app/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '10.0.0.1' },
      body: JSON.stringify({ name: 'Minh Anh', email: 'minhanh@mocthu.vn', password: 'MocThu2026' }),
    }),
    env,
  );
  assert.equal(regRes.status, 201);
  const setCookie = regRes.headers.get('Set-Cookie') || '';
  assert.match(setCookie, /moc_thu_session=/);
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /Secure/i);
  assert.match(setCookie, /SameSite=Lax/i);
  assert.equal(regRes.headers.get('X-Frame-Options'), 'DENY');
  assert.equal(regRes.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.ok((regRes.headers.get('Content-Security-Policy') || '').includes("default-src 'self'"));

  const storedUserRaw = kv.get('user:minhanh@mocthu.vn') || '';
  assert.ok(storedUserRaw.includes('"hashHex"') && storedUserRaw.includes('"saltHex"'));
  assert.equal(storedUserRaw.includes('MocThu2026'), false, 'Plaintext password must NEVER be stored in KV');

  const cookiePair = extractCookiePair(regRes);

  // 3. GET /api/auth/me with valid signed cookie returns user
  const meRes = await worker.fetch(
    new Request('https://mocthu.app/api/auth/me', {
      method: 'GET',
      headers: { Cookie: cookiePair },
    }),
    env,
  );
  const meData = await meRes.json();
  assert.equal(meRes.status, 200);
  assert.equal(meData.user?.email, 'minhanh@mocthu.vn');

  // 4. Tampered HMAC cookie MUST fail closed (user: null)
  const tamperedCookie = `${cookiePair.slice(0, -4)}dead`;
  const badMeRes = await worker.fetch(
    new Request('https://mocthu.app/api/auth/me', {
      method: 'GET',
      headers: { Cookie: tamperedCookie },
    }),
    env,
  );
  const badMeData = await badMeRes.json();
  assert.equal(badMeData.user, null, 'Tampered HMAC cookie must be rejected');

  // 5. PUT /api/progress requires auth (401 without cookie) & persists valid snapshot (200 with cookie)
  const unauthProg = await worker.fetch(
    new Request('https://mocthu.app/api/progress', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completedLessonIds: ['L1'], xp: 30 }),
    }),
    env,
  );
  assert.equal(unauthProg.status, 401);

  const okProg = await worker.fetch(
    new Request('https://mocthu.app/api/progress', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookiePair },
      body: JSON.stringify({ completedLessonIds: ['L1'], xp: 30 }),
    }),
    env,
  );
  assert.equal(okProg.status, 200);

  // 6. Login verifies password (401 wrong, 200 right with synced progress)
  const wrongLogin = await worker.fetch(
    new Request('https://mocthu.app/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '10.0.0.2' },
      body: JSON.stringify({ email: 'minhanh@mocthu.vn', password: 'WrongPassword9' }),
    }),
    env,
  );
  assert.equal(wrongLogin.status, 401);

  const okLogin = await worker.fetch(
    new Request('https://mocthu.app/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '10.0.0.2' },
      body: JSON.stringify({ email: 'minhanh@mocthu.vn', password: 'MocThu2026' }),
    }),
    env,
  );
  assert.equal(okLogin.status, 200);
  const loginJson = await okLogin.json();
  assert.equal(loginJson.progress?.xp, 30);

  // 7. Logout clears session cookie (Max-Age=0)
  const logoutRes = await worker.fetch(
    new Request('https://mocthu.app/api/auth/logout', { method: 'POST' }),
    env,
  );
  assert.match(logoutRes.headers.get('Set-Cookie') || '', /Max-Age=0/);
});

test('Worker Auth API: per-IP brute-force rate limiter enforces 429 Retry-After', async () => {
  const { env } = createMockEnv();
  let lastStatus = 0;
  let retryAfter = null;
  for (let i = 0; i < 12; i++) {
    const res = await worker.fetch(
      new Request('https://mocthu.app/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '198.51.100.77' },
        body: JSON.stringify({ email: 'nobody@mocthu.vn', password: 'WrongPassword9' }),
      }),
      env,
    );
    lastStatus = res.status;
    retryAfter = res.headers.get('Retry-After');
  }
  assert.equal(lastStatus, 429, 'Excessive login attempts must trigger 429 rate limit');
  assert.ok(Number(retryAfter) >= 1, '429 response must include Retry-After header');
});

test('Worker Static Gateway attaches strict CSP and security headers to HTML responses', async () => {
  const { env } = createMockEnv();
  const res = await worker.fetch(new Request('https://mocthu.app/'), env);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('X-Frame-Options'), 'DENY');
  assert.equal(res.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.ok((res.headers.get('Content-Security-Policy') || '').includes("frame-ancestors 'none'"));
});
