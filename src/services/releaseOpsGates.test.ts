// @vitest-environment happy-dom
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import {
  CONTENT_VAULT_VER,
  RELEASE_NUM,
  SW_AUDIO_CACHE_NAME,
  SW_CACHE_NAME,
  SW_STROKES_CACHE_NAME,
} from '../config/releaseVersion';
import { renderStatusScreen } from '../screens/StatusScreen';
import {
  clearAtomicReleaseLock,
  fetchSealedContentResult,
  getAtomicReleaseLock,
  resetVaultCacheForTests,
} from './contentVault';
import {
  checkLiveReleaseHealth,
  evaluateReleaseDrift,
  getClientReleaseInfo,
  verifyAtomicReleaseAlignment,
} from './releaseMonitor';
// @ts-expect-error ESM deploy verification script
import { readExpectedReleaseFromRepo, verifyLiveDeploy } from '../../scripts/verify-live-deploy.mjs';
import {
  executeRollback,
  shouldTriggerRollback,
  snapshotGoodBuild,
  verifyDistHealth,
  // @ts-expect-error ESM rollback script
} from '../../scripts/release-rollback.mjs';
// @ts-expect-error ESM regression coverage gate script
import { verifyRegressionGate } from '../../scripts/verify-regression-gate.mjs';
import {
  getContentStatusBadge,
  runRepoAudit,
  verifyExerciseAlignment,
  verifyReadingQuestionAlignment,
} from '../../scripts/content-qa-gates.mjs';
import {
  syncBuildProfile,
  verifyBuildProfile,
  // @ts-expect-error ESM build profile inventory script
} from '../../scripts/verify-build-profile.mjs';

const ROOT = path.resolve(__dirname, '..', '..');

function startMockLiveServer(opts: {
  commitSha: string;
  swBody: string;
  swSha256Override?: string;
  vaultVer?: string;
  swCacheName?: string;
  exposeRawJson?: boolean;
}) {
  const swHash = opts.swSha256Override ?? crypto.createHash('sha256').update(opts.swBody).digest('hex');
  const strokeOne = fs.readFileSync(path.join(ROOT, 'public/strokes/一.json'), 'utf8');
  const strokeTrack = fs.readFileSync(path.join(ROOT, 'public/strokes/专.json'), 'utf8');

  const server = http.createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }
    const pathname = (req.url || '/').split('?')[0];
    if (pathname === '/release-meta.json') {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(
        JSON.stringify({
          schemaVersion: 1,
          commitSha: opts.commitSha,
          shortSha: opts.commitSha.slice(0, 7),
          builtAt: '2026-12-09T07:00:00.000Z',
          releaseNum: RELEASE_NUM,
          swCacheName: opts.swCacheName ?? SW_CACHE_NAME,
          strokesCacheName: SW_STROKES_CACHE_NAME,
          audioCacheName: SW_AUDIO_CACHE_NAME,
          contentVaultVer: opts.vaultVer ?? CONTENT_VAULT_VER,
          swSha256: swHash,
        }),
      );
      return;
    }
    if (pathname === '/sw.js') {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.end(opts.swBody);
      return;
    }
    if (pathname === '/content/en/stage-1/words.json') {
      res.statusCode = opts.exposeRawJson ? 200 : 404;
      res.end(opts.exposeRawJson ? '[]' : 'Not found');
      return;
    }
    if (pathname === '/content/en/stage-1/words.ybc') {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/octet-stream');
      res.end(Buffer.from([0x59, 0x42, 0x43, 0x31, 0x11, 0x22, 0x33])); // YBC1 header
      return;
    }
    if (pathname === '/strokes/%E4%B8%80.json') {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(strokeOne);
      return;
    }
    if (pathname === '/strokes/%E4%B8%93.json') {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(strokeTrack);
      return;
    }
    res.statusCode = 404;
    res.end('Not found');
  });

  return new Promise<{ url: string; close: () => Promise<void> }>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address() as { port: number };
      resolve({
        url: `http://127.0.0.1:${addr.port}`,
        close: () => new Promise<void>((done) => server.close(() => done())),
      });
    });
  });
}

describe('Block K Wave 2 — YL-040 (Deploy Parity, Stale-Deploy Detection, SW No-Cache Meta & Status Monitor)', () => {
  it('YL-040: cổng sau deploy xác nhận khớp commit đích ngay lần đầu và chặn đứng ca thử deploy bản cũ / SW cũ / lệch hash', async () => {
    const expected = readExpectedReleaseFromRepo(ROOT);
    expect(expected.swCacheName).toBe(SW_CACHE_NAME);
    expect(expected.audioCacheName).toBe(SW_AUDIO_CACHE_NAME);
    expect(expected.contentVaultVer).toBe(CONTENT_VAULT_VER);

    const realSwBody = fs.readFileSync(path.join(ROOT, 'public/sw.js'), 'utf8');
    const targetSha = 'abc1234567890abcdef1234567890abcdef12345';
    const staleSha = '0000000oldcommit111111111111111111111111';

    // 1. Bản live khớp commit đích + sw.js + .ybc + strokes -> PASS ngay ở lần 1
    const goodServer = await startMockLiveServer({ commitSha: targetSha, swBody: realSwBody });
    try {
      const okRes = await verifyLiveDeploy({
        liveUrl: goodServer.url,
        expectedSha: targetSha,
        expectedCacheName: expected.swCacheName,
        expectedAudioCacheName: expected.audioCacheName,
        expectedVaultVer: expected.contentVaultVer,
        retries: 1,
        delayMs: 0,
      });
      expect(okRes.ok).toBe(true);
      expect(okRes.attempt).toBe(1);
      expect(okRes.issues).toEqual([]);
    } finally {
      await goodServer.close();
    }

    // 2. Ca thử deploy bản cũ (commitSha live != commitSha đích) -> PHÁT HIỆN NGAY STALE_COMMIT_SHA
    const staleShaServer = await startMockLiveServer({ commitSha: staleSha, swBody: realSwBody });
    try {
      const badShaRes = await verifyLiveDeploy({
        liveUrl: staleShaServer.url,
        expectedSha: targetSha,
        expectedCacheName: expected.swCacheName,
        expectedAudioCacheName: expected.audioCacheName,
        expectedVaultVer: expected.contentVaultVer,
        retries: 1,
        delayMs: 0,
      });
      expect(badShaRes.ok).toBe(false);
      expect(badShaRes.issues.map((x: { code: string }) => x.code)).toContain('STALE_COMMIT_SHA');
    } finally {
      await staleShaServer.close();
    }

    // 3. Ca SW bị giữ bản cũ (yubao-lang-v10) -> PHÁT HIỆN NGAY SW_CACHE_MISMATCH + SW_HASH_DRIFT
    const oldSwBody = realSwBody.replace(SW_CACHE_NAME, 'yubao-lang-v10');
    const staleSwServer = await startMockLiveServer({
      commitSha: targetSha,
      swBody: oldSwBody,
      swSha256Override: expected.swSha256,
    });
    try {
      const badSwRes = await verifyLiveDeploy({
        liveUrl: staleSwServer.url,
        expectedSha: targetSha,
        expectedCacheName: expected.swCacheName,
        expectedAudioCacheName: expected.audioCacheName,
        expectedVaultVer: expected.contentVaultVer,
        retries: 1,
        delayMs: 0,
      });
      expect(badSwRes.ok).toBe(false);
      const codes = badSwRes.issues.map((x: { code: string }) => x.code);
      expect(codes).toContain('SW_CACHE_MISMATCH');
      expect(codes).toContain('SW_HASH_DRIFT');
    } finally {
      await staleSwServer.close();
    }
  });

  it('YL-040: Service Worker không bao giờ cache /release-meta.json hoặc /sw.js vào CACHE_NAME', async () => {
    const swCode = fs.readFileSync(path.join(ROOT, 'public/sw.js'), 'utf8');
    const store = new Map<string, Map<string, Response>>();
    const mockCaches = {
      async keys() {
        return Array.from(store.keys());
      },
      async delete(name: string) {
        return store.delete(name);
      },
      async open(name: string) {
        if (!store.has(name)) store.set(name, new Map());
        const bucket = store.get(name)!;
        return {
          async match(req: Request) {
            return bucket.get(req.url)?.clone();
          },
          async put(req: Request, res: Response) {
            bucket.set(req.url, res.clone());
          },
          async keys() {
            return Array.from(bucket.keys()).map((u) => new Request(u));
          },
          async delete(req: Request) {
            return bucket.delete(req.url);
          },
        };
      },
      async match() {
        return undefined;
      },
    };

    const fetchInits: (RequestInit | undefined)[] = [];
    const mockFetch = async (_req: Request, init?: RequestInit) => {
      fetchInits.push(init);
      return new Response('{"commitSha":"abc1234"}', {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    };

    const listeners: Record<string, (ev: unknown) => void> = {};
    vm.runInNewContext(swCode, {
      self: {
        location: { origin: 'https://yubao.online' },
        skipWaiting: () => {},
        clients: { claim: () => Promise.resolve() },
        addEventListener: (t: string, fn: (ev: unknown) => void) => {
          listeners[t] = fn;
        },
      },
      caches: mockCaches,
      fetch: mockFetch,
      URL,
      Request,
      Response,
      Promise,
      Set,
    });

    let p: Promise<Response> | null = null;
    listeners.fetch({
      request: new Request('https://yubao.online/release-meta.json', { method: 'GET' }),
      respondWith: (rp: Promise<Response>) => {
        p = rp;
      },
    });
    const res = await p!;
    expect(res.status).toBe(200);
    expect(fetchInits[0]?.cache).toBe('no-store');
    expect(store.get(SW_CACHE_NAME)?.has('https://yubao.online/release-meta.json')).toBeFalsy();
  });

  it('YL-040: trang trạng thái #/status & releaseMonitor báo cảnh báo rõ khi trình duyệt bị giữ bản cũ lệch server', async () => {
    const client = getClientReleaseInfo();
    const drift = evaluateReleaseDrift(client, {
      schemaVersion: 1,
      commitSha: 'fedcba9876543210',
      shortSha: 'fedcba9',
      builtAt: '2026-12-09T08:00:00.000Z',
      releaseNum: RELEASE_NUM + 1,
      swCacheName: `yubao-lang-v${RELEASE_NUM + 1}`,
      strokesCacheName: `yubao-lang-strokes-v${RELEASE_NUM + 1}`,
      audioCacheName: SW_AUDIO_CACHE_NAME,
      contentVaultVer: `20261210-v${RELEASE_NUM + 1}`,
    });
    expect(drift.length).toBeGreaterThanOrEqual(2);

    const origFetch = globalThis.fetch;
    try {
      globalThis.fetch = (async () =>
        new Response(
          JSON.stringify({
            schemaVersion: 1,
            commitSha: 'fedcba9876543210',
            shortSha: 'fedcba9',
            builtAt: '2026-12-09T08:00:00.000Z',
            releaseNum: RELEASE_NUM + 1,
            swCacheName: `yubao-lang-v${RELEASE_NUM + 1}`,
            strokesCacheName: `yubao-lang-strokes-v${RELEASE_NUM + 1}`,
            audioCacheName: SW_AUDIO_CACHE_NAME,
            contentVaultVer: `20261210-v${RELEASE_NUM + 1}`,
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        )) as typeof fetch;

      const health = await checkLiveReleaseHealth();
      expect(health.status).toBe('stale-client');
      expect(health.driftReasons.length).toBeGreaterThan(0);

      const root = document.createElement('div');
      await renderStatusScreen(root);
      expect(root.querySelector('[data-stale-release-warning]')).not.toBeNull();
      expect(root.textContent).toContain('fedcba9');
      expect(root.textContent).toContain('Phát hiện bản cũ');
    } finally {
      globalThis.fetch = origFetch;
    }

    // Xác nhận cả 2 workflow deploy & monitor đã nối tới verify-live-deploy.mjs
    const deployYml = fs.readFileSync(path.join(ROOT, '.github/workflows/deploy-pages.yml'), 'utf8');
    const monitorYml = fs.readFileSync(path.join(ROOT, '.github/workflows/monitor-live.yml'), 'utf8');
    expect(deployYml).toContain('scripts/verify-live-deploy.mjs');
    expect(deployYml).toContain('github.sha');
    expect(monitorYml).toContain('scripts/verify-live-deploy.mjs');
    expect(monitorYml).toContain('schedule:');
  });

  it('YL-122: kiểm thử rollback trên bản dựng thật — lưu last-known-good, chặn bản gãy .ybc/.json/sw.js và khôi phục sạch về bản tốt', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'yb-rollback-'));
    try {
      const distDir = path.join(tmp, 'dist');
      const archiveDir = path.join(tmp, '.release-archive');
      const goodSha = '1111111goodrelease0000000000000000000000';

      // Tạo bản dựng thật thu gọn nhưng đầy đủ cấu trúc (index.html, sw.js, release-meta.json, content/*.ybc, strokes/*.json)
      fs.mkdirSync(path.join(distDir, 'content/en/stage-1'), { recursive: true });
      fs.mkdirSync(path.join(distDir, 'strokes'), { recursive: true });
      const indexHtml = '<!doctype html><html><head><title>Yubao Lang</title></head><body><div id="app"></div></body></html>';
      const swBody = fs.readFileSync(path.join(ROOT, 'public/sw.js'), 'utf8');
      fs.writeFileSync(path.join(distDir, 'index.html'), indexHtml, 'utf8');
      fs.writeFileSync(path.join(distDir, 'sw.js'), swBody, 'utf8');
      const ybcBytes = Buffer.from([0x59, 0x42, 0x43, 0x31, 0xaa, 0xbb]);
      fs.writeFileSync(path.join(distDir, 'content/en/stage-1/words.ybc'), ybcBytes);
      for (const ch of ['一', '专', '日']) {
        fs.copyFileSync(path.join(ROOT, 'public/strokes', `${ch}.json`), path.join(distDir, 'strokes', `${ch}.json`));
      }
      const swHash = crypto.createHash('sha256').update(swBody).digest('hex');
      const indexHash = crypto.createHash('sha256').update(indexHtml).digest('hex');
      const ybcHash = crypto.createHash('sha256').update(ybcBytes).digest('hex');
      const releaseId = `${SW_CACHE_NAME}:${goodSha.slice(0, 7)}`;
      const bundleDigest = crypto.createHash('sha256').update(`${releaseId}:${ybcHash}`).digest('hex');
      fs.writeFileSync(
        path.join(distDir, 'release-manifest.json'),
        JSON.stringify({
          schemaVersion: 1,
          releaseId,
          bundleDigest,
          commitSha: goodSha,
          shortSha: goodSha.slice(0, 7),
          builtAt: '2026-12-09T07:00:00.000Z',
          releaseNum: RELEASE_NUM,
          swCacheName: SW_CACHE_NAME,
          strokesCacheName: SW_STROKES_CACHE_NAME,
          audioCacheName: SW_AUDIO_CACHE_NAME,
          contentVaultVer: CONTENT_VAULT_VER,
          contentFiles: { 'content/en/stage-1/words.ybc': { sha256: ybcHash, bytes: ybcBytes.length } },
          audioManifests: {},
        }),
        'utf8',
      );
      fs.writeFileSync(
        path.join(distDir, 'release-meta.json'),
        JSON.stringify({
          schemaVersion: 1,
          releaseId,
          bundleDigest,
          commitSha: goodSha,
          shortSha: goodSha.slice(0, 7),
          builtAt: '2026-12-09T07:00:00.000Z',
          releaseNum: RELEASE_NUM,
          swCacheName: SW_CACHE_NAME,
          strokesCacheName: SW_STROKES_CACHE_NAME,
          audioCacheName: SW_AUDIO_CACHE_NAME,
          contentVaultVer: CONTENT_VAULT_VER,
          swSha256: swHash,
          indexSha256: indexHash,
        }),
        'utf8',
      );

      // 1. Bản dựng tốt đạt verifyDistHealth & lưu được last-known-good
      expect(verifyDistHealth(distDir).ok).toBe(true);
      const snap = snapshotGoodBuild({ distDir, archiveDir });
      expect(snap.ok).toBe(true);
      expect(snap.record.commitSha).toBe(goodSha);

      // 2. Giả lập bản dựng mới gãy dữ liệu (hỏng header YBC1 + lộ raw JSON + sửa lậu sw.js)
      fs.writeFileSync(path.join(distDir, 'content/en/stage-1/words.ybc'), Buffer.from('CORRUPT_DATA'));
      fs.writeFileSync(path.join(distDir, 'content/en/stage-1/words.json'), '[{"leaked":true}]', 'utf8');
      fs.writeFileSync(path.join(distDir, 'sw.js'), `${swBody}\n// tampered`, 'utf8');

      const brokenHealth = verifyDistHealth(distDir);
      expect(brokenHealth.ok).toBe(false);
      const brokenCodes = brokenHealth.issues.map((i: { code: string }) => i.code);
      expect(brokenCodes).toContain('YBC_INVALID_MAGIC');
      expect(brokenCodes).toContain('RAW_JSON_EXPOSED');
      expect(brokenCodes).toContain('SW_HASH_MISMATCH');

      // Điều kiện kích hoạt rollback phải bật TRUE và snapshot phải từ chối ghi đè bản hỏng lên last-known-good
      const decision = shouldTriggerRollback({ candidateHealth: brokenHealth });
      expect(decision.trigger).toBe(true);
      expect(decision.reasons.length).toBeGreaterThanOrEqual(3);
      expect(snapshotGoodBuild({ distDir, archiveDir }).ok).toBe(false);

      // 3. Thực thi rollback -> khôi phục nguyên trạng bản tốt, giữ bản lỗi ở failed-build để truy vết
      const rb = executeRollback({ archiveDir, targetDistDir: distDir });
      expect(rb.ok).toBe(true);
      expect(rb.restoredMeta.commitSha).toBe(goodSha);
      expect(fs.existsSync(path.join(distDir, 'content/en/stage-1/words.json'))).toBe(false);
      expect(fs.existsSync(path.join(rb.failedBackupDir, 'content/en/stage-1/words.json'))).toBe(true);
      expect(verifyDistHealth(distDir).ok).toBe(true);

      // 4. Xác nhận workflow rollback & runbook tồn tại trong repo
      const rbWorkflow = fs.readFileSync(path.join(ROOT, '.github/workflows/rollback-pages.yml'), 'utf8');
      expect(rbWorkflow).toContain('target_ref');
      expect(rbWorkflow).toContain('release-rollback.mjs --verify-dist');
      expect(rbWorkflow).toContain('verify-live-deploy.mjs');
      expect(fs.existsSync(path.join(ROOT, 'docs/ops/ROLLBACK-RUNBOOK.md'))).toBe(true);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('YL-117: cổng regression bắt buộc 100% mã ĐÃ ĐÓNG đều có test giữ lỗi đang chạy & đỏ ngay nếu thiếu hoặc bị .skip', () => {
    // 1. Toàn bộ các mã ĐÃ ĐÓNG hiện hành trên repo đều phải được phủ 100%
    const liveGate = verifyRegressionGate({ root: ROOT });
    expect(liveGate.summary.totalClosedCodes).toBeGreaterThanOrEqual(20);
    expect(liveGate.summary.missingCount).toBe(0);
    expect(liveGate.summary.coveragePct).toBe(100);
    expect(liveGate.ok).toBe(true);

    // 2. Gieo thử 1 mã ĐÃ ĐÓNG không có test + 1 mã có test nhưng bị `it.skip` -> cổng PHẢI ĐỎ ngay
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'yb-reg-gate-'));
    try {
      fs.mkdirSync(path.join(tmp, 'docs/audit'), { recursive: true });
      fs.mkdirSync(path.join(tmp, 'src/services'), { recursive: true });
      fs.writeFileSync(
        path.join(tmp, 'docs/audit/BANG-TRANG-THAI.md'),
        [
          '| Mã | Tên ngắn | Tab | Phụ thuộc | Trạng thái |',
          '|---|---|---|---|---|',
          '| YL-901 | Lỗi có test thật | K |  | ĐÃ ĐÓNG |',
          '| YL-902 | Lỗi quên viết test | K |  | ĐÃ ĐÓNG |',
          '| YL-903 | Lỗi bị skip test | K |  | ĐÃ ĐÓNG |',
        ].join('\n'),
        'utf8',
      );
      fs.writeFileSync(
        path.join(tmp, 'src/services/sample.test.ts'),
        [
          "import { describe, it, expect } from 'vitest';",
          "describe('sample', () => {",
          "  it('YL-901 active', () => { expect(1 + 1).toBe(2); });",
          "  it.skip('YL-903 skipped', () => { expect(true).toBe(true); });",
          '});',
        ].join('\n'),
        'utf8',
      );

      const failGate = verifyRegressionGate({ root: tmp });
      expect(failGate.ok).toBe(false);
      expect(failGate.summary.coveredCount).toBe(1);
      expect(failGate.summary.missingCodes).toEqual(['YL-902', 'YL-903']);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('YL-021: qa:content quét đủ cả hai họ (stage chính + track bct/nang-cao) với coverage & alignment, và chặn đứng mọi ca vi phạm gieo thử', async () => {
    // 1. Chạy trên kho thật (chế độ ratchet baseline đang cắm vào CI): đạt xanh + báo cáo đầy đủ coverage & alignment
    const liveAudit = await runRepoAudit({ repoRoot: ROOT, silent: true });
    expect(liveAudit.ok).toBe(true);
    expect(liveAudit.zhWordsChecked).toBeGreaterThan(1000);
    expect(liveAudit.trackWordsChecked).toBeGreaterThan(300);
    expect(liveAudit.coverage.totalExamplesChecked).toBeGreaterThan(5000);
    expect(liveAudit.coverage.byFamily['zh-main'].kind).toBe('main');
    expect(liveAudit.coverage.byFamily['zh-bct'].kind).toBe('track');
    expect(liveAudit.coverage.byFamily['zh-nang-cao'].kind).toBe('track');
    expect(liveAudit.alignment.exercisesChecked).toBeGreaterThan(900);
    expect(liveAudit.alignment.readingQuestionsChecked).toBeGreaterThan(250);
    // Đúng lỗi YL-022 đã được cổng alignment phát hiện (trùng phương án khác chữ hoa ở BCT)
    expect(liveAudit.alignment.exerciseErrors.some((e: { id: string }) => e.id === 'ex-bc-t22n-1')).toBe(true);
    expect(getContentStatusBadge('pilot')).toContain('Chưa kiểm chứng');

    // 2. Chế độ --strict trên kho đang có lỗi legacy -> PHẢI ĐỎ (không còn báo "sạch" giả)
    const strictAudit = await runRepoAudit({ repoRoot: ROOT, strict: true, silent: true });
    expect(strictAudit.ok).toBe(false);
    expect(strictAudit.ratchetFailures.length).toBeGreaterThan(0);

    // 3. Gieo thử kho tối giản SẠCH -> PASS, sau đó gieo từng lỗi (out-of-level, trùng option khác chữ hoa ở track, contentStatus sai) -> FAIL ngay
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'yb-qa-content-'));
    try {
      const writeJson = (rel: string, data: unknown) => {
        const full = path.join(tmp, rel);
        fs.mkdirSync(path.dirname(full), { recursive: true });
        fs.writeFileSync(full, JSON.stringify(data, null, 2), 'utf8');
      };

      writeJson('content/stage-1/words.json', [
        {
          id: 'w-1',
          hanzi: '你好',
          pinyin: 'nǐ hǎo',
          meaningVi: 'Xin chào',
          ageBand: '4-6',
          contentStatus: 'verified',
          examples: [{ hanzi: '你好！', pinyin: 'nǐ hǎo!', vi: 'Xin chào!' }],
        },
      ]);
      writeJson('content/tracks/bct/stage-1/words.json', [
        {
          id: 'bct-1',
          hanzi: '公司',
          pinyin: 'gōng sī',
          meaningVi: 'Công ty',
          ageBand: 'adult',
          contentStatus: 'pilot',
          examples: [{ hanzi: '你好公司。', pinyin: 'nǐ hǎo gōng sī.', vi: 'Chào công ty.' }],
        },
      ]);
      writeJson('content/tracks/bct/stage-1/lessons.json', [
        {
          id: 'bct-l1',
          exercises: [
            {
              id: 'ex-ok-1',
              kind: 'meaning-choice',
              options: [
                { label: 'Công ty', value: 'Công ty' },
                { label: 'Nhà máy', value: 'Nhà máy' },
              ],
              answer: 'Công ty',
            },
          ],
        },
      ]);
      writeJson('content/stage-1/readings.json', [
        {
          id: 'r-1',
          questions: [{ id: 'rq-1', type: 'mcq', options: ['Đúng', 'Sai'], answer: 0 }],
        },
      ]);

      // Kho sạch (không cần baseline) -> PASS 100%
      const cleanRes = await runRepoAudit({ repoRoot: tmp, baselinePath: null, silent: true });
      expect(cleanRes.ok).toBe(true);
      expect(cleanRes.contentStatusSummary.verified).toBe(1);
      expect(cleanRes.contentStatusSummary.pilot).toBe(1);

      // Gieo ca 1: phương án trùng chỉ khác chữ hoa/thường trong họ track BCT (YL-022) + câu ví dụ có chữ ngoài trình + contentStatus không hợp lệ
      writeJson('content/tracks/bct/stage-1/lessons.json', [
        {
          id: 'bct-l1',
          exercises: [
            {
              id: 'ex-dup-case',
              kind: 'listen-meaning',
              options: [
                { label: 'hội chợ triển lãm', value: 'hội chợ triển lãm' },
                { label: 'Hội chợ triển lãm', value: 'Hội chợ triển lãm' },
              ],
              answer: 'hội chợ triển lãm',
            },
          ],
        },
      ]);
      writeJson('content/stage-1/words.json', [
        {
          id: 'w-1',
          hanzi: '你好',
          pinyin: 'nǐ hǎo',
          meaningVi: 'Xin chào',
          contentStatus: 'unknown-tag',
          examples: [{ hanzi: '你好量子计算机！', pinyin: 'nǐ hǎo', vi: 'Chào máy tính lượng tử!' }],
        },
      ]);

      const dirtyRes = await runRepoAudit({ repoRoot: tmp, baselinePath: null, silent: true });
      expect(dirtyRes.ok).toBe(false);
      expect(dirtyRes.alignment.exerciseErrors.length).toBe(1);
      expect(dirtyRes.coverage.totalOutOfLevel).toBe(1);
      expect(dirtyRes.contentStatusErrors.length).toBe(1);

      // Kiểm trực tiếp helper align bài đọc bắt được đáp án vượt biên / trùng chữ hoa thường
      expect(verifyReadingQuestionAlignment({ options: ['A', 'a'], answer: 0 }).ok).toBe(false);
      expect(verifyExerciseAlignment({ kind: 'match-pairs', pairs: [{ hanzi: '你', vi: 'bạn' }] }).ok).toBe(false);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('YL-118: phát hành nguyên tử — SW không kẹt cache audio/manifest.json, client từ chối trộn bản nửa cũ nửa mới & cổng dist chặn sai lệch hash manifest', async () => {
    // 1. Kiểm định SW: `/audio/en/manifest.json` phải đi network-first vào CACHE_NAME (KHÔNG vào AUDIO_CACHE cache-first), còn `.mp3` giữ ở AUDIO_CACHE
    const swCode = fs.readFileSync(path.join(ROOT, 'public/sw.js'), 'utf8');
    const store = new Map<string, Map<string, Response>>();
    const mockCaches = {
      open: async (name: string) => {
        if (!store.has(name)) store.set(name, new Map());
        const m = store.get(name)!;
        return {
          match: async (req: Request) => m.get(req.url),
          put: async (req: Request, res: Response) => {
            m.set(req.url, res);
          },
          keys: async () => Array.from(m.keys()).map((u) => new Request(u)),
          delete: async (req: Request) => m.delete(req.url),
        };
      },
      match: async () => undefined,
      keys: async () => Array.from(store.keys()),
      delete: async (k: string) => store.delete(k),
    };
    const fetchLog: Array<{ url: string; cache?: RequestCache }> = [];
    const mockSwFetch = async (req: Request, init?: RequestInit) => {
      fetchLog.push({ url: req.url, cache: init?.cache });
      return new Response('{"v":2}', { status: 200, headers: { 'content-type': 'application/json' } });
    };
    const listeners: Record<string, (ev: unknown) => void> = {};
    vm.runInNewContext(swCode, {
      self: {
        location: { origin: 'https://yubao.online' },
        skipWaiting: () => {},
        clients: { claim: () => Promise.resolve() },
        addEventListener: (t: string, fn: (ev: unknown) => void) => {
          listeners[t] = fn;
        },
      },
      caches: mockCaches,
      fetch: mockSwFetch,
      URL,
      Request,
      Response,
      Promise,
      Set,
    });

    // Nạp /audio/en/manifest.json -> phải đi network-first (`no-cache`), KHÔNG bị chui vào SW_AUDIO_CACHE_NAME
    let pMan: Promise<Response> | null = null;
    listeners.fetch({
      request: new Request('https://yubao.online/audio/en/manifest.json', { method: 'GET' }),
      respondWith: (rp: Promise<Response>) => {
        pMan = rp;
      },
    });
    await pMan!;
    expect(fetchLog[0]?.cache).toBe('no-cache');
    expect(store.get(SW_AUDIO_CACHE_NAME)?.has('https://yubao.online/audio/en/manifest.json')).toBeFalsy();

    // Nạp /audio/en/abc123.mp3 -> vẫn cache-first vào SW_AUDIO_CACHE_NAME
    let pMp3: Promise<Response> | null = null;
    listeners.fetch({
      request: new Request('https://yubao.online/audio/en/abc123.mp3', { method: 'GET' }),
      respondWith: (rp: Promise<Response>) => {
        pMp3 = rp;
      },
    });
    await pMp3!;
    expect(store.get(SW_AUDIO_CACHE_NAME)?.has('https://yubao.online/audio/en/abc123.mp3')).toBe(true);

    // 2. Client phát hiện server đã nhảy sang bản phát hành nguyên tử mới -> khoá `contentVault` ở `version-mismatch`
    resetVaultCacheForTests();
    clearAtomicReleaseLock();
    try {
      const splitFetch = (async () =>
        new Response(
          JSON.stringify({
            schemaVersion: 1,
            releaseId: `yubao-lang-v${RELEASE_NUM + 1}:deadbee`,
            bundleDigest: 'abc123digest',
            commitSha: 'deadbeef00000000000000000000000000000000',
            shortSha: 'deadbee',
            builtAt: '2026-12-09T09:00:00.000Z',
            releaseNum: RELEASE_NUM + 1,
            swCacheName: `yubao-lang-v${RELEASE_NUM + 1}`,
            strokesCacheName: `yubao-lang-strokes-v${RELEASE_NUM + 1}`,
            audioCacheName: SW_AUDIO_CACHE_NAME,
            contentVaultVer: `20261210-v${RELEASE_NUM + 1}`,
            contentFiles: { 'content/stage-1/words.ybc': { sha256: 'aa', bytes: 10 } },
            audioManifests: { 'audio/en/manifest.json': { sha256: 'bb', bytes: 10 } },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        )) as typeof fetch;

      const mismatch = await verifyAtomicReleaseAlignment(splitFetch);
      expect(mismatch.aligned).toBe(false);
      expect(mismatch.status).toBe('version-mismatch');
      expect(getAtomicReleaseLock()).not.toBeNull();

      // Khi đang bị lệch phiên bản nguyên tử, contentVault PHẢI từ chối nạp nội dung mới vào code cũ
      const blocked = await fetchSealedContentResult('content/stage-1/words.json');
      expect(blocked.status).toBe('error');
      if (blocked.status === 'error') {
        expect(blocked.code).toBe('version-mismatch');
      }

      // Khi khớp phiên bản nguyên tử -> mở khoá sạch
      const alignedFetch = (async () =>
        new Response(
          JSON.stringify({
            schemaVersion: 1,
            releaseId: `${SW_CACHE_NAME}:1234567`,
            bundleDigest: 'aligned123',
            commitSha: '1234567890abcdef1234567890abcdef12345678',
            shortSha: '1234567',
            builtAt: '2026-12-09T09:00:00.000Z',
            releaseNum: RELEASE_NUM,
            swCacheName: SW_CACHE_NAME,
            strokesCacheName: SW_STROKES_CACHE_NAME,
            audioCacheName: SW_AUDIO_CACHE_NAME,
            contentVaultVer: CONTENT_VAULT_VER,
            contentFiles: { 'content/stage-1/words.ybc': { sha256: 'aa', bytes: 10 } },
            audioManifests: { 'audio/en/manifest.json': { sha256: 'bb', bytes: 10 } },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        )) as typeof fetch;

      const okAlign = await verifyAtomicReleaseAlignment(alignedFetch);
      expect(okAlign.aligned).toBe(true);
      expect(okAlign.status).toBe('aligned');
      expect(getAtomicReleaseLock()).toBeNull();
    } finally {
      clearAtomicReleaseLock();
      resetVaultCacheForTests();
    }
  });

  it('YL-036: hồ sơ build (docs/build-profile.json + README.md) khớp sai lệch 0 với kho thật & báo lỗi ngay khi thêm/bớt 1 file MP3 hoặc ghi số cũ 6.682', () => {
    // 1. Trên kho thật (đối chiếu theo cây git HEAD nếu có .git, hoặc đĩa trong môi trường sạch): sai lệch = 0, không còn số cũ 6.682 / 1.483
    const readmeBody = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
    expect(readmeBody).not.toContain('6.682');
    expect(readmeBody).not.toContain('1.483');
    const useGitHead = fs.existsSync(path.join(ROOT, '.git'));
    const liveProfile = verifyBuildProfile(ROOT, { useGitHead });
    expect(liveProfile.ok).toBe(true);
    expect(liveProfile.issues).toEqual([]);
    expect(liveProfile.actual.audioMp3Total).toBeGreaterThanOrEqual(16_000);
    expect(liveProfile.actual.strokeFilesTotal).toBeGreaterThanOrEqual(1_500);

    // 2. Xác nhận CI deploy-pages.yml đã cắm bước `npm run qa:profile`
    const deployYml = fs.readFileSync(path.join(ROOT, '.github/workflows/deploy-pages.yml'), 'utf8');
    expect(deployYml).toContain('npm run qa:profile');

    // 3. Kho fixture độc lập: sync -> PASS (0 lệch); thêm đúng 1 file MP3 hoặc sửa README về số cũ 6.682 -> FAIL ngay
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'yb-profile-'));
    try {
      fs.mkdirSync(path.join(tmp, 'public/audio/en'), { recursive: true });
      fs.mkdirSync(path.join(tmp, 'public/audio/ja'), { recursive: true });
      fs.mkdirSync(path.join(tmp, 'public/strokes'), { recursive: true });
      fs.mkdirSync(path.join(tmp, 'content/stage-1'), { recursive: true });
      fs.writeFileSync(path.join(tmp, 'public/audio/teacher-1.mp3'), 'mp3');
      fs.writeFileSync(path.join(tmp, 'public/audio/en/e1.mp3'), 'mp3');
      fs.writeFileSync(path.join(tmp, 'public/audio/ja/j1.mp3'), 'mp3');
      fs.writeFileSync(path.join(tmp, 'public/strokes/一.json'), '{"strokes":["M0 0"],"medians":[[[0,0]]]}');
      fs.writeFileSync(path.join(tmp, 'content/stage-1/words.json'), '[{"id":"w1","hanzi":"一"}]');
      fs.writeFileSync(
        path.join(tmp, 'README.md'),
        [
          '# Test',
          '  - **Tiếng Trung (HSK 1–4):** 6.682 file MP3',
          '  - **Tiếng Nhật (JLPT N5–N3):** cũ',
        ].join('\n'),
        'utf8',
      );

      syncBuildProfile(tmp);
      const synced = verifyBuildProfile(tmp);
      expect(synced.ok).toBe(true);
      expect(synced.actual.audioMp3Total).toBe(3);

      // Thêm 1 file MP3 không đồng bộ -> cổng PHẢI BẮT ĐƯỢC lệch +1
      fs.writeFileSync(path.join(tmp, 'public/audio/en/e2.mp3'), 'mp3');
      const driftedFile = verifyBuildProfile(tmp);
      expect(driftedFile.ok).toBe(false);
      expect(driftedFile.issues.some((i: { code: string }) => i.code === 'PROFILE_COUNT_DRIFT')).toBe(true);
      expect(driftedFile.issues.some((i: { code: string }) => i.code === 'README_PROFILE_DRIFT')).toBe(true);

      // Gỡ file thừa nhưng sửa tay README.md về số cũ 6.682 -> cổng README_PROFILE_DRIFT vẫn BẮT ĐƯỢC
      fs.unlinkSync(path.join(tmp, 'public/audio/en/e2.mp3'));
      fs.writeFileSync(
        path.join(tmp, 'README.md'),
        fs.readFileSync(path.join(tmp, 'README.md'), 'utf8').replace('3 file MP3', '6.682 file MP3'),
        'utf8',
      );
      const driftedReadme = verifyBuildProfile(tmp);
      expect(driftedReadme.ok).toBe(false);
      expect(driftedReadme.issues.some((i: { code: string }) => i.code === 'README_PROFILE_DRIFT')).toBe(true);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('YL-044: manifest EN không còn khóa bị cắt cụt backslash ở "o\'clock" và toàn bộ câu chứa "o\'clock" trỏ tới file MP3 thật', () => {
    const enMf = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/audio/en/manifest.json'), 'utf8')) as Record<
      string,
      string
    >;
    const keys = Object.keys(enMf);
    expect(keys.filter((k) => k.includes('\\'))).toEqual([]);
    const oclockKeys = keys.filter((k) => k.toLowerCase().includes("o'clock"));
    expect(oclockKeys.length).toBeGreaterThanOrEqual(2);
    for (const k of oclockKeys) {
      expect(fs.existsSync(path.join(ROOT, 'public', enMf[k]))).toBe(true);
    }
  });
});
