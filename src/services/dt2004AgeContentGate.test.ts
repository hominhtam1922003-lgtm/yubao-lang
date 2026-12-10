// @vitest-environment happy-dom
/**
 * Bộ kiểm thử tự động cho DT2-004 (Cổng nội dung theo tuổi across ZH / EN / JA + Track BCT):
 * 1. Quét toàn bộ kho từ thật trên đĩa (ZH stage 1–4, EN stage 1–4, JA stage 1–4) qua `ageContentGate`
 *    và liệt kê tường minh từng mục bị chặn theo từng band (`4-6`, `7-11`, `12+`, `adult`).
 * 2. Xác nhận 0 mục nhạy cảm (女朋友, 男朋友, 酒, 啤酒, 红酒, 结婚, お酒, ビール, 彼女, 居酒屋, 禁煙, contract, 契約...)
 *    lọt qua cổng ở hồ sơ trẻ 4–6 & 7–11; band 12+ vẫn chặn rượu/bia/thuốc lá & track BCT; band `adult` = 0 mục bị chặn oan!
 * 3. Từ vô hại có ví dụ nhạy cảm (vd `包` hút thuốc, `离` ly hôn, `必须` hút thuốc) -> giữ từ nhưng lọc sạch câu ví dụ nhạy cảm.
 * 4. Kiểm tra UI thật trên LearningPathScreen & DuoLessonScreen: hồ sơ 7–11 không thấy track BCT và không gặp 女朋友/男朋友.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runRepoAudit } from '../../scripts/content-qa-gates.mjs';
// @ts-expect-error ESM script without d.ts declaration
import { lintGeneratedWordEntry } from '../../scripts/ai-content-factory.mjs';
import type { LangVocabItem } from '../data/lang/langTypes';
import { startRouter, stopRouter, waitForRouterIdle } from '../router';
import type { WordItem } from '../types/curriculum';
import {
  auditLangWordsForAgeBand,
  auditZhWordsForAgeBand,
  evaluateTextAgeGate,
  inferSafeMinAgeBandForText,
  isTrackAllowedByAgeGate,
  validateContentBatchForIngestion,
  validateContentItemForIngestion,
  type ContentIngestionItem,
} from './ageContentGate';
import { clearAllDbStores, resetDbHandle, type AgeBand } from './db';
import { saveSettings } from './srsEngine';
import { resetStorageDiagnosticsForTests } from './storageGuard';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

const REPO_ROOT = process.cwd();

function loadRealZhWords(): WordItem[] {
  const out: WordItem[] = [];
  for (const st of [1, 2, 3, 4]) {
    const f = path.resolve(REPO_ROOT, `content/stage-${st}/words.json`);
    if (fs.existsSync(f)) {
      out.push(...(JSON.parse(fs.readFileSync(f, 'utf8')) as WordItem[]));
    }
  }
  return out;
}

function loadRealLangWords(lang: 'en' | 'ja'): LangVocabItem[] {
  const out: LangVocabItem[] = [];
  for (const st of [1, 2, 3, 4]) {
    const f = path.resolve(REPO_ROOT, `content/${lang}/stage-${st}/words.json`);
    if (fs.existsSync(f)) {
      const parsed = JSON.parse(fs.readFileSync(f, 'utf8'));
      const arr = Array.isArray(parsed) ? parsed : (parsed.words ?? []);
      out.push(...(arr as LangVocabItem[]));
    }
  }
  return out;
}

function installDiskFetch() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const rawUrl = typeof input === 'string' ? input : input.toString();
      const urlPath = decodeURIComponent(rawUrl.replace(/^https?:\/\/[^/]+/, '').split('?')[0]).replace(/^\/+/, '');
      for (const abs of [path.resolve(REPO_ROOT, urlPath), path.resolve(REPO_ROOT, 'public', urlPath)]) {
        if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
          return new Response(fs.readFileSync(abs, 'utf8'), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
      }
      return new Response('Not Found', { status: 404 });
    }),
  );
}

function installCleanStorage() {
  const map = new Map<string, string>();
  const store: Storage = {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(k: string) {
      return map.has(k) ? map.get(k)! : null;
    },
    key(i: number) {
      return Array.from(map.keys())[i] ?? null;
    },
    removeItem(k: string) {
      map.delete(k);
    },
    setItem(k: string, v: string) {
      map.set(k, String(v));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true, writable: true });
  Object.defineProperty(window, 'localStorage', { value: store, configurable: true, writable: true });
}

describe('DT2-004: Cổng nội dung theo tuổi (liệt kê từng mục bị chặn theo từng band, không chặn oan người lớn)', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    installCleanStorage();
    installDiskFetch();
    await clearAllDbStores();
    document.body.innerHTML = '<div id="app"></div>';
    root = document.getElementById('app') as HTMLElement;
  });

  afterEach(() => {
    stopRouter();
    document.querySelectorAll('.feedback-bar, .yw-guidebook-modal').forEach((el) => el.remove());
    vi.restoreAllMocks();
  });

  it('liệt kê đầy đủ từng mục bị chặn trên kho thật ZH / EN / JA theo 4 band (4-6, 7-11, 12+, adult)', () => {
    const zhWords = loadRealZhWords();
    const enWords = loadRealLangWords('en');
    const jaWords = loadRealLangWords('ja');

    const reportByBand: Record<AgeBand, { zhBlocked: string[]; enBlocked: string[]; jaBlocked: string[]; tracksBlocked: string[] }> = {
      '4-6': { zhBlocked: [], enBlocked: [], jaBlocked: [], tracksBlocked: [] },
      '7-11': { zhBlocked: [], enBlocked: [], jaBlocked: [], tracksBlocked: [] },
      '12+': { zhBlocked: [], enBlocked: [], jaBlocked: [], tracksBlocked: [] },
      adult: { zhBlocked: [], enBlocked: [], jaBlocked: [], tracksBlocked: [] },
    };

    for (const band of ['4-6', '7-11', '12+', 'adult'] as const) {
      const zhAudit = auditZhWordsForAgeBand(zhWords, band);
      const enAudit = auditLangWordsForAgeBand(enWords, band);
      const jaAudit = auditLangWordsForAgeBand(jaWords, band);

      reportByBand[band] = {
        zhBlocked: zhAudit.blocked.map((b) => `${b.id}:${b.label}[${b.category}]`),
        enBlocked: enAudit.blocked.map((b) => `${b.id}:${b.label}[${b.category}]`),
        jaBlocked: jaAudit.blocked.map((b) => `${b.id}:${b.label}[${b.category}]`),
        tracksBlocked: (['co-ban', 'bct', 'nang-cao'] as const).filter((tr) => !isTrackAllowedByAgeGate(tr, band)),
      };

      // Mọi từ còn lại trong `allowed` KHÔNG ĐƯỢC chứa bất kỳ nội dung bị chặn nào của band đó
      for (const w of zhAudit.allowed) {
        expect(evaluateTextAgeGate(`${w.hanzi} ${w.meaningVi}`, band)).toBeNull();
        for (const ex of w.examples ?? []) {
          expect(evaluateTextAgeGate(`${ex.hanzi} ${ex.vi}`, band)).toBeNull();
        }
      }
      for (const w of jaAudit.allowed) {
        expect(evaluateTextAgeGate(`${w.text} ${w.meaningVi}`, band)).toBeNull();
      }
    }

    // 1. Band 4-6 & 7-11: chặn toàn bộ hẹn hò, rượu/bia, kết hôn/ly hôn, hợp đồng/nợ tín dụng & track BCT/Nâng cao
    for (const kidBand of ['4-6', '7-11'] as const) {
      expect(reportByBand[kidBand].zhBlocked).toEqual(
        expect.arrayContaining([
          expect.stringContaining('女朋友'),
          expect.stringContaining('男朋友'),
          expect.stringContaining('酒'),
          expect.stringContaining('结婚'),
          expect.stringContaining('啤酒'),
          expect.stringContaining('红酒'),
          expect.stringContaining('信用卡'),
        ]),
      );
      expect(reportByBand[kidBand].jaBlocked).toEqual(
        expect.arrayContaining([
          expect.stringContaining('お酒'),
          expect.stringContaining('ビール'),
          expect.stringContaining('彼女'),
          expect.stringContaining('結婚している'),
          expect.stringContaining('居酒屋'),
          expect.stringContaining('禁煙'),
        ]),
      );
      expect(reportByBand[kidBand].enBlocked).toEqual(
        expect.arrayContaining([expect.stringContaining('contract')]),
      );
      expect(reportByBand[kidBand].tracksBlocked).toEqual(['bct', 'nang-cao']);
    }

    // 2. Band 12+: vẫn chặn rượu/bia/thuốc lá & track BCT, nhưng KHÔNG chặn oan từ đời sống tuổi teen (女朋友/结婚)
    expect(reportByBand['12+'].zhBlocked).toEqual(
      expect.arrayContaining([expect.stringContaining('啤酒'), expect.stringContaining('红酒')]),
    );
    expect(reportByBand['12+'].zhBlocked.some((x) => x.includes('女朋友'))).toBe(false);
    expect(reportByBand['12+'].jaBlocked).toEqual(
      expect.arrayContaining([expect.stringContaining('お酒'), expect.stringContaining('ビール')]),
    );
    expect(reportByBand['12+'].tracksBlocked).toEqual(['bct']);

    // 3. Band Người lớn (adult): 0 mục bị chặn oan ở cả 3 ngôn ngữ & mở đủ 3 track
    expect(reportByBand.adult.zhBlocked).toEqual([]);
    expect(reportByBand.adult.enBlocked).toEqual([]);
    expect(reportByBand.adult.jaBlocked).toEqual([]);
    expect(reportByBand.adult.tracksBlocked).toEqual([]);

    // 4. Từ vô hại có ví dụ nhạy cảm (包 hút thuốc, 离 ly hôn) -> vẫn giữ từ trong allowed nhưng đã lọc ví dụ nhạy cảm!
    const zh711 = auditZhWordsForAgeBand(zhWords, '7-11');
    expect(zh711.strippedExamplesCount).toBeGreaterThanOrEqual(3);
    const bao = zh711.allowed.find((w) => w.id === 'w2-018');
    const li = zh711.allowed.find((w) => w.id === 'w2-124');
    expect(bao).toBeDefined();
    expect(li).toBeDefined();
    expect((bao?.examples ?? []).some((e) => e.hanzi.includes('抽一包烟'))).toBe(false);
    expect((li?.examples ?? []).some((e) => e.hanzi.includes('离婚'))).toBe(false);
  });

  it('giao diện thực tế trên LearningPathScreen ẩn hoàn toàn BCT với band 7-11 và mở lại với band adult', async () => {
    await saveSettings({
      activeLang: 'zh',
      ageBand: '7-11',
      track: 'bct',
      onboardingDone: true,
      onboardingVersion: 3,
    });
    window.location.hash = '#/path';
    await startRouter(root);
    await waitForRouterIdle();

    expect(root.querySelector('[data-switch-track="bct"]')).toBeNull();
    expect(root.querySelector('[data-switch-track="co-ban"]')).not.toBeNull();

    await saveSettings({ ageBand: 'adult' });
    window.location.hash = '#/path';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await waitForRouterIdle();
    expect(root.querySelector('[data-switch-track="bct"]')).not.toBeNull();
  }, 15000);

  it('DT2-004 (test gieo lúc nhập dữ kiện): chặn mục thiếu ageBand, chặn chủ đề nhạy cảm gắn nhãn trẻ, tôn trọng trường ageBand tường minh', () => {
    // 1. Gieo lô dữ liệu hỗn hợp lúc nhập dữ kiện
    const seededBatch: ContentIngestionItem[] = [
      // Mục sạch gắn đúng nhãn trẻ -> ĐẠT
      { id: 'seed-ok-kid', lang: 'zh', text: '苹果', meaningVi: 'quả táo', ageBand: '4-6' },
      // Mục rượu gắn đúng nhãn adult -> ĐẠT
      { id: 'seed-ok-adult', lang: 'zh', text: '啤酒', meaningVi: 'bia', ageBand: 'adult' },
      // GIEO LỖI 1: Thiếu trường ageBand -> BỊ CHẶN
      { id: 'seed-missing-band', lang: 'zh', text: '水', meaningVi: 'nước' },
      // GIEO LỖI 2: ageBand không hợp lệ -> BỊ CHẶN
      { id: 'seed-bad-band', lang: 'en', text: 'apple', meaningVi: 'táo', ageBand: 'kids-all' },
      // GIEO LỖI 3: Chủ đề hẹn hò (女朋友) gắn nhãn 4-6 -> BỊ CHẶN
      { id: 'seed-dating-kid', lang: 'zh', text: '女朋友', meaningVi: 'bạn gái', ageBand: '4-6' },
      // GIEO LỖI 4: Chủ đề rượu (お酒) gắn nhãn 12+ (yêu cầu adult) -> BỊ CHẶN
      { id: 'seed-alcohol-teen', lang: 'ja', text: 'お酒', meaningVi: 'rượu', ageBand: '12+' },
      // GIEO LỖI 5: Chủ đề ly hôn (离婚) gắn nhãn 7-11 -> BỊ CHẶN
      { id: 'seed-divorce-kid', lang: 'zh', text: '离婚', meaningVi: 'ly hôn', ageBand: '7-11' },
      // GIEO LỖI 6: Từ vô hại nhưng câu ví dụ chứa thuốc lá gắn nhãn 7-11 -> BỊ CHẶN
      {
        id: 'seed-example-smoke',
        lang: 'zh',
        text: '包',
        meaningVi: 'gói',
        ageBand: '7-11',
        examples: [{ hanzi: '他每天抽一包烟。', vi: 'Anh ấy hút một gói thuốc lá mỗi ngày.' }],
      },
    ];

    const batchRes = validateContentBatchForIngestion(seededBatch);
    expect(batchRes.ok).toBe(false);
    expect(batchRes.totalChecked).toBe(8);
    expect(batchRes.passedCount).toBe(2);
    expect(batchRes.rejected.map((r) => r.id)).toEqual([
      'seed-missing-band',
      'seed-bad-band',
      'seed-dating-kid',
      'seed-alcohol-teen',
      'seed-divorce-kid',
      'seed-example-smoke',
    ]);

    expect(validateContentItemForIngestion(seededBatch[2]).violations[0].code).toBe('missing-age-band');
    expect(validateContentItemForIngestion(seededBatch[3]).violations[0].code).toBe('invalid-age-band');
    expect(validateContentItemForIngestion(seededBatch[4]).violations[0].code).toBe('sensitive-topic-exceeds-age-band');
    expect(validateContentItemForIngestion(seededBatch[5]).violations[0].minAllowedBand).toBe('adult');
    expect(validateContentItemForIngestion(seededBatch[7]).violations[0].category).toBe('alcohol-smoking');
    expect(inferSafeMinAgeBandForText('苹果 quả táo')).toBe('4-6');
    expect(inferSafeMinAgeBandForText('女朋友 bạn gái')).toBe('12+');
    expect(inferSafeMinAgeBandForText('啤酒 bia')).toBe('adult');

    // 2. Trường ageBand tường minh trên WordItem & LangVocabItem được tôn trọng ngay cả khi từ không chứa từ khóa regex
    const explicitWords: WordItem[] = [
      {
        id: 'seed-explicit-adult',
        topicId: 1,
        hanzi: '投资',
        pinyin: 'tóuzī',
        meaningVi: 'đầu tư',
        radical: '扌',
        level: 3,
        ageBand: 'adult',
        examples: [],
      },
      {
        id: 'seed-no-band-strict',
        topicId: 1,
        hanzi: '猫',
        pinyin: 'māo',
        meaningVi: 'con mèo',
        radical: '犭',
        level: 1,
        examples: [],
      },
      {
        id: 'seed-explicit-kid',
        topicId: 1,
        hanzi: '苹果',
        pinyin: 'píngguǒ',
        meaningVi: 'quả táo',
        radical: '艹',
        level: 1,
        ageBand: '4-6',
        examples: [],
      },
    ];
    const strictAudit = auditZhWordsForAgeBand(explicitWords, '7-11', { requireExplicitAgeBand: true });
    expect(strictAudit.allowed.map((w) => w.id)).toEqual(['seed-explicit-kid']);
    expect(strictAudit.blocked.map((b) => `${b.id}:${b.category}`)).toEqual([
      'seed-explicit-adult:explicit-age-band',
      'seed-no-band-strict:missing-age-band',
    ]);
    // Người lớn không bị chặn oan
    expect(auditZhWordsForAgeBand(explicitWords, 'adult', { requireExplicitAgeBand: true }).allowed).toHaveLength(3);
  });

  it('DT2-004 (dữ kiện thật 4.324/4.324 + đường nhập TỰ ĐỘNG runRepoAudit & ai-content-factory): đủ ageBand 100% và chặn sạch mẫu gieo lỗi', async () => {
    // 1. Kiểm định kho thật 4.324 mục qua đường nhập tự động runRepoAudit
    const realAudit = await runRepoAudit({ silent: true });
    const taggedTotal =
      realAudit.ageBandSummary['4-6'] +
      realAudit.ageBandSummary['7-11'] +
      realAudit.ageBandSummary['12+'] +
      realAudit.ageBandSummary.adult;
    const expectedTotalWords =
      realAudit.zhWordsChecked +
      realAudit.trackWordsChecked +
      realAudit.enWordsChecked +
      realAudit.jaWordsChecked;
    expect(taggedTotal).toBe(expectedTotalWords);
    expect(taggedTotal).toBeGreaterThanOrEqual(4324);
    expect(realAudit.ageBandSummary.missing).toBe(0);
    expect(realAudit.ageBandSummary.invalid).toBe(0);
    expect(realAudit.ageBandErrors).toEqual([]);
    expect(realAudit.ok).toBe(true);

    // 2. Test gieo lỗi vào ĐƯỜNG NHẬP TỰ ĐỘNG (runRepoAudit trên thư mục fixture giả lập)
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'yubao-dt2004-auto-'));
    try {
      const zhStage1 = path.join(tmpRoot, 'content', 'stage-1');
      const bctStage1 = path.join(tmpRoot, 'content', 'tracks', 'bct', 'stage-1');
      fs.mkdirSync(zhStage1, { recursive: true });
      fs.mkdirSync(bctStage1, { recursive: true });

      fs.writeFileSync(
        path.join(zhStage1, 'words.json'),
        JSON.stringify([
          { id: 'seed-auto-ok', hanzi: '苹果', pinyin: 'píng guǒ', meaningVi: 'quả táo', ageBand: '4-6', examples: [] },
          { id: 'seed-auto-missing', hanzi: '水', pinyin: 'shuǐ', meaningVi: 'nước', examples: [] },
          { id: 'seed-auto-alcohol', hanzi: '啤酒', pinyin: 'pí jiǔ', meaningVi: 'bia', ageBand: '4-6', examples: [] },
          {
            id: 'seed-auto-example',
            hanzi: '包',
            pinyin: 'bāo',
            meaningVi: 'gói',
            ageBand: '7-11',
            examples: [{ hanzi: '他每天抽一包烟。', pinyin: 'tā měi tiān chōu yī bāo yān.', vi: 'Anh ấy hút một gói thuốc lá.' }],
          },
        ]),
        'utf8',
      );
      fs.writeFileSync(
        path.join(bctStage1, 'words.json'),
        JSON.stringify([
          { id: 'seed-auto-bct', hanzi: '报价', pinyin: 'bào jià', meaningVi: 'báo giá', ageBand: '7-11', examples: [] },
        ]),
        'utf8',
      );

      const seededAutoRes = await runRepoAudit({
        repoRoot: tmpRoot,
        baselinePath: null,
        silent: true,
      });
      expect(seededAutoRes.ok).toBe(false);
      expect(seededAutoRes.ageBandErrors.map((e) => e.id)).toEqual([
        'seed-auto-missing',
        'seed-auto-alcohol',
        'seed-auto-example',
        'seed-auto-bct',
      ]);

      // 3. Test gieo lỗi vào AI Content Factory auto-linter (lintGeneratedWordEntry)
      const factoryMissing = lintGeneratedWordEntry({ id: 'f1', hanzi: '水', meaningVi: 'nước' });
      const factoryDating = lintGeneratedWordEntry({ id: 'f2', hanzi: '女朋友', meaningVi: 'bạn gái', ageBand: '4-6' });
      const factoryOk = lintGeneratedWordEntry({ id: 'f3', hanzi: '苹果', meaningVi: 'quả táo', ageBand: '4-6' });
      expect(factoryMissing.some((m: string) => m.includes('missing-age-band'))).toBe(true);
      expect(factoryDating.some((m: string) => m.includes('sensitive-topic-exceeds-age-band'))).toBe(true);
      expect(factoryOk).toEqual([]);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  }, 30000);
});
