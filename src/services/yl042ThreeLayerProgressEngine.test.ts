/**
 * Bộ kiểm thử đơn vị tầng Engine cho YL-042 (SPEC-YL-042-TIEN-BO-3-LOP.md):
 * 1. Tách 3 lớp tiến độ độc lập: `coverage` (Đã học qua), `verified` (Đã kiểm chứng), `canDo` (Mục tiêu đời thường).
 * 2. Tài khoản hoàn thành 100% bài học nhưng `mockBestPct === 0`:
 *    - `coverage.coveragePct === 100`
 *    - `verified.hasVerifiedAttempt === false`, `verified.verifiedStage === null`
 *    - `levelBand` chứa `"Chưa kiểm chứng"` và KHÔNG khớp `/HSK\s*[1-4]|CEFR|A[12]|B[12]|JLPT|N[3-5]/i`.
 *    - `certLabel` giữ tiền tố `"Tiến độ nội bộ · "` và 0 chứa nhãn khảo thí HSK/CEFR/JLPT.
 * 3. `saveMockBestScore(lang, 80, 2)` lưu bền `verifiedStages[lang] === 2`, phản ánh đúng trên `getYubaoScore(lang).verified`.
 * 4. Bảng `STAGE_CAN_DO_VI` đủ 3 ngôn ngữ × 4 chặng, 0 chứa nhãn kỳ thi khảo thí.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { resetStorageDiagnosticsForTests } from './storageGuard';
import {
  calculateYubaoScoreFromMetrics,
  clearMockBestScores,
  getYubaoScore,
  loadMockBestScores,
  saveMockBestScore,
  STAGE_CAN_DO_VI,
  YUBAO_SCORE_DENOMINATORS,
} from './yubaoScore';

function installMemoryLocalStorage() {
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
}

const EXAM_LABEL_RE = /HSK\s*[1-4]|CEFR|A[12]|B[12]|JLPT|N[3-5]|Chứng nhận/i;

describe('YL-042 (Engine): Tách tiến độ 3 lớp độc lập & gỡ toàn bộ nhãn chứng chỉ giả trong yubaoScore', () => {
  beforeEach(() => {
    installMemoryLocalStorage();
    resetStorageDiagnosticsForTests();
    clearMockBestScores();
  });

  it('hoàn thành 100% bài học nhưng mockBestPct = 0 -> coverage 100%, verified = false/null, 0 nhãn HSK/CEFR/JLPT', () => {
    for (const lang of ['zh', 'en', 'ja'] as const) {
      const d = YUBAO_SCORE_DENOMINATORS[lang];
      const summary = calculateYubaoScoreFromMetrics({
        lang,
        completedSteps: d.targetSteps,
        targetSteps: d.targetSteps,
        symbolsMastered: d.targetSymbols,
        targetSymbols: d.targetSymbols,
        legendaries: d.targetLegendaries,
        targetLegendaries: d.targetLegendaries,
        mockBestPct: 0,
      });

      expect(summary.coverage.coveragePct).toBe(100);
      expect(summary.coverage.currentStage).toBe(4);
      expect(summary.verified.hasVerifiedAttempt).toBe(false);
      expect(summary.verified.passedInternalBenchmark).toBe(false);
      expect(summary.verified.verifiedStage).toBeNull();
      expect(summary.verified.statusLabelVi).toContain('Chưa kiểm chứng');
      expect(summary.levelBand).toContain('Chưa kiểm chứng');
      expect(summary.levelBand).not.toMatch(EXAM_LABEL_RE);
      expect(summary.certLabel).toContain('Tiến độ nội bộ ·');
      expect(summary.certLabel).not.toMatch(EXAM_LABEL_RE);
      expect(summary.canDo.unlockedCount).toBe(4);
      expect(summary.canDo.totalCount).toBe(4);
      expect(summary.canDo.currentCanDoVi).not.toMatch(EXAM_LABEL_RE);
    }
  });

  it('làm bài kiểm tra nội bộ đạt 80% ở Chặng 2 -> lưu verifiedStage = 2, không tuyên bố chứng chỉ khảo thí', () => {
    // Đạt 65% (< 70%) -> hasVerifiedAttempt = true nhưng chưa qua mốc nội bộ & verifiedStage = null
    expect(saveMockBestScore('zh', 65, 2)).toBe(true);
    const s65 = getYubaoScore('zh');
    expect(s65.verified.hasVerifiedAttempt).toBe(true);
    expect(s65.verified.passedInternalBenchmark).toBe(false);
    expect(s65.verified.verifiedStage).toBeNull();
    expect(s65.levelBand).toBe('Chặng 1 · Kiểm tra nội bộ 65%');
    expect(s65.levelBand).not.toMatch(EXAM_LABEL_RE);

    // Đạt 80% ở Chặng 2 -> passedInternalBenchmark = true & verifiedStage = 2
    expect(saveMockBestScore('zh', 80, 2)).toBe(true);
    expect(loadMockBestScores().verifiedStages?.zh).toBe(2);
    const s80 = getYubaoScore('zh');
    expect(s80.verified.hasVerifiedAttempt).toBe(true);
    expect(s80.verified.passedInternalBenchmark).toBe(true);
    expect(s80.verified.mockBestPct).toBe(80);
    expect(s80.verified.verifiedStage).toBe(2);
    expect(s80.verified.statusLabelVi).toContain('80%');
    expect(s80.canDo.unlockedCount).toBeGreaterThanOrEqual(2);
    expect(s80.levelBand).not.toMatch(EXAM_LABEL_RE);
  });

  it('STAGE_CAN_DO_VI đủ 3 ngôn ngữ × 4 chặng và không chứa tên kỳ thi HSK/CEFR/JLPT', () => {
    for (const lang of ['zh', 'en', 'ja'] as const) {
      for (const stage of [1, 2, 3, 4] as const) {
        const desc = STAGE_CAN_DO_VI[lang][stage];
        expect(desc.length).toBeGreaterThan(20);
        expect(desc).not.toMatch(EXAM_LABEL_RE);
      }
    }
  });
});
