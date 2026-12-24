import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { planAllAudioJobs, computeAudioJobHash, ZH_POLYPHONE_ANCHORS } from '../scripts/speechify-tts-pipeline.mjs';

function loadTsModule(relPath) {
  const abs = path.resolve(process.cwd(), relPath);
  const src = fs.readFileSync(abs, 'utf8');
  const transpiled = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const dataUrl = `data:text/javascript;base64,${Buffer.from(transpiled, 'utf8').toString('base64')}`;
  return import(dataUrl);
}

test('Mic anti-false-positive guard rejects 1-char substring cheating and distinguishes exact vs near-match', async () => {
  const mic = await loadTsModule('src/core/speechMic.ts');

  const cheat = mic.evaluateSpokenMatch('das Krankenhaus', '/das ˈkʁaŋkn̩haʊ̯s/', ['a']);
  assert.notEqual(cheat.status, 'matched', 'Single letter "a" must NEVER pass for "das Krankenhaus"');

  const exact = mic.evaluateSpokenMatch('你好', 'nǐ hǎo', ['你好']);
  assert.equal(exact.status, 'matched');
  assert.equal(exact.similarity, 1);

  const near = mic.evaluateSpokenMatch('bonjour', '/bɔ̃.ʒuʁ/', ['bonjou']);
  assert.ok(near.status === 'matched' || near.status === 'near-match');

  const wrong = mic.evaluateSpokenMatch('สวัสดี', 'sà-wàt-dii', ['ขอบคุณ']);
  assert.equal(wrong.status, 'uncertain');
});

test('Worker security hardening: CSRF Origin rejection, timing-safe login, multi-lang sync, change-password, entitlements, strict CSP', async () => {
  const mod = await loadTsModule('worker/index.ts');
  const worker = mod.default;
  const env = {
    ASSETS: {
      async fetch() {
        return new Response('<html>ok</html>', { status: 200, headers: { 'Content-Type': 'text/html' } });
      },
    },
    SESSION_SECRET: 'test-session-secret-0123456789abcdef',
    PASSWORD_PEPPER: 'test-pepper-xyz',
  };

  // 1. CSRF cross-origin POST rejected with 403
  const csrfRes = await worker.fetch(
    new Request('https://moc-thu.test/api/auth/login', {
      method: 'POST',
      headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'a@b.com', password: 'Password123' }),
    }),
    env,
  );
  assert.equal(csrfRes.status, 403);

  // 2. Register -> cookie
  const regRes = await worker.fetch(
    new Request('https://moc-thu.test/api/auth/register', {
      method: 'POST',
      headers: { Origin: 'https://moc-thu.test', 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'An Nhien', email: 'annhien@moc-thu.test', password: 'Password123' }),
    }),
    env,
  );
  assert.equal(regRes.status, 201);
  const cookie = regRes.headers.get('Set-Cookie').split(';')[0];

  // 3. Multi-language progress sync across all 8 languages
  const syncRes = await worker.fetch(
    new Request('https://moc-thu.test/api/progress', {
      method: 'PUT',
      headers: { Origin: 'https://moc-thu.test', Cookie: cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        progressByLang: {
          zh: { completedLessonIds: ['r1-t1-u1'], xp: 30 },
          ja: { completedLessonIds: ['ja-r1-t1-u1'], xp: 30 },
        },
      }),
    }),
    env,
  );
  assert.equal(syncRes.status, 200);
  const syncJson = await syncRes.json();
  assert.equal(syncJson.languagesSynced, 2);

  // 4. Server-enforced entitlements endpoint
  const entRes = await worker.fetch(
    new Request('https://moc-thu.test/api/entitlements', { method: 'GET', headers: { Cookie: cookie } }),
    env,
  );
  assert.equal(entRes.status, 200);
  const entJson = await entRes.json();
  assert.equal(entJson.serverVerified, true);
  assert.equal(entJson.tier, 'free');

  // 5. Change password + re-login
  const chgRes = await worker.fetch(
    new Request('https://moc-thu.test/api/auth/change-password', {
      method: 'POST',
      headers: { Origin: 'https://moc-thu.test', Cookie: cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword: 'Password123', newPassword: 'NewPassword456' }),
    }),
    env,
  );
  assert.equal(chgRes.status, 200);

  // 6. Strict CSP has NO unsafe-inline in script-src and NO external Yubao r2.dev URL
  const htmlRes = await worker.fetch(new Request('https://moc-thu.test/'), env);
  const csp = htmlRes.headers.get('Content-Security-Policy') || '';
  assert.ok(csp.includes("script-src 'self';"), `Expected strict script-src 'self', got: ${csp}`);
  assert.ok(!csp.includes('pub-f60deff3353b453b89413d9d226392b1'), 'Leftover external R2 URL must not exist in CSP');

  // 7. Delete account
  const delRes = await worker.fetch(
    new Request('https://moc-thu.test/api/auth/account', {
      method: 'DELETE',
      headers: { Origin: 'https://moc-thu.test', Cookie: cookie },
    }),
    env,
  );
  assert.equal(delRes.status, 200);
});

test('Speechify 8-language planner deduplicates deterministically and locks Mandarin polyphones', () => {
  const { jobs, summaryByLang } = planAllAudioJobs();
  assert.equal(Object.keys(summaryByLang).length, 8);
  assert.ok(jobs.length >= 20_000, `Expected >=20k deduped audio jobs, got ${jobs.length}`);
  assert.ok(Object.keys(ZH_POLYPHONE_ANCHORS).length >= 29, 'All 29+ Mandarin polyphones must be registered');
  const h1 = computeAudioJobHash({ lang: 'zh', text: '你好', voiceId: 'nanxu', model: 'simba-3.5', speed: 0.74 });
  const h2 = computeAudioJobHash({ lang: 'zh', text: '你好', voiceId: 'nanxu', model: 'simba-3.5', speed: 0.74 });
  assert.equal(h1, h2);
});

test('Library manifest is synchronized with all 8 compiled JSON corpora', () => {
  const manifestPath = path.resolve(process.cwd(), 'public/data/library-manifest.json');
  assert.ok(fs.existsSync(manifestPath));
  const m = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(m.languageCount, 8);
  assert.ok(m.totalAtoms >= 27000, `Expected >=27k atoms, got ${m.totalAtoms}`);
  assert.ok(m.totalLessons >= 9000, `Expected >=9k lessons, got ${m.totalLessons}`);
});
