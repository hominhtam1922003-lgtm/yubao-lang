import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import type { LangVocabItem } from '../data/lang/langTypes';
import type { WordItem } from '../types/curriculum';
import { clearAllDbStores, resetDbHandle } from './db';
import {
  buildEnFinalConsonantDrill,
  classifyEnFinalConsonant,
  CURATED_EN_FINAL_CONSONANT_SETS,
} from './enFinalConsonantDrill';
import {
  buildJaDurationDrill,
  classifyJaDurationFeature,
  countJaMorae,
  CURATED_JA_DURATION_MINIMAL_PAIRS,
  formatJaMoraBeatPattern,
} from './jaDurationDrill';
import {
  build14DayRetentionCheckSession,
  computeDelayedRetentionStats,
  getDue14DayRetentionUnits,
  record14DayRetentionCheckResult,
  recordUnitCompletedAt,
} from './retentionCheck14Day';
import { ensureProgress, getAllCards } from './srsEngine';
import { resetStorageDiagnosticsForTests, setActiveAccountScope } from './storageGuard';
import { resetTrustedClockForTests, syncServerClock } from './trustedClock';

const rootDir = process.cwd();

function loadEnAllWords(): LangVocabItem[] {
  const out: LangVocabItem[] = [];
  for (let st = 1; st <= 4; st++) {
    const raw = JSON.parse(fs.readFileSync(path.join(rootDir, `content/en/stage-${st}/words.json`), 'utf8'));
    const list: LangVocabItem[] = Array.isArray(raw) ? raw : raw.words ?? [];
    out.push(...list);
  }
  return out;
}

function loadJaAllWords(): LangVocabItem[] {
  const out: LangVocabItem[] = [];
  for (let st = 1; st <= 4; st++) {
    const raw = JSON.parse(fs.readFileSync(path.join(rootDir, `content/ja/stage-${st}/words.json`), 'utf8'));
    const list: LangVocabItem[] = Array.isArray(raw) ? raw : raw.words ?? [];
    out.push(...list);
  }
  return out;
}

const enManifest: Record<string, string> = JSON.parse(
  fs.readFileSync(path.join(rootDir, 'public/audio/en/manifest.json'), 'utf8'),
);
const jaManifest: Record<string, string> = JSON.parse(
  fs.readFileSync(path.join(rootDir, 'public/audio/ja/manifest.json'), 'utf8'),
);

function installMemoryLocalStorage(): void {
  const store = new Map<string, string>();
  const mock = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', {
    value: mock,
    configurable: true,
    writable: true,
  });
}

const SAMPLE_UNIT_ZH_WORDS: WordItem[] = [
  { id: 'w-001', hanzi: '你好', pinyin: 'nǐ hǎo', meaningVi: 'xin chào', radical: '亻', level: 1, examples: [] },
  { id: 'w-002', hanzi: '谢谢', pinyin: 'xiè xie', meaningVi: 'cảm ơn', radical: '讠', level: 1, examples: [] },
  { id: 'w-003', hanzi: '再见', pinyin: 'zài jiàn', meaningVi: 'tạm biệt', radical: '冂', level: 1, examples: [] },
  { id: 'w-004', hanzi: '老师', pinyin: 'lǎo shī', meaningVi: 'giáo viên', radical: '耂', level: 1, examples: [] },
  { id: 'w-005', hanzi: '学生', pinyin: 'xué shēng', meaningVi: 'học sinh', radical: '子', level: 1, examples: [] },
  { id: 'w-006', hanzi: '朋友', pinyin: 'péng you', meaningVi: 'bạn bè', radical: '月', level: 1, examples: [] },
];

describe('YL-154(b) & YL-154(d): Retention Check 14 ngày + Drill âm cuối EN + Drill độ dài JA', () => {
  beforeEach(async () => {
    installMemoryLocalStorage();
    resetStorageDiagnosticsForTests();
    resetTrustedClockForTests();
    setActiveAccountScope('yl154_learner');
    resetDbHandle();
    await clearAllDbStores();
  });

  it('YL-154(b) (SPEC-VONG-HOC 7): giả lập trustedClock nhảy +14 ngày sau unitCompletedAt -> kích hoạt 5–8 câu không gợi ý, đẩy câu sai lên FSRS và tính delayedRetentionPct tách biệt', async () => {
    const startProg = await recordUnitCompletedAt('zh:co-ban:t1', '2026-12-01');
    expect(startProg.unitCompletedAt?.['zh:co-ban:t1']).toBe('2026-12-01');

    // Mới 10 ngày -> CHƯA kích hoạt
    expect(getDue14DayRetentionUnits(startProg, '2026-12-11').length).toBe(0);

    // Giả lập trustedClock nhảy đúng +14 ngày (2026-12-15) -> TỰ KÍCH HOẠT!
    const due = getDue14DayRetentionUnits(startProg, '2026-12-15');
    expect(due.length).toBe(1);
    expect(due[0].unitKey).toBe('zh:co-ban:t1');
    expect(due[0].daysElapsed).toBe(14);

    // Sinh 6 câu kiểm tra trì hoãn (trong biên 5–8 câu, không gợi ý, ẩn Pinyin)
    const qs = build14DayRetentionCheckSession({
      unitKey: 'zh:co-ban:t1',
      lang: 'zh',
      unitZhWords: SAMPLE_UNIT_ZH_WORDS,
      questionCount: 6,
    });
    expect(qs.length).toBeGreaterThanOrEqual(5);
    expect(qs.length).toBeLessThanOrEqual(8);
    for (const q of qs) {
      expect(q.noHintBeforeAnswer).toBe(true);
      expect(q.hidePinyinBeforeAnswer).toBe(true);
    }

    // Nộp kết quả: 4 đúng / 2 sai -> 2 câu sai phải được đẩy ngay vào thẻ FSRS + cập nhật delayedRetentionPct = 67%
    const result = await record14DayRetentionCheckResult(
      'zh:co-ban:t1',
      qs.map((q, idx) => ({
        itemId: q.itemId,
        lang: 'zh',
        targetText: q.targetText,
        phonetic: q.targetPhonetic,
        meaningVi: q.answer,
        ok: idx < 4,
      })),
      '2026-12-15',
    );

    expect(result.correct).toBe(4);
    expect(result.total).toBe(6);
    expect(result.fsrsLapsedCount).toBe(2);
    expect(result.stats.delayedRetentionPct).toBe(67);

    // Kiểm thẻ FSRS đã nhận tag retention-14d-lapse / mistake cho 2 từ sai
    const cards = await getAllCards();
    const lapsedCards = cards.filter((c) => c.tags.includes('retention-14d-lapse'));
    expect(lapsedCards.length).toBe(2);

    // Sau khi hoàn tất Retention Check -> không còn nằm trong danh sách đến hạn nữa
    const afterProg = await ensureProgress();
    expect(getDue14DayRetentionUnits(afterProg, '2026-12-20').length).toBe(0);
    expect(computeDelayedRetentionStats(afterProg).delayedRetentionPct).toBe(67);

    // Kiểm tra thêm với trustedClock nhảy +15 ngày thật qua syncServerClock
    const todayProg = await recordUnitCompletedAt('en:u1');
    syncServerClock(Date.now() + 15 * 86_400_000);
    const dueWithClock = getDue14DayRetentionUnits(todayProg);
    expect(dueWithClock.some((u) => u.unitKey === 'en:u1')).toBe(true);
  });

  it('YL-154(d) EN (SPEC-VONG-HOC 7): khai thác kho EN thật sinh cặp đối lập âm cuối (5 họ phụ âm cuối) với 100% file MP3 tồn tại thật', () => {
    const enWords = loadEnAllWords();
    expect(enWords.length).toBeGreaterThanOrEqual(1200);
    expect(CURATED_EN_FINAL_CONSONANT_SETS.length).toBe(5);

    const eligibleCount = enWords.filter((w) => !w.text.includes(' ') && classifyEnFinalConsonant(w) !== null).length;
    expect(eligibleCount).toBeGreaterThanOrEqual(500);

    const drill = buildEnFinalConsonantDrill({
      words: enWords,
      audioManifest: enManifest,
      questionCount: 8,
      seed: 2026,
    });
    expect(drill.length).toBe(8);
    for (const q of drill) {
      expect(q.tailHighlightFraction).toBe(0.3);
      expect(q.hideTextBeforeAnswer).toBe(true);
      expect(q.target.audio).toBeTruthy();
      expect(fs.existsSync(path.join(rootDir, 'public', q.target.audio!.replace(/^\/+/, '')))).toBe(true);
      expect(q.options.length).toBeGreaterThanOrEqual(2);
      for (const opt of q.options) {
        expect(opt.audio).toBeTruthy();
        expect(fs.existsSync(path.join(rootDir, 'public', opt.audio!.replace(/^\/+/, '')))).toBe(true);
      }
    }
  });

  it('YL-154(d) JA (SPEC-VONG-HOC 7): khai thác kho JA thật (trường âm + âm ngắt っ) sinh bài tập độ dài với nhịp phách mora & 100% file MP3 tồn tại thật', () => {
    const jaWords = loadJaAllWords();
    expect(jaWords.length).toBeGreaterThanOrEqual(1000);
    expect(CURATED_JA_DURATION_MINIMAL_PAIRS.length).toBe(7);

    // Kiểm tra đếm mora & nhịp phách chuẩn
    expect(countJaMorae('おばさん')).toBe(4);
    expect(countJaMorae('おばあさん')).toBe(5);
    expect(countJaMorae('きって')).toBe(3);
    expect(formatJaMoraBeatPattern('おばあさん')).toBe('● ● — ● ●');
    expect(formatJaMoraBeatPattern('きって')).toBe('● ◌ ●');

    const longVowelCount = jaWords.filter((w) => {
      const f = classifyJaDurationFeature(w);
      return f === 'long-vowel' || f === 'both';
    }).length;
    const geminateCount = jaWords.filter((w) => {
      const f = classifyJaDurationFeature(w);
      return f === 'geminate' || f === 'both';
    }).length;
    expect(longVowelCount).toBeGreaterThanOrEqual(50);
    expect(geminateCount).toBeGreaterThanOrEqual(50);

    const drill = buildJaDurationDrill({
      words: jaWords,
      audioManifest: jaManifest,
      focus: 'all',
      questionCount: 8,
      seed: 2026,
    });
    expect(drill.length).toBe(8);
    // Đảm bảo có đủ cả trường âm lẫn âm ngắt trong phiên
    expect(drill.some((q) => q.feature === 'long-vowel' || q.feature === 'both')).toBe(true);
    expect(drill.some((q) => q.feature === 'geminate' || q.feature === 'both')).toBe(true);

    for (const q of drill) {
      expect(q.hideMoraPatternBeforeAnswer).toBe(true);
      expect(q.target.moraPattern.length).toBeGreaterThan(0);
      expect(q.target.audio).toBeTruthy();
      expect(fs.existsSync(path.join(rootDir, 'public', q.target.audio!.replace(/^\/+/, '')))).toBe(true);
      for (const opt of q.options) {
        expect(opt.audio).toBeTruthy();
        expect(fs.existsSync(path.join(rootDir, 'public', opt.audio!.replace(/^\/+/, '')))).toBe(true);
      }
    }
  });
});
