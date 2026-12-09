/**
 * Bộ tính độ phủ từ vựng thật `knownPercent` cho bài đọc ZH từ `taught_set` (`readingCoverage.ts`) — YL-016.
 *
 * Chốt quy ước tính `knownPercent` minh bạch theo `SO-LOI-DOT-1.md` Mục YL-016:
 * 1. Bỏ qua dấu câu, chữ số, Latin và khoảng trắng (không vào mẫu số).
 * 2. Danh từ riêng chuẩn của giáo trình (`玉宝`, `小玲`, `小明`, `北京`, `上海`...) không phạt thành từ lạ.
 * 3. Token Hán tự được tính là **đã học (`known`)** khi khớp nguyên từ trong `taughtWords` HOẶC mọi ký tự Hán của từ
 *    đều đã nằm trong `taughtChars` và không bị gắn cờ `isNew` / không thuộc `reading.newWords`.
 * 4. Quy ước xử lý token ngoài từ điển (OOV — đặc biệt ở Stage 4): **TÍNH VÀO MẪU SỐ như token chưa học**
 *    (`oovPolicy: 'count-as-unknown'`) để `knownPercent` không bao giờ phóng đại độ dễ ảo; đồng thời xuất riêng
 *    `oovTokens` và `leakedHigherStageTokens` để Tab C/K rà sửa triệt để đoạn rò rỉ.
 */

import type { ReadingItem, WordItem } from '../types/curriculum';
import { toSimplifiedHanzi } from '../utils/hanziScript';

export const READING_KNOWN_PERCENT_POLICY = {
  oovPolicy: 'count-as-unknown',
  excludePunctuationAndLatin: true,
  treatProperNounsAsKnown: true,
  allowSingleCharDecompositionForCompounds: true,
} as const;

export const DEFAULT_ZH_PROPER_NOUNS: ReadonlySet<string> = new Set([
  '玉宝', '小玲', '小明', '小红', '小华', '小美', '小王', '小李', '大卫', '玛丽', '安娜',
  '中国', '北京', '上海', '广州', '成都', '四川', '长安', '西湖', '越南', '河内', '胡志明',
]);

export interface ReadingCoverageReport {
  readingId: string;
  stage: number;
  topicId: number;
  declaredKnownPercent: number;
  /** Số % đã học do máy tính trực tiếp từ `taught_set` theo quy ước `READING_KNOWN_PERCENT_POLICY`. */
  computedKnownPercent: number;
  /** Độ lệch tuyệt đối giữa số khai tay cũ và số máy tính thật. */
  driftPoints: number;
  totalHanziTokens: number;
  knownTokens: number;
  declaredNewTokens: string[];
  leakedHigherStageTokens: string[];
  oovTokens: string[];
  isLeakFree: boolean;
}

function extractHanziOnly(raw: string): string {
  return toSimplifiedHanzi(raw || '').replace(/[^\u4e00-\u9fff]/g, '');
}

/**
 * Tính `knownPercent` bằng máy cho 1 bài đọc ZH dựa trên tập từ đã dạy (`taughtWords`) và toàn bộ kho (`allCorpusWords`).
 */
export function computeRealReadingKnownPercent(
  reading: ReadingItem,
  opts: {
    taughtWords: readonly Pick<WordItem, 'hanzi' | 'level' | 'topicId'>[];
    allCorpusWords?: readonly Pick<WordItem, 'hanzi' | 'level' | 'topicId'>[];
    properNouns?: ReadonlySet<string>;
  },
): ReadingCoverageReport {
  const properNouns = opts.properNouns ?? DEFAULT_ZH_PROPER_NOUNS;
  const taughtWordSet = new Set<string>();
  const taughtCharSet = new Set<string>();

  for (const w of opts.taughtWords) {
    const clean = extractHanziOnly(w.hanzi);
    if (!clean) continue;
    taughtWordSet.add(clean);
    for (const ch of clean) taughtCharSet.add(ch);
  }

  const corpusWordStage = new Map<string, number>();
  for (const w of opts.allCorpusWords ?? opts.taughtWords) {
    const clean = extractHanziOnly(w.hanzi);
    if (!clean) continue;
    const prev = corpusWordStage.get(clean);
    const lv = Number(w.level) || 1;
    if (prev === undefined || lv < prev) {
      corpusWordStage.set(clean, lv);
    }
  }

  const declaredNewSet = new Set<string>(
    (reading.newWords ?? []).map((w) => extractHanziOnly(w)).filter(Boolean),
  );

  let totalHanziTokens = 0;
  let knownTokens = 0;
  const declaredNewTokens: string[] = [];
  const leakedHigherStageTokens: string[] = [];
  const oovTokens: string[] = [];

  for (const para of reading.paragraphs ?? []) {
    const tokens: Array<{ w: string; pinyin: string; isNew?: boolean }> =
      Array.isArray(para.tokens) && para.tokens.length > 0
        ? para.tokens
        : Array.from(extractHanziOnly(para.hanzi)).map((ch) => ({ w: ch, pinyin: '' }));

    for (const tok of tokens) {
      const clean = extractHanziOnly(tok.w);
      if (!clean) continue; // Bỏ qua dấu câu, số, Latin

      totalHanziTokens += 1;

      if (properNouns.has(clean)) {
        knownTokens += 1;
        continue;
      }

      const isExplicitNew = Boolean(tok.isNew) || declaredNewSet.has(clean);
      if (isExplicitNew) {
        declaredNewTokens.push(clean);
        continue;
      }

      const exactKnown = taughtWordSet.has(clean);
      const charsAllKnown =
        clean.length > 1 && Array.from(clean).every((ch) => taughtCharSet.has(ch));

      if (exactKnown || charsAllKnown) {
        knownTokens += 1;
        continue;
      }

      const stageInCorpus = corpusWordStage.get(clean);
      if (stageInCorpus !== undefined && stageInCorpus > reading.stage) {
        leakedHigherStageTokens.push(clean);
      } else if (stageInCorpus !== undefined) {
        // Từ thuộc cùng stage nhưng ở topic sau bài đọc này
        leakedHigherStageTokens.push(clean);
      } else {
        oovTokens.push(clean);
      }
    }
  }

  const computedKnownPercent =
    totalHanziTokens > 0 ? Math.round((knownTokens / totalHanziTokens) * 100) : 100;
  const declaredKnownPercent = Number.isFinite(reading.knownPercent) ? Math.round(reading.knownPercent) : 0;

  return {
    readingId: reading.id,
    stage: reading.stage,
    topicId: reading.topicId,
    declaredKnownPercent,
    computedKnownPercent,
    driftPoints: Math.abs(declaredKnownPercent - computedKnownPercent),
    totalHanziTokens,
    knownTokens,
    declaredNewTokens: Array.from(new Set(declaredNewTokens)),
    leakedHigherStageTokens: Array.from(new Set(leakedHigherStageTokens)),
    oovTokens: Array.from(new Set(oovTokens)),
    isLeakFree: leakedHigherStageTokens.length === 0,
  };
}

/**
 * Tạo bản sao `ReadingItem` với trường `knownPercent` được máy tính lại chính xác từ `taught_set` (sai lệch = 0).
 */
export function hydrateReadingWithRealKnownPercent(
  reading: ReadingItem,
  opts: {
    taughtWords: readonly Pick<WordItem, 'hanzi' | 'level' | 'topicId'>[];
    allCorpusWords?: readonly Pick<WordItem, 'hanzi' | 'level' | 'topicId'>[];
  },
): ReadingItem {
  const report = computeRealReadingKnownPercent(reading, opts);
  return {
    ...reading,
    knownPercent: report.computedKnownPercent,
  };
}

/**
 * Rà toàn bộ danh sách bài đọc theo từng stage và báo cáo sai lệch giữa `knownPercent` khai tay với số đo thật.
 */
export function auditReadingsKnownPercent(
  readings: readonly ReadingItem[],
  allCorpusWords: readonly Pick<WordItem, 'hanzi' | 'level' | 'topicId'>[],
): {
  reports: ReadingCoverageReport[];
  meanAbsDrift: number;
  maxDrift: number;
  leakingReadingIds: string[];
} {
  const reports = readings.map((r) => {
    const taughtUpToReading = allCorpusWords.filter((w) => {
      const lv = Number(w.level) || 1;
      if (lv < r.stage) return true;
      if (lv === r.stage && typeof w.topicId === 'number') {
        return w.topicId <= r.topicId;
      }
      return lv === r.stage;
    });
    return computeRealReadingKnownPercent(r, {
      taughtWords: taughtUpToReading,
      allCorpusWords,
    });
  });

  const totalDrift = reports.reduce((acc, rep) => acc + rep.driftPoints, 0);
  const meanAbsDrift = reports.length > 0 ? Number((totalDrift / reports.length).toFixed(2)) : 0;
  const maxDrift = reports.reduce((acc, rep) => Math.max(acc, rep.driftPoints), 0);
  const leakingReadingIds = reports.filter((r) => !r.isLeakFree).map((r) => r.readingId);

  return { reports, meanAbsDrift, maxDrift, leakingReadingIds };
}
