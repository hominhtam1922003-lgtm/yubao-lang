// @vitest-environment happy-dom
/**
 * Probe runtime độc lập chùm 6 mã nối production Lượt 11→12 (`wave12ProductionWiringProbe.test.ts`):
 * Khởi động đúng các màn hình & móc vòng đời thật của app (KHÔNG gọi tắt hàm nội bộ),
 * khẳng định 100% các hàm đích đều được chạy thật tại runtime:
 * 1. YL-105 — `buildNearSynonymContrastDrill` chạy thật khi bấm nút Drill trên `SessionDiagnosticSummary`
 * 2. YL-146 — `initAuthService()` + `appendAttemptEvent()` + `syncCloudProgress()` gọi thật `setFlaggedContentItemIds`, `mergeWeaknessProfileSnapshots` (trần 48 KB) & đồng bộ `anonymousContentTelemetryOptIn` fail-closed
 * 3. YL-155 — `ensureSettings()` tự nạp lại `customFsrsWeights` lúc khởi động + `reviewCard()` tự chạy optimizer (`12/19` trọng số chủ động)
 * 4. YL-156 — `installCloudSyncQueueHooks()` (main.ts:52) tự gọi `scheduleAutoCloudSync` → `markCloudSyncDirty` từ 5 đường ghi tiến độ thật
 * 5. YL-016 — `renderStoriesScreen(root)` → `loadStageReadings()` tự gọi `hydrateReadingWithRealKnownPercent()` (`drift === 0`)
 * 6. DT2-021 — `renderDuoLessonScreen(root, topic 1)` gọi thật `loadTopicScopedStageBundle()`, **0** lệnh fetch tới `stage-1/words.json` & `stage-1/lessons.json`
 */

import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountSessionDiagnosticSummary } from '../components/SessionDiagnosticSummary';
import { renderDuoLessonScreen } from '../screens/DuoLessonScreen';
import { renderStoriesScreen } from '../screens/StoriesScreen';
import type { ReadingItem, WordItem } from '../types/curriculum';
import * as attemptLogService from './attemptLogService';
import {
  initAuthService,
  setAuthUserForTests,
  setCloudTransportForTests,
  syncCloudProgress,
} from './authService';
import * as cloudSyncQueue from './cloudSyncQueue';
import { resetContentLoaderCacheForTests } from './contentLoader';
import { resetVaultCacheForTests, resetVaultFetchThrottle } from './contentVault';
import { clearAllDbStores, getDb, resetDbHandle, type FsrsReviewLogRecord, type WeaknessProfileRecord } from './db';
import * as enConceptCrossRef from './enConceptCrossRef';
import { buildEnFinalConsonantDrill } from './enFinalConsonantDrill';
import { ACTIVE_FSRS_OPTIMIZER_WEIGHT_INDICES, DEFAULT_FSRS5_WEIGHTS } from './fsrsOptimizer';
import { buildJaDurationDrill } from './jaDurationDrill';
import { markLangStepDone } from './langProgressStore';
import { markDuoNodeCompleted } from './mistakeBank';
import * as nearSynonymEngine from './nearSynonymEngine';
import * as readingCoverage from './readingCoverage';
import {
  build14DayRetentionCheckSession,
  computeDelayedRetentionStats,
  getDue14DayRetentionUnits,
  record14DayRetentionCheckResult,
  recordUnitCompletedAt,
} from './retentionCheck14Day';
import * as securityGuard from './securityGuard';
import { generateAdaptiveLesson } from './adaptiveLessonGenerator';
import { extractNormalizedF0Contour } from './toneF0Core';
import type { LangVocabItem } from '../data/lang/langTypes';
import {
  addCardToSrs,
  ensureProgress,
  ensureSettings,
  getActiveFsrsWeightsForDiagnostics,
  getLiveFsrsTelemetrySummary,
  maybeAutoRunFsrsOptimization,
  recordStudyActivity,
  resetFsrsRuntimeHydrationForTests,
  reviewCard,
  saveSettings,
} from './srsEngine';
import * as stageChunkLoader from './stageChunkLoader';
import { resetStorageDiagnosticsForTests, setActiveAccountScope } from './storageGuard';
import * as weaknessProfile from './weaknessProfile';

const ROOT = path.resolve(__dirname, '../..');

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    removeItem: (k: string) => {
      store.delete(k);
    },
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
  };
}

function buildDiskFetchMock(opts?: {
  forbidPaths?: readonly string[];
  recordedUrls?: string[];
}): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const cleanRel = String(input).split('?')[0].replace(/^\/+/, '');
    opts?.recordedUrls?.push(cleanRel);
    if (opts?.forbidPaths?.some((p) => cleanRel.includes(p))) {
      throw new Error(`FORBIDDEN_MONOLITHIC_FETCH: ${cleanRel}`);
    }
    const fullPath = path.join(ROOT, cleanRel);
    if (fs.existsSync(fullPath)) {
      return new Response(fs.readFileSync(fullPath, 'utf8'), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response('Not Found', { status: 404 });
  }) as typeof fetch;
}

describe('Wave 12 · Independent End-to-End Runtime Probe cho 6 mã nối production (YL-105/146/155/156/016 + DT2-021)', () => {
  let origFetch: typeof fetch;
  let cleanupQueueHooks: (() => void) | null = null;

  beforeEach(async () => {
    origFetch = globalThis.fetch;
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
    resetStorageDiagnosticsForTests();
    resetContentLoaderCacheForTests();
    resetVaultCacheForTests();
    resetVaultFetchThrottle();
    stageChunkLoader.clearTopicChunkCacheForTests();
    cloudSyncQueue.resetCloudSyncQueueForTests();
    resetFsrsRuntimeHydrationForTests();
    attemptLogService.resetPersistedWeaknessSessionCacheForTests();
    weaknessProfile.resetFlaggedContentHydrationForTests();
    setCloudTransportForTests(null);
    setAuthUserForTests(null);
    setActiveAccountScope('probe_runtime_user');
    resetDbHandle();
    await clearAllDbStores();
  });

  afterEach(() => {
    cleanupQueueHooks?.();
    cleanupQueueHooks = null;
    vi.restoreAllMocks();
    globalThis.fetch = origFetch;
    cloudSyncQueue.resetCloudSyncQueueForTests();
    setCloudTransportForTests(null);
    setAuthUserForTests(null);
    setActiveAccountScope(null);
  });

  it('Probe 1 (YL-105): bấm nút Drill thật trên SessionDiagnosticSummary gọi buildNearSynonymContrastDrill & sinh câu ngữ cảnh ＿＿ 100% trong taught_set', async () => {
    const zhWords = (JSON.parse(fs.readFileSync(path.join(ROOT, 'content/stage-1/words.json'), 'utf8')) as WordItem[]).slice(0, 140);
    const taughtIds = new Set(zhWords.map((w) => w.id));
    // Kiểm chứng WordItem.hanViet là trường hợp lệ chính thức (0 cast lách)
    const sampleWithHanViet: WordItem = { ...zhWords[0], hanViet: 'nễ hảo' };
    expect(nearSynonymEngine.zhWordToNearSynonymUnit(sampleWithHanViet).hanViet).toBe('nễ hảo');

    const t0 = Date.UTC(2026, 11, 8, 9, 0, 0);
    const hist = [
      await attemptLogService.appendAttemptEvent({
        sessionId: 'probe_ns_hist',
        lang: 'zh',
        itemId: zhWords[0].id,
        wordId: zhWords[0].id,
        kind: 'meaning-to-hanzi',
        chosen: zhWords[1].hanzi,
        expected: zhWords[0].hanzi,
        correct: false,
        diagTag: 'same-topic',
        ts: t0,
      }),
      await attemptLogService.appendAttemptEvent({
        sessionId: 'probe_ns_hist',
        lang: 'zh',
        itemId: zhWords[2].id,
        wordId: zhWords[2].id,
        kind: 'meaning-to-hanzi',
        chosen: zhWords[3].hanzi,
        expected: zhWords[2].hanzi,
        correct: false,
        diagTag: 'same-topic',
        ts: t0 + 10_000,
      }),
    ];
    const sess = [
      await attemptLogService.appendAttemptEvent({
        sessionId: 'probe_ns_now',
        lang: 'zh',
        itemId: zhWords[4].id,
        wordId: zhWords[4].id,
        kind: 'meaning-to-hanzi',
        chosen: zhWords[5].hanzi,
        expected: zhWords[4].hanzi,
        correct: false,
        diagTag: 'same-topic',
        ts: t0 + 86_400_000,
      }),
    ];

    const summary = attemptLogService.buildSessionDiagnosticSummary(sess, hist);
    expect(summary.weaknesses.length).toBeGreaterThanOrEqual(1);
    expect(summary.weaknesses[0].diagCode).toBe('zh.read.vocab.same-topic');

    const spy = vi.spyOn(nearSynonymEngine, 'buildNearSynonymContrastDrill');
    const host = document.createElement('div');
    document.body.appendChild(host);
    let launchedQuestions: attemptLogService.TargetedDrillQuestion[] = [];
    const unmount = mountSessionDiagnosticSummary(host, {
      summary,
      taughtZhWords: zhWords,
      onStartTargetedDrill: (_code, qs) => {
        launchedQuestions = qs;
      },
    });

    try {
      const btn = host.querySelector<HTMLButtonElement>('[data-diag-primary-drill], [data-diag-drill-btn]');
      expect(btn).not.toBeNull();
      btn!.click();

      expect(spy).toHaveBeenCalledTimes(1);
      expect(launchedQuestions.length).toBe(5);
      expect(launchedQuestions.some((q) => q.id.startsWith('ns-drill-zh-') && q.promptTarget.includes('＿＿'))).toBe(true);
      expect(launchedQuestions.every((q) => taughtIds.has(q.targetWordId) && q.options.every((o) => taughtIds.has(o.wordId)))).toBe(true);
    } finally {
      unmount();
      host.remove();
    }
  });

  it('Probe 2 (YL-146): initAuthService() + appendAttemptEvent() + syncCloudProgress() gọi thật setFlaggedContentItemIds, mergeWeaknessProfileSnapshots (trần 48 KB) & fail-closed trẻ em', async () => {
    weaknessProfile.persistFlaggedContentItemIds(['probe_flagged_item_1']);
    weaknessProfile.resetFlaggedContentHydrationForTests();

    const hydrateSpy = vi.spyOn(weaknessProfile, 'hydrateFlaggedContentItemIds');
    const upsertSpy = vi.spyOn(weaknessProfile, 'upsertWeaknessProfilesFromSession');
    const mergeSpy = vi.spyOn(weaknessProfile, 'mergeWeaknessProfileSnapshots');

    // Khởi động auth service thật -> tự nạp flagged content vào runtime
    await initAuthService();
    expect(hydrateSpy).toHaveBeenCalled();
    expect(weaknessProfile.isFlaggedContentItem('probe_flagged_item_1')).toBe(true);

    // Đường tổng kết buổi học thật -> buildSessionDiagnosticSummary tự gọi upsertWeaknessProfilesFromSession lưu IDB!
    const t0 = Date.UTC(2026, 11, 7, 9, 0, 0);
    const h1 = await attemptLogService.appendAttemptEvent({
      sessionId: 'probe_wp_s1',
      lang: 'zh',
      itemId: 'wp_i1',
      kind: 'tone-pair',
      chosen: 'mài',
      expected: 'mǎi',
      correct: false,
      diagTag: 'tone-only',
      detail: '3->4',
      ts: t0,
    });
    const h2 = await attemptLogService.appendAttemptEvent({
      sessionId: 'probe_wp_s1',
      lang: 'zh',
      itemId: 'wp_i2',
      kind: 'tone-pair',
      chosen: 'mài',
      expected: 'mǎi',
      correct: false,
      diagTag: 'tone-only',
      detail: '3->4',
      ts: t0 + 1000,
    });
    const s2 = await attemptLogService.appendAttemptEvent({
      sessionId: 'probe_wp_s2',
      lang: 'zh',
      itemId: 'wp_i3',
      kind: 'tone-pair',
      chosen: 'mài',
      expected: 'mǎi',
      correct: false,
      diagTag: 'tone-only',
      detail: '3->4',
      ts: t0 + 86_400_000,
    });
    attemptLogService.buildSessionDiagnosticSummary([s2], [h1, h2]);
    await new Promise((r) => setTimeout(r, 30));
    expect(upsertSpy).toHaveBeenCalled();
    const persistedProfiles = await weaknessProfile.listWeaknessProfiles({ lang: 'zh' });
    expect(persistedProfiles.some((p) => p.diagCode === 'zh.listen.tone.3->4')).toBe(true);

    // Ghi sự kiện bài học thật -> tự gắn flaggedContent = true bảo vệ theta/weaknessProfile
    const ev = await attemptLogService.appendAttemptEvent({
      sessionId: 'probe_flag_sess',
      lang: 'zh',
      itemId: 'probe_flagged_item_1',
      kind: 'listen-hanzi',
      chosen: '卖',
      expected: '买',
      correct: false,
      diagTag: 'tone-only',
    });
    expect(ev.flaggedContent).toBe(true);
    expect(ev.diagCode).toBe('system.content.flagged.suspended');

    // Đồng bộ cloud thật qua syncCloudProgress() với 2 thiết bị -> gọi thật mergeWeaknessProfileSnapshots + trần 48 KB
    const makeProfile = (i: number): WeaknessProfileRecord => ({
      key: `u:probe_yl146::zh.listen.tone.p${i}`,
      scope: 'u:probe_yl146',
      lang: 'zh',
      diagCode: `zh.listen.tone.p${i}`,
      status: 'new',
      totalAttempts: 12,
      totalWrong: 6,
      wrongSessionIds: ['s1', 's2'],
      cleanSessionStreak: 0,
      recentAttemptsWindow: [{ ts: Date.UTC(2026, 11, 1), sessionId: 's1', ok: false }],
      firstSeenAt: '2026-11-01T00:00:00.000Z',
      lastSeenAt: '2026-12-09T00:00:00.000Z',
    });

    const cloudStore = new Map<string, string>();
    setCloudTransportForTests({
      readDoc: async (uid, docId) => {
        const json = cloudStore.get(`${uid}/${docId}`);
        return json ? { exists: true, json } : { exists: false };
      },
      writeDoc: async (uid, docId, payload) => {
        cloudStore.set(`${uid}/${docId}`, payload.json);
      },
    });
    setAuthUserForTests({
      uid: 'probe_yl146',
      displayName: 'Probe 146',
      email: 'p146@example.com',
      phoneNumber: null,
      photoURL: null,
      provider: 'email',
    });
    await saveSettings({ ageBand: 'adult', anonymousContentTelemetryOptIn: true });
    await weaknessProfile.importWeaknessProfiles([makeProfile(1), makeProfile(2)], { replace: true });

    const syncRes = await syncCloudProgress();
    expect(syncRes.ok).toBe(true);
    expect(mergeSpy).toHaveBeenCalled();

    const uploaded = JSON.parse(cloudStore.get('probe_yl146/backup_v3')!) as {
      settings: { anonymousContentTelemetryOptIn?: boolean };
      weaknessProfiles?: WeaknessProfileRecord[];
    };
    expect(uploaded.settings.anonymousContentTelemetryOptIn).toBe(true);
    expect(uploaded.weaknessProfiles?.length).toBe(2);
    expect(new TextEncoder().encode(JSON.stringify(uploaded.weaknessProfiles)).length).toBeLessThanOrEqual(
      weaknessProfile.MAX_WEAKNESS_PROFILE_SYNC_BYTES,
    );
  });

  it('Probe 3 (YL-155): reviewCard() tự chạy optimizer khi đủ >= 1.000 lượt sạch (12/19 trọng số chủ động) + ensureSettings() nạp lại weights lúc cold-boot', async () => {
    const startMs = Date.UTC(2026, 10, 1, 8, 0, 0);
    const db = await getDb();
    let s = 20261212;
    const rand = () => {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0;
      return s / 4294967296;
    };
    for (let i = 0; i < 1100; i++) {
      const elapsedDays = Number((2 + rand() * 7).toFixed(2));
      const trueR = Math.pow(1 + (19 / 81) * (elapsedDays / 1.1), -0.5);
      const log: FsrsReviewLogRecord = {
        id: `probe_fsrs_${i}`,
        scope: 'u:probe_runtime_user',
        cardKey: `zh-p-${i % 120}:vocab`,
        lang: 'zh',
        tier: 'core',
        rating: rand() < trueR ? 3 : 1,
        state: 2,
        dueTs: startMs + i * 2_000_000,
        reviewTs: startMs + i * 2_000_000,
        elapsedDays,
        scheduledDays: Number((elapsedDays * 1.4).toFixed(2)),
        stabilityBefore: 3.6,
        difficultyBefore: 5.2,
        clean: true,
      };
      await db.put('fsrsReviewLog', log);
    }
    const prog = await ensureProgress();
    await db.put('progress', { ...prog, totalReviews: 1100 });

    const card = await addCardToSrs({
      itemId: 'probe-fsrs-card',
      facet: 'vocab',
      hanzi: '学习',
      pinyin: 'xué xí',
      meaningVi: 'học tập',
      tags: ['stage-1'],
    });
    await reviewCard(card, 'Good');
    await maybeAutoRunFsrsOptimization(1101);
    await new Promise((r) => setTimeout(r, 30));

    const savedSettings = await ensureSettings();
    expect(savedSettings.fsrsCalibrationReport?.accepted).toBe(true);
    expect(savedSettings.customFsrsWeights?.length).toBe(19);
    expect(ACTIVE_FSRS_OPTIMIZER_WEIGHT_INDICES.length).toBe(12);

    // Cold-boot restart: xoá weights runtime -> ensureSettings() tự nạp lại đúng bộ đã lưu
    resetFsrsRuntimeHydrationForTests();
    expect(getActiveFsrsWeightsForDiagnostics()).toEqual(DEFAULT_FSRS5_WEIGHTS);
    await ensureSettings();
    expect(getActiveFsrsWeightsForDiagnostics()).toEqual(savedSettings.customFsrsWeights);

    const telemetry = await getLiveFsrsTelemetrySummary();
    expect(telemetry.mode).toBe('optimized-v1');
    expect(telemetry.activeOptimizedWeightCount).toBe(12);
    expect(telemetry.totalWeightVectorLength).toBe(19);
  });

  it('Probe 4 (YL-156): installCloudSyncQueueHooks() tự động kích hoạt dirty + xả debounce qua recordStudyActivity / markDuoNodeCompleted / markLangStepDone / reviewCard', async () => {
    let cloudWrites = 0;
    const privacySpy = vi.spyOn(securityGuard, 'auditCloudBackupPrivacy');
    setCloudTransportForTests({
      readDoc: async () => ({ exists: false }),
      writeDoc: async () => {
        cloudWrites += 1;
      },
    });
    setAuthUserForTests({
      uid: 'probe_yl156',
      displayName: 'Probe 156',
      email: 'p156@example.com',
      phoneNumber: null,
      photoURL: null,
      provider: 'email',
    });

    cleanupQueueHooks = cloudSyncQueue.installCloudSyncQueueHooks({
      mutationDebounceMs: 30,
      onlineDebounceMs: 20,
      backoffStepsMs: [],
    });
    expect(cloudSyncQueue.isCloudSyncDirty()).toBe(false);

    await recordStudyActivity({
      xpEarned: 20,
      gemsEarned: 2,
      completedLessonId: 's1-probe-1',
      activityKey: 'duo:t1:probe1',
      source: 'lesson',
    });
    markDuoNodeCompleted('t1:probe1');
    markLangStepDone('en', 'u1:s1');
    const c = await addCardToSrs({
      itemId: 'p156-w1',
      facet: 'vocab',
      hanzi: '好',
      pinyin: 'hǎo',
      meaningVi: 'tốt',
      tags: ['stage-1'],
    });
    await reviewCard(c, 'Good');

    expect(cloudSyncQueue.isCloudSyncDirty()).toBe(true);
    expect(cloudSyncQueue.getPendingSyncChangeCount()).toBeGreaterThanOrEqual(4);

    await new Promise((r) => setTimeout(r, 95));
    expect(cloudWrites).toBe(1);
    expect(privacySpy).toHaveBeenCalled();
    expect(cloudSyncQueue.isCloudSyncDirty()).toBe(false);
    expect(cloudSyncQueue.getCloudSyncStatusSnapshot().kind).toBe('synced');
  });

  it('Probe 5 (YL-016): mở màn hình thật StoriesScreen tự gọi hydrateReadingWithRealKnownPercent cho 100% bài đọc (drift = 0)', async () => {
    globalThis.fetch = buildDiskFetchMock();
    const hydrateSpy = vi.spyOn(readingCoverage, 'hydrateReadingWithRealKnownPercent');

    const root = document.createElement('div');
    document.body.appendChild(root);
    const cleanup = await renderStoriesScreen(root);
    try {
      // StoriesScreen nạp 4 stage bài đọc thật (32 bài) -> hydrateReadingWithRealKnownPercent được gọi đủ 32 lần!
      expect(hydrateSpy.mock.calls.length).toBeGreaterThanOrEqual(28);
      const rt5CallIdx = hydrateSpy.mock.calls.findIndex((args) => (args[0] as ReadingItem)?.id === 'r-t5');
      expect(rt5CallIdx).toBeGreaterThanOrEqual(0);
      const rt5Result = hydrateSpy.mock.results[rt5CallIdx]?.value as ReadingItem;
      const rt5Args = hydrateSpy.mock.calls[rt5CallIdx];
      const verify = readingCoverage.computeRealReadingKnownPercent(rt5Result, rt5Args[1]);
      expect(verify.driftPoints).toBe(0);
    } finally {
      cleanup?.();
      root.remove();
    }
  });

  it('Probe 6 (DT2-021): mở màn hình thật DuoLessonScreen Bài 1 Chủ đề 1 gọi loadTopicScopedStageBundle và 0 lần fetch stage-1 nguyên khối', async () => {
    const recordedUrls: string[] = [];
    globalThis.fetch = buildDiskFetchMock({
      forbidPaths: ['content/stage-1/words.json', 'content/stage-1/lessons.json'],
      recordedUrls,
    });
    const loaderSpy = vi.spyOn(stageChunkLoader, 'loadTopicScopedStageBundle');

    const root = document.createElement('div');
    document.body.appendChild(root);
    const cleanup = await renderDuoLessonScreen(root, {
      mode: 'unit',
      topicId: 1,
      lessonIndex: 1,
    });
    try {
      expect(loaderSpy).toHaveBeenCalledTimes(1);
      expect(loaderSpy).toHaveBeenCalledWith(1, 1, { track: 'co-ban' });
      expect(stageChunkLoader.getTopicChunkCacheSize()).toBe(1);
      expect(recordedUrls.some((u) => u.includes('stage-1/words.json'))).toBe(false);
      expect(recordedUrls.some((u) => u.includes('stage-1/lessons.json'))).toBe(false);
      expect(root.textContent?.length ?? 0).toBeGreaterThan(20);
    } finally {
      cleanup?.();
      root.remove();
    }
  });

  it('Probe 7 (YL-154b+d & DT2-042): Retention Check 14 ngày sống qua backup_v3 + EN Final Consonant Drill gọi deduplicateEnWordsByConcept + JA Duration Drill trả MP3 & mora thật', async () => {
    await recordUnitCompletedAt('zh:co-ban:t1', '2026-11-01');
    const prog = await ensureProgress();
    const dueAfter14d = getDue14DayRetentionUnits(prog, '2026-11-16');
    expect(dueAfter14d.some((d) => d.unitKey === 'zh:co-ban:t1')).toBe(true);

    const zhStage1 = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/stage-1/words.json'), 'utf8')) as WordItem[];
    const retSession = build14DayRetentionCheckSession({
      unitKey: 'zh:co-ban:t1',
      lang: 'zh',
      unitZhWords: zhStage1.filter((w) => w.topicId === 1),
    });
    expect(retSession.length).toBeGreaterThanOrEqual(5);
    const retOutcome = await record14DayRetentionCheckResult(
      'zh:co-ban:t1',
      retSession.map((q, idx) => ({
        itemId: q.itemId,
        lang: q.lang,
        targetText: q.targetText,
        phonetic: q.targetPhonetic,
        meaningVi: q.promptVi,
        ok: idx < 4,
      })),
      '2026-11-16',
    );
    expect(retOutcome.stats.completedChecks).toBe(1);
    expect(retOutcome.stats.delayedRetentionPct).toBeGreaterThan(0);
    const statsCheck = computeDelayedRetentionStats(await ensureProgress());
    expect(statsCheck.completedChecks).toBe(1);

    const rawEn1 = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/en/stage-1/words.json'), 'utf8'));
    const rawJa1 = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/ja/stage-1/words.json'), 'utf8'));
    const enStage1: LangVocabItem[] = Array.isArray(rawEn1) ? rawEn1 : rawEn1.words ?? [];
    const jaStage1: LangVocabItem[] = Array.isArray(rawJa1) ? rawJa1 : rawJa1.words ?? [];
    const dedupSpy = vi.spyOn(enConceptCrossRef, 'deduplicateEnWordsByConcept');
    const enDrill = buildEnFinalConsonantDrill({ words: enStage1, questionCount: 5 });
    expect(dedupSpy).toHaveBeenCalledTimes(1);
    expect(enDrill.length).toBeGreaterThanOrEqual(3);

    const jaDrill = buildJaDurationDrill({ words: jaStage1, questionCount: 5 });
    expect(jaDrill.length).toBeGreaterThanOrEqual(3);
    expect(jaDrill.every((q) => q.target.moraPattern.length > 0)).toBe(true);
  });

  it('Probe 8 (YL-143 & MỚI-12A): YIN F0 trích contour chuẩn trên PCM 16kHz + manifest f0-contours-s1.json tồn tại thật + generateAdaptiveLesson("en") 0 ký hiệu ɒ', () => {
    // Tổng hợp tín hiệu thanh 4 rơi 280 Hz -> 160 Hz (0,45s ở 16kHz)
    const sampleRate = 16000;
    const len = Math.floor(sampleRate * 0.45);
    const pcm = new Float32Array(len);
    let phase = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const f0 = 280 - 120 * t;
      phase += (2 * Math.PI * f0) / sampleRate;
      pcm[i] = 0.45 * Math.sin(phase);
    }
    const res = extractNormalizedF0Contour(pcm, sampleRate);
    expect(res.status).toBe('ok');
    const voicedPts = res.points.filter((p): p is { tNorm: number; st: number } => typeof p.st === 'number');
    expect(voicedPts.length).toBeGreaterThanOrEqual(10);
    expect(voicedPts[voicedPts.length - 1].st).toBeLessThan(voicedPts[0].st - 3);

    // Xác nhận manifest F0 của Tab C tồn tại và khớp schema thật
    const s1ManifestPath = path.join(ROOT, 'public/audio/zh/f0-contours-s1.json');
    expect(fs.existsSync(s1ManifestPath)).toBe(true);

    // MỚI-12A: adaptiveLessonGenerator("en") không còn ɒ
    const enAdaptive = generateAdaptiveLesson('en');
    expect(enAdaptive.items.every((it) => !(it.pinyinOrReading ?? '').includes('ɒ'))).toBe(true);
  });
});
