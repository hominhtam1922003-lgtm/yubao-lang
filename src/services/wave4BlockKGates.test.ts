// @vitest-environment happy-dom
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import {
  CACHE_BUDGET_CONFIG,
  SW_AUDIO_CACHE_NAME,
  SW_CACHE_NAME,
  SW_STROKES_CACHE_NAME,
} from '../config/releaseVersion';
import { checkQuotaAndPurgeMediaCaches, safeScopedGetItem, safeScopedSetItem } from './storageGuard';
import {
  initStoragePersistenceHooks,
  onUserSignedInStoragePersist,
  resetStoragePersistenceDiagnosticsForTests,
} from './cacheBudgetManager';
// @ts-expect-error ESM asset census & OG/icon build gate script
import { verifyBuildAssets } from '../../scripts/verify-build-assets.mjs';
import {
  MIN_DISTINCT_LEARNERS,
  buildContentAnomalyReport,
  formatContentAnomalyMarkdown,
  validateAnonymousTelemetryRecord,
  verifyAnonymityGate,
  // @ts-expect-error ESM k-anonymity & content anomaly report script
} from '../../scripts/generate-content-anomaly-report.mjs';

const ROOT = path.resolve(__dirname, '..', '..');

describe('Block K Wave 4 — Asset Gate (DT2-047), K-Anonymity (YL-137) & SW Media Purge (YL-056)', () => {
  it('DT2-047: index.html & manifest.webmanifest nối đủ og:*/twitter:*/apple-touch-icon/icon-512 (0 file mồ côi) và cổng đỏ ngay khi thiếu thẻ hoặc rơi icon mồ côi', () => {
    // 1. Kiểm tra kho thật: 0 lỗi, 0 icon mồ côi, đúng kích thước PNG chuẩn
    const live = verifyBuildAssets({ root: ROOT, distMode: false });
    expect(live.issues).toEqual([]);
    expect(live.ok).toBe(true);
    expect(live.orphanIcons).toEqual([]);
    expect(live.diskIconsCount).toBeGreaterThanOrEqual(4);
    expect(live.imageDimensions['icons/og-yubao-world.png']).toEqual({ width: 1200, height: 630 });
    expect(live.imageDimensions['icons/icon-512.png']).toEqual({ width: 512, height: 512 });
    expect(live.imageDimensions['icons/icon-192.png']).toEqual({ width: 192, height: 192 });

    // 2. Xác nhận CI deploy-pages.yml & vite.config.ts đã cắm cổng kiểm bản build DT2-047
    const deployYml = fs.readFileSync(path.join(ROOT, '.github/workflows/deploy-pages.yml'), 'utf8');
    expect(deployYml).toContain('npm run qa:assets');
    expect(deployYml).toContain('npm run qa:assets:dist');
    const viteCfg = fs.readFileSync(path.join(ROOT, 'vite.config.ts'), 'utf8');
    expect(viteCfg).toContain('DT2-047');

    // 3. Gieo lỗi trên bản dựng giả lập `dist/`: (a) thiếu thẻ og:image & twitter:card, (b) thiếu icon-512 trong manifest, (c) rơi 1 icon mồ côi
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'yb-dt2047-'));
    try {
      fs.mkdirSync(path.join(tmp, 'dist', 'icons'), { recursive: true });
      for (const f of fs.readdirSync(path.join(ROOT, 'public', 'icons'))) {
        const srcIcon = path.join(ROOT, 'public', 'icons', f);
        if (fs.statSync(srcIcon).isFile()) {
          fs.copyFileSync(srcIcon, path.join(tmp, 'dist', 'icons', f));
        }
      }
      // Bản sạch ban đầu -> PASS
      fs.copyFileSync(path.join(ROOT, 'index.html'), path.join(tmp, 'dist', 'index.html'));
      fs.copyFileSync(path.join(ROOT, 'public', 'manifest.webmanifest'), path.join(tmp, 'dist', 'manifest.webmanifest'));
      expect(verifyBuildAssets({ root: tmp, distMode: true }).ok).toBe(true);

      // Gieo lỗi 1: gỡ thẻ og:image và twitter:card khỏi dist/index.html -> cổng PHẢI ĐỎ
      const brokenHtml = fs
        .readFileSync(path.join(tmp, 'dist', 'index.html'), 'utf8')
        .replace(/<meta[^>]+og:image[^>]*>/gi, '')
        .replace(/<meta[^>]+twitter:card[^>]*>/gi, '');
      fs.writeFileSync(path.join(tmp, 'dist', 'index.html'), brokenHtml, 'utf8');
      const missMeta = verifyBuildAssets({ root: tmp, distMode: true });
      expect(missMeta.ok).toBe(false);
      expect(missMeta.issues.some((i: { code: string; tag?: string }) => i.code === 'MISSING_OG_META' && i.tag === 'og:image')).toBe(true);
      expect(missMeta.issues.some((i: { code: string; tag?: string }) => i.code === 'MISSING_TWITTER_META' && i.tag === 'twitter:card')).toBe(true);

      // Gieo lỗi 2: phục hồi HTML nhưng bỏ icon-512 khỏi manifest & thả thêm 1 file icon mồ côi -> cổng PHẢI ĐỎ
      fs.copyFileSync(path.join(ROOT, 'index.html'), path.join(tmp, 'dist', 'index.html'));
      fs.writeFileSync(
        path.join(tmp, 'dist', 'manifest.webmanifest'),
        JSON.stringify({ name: 'Test', icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }] }),
        'utf8',
      );
      fs.writeFileSync(path.join(tmp, 'dist', 'icons', 'orphan-unused.png'), fs.readFileSync(path.join(ROOT, 'public/icons/icon-192.png')));
      const orphanCheck = verifyBuildAssets({ root: tmp, distMode: true });
      expect(orphanCheck.ok).toBe(false);
      expect(orphanCheck.issues.some((i: { code: string }) => i.code === 'MANIFEST_MISSING_ICON_512')).toBe(true);
      expect(orphanCheck.orphanIcons).toContain('icons/orphan-unused.png');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('YL-137: cổng k-anonymity (>= 10 người học phân biệt & >= 30 lượt) loại 100% mục mẫu nhỏ, chặn hồ sơ trẻ em/PII và gắn cờ đỏ item hỏng (p < 0.01)', () => {
    // 1. Cổng CI trên repo thật PASS + đã nối vào deploy-pages.yml
    const liveGate = verifyAnonymityGate({ root: ROOT });
    expect(liveGate.ok).toBe(true);
    expect(liveGate.issues).toEqual([]);
    const deployYml = fs.readFileSync(path.join(ROOT, '.github/workflows/deploy-pages.yml'), 'utf8');
    expect(deployYml).toContain('npm run qa:anonymity');

    // 2. Bộ dữ liệu hỗn hợp: 1 mục hỏng 15 người (40 lượt, 85% sai vs 20% IRT), 1 mục mẫu nhỏ 6 người, 1 mục 9 người (sát ngưỡng), 1 mục bình thường 12 người
    const records: Array<Record<string, unknown>> = [];
    for (let i = 0; i < 15; i++) {
      const attempts = i < 10 ? 3 : 2; // tổng 40 lượt
      const wrong = i < 11 ? attempts : i === 11 ? 1 : 0; // tổng 34/40 = 85% sai
      records.push({
        itemId: 'ex-broken-15',
        lang: 'zh',
        kind: 'listen-meaning',
        cohortHash: `adult-${i}`,
        attempts,
        wrong,
        predictedPSum: attempts * 0.8, // kỳ vọng đúng 80% -> sai 20%
        optIn: true,
        isChildAgeBand: false,
      });
    }
    for (let i = 0; i < 6; i++) {
      records.push({
        itemId: 'ex-small-6',
        lang: 'zh',
        kind: 'meaning-choice',
        cohortHash: `small-${i}`,
        attempts: 8,
        wrong: 8,
        predictedPSum: 6.4,
        optIn: true,
      });
    }
    for (let i = 0; i < 9; i++) {
      records.push({
        itemId: 'ex-edge-9',
        lang: 'en',
        kind: 'meaning-choice',
        cohortHash: `edge-${i}`,
        attempts: 5,
        wrong: 5,
        predictedPSum: 4,
        optIn: true,
      });
    }
    for (let i = 0; i < 12; i++) {
      records.push({
        itemId: 'ex-healthy-12',
        lang: 'ja',
        kind: 'meaning-choice',
        cohortHash: `ok-${i}`,
        attempts: 3,
        wrong: 1, // 12/36 = 33% vs 30% -> bình thường, không RED_FLAG
        predictedPSum: 2.1,
        optIn: true,
      });
    }
    // Chặn tuyệt đối hồ sơ trẻ em, opt-out và trường PII/gõ tự do
    expect(validateAnonymousTelemetryRecord({ itemId: 'x', cohortHash: 'c', attempts: 2, wrong: 1, predictedPSum: 1, ageBand: '4-6' }).ok).toBe(false);
    expect(validateAnonymousTelemetryRecord({ itemId: 'x', cohortHash: 'c', attempts: 2, wrong: 1, predictedPSum: 1, optIn: false }).ok).toBe(false);
    expect(validateAnonymousTelemetryRecord({ itemId: 'x', cohortHash: 'c', attempts: 2, wrong: 1, predictedPSum: 1, uid: 'u1' }).ok).toBe(false);
    expect(validateAnonymousTelemetryRecord({ itemId: 'x', cohortHash: 'c', attempts: 2, wrong: 1, predictedPSum: 1, freeTextAnswer: 'tôi tên An' }).ok).toBe(false);

    const report = buildContentAnomalyReport(records);
    expect(report.kAnonymityPolicy.minDistinctLearners).toBe(MIN_DISTINCT_LEARNERS);
    expect(report.summary.suppressedSmallCohortItemsCount).toBe(2); // cả 6 người và 9 người đều bị loại 100%
    expect(report.items.map((x: { itemId: string }) => x.itemId)).toEqual(['ex-broken-15', 'ex-healthy-12']);
    expect(report.flaggedItemIds).toEqual(['ex-broken-15']);

    const md = formatContentAnomalyMarkdown(report);
    expect(md).toContain('ex-broken-15');
    expect(md).not.toContain('ex-small-6');
    expect(md).not.toContain('ex-edge-9');

    // 3. Gieo thử 1 file báo cáo rò rỉ mục chỉ có 5 người học vào docs/audit/ -> cổng CI PHẢI BẮT ĐƯỢC NGAY
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'yb-yl137-'));
    try {
      fs.mkdirSync(path.join(tmp, 'docs', 'audit'), { recursive: true });
      fs.writeFileSync(
        path.join(tmp, 'docs', 'audit', 'content-anomaly-2026-12-09.json'),
        JSON.stringify({ items: [{ itemId: 'leaked-small-5', distinctLearners: 5, email: 'bad@example.com' }] }),
        'utf8',
      );
      const failGate = verifyAnonymityGate({ root: tmp });
      expect(failGate.ok).toBe(false);
      expect(failGate.issues.some((i: { code: string }) => i.code === 'K_ANONYMITY_VIOLATION')).toBe(true);
      expect(failGate.issues.some((i: { code: string }) => i.code === 'REPORT_PII_LEAK')).toBe(true);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('YL-056: SW đặt trần cả AUDIO_CACHE (<=600) & STROKES_CACHE (<=300), xử lý YUBAO_PURGE_MEDIA_CACHES & tự xả cache media khi quota >= 80% không chạm tiến độ', async () => {
    // 1. Xác nhận cấu hình trần bộ nhớ SW đạt ngưỡng đặc tả YL-056
    expect(CACHE_BUDGET_CONFIG.audio.maxEntries).toBeLessThanOrEqual(600);
    expect(CACHE_BUDGET_CONFIG.strokes.maxEntries).toBeLessThanOrEqual(300);

    // 2. Kiểm tra SW message handler `YUBAO_PURGE_MEDIA_CACHES`: chỉ xóa AUDIO_CACHE + STROKES_CACHE, giữ nguyên CACHE_NAME
    const swCode = fs.readFileSync(path.join(ROOT, 'public/sw.js'), 'utf8');
    const deletedBySw: string[] = [];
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
      caches: {
        open: async () => ({ keys: async () => [], match: async () => undefined, put: async () => {}, delete: async () => true }),
        keys: async () => [SW_CACHE_NAME, SW_AUDIO_CACHE_NAME, SW_STROKES_CACHE_NAME],
        delete: async (k: string) => {
          deletedBySw.push(k);
          return true;
        },
      },
      fetch: async () => new Response('', { status: 200 }),
      URL,
      Request,
      Response,
      Promise,
      Set,
    });

    let waitPromise: Promise<unknown> | null = null;
    listeners.message({
      data: { type: 'YUBAO_PURGE_MEDIA_CACHES' },
      waitUntil: (p: Promise<unknown>) => {
        waitPromise = p;
      },
    });
    await waitPromise!;
    expect(deletedBySw).toEqual([SW_AUDIO_CACHE_NAME, SW_STROKES_CACHE_NAME]);
    expect(deletedBySw).not.toContain(SW_CACHE_NAME);

    // 3. Kiểm tra storageGuard: ở 50% không xóa; ở 85% tự xả chỉ cache media, KHÔNG xóa tiến độ người học
    const memMap = new Map<string, string>();
    const origDesc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      writable: true,
      value: {
        get length() { return memMap.size; },
        clear: () => memMap.clear(),
        getItem: (k: string) => (memMap.has(k) ? memMap.get(k)! : null),
        key: (i: number) => Array.from(memMap.keys())[i] ?? null,
        removeItem: (k: string) => memMap.delete(k),
        setItem: (k: string, v: string) => memMap.set(k, String(v)),
      },
    });
    try {
      safeScopedSetItem('yubao-brain-irt-v2:zh', '{"xp":500}', 'test:yl056');

      const mockCacheSet = new Set([SW_CACHE_NAME, SW_AUDIO_CACHE_NAME, SW_STROKES_CACHE_NAME]);
      const mockCachesApi = {
        delete: async (k: string) => mockCacheSet.delete(k),
      };

      const lowRes = await checkQuotaAndPurgeMediaCaches({
        storageApi: { estimate: async () => ({ usage: 50, quota: 100 }) },
        cachesApi: mockCachesApi,
      });
      expect(lowRes.purged).toBe(false);
      expect(mockCacheSet.size).toBe(3);

      const highRes = await checkQuotaAndPurgeMediaCaches({
        storageApi: { estimate: async () => ({ usage: 85, quota: 100 }) },
        cachesApi: mockCachesApi,
      });
      expect(highRes.purged).toBe(true);
      expect(highRes.usageRatio).toBe(0.85);
      expect(highRes.deletedCaches).toEqual([SW_AUDIO_CACHE_NAME, SW_STROKES_CACHE_NAME]);
      expect(mockCacheSet.has(SW_CACHE_NAME)).toBe(true);
      // Dữ liệu tiến độ của người học vẫn nguyên vẹn 100%
      expect(safeScopedGetItem('yubao-brain-irt-v2:zh')).toBe('{"xp":500}');

      // 3. Khẳng định đường chạy production thật (src/main.ts -> initStoragePersistenceHooks & authService -> onUserSignedInStoragePersist)
      //    TỰ ĐỘNG gọi checkQuotaAndPurgeMediaCaches khi usage/quota >= 80% và gửi YUBAO_PURGE_MEDIA_CACHES tới SW
      const mainSrc = fs.readFileSync(path.join(ROOT, 'src/main.ts'), 'utf8');
      const authSrc = fs.readFileSync(path.join(ROOT, 'src/services/authService.ts'), 'utf8');
      const cbmSrc = fs.readFileSync(path.join(ROOT, 'src/services/cacheBudgetManager.ts'), 'utf8');
      expect(mainSrc).toContain('initStoragePersistenceHooks()');
      expect(authSrc).toContain('onUserSignedInStoragePersist');
      expect(cbmSrc).toContain('checkQuotaAndPurgeMediaCaches');

      resetStoragePersistenceDiagnosticsForTests();
      const prodDeleted: string[] = [];
      const swMessages: unknown[] = [];
      const origStorageDesc = Object.getOwnPropertyDescriptor(navigator, 'storage');
      const origSwDesc = Object.getOwnPropertyDescriptor(navigator, 'serviceWorker');
      const origCachesDesc = Object.getOwnPropertyDescriptor(globalThis, 'caches');
      try {
        Object.defineProperty(navigator, 'storage', {
          configurable: true,
          value: {
            persisted: async () => true,
            persist: async () => true,
            estimate: async () => ({ usage: 86 * 1024 * 1024, quota: 100 * 1024 * 1024 }),
          },
        });
        Object.defineProperty(navigator, 'serviceWorker', {
          configurable: true,
          value: {
            controller: {
              postMessage: (msg: unknown) => swMessages.push(msg),
            },
          },
        });
        Object.defineProperty(globalThis, 'caches', {
          configurable: true,
          value: {
            open: async () => ({
              keys: async () => [],
              match: async () => undefined,
              put: async () => {},
              delete: async () => false,
            }),
            keys: async () => [SW_CACHE_NAME, SW_AUDIO_CACHE_NAME, SW_STROKES_CACHE_NAME],
            delete: async (name: string) => {
              prodDeleted.push(name);
              return true;
            },
          },
        });

        // Kích hoạt đúng hook khởi động của app thật (`src/main.ts` -> `initStoragePersistenceHooks()`)
        initStoragePersistenceHooks();
        await new Promise((r) => setTimeout(r, 25));
        expect(prodDeleted).toContain(SW_AUDIO_CACHE_NAME);
        expect(prodDeleted).toContain(SW_STROKES_CACHE_NAME);
        expect(prodDeleted).not.toContain(SW_CACHE_NAME);
        expect(swMessages).toContainEqual({ type: 'YUBAO_PURGE_MEDIA_CACHES' });

        // Kích hoạt thêm đường sau đăng nhập (`authService.ts` -> `onUserSignedInStoragePersist()`)
        prodDeleted.length = 0;
        swMessages.length = 0;
        await onUserSignedInStoragePersist();
        expect(prodDeleted).toContain(SW_AUDIO_CACHE_NAME);
        expect(prodDeleted).toContain(SW_STROKES_CACHE_NAME);
        expect(swMessages).toContainEqual({ type: 'YUBAO_PURGE_MEDIA_CACHES' });
        expect(safeScopedGetItem('yubao-brain-irt-v2:zh')).toBe('{"xp":500}');
      } finally {
        resetStoragePersistenceDiagnosticsForTests();
        if (origStorageDesc) Object.defineProperty(navigator, 'storage', origStorageDesc);
        if (origSwDesc) Object.defineProperty(navigator, 'serviceWorker', origSwDesc);
        if (origCachesDesc) Object.defineProperty(globalThis, 'caches', origCachesDesc);
      }
    } finally {
      if (origDesc) Object.defineProperty(globalThis, 'localStorage', origDesc);
    }
  });
});
