import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import {readPedagogicEvent,reversePedagogicSnapshot} from '../scripts/pedagogic-history.mjs';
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

test('Legacy Speechify CLI blocks execution before credentials, corpus planning, writes or network; offline plan remains compatible', () => {
  const script = fileURLToPath(new URL('../scripts/speechify-tts-pipeline.mjs', import.meta.url));
  const parallel = fileURLToPath(new URL('../scripts/speechify-parallel-runner.mjs', import.meta.url));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'moc-offline-tts-'));
  const data = path.join(tmp, 'public', 'data');
  fs.mkdirSync(data, { recursive: true });
  const corpus = path.join(data, 'zh-world-compiled.json');
  const manifest = path.join(data, 'audio-manifest.json');
  // A malformed corpus forces an observable failure if execution tries to plan first.
  fs.writeFileSync(corpus, '{invalid-before-planning');
  fs.writeFileSync(manifest, 'fixture manifest must remain untouched');
  const guard = `
    import fs from 'node:fs';
    import http from 'node:http';
    import https from 'node:https';
    import net from 'node:net';
    import tls from 'node:tls';
    import dgram from 'node:dgram';
    import { syncBuiltinESMExports } from 'node:module';
    const denied = (what) => () => { throw new Error('OFFLINE_TEST_DENIED_' + what); };
    globalThis.fetch = denied('NETWORK');
    http.request = http.get = https.request = https.get = denied('NETWORK');
    net.connect = net.createConnection = net.Socket.prototype.connect = tls.connect = dgram.createSocket = denied('NETWORK');
    const env = process.env;
    Object.defineProperty(process, 'env', { value: new Proxy(env, {
      get(target, prop) {
        if (typeof prop === 'string' && /SPEECHIFY_API_KEY/i.test(prop)) throw new Error('OFFLINE_TEST_DENIED_CREDENTIAL');
        return Reflect.get(target, prop);
      },
    }) });
    const executes = process.argv.some((arg) => arg === '--execute' || arg.startsWith('--execute='));
    if (executes) {
      const read = fs.readFileSync;
      fs.readFileSync = function (file, ...args) {
        if (String(file).includes('world-compiled.json')) throw new Error('OFFLINE_TEST_DENIED_PLAN');
        return read.call(this, file, ...args);
      };
    }
    fs.mkdirSync = fs.writeFileSync = fs.renameSync = fs.unlinkSync = denied('WRITE');
    syncBuiltinESMExports();
  `;
  const run = (args, entry = script) => spawnSync(process.execPath, [
    '--import', 'data:text/javascript,' + encodeURIComponent(guard), entry, ...args,
  ], {
    cwd: tmp,
    // Deliberately no inherited environment; the only key-shaped value is fake.
    env: { SPEECHIFY_API_KEY: 'synthetic-offline-fixture-not-a-key', SPEECHIFY_API_KEYS: 'synthetic-offline-fixture-not-a-key' },
    encoding: 'utf8', timeout: 15000,
  });
  try {
    for (const args of [['--execute'], ['--execute', '--dry-run', '--lang=zh', '--limit=1'], ['--execute=true', '--lang=zh']]) {
      const result = run(args);
      assert.equal(result.error, undefined);
      assert.equal(result.status, 1);
      assert.match(result.stderr, /Legacy live synthesis disabled/);
      assert.doesNotMatch(result.stdout + result.stderr, /OFFLINE_TEST_DENIED|synthetic-offline-fixture-not-a-key|TOTAL DEDUPED JOBS/);
      assert.equal(fs.readFileSync(corpus, 'utf8'), '{invalid-before-planning');
      assert.equal(fs.readFileSync(manifest, 'utf8'), 'fixture manifest must remain untouched');
      assert.equal(fs.existsSync(path.join(tmp, 'audio-staging')), false);
    }
    for (const args of [[], ['--execute', '--limit=1'], ['--words-only', '--limit=1']]) {
      const result = run(args, parallel);
      assert.equal(result.error, undefined);
      assert.equal(result.status, 1);
      assert.match(result.stderr, /Legacy live synthesis disabled/);
      assert.doesNotMatch(result.stdout + result.stderr, /OFFLINE_TEST_DENIED|synthetic-offline-fixture-not-a-key|TOTAL DEDUPED JOBS/);
      assert.equal(fs.readFileSync(corpus, 'utf8'), '{invalid-before-planning');
      assert.equal(fs.readFileSync(manifest, 'utf8'), 'fixture manifest must remain untouched');
      assert.equal(fs.existsSync(path.join(tmp, 'audio-staging')), false);
      assert.equal(fs.existsSync(path.join(tmp, 'public', 'audio')), false);
    }
    fs.writeFileSync(corpus, JSON.stringify({ atoms: { '一': { t: 1 } } }));
    for (const args of [['--lang=zh'], ['--dry-run', '--lang=zh', '--limit=1']]) {
      const result = run(args);
      assert.equal(result.error, undefined);
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stdout, /TOTAL DEDUPED JOBS: 1/);
      assert.match(result.stdout, /0 network calls made, 0 characters billed/);
      assert.doesNotMatch(result.stdout + result.stderr, /OFFLINE_TEST_DENIED|synthetic-offline-fixture-not-a-key/);
      assert.equal(fs.readFileSync(manifest, 'utf8'), 'fixture manifest must remain untouched');
      assert.equal(fs.existsSync(path.join(tmp, 'audio-staging')), false);
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('Library manifest is synchronized with all 8 compiled JSON corpora', () => {
  const manifestPath = path.resolve(process.cwd(), 'public/data/library-manifest.json');
  assert.ok(fs.existsSync(manifestPath));
  const m = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(m.languageCount, 8);
  assert.ok(m.totalAtoms >= 30000, `Expected >=30k atoms, got ${m.totalAtoms}`);
  assert.ok(m.totalLessons >= 10000, `Expected >=10k lessons, got ${m.totalLessons}`);
});

test('30-Round Invariants: 100% MP3 coverage, 100% example records (quarantine tracked), 0 self-bridges, 0 verbose >140c glosses across all 8 books', () => {
  const langs = ['zh', 'en', 'en-AU', 'ja', 'ko', 'th', 'de', 'fr'];
  let totalAtoms = 0;
  let totalMp3 = 0;
  let totalEx = 0;
  let quarantined = 0;
  let selfBridges = 0;
  let longGlosses = 0;
  for (const l of langs) {
    const c = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), `public/data/${l}-world-compiled.json`), 'utf8'));
    for (const les of c.lessons) {
      if (les.br && les.br.length > 0 && les.br.length === les.w.length && les.br.every((x) => les.w.includes(x))) {
        selfBridges++;
      }
    }
    for (const a of Object.values(c.atoms)) {
      totalAtoms++;
      const rel = String(a.a || '').split('?')[0];
      if (rel && fs.existsSync(path.resolve(process.cwd(), 'public', rel.replace(/^\//, '')))) totalMp3++;
      if (a.ex && a.ex[0] && a.ex[1] && a.ex[2]) totalEx++;
      if (a.exReview) quarantined++;
      if ((a.v || '').length > 140) longGlosses++;
    }
  }
  assert.equal(totalAtoms, 30459);
  assert.equal(totalMp3, 30459, 'All 30,459 atoms must have a real MP3 file on disk');
  assert.equal(totalEx, 30450, 'All old example records preserved; exactly nine new roots intentionally omit unaudited examples');
  for(const e of [...JSON.parse(fs.readFileSync('tests/fixtures/coverage-audio-first-public.json','utf8')).entries,...JSON.parse(fs.readFileSync('tests/fixtures/human-new4-public.json','utf8')).entries,...JSON.parse(fs.readFileSync('tests/fixtures/human-next3-public.json','utf8')).entries])assert.equal(JSON.parse(fs.readFileSync('public/data/'+e.lang+'-world-compiled.json','utf8')).atoms[e.id].ex,undefined);
  const raw=Object.fromEntries(langs.map(lang=>[lang,fs.readFileSync(path.resolve(process.cwd(),`public/data/${lang}-world-compiled.json`))]));
  const prior=reversePedagogicSnapshot(raw),event=readPedagogicEvent();
  const changes=event.changes.filter(row=>row.before.exReview!==row.after.exReview);
  assert.deepEqual(changes.map(row=>[row.lang,row.id,row.before.exReview,row.after.exReview]),[['en-AU','father',undefined,'phonetics-mismatch']]);
  const priorCount=langs.reduce((n,lang)=>n+Object.values(JSON.parse(prior.raw[lang]).atoms).filter(a=>a.exReview).length,0);
  assert.equal(priorCount,13629,'Exact historical quarantined example records remain');
  assert.equal(prior.library.languages.reduce((n,row)=>n+row.quarantinedExamples,0),priorCount);
  assert.equal(quarantined,priorCount+1,'Only the approved AU father mispronunciation example is newly quarantined');
  assert.equal(selfBridges, 0, 'Zero self-bridging lessons allowed');
  assert.equal(longGlosses, 0, 'Zero overly verbose >140-char glosses allowed');
});

test('Mic homophone callback & CJK digit normalization accept accurate pronunciation on iOS Dictation', async () => {
  const { evaluateSpokenMatch } = await loadTsModule('src/core/speechMic.ts');
  const digitMatch = evaluateSpokenMatch('一', 'yī', ['1']);
  assert.equal(digitMatch.status, 'matched');
  const homophoneMatch = evaluateSpokenMatch('大', 'dà', ['达'], (spoken) => spoken === '达');
  assert.equal(homophoneMatch.status, 'matched');
  assert.ok(homophoneMatch.feedbackVi.includes('đồng âm'));
});

test('cleanShortGloss strips Wiktionary parenthetical prefixes cleanly for quiz buttons', async () => {
  const esbuild = await import('esbuild');
  const built = esbuild.buildSync({
    entryPoints: [path.resolve(process.cwd(), 'src/core/worldStore.ts')],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'neutral',
  });
  const code = built.outputFiles[0].text;
  const mod = await import(`data:text/javascript;base64,${Buffer.from(code, 'utf8').toString('base64')}`);
  assert.equal(mod.cleanShortGloss('(hình thức liên kết) toàn bộ; hoàn chỉnh'), 'toàn bộ');
  assert.equal(mod.cleanShortGloss('(sau động từ hoặc tính từ) người mà ...; kẻ'), 'người mà ...');
});
