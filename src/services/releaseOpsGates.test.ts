// @vitest-environment happy-dom
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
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
import { checkLiveReleaseHealth, evaluateReleaseDrift, getClientReleaseInfo } from './releaseMonitor';
// @ts-expect-error ESM deploy verification script
import { readExpectedReleaseFromRepo, verifyLiveDeploy } from '../../scripts/verify-live-deploy.mjs';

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
});
