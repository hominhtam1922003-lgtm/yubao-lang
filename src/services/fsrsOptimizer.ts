/**
 * Bộ tối ưu tham số FSRS-5 cá nhân hoá & báo cáo đo lường (`fsrsOptimizer.ts`) — YL-155 (SPEC-VONG-HOC.md Mục 4).
 *
 * Luật bất biến bắt buộc:
 * - Cổng điều kiện cứng trước khi tối ưu:
 *   1) >= 1.000 lượt ôn sạch (`clean === true`, `state >= 2` Review/Relearning),
 *   2) >= 100 thẻ phân biệt,
 *   3) >= 14 ngày lịch sử hoạt động.
 * - Chưa đủ ngưỡng -> từ chối chạy và giữ nguyên bộ tham số chuẩn `DEFAULT_FSRS5_WEIGHTS` + `FSRS_RETENTION_CONFIG`.
 * - Chia chuỗi theo trục thời gian: 80% đầu huấn luyện / 20% cuối kiểm định giữ riêng (time-split holdout).
 * - Tối ưu chủ động 12/19 trọng số cốt lõi (`ACTIVE_FSRS_OPTIMIZER_WEIGHT_INDICES`) trên vector 19 tham số FSRS-5 `w[0..18]`
 *   bằng Adam + gradient descent có chuẩn hoá L2 về `w_default` (7 trọng số còn lại `w[0,1,3,5,7,13,18]` giữ neo mặc định FSRS-5 chống overfit).
 * - Chỉ chấp nhận bộ tham số mới khi CẢ HAI `logLossOptimized < logLossDefault` VÀ `rmseOptimized <= rmseDefault`
 *   trên tập holdout 20%; nếu không cải thiện -> giữ `w_default` và hẹn chạy lại sau +500 lượt ôn mới.
 */

import { generatorParameters } from 'ts-fsrs';
import type { FsrsReviewLogRecord, SettingsRecord } from './db';
import { getTrustedNowIso } from './trustedClock';

export const FSRS_OPTIMIZER_GATE = {
  minCleanSamples: 1000,
  minDistinctCards: 100,
  minHistoryDays: 14,
  holdoutFraction: 0.2,
  l2Regularization: 0.015,
  retryAfterNewSamples: 500,
  maxStoredLogsPerScope: 20_000,
  coreRequestRetention: 0.9,
  supplementalRequestRetention: 0.85,
} as const;

/** 19 trọng số mặc định chuẩn của FSRS-5 (lấy trực tiếp từ `ts-fsrs` — 1 nguồn sự thật duy nhất). */
export const DEFAULT_FSRS5_WEIGHTS: readonly number[] = Object.freeze(
  Array.from(generatorParameters().w).slice(0, 19),
);

/**
 * 12/19 chỉ số trọng số FSRS-5 được tối ưu chủ động từ lịch sử ôn Review/Relearning (`state >= 2`).
 * 7 chỉ số còn lại (`0, 1, 3, 5, 7, 13, 18` — chủ yếu khởi tạo thẻ mới S0/D0 hoặc hiệu chỉnh cùng ngày)
 * được giữ neo tại `DEFAULT_FSRS5_WEIGHTS` để chống overfit khi tập log chỉ chứa lượt ôn Review/Relearning.
 */
export const ACTIVE_FSRS_OPTIMIZER_WEIGHT_INDICES: readonly number[] = Object.freeze([
  2, 4, 6, 8, 9, 10, 11, 12, 14, 15, 16, 17,
]);

const FSRS_FACTOR = 19 / 81;
const FSRS_DECAY = -0.5;

const WEIGHT_BOUNDS: readonly [number, number][] = [
  [0.05, 10], // w0: S0(Again)
  [0.1, 15],  // w1: S0(Hard)
  [0.3, 30],  // w2: S0(Good)
  [0.5, 60],  // w3: S0(Easy)
  [1.0, 10],  // w4: D0 base
  [0.05, 5],  // w5: D0 slope
  [0.05, 5],  // w6: D delta
  [0.0, 0.75], // w7: D mean reversion
  [0.0, 4.5], // w8: S recall factor
  [0.0, 0.8], // w9: S recall decay
  [0.01, 3.5], // w10: S recall (1-R) gain
  [0.1, 6.0], // w11: S forget base
  [0.01, 0.6], // w12: S forget D power
  [0.01, 0.9], // w13: S forget S power
  [0.01, 4.0], // w14: S forget (1-R) gain
  [0.05, 1.0], // w15: Hard penalty
  [1.0, 6.0], // w16: Easy bonus
  [0.0, 2.0], // w17: short-term slope
  [0.0, 2.0], // w18: short-term offset
];

export interface FsrsOptimizerEligibility {
  eligible: boolean;
  cleanSampleCount: number;
  distinctCards: number;
  historyDays: number;
  samplesRemaining: number;
  reasonVi: string;
}

export interface FsrsCalibrationReport {
  trainedAt: string;
  version: number;
  status: 'accepted' | 'rejected-no-improvement' | 'insufficient-data';
  accepted: boolean;
  reasonVi: string;
  sampleCount: number;
  trainCount: number;
  holdoutCount: number;
  distinctCards: number;
  historyDays: number;
  logLossDefault: number;
  logLossOptimized: number;
  rmseDefault: number;
  rmseOptimized: number;
  predictedRetention: number;
  observedRetention: number;
  weightsUsed: number[];
  /** Số trọng số được tối ưu chủ động (12) trên tổng vector 19 trọng số FSRS-5 (YL-155). */
  activeOptimizedWeightCount: number;
  totalWeightVectorLength: 19;
  nextEligibleAtSampleCount?: number;
}

export interface FsrsTelemetrySummary {
  mode: 'default' | `optimized-v${number}`;
  coreRequestRetention: number;
  supplementalRequestRetention: number;
  activeOptimizedWeightCount: number;
  totalWeightVectorLength: 19;
  cleanSampleCount: number;
  /** Tổng lượt ôn sạch đã ghi nhận (kể cả thẻ Mới/Đang học chưa bước sang chu kỳ Review). */
  totalCleanReviews: number;
  minSamplesRequired: number;
  samplesRemaining: number;
  distinctCards: number;
  historyDays: number;
  predictedRetention: number | null;
  observedRetention: number | null;
  predictedVsObservedGap: number | null;
  statusTextVi: string;
  lastCalibrationReport?: SettingsRecord['fsrsCalibrationReport'];
}

function clamp(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  return Math.max(lo, Math.min(hi, v));
}

export function isValidFsrsWeightVector(weights: unknown): weights is number[] {
  if (!Array.isArray(weights) || weights.length !== 19) return false;
  return weights.every((v, i) => typeof v === 'number' && Number.isFinite(v) && v >= WEIGHT_BOUNDS[i][0] * 0.5 && v <= WEIGHT_BOUNDS[i][1] * 2);
}

/**
 * Lọc tập huấn luyện sạch cho optimizer (YL-155):
 * - Bắt buộc `clean === true` (loại 100% `untaught`, `seenAnswerRetry`, `systemError`, `suspiciousGuess`).
 * - Chỉ tính lượt ôn thật (`state >= 2`: Review / Relearning) với `elapsedDays >= 0`.
 */
export function filterCleanFsrsReviewLogs(logs: readonly FsrsReviewLogRecord[]): FsrsReviewLogRecord[] {
  return logs
    .filter(
      (l) =>
        Boolean(l) &&
        l.clean === true &&
        l.state >= 2 &&
        Number.isFinite(l.reviewTs) &&
        Number.isFinite(l.elapsedDays) &&
        l.elapsedDays >= 0 &&
        l.rating >= 1 &&
        l.rating <= 4,
    )
    .sort((a, b) => a.reviewTs - b.reviewTs);
}

export function evaluateFsrsEligibility(logs: readonly FsrsReviewLogRecord[]): FsrsOptimizerEligibility {
  const clean = filterCleanFsrsReviewLogs(logs);
  const cleanSampleCount = clean.length;
  const distinctCards = new Set(clean.map((l) => l.cardKey)).size;
  const historyDays =
    clean.length >= 2
      ? Number(((clean[clean.length - 1].reviewTs - clean[0].reviewTs) / 86_400_000).toFixed(2))
      : 0;
  const samplesRemaining = Math.max(0, FSRS_OPTIMIZER_GATE.minCleanSamples - cleanSampleCount);

  if (cleanSampleCount < FSRS_OPTIMIZER_GATE.minCleanSamples) {
    return {
      eligible: false,
      cleanSampleCount,
      distinctCards,
      historyDays,
      samplesRemaining,
      reasonVi: `FSRS đang dùng tham số chuẩn (đã thu thập ${cleanSampleCount}/${FSRS_OPTIMIZER_GATE.minCleanSamples} lượt ôn sạch để cá nhân hoá).`,
    };
  }
  if (distinctCards < FSRS_OPTIMIZER_GATE.minDistinctCards) {
    return {
      eligible: false,
      cleanSampleCount,
      distinctCards,
      historyDays,
      samplesRemaining: 0,
      reasonVi: `Cần tối thiểu ${FSRS_OPTIMIZER_GATE.minDistinctCards} thẻ phân biệt (hiện có ${distinctCards} thẻ) trước khi tối ưu FSRS.`,
    };
  }
  if (historyDays < FSRS_OPTIMIZER_GATE.minHistoryDays) {
    return {
      eligible: false,
      cleanSampleCount,
      distinctCards,
      historyDays,
      samplesRemaining: 0,
      reasonVi: `Cần tối thiểu ${FSRS_OPTIMIZER_GATE.minHistoryDays} ngày lịch sử ôn tập (hiện có ${Math.floor(historyDays)} ngày) trước khi tối ưu FSRS.`,
    };
  }

  return {
    eligible: true,
    cleanSampleCount,
    distinctCards,
    historyDays,
    samplesRemaining: 0,
    reasonVi: `Đủ điều kiện tối ưu FSRS cá nhân hoá (${cleanSampleCount} lượt sạch, ${distinctCards} thẻ, ${Math.floor(historyDays)} ngày).`,
  };
}

/** Xác suất nhớ lại FSRS-5 `R(t, S) = (1 + (19/81) * t / S)^(-0.5)`. */
export function fsrsRetrievability(elapsedDays: number, stability: number): number {
  const s = Math.max(0.05, Number.isFinite(stability) ? stability : 0.5);
  const t = Math.max(0, Number.isFinite(elapsedDays) ? elapsedDays : 0);
  const r = Math.pow(1 + (FSRS_FACTOR * t) / s, FSRS_DECAY);
  return clamp(r, 1e-4, 1 - 1e-4);
}

interface EvalMetrics {
  logLoss: number;
  rmse: number;
  predictedRetention: number;
  observedRetention: number;
  count: number;
}

/**
 * Chạy mô phỏng tiến trình FSRS-5 đầy đủ 19 trọng số `w[0..18]` theo từng thẻ trên chuỗi sắp xếp thời gian,
 * thu về cặp `(predictedR, observedY)` cho đúng dải chỉ số `[evalStartIdx, logs.length)`.
 */
function simulateFsrsAndEvaluate(
  orderedLogs: readonly FsrsReviewLogRecord[],
  w: readonly number[],
  evalStartIdx: number,
  evalEndIdx: number,
): EvalMetrics {
  const cardState = new Map<string, { s: number; d: number }>();
  let logLossSum = 0;
  let sqErrSum = 0;
  let predSum = 0;
  let obsSum = 0;
  let count = 0;

  const d0ForEasy = clamp(w[4] - Math.exp(w[5] * 3) + 1, 1, 10);

  for (let i = 0; i < evalEndIdx; i++) {
    const ev = orderedLogs[i];
    const y = ev.rating >= 2 ? 1 : 0;
    const prev = cardState.get(ev.cardKey);

    let sCur: number;
    let dCur: number;
    if (prev) {
      sCur = prev.s;
      dCur = prev.d;
    } else {
      // Khởi tạo từ bản ghi đầu tiên quan sát được của thẻ, kết hợp neo từ w[0..4]
      const initS = ev.stabilityBefore > 0 ? ev.stabilityBefore * (w[2] / Math.max(0.1, DEFAULT_FSRS5_WEIGHTS[2])) : w[2];
      const initD = ev.difficultyBefore > 0 ? clamp(ev.difficultyBefore + (w[4] - DEFAULT_FSRS5_WEIGHTS[4]) * 0.3, 1, 10) : clamp(w[4], 1, 10);
      sCur = Math.max(0.1, initS);
      dCur = initD;
    }

    const rPred = fsrsRetrievability(ev.elapsedDays, sCur);

    if (i >= evalStartIdx) {
      logLossSum += -(y * Math.log(rPred) + (1 - y) * Math.log(1 - rPred));
      const diff = rPred - y;
      sqErrSum += diff * diff;
      predSum += rPred;
      obsSum += y;
      count += 1;
    }

    // Cập nhật (S, D) chuẩn FSRS-5 dùng toàn bộ 19 trọng số w[0..18]
    const rating = ev.rating;
    const nextD = clamp(w[7] * d0ForEasy + (1 - w[7]) * (dCur - w[6] * (rating - 3)), 1, 10);
    let nextS: number;
    if (ev.elapsedDays < 1) {
      nextS = clamp(sCur * Math.exp(w[17] * (rating - 3 + w[18])), 0.1, 3650);
    } else if (rating === 1) {
      const sForget =
        w[11] *
        Math.pow(nextD, -w[12]) *
        (Math.pow(sCur + 1, w[13]) - 1) *
        Math.exp(w[14] * (1 - rPred));
      nextS = clamp(Math.min(sCur, Math.max(0.1, sForget)), 0.1, 3650);
    } else {
      const hardPenalty = rating === 2 ? w[15] : 1;
      const easyBonus = rating === 4 ? w[16] : 1;
      const gain =
        Math.exp(w[8]) *
        (11 - nextD) *
        Math.pow(sCur, -w[9]) *
        (Math.exp(w[10] * (1 - rPred)) - 1) *
        hardPenalty *
        easyBonus;
      nextS = clamp(sCur * (1 + Math.max(0, gain)), 0.1, 3650);
    }

    cardState.set(ev.cardKey, { s: nextS, d: nextD });
  }

  if (count === 0) {
    return { logLoss: 0, rmse: 0, predictedRetention: 0, observedRetention: 0, count: 0 };
  }
  return {
    logLoss: Number((logLossSum / count).toFixed(5)),
    rmse: Number(Math.sqrt(sqErrSum / count).toFixed(5)),
    predictedRetention: Number((predSum / count).toFixed(4)),
    observedRetention: Number((obsSum / count).toFixed(4)),
    count,
  };
}

function l2Penalty(w: readonly number[], lambda: number): number {
  let sum = 0;
  for (let i = 0; i < 19; i++) {
    const diff = w[i] - DEFAULT_FSRS5_WEIGHTS[i];
    sum += diff * diff;
  }
  return lambda * sum;
}

/**
 * Pipeline tối ưu chủ động 12/19 trọng số FSRS-5 (`ACTIVE_FSRS_OPTIMIZER_WEIGHT_INDICES`, 7 trọng số giữ neo mặc định)
 * với kiểm định chống overfit (time-split 80/20 + L2 regularization) — YL-155:
 * - Từ chối chạy khi `< 1.000` lượt sạch (hoặc `< 100` thẻ / `< 14` ngày), trả `status: 'insufficient-data'` và giữ `w_default`.
 * - Tối ưu trên 80% đầu, kiểm định trên 20% cuối.
 * - Chỉ trả `accepted: true` khi CẢ HAI `logLossOptimized < logLossDefault` VÀ `rmseOptimized <= rmseDefault`.
 */
export function optimizeFsrsParameters(
  logs: readonly FsrsReviewLogRecord[],
  opts?: {
    previousVersion?: number;
    maxIterations?: number;
    learningRate?: number;
    l2Lambda?: number;
  },
): FsrsCalibrationReport {
  const trainedAt = getTrustedNowIso();
  const nextVersion = (opts?.previousVersion ?? 0) + 1;
  const clean = filterCleanFsrsReviewLogs(logs);
  const eligibility = evaluateFsrsEligibility(clean);

  if (!eligibility.eligible) {
    const defaultEval = simulateFsrsAndEvaluate(clean, DEFAULT_FSRS5_WEIGHTS, 0, clean.length);
    return {
      trainedAt,
      version: opts?.previousVersion ?? 0,
      status: 'insufficient-data',
      accepted: false,
      reasonVi: eligibility.reasonVi,
      sampleCount: eligibility.cleanSampleCount,
      trainCount: 0,
      holdoutCount: 0,
      distinctCards: eligibility.distinctCards,
      historyDays: eligibility.historyDays,
      logLossDefault: defaultEval.logLoss,
      logLossOptimized: defaultEval.logLoss,
      rmseDefault: defaultEval.rmse,
      rmseOptimized: defaultEval.rmse,
      predictedRetention: defaultEval.predictedRetention,
      observedRetention: defaultEval.observedRetention,
      weightsUsed: [...DEFAULT_FSRS5_WEIGHTS],
      activeOptimizedWeightCount: ACTIVE_FSRS_OPTIMIZER_WEIGHT_INDICES.length,
      totalWeightVectorLength: 19,
      nextEligibleAtSampleCount: FSRS_OPTIMIZER_GATE.minCleanSamples,
    };
  }

  // Time-split 80% train / 20% chronological holdout
  const trainEndIdx = Math.max(1, Math.floor(clean.length * (1 - FSRS_OPTIMIZER_GATE.holdoutFraction)));
  const holdoutCount = clean.length - trainEndIdx;

  const holdoutDefault = simulateFsrsAndEvaluate(clean, DEFAULT_FSRS5_WEIGHTS, trainEndIdx, clean.length);

  // Gradient descent + Adam trên đúng 12/19 trọng số cốt lõi (ACTIVE_FSRS_OPTIMIZER_WEIGHT_INDICES) với chuẩn hoá L2 về w_default
  const lambda = opts?.l2Lambda ?? FSRS_OPTIMIZER_GATE.l2Regularization;
  const maxIter = Math.max(8, Math.min(40, opts?.maxIterations ?? 22));
  const lr = opts?.learningRate ?? 0.14;
  const activeIndices = ACTIVE_FSRS_OPTIMIZER_WEIGHT_INDICES;
  const eps = 1e-3;

  const w = [...DEFAULT_FSRS5_WEIGHTS];
  const m = new Array<number>(19).fill(0);
  const v = new Array<number>(19).fill(0);
  let bestTrainObj =
    simulateFsrsAndEvaluate(clean, w, 0, trainEndIdx).logLoss + l2Penalty(w, lambda);
  let bestW = [...w];

  for (let iter = 1; iter <= maxIter; iter++) {
    const baseObj = simulateFsrsAndEvaluate(clean, w, 0, trainEndIdx).logLoss + l2Penalty(w, lambda);
    const grad = new Array<number>(19).fill(0);

    for (const idx of activeIndices) {
      const orig = w[idx];
      const step = Math.max(eps, Math.abs(orig) * 0.01);
      w[idx] = clamp(orig + step, WEIGHT_BOUNDS[idx][0], WEIGHT_BOUNDS[idx][1]);
      const objPlus = simulateFsrsAndEvaluate(clean, w, 0, trainEndIdx).logLoss + l2Penalty(w, lambda);
      w[idx] = orig;
      grad[idx] = (objPlus - baseObj) / Math.max(1e-6, w[idx] + step > WEIGHT_BOUNDS[idx][1] ? WEIGHT_BOUNDS[idx][1] - orig : step);
    }

    const beta1 = 0.85;
    const beta2 = 0.99;
    let moved = false;
    for (const idx of activeIndices) {
      const g = grad[idx];
      if (!Number.isFinite(g) || Math.abs(g) < 1e-7) continue;
      m[idx] = beta1 * m[idx] + (1 - beta1) * g;
      v[idx] = beta2 * v[idx] + (1 - beta2) * g * g;
      const mHat = m[idx] / (1 - Math.pow(beta1, iter));
      const vHat = v[idx] / (1 - Math.pow(beta2, iter));
      const delta = (lr * mHat) / (Math.sqrt(vHat) + 1e-6);
      const nextVal = clamp(w[idx] - delta, WEIGHT_BOUNDS[idx][0], WEIGHT_BOUNDS[idx][1]);
      if (Math.abs(nextVal - w[idx]) > 1e-6) moved = true;
      w[idx] = nextVal;
    }

    const nextObj = simulateFsrsAndEvaluate(clean, w, 0, trainEndIdx).logLoss + l2Penalty(w, lambda);
    if (nextObj < bestTrainObj) {
      bestTrainObj = nextObj;
      bestW = [...w];
    }
    if (!moved) break;
  }

  const roundedBestW = bestW.map((val) => Number(val.toFixed(4)));
  const holdoutOpt = simulateFsrsAndEvaluate(clean, roundedBestW, trainEndIdx, clean.length);

  // Luật chấp nhận cứng (SPEC-VONG-HOC Mục 4.2.3): CẢ HAI Log-Loss và RMSE trên holdout 20% đều phải cải thiện!
  const improved =
    holdoutOpt.logLoss < holdoutDefault.logLoss &&
    holdoutOpt.rmse <= holdoutDefault.rmse;

  if (improved) {
    return {
      trainedAt,
      version: nextVersion,
      status: 'accepted',
      accepted: true,
      reasonVi: `Đã tối ưu tham số FSRS v${nextVersion}: Log-Loss holdout giảm từ ${holdoutDefault.logLoss} xuống ${holdoutOpt.logLoss}, RMSE ${holdoutDefault.rmse} → ${holdoutOpt.rmse}.`,
      sampleCount: clean.length,
      trainCount: trainEndIdx,
      holdoutCount,
      distinctCards: eligibility.distinctCards,
      historyDays: eligibility.historyDays,
      logLossDefault: holdoutDefault.logLoss,
      logLossOptimized: holdoutOpt.logLoss,
      rmseDefault: holdoutDefault.rmse,
      rmseOptimized: holdoutOpt.rmse,
      predictedRetention: holdoutOpt.predictedRetention,
      observedRetention: holdoutOpt.observedRetention,
      weightsUsed: roundedBestW,
      activeOptimizedWeightCount: ACTIVE_FSRS_OPTIMIZER_WEIGHT_INDICES.length,
      totalWeightVectorLength: 19,
    };
  }

  return {
    trainedAt,
    version: opts?.previousVersion ?? 0,
    status: 'rejected-no-improvement',
    accepted: false,
    reasonVi: `Bộ tham số mới không cải thiện đồng thời Log-Loss/RMSE trên 20% holdout — giữ nguyên tham số chuẩn FSRS và hẹn chạy lại sau +${FSRS_OPTIMIZER_GATE.retryAfterNewSamples} lượt ôn.`,
    sampleCount: clean.length,
    trainCount: trainEndIdx,
    holdoutCount,
    distinctCards: eligibility.distinctCards,
    historyDays: eligibility.historyDays,
    logLossDefault: holdoutDefault.logLoss,
    logLossOptimized: holdoutOpt.logLoss,
    rmseDefault: holdoutDefault.rmse,
    rmseOptimized: holdoutOpt.rmse,
    predictedRetention: holdoutDefault.predictedRetention,
    observedRetention: holdoutDefault.observedRetention,
    weightsUsed: [...DEFAULT_FSRS5_WEIGHTS],
    activeOptimizedWeightCount: ACTIVE_FSRS_OPTIMIZER_WEIGHT_INDICES.length,
    totalWeightVectorLength: 19,
    nextEligibleAtSampleCount: clean.length + FSRS_OPTIMIZER_GATE.retryAfterNewSamples,
  };
}

/**
 * Báo cáo minh bạch trạng thái FSRS đang chạy (`getFsrsTelemetrySummary` — SPEC-VONG-HOC Mục 4.2.4):
 * Không còn tham số mặc định chạy im lặng — công khai mode (`default` vs `optimized-vN`),
 * `coreRequestRetention = 0.90`, `supplementalRequestRetention = 0.85`, và chênh lệch `predicted vs observed`.
 */
export function getFsrsTelemetrySummary(
  logs: readonly FsrsReviewLogRecord[],
  settings?: Pick<SettingsRecord, 'customFsrsWeights' | 'fsrsCalibrationReport'> | null,
): FsrsTelemetrySummary {
  const clean = filterCleanFsrsReviewLogs(logs);
  const eligibility = evaluateFsrsEligibility(clean);
  const hasCustom = isValidFsrsWeightVector(settings?.customFsrsWeights);
  const report = settings?.fsrsCalibrationReport;
  const mode: FsrsTelemetrySummary['mode'] =
    hasCustom && report?.accepted && report.version > 0 ? `optimized-v${report.version}` : 'default';

  const activeWeights = hasCustom ? settings!.customFsrsWeights! : DEFAULT_FSRS5_WEIGHTS;
  const evalAll = clean.length > 0 ? simulateFsrsAndEvaluate(clean, activeWeights, 0, clean.length) : null;

  const predictedRetention = report?.accepted
    ? report.predictedRetention
    : evalAll
      ? evalAll.predictedRetention
      : null;
  const observedRetention = report?.accepted
    ? report.observedRetention
    : evalAll
      ? evalAll.observedRetention
      : null;
  const predictedVsObservedGap =
    predictedRetention !== null && observedRetention !== null
      ? Number((predictedRetention - observedRetention).toFixed(4))
      : null;

  const totalCleanReviews = logs.filter((l) => Boolean(l) && l.clean === true).length;
  const distinctAllCards = new Set(logs.filter((l) => Boolean(l) && l.clean === true).map((l) => l.cardKey)).size;

  const statusTextVi =
    mode === 'default'
      ? totalCleanReviews > eligibility.cleanSampleCount
        ? `FSRS đang dùng tham số chuẩn (đã ghi ${totalCleanReviews} lượt ôn, trong đó ${eligibility.cleanSampleCount}/${FSRS_OPTIMIZER_GATE.minCleanSamples} lượt ôn lại đủ điều kiện cá nhân hoá).`
        : `FSRS đang dùng tham số chuẩn (đã thu thập ${eligibility.cleanSampleCount}/${FSRS_OPTIMIZER_GATE.minCleanSamples} lượt ôn để cá nhân hoá).`
      : `FSRS đang dùng tham số cá nhân hoá (${mode} · ${report?.sampleCount ?? eligibility.cleanSampleCount} lượt ôn sạch).`;

  return {
    mode,
    coreRequestRetention: FSRS_OPTIMIZER_GATE.coreRequestRetention,
    supplementalRequestRetention: FSRS_OPTIMIZER_GATE.supplementalRequestRetention,
    activeOptimizedWeightCount: ACTIVE_FSRS_OPTIMIZER_WEIGHT_INDICES.length,
    totalWeightVectorLength: 19,
    cleanSampleCount: eligibility.cleanSampleCount,
    totalCleanReviews,
    minSamplesRequired: FSRS_OPTIMIZER_GATE.minCleanSamples,
    samplesRemaining: eligibility.samplesRemaining,
    distinctCards: Math.max(eligibility.distinctCards, distinctAllCards),
    historyDays: eligibility.historyDays,
    predictedRetention,
    observedRetention,
    predictedVsObservedGap,
    statusTextVi,
    lastCalibrationReport: report,
  };
}
