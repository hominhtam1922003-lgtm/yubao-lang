// @vitest-environment happy-dom
/**
 * Bộ kiểm thử hồi quy Khối A Đợt 2 — Cụm 2: Kinh tế Xu/Ngọc & Đồng hồ tin cậy
 * Bao phủ đầy đủ 5 mã lỗi: DT2-066, DT2-071, DT2-059, DT2-069, DT2-070.
 */

import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderAppShell } from '../components/AppShell';
import {
  applyBackupLocally,
  CLOUD_BACKUP_DOC_ID,
  clearAllLocalLearningData,
  exportFullBackup,
  setAuthUserForTests,
  setCloudTransportForTests,
  setLocalOwnerUid,
  syncCloudProgress,
  type LangCloudBackup,
} from './authService';
import { clearAllDbStores, getDb } from './db';
import {
  DAILY_QUEST_REWARDS,
  getDailyAcademyQuests,
  markDailyQuestClaimed,
  recordDailyQuestProgress,
} from './langProgressStore';
import {
  activateXpBoost,
  canClaimDailyFreeBoost,
  getXpBoostRemainingSec,
  MAX_XP_BOOST_MINUTES,
  mergeDuoCloudSnapshots,
} from './mistakeBank';
import {
  clearSpeakingMute,
  getSpeakingMuteRemainingSec,
  isSpeakingMuted,
  snoozeSpeakingExercises,
} from './recorder';
import {
  MAX_VALID_GEMS,
  MAX_VALID_XP,
  signBackupEnvelope,
  validateAndSanitizeBackup,
} from './securityGuard';
import {
  addCardToSrs,
  buyHeartRefillWithGems,
  buyPracticePassWithGems,
  buyStreakFreezeWithGems,
  buyXpBoostWithGems,
  computeStreak,
  currentWeekKey,
  earnGems,
  ECONOMY_CONFIG,
  ensureProgress,
  ensureSettings,
  filterDueCards,
  getAllCards,
  getGems,
  getTodayXp,
  HEART_REFILL_GEM_PRICE,
  PRACTICE_PASS_GEM_PRICE,
  recordStudyActivity,
  spendGems,
  STREAK_FREEZE_GEM_PRICE,
  todayIsoDate,
  XP_BOOST_GEM_PRICE,
} from './srsEngine';
import { resetStorageDiagnosticsForTests, setDeviceIdForTests } from './storageGuard';
import {
  advanceTrustedMonotonicMsForTests,
  DAY_MS,
  getTrustedIsoDate,
  getTrustedNowMs,
  resetTrustedClockForTests,
  shiftIsoDate,
  syncServerClock,
} from './trustedClock';

const BASE_EPOCH_MS = Date.parse('2026-12-09T03:00:00.000Z'); // 10:00 GMT+7 Thứ Tư

function installMemoryLocalStorage() {
  const map = new Map<string, string>();
  const store: Storage = {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    removeItem: (k: string) => {
      map.delete(k);
    },
    setItem: (k: string, v: string) => {
      map.set(k, String(v));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: store });
  Object.defineProperty(window, 'localStorage', { configurable: true, writable: true, value: store });
  return map;
}

beforeEach(async () => {
  // Chỉ giả lập đồng hồ hệ thống Date (không đóng băng event loop / fake-indexeddb / performance.now)
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(BASE_EPOCH_MS);
  installMemoryLocalStorage();
  resetStorageDiagnosticsForTests();
  resetTrustedClockForTests(BASE_EPOCH_MS, -420);
  setCloudTransportForTests(null);
  setAuthUserForTests(null);
  setLocalOwnerUid(null);
  setDeviceIdForTests('dev-c2-main');
  await clearAllDbStores();
  await clearAllLocalLearningData();
  clearSpeakingMute();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  setCloudTransportForTests(null);
  setAuthUserForTests(null);
});

describe('Khối A Đợt 2 — Cụm 2: Kinh tế Xu/Ngọc & Đồng hồ tin cậy (DT2-066, DT2-071, DT2-059, DT2-069, DT2-070)', () => {
  it('DT2-066: chặn vòng farm lặp bài/review/placement/exam/match/legendary; giữ nguyên 100% XP cho người học thật; 18/18 điểm gọi có dedup', async () => {
    // 1. Học lại cùng 1 bài 5 lần trong ngày -> lần 1: 100%, lần 2: 25% & 0 Ngọc, lần 3..5: 0 XP & 0 Ngọc
    const startGems = getGems(await ensureProgress());
    const r1 = await recordStudyActivity({ xpEarned: 40, source: 'lesson', activityKey: 'zh:unit:co-ban:t1:l1' });
    expect(r1.xp).toBe(40);
    expect(getGems(r1) - startGems).toBe(4);

    const r2 = await recordStudyActivity({ xpEarned: 40, source: 'lesson', activityKey: 'zh:unit:co-ban:t1:l1' });
    expect(r2.xp).toBe(50); // +10 XP (25%)
    expect(getGems(r2) - startGems).toBe(4); // 0 Ngọc lần lặp

    for (let i = 0; i < 3; i++) {
      const rRep = await recordStudyActivity({ xpEarned: 40, source: 'lesson', activityKey: 'zh:unit:co-ban:t1:l1' });
      expect(rRep.xp).toBe(50);
      expect(getGems(rRep) - startGems).toBe(4);
    }

    // 2. Người học bình thường làm 3 bài mới khác nhau trong ngày -> nhận đủ 100% XP cả 3 bài!
    await clearAllDbStores();
    await recordStudyActivity({ xpEarned: 40, source: 'lesson', activityKey: 'zh:unit:co-ban:t1:l1' });
    await recordStudyActivity({ xpEarned: 45, source: 'lesson', activityKey: 'zh:unit:co-ban:t1:l2' });
    const normalAfter = await recordStudyActivity({ xpEarned: 35, source: 'lesson', activityKey: 'en:unit:u1:s1' });
    expect(normalAfter.xp).toBe(40 + 45 + 35);

    // 3. Mô phỏng bot farm 1 giờ trên mọi kênh mạnh nhất: Review 60 thẻ, Placement, Exam nộp trắng, Match treo máy, Legendary
    await clearAllDbStores();
    // 3a. Kênh Review kho 60 thẻ (H190): gọi 30 lần × 360 XP -> phải bị chặn trần review ngày (120 XP)!
    for (let i = 0; i < 30; i++) {
      await recordStudyActivity({ xpEarned: 360, source: 'review', activityKey: `review:all:due:${i}` });
    }
    const afterReviewFarm = await ensureProgress();
    expect(afterReviewFarm.xp).toBeLessThanOrEqual(ECONOMY_CONFIG.dailyReviewXpCap);

    // 3b. Kênh Placement (H72): gọi 10 lần cùng ngôn ngữ -> chỉ thưởng duy nhất 1 lần & 0 Ngọc
    const xpBeforePl = afterReviewFarm.xp;
    const gemsBeforePl = getGems(afterReviewFarm);
    for (let i = 0; i < 10; i++) {
      await recordStudyActivity({ xpEarned: 40, source: 'placement', activityKey: 'placement:en' });
    }
    const afterPl = await ensureProgress();
    expect(afterPl.xp - xpBeforePl).toBe(40);
    expect(getGems(afterPl) - gemsBeforePl).toBe(0);

    // 3c. Kênh Exam nộp bài trắng (H59) & Match treo máy 0 cặp (H138/H184) -> 0 XP, 0 Ngọc
    const xpBeforeZero = afterPl.xp;
    const gemsBeforeZero = getGems(afterPl);
    await recordStudyActivity({ xpEarned: 0, source: 'exam', activityKey: 'exam:zh:st1' });
    await recordStudyActivity({ xpEarned: 0, source: 'match', activityKey: 'match:zh:1' });
    const afterZero = await ensureProgress();
    expect(afterZero.xp).toBe(xpBeforeZero);
    expect(getGems(afterZero)).toBe(gemsBeforeZero);

    // 3d. Kênh Legendary boost loop (H150): kích hoạt boost miễn phí từ legendary chỉ được 1 lần/ngày
    expect(canClaimDailyFreeBoost()).toBe(true);
    const firstBoost = activateXpBoost(15, { source: 'legendary' });
    expect(firstBoost).not.toBe('');
    expect(canClaimDailyFreeBoost()).toBe(false);
    advanceTrustedMonotonicMsForTests(16 * 60_000);
    expect(getXpBoostRemainingSec()).toBe(0);
    activateXpBoost(15, { source: 'legendary' });
    expect(getXpBoostRemainingSec()).toBe(0); // Không thể tái kích hoạt boost miễn phí trong cùng ngày!

    // 3e. Kênh spam 50 bài khác nhau trong 1 giờ -> tổng XP & Ngọc từ hoạt động bị khóa cứng dưới trần ngày
    for (let i = 0; i < 50; i++) {
      await recordStudyActivity({ xpEarned: 60, source: 'lesson', activityKey: `zh:spam:t${i}` });
    }
    const afterSpam = await ensureProgress();
    expect(afterSpam.xp).toBeLessThanOrEqual(ECONOMY_CONFIG.dailyActivityXpCap);
    expect(getGems(afterSpam) - 50).toBeLessThanOrEqual(ECONOMY_CONFIG.dailyActivityGemsCap);

    // 4. Kiểm định tĩnh 100% điểm gọi `recordStudyActivity` (17 màn hình + reviewCardAndAward trong srsEngine) đều truyền `activityKey` và `source`
    const screensDir = path.resolve(process.cwd(), 'src/screens');
    const filesToScan = [
      ...fs.readdirSync(screensDir).filter((f) => f.endsWith('.ts')).map((f) => path.join(screensDir, f)),
      path.resolve(process.cwd(), 'src/services/srsEngine.ts'),
    ];
    let callCount = 0;
    const missingDedup: string[] = [];
    for (const filePath of filesToScan) {
      const content = fs.readFileSync(filePath, 'utf8');
      const regex = /recordStudyActivity\s*\(\s*\{([\s\S]*?)\}\s*\)/g;
      let m: RegExpExecArray | null;
      while ((m = regex.exec(content)) !== null) {
        callCount += 1;
        const body = m[1];
        if (!body.includes('activityKey') || !body.includes('source')) {
          missingDedup.push(`${path.basename(filePath)}:${body.trim().slice(0, 60)}`);
        }
      }
    }
    expect(callCount).toBeGreaterThanOrEqual(18);
    expect(missingDedup).toEqual([]);
  });

  it('DT2-071: hồi Tim miễn phí trả 0 Ngọc; mô phỏng kiểm kê kinh tế 1 tuần đạt tỷ lệ sink/source trong biên mục tiêu công bố', async () => {
    // 1. Đường hồi Tim (recover-heart) KHÔNG bao giờ trả thưởng Ngọc (kể cả khi caller truyền gemsEarned > 0), XP <= 10 và tối đa 2 lần/ngày
    const initP = await ensureProgress();
    const startGems = getGems(initP);
    const rh1 = await recordStudyActivity({ xpEarned: 45, gemsEarned: 20, source: 'recover-heart', activityKey: 'recover-heart:zh' });
    const rh2 = await recordStudyActivity({ xpEarned: 45, gemsEarned: 20, source: 'recover-heart', activityKey: 'recover-heart:zh' });
    const rh3 = await recordStudyActivity({ xpEarned: 45, gemsEarned: 20, source: 'recover-heart', activityKey: 'recover-heart:zh' });
    expect(getGems(rh1)).toBe(startGems);
    expect(getGems(rh2)).toBe(startGems);
    expect(getGems(rh3)).toBe(startGems);
    expect(rh1.xp).toBe(ECONOMY_CONFIG.recoverHeartMaxXp);
    expect(rh2.xp).toBe(ECONOMY_CONFIG.recoverHeartMaxXp * 2);
    expect(rh3.xp).toBe(ECONOMY_CONFIG.recoverHeartMaxXp * 2); // Lần 3 trong ngày = 0 XP

    // 2. Mô phỏng 1 tuần học thật (7 ngày): 3 bài mới/ngày × 6 ngày + hoàn thành 3 quest trong 5 ngày + 1 rương 25 Ngọc
    await clearAllDbStores();
    await clearAllLocalLearningData();
    resetTrustedClockForTests(BASE_EPOCH_MS, -420);

    let totalWeeklySources = 0;
    let totalWeeklySinks = 0;

    for (let day = 0; day < 7; day++) {
      if (day > 0) {
        advanceTrustedMonotonicMsForTests(DAY_MS);
      }
      // Nghỉ 1 ngày (day === 3) cho sát nhịp học thật 6/7 ngày
      if (day === 3) continue;

      for (let l = 1; l <= 3; l++) {
        const before = await ensureProgress();
        const after = await recordStudyActivity({
          xpEarned: 40,
          source: 'lesson',
          activityKey: `zh:unit:co-ban:t${day + 1}:l${l}`,
        });
        totalWeeklySources += Math.max(0, getGems(after) - getGems(before));
      }
      recordDailyQuestProgress({ lessons: 3, highAcc: 1, symbols: 3 });

      // Hoàn thành & nhận 3 nhiệm vụ ngày trong 5 ngày học
      if (day < 6) {
        const quests = getDailyAcademyQuests(120, 50);
        for (const q of quests) {
          if (q.completed && markDailyQuestClaimed(q.id)) {
            await earnGems(q.rewardXu);
            totalWeeklySources += q.rewardXu;
          }
        }
      }

      // 1 rương chặng trong tuần (25 Ngọc)
      if (day === 2) {
        await earnGems(25);
        totalWeeklySources += 25;
      }

      // Sink thực tế trong tuần (người học thật tiêu trung bình ~190 Ngọc/tuần trên nguồn ~297 Ngọc/tuần ≈ 64%):
      // - Ngày 1: mua gói XP Boost ×2 (80 Ngọc)
      if (day === 1) {
        const boostBuy = await buyXpBoostWithGems(15);
        expect(boostBuy.ok).toBe(true);
        totalWeeklySinks += XP_BOOST_GEM_PRICE;
        // Không được mua XP Boost lần 2 trong cùng ngày
        const dupBoost = await buyXpBoostWithGems(15);
        expect(dupBoost.ok).toBe(false);
      }
      // - Ngày 2: nạp đầy Tim khi gặp bài khó (50 Ngọc)
      if (day === 2) {
        const refill = await buyHeartRefillWithGems();
        expect(refill.ok).toBe(true);
        totalWeeklySinks += HEART_REFILL_GEM_PRICE;
      }
      // - Ngày 5: mở gói luyện chuyên sâu / đề thi thử tuần (60 Ngọc) cho tuần hiện tại
      if (day === 5) {
        const curWeekKey = currentWeekKey();
        const passRes = await buyPracticePassWithGems(`weekly-drill:${curWeekKey}`);
        expect(passRes.ok).toBe(true);
        totalWeeklySinks += PRACTICE_PASS_GEM_PRICE;
        // Mua trùng cùng passId bị chặn
        const dupPass = await buyPracticePassWithGems(`weekly-drill:${curWeekKey}`);
        expect(dupPass.ok).toBe(false);
      }
    }

    // Có thể mua thêm Streak Freeze (150 Ngọc) khi còn đủ Ngọc (sink sẵn có khác; lưu ý ngày 3 nghỉ đã tự tiêu thụ 1 freeze theo YL-041/DT2-060 nên 0 -> 1)
    const freezeRes = await buyStreakFreezeWithGems();
    if (freezeRes.ok) {
      // Kiểm chứng giao dịch trừ đúng 150 Ngọc vào sổ cái
      expect(freezeRes.progress?.freezesLeft).toBe(1);
      expect(STREAK_FREEZE_GEM_PRICE).toBe(150);
    }

    // Tổng nguồn tuần đã giảm rõ rệt so với mức lạm phát 800-900 cũ
    expect(DAILY_QUEST_REWARDS.xp + DAILY_QUEST_REWARDS.lesson + DAILY_QUEST_REWARDS.mastery).toBe(40);
    expect(totalWeeklySources).toBeGreaterThanOrEqual(200);
    expect(totalWeeklySources).toBeLessThanOrEqual(450);

    // Tỷ lệ Sink / Nguồn nằm đẹp trong biên mục tiêu công bố (35% - 85%)
    const sinkSourceRatio = totalWeeklySinks / totalWeeklySources;
    expect(sinkSourceRatio).toBeGreaterThanOrEqual(ECONOMY_CONFIG.targetWeeklySinkSourceRatioMin);
    expect(sinkSourceRatio).toBeLessThanOrEqual(ECONOMY_CONFIG.targetWeeklySinkSourceRatioMax);

    // 3. Xác minh Cửa hàng Ngọc trên AppShell (DT2-071 lượt 5):
    //    (a) Đủ Ngọc: bấm mua XP Boost (80 Ngọc) & Gói Luyện Tuần (60 Ngọc) -> trừ Ngọc thật (DB + DOM) + hiệu lực áp dụng ngay!
    await clearAllDbStores();
    await clearAllLocalLearningData();
    await earnGems(200); // 50 + 200 = 250 Ngọc
    const progBeforeUi = await ensureProgress();
    const settingsUi = await ensureSettings();
    const root = document.createElement('div');
    renderAppShell({ root, progress: progBeforeUi, settings: settingsUi });

    expect(root.querySelector('[data-gem-shop]')).not.toBeNull();
    expect(root.querySelector('[data-gem-shop-balance]')?.textContent).toContain(`${getGems(progBeforeUi)} Ngọc`);
    const boostBtn = root.querySelector<HTMLButtonElement>('[data-buy-boost]');
    const passBtn = root.querySelector<HTMLButtonElement>('[data-buy-pass]');
    expect(boostBtn).not.toBeNull();
    expect(passBtn).not.toBeNull();

    // Cụm G (59): Bấm nút mua mở hộp xác nhận ghi rõ giá + quyền lợi (chưa trừ Ngọc ngay 1 cú bấm)
    boostBtn!.click();
    await new Promise((r) => setTimeout(r, 15));
    expect(getGems(await ensureProgress())).toBe(getGems(progBeforeUi));
    const confirmBoostBtn = document.querySelector<HTMLButtonElement>('[data-gem-shop-confirm-modal="xp-boost"] [data-gem-confirm-ok]');
    expect(confirmBoostBtn).not.toBeNull();
    confirmBoostBtn!.click();
    await new Promise((r) => setTimeout(r, 25));
    const afterBoostUi = await ensureProgress();
    expect(getGems(afterBoostUi)).toBe(getGems(progBeforeUi) - XP_BOOST_GEM_PRICE);
    expect(root.querySelector('[data-gem-shop-balance]')?.textContent).toContain(`${getGems(afterBoostUi)} Ngọc`);
    expect(getXpBoostRemainingSec()).toBeGreaterThan(0);

    passBtn!.click();
    await new Promise((r) => setTimeout(r, 15));
    expect(getGems(await ensureProgress())).toBe(getGems(afterBoostUi));
    const confirmPassBtn = document.querySelector<HTMLButtonElement>('[data-gem-shop-confirm-modal="weekly-pass"] [data-gem-confirm-ok]');
    expect(confirmPassBtn).not.toBeNull();
    confirmPassBtn!.click();
    await new Promise((r) => setTimeout(r, 25));
    const afterPassUi = await ensureProgress();
    expect(getGems(afterPassUi)).toBe(getGems(afterBoostUi) - PRACTICE_PASS_GEM_PRICE);
    expect(root.querySelector('[data-gem-shop-balance]')?.textContent).toContain(`${getGems(afterPassUi)} Ngọc`);
    expect(afterPassUi.purchasedPasses ?? []).toContain(`weekly-drill:${currentWeekKey()}`);

    //    (b) Thiếu Ngọc: khởi tạo tài khoản chỉ còn 30 Ngọc (< 60 & 80) -> bấm cả 2 nút đều bị chặn, số dư & hiệu lực giữ nguyên!
    await clearAllDbStores();
    await clearAllLocalLearningData();
    await spendGems(20); // 50 - 20 = 30 Ngọc
    const poorProg = await ensureProgress();
    expect(getGems(poorProg)).toBe(30);
    const poorRoot = document.createElement('div');
    renderAppShell({ root: poorRoot, progress: poorProg, settings: settingsUi });

    poorRoot.querySelector<HTMLButtonElement>('[data-buy-boost]')!.click();
    await new Promise((r) => setTimeout(r, 25));
    expect(getGems(await ensureProgress())).toBe(30);
    expect(getXpBoostRemainingSec()).toBe(0);
    expect(poorRoot.querySelector('[data-gem-shop-msg]')?.textContent).toContain(`${XP_BOOST_GEM_PRICE}`);

    poorRoot.querySelector<HTMLButtonElement>('[data-buy-pass]')!.click();
    await new Promise((r) => setTimeout(r, 25));
    const stillPoor = await ensureProgress();
    expect(getGems(stillPoor)).toBe(30);
    expect(stillPoor.purchasedPasses ?? []).toEqual([]);
    expect(poorRoot.querySelector('[data-gem-shop-msg]')?.textContent).toContain(`${PRACTICE_PASS_GEM_PRICE}`);
  });

  it('DT2-059: bảo toàn nguyên số dư hợp lệ 600.000 XP / 60.000 Ngọc qua khôi phục & sync; chặn ghi đè cloud nếu bản đọc bị clamp (10^9)', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const cloudDocs = new Map<string, string>();
    let writeCount = 0;

    setCloudTransportForTests({
      readDoc: async (uid, docId) => {
        const key = `${uid}:${docId}`;
        return cloudDocs.has(key) ? { exists: true, json: cloudDocs.get(key), serverNowMs: BASE_EPOCH_MS } : { exists: false, serverNowMs: BASE_EPOCH_MS };
      },
      writeDoc: async (uid, docId, payload) => {
        writeCount += 1;
        cloudDocs.set(`${uid}:${docId}`, payload.json);
      },
    });

    // Ca 1: Backup hợp lệ của người học nặng (600.000 XP, 60.000 Ngọc) -> khôi phục trên máy trống + sync -> giữ NGUYÊN 600.000 / 60.000!
    const template = await exportFullBackup();
    const heavyBackup: LangCloudBackup = {
      ...template,
      progress: {
        ...template.progress,
        xp: 600_000,
        xpByDevice: { 'dev-old': 600_000 },
        gems: 60_000,
        gemsLedger: { initial: 50, earned: { 'dev-old': 60_950 }, spent: { 'dev-old': 1_000 } },
        gemsUpdatedAt: '2026-12-09T02:00:00.000Z',
      },
    };
    const heavySigned = JSON.stringify(signBackupEnvelope(heavyBackup));
    const checkHeavy = validateAndSanitizeBackup(heavySigned, true);
    expect(checkHeavy.ok).toBe(true);
    expect(checkHeavy.wasClamped).toBe(false);
    expect(checkHeavy.backup?.progress.xp).toBe(600_000);
    expect(checkHeavy.backup?.progress.gems).toBe(60_000);

    // Gieo lên cloud và khôi phục trên máy trống
    cloudDocs.set(`uid-heavy:${CLOUD_BACKUP_DOC_ID}`, heavySigned);
    await clearAllDbStores();
    await clearAllLocalLearningData();
    setAuthUserForTests({ uid: 'uid-heavy', displayName: 'Heavy Learner', email: 'heavy@example.com', phoneNumber: null, photoURL: null, provider: 'email' });

    const syncHeavy = await syncCloudProgress();
    expect(syncHeavy.ok).toBe(true);
    expect(writeCount).toBe(1);

    const localAfterHeavy = await ensureProgress();
    expect(localAfterHeavy.xp).toBe(600_000);
    expect(localAfterHeavy.gems).toBe(60_000);

    const uploadedHeavy = JSON.parse(cloudDocs.get(`uid-heavy:${CLOUD_BACKUP_DOC_ID}`)!) as LangCloudBackup;
    expect(uploadedHeavy.progress.xp).toBe(600_000);
    expect(uploadedHeavy.progress.gems).toBe(60_000);

    // Ca 2: Backup chứa giá trị vô lý (10^9 Ngọc / 10^9 XP) -> bị kẹp + gắn cờ `wasClamped: true` VÀ sync CẤM ghi ngược lên cloud!
    const absurdRaw = JSON.stringify({
      ...template,
      progress: {
        ...template.progress,
        xp: 1_000_000_000,
        gems: 1_000_000_000,
      },
    });
    const checkAbsurd = validateAndSanitizeBackup(absurdRaw, false);
    expect(checkAbsurd.ok).toBe(true);
    expect(checkAbsurd.wasClamped).toBe(true);
    expect(checkAbsurd.clampedFields).toContain('xp');
    expect(checkAbsurd.clampedFields).toContain('gems');
    expect(checkAbsurd.backup?.progress.xp).toBeLessThanOrEqual(MAX_VALID_XP);
    expect(checkAbsurd.backup?.progress.gems).toBeLessThanOrEqual(MAX_VALID_GEMS);

    writeCount = 0;
    cloudDocs.set(`uid-clamped:${CLOUD_BACKUP_DOC_ID}`, absurdRaw);
    await clearAllDbStores();
    setLocalOwnerUid(null);
    setAuthUserForTests({ uid: 'uid-clamped', displayName: 'Clamped', email: 'c@example.com', phoneNumber: null, photoURL: null, provider: 'email' });

    const syncAbsurd = await syncCloudProgress();
    expect(syncAbsurd.ok).toBe(false);
    expect(syncAbsurd.code).toBe('cloud-backup-clamped');
    expect(writeCount).toBe(0); // TUYỆT ĐỐI không ghi ngược giá trị bị clamp lên cloud!
    expect(cloudDocs.get(`uid-clamped:${CLOUD_BACKUP_DOC_ID}`)).toBe(absurdRaw);
  });

  it('DT2-069: Daily Quests đồng bộ theo tài khoản (máy B không nhận trùng); đổi đồng hồ ±3 ngày KHÔNG reset trần ngày', async () => {
    const cloudDocs = new Map<string, string>();
    setCloudTransportForTests({
      readDoc: async (uid, docId) => {
        const key = `${uid}:${docId}`;
        return cloudDocs.has(key)
          ? { exists: true, json: cloudDocs.get(key), serverNowMs: BASE_EPOCH_MS }
          : { exists: false, serverNowMs: BASE_EPOCH_MS };
      },
      writeDoc: async (uid, docId, payload) => {
        cloudDocs.set(`${uid}:${docId}`, payload.json);
      },
    });

    // Máy A: đăng nhập, hoàn thành & nhận cả 3 nhiệm vụ ngày, đồng bộ lên mây
    setDeviceIdForTests('dev-quest-A');
    setAuthUserForTests({ uid: 'uid-quest', displayName: 'Quest User', email: 'q@example.com', phoneNumber: null, photoURL: null, provider: 'email' });
    await recordStudyActivity({ xpEarned: 60, source: 'lesson', activityKey: 'zh:unit:co-ban:t1:l1' });
    recordDailyQuestProgress({ lessons: 2, highAcc: 1 });
    expect(markDailyQuestClaimed('xp')).toBe(true);
    expect(markDailyQuestClaimed('lesson')).toBe(true);
    expect(markDailyQuestClaimed('mastery')).toBe(true);
    expect(markDailyQuestClaimed('xp')).toBe(false); // Nhận lại ngay trên máy A -> chặn
    expect((await syncCloudProgress()).ok).toBe(true);

    // Chỉnh đồng hồ máy A đi +3 ngày và -3 ngày -> KHÔNG thể reset quest để nhận lại!
    vi.setSystemTime(BASE_EPOCH_MS + 3 * DAY_MS);
    expect(markDailyQuestClaimed('xp')).toBe(false);
    expect(markDailyQuestClaimed('lesson')).toBe(false);
    vi.setSystemTime(BASE_EPOCH_MS - 3 * DAY_MS);
    expect(markDailyQuestClaimed('mastery')).toBe(false);
    vi.setSystemTime(BASE_EPOCH_MS);

    // Máy B (trống hoàn toàn): đăng nhập cùng tài khoản `uid-quest` -> sync -> cả 3 quest đã claimed!
    localStorage.clear();
    await clearAllDbStores();
    resetTrustedClockForTests(BASE_EPOCH_MS, -420);
    setDeviceIdForTests('dev-quest-B');
    setLocalOwnerUid(null);
    setAuthUserForTests({ uid: 'uid-quest', displayName: 'Quest User', email: 'q@example.com', phoneNumber: null, photoURL: null, provider: 'email' });

    const syncB = await syncCloudProgress();
    expect(syncB.ok).toBe(true);

    const questsOnB = getDailyAcademyQuests(100, 50);
    expect(questsOnB.every((q) => q.claimed)).toBe(true);
    expect(markDailyQuestClaimed('xp')).toBe(false);
    expect(markDailyQuestClaimed('lesson')).toBe(false);
    expect(markDailyQuestClaimed('mastery')).toBe(false);
  });

  it('DT2-070: chỉnh đồng hồ máy ±3 ngày không làm đứt streak, mất dailyXp/weeklyXp, nhảy FSRS due hay kéo dài XP Boost / Speaking Snooze; neo thời gian server thắng đồng hồ lệch', async () => {
    const today = todayIsoDate();
    const wk = currentWeekKey();

    // Thiết lập trạng thái ban đầu: chuỗi 5 ngày liên tiếp, dailyXp 80, weeklyXp 200
    await recordStudyActivity({ xpEarned: 80, source: 'lesson', activityKey: 'zh:unit:co-ban:t1:l1' });
    const db = await getDb();
    const cur = (await db.get('progress', 'main'))!;
    const fiveDays = [0, 1, 2, 3, 4].map((d) => shiftIsoDate(today, -d));
    await db.put('progress', {
      ...cur,
      activeDates: fiveDays,
      streak: 5,
      bestStreak: 5,
      dailyXp: 80,
      dailyXpDate: today,
      weeklyXp: 200,
      weeklyResetKey: wk,
    });

    // Thêm 1 thẻ FSRS có lịch đến hạn sau +2 ngày (chưa đến hạn hôm nay)
    const card = await addCardToSrs({ itemId: 'w-clock-1', facet: 'vocab', hanzi: '时间', pinyin: 'shíjiān', meaningVi: 'thời gian' });
    await db.put('cards', {
      ...card,
      card: { ...card.card, due: new Date(BASE_EPOCH_MS + 2 * DAY_MS) },
    });

    // Kích hoạt XP Boost 15 phút & Speaking Snooze 60 phút
    activateXpBoost(15, { source: 'manual' });
    snoozeSpeakingExercises(60);
    expect(getXpBoostRemainingSec()).toBeGreaterThan(14 * 60);
    expect(isSpeakingMuted()).toBe(true);

    // 1. Chỉnh đồng hồ máy TIẾN +3 ngày (không qua thời gian thật)
    vi.setSystemTime(BASE_EPOCH_MS + 3 * DAY_MS);
    const pForward = await ensureProgress();
    expect(todayIsoDate()).toBe(today);
    expect(computeStreak(pForward.activeDates, pForward.frozenDates)).toBe(5); // Chuỗi không đứt!
    expect(getTodayXp(pForward)).toBe(80); // XP ngày không mất!
    expect(pForward.weeklyXp).toBe(200); // XP tuần không bị reset!
    expect(filterDueCards(await getAllCards(), 'due').length).toBe(0); // Thẻ hạn +2 ngày KHÔNG nhảy đến hạn giả!
    expect(getXpBoostRemainingSec()).toBeGreaterThan(14 * 60); // Boost không biến mất sớm do chỉnh giờ tiến!
    expect(isSpeakingMuted()).toBe(true);

    // 2. Chỉnh đồng hồ máy LÙI -3 ngày (âm mưu kéo dài boost / snooze thành 3 ngày!)
    vi.setSystemTime(BASE_EPOCH_MS - 3 * DAY_MS);
    const pBack = await ensureProgress();
    expect(todayIsoDate()).toBe(today);
    expect(computeStreak(pBack.activeDates, pBack.frozenDates)).toBe(5);
    expect(getTodayXp(pBack)).toBe(80);
    expect(pBack.weeklyXp).toBe(200);
    expect(filterDueCards(await getAllCards(), 'due').length).toBe(0);
    expect(getXpBoostRemainingSec()).toBeLessThanOrEqual(15 * 60); // KHÔNG thành 3 ngày!
    expect(getSpeakingMuteRemainingSec()).toBeLessThanOrEqual(60 * 60); // KHÔNG thành 3 ngày!

    // 3. Thời gian thực trôi đúng 16 phút -> XP Boost hết hạn đúng thời lượng thật (kể cả khi đồng hồ máy đang lùi -3 ngày!)
    advanceTrustedMonotonicMsForTests(16 * 60_000);
    expect(getXpBoostRemainingSec()).toBe(0);
    expect(isSpeakingMuted()).toBe(true); // Snooze 60p vẫn còn ~44p

    // 4. Thời gian thực trôi thêm 45 phút (tổng 61 phút) -> Speaking Snooze hết hạn chính xác!
    advanceTrustedMonotonicMsForTests(45 * 60_000);
    expect(isSpeakingMuted()).toBe(false);

    // 5. Merge cloud chặn timestamp boost tương lai giả (+3 ngày) từ máy khác không lây sang máy này!
    const spoofedFutureBoost = new Date(BASE_EPOCH_MS + 3 * DAY_MS).toISOString();
    const beforeMergeNow = getTrustedNowMs();
    const mergedDuo = mergeDuoCloudSnapshots(
      { xpBoostUntil: undefined },
      { xpBoostUntil: spoofedFutureBoost },
    );
    const mergedBoostMs = mergedDuo.xpBoostUntil ? Date.parse(mergedDuo.xpBoostUntil) : 0;
    expect(mergedBoostMs - beforeMergeNow).toBeLessThanOrEqual(MAX_XP_BOOST_MINUTES * 60_000 + 100);

    // 6. Server Time Anchor: kể cả khi mở app lúc đồng hồ máy đã bị chỉnh sẵn +3 ngày, nhận mốc server -> chốt ngay về ngày server!
    vi.setSystemTime(BASE_EPOCH_MS + 3 * DAY_MS);
    resetTrustedClockForTests(); // Khởi động phiên mới với đồng hồ máy lệch +3 ngày
    expect(getTrustedIsoDate()).toBe(shiftIsoDate(today, 3));
    syncServerClock(BASE_EPOCH_MS, -420);
    expect(getTrustedIsoDate()).toBe(today);

    // Và kiểm tra applyBackupLocally không làm vỡ tiến độ ngày
    const snap = await exportFullBackup();
    await applyBackupLocally(snap, { replace: true });
    expect((await ensureProgress()).weeklyXp).toBe(200);
  });
});
