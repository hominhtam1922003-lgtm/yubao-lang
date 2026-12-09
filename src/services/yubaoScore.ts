/**
 * Hệ Thang Điểm Năng Lực Chuẩn Hóa Yubao Score (0–120) (`yubaoScore.ts`):
 * Quy đổi minh bạch tiến độ học + ký tự/âm đã thuộc + huy hiệu Huyền Thoại + điểm Thi thử
 * sang chuẩn HSK 1–4 (Trung) · CEFR A1–B2 (Anh) · JLPT N5–N3 (Nhật).
 */
import type { ActiveLanguage } from './db';
import { loadLangProgress } from './langProgressStore';
import {
  getDuoCompletedNodeKeys,
  getDuoLegendaryKeys,
  getMasteredHanziList,
} from './mistakeBank';
import { unwrapSignedStore, wrapSignedStore } from './securityGuard';
import { safeStorageGetItem, safeStorageRemoveItem, safeStorageSetItem } from './storageGuard';

const MOCK_BEST_KEY = 'yubao-mock-best-v1';

export interface MockBestRecord {
  zh?: number; // 0..100
  en?: number;
  ja?: number;
}

export function loadMockBestScores(): MockBestRecord {
  try {
    const raw = safeStorageGetItem(MOCK_BEST_KEY);
    if (!raw) return {};
    const verified = unwrapSignedStore<MockBestRecord>(MOCK_BEST_KEY, raw);
    if (!verified.ok || !verified.data) {
      // Mã kiểm tra toàn vẹn (checksum) không khớp do dữ liệu hỏng hoặc sửa tay trực tiếp -> tự reset về rỗng
      if (verified.tampered) {
        safeStorageRemoveItem(MOCK_BEST_KEY, 'yubaoScore:removeTampered');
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
    return safeStorageSetItem(MOCK_BEST_KEY, wrapSignedStore(MOCK_BEST_KEY, cur), `yubaoScore:saveMockBest(${lang})`);
  }
  return false;
}

export function clearMockBestScores(): void {
  safeStorageRemoveItem(MOCK_BEST_KEY, 'yubaoScore:clear');
}

export interface YubaoScoreSummary {
  lang: ActiveLanguage;
  score: number; // 0..120
  cefrBand: 'A1' | 'A2' | 'B1' | 'B2';
  /** Nhãn cấp độ đúng theo từng chứng chỉ: HSK 1–4 (Trung), CEFR A1–B2 (Anh), JLPT N5–N3 (Nhật). */
  levelBand: string;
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
  mockBestPct: number;
}): YubaoScoreSummary {
  const stepPts = Math.min(60, Math.round((opts.completedSteps / Math.max(1, opts.targetSteps)) * 60));
  const symPts = Math.min(24, Math.round((opts.symbolsMastered / Math.max(1, opts.targetSymbols)) * 24));
  const legPts = Math.min(16, opts.legendaries * 4);
  const mockPts = Math.min(20, Math.round((Math.max(0, Math.min(100, opts.mockBestPct)) / 100) * 20));
  const score = Math.max(0, Math.min(120, stepPts + symPts + legPts + mockPts));

  const cefrBand: 'A1' | 'A2' | 'B1' | 'B2' =
    score >= 90 ? 'B2' : score >= 60 ? 'B1' : score >= 30 ? 'A2' : 'A1';

  const certLabel =
    opts.lang === 'zh'
      ? score >= 90
        ? 'HSK 4+ · Thành thạo'
        : score >= 60
          ? 'HSK 3 · Trung cấp'
          : score >= 30
            ? 'HSK 2 · Sơ trung'
            : 'HSK 1 · Nhập môn'
      : opts.lang === 'en'
        ? score >= 90
          ? 'CEFR B2 · Độc lập cao'
          : score >= 60
            ? 'CEFR B1 · Giao tiếp vững'
            : score >= 30
              ? 'CEFR A2 · Đời sống'
              : 'CEFR A1 · Nhập môn'
        : score >= 90
          ? 'JLPT N3+ · Trung cấp'
          : score >= 60
            ? 'JLPT N4 · Đời sống'
            : score >= 30
              ? 'JLPT N5+ · Giao tiếp'
              : 'JLPT N5 · Nhập môn';

  const levelBand =
    opts.lang === 'zh'
      ? score >= 90
        ? 'HSK 4'
        : score >= 60
          ? 'HSK 3'
          : score >= 30
            ? 'HSK 2'
            : 'HSK 1'
      : opts.lang === 'en'
        ? `CEFR ${cefrBand}`
        : score >= 90
          ? 'JLPT N3'
          : score >= 60
            ? 'JLPT N4'
            : score >= 30
              ? 'JLPT N5+'
              : 'JLPT N5';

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

  if (lang === 'zh') {
    return calculateYubaoScoreFromMetrics({
      lang: 'zh',
      completedSteps: getDuoCompletedNodeKeys().length,
      targetSteps: 90,
      symbolsMastered: getMasteredHanziList().length,
      targetSymbols: 180,
      legendaries: getDuoLegendaryKeys().length,
      mockBestPct,
    });
  }

  const lp = loadLangProgress(lang);
  return calculateYubaoScoreFromMetrics({
    lang,
    completedSteps: lp.completedSteps.length,
    targetSteps: 80,
    symbolsMastered: lp.masteredSymbols.length,
    targetSymbols: lang === 'en' ? 44 : 120,
    legendaries: lp.legendaryUnits.length,
    mockBestPct,
  });
}
