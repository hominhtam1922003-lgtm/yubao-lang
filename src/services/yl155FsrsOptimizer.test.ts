import { beforeEach, describe, expect, it } from 'vitest';
import { clearAllDbStores, getDb, resetDbHandle, type FsrsReviewLogRecord } from './db';
import {
  ACTIVE_FSRS_OPTIMIZER_WEIGHT_INDICES,
  DEFAULT_FSRS5_WEIGHTS,
  evaluateFsrsEligibility,
  filterCleanFsrsReviewLogs,
  FSRS_OPTIMIZER_GATE,
  getFsrsTelemetrySummary,
  optimizeFsrsParameters,
} from './fsrsOptimizer';
import {
  addCardToSrs,
  applyOptimizedFsrsWeights,
  ensureProgress,
  ensureSettings,
  getActiveFsrsWeightsForDiagnostics,
  getLiveFsrsTelemetrySummary,
  listFsrsReviewLogs,
  maybeAutoRunFsrsOptimization,
  resetFsrsRuntimeHydrationForTests,
  reviewCard,
  saveSettings,
} from './srsEngine';
import { resetStorageDiagnosticsForTests, setActiveAccountScope } from './storageGuard';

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

function deterministicRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Sinh bộ dữ liệu lịch sử ôn FSRS mô phỏng >= 1.000 lượt sạch với quy luật quên nhanh hơn mặc định
 * (stability thực tế ~0.35× mặc định → người học quên nhiều hơn ở khoảng cách dài nên w_default đánh giá quá lạc quan).
 */
function buildSyntheticReviewDataset(opts: {
  totalLogs: number;
  distinctCards: number;
  spanDays: number;
  mode: 'faster-forgetting' | 'unpredictable-noise';
  seed?: number;
}): FsrsReviewLogRecord[] {
  const rand = deterministicRand(opts.seed ?? 20261209);
  const startMs = Date.UTC(2026, 10, 1, 8, 0, 0);
  const stepMs = (opts.spanDays * 86_400_000) / Math.max(1, opts.totalLogs);
  const logs: FsrsReviewLogRecord[] = [];
  const cardTrueS = new Map<string, number>();

  for (let i = 0; i < opts.totalLogs; i++) {
    const cardIdx = i % opts.distinctCards;
    const cardKey = `zh-w-${cardIdx}:vocab`;
    const reviewTs = Math.round(startMs + i * stepMs);
    const prevTrueS = cardTrueS.get(cardKey) ?? 1.2;
    const elapsedDays = Number((1.5 + rand() * 8.5).toFixed(2));
    // stabilityBefore trong log phản ánh ước lượng của default (cao hơn thực tế ~3×)
    const loggedStabilityBefore = Number((prevTrueS * 3.0).toFixed(3));

    let rating: 1 | 2 | 3 | 4;
    if (opts.mode === 'faster-forgetting') {
      // Xác suất nhớ thật dựa trên stability thật nhỏ hơn 3× so với mặc định
      const trueR = Math.pow(1 + (19 / 81) * (elapsedDays / Math.max(0.2, prevTrueS)), -0.5);
      const recalled = rand() < trueR;
      rating = recalled ? (rand() < 0.75 ? 3 : 4) : 1;
      cardTrueS.set(cardKey, recalled ? Math.min(20, prevTrueS * 1.25) : Math.max(0.4, prevTrueS * 0.55));
    } else {
      // Dữ liệu khớp chính xác theo w_default + nhiễu nhẹ -> optimizer không cải thiện được holdout
      const defR = Math.pow(1 + (19 / 81) * (elapsedDays / Math.max(0.2, 4.5)), -0.5);
      const recalled = rand() < defR;
      rating = recalled ? 3 : 1;
    }

    logs.push({
      id: `syn_${i}`,
      scope: 'u:fsrs_opt_user',
      cardKey,
      lang: 'zh',
      tier: 'core',
      rating,
      state: 2,
      dueTs: reviewTs,
      reviewTs,
      elapsedDays,
      scheduledDays: Number((elapsedDays * 1.5).toFixed(2)),
      stabilityBefore: opts.mode === 'faster-forgetting' ? loggedStabilityBefore : 4.5,
      difficultyBefore: 5.2,
      clean: true,
    });
  }
  return logs;
}

describe('YL-155: FSRS review log sạch + optimizer 12/19 trọng số chủ động với ngưỡng >= 1.000 lượt & holdout 20%', () => {
  beforeEach(async () => {
    installMemoryLocalStorage();
    resetStorageDiagnosticsForTests();
    setActiveAccountScope('fsrs_opt_user');
    resetFsrsRuntimeHydrationForTests();
    resetDbHandle();
    await clearAllDbStores();
  });

  it('Tiêu chí 1 (SPEC-VONG-HOC 7): 100% lượt ôn FSRS ghi đúng 1 dòng fsrsReviewLog; untaught/seenAnswerRetry gắn clean:false & bị loại khỏi tập huấn luyện', async () => {
    const c1 = await addCardToSrs({
      itemId: 'w-001',
      facet: 'vocab',
      hanzi: '你好',
      pinyin: 'nǐ hǎo',
      meaningVi: 'xin chào',
      tags: ['stage-1'],
    });
    const c2 = await addCardToSrs({
      itemId: 'en-u1-w1',
      facet: 'vocab',
      hanzi: 'hello',
      pinyin: '/həˈloʊ/',
      meaningVi: 'xin chào',
      tags: ['lang:en', 'supplemental'],
    });

    // 2 lượt ôn sạch
    const c1After = await reviewCard(c1, 'Good');
    await reviewCard(c2, 'Easy');

    // 3 lượt ôn bẩn (untaught, seenAnswerRetry, systemError) -> KHÔNG làm thay đổi thẻ FSRS nhưng vẫn ghi log `clean: false`
    const unchangedUntaught = await reviewCard(c1After, 'Again', { untaught: true });
    expect(unchangedUntaught.card.lapses).toBe(c1After.card.lapses);

    const unchangedSeen = await reviewCard(c1After, 'Good', { seenAnswerRetry: true });
    expect(unchangedSeen.card.reps).toBe(c1After.card.reps);

    const unchangedSys = await reviewCard(c1After, 'Again', { systemError: true });
    expect(unchangedSys.card.lapses).toBe(c1After.card.lapses);

    const allLogs = await listFsrsReviewLogs();
    expect(allLogs.length).toBe(5);
    expect(allLogs.filter((l) => l.clean).length).toBe(2);
    expect(allLogs.filter((l) => !l.clean).length).toBe(3);

    // Kiểm tra phân loại ngôn ngữ & tier core/supplemental
    expect(allLogs.some((l) => l.lang === 'zh' && l.tier === 'core' && l.clean)).toBe(true);
    expect(allLogs.some((l) => l.lang === 'en' && l.tier === 'supplemental' && l.clean)).toBe(true);

    // Mọi bản ghi `clean: false` đều bị loại khỏi tập huấn luyện optimizer
    const trainingSet = filterCleanFsrsReviewLogs(allLogs);
    expect(trainingSet.every((l) => l.clean === true)).toBe(true);
  });

  it('Tiêu chí 2 (SPEC-VONG-HOC 7): dưới 1.000 lượt sạch (hoặc <100 thẻ / <14 ngày) từ chối tối ưu, giữ w_default & báo cáo minh bạch', () => {
    const smallLogs = buildSyntheticReviewDataset({
      totalLogs: 420,
      distinctCards: 110,
      spanDays: 20,
      mode: 'faster-forgetting',
    });

    const elig = evaluateFsrsEligibility(smallLogs);
    expect(elig.eligible).toBe(false);
    expect(elig.cleanSampleCount).toBe(420);
    expect(elig.samplesRemaining).toBe(580);

    const report = optimizeFsrsParameters(smallLogs);
    expect(report.status).toBe('insufficient-data');
    expect(report.accepted).toBe(false);
    expect(report.weightsUsed).toEqual([...DEFAULT_FSRS5_WEIGHTS]);
    expect(report.nextEligibleAtSampleCount).toBe(FSRS_OPTIMIZER_GATE.minCleanSamples);

    // Đủ 1.050 lượt nhưng chỉ có 40 thẻ (<100 thẻ) -> vẫn từ chối
    const fewCards = buildSyntheticReviewDataset({
      totalLogs: 1050,
      distinctCards: 40,
      spanDays: 20,
      mode: 'faster-forgetting',
    });
    expect(optimizeFsrsParameters(fewCards).status).toBe('insufficient-data');

    // Telemetry công khai tham số đang dùng + tiến độ thu thập mẫu
    const telemetry = getFsrsTelemetrySummary(smallLogs);
    expect(telemetry.mode).toBe('default');
    expect(telemetry.coreRequestRetention).toBe(0.9);
    expect(telemetry.supplementalRequestRetention).toBe(0.85);
    expect(telemetry.cleanSampleCount).toBe(420);
    expect(telemetry.samplesRemaining).toBe(580);
    expect(telemetry.statusTextVi).toContain('420/1000');
  });

  it('Tiêu chí 3 (SPEC-VONG-HOC 7): >= 1.000 lượt sạch -> optimizer chạy time-split 80/20, xuất đủ báo cáo Log-Loss/RMSE & chỉ chấp nhận khi holdout cải thiện thật', () => {
    const richLogs = buildSyntheticReviewDataset({
      totalLogs: 1200,
      distinctCards: 120,
      spanDays: 35,
      mode: 'faster-forgetting',
      seed: 777,
    });

    const report = optimizeFsrsParameters(richLogs);
    expect(report.sampleCount).toBe(1200);
    expect(report.trainCount).toBe(960);
    expect(report.holdoutCount).toBe(240);
    expect(report.distinctCards).toBe(120);
    expect(report.historyDays).toBeGreaterThanOrEqual(14);
    expect(report.status).toBe('accepted');
    expect(report.accepted).toBe(true);
    expect(report.logLossOptimized).toBeLessThan(report.logLossDefault);
    expect(report.rmseOptimized).toBeLessThanOrEqual(report.rmseDefault);
    expect(report.predictedRetention).toBeGreaterThan(0);
    expect(report.observedRetention).toBeGreaterThan(0);
    expect(report.weightsUsed.length).toBe(19);
    expect(report.weightsUsed).not.toEqual([...DEFAULT_FSRS5_WEIGHTS]);

    // Áp dụng trọng số tối ưu vào scheduler runtime và kiểm telemetry chuyển sang `optimized-v1`
    expect(applyOptimizedFsrsWeights(report.weightsUsed)).toBe(true);
    const telemetryOpt = getFsrsTelemetrySummary(richLogs, {
      customFsrsWeights: report.weightsUsed,
      fsrsCalibrationReport: {
        trainedAt: report.trainedAt,
        version: report.version,
        accepted: report.accepted,
        sampleCount: report.sampleCount,
        logLossDefault: report.logLossDefault,
        logLossOptimized: report.logLossOptimized,
        rmseDefault: report.rmseDefault,
        rmseOptimized: report.rmseOptimized,
        predictedRetention: report.predictedRetention,
        observedRetention: report.observedRetention,
      },
    });
    expect(telemetryOpt.mode).toBe('optimized-v1');
    expect(telemetryOpt.statusTextVi).toContain('optimized-v1');
    expect(telemetryOpt.predictedVsObservedGap).not.toBeNull();

    // Khôi phục trọng số mặc định thành công
    expect(applyOptimizedFsrsWeights(null)).toBe(true);
    expect(ACTIVE_FSRS_OPTIMIZER_WEIGHT_INDICES.length).toBe(12);
    expect(report.activeOptimizedWeightCount).toBe(12);
    expect(report.totalWeightVectorLength).toBe(19);
  });

  it('Vá Lượt 10 YL-155 (production wiring): nạp lại customFsrsWeights khi khởi động (ensureSettings) + reviewCard tự chạy optimizer khi đủ >= 1.000 lượt + getLiveFsrsTelemetrySummary()', async () => {
    // 1. Gieo 1.100 lượt ôn sạch vào IDB + đặt totalReviews = 1.100
    const richLogs = buildSyntheticReviewDataset({
      totalLogs: 1100,
      distinctCards: 120,
      spanDays: 30,
      mode: 'faster-forgetting',
      seed: 901,
    });
    const db = await getDb();
    for (const log of richLogs) {
      await db.put('fsrsReviewLog', log);
    }
    const prog = await ensureProgress();
    await db.put('progress', { ...prog, totalReviews: 1100 });

    // 2. Đường production reviewCard(): chạm ngưỡng >= 1.000 -> tự kích hoạt maybeAutoRunFsrsOptimization() -> runAndApplyFsrsOptimization()
    const card = await addCardToSrs({
      itemId: 'w-auto-opt',
      facet: 'vocab',
      hanzi: '学习',
      pinyin: 'xué xí',
      meaningVi: 'học tập',
      tags: ['stage-1'],
    });
    await reviewCard(card, 'Good');
    // Chờ tác vụ tự tối ưu nền hoàn tất
    await maybeAutoRunFsrsOptimization(1101);
    await new Promise((r) => setTimeout(r, 30));

    const settingsAfterAuto = await ensureSettings();
    expect(settingsAfterAuto.fsrsCalibrationReport?.accepted).toBe(true);
    expect(settingsAfterAuto.customFsrsWeights?.length).toBe(19);
    expect(getActiveFsrsWeightsForDiagnostics()).toEqual(settingsAfterAuto.customFsrsWeights);

    // 3. Mô phỏng khởi động lại app (cold boot): reset bộ nhớ runtime về mặc định -> gọi ensureSettings() PHẢI tự nạp lại customFsrsWeights!
    resetFsrsRuntimeHydrationForTests();
    expect(getActiveFsrsWeightsForDiagnostics()).toEqual(DEFAULT_FSRS5_WEIGHTS);
    await ensureSettings();
    expect(getActiveFsrsWeightsForDiagnostics()).toEqual(settingsAfterAuto.customFsrsWeights);

    // 4. getLiveFsrsTelemetrySummary() đọc từ dữ kiện thật trả mode optimized-v1 + khai rõ 12/19 trọng số chủ động
    const liveSummary = await getLiveFsrsTelemetrySummary();
    expect(liveSummary.mode).toBe('optimized-v1');
    expect(liveSummary.activeOptimizedWeightCount).toBe(12);
    expect(liveSummary.totalWeightVectorLength).toBe(19);

    // 5. Khi saveSettings xoá customFsrsWeights (về undefined) -> runtime trở về DEFAULT_FSRS5_WEIGHTS
    await saveSettings({ customFsrsWeights: undefined });
    expect(getActiveFsrsWeightsForDiagnostics()).toEqual(DEFAULT_FSRS5_WEIGHTS);
  });
});
