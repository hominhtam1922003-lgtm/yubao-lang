/**
 * Hệ Thang Điểm Tiến Độ Nội Bộ Yubao Score (0–120) (`yubaoScore.ts` — DT2-073, DT2-074, DT2-075):
 * - Đối chiếu nội dung từng mục tiến độ theo danh mục khóa học thật (loại sạch chuỗi rác localStorage & khóa ma URL).
 * - Dùng mẫu số khớp khóa học thật của cả 3 ngôn ngữ (ZH: 302 bước / 729 chữ Hán / 28 Huyền Thoại;
 *   EN: 292 bước / 44 âm IPA / 16 Huyền Thoại; JA: 291 bước / 201 Kana+Kanji / 16 Huyền Thoại)
 *   để 25% khóa học (xong Chặng 1) luôn tương xứng Chặng 1 ở cả 3 ngôn ngữ, không gán nhãn đỉnh sớm.
 * - Hiển thị minh bạch là "Điểm tiến độ nội bộ" theo mục tiêu lộ trình (KHÔNG tuyên bố tương đương chứng chỉ độc lập).
 * - Khóa điểm thi thử tốt nhất theo `uid` tài khoản (`safeScopedGetItem/SetItem`).
 */
import type { ActiveLanguage } from './db';
import { loadLangProgress } from './langProgressStore';
import {
  getDuoCompletedNodeKeys,
  getDuoLegendaryKeys,
  getMasteredHanziList,
} from './mistakeBank';
import { unwrapSignedStore, wrapSignedStore } from './securityGuard';
import { safeScopedGetItem, safeScopedRemoveItem, safeScopedSetItem } from './storageGuard';

const MOCK_BEST_KEY = 'yubao-mock-best-v1';

/** Mẫu số khớp khóa học thật ở cả 3 ngôn ngữ (DT2-074 H69/H74). */
export const YUBAO_SCORE_DENOMINATORS: Record<
  ActiveLanguage,
  { targetSteps: number; targetSymbols: number; targetLegendaries: number }
> = {
  zh: { targetSteps: 302, targetSymbols: 729, targetLegendaries: 28 },
  en: { targetSteps: 292, targetSymbols: 44, targetLegendaries: 16 },
  ja: { targetSteps: 291, targetSymbols: 201, targetLegendaries: 16 },
};

// Mẫu định danh hợp lệ khớp danh mục khóa học thật (chặn rác localStorage + khóa ma topicId >= 29 / unitId >= 17 — DT2-073, DT2-074)
// EN/JA thực tế có tối đa 18 micro-lesson mỗi unit (EN u10/u11/u14 = 18; JA các unit 16–17) nên nới dải s1..s18.
const VALID_ZH_NODE_RE = /^(co-ban|bct|nang-cao):t([1-9]|1\d|2[0-8]):(l([1-9]|1[0-4])|comp|story|radio)$/;
const VALID_ZH_LEGENDARY_RE = /^(co-ban|bct|nang-cao):t([1-9]|1\d|2[0-8])$/;
const VALID_SINGLE_HANZI_RE = /^[\u4E00-\u9FFF]$/;
const VALID_LANG_STEP_RE = /^u([1-9]|1[0-6]):(s([1-9]|1[0-8])|story|radio)$/;
const VALID_EN_IPA_RE = /^\/?[^\s0-9]{1,8}\/?$/;
const VALID_JA_SYMBOL_RE = /^[\u3040-\u30FF\u4E00-\u9FFF]{1,3}$/;

export function countValidZhNodes(keys: readonly string[]): number {
  const valid = new Set<string>();
  for (const k of keys) {
    if (typeof k === 'string' && VALID_ZH_NODE_RE.test(k)) valid.add(k);
  }
  return valid.size;
}

export function countValidZhLegendaries(keys: readonly string[]): number {
  const valid = new Set<string>();
  for (const k of keys) {
    if (typeof k === 'string' && VALID_ZH_LEGENDARY_RE.test(k)) valid.add(k);
  }
  return valid.size;
}

export function countValidMasteredHanzi(chars: readonly string[]): number {
  const valid = new Set<string>();
  for (const c of chars) {
    if (typeof c === 'string' && VALID_SINGLE_HANZI_RE.test(c)) valid.add(c);
  }
  return valid.size;
}

export function countValidLangSteps(steps: readonly string[]): number {
  const valid = new Set<string>();
  for (const s of steps) {
    if (typeof s === 'string' && VALID_LANG_STEP_RE.test(s)) valid.add(s);
  }
  return valid.size;
}

export function countValidLangLegendaries(unitIds: readonly number[]): number {
  const valid = new Set<number>();
  for (const id of unitIds) {
    if (typeof id === 'number' && Number.isInteger(id) && id >= 1 && id <= 16) valid.add(id);
  }
  return valid.size;
}

export function countValidLangSymbols(lang: 'en' | 'ja', symbols: readonly string[]): number {
  const valid = new Set<string>();
  const re = lang === 'en' ? VALID_EN_IPA_RE : VALID_JA_SYMBOL_RE;
  for (const s of symbols) {
    if (typeof s !== 'string') continue;
    const trimmed = s.trim();
    if (!trimmed) continue;
    if (lang === 'en') {
      // Ký hiệu IPA hợp lệ tối đa 6 ký tự, không phải từ rác dài kiểu "garbage-1"
      if (trimmed.length <= 6 && !/[-_0-9]/.test(trimmed) && re.test(trimmed)) {
        valid.add(trimmed);
      }
    } else if (re.test(trimmed)) {
      valid.add(trimmed);
    }
  }
  return valid.size;
}

export interface MockBestRecord {
  zh?: number; // 0..100
  en?: number;
  ja?: number;
}

export function loadMockBestScores(): MockBestRecord {
  try {
    const raw = safeScopedGetItem(MOCK_BEST_KEY);
    if (!raw) return {};
    const verified = unwrapSignedStore<MockBestRecord>(MOCK_BEST_KEY, raw);
    if (!verified.ok || !verified.data) {
      // Mã kiểm tra toàn vẹn (checksum) không khớp do dữ liệu hỏng hoặc sửa tay trực tiếp -> tự reset về rỗng
      if (verified.tampered) {
        safeScopedRemoveItem(MOCK_BEST_KEY, 'yubaoScore:removeTampered');
      }
      return {};
    }
    return {
      zh: typeof verified.data.zh === 'number' ? Math.max(0, Math.min(100, Math.round(verified.data.zh))) : undefined,
      en: typeof verified.data.en === 'number' ? Math.max(0, Math.min(100, Math.round(verified.data.en))) : undefined,
      ja: typeof verified.data.ja === 'number' ? Math.max(0, Math.min(100, Math.round(verified.data.ja))) : undefined,
    };
  } catch {
    return {};
  }
}

export function saveMockBestScore(lang: ActiveLanguage, pct: number): boolean {
  const cur = loadMockBestScores();
  const prev = cur[lang] ?? 0;
  const clean = Math.max(0, Math.min(100, Math.round(pct)));
  if (clean > prev) {
    cur[lang] = clean;
    return safeScopedSetItem(MOCK_BEST_KEY, wrapSignedStore(MOCK_BEST_KEY, cur), `yubaoScore:saveMockBest(${lang})`);
  }
  return false;
}

export function clearMockBestScores(): void {
  safeScopedRemoveItem(MOCK_BEST_KEY, 'yubaoScore:clear');
}

export interface YubaoScoreSummary {
  lang: ActiveLanguage;
  score: number; // 0..120
  cefrBand: 'A1' | 'A2' | 'B1' | 'B2';
  /** Mức tiến độ nội bộ theo lộ trình 4 chặng (KHÔNG thay thế chứng chỉ khảo thí độc lập — DT2-073). */
  levelBand: string;
  /** Nhãn tiến độ nội bộ minh bạch theo lộ trình học (DT2-073, DT2-074). */
  certLabel: string;
  nextMilestone: number;
  mockBestPct: number;
}

export function calculateYubaoScoreFromMetrics(opts: {
  lang: ActiveLanguage;
  completedSteps: number;
  targetSteps: number;
  symbolsMastered: number;
  targetSymbols: number;
  legendaries: number;
  targetLegendaries?: number;
  mockBestPct: number;
}): YubaoScoreSummary {
  const stepPts = Math.min(60, Math.round((Math.max(0, opts.completedSteps) / Math.max(1, opts.targetSteps)) * 60));
  const symPts = Math.min(24, Math.round((Math.max(0, opts.symbolsMastered) / Math.max(1, opts.targetSymbols)) * 24));
  const targetLeg = Math.max(1, opts.targetLegendaries ?? 4);
  const legPts = Math.min(16, Math.round((Math.max(0, opts.legendaries) / targetLeg) * 16));
  const mockPts = Math.min(20, Math.round((Math.max(0, Math.min(100, opts.mockBestPct)) / 100) * 20));
  const score = Math.max(0, Math.min(120, stepPts + symPts + legPts + mockPts));

  const cefrBand: 'A1' | 'A2' | 'B1' | 'B2' =
    score >= 90 ? 'B2' : score >= 60 ? 'B1' : score >= 30 ? 'A2' : 'A1';

  // Nhãn minh bạch: điểm tiến độ nội bộ theo lộ trình (KHÔNG tuyên bố tương đương chứng chỉ khảo thí — DT2-073)
  const certLabel =
    opts.lang === 'zh'
      ? score >= 90
        ? 'Tiến độ nội bộ · Chặng 4 (Mục tiêu HSK 4)'
        : score >= 60
          ? 'Tiến độ nội bộ · Chặng 3 (Mục tiêu HSK 3)'
          : score >= 30
            ? 'Tiến độ nội bộ · Chặng 2 (Mục tiêu HSK 2)'
            : 'Tiến độ nội bộ · Chặng 1 (Mục tiêu HSK 1)'
      : opts.lang === 'en'
        ? score >= 90
          ? 'Tiến độ nội bộ · Chặng 4 (Mục tiêu B2)'
          : score >= 60
            ? 'Tiến độ nội bộ · Chặng 3 (Mục tiêu B1)'
            : score >= 30
              ? 'Tiến độ nội bộ · Chặng 2 (Mục tiêu A2)'
              : 'Tiến độ nội bộ · Chặng 1 (Mục tiêu A1)'
        : score >= 90
          ? 'Tiến độ nội bộ · Chặng 4 (Mục tiêu N3)'
          : score >= 60
            ? 'Tiến độ nội bộ · Chặng 3 (Mục tiêu N4)'
            : score >= 30
              ? 'Tiến độ nội bộ · Chặng 2 (Mục tiêu N5+)'
              : 'Tiến độ nội bộ · Chặng 1 (Mục tiêu N5)';

  const levelBand =
    opts.lang === 'zh'
      ? score >= 90
        ? 'Chặng 4 · HSK 4'
        : score >= 60
          ? 'Chặng 3 · HSK 3'
          : score >= 30
            ? 'Chặng 2 · HSK 2'
            : 'Chặng 1 · HSK 1'
      : opts.lang === 'en'
        ? `Chặng ${score >= 90 ? 4 : score >= 60 ? 3 : score >= 30 ? 2 : 1} · ${cefrBand}`
        : score >= 90
          ? 'Chặng 4 · N3'
          : score >= 60
            ? 'Chặng 3 · N4'
            : score >= 30
              ? 'Chặng 2 · N5+'
              : 'Chặng 1 · N5';

  const nextMilestone = score < 30 ? 30 : score < 60 ? 60 : score < 90 ? 90 : 120;

  return {
    lang: opts.lang,
    score,
    cefrBand,
    levelBand,
    certLabel,
    nextMilestone,
    mockBestPct: opts.mockBestPct,
  };
}

export function getYubaoScore(lang: ActiveLanguage): YubaoScoreSummary {
  const mocks = loadMockBestScores();
  const mockBestPct = mocks[lang] ?? 0;
  const denom = YUBAO_SCORE_DENOMINATORS[lang];

  if (lang === 'zh') {
    return calculateYubaoScoreFromMetrics({
      lang: 'zh',
      completedSteps: countValidZhNodes(getDuoCompletedNodeKeys()),
      targetSteps: denom.targetSteps,
      symbolsMastered: countValidMasteredHanzi(getMasteredHanziList()),
      targetSymbols: denom.targetSymbols,
      legendaries: countValidZhLegendaries(getDuoLegendaryKeys()),
      targetLegendaries: denom.targetLegendaries,
      mockBestPct,
    });
  }

  const lp = loadLangProgress(lang);
  return calculateYubaoScoreFromMetrics({
    lang,
    completedSteps: countValidLangSteps(lp.completedSteps),
    targetSteps: denom.targetSteps,
    symbolsMastered: countValidLangSymbols(lang, lp.masteredSymbols),
    targetSymbols: denom.targetSymbols,
    legendaries: countValidLangLegendaries(lp.legendaryUnits),
    targetLegendaries: denom.targetLegendaries,
    mockBestPct,
  });
}
