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
const VALID_ZH_NODE_RE = /^(?:(co-ban|bct|nang-cao):t([1-9]|1\d|2[0-8]):(l([1-9]|1[0-8])|comp|story|radio)|zh:f0:[1-4])$/;
const VALID_ZH_LEGENDARY_RE = /^(co-ban|bct|nang-cao):t([1-9]|1\d|2[0-8])$/;
const VALID_SINGLE_HANZI_RE = /^[\u4E00-\u9FFF]$/;
const VALID_LANG_STEP_RE = /^(?:u([1-9]|1[0-6]):(s([1-9]|1[0-8])|story|radio)|(?:(?:en|ja):)?f0:[1-4])$/;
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

export type StageIndex = 1 | 2 | 3 | 4;

export interface MockBestRecord {
  zh?: number; // 0..100
  en?: number;
  ja?: number;
  /** Chặng cao nhất đã vượt mốc kiểm tra nội bộ >= 70% theo ngôn ngữ (YL-042). */
  verifiedStages?: Partial<Record<ActiveLanguage, StageIndex>>;
}

function sanitizeStage(raw: unknown): StageIndex | undefined {
  if (raw === 1 || raw === 2 || raw === 3 || raw === 4) return raw;
  return undefined;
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
    const rawStages = verified.data.verifiedStages;
    const verifiedStages: Partial<Record<ActiveLanguage, StageIndex>> = {};
    if (rawStages && typeof rawStages === 'object') {
      const sz = sanitizeStage(rawStages.zh);
      const se = sanitizeStage(rawStages.en);
      const sj = sanitizeStage(rawStages.ja);
      if (sz) verifiedStages.zh = sz;
      if (se) verifiedStages.en = se;
      if (sj) verifiedStages.ja = sj;
    }
    return {
      zh: typeof verified.data.zh === 'number' ? Math.max(0, Math.min(100, Math.round(verified.data.zh))) : undefined,
      en: typeof verified.data.en === 'number' ? Math.max(0, Math.min(100, Math.round(verified.data.en))) : undefined,
      ja: typeof verified.data.ja === 'number' ? Math.max(0, Math.min(100, Math.round(verified.data.ja))) : undefined,
      ...(Object.keys(verifiedStages).length > 0 ? { verifiedStages } : {}),
    };
  } catch {
    return {};
  }
}

export function saveMockBestScore(lang: ActiveLanguage, pct: number, stage?: StageIndex): boolean {
  const cur = loadMockBestScores();
  const prev = cur[lang] ?? 0;
  const clean = Math.max(0, Math.min(100, Math.round(pct)));
  let changed = false;
  if (clean > prev) {
    cur[lang] = clean;
    changed = true;
  }
  const cleanStage = sanitizeStage(stage);
  if (clean >= 70 && cleanStage) {
    const prevStage = cur.verifiedStages?.[lang] ?? 0;
    if (cleanStage > prevStage) {
      cur.verifiedStages = { ...(cur.verifiedStages ?? {}), [lang]: cleanStage };
      changed = true;
    }
  }
  if (changed) {
    return safeScopedSetItem(MOCK_BEST_KEY, wrapSignedStore(MOCK_BEST_KEY, cur), `yubaoScore:saveMockBest(${lang})`);
  }
  return false;
}

export function clearMockBestScores(): void {
  safeScopedRemoveItem(MOCK_BEST_KEY, 'yubaoScore:clear');
}

/** Bảng Can-do đời thường 4 chặng × 3 ngôn ngữ — 0 dùng tên kỳ thi khảo thí HSK/CEFR/JLPT (YL-042, D-09, D-10). */
export const STAGE_CAN_DO_VI: Record<ActiveLanguage, Record<StageIndex, string>> = {
  zh: {
    1: 'Chào hỏi, tự giới thiệu, hỏi giá và giao tiếp cơ bản hằng ngày.',
    2: 'Kể chuyện sinh hoạt, đi lại, mua sắm và hỏi đường bằng câu ngắn.',
    3: 'Trao đổi công việc/học tập quen thuộc và đọc đoạn văn ngắn.',
    4: 'Diễn đạt quan điểm và đọc hiểu tình huống đa dạng theo chương trình Yubao.',
  },
  en: {
    1: 'Chào hỏi, giới thiệu bản thân, hỏi giờ/giá và trò chuyện tình huống ngắn.',
    2: 'Kể lại thói quen, lịch trình hằng ngày, mua sắm và đi du lịch cơ bản.',
    3: 'Thảo luận chủ đề học tập, công việc quen thuộc và viết đoạn phản hồi rõ ý.',
    4: 'Trình bày quan điểm mạch lạc và đọc hiểu văn bản đời sống đa dạng theo chương trình Yubao.',
  },
  ja: {
    1: 'Đọc bảng chữ cái Kana, chào hỏi lịch sự, tự giới thiệu và gọi món cơ bản.',
    2: 'Hỏi đường, mua sắm, nói về thời gian, gia đình và sinh hoạt hằng ngày.',
    3: 'Kể trải nghiệm, xin phép, bày tỏ mong muốn và đọc mẩu hội thoại ngắn quen thuộc.',
    4: 'Trao đổi ý kiến trong tình huống đời sống/học tập đa dạng theo chương trình Yubao.',
  },
};

export interface ProgressCoverageLayer {
  completedSteps: number;
  targetSteps: number;
  symbolsMastered: number;
  targetSymbols: number;
  legendaries: number;
  targetLegendaries: number;
  /** Tỉ lệ khối lượng chương trình đã học qua (0..100%). */
  coveragePct: number;
  /** Chặng lộ trình hiện tại theo khối lượng học (1..4). */
  currentStage: StageIndex;
}

export interface ProgressVerifiedLayer {
  /** Chỉ true khi người học đã hoàn thành ít nhất 1 bài kiểm tra nội bộ (mockBestPct > 0). */
  hasVerifiedAttempt: boolean;
  /** True khi đạt mốc kiểm tra nội bộ >= 70%. */
  passedInternalBenchmark: boolean;
  mockBestPct: number;
  /** Chặng cao nhất đã vượt mốc >= 70% (lưu theo chặng trong mock-best store, null nếu chưa đạt). */
  verifiedStage: StageIndex | null;
  /** Nhãn trung thực: "Chưa kiểm chứng (chưa làm bài kiểm tra)" hoặc "Đã kiểm chứng nội bộ · Cao nhất X%". */
  statusLabelVi: string;
}

export interface ProgressCanDoLayer {
  /** Số mục tiêu năng lực thực tế (Can-do) đã mở khoá theo chặng đã hoàn thành (0..4). */
  unlockedCount: number;
  totalCount: 4;
  /** Mô tả đời thường bằng tiếng Việt cho phụ huynh/người học (không dùng mã chứng chỉ). */
  currentCanDoVi: string;
  items: { stage: StageIndex; unlocked: boolean; descriptionVi: string }[];
}

export interface YubaoScoreSummary {
  lang: ActiveLanguage;
  /** Giữ tương thích ngược DT2-073/DT2-074 (chỉ số nội bộ phụ trợ 0..120). */
  score: number;
  /** Giữ tương thích ngược type; KHÔNG dùng để in nhãn chứng chỉ đã đạt trên UI. */
  cefrBand: 'A1' | 'A2' | 'B1' | 'B2';
  /**
   * YL-042:
   * - Khi `mockBestPct === 0`: CHỈ trả `"Chặng N · Chưa kiểm chứng"` (0 chứa HSK/A1-B2/N5-N3!).
   * - Khi `mockBestPct > 0`: trả `"Chặng N · Kiểm tra nội bộ X%"` (0 tuyên bố chứng chỉ khảo thí).
   */
  levelBand: string;
  /** Giữ tương thích ngược DT2-073: `"Tiến độ nội bộ · Chặng N (Chương trình Yubao)"` (bỏ khẳng định HSK/CEFR/JLPT theo D-09/D-10). */
  certLabel: string;
  nextMilestone: number;
  mockBestPct: number;
  /** 3 LỚP TIẾN BỘ ĐỘC LẬP — BẮT BUỘC DÙNG ĐỂ RENDER UI (YL-042). */
  coverage: ProgressCoverageLayer;
  verified: ProgressVerifiedLayer;
  canDo: ProgressCanDoLayer;
}

const CAN_DO_THRESHOLDS: Record<StageIndex, number> = {
  1: 25,
  2: 50,
  3: 75,
  4: 95,
};

export function calculateYubaoScoreFromMetrics(opts: {
  lang: ActiveLanguage;
  completedSteps: number;
  targetSteps: number;
  symbolsMastered: number;
  targetSymbols: number;
  legendaries: number;
  targetLegendaries?: number;
  mockBestPct: number;
  verifiedStage?: StageIndex | null;
}): YubaoScoreSummary {
  const safeCompleted = Math.max(0, opts.completedSteps);
  const safeTargetSteps = Math.max(1, opts.targetSteps);
  const safeSymbols = Math.max(0, opts.symbolsMastered);
  const safeTargetSymbols = Math.max(1, opts.targetSymbols);
  const safeLeg = Math.max(0, opts.legendaries);
  const targetLeg = Math.max(1, opts.targetLegendaries ?? 4);
  const cleanMockPct = Math.max(0, Math.min(100, Math.round(opts.mockBestPct)));

  const stepPts = Math.min(60, Math.round((safeCompleted / safeTargetSteps) * 60));
  const symPts = Math.min(24, Math.round((safeSymbols / safeTargetSymbols) * 24));
  const legPts = Math.min(16, Math.round((safeLeg / targetLeg) * 16));
  const mockPts = Math.min(20, Math.round((cleanMockPct / 100) * 20));
  const score = Math.max(0, Math.min(120, stepPts + symPts + legPts + mockPts));

  const cefrBand: 'A1' | 'A2' | 'B1' | 'B2' =
    score >= 90 ? 'B2' : score >= 60 ? 'B1' : score >= 30 ? 'A2' : 'A1';

  // Lớp 1: Đã học qua (coverage) — thuần khối lượng bài học đã hoàn thành (khớp 1-1 với tỉ lệ completedSteps/targetSteps)
  const stepRatio = Math.min(1, safeCompleted / safeTargetSteps);
  const symRatio = Math.min(1, safeSymbols / safeTargetSymbols);
  const legRatio = Math.min(1, safeLeg / targetLeg);
  const hasAnyCoverageProgress = safeCompleted > 0 || safeSymbols > 0 || safeLeg > 0;
  const rawCoveragePct =
    safeCompleted > 0
      ? Math.round(stepRatio * 100)
      : hasAnyCoverageProgress
        ? Math.max(1, Math.round((symRatio * 0.6 + legRatio * 0.4) * 100))
        : 0;
  const coveragePct = Math.max(hasAnyCoverageProgress ? 1 : 0, Math.min(100, rawCoveragePct));
  const currentStage: StageIndex =
    coveragePct >= 75 ? 4 : coveragePct >= 50 ? 3 : coveragePct >= 25 ? 2 : 1;

  const coverage: ProgressCoverageLayer = {
    completedSteps: safeCompleted,
    targetSteps: safeTargetSteps,
    symbolsMastered: safeSymbols,
    targetSymbols: safeTargetSymbols,
    legendaries: safeLeg,
    targetLegendaries: targetLeg,
    coveragePct,
    currentStage,
  };

  // Lớp 2: Đã kiểm chứng (verified) — độc lập với khối lượng đã học qua
  const hasVerifiedAttempt = cleanMockPct > 0;
  const passedInternalBenchmark = cleanMockPct >= 70;
  const verifiedStage: StageIndex | null = passedInternalBenchmark
    ? sanitizeStage(opts.verifiedStage) ?? null
    : null;
  const verified: ProgressVerifiedLayer = {
    hasVerifiedAttempt,
    passedInternalBenchmark,
    mockBestPct: cleanMockPct,
    verifiedStage,
    statusLabelVi: hasVerifiedAttempt
      ? verifiedStage
        ? `Điểm bài kiểm tra Chặng ${verifiedStage}/4 · Cao nhất ${cleanMockPct}%`
        : `Điểm bài kiểm tra nội bộ · Cao nhất ${cleanMockPct}%`
      : 'Chưa kiểm chứng (chưa làm bài kiểm tra)',
  };

  // Lớp 3: Mục tiêu Can-do đời thường (0 dùng mã chứng chỉ khảo thí)
  const canDoMap = STAGE_CAN_DO_VI[opts.lang];
  const canDoItems = ([1, 2, 3, 4] as StageIndex[]).map((stage) => {
    const unlocked =
      coveragePct >= CAN_DO_THRESHOLDS[stage] ||
      (verifiedStage !== null && verifiedStage >= stage);
    return {
      stage,
      unlocked,
      descriptionVi: canDoMap[stage],
    };
  });
  const unlockedItems = canDoItems.filter((it) => it.unlocked);
  const currentCanDoVi =
    unlockedItems.length > 0
      ? unlockedItems[unlockedItems.length - 1].descriptionVi
      : 'Đang xây nền tảng chặng 1 — hoàn thành các bài đầu tiên để mở mốc Can-do đầu tiên.';
  const canDo: ProgressCanDoLayer = {
    unlockedCount: unlockedItems.length,
    totalCount: 4,
    currentCanDoVi,
    items: canDoItems,
  };

  // Nhãn trung thực: TUYỆT ĐỐI không gắn HSK / CEFR / A1-B2 / JLPT / N5-N3 ở dạng đã đạt
  const stageNum: StageIndex = score >= 90 ? 4 : score >= 60 ? 3 : score >= 30 ? 2 : 1;
  const certLabel = `Tiến độ nội bộ · Chặng ${stageNum} (Chương trình Yubao)`;
  const levelBand = hasVerifiedAttempt
    ? `Chặng ${stageNum} · Kiểm tra nội bộ ${cleanMockPct}%`
    : `Chặng ${stageNum} · Chưa kiểm chứng`;

  const nextMilestone = score < 30 ? 30 : score < 60 ? 60 : score < 90 ? 90 : 120;

  return {
    lang: opts.lang,
    score,
    cefrBand,
    levelBand,
    certLabel,
    nextMilestone,
    mockBestPct: cleanMockPct,
    coverage,
    verified,
    canDo,
  };
}

export function getYubaoScore(lang: ActiveLanguage): YubaoScoreSummary {
  const mocks = loadMockBestScores();
  const mockBestPct = mocks[lang] ?? 0;
  const verifiedStage = mocks.verifiedStages?.[lang] ?? null;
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
      verifiedStage,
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
    verifiedStage,
  });
}
