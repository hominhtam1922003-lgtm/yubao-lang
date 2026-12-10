import { beforeEach, describe, expect, it } from 'vitest';
import {
  appendAttemptEvent,
  listAttemptEventsForScope,
} from './attemptLogService';
import {
  applyBackupLocally,
  exportFullBackup,
  mergeFullBackups,
} from './authService';
import {
  compactOldAttemptLogs,
  getMonthlyAttemptRollups,
  maybeRunDailyAttemptLogCompaction,
} from './attemptLogCompactor';
import { clearAllDbStores, resetDbHandle, type WeaknessProfileRecord } from './db';
import { signBackupEnvelope, validateAndSanitizeBackup } from './securityGuard';
import { ensureSettings, saveSettings } from './srsEngine';
import { resetStorageDiagnosticsForTests, setActiveAccountScope } from './storageGuard';
import {
  applySessionEventsToWeaknessProfile,
  buildAnonymousTelemetryBatch,
  detectContentAnomalies,
  listWeaknessProfiles,
  MAX_WEAKNESS_PROFILE_SYNC_BYTES,
  MAX_WEAKNESS_PROFILE_SYNC_RECORDS,
  mergeWeaknessProfileSnapshots,
  persistFlaggedContentItemIds,
  resetFlaggedContentHydrationForTests,
  resolveAnonymousContentTelemetryOptIn,
  setFlaggedContentItemIds,
  upsertWeaknessProfilesFromSession,
} from './weaknessProfile';
import { getLangBrainState, invalidateBrainCache, recordBrainAttempt, resetBrainStoreForTests } from './yubaoBrain';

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

describe('YL-146: Bot GĐ2 — nén 90 ngày + máy trạng thái 4 bậc + bất thường nội dung >=10 người + khoá trẻ em', () => {
  beforeEach(async () => {
    installMemoryLocalStorage();
    resetStorageDiagnosticsForTests();
    setActiveAccountScope('bot_gd2_user');
    setFlaggedContentItemIds([]);
    resetDbHandle();
    await clearAllDbStores();
    invalidateBrainCache();
    resetBrainStoreForTests();
  });

  it('Tiêu chí 1 (SPEC-BOT-LOI 6): nén 90 ngày (D-05) — 50 sự kiện cũ 95 ngày cộng dồn chính xác vào monthlyRollups & bị xoá, 20 sự kiện hôm nay còn nguyên', async () => {
    const nowMs = Date.UTC(2026, 11, 9, 12, 0, 0);
    const oldTsBase = nowMs - 95 * 86_400_000;

    for (let i = 0; i < 50; i++) {
      await appendAttemptEvent({
        sessionId: `old_sess_${Math.floor(i / 5)}`,
        lang: 'zh',
        itemId: `old_item_${i}`,
        kind: 'tone-pair',
        chosen: i % 2 === 0 ? 'mài' : 'mǎi',
        expected: 'mǎi',
        correct: i % 2 !== 0,
        diagTag: 'tone-only',
        detail: '3->2',
        promptPreview: 'sensitive typed text should disappear',
        ts: oldTsBase + i * 1000,
      });
    }

    for (let i = 0; i < 20; i++) {
      await appendAttemptEvent({
        sessionId: 'today_sess',
        lang: 'zh',
        itemId: `today_item_${i}`,
        kind: 'tone-pair',
        chosen: 'mǎi',
        expected: 'mǎi',
        correct: true,
        diagTag: 'tone-only',
        detail: '3->2',
        ts: nowMs - (20 - i) * 1000,
      });
    }

    const res = await compactOldAttemptLogs({ nowMs });
    expect(res.compactedCount).toBe(50);
    expect(res.remainingCount).toBe(20);

    const remaining = await listAttemptEventsForScope();
    expect(remaining.length).toBe(20);
    expect(remaining.every((e) => e.sessionId === 'today_sess')).toBe(true);

    const rollups = getMonthlyAttemptRollups();
    expect(rollups.length).toBe(1);
    expect(rollups[0].attempts).toBe(50);
    expect(rollups[0].wrong).toBe(25);
    expect(rollups[0].diagCode).toBe('zh.listen.tone.3->2');
    // Kiểm định không còn lưu chosen / promptPreview / itemId trong rollup
    const serialized = JSON.stringify(rollups);
    expect(serialized).not.toContain('sensitive typed text');
    expect(serialized).not.toContain('old_item_0');
  });

  it('Tiêu chí 2 (SPEC-BOT-LOI 6): máy trạng thái 4 bậc — new -> improving (1 buổi sạch) -> resolved (2 buổi sạch liên tiếp) -> tái sai mở lại new', async () => {
    const t0 = Date.UTC(2026, 11, 1, 9, 0, 0);

    // Buổi 1 (2 sai) + Buổi 2 (2 sai) -> xác nhận trạng thái `new`
    const s1 = [
      await appendAttemptEvent({ sessionId: 's1', lang: 'zh', itemId: 'i1', kind: 'tone-pair', chosen: '2-3', expected: '3-2', correct: false, diagTag: 'tone-only', detail: '3->2', ts: t0 }),
      await appendAttemptEvent({ sessionId: 's1', lang: 'zh', itemId: 'i2', kind: 'tone-pair', chosen: '2-3', expected: '3-2', correct: false, diagTag: 'tone-only', detail: '3->2', ts: t0 + 1000 }),
    ];
    const s2 = [
      await appendAttemptEvent({ sessionId: 's2', lang: 'zh', itemId: 'i3', kind: 'tone-pair', chosen: '2-3', expected: '3-2', correct: false, diagTag: 'tone-only', detail: '3->2', ts: t0 + 86_400_000 }),
      await appendAttemptEvent({ sessionId: 's2', lang: 'zh', itemId: 'i4', kind: 'tone-pair', chosen: '2-3', expected: '3-2', correct: false, diagTag: 'tone-only', detail: '3->2', ts: t0 + 86_401_000 }),
    ];
    await upsertWeaknessProfilesFromSession(s2, s1);
    let profiles = await listWeaknessProfiles({ lang: 'zh' });
    expect(profiles.length).toBe(1);
    expect(profiles[0].status).toBe('new');

    // Buổi 3 sạch hoàn toàn (10 lượt đúng -> tỉ lệ sai trong cửa sổ 10 lượt = 0% < 30%, cleanSessionStreak = 1) -> `improving`
    const s3 = [];
    for (let i = 0; i < 10; i++) {
      s3.push(
        await appendAttemptEvent({
          sessionId: 's3_clean',
          lang: 'zh',
          itemId: `i_clean_${i}`,
          kind: 'tone-pair',
          chosen: '3-2',
          expected: '3-2',
          correct: true,
          diagTag: 'tone-only',
          detail: '3->2',
          ts: t0 + 2 * 86_400_000 + i * 1000,
        }),
      );
    }
    const afterS3 = applySessionEventsToWeaknessProfile(profiles[0], s3)!;
    expect(afterS3.status).toBe('improving');
    expect(afterS3.cleanSessionStreak).toBe(1);

    // Buổi 4 sạch hoàn toàn (buổi phân biệt thứ 2 liên tiếp) -> `resolved`!
    const s4 = [
      await appendAttemptEvent({
        sessionId: 's4_clean',
        lang: 'zh',
        itemId: 'i_clean_b1',
        kind: 'tone-pair',
        chosen: '3-2',
        expected: '3-2',
        correct: true,
        diagTag: 'tone-only',
        detail: '3->2',
        ts: t0 + 3 * 86_400_000,
      }),
    ];
    const afterS4 = applySessionEventsToWeaknessProfile(afterS3, s4)!;
    expect(afterS4.status).toBe('resolved');
    expect(afterS4.cleanSessionStreak).toBe(2);
    expect(afterS4.resolvedAt).toBeTruthy();

    // Buổi 5 tái sai -> mở lại trạng thái `new` và xoá `resolvedAt`!
    const s5Relapse = [
      await appendAttemptEvent({
        sessionId: 's5_relapse',
        lang: 'zh',
        itemId: 'i_relapse',
        kind: 'tone-pair',
        chosen: '2-3',
        expected: '3-2',
        correct: false,
        diagTag: 'tone-only',
        detail: '3->2',
        ts: t0 + 4 * 86_400_000,
      }),
    ];
    const afterS5 = applySessionEventsToWeaknessProfile(afterS4, s5Relapse)!;
    expect(afterS5.status).toBe('new');
    expect(afterS5.resolvedAt).toBeUndefined();
    expect(afterS5.cleanSessionStreak).toBe(0);
  });

  it('Tiêu chí 3 (SPEC-BOT-LOI 6): phát hiện bất thường nội dung (D-06, YL-137) — gắn cờ đỏ item 15 người (85% vs 20%, p<0.01), loại hoàn toàn item 6 người, treo trọng số khi flagged', async () => {
    const report = detectContentAnomalies([
      {
        // Item hỏng: 40 lượt từ 15 người, sai 85% (34/40) so với kỳ vọng IRT 20% (predictedPSum = 32)
        itemId: 'broken_item_15_users',
        lang: 'zh',
        kind: 'listen-hanzi',
        distinctLearners: 15,
        totalAttempts: 40,
        wrongCount: 34,
        predictedPSum: 32,
        diagTagCounts: { homophone: 28, 'same-topic': 6 },
      },
      {
        // Item chỉ có 6 người (< 10): PHẢI bị loại hoàn toàn chống tái định danh!
        itemId: 'small_cohort_6_users',
        lang: 'zh',
        kind: 'listen-hanzi',
        distinctLearners: 6,
        totalAttempts: 40,
        wrongCount: 38,
        predictedPSum: 32,
      },
    ]);

    expect(report.suppressedForPrivacyCount).toBe(1);
    expect(report.findings.some((f) => f.itemId === 'small_cohort_6_users')).toBe(false);
    expect(report.redFlaggedItemIds).toEqual(['broken_item_15_users']);
    const red = report.findings.find((f) => f.itemId === 'broken_item_15_users')!;
    expect(red.status).toBe('RED_FLAG');
    expect(red.pValue).toBeLessThan(0.01);

    // Đưa item cờ đỏ vào danh sách treo trọng số -> sự kiện sai tự gắn flaggedContent:true, không hạ theta hay tăng điểm yếu
    setFlaggedContentItemIds(report.redFlaggedItemIds);
    const thetaBefore = getLangBrainState('zh').theta.listen;

    const flaggedEv = await appendAttemptEvent({
      sessionId: 'sess_protect',
      lang: 'zh',
      itemId: 'broken_item_15_users',
      kind: 'listen-hanzi',
      chosen: '他',
      expected: '她',
      correct: false,
      diagTag: 'homophone',
    });
    expect(flaggedEv.flaggedContent).toBe(true);
    expect(flaggedEv.diagCode).toBe('system.content.flagged.suspended');

    const brainRes = recordBrainAttempt({
      lang: 'zh',
      questionKind: 'listen-hanzi',
      ok: false,
      itemId: 'broken_item_15_users',
      systemError: flaggedEv.flaggedContent,
    });
    expect(brainRes.excludedReason).toBe('system-error');
    expect(getLangBrainState('zh').theta.listen).toBe(thetaBefore);

    const updatedWeaknesses = await upsertWeaknessProfilesFromSession([flaggedEv]);
    expect(updatedWeaknesses.length).toBe(0);
  });

  it('Tiêu chí 4 (SPEC-BOT-LOI 6): quyền trẻ em — hồ sơ 7-11 (và 4-6 / 12+ / chưa khai tuổi) KHOÁ CỨNG anonymousContentTelemetryOptIn === false', async () => {
    expect(resolveAnonymousContentTelemetryOptIn({ ageBand: '7-11' }, true)).toBe(false);
    expect(resolveAnonymousContentTelemetryOptIn({ ageBand: '4-6' }, true)).toBe(false);
    expect(resolveAnonymousContentTelemetryOptIn({ ageBand: '12+' }, true)).toBe(false);
    expect(resolveAnonymousContentTelemetryOptIn({}, true)).toBe(false);

    // Người lớn mặc định false, chỉ bật khi chủ động opt-in = true
    expect(resolveAnonymousContentTelemetryOptIn({ ageBand: 'adult' }, false)).toBe(false);
    expect(resolveAnonymousContentTelemetryOptIn({ ageBand: 'adult' }, undefined)).toBe(false);
    expect(resolveAnonymousContentTelemetryOptIn({ ageBand: 'adult' }, true)).toBe(true);

    const ev = await appendAttemptEvent({
      sessionId: 's_privacy',
      lang: 'zh',
      itemId: 'w_01',
      kind: 'tone-pair',
      chosen: 'raw learner text must never leak',
      expected: 'mǎi',
      correct: false,
      diagTag: 'tone-only',
      promptPreview: 'private prompt preview',
    });

    expect(buildAnonymousTelemetryBatch([ev], { ageBand: '7-11' }, { requestedOptIn: true, cohortHash: 'h1' })).toBeNull();

    const adultBatch = buildAnonymousTelemetryBatch([ev], { ageBand: 'adult' }, { requestedOptIn: true, cohortHash: 'h1' });
    expect(adultBatch).not.toBeNull();
    expect(adultBatch!.length).toBe(1);
    const json = JSON.stringify(adultBatch);
    expect(json).not.toContain('raw learner text');
    expect(json).not.toContain('private prompt preview');
    expect(json).not.toContain('bot_gd2_user');
  });

  it('Bàn giao ngược Tab B + YL-146 cloud sync: đồng bộ anonymousContentTelemetryOptIn qua backup_v3 đúng phạm vi uid & khoá cứng false với hồ sơ trẻ em', async () => {
    setActiveAccountScope('adult_uid_1');
    await saveSettings({ ageBand: 'adult', anonymousContentTelemetryOptIn: true });
    const exportedAdult = await exportFullBackup();
    expect(exportedAdult.settings.anonymousContentTelemetryOptIn).toBe(true);

    // Kiểm định qua validateAndSanitizeBackup: người lớn giữ nguyên true
    const checkedAdult = validateAndSanitizeBackup(JSON.stringify(signBackupEnvelope(exportedAdult)), true);
    expect(checkedAdult.ok).toBe(true);
    expect(checkedAdult.backup!.settings.anonymousContentTelemetryOptIn).toBe(true);

    // Kẻ xấu/cloud cũ cố gửi ageBand='7-11' kèm anonymousContentTelemetryOptIn=true -> PHẢI bị khoá cứng về false!
    const forgedChildBackup = {
      ...exportedAdult,
      settings: {
        ...exportedAdult.settings,
        ageBand: '7-11' as const,
        anonymousContentTelemetryOptIn: true,
      },
    };
    const checkedChild = validateAndSanitizeBackup(JSON.stringify(signBackupEnvelope(forgedChildBackup)), true);
    expect(checkedChild.ok).toBe(true);
    expect(checkedChild.backup!.settings.anonymousContentTelemetryOptIn).toBe(false);

    // Merge 2 thiết bị: máy A đổi sang hồ sơ trẻ em, máy B vẫn còn true -> sau merge phải ép false (fail-closed)
    const mergedConflict = mergeFullBackups(
      {
        ...exportedAdult,
        settings: {
          ...exportedAdult.settings,
          ageBand: '7-11',
          anonymousContentTelemetryOptIn: false,
          fieldUpdatedAt: {
            ...(exportedAdult.settings.fieldUpdatedAt ?? {}),
            ageBand: '2026-12-09T12:00:00.000Z',
            anonymousContentTelemetryOptIn: '2026-12-09T11:00:00.000Z',
          },
        },
      },
      {
        ...exportedAdult,
        settings: {
          ...exportedAdult.settings,
          ageBand: 'adult',
          anonymousContentTelemetryOptIn: true,
          fieldUpdatedAt: {
            ...(exportedAdult.settings.fieldUpdatedAt ?? {}),
            ageBand: '2026-12-09T10:00:00.000Z',
            anonymousContentTelemetryOptIn: '2026-12-09T12:30:00.000Z',
          },
        },
      },
    );
    expect(mergedConflict.settings.ageBand).toBe('7-11');
    expect(mergedConflict.settings.anonymousContentTelemetryOptIn).toBe(false);

    // Cô lập tài khoản: uid khác đọc backup/settings mới không bị rò cờ true của adult_uid_1
    await applyBackupLocally(checkedAdult.backup!, { replace: true });
    expect((await ensureSettings()).anonymousContentTelemetryOptIn).toBe(true);

    setActiveAccountScope('child_uid_2');
    await saveSettings({ ageBand: '7-11', anonymousContentTelemetryOptIn: true });
    expect((await ensureSettings()).anonymousContentTelemetryOptIn).toBe(false);
  });

  it('Vá Lượt 10 YL-146: đo thật kích thước byte snapshot 60 bản ghi + enforce trần byte + nối mergeFullBackups / hydrateFlaggedContentItemIds / maybeRunDailyAttemptLogCompaction', async () => {
    // 1. Tạo 75 bản ghi thực tế -> mergeWeaknessProfileSnapshots kẹp <= 60 bản ghi VÀ <= MAX_WEAKNESS_PROFILE_SYNC_BYTES (48 KB)
    const makeRecord = (i: number): WeaknessProfileRecord => ({
      key: `u:bot_gd2_user::zh.listen.tone.pair-${i}`,
      scope: 'u:bot_gd2_user',
      lang: 'zh',
      diagCode: `zh.listen.tone.pair-${i}`,
      status: i % 4 === 0 ? 'persistent' : i % 4 === 1 ? 'new' : i % 4 === 2 ? 'improving' : 'resolved',
      totalAttempts: 18,
      totalWrong: 8,
      wrongSessionIds: Array.from({ length: 8 }, (_, k) => `sess_2026_12_${i}_${k}`),
      cleanSessionStreak: i % 4 === 3 ? 2 : 0,
      recentAttemptsWindow: Array.from({ length: 10 }, (_, k) => ({
        ts: Date.UTC(2026, 11, 1) + k * 60_000,
        sessionId: `sess_2026_12_${i}_${k}`,
        ok: k % 2 === 0,
      })),
      firstSeenAt: '2026-11-01T08:00:00.000Z',
      lastSeenAt: `2026-12-0${(i % 9) + 1}T10:00:00.000Z`,
    });

    const batchA = Array.from({ length: 40 }, (_, i) => makeRecord(i));
    const batchB = Array.from({ length: 40 }, (_, i) => makeRecord(i + 35));
    const merged60 = mergeWeaknessProfileSnapshots(batchA, batchB);
    const bytes60 = new TextEncoder().encode(JSON.stringify(merged60)).length;

    expect(merged60.length).toBeLessThanOrEqual(MAX_WEAKNESS_PROFILE_SYNC_RECORDS);
    expect(bytes60).toBeLessThanOrEqual(MAX_WEAKNESS_PROFILE_SYNC_BYTES);
    // Xác nhận trần byte hoạt động thật khi hạ ngân sách xuống 8 KB
    const mergedUnder8Kb = mergeWeaknessProfileSnapshots(batchA, batchB, 8 * 1024);
    expect(new TextEncoder().encode(JSON.stringify(mergedUnder8Kb)).length).toBeLessThanOrEqual(8 * 1024);
    expect(mergedUnder8Kb.length).toBeLessThan(merged60.length);

    // 2. Đường production mergeFullBackups giữ nguyên weaknessProfiles & monthlyAttemptRollups giữa 2 thiết bị
    const baseLocal = await exportFullBackup();
    const devA = { ...baseLocal, weaknessProfiles: batchA.slice(0, 3) };
    const devB = { ...baseLocal, weaknessProfiles: batchB.slice(0, 3) };
    const mergedCloud = mergeFullBackups(devA, devB);
    expect(mergedCloud.weaknessProfiles?.length).toBe(6);

    // 3. Đường production hydrateFlaggedContentItemIds: lưu cờ đỏ -> xoá bộ nhớ đệm -> appendAttemptEvent tự nạp & treo trọng số!
    persistFlaggedContentItemIds(['prod_flagged_q_99']);
    resetFlaggedContentHydrationForTests();
    const autoFlaggedEv = await appendAttemptEvent({
      sessionId: 'sess_prod_flag',
      lang: 'zh',
      itemId: 'prod_flagged_q_99',
      kind: 'listen-hanzi',
      chosen: '卖',
      expected: '买',
      correct: false,
      diagTag: 'tone-only',
    });
    expect(autoFlaggedEv.flaggedContent).toBe(true);
    expect(autoFlaggedEv.diagCode).toBe('system.content.flagged.suspended');

    // 4. Đường production maybeRunDailyAttemptLogCompaction: chạy 1 lần/ngày, lần 2 cùng ngày trả null
    // Dùng ngày UTC kế tiếp tương đối từ `autoFlaggedEv.ts + 86_400_000` thay vì hardcode ngày `2026-12-10`
    // (căn cứ sửa sự cố CI run #97/#98/#99 ngày 10/12/2026: bước 3 gọi appendAttemptEvent theo đồng hồ thật
    // nên khi sang đúng 2026-12-10 đã ghi LAST_COMPACTION_DAY_KEY='2026-12-10', trùng mốc cứng 2026-12-10
    // làm maybeRunDailyAttemptLogCompaction trả null đúng luật 1 lần/ngày).
    const nextDayMs = autoFlaggedEv.ts + 86_400_000;
    await appendAttemptEvent({
      sessionId: 'old_daily_compact',
      lang: 'zh',
      itemId: 'old_c_1',
      kind: 'tone-pair',
      chosen: 'mài',
      expected: 'mǎi',
      correct: false,
      diagTag: 'tone-only',
      ts: nextDayMs - 100 * 86_400_000,
    });
    const firstRun = await maybeRunDailyAttemptLogCompaction({ nowMs: nextDayMs });
    expect(firstRun).not.toBeNull();
    expect(firstRun!.compactedCount).toBeGreaterThanOrEqual(1);
    const secondSameDay = await maybeRunDailyAttemptLogCompaction({ nowMs: nextDayMs });
    expect(secondSameDay).toBeNull();
  });
});
