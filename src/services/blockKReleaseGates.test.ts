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
import { CLOUD_BACKUP_DOC_ID, mapFirebaseError } from './authService';
import { getUtf8ByteLength, MAX_BACKUP_BYTES, validateAndSanitizeBackup } from './securityGuard';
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
    expect(summary.trackAllCoverage).toBe('777/777');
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

  it('DT2-053: firestore.rules khớp docId backup_v3 + trần 900.000 byte UTF-8, map mã lỗi Firestore, không caller nào nuốt lỗi', () => {
    const rules = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8');
    expect(CLOUD_BACKUP_DOC_ID).toBe('backup_v3');
    expect(rules).toContain(`docId == '${CLOUD_BACKUP_DOC_ID}'`);
    expect(rules).not.toContain(`docId == 'backup_v2'`);
    expect(rules).toContain(`request.resource.data.json.size() <= ${MAX_BACKUP_BYTES}`);

    // Kiểm tra đếm byte UTF-8 khớp quy ước json.size() của Firestore
    const cjkSample = '一'.repeat(100);
    expect(cjkSample.length).toBe(100);
    expect(getUtf8ByteLength(cjkSample)).toBe(300);

    // Chuỗi UTF-16 <= MAX_BACKUP_BYTES nhưng UTF-8 > MAX_BACKUP_BYTES phải bị chặn nhất quán với rules
    const multibyteOverflow = '中'.repeat(Math.floor(MAX_BACKUP_BYTES / 3) + 10);
    expect(multibyteOverflow.length).toBeLessThan(MAX_BACKUP_BYTES);
    expect(getUtf8ByteLength(multibyteOverflow)).toBeGreaterThan(MAX_BACKUP_BYTES);
    expect(validateAndSanitizeBackup(multibyteOverflow, false).ok).toBe(false);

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
});
