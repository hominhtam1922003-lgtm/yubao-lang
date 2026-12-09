// @vitest-environment happy-dom
/**
 * Bộ kiểm thử hồi quy Khối A Đợt 2 — Cụm 3 (10 mã lỗi còn lại):
 * DT2-064, DT2-067, DT2-068, DT2-073, DT2-074, DT2-075, DT2-076, DT2-078, DT2-079, DT2-080.
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { generateAdaptiveLesson, inferLearnerProfile } from './adaptiveLessonGenerator';
import {
  applyBackupLocally,
  CLOUD_BACKUP_DOC_ID,
  clearAllLocalLearningData,
  exportFullBackup,
  importBackupSafely,
  mergeFullBackups,
  resetAllProgressAndCloud,
  setAuthUserForTests,
  setCloudTransportForTests,
  setLocalOwnerUid,
  signOutAccount,
  syncCloudProgress,
} from './authService';
import { clearAllDbStores, getDb } from './db';
import {
  getDailyAcademyQuests,
  isConfirmedLangDiagnosticMistake,
  loadLangProgress,
  markDailyQuestClaimed,
  markLangLegendaryDone,
  markLangStepDone,
  markLangSymbolMastered,
  mergeMultiLangCloudSnapshots,
  recordDailyQuestProgress,
  recordLangMistake,
  saveLangProgress,
  tryClaimLangChest,
  type LangMistakeEntry,
} from './langProgressStore';
import {
  getClaimedPathChests,
  getDuoCompletedNodeKeys,
  isConfirmedZhDiagnosticMistake,
  listMistakes,
  markDuoLegendaryCompleted,
  markDuoNodeCompleted,
  markHanziMastered,
  mergeDuoCloudSnapshots,
  recordMistake,
  tryClaimPathChest,
  type MistakeItem,
} from './mistakeBank';
import { signBackupEnvelope } from './securityGuard';
import {
  addCardToSrs,
  ensureProgress,
  getAllCards,
  recordStudyActivity,
  reviewCard,
  reviewCardAndAward,
} from './srsEngine';
import {
  accountScopedKey,
  resetStorageDiagnosticsForTests,
  setActiveAccountScope,
  setDeviceIdForTests,
} from './storageGuard';
import {
  advanceTrustedMonotonicMsForTests,
  DAY_MS,
  resetTrustedClockForTests,
} from './trustedClock';
import {
  classifyDifficultyBand,
  getAdaptiveSessionPlan,
  getLangBrainState,
  initBrainFromPlacement,
  invalidateBrainCache,
  recordBrainAttempt,
  resetAllBrainStates,
  resetLangBrain,
  sanitizeLangBrainState,
} from './yubaoBrain';
import {
  getYubaoScore,
  loadMockBestScores,
  saveMockBestScore,
  YUBAO_SCORE_DENOMINATORS,
} from './yubaoScore';

const BASE_EPOCH_MS = Date.parse('2026-12-09T03:00:00.000Z');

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
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(BASE_EPOCH_MS);
  installMemoryLocalStorage();
  resetStorageDiagnosticsForTests();
  resetTrustedClockForTests(BASE_EPOCH_MS, -420);
  setCloudTransportForTests(null);
  setAuthUserForTests(null);
  setActiveAccountScope(null);
  setLocalOwnerUid(null);
  setDeviceIdForTests('dev-c3-main');
  await clearAllDbStores();
  await clearAllLocalLearningData();
  resetAllBrainStates();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  setCloudTransportForTests(null);
  setAuthUserForTests(null);
  setActiveAccountScope(null);
});

describe('Khối A Đợt 2 — Cụm 3 (DT2-064, 067, 068, 073, 074, 075, 076, 078, 079, 080)', () => {
  it('DT2-064: theta IRT có vòng đời (placement init, reset production, decay, bất biến liên trường, tách key 3 ngôn ngữ, khóa uid, vào backup)', async () => {
    // 1. Trong placement (isPlacement: true), sai/đúng không đốt attempts K=0.28; kết thúc placement khởi tạo sạch theta
    for (let i = 0; i < 6; i++) {
      recordBrainAttempt({ lang: 'zh', questionKind: 'listen-target', ok: false, isPlacement: true });
    }
    expect(getLangBrainState('zh').attempts).toBe(0);
    expect(getLangBrainState('zh').theta.listen).toBe(0);

    const placed = initBrainFromPlacement('zh', 3);
    expect(placed.theta.listen).toBe(0.9);
    expect(placed.attempts).toBe(0);
    expect(classifyDifficultyBand(placed)).toBe('challenge');

    // 2. Tách 3 key JSON riêng biệt theo ngôn ngữ (H126): làm hỏng chuỗi JSON của ZH -> EN và JA vẫn sống nguyên 100%!
    recordBrainAttempt({ lang: 'en', questionKind: 'translate-to-target', ok: true });
    recordBrainAttempt({ lang: 'ja', questionKind: 'listen-target', ok: true });
    const enBefore = getLangBrainState('en').theta.write;
    const jaBefore = getLangBrainState('ja').theta.listen;
    localStorage.setItem(accountScopedKey('yubao-brain-irt-v2:zh'), '{BROKEN_JSON_TRUNCATED');
    invalidateBrainCache();
    expect(getLangBrainState('zh').theta.listen).toBe(0);
    expect(getLangBrainState('en').theta.write).toBe(enBefore);
    expect(getLangBrainState('ja').theta.listen).toBe(jaBefore);

    // 3. Bất biến liên trường (H129/H132/H134): chặn Infinity, correct > attempts, streakCorrect > attempts
    const bad = sanitizeLangBrainState({
      theta: { listen: Number.POSITIVE_INFINITY, read: -999, write: Number.NaN, speak: 12.5 },
      attempts: 5,
      correct: 999,
      streakCorrect: Number.POSITIVE_INFINITY,
      streakMiss: 50,
      updatedAt: new Date(BASE_EPOCH_MS).toISOString(),
    });
    expect(bad.theta.listen).toBe(0);
    expect(bad.theta.read).toBe(-2.5);
    expect(bad.theta.write).toBe(0);
    expect(bad.theta.speak).toBe(2.5);
    expect(bad.correct).toBeLessThanOrEqual(bad.attempts);
    expect(bad.streakCorrect).toBeLessThanOrEqual(bad.attempts);
    expect(Number.isFinite(bad.streakCorrect)).toBe(true);

    // 4. Vào backup cloud + khôi phục trên máy trống giữ nguyên theta
    const backup = await exportFullBackup();
    expect(backup.brainState?.en.theta.write).toBe(enBefore);
    resetAllBrainStates();
    expect(getLangBrainState('en').theta.write).toBe(0);
    await applyBackupLocally(backup, { replace: true });
    expect(getLangBrainState('en').theta.write).toBe(enBefore);

    // 5. Decay sau > 3 ngày không học (xả streak) & > 14 ngày không học (giảm nhẹ theta về 0)
    for (let i = 0; i < 4; i++) {
      recordBrainAttempt({ lang: 'en', questionKind: 'translate-to-target', ok: true });
    }
    expect(getLangBrainState('en').streakCorrect).toBeGreaterThanOrEqual(4);
    const highWriteBeforeDecay = getLangBrainState('en').theta.write;
    advanceTrustedMonotonicMsForTests(28 * DAY_MS);
    const afterDecay = getLangBrainState('en');
    expect(afterDecay.streakCorrect).toBe(0);
    expect(afterDecay.theta.write).toBeLessThan(highWriteBeforeDecay);

    // 6. Nút reset production đưa về mặc định
    resetLangBrain('en');
    expect(getLangBrainState('en').theta.write).toBe(0);
    expect(getAdaptiveSessionPlan('en').band).toBe('optimal');

    // 7. Khóa theo uid: đổi tài khoản A -> B trên cùng máy, B bắt đầu từ mặc định 0!
    setAuthUserForTests({ uid: 'uid-brain-A', displayName: 'A', email: 'a@x.com', phoneNumber: null, photoURL: null, provider: 'email' });
    initBrainFromPlacement('en', 4);
    expect(getLangBrainState('en').theta.listen).toBe(1.35);

    setAuthUserForTests({ uid: 'uid-brain-B', displayName: 'B', email: 'b@x.com', phoneNumber: null, photoURL: null, provider: 'email' });
    expect(getLangBrainState('en').theta.listen).toBe(0);
    expect(getAdaptiveSessionPlan('en').band).toBe('optimal');
  });

  it('DT2-067: phủ quest ngày 2 chiều (FSRS, MockTest, Match/Radio/Stories/Labs ZH nối đủ; rút highAcc vô điều kiện của legendary; sửa 4 công thức accuracy mặc định 0)', async () => {
    // 1. markLangLegendaryDone KHÔNG ghi highAcc vô điều kiện khi acc < 90%
    markLangLegendaryDone('en', 1, { highAcc: false });
    const qAfterLowAcc = getDailyAcademyQuests(0, 50);
    const masteryLow = qAfterLowAcc.find((q) => q.id === 'mastery')!;
    expect(masteryLow.completed).toBe(false);

    // Khi acc >= 90% thật -> highAcc được ghi
    markLangLegendaryDone('en', 2, { highAcc: true });
    const qAfterHighAcc = getDailyAcademyQuests(0, 50);
    expect(qAfterHighAcc.find((q) => q.id === 'mastery')!.completed).toBe(true);

    // 2. Luyện chữ ở HanziLab ghi symbols cho quest Mastery (10 chữ -> vượt ngưỡng 3)
    await clearAllLocalLearningData();
    for (let i = 0; i < 10; i++) {
      recordDailyQuestProgress({ symbols: 1 });
    }
    const qLab = getDailyAcademyQuests(0, 50);
    expect(qLab.find((q) => q.id === 'mastery')!.completed).toBe(true);

    // 3. Kiểm định tĩnh: 4 công thức accuracy không còn mặc định `: 100` khi mẫu số 0
    const accFiles = [
      'src/screens/LangLessonScreen.ts',
      'src/screens/FoundationLessonScreen.ts',
      'src/screens/LangMatchMadnessScreen.ts',
      'src/screens/MatchMadnessScreen.ts',
    ];
    for (const rel of accFiles) {
      const src = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
      expect(src, `${rel} không được mặc định accuracy 100 khi mẫu số 0`).not.toMatch(/const\s+acc\s*=.*\?\s*Math\.round\([^)]+\)\s*:\s*100\b/);
    }

    // 4. Kiểm định tĩnh: toàn bộ 7 màn học thật từng bị thiếu đều đã nối `recordDailyQuestProgress`
    const questScreens = [
      'src/screens/ReviewScreen.ts',
      'src/screens/MockTestScreen.ts',
      'src/screens/MatchMadnessScreen.ts',
      'src/screens/RadioScreen.ts',
      'src/screens/StoriesScreen.ts',
      'src/screens/HanziLabScreen.ts',
      'src/screens/PinyinLabScreen.ts',
    ];
    for (const rel of questScreens) {
      const src = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
      expect(src, `${rel} phải nối recordDailyQuestProgress`).toContain('recordDailyQuestProgress');
    }
  });

  it('DT2-068: kế toán XP phiên ôn FSRS đối xứng — thoát sau 5/10 thẻ giữ nguyên 30 XP; đổi bộ lọc giữa phiên không trả trùng XP queue trước', async () => {
    // Gieo 10 thẻ đến hạn (5 thẻ ZH + 5 thẻ EN)
    const cards = [];
    for (let i = 1; i <= 5; i++) {
      cards.push(await addCardToSrs({ itemId: `zh-rev-${i}`, facet: 'vocab', hanzi: `字${i}`, pinyin: 'zì', meaningVi: `chữ ${i}`, tags: ['topic-1'] }));
    }
    for (let i = 1; i <= 5; i++) {
      cards.push(await addCardToSrs({ itemId: `en-rev-${i}`, facet: 'vocab', hanzi: `word${i}`, pinyin: '/w/', meaningVi: `từ ${i}`, tags: ['en-u1'] }));
    }

    // Ôn 5/10 thẻ (5 thẻ ZH) rồi thoát giữa chừng -> phải giữ đúng 30 XP khớp 5 thẻ đã ghi DB!
    for (let i = 0; i < 5; i++) {
      const res = await reviewCardAndAward(cards[i], 'Good', 6);
      expect(res.wasDue).toBe(true);
      expect(res.xpAwarded).toBe(6);
    }
    const afterFive = await ensureProgress();
    expect(afterFive.xp).toBe(30);
    expect(afterFive.totalReviews).toBe(5);

    // Đổi bộ lọc sang EN và ôn 5 thẻ EN -> tổng XP đúng 60 (chỉ trả phần 5 thẻ mới, KHÔNG trả trùng 5 thẻ trước!)
    for (let i = 5; i < 10; i++) {
      const res = await reviewCardAndAward(cards[i], 'Good', 6);
      expect(res.xpAwarded).toBe(6);
    }
    const afterAllTen = await ensureProgress();
    expect(afterAllTen.xp).toBe(60);
    expect(afterAllTen.totalReviews).toBe(10);

    // Ôn lại thẻ đã chấm trên tab 'all' (chưa đến hạn) -> 0 XP thêm!
    const refreshed = await getAllCards();
    const earlyRes = await reviewCardAndAward(refreshed[0], 'Good', 6);
    expect(earlyRes.wasDue).toBe(false);
    expect(earlyRes.xpAwarded).toBe(0);
    expect((await ensureProgress()).xp).toBe(60);
  });

  it('DT2-073: Yubao Score chống đúc rác localStorage & khóa ma URL; bỏ nhãn chứng chỉ tự phong; khóa nhận trùng rương tab thứ 2', () => {
    // 1. Nhét rác hàng loạt & khóa ma topicId=99999 / unitId=99 vào cả 3 ngôn ngữ
    for (let i = 0; i < 90; i++) {
      markDuoNodeCompleted(`garbage-node-${i}`);
      markDuoNodeCompleted(`co-ban:t99999:l${i + 1}`);
      markDuoNodeCompleted(`co-ban:t${30 + i}:comp`);
    }
    for (let i = 0; i < 180; i++) {
      markHanziMastered(`trash-char-${i}`);
    }
    for (let i = 0; i < 10; i++) {
      markDuoLegendaryCompleted(`co-ban:t${50 + i}`);
    }
    saveLangProgress('en', {
      completedSteps: Array.from({ length: 80 }, (_, i) => `fake-step-${i}`).concat(['u99:s1']),
      legendaryUnits: [99, 100, -1, 0],
      claimedChests: [],
      masteredSymbols: Array.from({ length: 44 }, (_, i) => `garbage-sym-${i}`),
      mistakes: [],
    });
    saveLangProgress('ja', {
      completedSteps: Array.from({ length: 80 }, (_, i) => `fake-ja-${i}`).concat(['u77:s1']),
      legendaryUnits: [20, 30],
      claimedChests: [],
      masteredSymbols: Array.from({ length: 120 }, (_, i) => `ascii-trash-${i}`),
      mistakes: [],
    });

    // Nhét rác -> Score = 0 ở cả 3 ngôn ngữ!
    expect(getYubaoScore('zh').score).toBe(0);
    expect(getYubaoScore('en').score).toBe(0);
    expect(getYubaoScore('ja').score).toBe(0);

    // 2. Nhãn Score ghi rõ "Tiến độ nội bộ", KHÔNG tuyên bố tương đương chứng chỉ HSK 4+ / JLPT N3+
    for (const lang of ['zh', 'en', 'ja'] as const) {
      const s = getYubaoScore(lang);
      expect(s.certLabel).toContain('Tiến độ nội bộ');
      expect(s.certLabel).not.toMatch(/HSK 4\+|JLPT N3\+/);
    }

    // 3. Chống nhận trùng rương từ tab thứ 2 / render cũ (H200/H201)
    expect(tryClaimPathChest('co-ban:t1:chest')).toBe(true);
    expect(tryClaimPathChest('co-ban:t1:chest')).toBe(false);
    expect(tryClaimLangChest('en', 1)).toBe(true);
    expect(tryClaimLangChest('en', 1)).toBe(false);
  });

  it('DT2-074: mẫu số Yubao Score khớp khóa học thật (xong Stage 1 nhận đúng dải Chặng 1 ở cả 3 ngôn ngữ; xong toàn khóa mới chạm dải cao nhất)', () => {
    // Stage 1 thật (~25% khóa học: ZH 76/302 steps, 182/729 hanzi, 7/28 legendary; EN 73/292, 11/44, 4/16; JA 73/291, 50/201, 4/16)
    // Gieo hợp lệ cho ZH Stage 1 (topics 1..7, mỗi topic 10 node + 6 node topic 8 = 76 node)
    let zhCount = 0;
    for (let t = 1; t <= 8 && zhCount < 76; t++) {
      for (let l = 1; l <= 10 && zhCount < 76; l++) {
        markDuoNodeCompleted(`co-ban:t${t}:l${l}`);
        zhCount += 1;
      }
    }
    for (let i = 0; i < 182; i++) {
      markHanziMastered(String.fromCharCode(0x4e00 + i));
    }
    for (let t = 1; t <= 7; t++) {
      markDuoLegendaryCompleted(`co-ban:t${t}`);
    }

    // Gieo hợp lệ cho EN Stage 1 (~25%)
    const enSteps: string[] = [];
    for (let u = 1; u <= 6 && enSteps.length < 73; u++) {
      for (let s = 1; s <= 13 && enSteps.length < 73; s++) enSteps.push(`u${u}:s${s}`);
    }
    saveLangProgress('en', {
      completedSteps: enSteps,
      legendaryUnits: [1, 2, 3, 4],
      claimedChests: [],
      masteredSymbols: ['iː', 'ɪ', 'e', 'æ', 'ɑː', 'ɒ', 'ɔː', 'ʊ', 'uː', 'ʌ', 'ɜː'],
      mistakes: [],
    });

    // Gieo hợp lệ cho JA Stage 1 (~25%)
    const jaSteps: string[] = [];
    for (let u = 1; u <= 6 && jaSteps.length < 73; u++) {
      for (let s = 1; s <= 13 && jaSteps.length < 73; s++) jaSteps.push(`u${u}:s${s}`);
    }
    saveLangProgress('ja', {
      completedSteps: jaSteps,
      legendaryUnits: [1, 2, 3, 4],
      claimedChests: [],
      masteredSymbols: Array.from({ length: 50 }, (_, i) => String.fromCharCode(0x3042 + i)),
      mistakes: [],
    });

    const zhS1 = getYubaoScore('zh');
    const enS1 = getYubaoScore('en');
    const jaS1 = getYubaoScore('ja');

    // Hoàn thành Stage 1 (~25% khóa học) -> Score ≈ 25/120, nằm đúng dải Chặng 1 (A1) ở cả 3 ngôn ngữ!
    expect(zhS1.score).toBeLessThan(30);
    expect(enS1.score).toBeLessThan(30);
    expect(jaS1.score).toBeLessThan(30);
    expect(zhS1.cefrBand).toBe('A1');
    expect(enS1.cefrBand).toBe('A1');
    expect(jaS1.cefrBand).toBe('A1');
    // Nhất quán so sánh giữa 3 ngôn ngữ ở cùng 25% khóa học (chênh lệch <= 2 điểm!)
    expect(Math.max(zhS1.score, enS1.score, jaS1.score) - Math.min(zhS1.score, enS1.score, jaS1.score)).toBeLessThanOrEqual(2);

    // Kiểm tra đúng mẫu số khóa thật
    expect(YUBAO_SCORE_DENOMINATORS.zh.targetSteps).toBe(302);
    expect(YUBAO_SCORE_DENOMINATORS.en.targetSteps).toBe(292);
    expect(YUBAO_SCORE_DENOMINATORS.ja.targetSteps).toBe(291);

    // Kiểm tra hồi quy DT2-074 lượt 5: hoàn thành 100% khóa học (gồm các unit EN/JA có 15–18 micro) phải đạt đúng 120/120 ở CẢ 3 ngôn ngữ!
    // 1) ZH 100%: 302 bước + 729 chữ Hán + 28 Huyền Thoại + 100% thi thử
    let zhFullCount = 0;
    for (let t = 1; t <= 28; t++) {
      for (const kind of ['comp', 'story', 'radio'] as const) {
        markDuoNodeCompleted(`co-ban:t${t}:${kind}`);
        zhFullCount += 1;
      }
      for (let l = 1; l <= 10 && zhFullCount < 302; l++) {
        markDuoNodeCompleted(`co-ban:t${t}:l${l}`);
        zhFullCount += 1;
      }
      markDuoLegendaryCompleted(`co-ban:t${t}`);
    }
    for (let i = 0; i < 729; i++) {
      markHanziMastered(String.fromCharCode(0x4e00 + i));
    }
    saveMockBestScore('zh', 100);
    expect(getYubaoScore('zh').score).toBe(120);

    // 2) EN 100%: 260 micro (gồm unit u10/u11/u14 có tới s18!) + 32 story/radio = 292 bước + 44 IPA + 16 Huyền Thoại + 100% thi thử
    const enFullSteps: string[] = [];
    for (let u = 1; u <= 16; u++) {
      enFullSteps.push(`u${u}:story`, `u${u}:radio`);
      const microCount = u === 10 || u === 11 || u === 14 ? 18 : u <= 6 ? 16 : 16;
      for (let s = 1; s <= microCount && enFullSteps.length < 292; s++) {
        enFullSteps.push(`u${u}:s${s}`);
      }
    }
    // Khóa vượt ngưỡng (s19, u17) vẫn phải bị lọc bỏ
    enFullSteps.push('u10:s19', 'u17:s1');
    const enIpa44 = [
      'iː', 'ɪ', 'e', 'æ', 'ɑː', 'ɒ', 'ɔː', 'ʊ', 'uː', 'ʌ', 'ɜː', 'ə',
      'eɪ', 'aɪ', 'ɔɪ', 'aʊ', 'əʊ', 'ɪə', 'eə', 'ʊə',
      'p', 'b', 't', 'd', 'k', 'g', 'tʃ', 'dʒ', 'f', 'v', 'θ', 'ð',
      's', 'z', 'ʃ', 'ʒ', 'm', 'n', 'ŋ', 'h', 'l', 'r', 'w', 'j',
    ];
    saveLangProgress('en', {
      completedSteps: enFullSteps,
      legendaryUnits: Array.from({ length: 16 }, (_, i) => i + 1),
      claimedChests: [],
      masteredSymbols: enIpa44,
      mistakes: [],
    });
    saveMockBestScore('en', 100);
    expect(getYubaoScore('en').score).toBe(120);

    // 3) JA 100%: 259 micro (mọi unit 16–17 micro gồm s15/s16/s17!) + 32 story/radio = 291 bước + 201 Kana/Kanji + 16 Huyền Thoại + 100% thi thử
    const jaFullSteps: string[] = [];
    for (let u = 1; u <= 16; u++) {
      jaFullSteps.push(`u${u}:story`, `u${u}:radio`);
      const microCount = u <= 3 ? 17 : 16;
      for (let s = 1; s <= microCount && jaFullSteps.length < 291; s++) {
        jaFullSteps.push(`u${u}:s${s}`);
      }
    }
    jaFullSteps.push('u1:s19', 'u99:s1');
    saveLangProgress('ja', {
      completedSteps: jaFullSteps,
      legendaryUnits: Array.from({ length: 16 }, (_, i) => i + 1),
      claimedChests: [],
      masteredSymbols: Array.from({ length: 201 }, (_, i) => String.fromCharCode(0x4e00 + i)),
      mistakes: [],
    });
    saveMockBestScore('ja', 100);
    expect(getYubaoScore('ja').score).toBe(120);
  });

  it('DT2-075: cô lập hoàn toàn các store tiến độ/thưởng theo uid — A, B và Khách trên cùng máy không rò rỉ dữ kiện tại chỗ', async () => {
    // Tài khoản A tạo dữ kiện trên toàn bộ các store local (không cần sync cloud)
    setAuthUserForTests({ uid: 'uid-iso-A', displayName: 'User A', email: 'a@y.com', phoneNumber: null, photoURL: null, provider: 'email' });
    recordDailyQuestProgress({ lessons: 2, highAcc: 1 });
    expect(markDailyQuestClaimed('lesson')).toBe(true);
    expect(tryClaimPathChest('co-ban:t1:chest')).toBe(true);
    markDuoNodeCompleted('co-ban:t1:l1');
    markLangStepDone('en', 'u1:s1');
    markLangSymbolMastered('en', 'iː');
    saveMockBestScore('zh', 88);
    initBrainFromPlacement('zh', 3);

    // Đăng xuất về Khách -> Khách thấy kho trắng hoàn toàn (0 rò rỉ từ A!)
    await signOutAccount();
    expect(getDailyAcademyQuests(100, 50).find((q) => q.id === 'lesson')!.claimed).toBe(false);
    expect(getClaimedPathChests()).toEqual([]);
    expect(getDuoCompletedNodeKeys()).toEqual([]);
    expect(loadLangProgress('en').completedSteps).toEqual([]);
    expect(loadMockBestScores().zh).toBeUndefined();
    expect(getLangBrainState('zh').theta.listen).toBe(0);

    // Khách học dữ kiện riêng của Khách
    markDuoNodeCompleted('co-ban:t2:l1');

    // Tài khoản B đăng nhập trên cùng máy -> B thấy kho trắng của B (không lẫn cả A lẫn Khách!)
    setAuthUserForTests({ uid: 'uid-iso-B', displayName: 'User B', email: 'b@y.com', phoneNumber: null, photoURL: null, provider: 'email' });
    expect(getDailyAcademyQuests(100, 50).find((q) => q.id === 'lesson')!.claimed).toBe(false);
    expect(getClaimedPathChests()).toEqual([]);
    expect(getDuoCompletedNodeKeys()).toEqual([]);
    expect(loadLangProgress('en').completedSteps).toEqual([]);
    expect(loadMockBestScores().zh).toBeUndefined();
    expect(getLangBrainState('zh').theta.listen).toBe(0);

    // Tài khoản A đăng nhập lại -> tiến độ/claim của chính A còn nguyên vẹn!
    setAuthUserForTests({ uid: 'uid-iso-A', displayName: 'User A', email: 'a@y.com', phoneNumber: null, photoURL: null, provider: 'email' });
    expect(getDailyAcademyQuests(100, 50).find((q) => q.id === 'lesson')!.claimed).toBe(true);
    expect(getClaimedPathChests()).toContain('co-ban:t1:chest');
    expect(getDuoCompletedNodeKeys()).toContain('co-ban:t1:l1');
    expect(loadLangProgress('en').completedSteps).toContain('u1:s1');
    expect(loadMockBestScores().zh).toBe(88);
    expect(getLangBrainState('zh').theta.listen).toBe(0.9);
  });

  it('DT2-076: xóa toàn bộ tiến độ (local + cloud) kèm Tombstone thắng merge union/max chống hồi sinh từ máy cũ; không ảnh hưởng tài khoản khác', async () => {
    const cloudDocs = new Map<string, string>();
    let deleteCalled = 0;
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
      deleteDoc: async (uid, docId) => {
        deleteCalled += 1;
        cloudDocs.delete(`${uid}:${docId}`);
      },
    });

    // Tài khoản B có dữ kiện riêng trên cùng máy
    setAuthUserForTests({ uid: 'uid-keep-B', displayName: 'Keep B', email: 'b@y.com', phoneNumber: null, photoURL: null, provider: 'email' });
    markDuoNodeCompleted('co-ban:t5:l1');

    // Tài khoản A tạo nhiều dữ kiện và sync lên cloud
    setAuthUserForTests({ uid: 'uid-del-A', displayName: 'Del A', email: 'a@y.com', phoneNumber: null, photoURL: null, provider: 'email' });
    await recordStudyActivity({ xpEarned: 120, source: 'lesson', activityKey: 'zh:unit:co-ban:t1:l1' });
    markDuoNodeCompleted('co-ban:t1:l1');
    markLangStepDone('en', 'u1:s1');
    await addCardToSrs({ itemId: 'zh-del-1', facet: 'vocab', hanzi: '删除', pinyin: 'shānchú', meaningVi: 'xóa' });
    expect((await syncCloudProgress()).ok).toBe(true);

    // Chụp lại bản cũ trên "máy A2" trước khi A xóa
    const oldDeviceA2Backup = await exportFullBackup();

    // Thời gian trôi 1 phút rồi A bấm "Xóa toàn bộ tiến độ"
    advanceTrustedMonotonicMsForTests(60_000);
    const resetRes = await resetAllProgressAndCloud();
    expect(resetRes.ok).toBe(true);
    expect(deleteCalled).toBe(1);

    // Local A sạch hoàn toàn
    expect((await ensureProgress()).xp).toBe(0);
    expect(getDuoCompletedNodeKeys()).toEqual([]);
    expect(loadLangProgress('en').completedSteps).toEqual([]);
    expect(await getAllCards()).toEqual([]);

    // Tài khoản B trên cùng máy KHÔNG bị ảnh hưởng!
    setAuthUserForTests({ uid: 'uid-keep-B', displayName: 'Keep B', email: 'b@y.com', phoneNumber: null, photoURL: null, provider: 'email' });
    expect(getDuoCompletedNodeKeys()).toContain('co-ban:t5:l1');

    // Máy A2 cũ còn nguyên dữ kiện cũ thử đồng bộ lên cloud đã có tombstone -> KHÔNG hồi sinh dữ kiện đã xóa!
    setAuthUserForTests({ uid: 'uid-del-A', displayName: 'Del A', email: 'a@y.com', phoneNumber: null, photoURL: null, provider: 'email' });
    await applyBackupLocally(oldDeviceA2Backup, { replace: true });
    expect((await ensureProgress()).xp).toBe(120);

    const cloudAfterReset = JSON.parse(cloudDocs.get(`uid-del-A:${CLOUD_BACKUP_DOC_ID}`)!);
    const directMerged = mergeFullBackups(oldDeviceA2Backup, cloudAfterReset);
    expect(directMerged.progress.xp).toBe(0);
    expect(directMerged.duoState.completedNodeKeys).toEqual([]);
    expect(directMerged.cards).toEqual([]);

    // Sync thật từ máy A2 cũ -> local A2 tự dọn sạch theo tombstone!
    const syncRes = await syncCloudProgress();
    expect(syncRes.ok).toBe(true);
    expect((await ensureProgress()).xp).toBe(0);
    expect(getDuoCompletedNodeKeys()).toEqual([]);
    expect(loadLangProgress('en').completedSteps).toEqual([]);
    expect(await getAllCards()).toEqual([]);
  });

  it('DT2-078: nhập file sao lưu cũ qua importBackupSafely bảo toàn tiến độ mới hơn ở cả 3 ngôn ngữ & KHÔNG làm lùi lịch ôn FSRS', async () => {
    // Trạng thái A ở t1
    await recordStudyActivity({ xpEarned: 40, source: 'lesson', activityKey: 'zh:unit:co-ban:t1:l1' });
    markDuoNodeCompleted('co-ban:t1:l1');
    markLangStepDone('en', 'u1:s1');
    markLangStepDone('ja', 'u1:s1');
    const c1 = await addCardToSrs({ itemId: 'zh-fsrs-1', facet: 'vocab', hanzi: '学习', pinyin: 'xuéxí', meaningVi: 'học tập' });
    const cardA = await reviewCard(c1, 'Good');
    const backupA = await exportFullBackup();
    expect(backupA.duoState.version).toBeGreaterThanOrEqual(2);
    expect(typeof backupA.duoState.updatedAt).toBe('string');
    const fileAText = JSON.stringify(signBackupEnvelope(backupA));

    // Thời gian trôi 10 ngày + học thêm nhiều tới trạng thái B ở t2
    advanceTrustedMonotonicMsForTests(10 * DAY_MS);
    await recordStudyActivity({ xpEarned: 100, source: 'lesson', activityKey: 'zh:unit:co-ban:t1:l2' });
    markDuoNodeCompleted('co-ban:t1:l2');
    markLangStepDone('en', 'u1:s2');
    markLangStepDone('ja', 'u1:s2');
    const cardB = await reviewCard(cardA, 'Easy');
    const stabilityAtB = cardB.card.stability;
    const dueAtB = new Date(cardB.card.due).getTime();
    expect(stabilityAtB).toBeGreaterThan(cardA.card.stability);

    // 1. Thử nhập file cũ A ở chế độ replace chưa xác nhận -> BỊ CHẶN và yêu cầu xác nhận rõ!
    const blockedReplace = await importBackupSafely(fileAText, { mode: 'replace', allowOlderReplace: false });
    expect(blockedReplace.ok).toBe(false);
    expect(blockedReplace.requiresConfirmation).toBe(true);
    expect(blockedReplace.isOlderThanLocal).toBe(true);

    // 2. Nhập file cũ A theo đường mặc định (mode: 'merge') -> tiến độ B cả 3 ngôn ngữ + stability/due FSRS còn NGUYÊN!
    const mergedImport = await importBackupSafely(fileAText);
    expect(mergedImport.ok).toBe(true);
    expect(mergedImport.isOlderThanLocal).toBe(true);

    const progAfter = await ensureProgress();
    expect(progAfter.xp).toBeGreaterThanOrEqual(140);
    expect(getDuoCompletedNodeKeys()).toContain('co-ban:t1:l2');
    expect(loadLangProgress('en').completedSteps).toContain('u1:s2');
    expect(loadLangProgress('ja').completedSteps).toContain('u1:s2');

    const db = await getDb();
    const cardAfter = await db.get('cards', cardB.key);
    expect(cardAfter?.card.stability).toBe(stabilityAtB);
    expect(new Date(cardAfter!.card.due).getTime()).toBe(dueAtB);
  });

  it('DT2-079: ngân hàng lỗi EN/JA/ZH ưu tiên số lần sai khi đuổi mục ở cả local lẫn merge; tính đúng ngưỡng "3 lần sai qua 2 buổi"', () => {
    // 1. EN local & merge: gieo 1 từ sai 5 lần cũ + 65 từ sai 1 lần mới hơn -> từ sai 5 lần LUÔN sống sót!
    const heavyEn = { id: 'en-heavy', unitId: 1, text: 'through', phonetic: '/θruː/', meaningVi: 'xuyên qua', example: { target: 'through', vi: 'xuyên qua' } };
    for (let i = 0; i < 5; i++) {
      recordLangMistake('en', heavyEn, { diagCode: 'en.listen.vowel.minimal' });
    }
    advanceTrustedMonotonicMsForTests(60_000);
    for (let i = 0; i < 65; i++) {
      recordLangMistake('en', { id: `en-light-${i}`, unitId: 1, text: `w${i}`, phonetic: '/w/', meaningVi: `m${i}`, example: { target: `w${i}`, vi: `m${i}` } });
    }
    const enLocal = loadLangProgress('en').mistakes;
    expect(enLocal.length).toBe(60);
    expect(enLocal.some((m) => m.id === 'en-heavy' && m.misses === 5)).toBe(true);

    // JA local: tương tự
    const heavyJa = { id: 'ja-heavy', unitId: 1, text: '食べる', reading: 'たべる', phonetic: 'taberu', meaningVi: 'ăn', example: { target: '食べる', vi: 'ăn' } };
    for (let i = 0; i < 5; i++) {
      recordLangMistake('ja', heavyJa, { diagCode: 'ja.read.kanji.similar' });
    }
    for (let i = 0; i < 65; i++) {
      recordLangMistake('ja', { id: `ja-light-${i}`, unitId: 1, text: `語${i}`, phonetic: `go${i}`, meaningVi: `n${i}`, example: { target: `語${i}`, vi: `n${i}` } });
    }
    expect(loadLangProgress('ja').mistakes.some((m) => m.id === 'ja-heavy' && m.misses === 5)).toBe(true);

    // Merge EN/JA & ZH cũng ưu tiên misses cao (không cắt mù thứ tự chèn Map!)
    const lightBatchA: LangMistakeEntry[] = Array.from({ length: 40 }, (_, i) => ({
      id: `m-a-${i}`,
      unitId: 1,
      text: `a${i}`,
      phonetic: '/a/',
      meaningVi: 'a',
      misses: 1,
      updatedAt: '2026-12-09T09:00:00.000Z',
    }));
    const lightBatchB: LangMistakeEntry[] = [
      ...Array.from({ length: 35 }, (_, i) => ({
        id: `m-b-${i}`,
        unitId: 1,
        text: `b${i}`,
        phonetic: '/b/',
        meaningVi: 'b',
        misses: 1,
        updatedAt: '2026-12-09T10:00:00.000Z',
      })),
      {
        id: 'en-heavy-tail',
        unitId: 1,
        text: 'though',
        phonetic: '/ðoʊ/',
        meaningVi: 'mặc dù',
        misses: 5,
        updatedAt: '2026-12-01T01:00:00.000Z',
      },
    ];
    const mergedEn = mergeMultiLangCloudSnapshots(
      { en: { completedSteps: [], legendaryUnits: [], claimedChests: [], masteredSymbols: [], mistakes: lightBatchA } },
      { en: { completedSteps: [], legendaryUnits: [], claimedChests: [], masteredSymbols: [], mistakes: lightBatchB } },
    );
    expect(mergedEn.en!.mistakes.length).toBe(60);
    expect(mergedEn.en!.mistakes.some((m) => m.id === 'en-heavy-tail' && m.misses === 5)).toBe(true);

    const zhHeavyTail: MistakeItem = {
      id: 'zh-heavy-tail',
      topicId: 1,
      stage: 1,
      hanzi: '买',
      pinyin: 'mǎi',
      meaningVi: 'mua',
      misses: 5,
      streakCorrect: 0,
      updatedAt: '2026-12-01T01:00:00.000Z',
    };
    const zhLights: MistakeItem[] = Array.from({ length: 90 }, (_, i) => ({
      id: `zh-l-${i}`,
      topicId: 1,
      stage: 1,
      hanzi: String.fromCharCode(0x4e10 + i),
      pinyin: 'a',
      meaningVi: 'm',
      misses: 1,
      streakCorrect: 0,
      updatedAt: '2026-12-09T10:00:00.000Z',
    }));
    const mergedZh = mergeDuoCloudSnapshots({ mistakes: zhLights }, { mistakes: [zhHeavyTail] });
    expect(mergedZh.mistakes.length).toBe(80);
    expect(mergedZh.mistakes.some((m) => m.id === 'zh-heavy-tail' && m.misses === 5)).toBe(true);

    // 2. Ngưỡng "3 lần sai qua 2 buổi khác nhau":
    // Sai 3 lần trong CÙNG 1 buổi (cách nhau 1 phút) -> chưa đạt ngưỡng 2 buổi!
    const sameSessionWord = { id: 'en-sess-1', unitId: 1, text: 'bear', phonetic: '/beər/', meaningVi: 'con gấu', example: { target: 'bear', vi: 'con gấu' } };
    recordLangMistake('en', sameSessionWord);
    advanceTrustedMonotonicMsForTests(60_000);
    recordLangMistake('en', sameSessionWord);
    advanceTrustedMonotonicMsForTests(60_000);
    recordLangMistake('en', sameSessionWord);
    const sameSessionEntry = loadLangProgress('en').mistakes.find((m) => m.id === 'en-sess-1')!;
    expect(isConfirmedLangDiagnosticMistake(sameSessionEntry)).toBe(false);

    // Sai thêm lần ở buổi khác (+1 ngày) -> ĐẠT ngưỡng "3 lần sai qua 2 buổi"!
    advanceTrustedMonotonicMsForTests(DAY_MS);
    recordLangMistake('en', sameSessionWord);
    const twoSessionEntry = loadLangProgress('en').mistakes.find((m) => m.id === 'en-sess-1')!;
    expect(isConfirmedLangDiagnosticMistake(twoSessionEntry)).toBe(true);

    // Tương tự cho ZH
    recordMistake({ id: 'zh-sess-1', hanzi: '卖', pinyin: 'mài', meaningVi: 'bán' });
    recordMistake({ id: 'zh-sess-1', hanzi: '卖', pinyin: 'mài', meaningVi: 'bán' });
    recordMistake({ id: 'zh-sess-1', hanzi: '卖', pinyin: 'mài', meaningVi: 'bán' });
    expect(isConfirmedZhDiagnosticMistake(listMistakes().find((m) => m.id === 'zh-sess-1')!)).toBe(false);
    advanceTrustedMonotonicMsForTests(DAY_MS);
    recordMistake({ id: 'zh-sess-1', hanzi: '卖', pinyin: 'mài', meaningVi: 'bán' });
    expect(isConfirmedZhDiagnosticMistake(listMistakes().find((m) => m.id === 'zh-sess-1')!)).toBe(true);
  });

  it('DT2-080: theta "nói" có lực 2 chiều — 10 lần tự xác nhận nói KHÔNG làm tăng theta.speak; ASR trượt kéo theta.speak giảm; match-pairs không thổi theta.read', () => {
    for (const lang of ['zh', 'en', 'ja'] as const) {
      resetLangBrain(lang);

      // 1. Gieo 10 lần nói tự xác nhận liên tiếp -> theta.speak PHẢI giữ nguyên = 0!
      for (let i = 0; i < 10; i++) {
        const res = recordBrainAttempt({
          lang,
          questionKind: 'quick-speak',
          ok: true,
          selfConfirmed: true,
        });
        expect(res.skippedSelfConfirmed).toBe(true);
      }
      const afterSelf = getLangBrainState(lang);
      expect(afterSelf.theta.speak).toBe(0);
      expect(afterSelf.selfConfirmedSpeakCount).toBe(10);
      expect(afterSelf.attempts).toBe(0);

      // Không được biến learner profile thành 'conversational' / 'speak_shadow' khi chỉ có tự xác nhận!
      const prof = inferLearnerProfile(lang);
      expect(prof.learningStyle).not.toBe('conversational');
      const lesson = generateAdaptiveLesson(lang);
      expect(lesson.items.every((it) => it.exerciseKind !== 'speak_shadow')).toBe(true);

      // 2. Gieo 3 lần ASR trượt (ok: false) -> theta.speak GIẢM âm đúng công thức IRT!
      let prevTheta = afterSelf.theta.speak;
      for (let i = 0; i < 3; i++) {
        const failRes = recordBrainAttempt({
          lang,
          questionKind: 'quick-speak',
          ok: false,
        });
        expect(failRes.state.theta.speak).toBeLessThan(prevTheta);
        prevTheta = failRes.state.theta.speak;
      }
      expect(getLangBrainState(lang).theta.speak).toBeLessThan(0);

      // 3. Gieo 10 lần match-pairs (miễn trượt, ok: true) -> không thổi đơn điệu theta.read!
      for (let i = 0; i < 10; i++) {
        recordBrainAttempt({ lang, questionKind: 'match-pairs', ok: true });
      }
      expect(getLangBrainState(lang).theta.read).toBe(0);
    }
  });
});
