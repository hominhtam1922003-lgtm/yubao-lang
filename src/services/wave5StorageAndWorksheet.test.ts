// @vitest-environment happy-dom
/**
 * Bộ test hồi quy tự động — Khối A — Đợt mới: DT2-019 & DT2-010.
 * - DT2-019: Trần dung lượng riêng (LRU theo số mục & byte) cho cache audio + strokes từ 1 nguồn cấu hình duy nhất;
 *   dọn mục cũ nhất, giữ mục mới + tiến độ/sao lưu nguyên vẹn; gọi navigator.storage.persist() & storage.estimate().
 * - DT2-010: Worksheet ôn ở nhà in được cho phụ huynh lấy từ đúng nguồn ngân hàng lỗi + thẻ FSRS đến hạn
 *   của hồ sơ con (0 từ bịa mới, trang đáp án riêng); hồ sơ trống báo "Chưa có từ cần ôn", 0 lỗi.
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CACHE_BUDGET_CONFIG,
  SW_AUDIO_CACHE_NAME,
  SW_CACHE_NAME,
  SW_STROKES_CACHE_NAME,
} from '../config/releaseVersion';
import {
  enforceCacheBudgetLru,
  getStoragePersistenceDiagnostics,
  initStoragePersistenceHooks,
  onUserSignedInStoragePersist,
  putAssetInBudgetedCache,
  requestPersistentStorage,
  resetStoragePersistenceDiagnosticsForTests,
  sampleStorageEstimate,
  touchAssetInBudgetedCache,
  type CacheLike,
  type CacheStorageLike,
} from './cacheBudgetManager';
import { clearAllDbStores, getDb } from './db';
import { clearLangLocalData, recordLangMistake } from './langProgressStore';
import { clearMistakes, recordMistake } from './mistakeBank';
import {
  buildParentHomeWorksheet,
  renderPrintableWorksheetHtml,
} from './parentHomeWorksheet';
import {
  clearFamilyRosterForTests,
  createChildProfile,
  ensureFamilyRosterInitialized,
  switchActiveChildProfile,
} from './parentProfileStore';
import {
  addCardToSrs,
  ensureProgress,
  recordStudyActivity,
} from './srsEngine';
import { resetTrustedClockForTests } from './trustedClock';

const BASE_EPOCH_MS = Date.parse('2026-12-09T03:00:00.000Z');

function createMockCacheStorage() {
  const stores = new Map<string, Map<string, Response>>();

  const ensureBucket = (name: string): Map<string, Response> => {
    let bucket = stores.get(name);
    if (!bucket) {
      bucket = new Map<string, Response>();
      stores.set(name, bucket);
    }
    return bucket;
  };

  const api: CacheStorageLike = {
    async open(cacheName: string): Promise<CacheLike> {
      const bucket = ensureBucket(cacheName);
      return {
        async keys() {
          return Array.from(bucket.keys()).map((url) => ({ url }));
        },
        async match(req) {
          const url = typeof req === 'string' ? req : req.url;
          return bucket.get(url);
        },
        async put(req, res) {
          const url = typeof req === 'string' ? req : req.url;
          // Xóa trước nếu có để đảm bảo thứ tự chèn phản ánh đúng LRU trong Map
          if (bucket.has(url)) bucket.delete(url);
          bucket.set(url, res);
        },
        async delete(req) {
          const url = typeof req === 'string' ? req : req.url;
          return bucket.delete(url);
        },
      };
    },
    async keys() {
      return Array.from(stores.keys());
    },
    async delete(cacheName: string) {
      return stores.delete(cacheName);
    },
  };

  return { api, stores };
}

function makeSizedResponse(byteLength: number, contentType = 'audio/mpeg'): Response {
  const payload = new Uint8Array(byteLength);
  return new Response(payload, {
    status: 200,
    headers: {
      'content-type': contentType,
      'content-length': String(byteLength),
    },
  });
}

function installMemoryLocalStorage() {
  const map = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
  return map;
}

describe('Khối A — Đợt mới: DT2-019 (Trần cache LRU + Storage Persist) & DT2-010 (Worksheet phụ huynh)', () => {
  beforeEach(async () => {
    installMemoryLocalStorage();
    resetTrustedClockForTests(BASE_EPOCH_MS, -420);
    resetStoragePersistenceDiagnosticsForTests();
    clearMistakes();
    clearLangLocalData();
    clearFamilyRosterForTests();
    await clearAllDbStores();
  });

  // =========================================================================
  // DT2-019: Trần cache audio & strokes (LRU) + storage.persist() + storage.estimate()
  // =========================================================================
  describe('DT2-019 · Trần dung lượng cache audio/strokes (LRU) & xin quyền lưu bền', () => {
    it('trần cấu hình duy nhất tại releaseVersion.ts và đồng bộ tuyệt đối với public/sw.js', () => {
      expect(CACHE_BUDGET_CONFIG.audio.cacheName).toBe(SW_AUDIO_CACHE_NAME);
      expect(CACHE_BUDGET_CONFIG.strokes.cacheName).toBe(SW_STROKES_CACHE_NAME);
      expect(CACHE_BUDGET_CONFIG.shell.cacheName).toBe(SW_CACHE_NAME);
      expect(CACHE_BUDGET_CONFIG.audio.maxEntries).toBeGreaterThan(0);
      expect(CACHE_BUDGET_CONFIG.audio.maxBytes).toBeGreaterThan(0);
      expect(CACHE_BUDGET_CONFIG.strokes.maxEntries).toBeGreaterThan(0);
      expect(CACHE_BUDGET_CONFIG.strokes.maxBytes).toBeGreaterThan(0);

      // Đối chiếu đồng bộ giữa CACHE_BUDGET_CONFIG và public/sw.js (không có trần ẩn lệch nhau)
      const swPath = path.resolve(__dirname, '..', '..', 'public', 'sw.js');
      const swCode = fs.readFileSync(swPath, 'utf8');
      expect(swCode).toContain(`const CACHE_NAME = '${SW_CACHE_NAME}';`);
      expect(swCode).toContain(`const STROKES_CACHE = '${SW_STROKES_CACHE_NAME}';`);
      expect(swCode).toContain(`const AUDIO_CACHE = '${SW_AUDIO_CACHE_NAME}';`);
      expect(swCode).toContain(`audio: { maxEntries: ${CACHE_BUDGET_CONFIG.audio.maxEntries}, maxBytes: 15 * 1024 * 1024 }`);
      expect(swCode).toContain(`strokes: { maxEntries: ${CACHE_BUDGET_CONFIG.strokes.maxEntries}, maxBytes: 4 * 1024 * 1024 }`);
      expect(swCode).toContain('trimCacheLru(STROKES_CACHE, CACHE_BUDGET.strokes)');
      expect(swCode).toContain('trimCacheLru(AUDIO_CACHE, CACHE_BUDGET.audio)');
      expect(swCode).toContain('touchCacheEntry');
    });

    it('đổ cache audio & strokes vượt trần -> dọn đúng mục ít dùng nhất (LRU), giữ mục vừa dùng lại + giữ nguyên 100% tiến độ/sao lưu', async () => {
      // Tạo dữ kiện tiến độ + sao lưu thực sự trong IndexedDB và localStorage trước khi đổ tràn cache
      await recordStudyActivity({ xpEarned: 80, completedLessonId: 'zh:t1:l1', source: 'lesson', activityKey: 'zh:t1:l1' });
      await addCardToSrs({ itemId: 'w-keep-idb', facet: 'vocab', hanzi: '你好', pinyin: 'nǐ hǎo', meaningVi: 'xin chào' });
      localStorage.setItem('yubao-backup-sentinel', 'intact-progress');
      const progressBefore = await ensureProgress();

      const { api, stores } = createMockCacheStorage();

      // 1) Đổ cache AUDIO vượt trần số mục (override maxEntries = 4 để test nhanh gọn)
      for (let i = 1; i <= 4; i++) {
        await putAssetInBudgetedCache('audio', `https://yubao.online/audio/a${i}.mp3`, makeSizedResponse(20_000), {
          cachesApi: api,
          maxEntriesOverride: 4,
          maxBytesOverride: 500_000,
        });
      }
      // Chạm lại a1 (cache hit) -> a1 thành mới dùng nhất, nên a2 mới là mục ít dùng nhất (LRU)!
      await touchAssetInBudgetedCache('audio', 'https://yubao.online/audio/a1.mp3', { cachesApi: api });

      // Đổ thêm a5 và a6 vượt trần -> phải dọn a2 và a3, giữ nguyên a1 (vừa dùng lại), a4, a5, a6!
      await putAssetInBudgetedCache('audio', 'https://yubao.online/audio/a5.mp3', makeSizedResponse(20_000), {
        cachesApi: api,
        maxEntriesOverride: 4,
        maxBytesOverride: 500_000,
      });
      const audioRes = await putAssetInBudgetedCache('audio', 'https://yubao.online/audio/a6.mp3', makeSizedResponse(20_000), {
        cachesApi: api,
        maxEntriesOverride: 4,
        maxBytesOverride: 500_000,
      });

      const audioUrls = Array.from(stores.get(SW_AUDIO_CACHE_NAME)!.keys());
      expect(audioRes.remainingCount).toBe(4);
      expect(audioUrls).toContain('https://yubao.online/audio/a1.mp3');
      expect(audioUrls).toContain('https://yubao.online/audio/a5.mp3');
      expect(audioUrls).toContain('https://yubao.online/audio/a6.mp3');
      expect(audioUrls).not.toContain('https://yubao.online/audio/a2.mp3');
      expect(audioUrls).not.toContain('https://yubao.online/audio/a3.mp3');

      // 2) Đổ cache STROKES vượt trần DUNG LƯỢNG BYTE (maxBytes = 50 KB, mỗi file 20 KB -> chỉ giữ tối đa 2 file mới nhất!)
      await putAssetInBudgetedCache('strokes', 'https://yubao.online/strokes/s1.json', makeSizedResponse(20_000, 'application/json'), {
        cachesApi: api,
        maxEntriesOverride: 10,
        maxBytesOverride: 50_000,
      });
      await putAssetInBudgetedCache('strokes', 'https://yubao.online/strokes/s2.json', makeSizedResponse(20_000, 'application/json'), {
        cachesApi: api,
        maxEntriesOverride: 10,
        maxBytesOverride: 50_000,
      });
      const strokesRes = await putAssetInBudgetedCache('strokes', 'https://yubao.online/strokes/s3.json', makeSizedResponse(20_000, 'application/json'), {
        cachesApi: api,
        maxEntriesOverride: 10,
        maxBytesOverride: 50_000,
      });
      const strokeUrls = Array.from(stores.get(SW_STROKES_CACHE_NAME)!.keys());
      expect(strokesRes.remainingBytes).toBeLessThanOrEqual(50_000);
      expect(strokeUrls).toEqual(['https://yubao.online/strokes/s2.json', 'https://yubao.online/strokes/s3.json']);

      // 3) Dữ kiện tiến độ IndexedDB + localStorage phải CÒN NGUYÊN 100% sau khi dọn cache
      const progressAfter = await ensureProgress();
      const db = await getDb();
      expect(progressAfter.xp).toBe(progressBefore.xp);
      expect(progressAfter.completedLessons).toEqual(['zh:t1:l1']);
      expect(await db.get('cards', 'w-keep-idb:vocab')).toBeDefined();
      expect(localStorage.getItem('yubao-backup-sentinel')).toBe('intact-progress');
    });

    it('gọi navigator.storage.persist() sau tương tác đầu / sau đăng nhập và ghi storage.estimate() vào chẩn đoán', async () => {
      const persistMock = vi.fn(async () => true);
      const persistedMock = vi.fn(async () => false);
      const estimateMock = vi.fn(async () => ({ usage: 12 * 1024 * 1024, quota: 100 * 1024 * 1024 }));
      const mockStorageApi = {
        persist: persistMock,
        persisted: persistedMock,
        estimate: estimateMock,
      };

      // Gọi tường minh sau đăng nhập / tương tác
      const pRes = await requestPersistentStorage('post-login', { storageApi: mockStorageApi });
      expect(pRes.supported).toBe(true);
      expect(pRes.persisted).toBe(true);
      expect(persistMock).toHaveBeenCalledTimes(1);

      const est = await sampleStorageEstimate({ storageApi: mockStorageApi, autoTrimOnPressure: false });
      expect(est.supported).toBe(true);
      expect(est.usageMb).toBe(12);
      expect(est.quotaMb).toBe(100);
      expect(est.usageRatio).toBe(0.12);

      const diag = getStoragePersistenceDiagnostics();
      expect(diag.persisted).toBe(true);
      expect(diag.lastTrigger).toBe('post-login');
      expect(diag.estimate?.usageMb).toBe(12);

      // Kiểm tra khi áp lực bộ nhớ cao (>= 75%) tự động gọi dọn LRU cache audio/strokes
      const { api, stores } = createMockCacheStorage();
      const audioBucket = await api.open(SW_AUDIO_CACHE_NAME);
      for (let i = 0; i < CACHE_BUDGET_CONFIG.audio.maxEntries + 3; i++) {
        await audioBucket.put(`https://yubao.online/audio/p${i}.mp3`, makeSizedResponse(1024));
      }
      await sampleStorageEstimate({
        storageApi: { estimate: async () => ({ usage: 85 * 1024 * 1024, quota: 100 * 1024 * 1024 }) },
        cachesApi: api,
      });
      expect(stores.get(SW_AUDIO_CACHE_NAME)!.size).toBeLessThanOrEqual(CACHE_BUDGET_CONFIG.audio.maxEntries);

      // Xác minh wire thực tế vào main.ts và authService.ts
      const mainSrc = fs.readFileSync(path.resolve(__dirname, '..', 'main.ts'), 'utf8');
      const authSrc = fs.readFileSync(path.resolve(__dirname, 'authService.ts'), 'utf8');
      expect(mainSrc).toContain('initStoragePersistenceHooks');
      expect(authSrc).toContain('onUserSignedInStoragePersist');
      void initStoragePersistenceHooks;
      void onUserSignedInStoragePersist;
      void enforceCacheBudgetLru;
    });
  });

  // =========================================================================
  // DT2-010: Hoạt động ôn ở nhà & Worksheet in được cho phụ huynh
  // =========================================================================
  describe('DT2-010 · Worksheet ôn ở nhà in được cho phụ huynh (từ yếu + FSRS đến hạn, trang đáp án riêng)', () => {
    it('hồ sơ trống -> trả isEmpty=true, HTML hiện rõ "Chưa có từ cần ôn", 0 từ bịa mới, 0 lỗi', async () => {
      const ws = await buildParentHomeWorksheet();
      expect(ws.isEmpty).toBe(true);
      expect(ws.items).toEqual([]);
      expect(ws.homeActivities).toEqual([]);
      expect(ws.emptyMessageVi).toContain('Chưa có từ cần ôn');

      const html = renderPrintableWorksheetHtml(ws);
      expect(html).toContain('data-worksheet-empty="1"');
      expect(html).toContain('Chưa có từ cần ôn');
      expect(html).not.toContain('data-worksheet-answer-page="1"');
    });

    it('hồ sơ có từ yếu (ngân hàng lỗi ZH/EN + thẻ FSRS đến hạn) -> worksheet chứa ĐÚNG các từ đó, có trang đáp án riêng cho phụ huynh', async () => {
      // 1) Gieo từ yếu ZH trong mistakeBank
      recordMistake({
        id: 'w-zh-1',
        hanzi: '谢谢',
        pinyin: 'xiè xie',
        meaningVi: 'cảm ơn',
        exampleHanzi: '谢谢你！',
        exampleVi: 'Cảm ơn bạn!',
      });
      recordMistake({
        id: 'w-zh-1',
        hanzi: '谢谢',
        pinyin: 'xiè xie',
        meaningVi: 'cảm ơn',
      });

      // 2) Gieo từ yếu EN trong langProgressStore
      recordLangMistake('en', {
        id: 'en-u1-w2',
        unitId: 1,
        text: 'morning',
        phonetic: '/ˈmɔːnɪŋ/',
        meaningVi: 'buổi sáng',
        example: { target: 'Good morning!', vi: 'Chào buổi sáng!' },
      });

      // 3) Gieo 1 thẻ FSRS ĐẾN HẠN (quá khứ) và 1 thẻ FSRS CHƯA ĐẾN HẠN (tương lai, không được lọt vào worksheet!)
      const dueRec = await addCardToSrs({
        itemId: 'w-zh-due',
        facet: 'vocab',
        hanzi: '再见',
        pinyin: 'zài jiàn',
        meaningVi: 'tạm biệt',
        tags: ['topic-1'],
      });
      const futureRec = await addCardToSrs({
        itemId: 'w-zh-future',
        facet: 'vocab',
        hanzi: '苹果',
        pinyin: 'píng guǒ',
        meaningVi: 'quả táo',
        tags: ['topic-1'],
      });
      const db = await getDb();
      await db.put('cards', { ...dueRec, card: { ...dueRec.card, due: new Date(BASE_EPOCH_MS - 3600_000) } });
      await db.put('cards', { ...futureRec, card: { ...futureRec.card, due: new Date(BASE_EPOCH_MS + 10 * 86_400_000) } });

      const ws = await buildParentHomeWorksheet({ nowMs: BASE_EPOCH_MS });
      expect(ws.isEmpty).toBe(false);
      const ids = ws.items.map((x) => x.id);
      expect(ids).toEqual(['w-zh-1', 'en-u1-w2', 'w-zh-due']);
      // Thẻ chưa đến hạn & không bị sai KHÔNG được lọt vào worksheet
      expect(ids).not.toContain('w-zh-future');
      // Hoạt động ôn ở nhà không màn hình bám đúng từ yếu thật của con
      expect(ws.homeActivities.length).toBeGreaterThanOrEqual(1);
      expect(ws.homeActivities[0].targetTerms).toContain('谢谢');

      const html = renderPrintableWorksheetHtml(ws);
      // Trang 1 (cho con) & Trang 2 (đáp án riêng cho phụ huynh có page-break-before: always)
      expect(html).toContain('data-worksheet-student-page="1"');
      expect(html).toContain('data-worksheet-answer-page="1"');
      expect(html).toContain('page-break-before: always');
      expect(html).toContain('Trang đáp án dành riêng cho phụ huynh');

      // Kiểm chứng Trang 1 KHÔNG lộ đáp án từ đích ('谢谢', 'morning', '再见') trong bảng bài tập của con,
      // trong khi Trang 2 chứa đầy đủ cả 3 đáp án!
      const [studentHalf, answerHalf] = html.split('data-worksheet-answer-page="1"');
      expect(studentHalf).toContain('cảm ơn');
      expect(studentHalf).toContain('buổi sáng');
      expect(studentHalf).toContain('tạm biệt');
      expect(answerHalf).toContain('谢谢');
      expect(answerHalf).toContain('morning');
      expect(answerHalf).toContain('再见');
      expect(html).not.toContain('苹果');
    });

    it('hỗ trợ đọc đúng hồ sơ con cô lập trong parentProfileStore (không trộn từ yếu giữa Bé A và Bé B)', async () => {
      const roster0 = await ensureFamilyRosterInitialized();
      const childAId = roster0.activeProfileId!;
      recordMistake({ id: 'w-child-a', hanzi: '学习', pinyin: 'xué xí', meaningVi: 'học tập' });

      const createdB = await createChildProfile({ name: 'Bé B', ageBand: '4-6', activateNow: true });
      expect(createdB.ok).toBe(true);
      const childBId = createdB.profile!.id;

      // Bé B mới tạo (đang active) -> worksheet Bé B phải trống "Chưa có từ cần ôn"
      const wsB = await buildParentHomeWorksheet({ profileId: childBId });
      expect(wsB.isEmpty).toBe(true);

      // Đọc worksheet của Bé A (từ snapshot cô lập) -> phải chứa đúng '学习' của Bé A!
      const wsA = await buildParentHomeWorksheet({ profileId: childAId });
      expect(wsA.isEmpty).toBe(false);
      expect(wsA.items.map((x) => x.id)).toEqual(['w-child-a']);

      // Chuyển lại Bé A xác nhận dữ kiện vẫn cô lập sạch
      await switchActiveChildProfile(childAId);
      const wsAActive = await buildParentHomeWorksheet({ profileId: childAId });
      expect(wsAActive.items.map((x) => x.id)).toEqual(['w-child-a']);
    });
  });
});
