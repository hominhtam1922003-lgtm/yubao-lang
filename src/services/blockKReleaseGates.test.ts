import fs from 'node:fs';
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
import { CLOUD_BACKUP_DOC_ID, mapFirebaseError, type LangCloudBackup } from './authService';
import { exportDuoCloudSnapshot } from './mistakeBank';
import {
  clearContentVaultDiagnostics,
  fetchSealedContentResult,
  getContentVaultDiagnostics,
  resetVaultCacheForTests,
  resetVaultFetchThrottle,
  sealContentJsonToBytes,
} from './contentVault';
import {
  renderContentLoadErrorBanner,
  withContentFallback,
  type ContentLoadFailure,
} from './contentLoader';
import {
  computeIntegrityDigest,
  getUtf8ByteLength,
  MAX_BACKUP_BYTES,
  signBackupEnvelope,
  unwrapSignedStore,
  validateAndSanitizeBackup,
} from './securityGuard';
// @ts-expect-error ESM verification helper script
import { normalizeStrokeFilenames, verifyStrokes } from '../../scripts/verify-strokes.mjs';

const ROOT = path.resolve(__dirname, '..', '..');

describe('Block K Release Gates (DT2-045, DT2-046, DT2-052, DT2-053, DT2-054)', () => {
  it('DT2-045 + DT2-046 + DT2-052: 100% file nét tên <ký tự>.json, nạp thật qua HTTP, phủ 100% track & bộ thủ, 0 lệch số nét', async () => {
    const { ok, summary } = await verifyStrokes({ targetRoot: path.join(ROOT, 'public') });

    expect(summary.badFilenamesCount).toBe(0);
    expect(summary.invalidJsonCount).toBe(0);
    expect(summary.totalStrokeFiles).toBeGreaterThanOrEqual(1588);
    expect(summary.zhStageCoverage).toBe('729/729');
    expect(summary.trackWordsCoverage).toBe('448/448');
    const [trackCov, trackTot] = summary.trackAllCoverage.split('/').map(Number);
    expect(trackCov).toBe(trackTot);
    expect(trackTot).toBeGreaterThanOrEqual(777);
    expect(summary.radicalsCoverage).toBe('223/223');
    expect(summary.mismatchedRadicalStrokesCount).toBe(0);
    expect(summary.httpFailures).toEqual([]);
    expect(ok).toBe(true);

    // Kiểm tra trực tiếp 2 bộ thủ đã chốt lại theo hanzi-writer-data (DT2-052)
    const radicals = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'radicals.json'), 'utf8')).radicals as Record<
      string,
      { strokes: number }
    >;
    expect(radicals['廴'].strokes).toBe(2);
    expect(radicals['瓦'].strokes).toBe(4);
  });

  it('DT2-045: normalizeStrokeFilenames đổi tên an toàn #U<hex>.json về <ký tự>.json', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'yb-strokes-'));
    try {
      fs.writeFileSync(path.join(tmpDir, '#U4e00.json'), '{"strokes":["M0"],"medians":[[[0,0]]]}', 'utf8');
      fs.writeFileSync(path.join(tmpDir, '#U4e13.json'), '{"strokes":["M0"],"medians":[[[0,0]]]}', 'utf8');
      const res = normalizeStrokeFilenames(tmpDir);
      expect(res.renamed).toBe(2);
      expect(res.conflicts).toEqual([]);
      expect(fs.existsSync(path.join(tmpDir, '一.json'))).toBe(true);
      expect(fs.existsSync(path.join(tmpDir, '专.json'))).toBe(true);
      expect(fs.existsSync(path.join(tmpDir, '#U4e00.json'))).toBe(false);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('DT2-054: sw.js đồng bộ phiên bản với Content Vault, purge cache cũ (gồm yubao-lang-audio-v1), và network-first cho /strokes/', async () => {
    const swCode = fs.readFileSync(path.join(ROOT, 'public', 'sw.js'), 'utf8');
    expect(swCode).toContain(`const CACHE_NAME = '${SW_CACHE_NAME}';`);
    expect(swCode).toContain(`const STROKES_CACHE = '${SW_STROKES_CACHE_NAME}';`);
    expect(swCode).toContain(`const AUDIO_CACHE = '${SW_AUDIO_CACHE_NAME}';`);
    expect(CONTENT_VAULT_VER.endsWith(`-v${RELEASE_NUM}`)).toBe(true);
    expect(SW_AUDIO_CACHE_NAME).not.toBe('yubao-lang-audio-v1');

    // Mô phỏng chạy thật sw.js với CacheStorage & fetch
    const store = new Map<string, Map<string, Response>>();
    store.set('yubao-lang-v10', new Map());
    store.set('yubao-lang-v11', new Map());
    store.set('yubao-lang-audio-v1', new Map([['https://yubao.online/strokes/%E4%B8%80.json', new Response('{"stale":true}')]]));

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
      async match(req: Request) {
        for (const bucket of store.values()) {
          const hit = bucket.get(req.url);
          if (hit) return hit.clone();
        }
        return undefined;
      },
    };

    let fetchCalls = 0;
    let networkStrokeVersion = 1;
    let simulateOffline = false;
    const mockFetch = async (req: Request, init?: RequestInit) => {
      fetchCalls += 1;
      if (simulateOffline) throw new Error('Network offline');
      if (req.url.includes('/strokes/')) {
        expect(init?.cache).toBe('no-cache');
        if (req.url.includes('missing')) {
          return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain' } });
        }
        return new Response(JSON.stringify({ v: networkStrokeVersion, strokes: ['M0'], medians: [[[0, 0]]] }), {
          status: 200,
          headers: { 'content-type': 'application/json; charset=utf-8' },
        });
      }
      return new Response('ok', { status: 200 });
    };

    const listeners: Record<string, (ev: unknown) => void> = {};
    const swSelf = {
      location: { origin: 'https://yubao.online' },
      skipWaiting: () => {},
      clients: { claim: () => Promise.resolve() },
      addEventListener: (type: string, fn: (ev: unknown) => void) => {
        listeners[type] = fn;
      },
    };

    vm.runInNewContext(swCode, {
      self: swSelf,
      caches: mockCaches,
      fetch: mockFetch,
      URL,
      Request,
      Response,
      Promise,
      Set,
    });

    // 1. Activate phải xóa sạch v10, v11 và yubao-lang-audio-v1 cũ
    let waitPromise: Promise<unknown> = Promise.resolve();
    listeners.activate({
      waitUntil: (p: Promise<unknown>) => {
        waitPromise = p;
      },
    });
    await waitPromise;
    expect(store.has('yubao-lang-v10')).toBe(false);
    expect(store.has('yubao-lang-v11')).toBe(false);
    expect(store.has('yubao-lang-audio-v1')).toBe(false);

    // 2. Fetch /strokes/ lần 1 nhận v1 và lưu vào STROKES_CACHE
    const dispatchFetch = async (url: string): Promise<Response> => {
      let respPromise: Promise<Response> | null = null;
      listeners.fetch({
        request: new Request(url, { method: 'GET' }),
        respondWith: (p: Promise<Response>) => {
          respPromise = p;
        },
      });
      return await respPromise!;
    };

    const r1 = await dispatchFetch('https://yubao.online/strokes/%E4%B8%80.json');
    expect((await r1.json()).v).toBe(1);
    expect(store.get(SW_STROKES_CACHE_NAME)?.has('https://yubao.online/strokes/%E4%B8%80.json')).toBe(true);

    // 3. Đổi nội dung file nét lên v2 -> client nhận ngay v2 (không bị cache cũ giữ!)
    networkStrokeVersion = 2;
    const r2 = await dispatchFetch('https://yubao.online/strokes/%E4%B8%80.json');
    expect((await r2.json()).v).toBe(2);
    expect(fetchCalls).toBe(2);

    // 4. Rớt mạng -> vẫn rơi về bản v2 đã cache trong STROKES_CACHE
    simulateOffline = true;
    const rOffline = await dispatchFetch('https://yubao.online/strokes/%E4%B8%80.json');
    expect((await rOffline.json()).v).toBe(2);

    // 5. 404 không bao giờ được ghi vào STROKES_CACHE
    simulateOffline = false;
    const r404 = await dispatchFetch('https://yubao.online/strokes/missing.json');
    expect(r404.status).toBe(404);
    expect(store.get(SW_STROKES_CACHE_NAME)?.has('https://yubao.online/strokes/missing.json')).toBe(false);
  });

  it('DT2-053 + Việc 4: firestore.rules khớp docId backup_v3 + trần 512 KB (524.288 ký tự), map mã lỗi Firestore, không caller nào nuốt lỗi', () => {
    const rules = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8');
    expect(CLOUD_BACKUP_DOC_ID).toBe('backup_v3');
    expect(MAX_BACKUP_BYTES).toBe(512 * 1024);
    expect(rules).toContain(`docId == '${CLOUD_BACKUP_DOC_ID}'`);
    expect(rules).not.toContain(`docId == 'backup_v2'`);
    expect(rules).toContain(`request.resource.data.json.size() <= ${MAX_BACKUP_BYTES}`);
    expect(rules).toContain('512 KB tính theo ký tự');
    expect(rules).not.toContain('900.000 byte');

    // Kiểm tra giới hạn 524.288 ký tự khớp string.size() trong Firestore Rules + hàm đo byte UTF-8 an toàn
    const cjkSample = '一'.repeat(100);
    expect(cjkSample.length).toBe(100);
    expect(getUtf8ByteLength(cjkSample)).toBe(300);

    const charOverflow = 'a'.repeat(MAX_BACKUP_BYTES + 1);
    expect(validateAndSanitizeBackup(charOverflow, false).ok).toBe(false);

    // Kiểm tra mapFirebaseError cho đầy đủ mã lỗi Firestore (cả dạng trần và tiền tố firestore/)
    const fsCodes = [
      'permission-denied',
      'firestore/permission-denied',
      'unauthenticated',
      'unavailable',
      'deadline-exceeded',
      'resource-exhausted',
      'invalid-argument',
      'failed-precondition',
      'aborted',
      'cancelled',
    ];
    for (const code of fsCodes) {
      const msg = mapFirebaseError({ code, message: 'Missing or insufficient permissions.' });
      expect(msg).not.toContain('Missing or insufficient permissions.');
      expect(msg.length).toBeGreaterThan(20);
    }

    // Đảm bảo không còn lời gọi trần `void syncCloudProgress()` nuốt lỗi trong src/
    const walkTs = (dir: string, acc: string[] = []): string[] => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walkTs(p, acc);
        else if (e.name.endsWith('.ts') && !e.name.endsWith('.test.ts')) acc.push(p);
      }
      return acc;
    };
    const bareCalls: string[] = [];
    for (const file of walkTs(path.join(ROOT, 'src'))) {
      const src = fs.readFileSync(file, 'utf8');
      if (/void\s+syncCloudProgress\s*\(/.test(src)) {
        bareCalls.push(path.relative(ROOT, file));
      }
    }
    expect(bareCalls).toEqual([]);
  });

  it('DT2-050: contentVault phân biệt ok/empty/error, tăng bộ đếm fallback + banner lỗi UI, luồng thường không chạm throttle', async () => {
    clearContentVaultDiagnostics();
    resetVaultCacheForTests();
    resetVaultFetchThrottle();

    const origFetch = globalThis.fetch;
    let networkHits = 0;
    try {
      // 1. Giả lập file .ybc hỏng + file rỗng thật [] + file dữ liệu hợp lệ
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const url = String(input);
        networkHits += 1;
        if (url.includes('broken-stage')) {
          if (url.includes('.ybc')) {
            return new Response(new Uint8Array([0x00, 0x01, 0x02, 0x03, 0xff]), { status: 200 });
          }
          return new Response('Not found', { status: 404 });
        }
        if (url.includes('empty-stage')) {
          return new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } });
        }
        if (url.includes('good-stage')) {
          if (url.includes('.ybc')) {
            const sealed = sealContentJsonToBytes('content/good-stage/words.json', JSON.stringify([{ id: 'w1' }]));
            return new Response(Buffer.from(sealed), { status: 200 });
          }
          return new Response(JSON.stringify([{ id: 'w1' }]), { status: 200 });
        }
        return new Response('Server error', { status: 500 });
      }) as typeof fetch;

      // File rỗng thật -> status === 'empty', KHÔNG tăng vaultErrorCount
      const emptyRes = await fetchSealedContentResult<unknown[]>('content/empty-stage/words.json');
      expect(emptyRes.status).toBe('empty');
      expect(getContentVaultDiagnostics().vaultErrorCount).toBe(0);

      // File .ybc hỏng -> status === 'error' (code corrupt-vault), tăng vaultErrorCount
      const brokenRes = await fetchSealedContentResult<unknown[]>('content/broken-stage/words.json');
      expect(brokenRes.status).toBe('error');
      if (brokenRes.status === 'error') {
        expect(brokenRes.code).toBe('corrupt-vault');
      }
      expect(getContentVaultDiagnostics().vaultErrorCount).toBe(1);

      // Luồng học bình thường đọc lặp lại 60 lần cùng file hợp lệ -> hit cache, KHÔNG chạm throttle (40/30s)
      const hitsBefore = networkHits;
      for (let i = 0; i < 60; i++) {
        const okRes = await fetchSealedContentResult<{ id: string }[]>('content/good-stage/words.json');
        expect(okRes.status).toBe('ok');
      }
      expect(networkHits - hitsBefore).toBe(1);
      expect(getContentVaultDiagnostics().throttleHitCount).toBe(0);

      // withContentFallback tăng fallbackCount đúng số lần & sinh banner lỗi UI khác trạng thái trống
      const loadErrors: ContentLoadFailure[] = [];
      const fallbackData = await withContentFallback(
        'StoriesScreen:test',
        'content/broken-stage/readings.json',
        Promise.reject(new Error('File nội dung niêm phong bị hỏng: broken-stage/readings.ybc')),
        [] as unknown[],
        loadErrors,
      );
      expect(fallbackData).toEqual([]);
      expect(getContentVaultDiagnostics().fallbackCount).toBe(1);
      expect(loadErrors.length).toBe(1);
      const bannerHtml = renderContentLoadErrorBanner(loadErrors, 'Lỗi tải nội dung truyện');
      expect(bannerHtml).toContain('data-content-load-error');
      expect(bannerHtml).toContain('Lỗi tải nội dung truyện');
      expect(bannerHtml).toContain('broken-stage/readings.ybc');

      // Kiểm tra tĩnh: không còn .catch(() => []) im lặng trên loadStageWords/Lessons/Readings trong src/screens/
      const screensDir = path.join(ROOT, 'src', 'screens');
      const silentCatches: string[] = [];
      for (const file of fs.readdirSync(screensDir)) {
        if (!file.endsWith('.ts') || file.endsWith('.test.ts')) continue;
        const body = fs.readFileSync(path.join(screensDir, file), 'utf8');
        if (/loadStage(?:Words|Lessons|Readings)\([^)]*\)\.catch\s*\(\s*\(\)\s*=>\s*\[/.test(body)) {
          silentCatches.push(file);
        }
      }
      expect(silentCatches).toEqual([]);
    } finally {
      globalThis.fetch = origFetch;
      clearContentVaultDiagnostics();
      resetVaultCacheForTests();
      resetVaultFetchThrottle();
    }
  });

  it('DT2-072: mã kiểm tra toàn vẹn client phát hiện sửa vô ý/thiếu mã, chứng minh ranh giới giả mạo FNV-1a & gỡ bỏ tuyên bố chống sửa sai sự thật', () => {
    const sampleBackup: LangCloudBackup = {
      version: 2,
      exportedAt: '2026-12-09T04:00:00.000Z',
      progress: {
        id: 'main',
        xp: 120,
        weeklyXp: 120,
        weeklyResetKey: '2026-W50',
        gems: 80,
        streak: 3,
        bestStreak: 3,
        freezesLeft: 1,
        dailyXp: 50,
        dailyXpDate: '2026-12-09',
        activeDates: ['2026-12-09'],
        frozenDates: [],
        completedLessons: ['t1-1'],
        totalReviews: 10,
        updatedAt: '2026-12-09T04:00:00.000Z',
      },
      settings: {
        id: 'user',
        learnerName: 'Minh Tâm',
        activeLang: 'zh',
        track: 'co-ban',
        onboardingDone: true,
        startingLevel: 1,
        dailyGoalMinutes: 10,
        pinyinMode: 'all',
        theme: 'light',
        updatedAt: '2026-12-09T04:00:00.000Z',
      },
      cards: [],
      duoState: exportDuoCloudSnapshot(),
      langState: {},
    };

    // 1. Sửa tay file backup mà không tính lại checksum -> bị từ chối với integrityStatus = 'invalid'
    const validEnvelope = JSON.stringify(signBackupEnvelope(sampleBackup));
    const okRes = validateAndSanitizeBackup(validEnvelope, true);
    expect(okRes.ok).toBe(true);
    expect(okRes.integrityStatus).toBe('valid');

    const casuallyEdited = validEnvelope.replace('"xp":120', '"xp":9999');
    const editedRes = validateAndSanitizeBackup(casuallyEdited, true);
    expect(editedRes.ok).toBe(false);
    expect(editedRes.integrityStatus).toBe('invalid');

    // 2. File nhập tay thiếu mã kiểm tra toàn vẹn -> bị từ chối kèm cảnh báo rõ
    const unsignedJson = JSON.stringify(sampleBackup);
    const importUnsigned = validateAndSanitizeBackup(unsignedJson, true);
    expect(importUnsigned.ok).toBe(false);
    expect(importUnsigned.integrityStatus).toBe('missing');
    expect(importUnsigned.error).toContain('thiếu mã kiểm tra toàn vẹn');

    // 3. Khôi phục từ cloud định dạng cũ thiếu mã -> vẫn cho qua tương thích ngược nhưng gắn cờ warning rõ
    const cloudUnsigned = validateAndSanitizeBackup(unsignedJson, false);
    expect(cloudUnsigned.ok).toBe(true);
    expect(cloudUnsigned.integrityStatus).toBe('missing');
    expect(cloudUnsigned.warning).toContain('chưa có mã kiểm tra toàn vẹn');

    // 4. Test giả mạo (tái lập H62): chứng minh rõ ranh giới bảo mật phía client — kẻ đọc source có thể tự tính lại FNV-1a
    const forgedPayload = { zh: 100, en: 100, ja: 100 };
    const forgedDigest = computeIntegrityDigest(`yubao-mock-best-v1:${JSON.stringify(forgedPayload)}`);
    const forgedRaw = JSON.stringify({ d: forgedPayload, s: forgedDigest });
    expect(unwrapSignedStore('yubao-mock-best-v1', forgedRaw).ok).toBe(true);

    // 5. Không còn tuyên bố "chữ ký chống sửa" / "bảo vệ Ngọc" sai sự thật trong code & UI
    const secSrc = fs.readFileSync(path.join(ROOT, 'src', 'services', 'securityGuard.ts'), 'utf8');
    const scoreSrc = fs.readFileSync(path.join(ROOT, 'src', 'services', 'yubaoScore.ts'), 'utf8');
    const profileSrc = fs.readFileSync(path.join(ROOT, 'src', 'screens', 'ProfileScreen.ts'), 'utf8');
    expect(secSrc).not.toContain('chống sửa tay điểm/Ngọc');
    expect(secSrc).not.toContain('Chống Can Thiệp Dữ Liệu F12');
    expect(secSrc).not.toContain('sai chữ ký toàn vẹn');
    expect(secSrc).not.toContain('thiếu chữ ký toàn vẹn');
    expect(scoreSrc).not.toContain('Phát hiện sửa tay bằng F12');
    expect(profileSrc).not.toContain('Đã xác thực chữ ký');
  });

  it('CI workflow hardening (Tab K — sự cố 8bafe5ce & 11ec98ab): chống huỷ ngang deploy + phân luồng doc-only an toàn (fail-closed)', () => {
    const wf = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'deploy-pages.yml'), 'utf8');
    // 1. Không bao giờ huỷ ngang job deploy đang chạy khi có push dồn (mẫu chuẩn GitHub Pages)
    expect(wf).toMatch(/cancel-in-progress:\s*false/);
    expect(wf).not.toMatch(/cancel-in-progress:\s*true/);
    // 2. Có bước phân loại thay đổi doc-only với mặc định an toàn APP_CHANGED="true" (fail-closed)
    expect(wf).toContain('id: changes');
    expect(wf).toContain('APP_CHANGED="true"');
    expect(wf).toContain("grep -Ev '^(docs/|[^/]+\\.md$)'");
    // 3. Các bước test nặng (#17-#21) gắn điều kiện app_changed == 'true'; còn build + verify-dist + deploy luôn chạy để giữ YL-040 khớp HEAD
    const gatedMatches = wf.match(/if:\s*steps\.changes\.outputs\.app_changed\s*==\s*'true'/g) ?? [];
    expect(gatedMatches.length).toBeGreaterThanOrEqual(5);
    expect(wf).toContain('npm run qa:regression');
    expect(wf).toContain('npm run qa:secrets');
    expect(wf).toContain('npm run build');
  });
});
