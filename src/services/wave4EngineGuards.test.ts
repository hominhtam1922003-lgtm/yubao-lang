/**
 * Bộ kiểm thử hồi quy tự động — Khối A — Cụm 6 mã mới:
 * YL-013, YL-033, YL-034, YL-041, YL-102, YL-125.
 * Mỗi ca test được thiết kế để bắt chết lỗi cũ nếu có hồi quy.
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getAgeBandPolicy,
} from './ageBandPolicy';
import {
  getActiveAntiGuessingAgeBand,
  getMinHumanResponseMs,
  isAgeBandExemptFromAntiGuessing,
  isImplausiblyFastResponse,
  SessionGamingDetector,
} from './antiGuessingGuard';
import { clearAllDbStores, getDb } from './db';
import { gradeLangTargetAnswer } from './langCourseEngine';
import { evaluatePronunciation, renderPronunciationReportHtml } from './pronunciationCoach';
import { scorePronunciation } from './speechScore';
import {
  addCardToSrs,
  clearRetentionCheckStoreForTests,
  computeWeeklyRhythm,
  ensureProgress,
  getAllCards,
  getGems,
  getItemRetentionStatus,
  getItemsNeedingDelayedRetentionCheck,
  getUnifiedDueCardsForSession,
  recordRetentionCheckAttempt,
  recordStudyActivity,
  resetStreakGraceForTests,
  RETENTION_CHECK_MIN_DELAY_MS,
  reviewCard,
  saveSettings,
  spendGems,
} from './srsEngine';
import {
  diffHanziByChar,
  gradeChineseAnswer,
  gradeVietnameseTranslation,
  normalizeSyllableAnswer,
} from './translationGrader';
import {
  advanceTrustedMonotonicMsForTests,
  DAY_MS,
  resetTrustedClockForTests,
} from './trustedClock';
import { getLangBrainState, recordBrainAttempt, resetBrainStoreForTests } from './yubaoBrain';

const BASE_EPOCH_MS = Date.parse('2026-12-09T02:00:00.000Z'); // 09:00 GMT+7

function installMemoryLocalStorage() {
  const map = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
  return map;
}

describe('Khối A — Cụm mới (YL-013, YL-033, YL-034, YL-041, YL-102, YL-125)', () => {
  beforeEach(async () => {
    installMemoryLocalStorage();
    resetTrustedClockForTests(BASE_EPOCH_MS, -420);
    resetBrainStoreForTests();
    resetStreakGraceForTests();
    clearRetentionCheckStoreForTests();
    await clearAllDbStores();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // =========================================================================
  // YL-013: Bỏ điểm % phát âm giả & cấm tuyệt đối suy thanh điệu từ ASR
  // =========================================================================
  describe('YL-013 · Bỏ điểm % phát âm giả & cấm suy thanh điệu từ ASR', () => {
    it('chấm phát âm ZH chỉ trả Đạt / Chưa rõ + lý do nghe được, 0 suy luận toneOnly và 0 ký tự %', () => {
      const unclear = scorePronunciation('买东西', '卖东西');
      expect(unclear.verdict).toBe('unclear');
      expect(unclear.verdictLabelVi).toBe('Chưa rõ');
      expect(unclear.chars[0]?.status).toBe('wrong');
      expect(unclear.chars[0]?.heard).toBe('卖');
      // CẤM suy luận lỗi thanh điệu từ ASR
      expect('toneOnly' in (unclear.chars[0] ?? {})).toBe(false);
      expect(unclear.reasonVi).toContain('卖');
      expect(unclear.reasonVi).not.toContain('%');
      expect(unclear.reasonVi).not.toMatch(/thanh điệu|lệch thanh/i);

      const passed = scorePronunciation('你好', '你好');
      expect(passed.verdict).toBe('passed');
      expect(passed.verdictLabelVi).toBe('Đạt');
      expect(passed.reasonVi).not.toContain('%');
    });

    it('pronunciationCoach render HTML chỉ hiện Đạt / Chưa rõ, không hiển thị % giả và không suy thanh ZH', () => {
      const enReport = evaluatePronunciation('en', 'I am a student', 'He is a teacher');
      expect(enReport.verdict).toBe('unclear');
      const enHtml = renderPronunciationReportHtml(enReport, 'en');
      expect(enHtml).toContain('Chưa rõ');
      expect(enHtml).not.toContain('%');

      const zhReport = evaluatePronunciation('zh', '你好', '你坏');
      expect(zhReport.verdict).toBe('unclear');
      expect(zhReport.tipVi).not.toContain('%');
      expect(zhReport.tipVi).not.toMatch(/4 thanh điệu|thanh 3 xuống sâu/i);
      const zhHtml = renderPronunciationReportHtml(zhReport, 'zh');
      expect(zhHtml).not.toContain('%');
    });

    it('kiểm định tĩnh: DuoLessonScreen, LangLessonScreen & pronunciationCoach không còn hiển thị % phát âm hay toneOnly ASR', () => {
      const rootDir = path.resolve(__dirname, '..', '..');
      const duo = fs.readFileSync(path.join(rootDir, 'src/screens/DuoLessonScreen.ts'), 'utf8');
      const lang = fs.readFileSync(path.join(rootDir, 'src/screens/LangLessonScreen.ts'), 'utf8');
      const coach = fs.readFileSync(path.join(rootDir, 'src/services/pronunciationCoach.ts'), 'utf8');

      expect(duo).not.toContain('Độ chính xác phát âm:');
      expect(duo).not.toContain('c.toneOnly');
      expect(duo).not.toMatch(/Phát âm đạt \$\{sc\.scorePct\}%/);
      expect(lang).not.toMatch(/Khớp \$\{pronReport\.scorePct\}%/);
      expect(lang).not.toMatch(/Phát âm tốt \(\$\{pronReport\.scorePct\}%\)/);
      expect(coach).not.toContain('Độ khớp: ${report.scorePct}%');
    });
  });

  // =========================================================================
  // YL-033: Chấm gõ Hán tự theo từng ký tự + tương đương đã duyệt
  // =========================================================================
  describe('YL-033 · Chấm gõ Hán tự theo từng ký tự (diff đúng/sai/thiếu/thừa & tương đương đã duyệt)', () => {
    it('sai 1 chữ trong câu 6 chữ: chỉ rõ đúng vị trí chữ thứ 6 sai, ghi nhận 5/6 chữ đúng (partialCredit=true), không lộ chữ đúng', () => {
      const res = gradeChineseAnswer('我今天去学较', '我今天去学校');
      expect(res.ok).toBe(false);
      expect(res.partialCredit).toBe(true);
      expect(res.hanziDiff).toBeDefined();
      expect(res.hanziDiff!.correctCount).toBe(5);
      expect(res.hanziDiff!.expectedLength).toBe(6);
      expect(res.hanziDiff!.wrongCount).toBe(1);
      expect(res.hanziDiff!.maskedSummary).toBe('我今天去学□');
      expect(res.hanziDiff!.items[5]).toEqual({ index: 5, expected: '校', got: '较', status: 'wrong' });
      expect(res.note).toContain('5/6');
      expect(res.note).toContain('chữ thứ 6');
      expect(res.note).toContain('较');
      // Không làm lộ đáp án đúng '校' trong phản hồi lỗi
      expect(res.note).not.toContain('校');
    });

    it('phân biệt chính xác thiếu chữ (missing) và thừa chữ (extra) nhờ LCS không làm lệch dây chuyền', () => {
      const missing = diffHanziByChar('我今天学校', '我今天去学校');
      expect(missing.correctCount).toBe(5);
      expect(missing.missingCount).toBe(1);
      expect(missing.wrongCount).toBe(0);
      expect(missing.items.find((x) => x.status === 'missing')?.index).toBe(3);

      const extra = diffHanziByChar('我今天去大学校', '我今天去学校');
      expect(extra.correctCount).toBe(6);
      expect(extra.extraCount).toBe(1);
      expect(extra.items.find((x) => x.status === 'extra')?.got).toBe('大');
    });

    it('chấp nhận các biến thể tương đương đã duyệt (Phồn thể & erhua 哪儿↔哪里, 这儿↔这里, 一点儿↔一点)', () => {
      expect(gradeChineseAnswer('我愛中國', '我爱中国').ok).toBe(true);
      expect(gradeChineseAnswer('你去哪儿', '你去哪里').ok).toBe(true);
      expect(gradeChineseAnswer('我在这儿', '我在这里').ok).toBe(true);
      expect(gradeChineseAnswer('一点儿', '一点').ok).toBe(true);
    });
  });

  // =========================================================================
  // YL-034: Chấm gõ EN/VI chuẩn hóa mềm & chuẩn hóa Foundation syllable-build
  // =========================================================================
  describe('YL-034 · Chấm gõ EN/VI bằng chuẩn hóa mềm (không còn chấm oan biến thể đúng nghĩa)', () => {
    it('EN: chấp nhận biến thể dấu câu/hoa thường/khoảng trắng/số/viết tắt/nhánh ngoặc-gạch chéo nhưng vẫn chặn sai phủ định', () => {
      expect(gradeLangTargetAnswer('en', '  HELLO,   world!!! ', 'Hello world.').ok).toBe(true);
      expect(gradeLangTargetAnswer('en', "I'm gonna buy 2 books", 'I am going to buy two books.').ok).toBe(true);
      expect(gradeLangTargetAnswer('en', 'Thanks, mom!', 'Thank you, mother.').ok).toBe(true);
      expect(gradeLangTargetAnswer('en', 'Hi', 'Hello / Hi (informal)').ok).toBe(true);
      expect(gradeLangTargetAnswer('en', 'Hello', 'Hello / Hi (informal)').ok).toBe(true);
      // Chặn sai nghĩa / đảo phủ định
      expect(gradeLangTargetAnswer('en', 'I am not happy', 'I am happy').ok).toBe(false);
    });

    it('VI: chấp nhận biến thể dấu câu/ngoặc/gạch chéo/tiền tố lịch sự/đồng nghĩa nhưng vẫn chặn sai phủ định', () => {
      expect(gradeVietnameseTranslation('  CÁM ƠN  bạn nhiều nhé!! ', 'Cảm ơn bạn nhiều.').ok).toBe(true);
      expect(gradeVietnameseTranslation('khỏe', 'tốt / khỏe (thân mật)').ok).toBe(true);
      expect(gradeVietnameseTranslation('tốt', 'tốt / khỏe (thân mật)').ok).toBe(true);
      expect(gradeVietnameseTranslation('Vui lòng cho mình nước lọc ạ', 'Cho tôi nước').ok).toBe(true);
      expect(gradeVietnameseTranslation('Tôi học tiếng Hoa hiện tại', 'Mình học tập tiếng Trung bây giờ').ok).toBe(true);
      // Chặn đảo phủ định tiếng Việt
      expect(gradeVietnameseTranslation('Tôi không thích trà', 'Tôi thích trà').ok).toBe(false);
    });

    it('Foundation syllable-build dùng normalizeSyllableAnswer thay vì so khớp chuỗi trần', () => {
      expect(normalizeSyllableAnswer('  MĀ! ')).toBe(normalizeSyllableAnswer('mā'));
      expect(normalizeSyllableAnswer('nǐ hǎo')).toBe(normalizeSyllableAnswer('nǐhǎo'));
    });
  });

  // =========================================================================
  // YL-041: Cơ chế đệm streak (tự áp freeze DT2-060 / ân hạn 1 ngày/tuần; gãy streak không xóa thành quả)
  // =========================================================================
  describe('YL-041 · Đệm streak (auto-freeze DT2-060 + ân hạn tuần) & gãy streak giữ nguyên thành quả', () => {
    it('lỡ 1 ngày khi có sẵn freeze -> tự động áp freeze (DT2-060), giữ trọn chuỗi streak', async () => {
      // Ngày 1 & Ngày 2 học đều (mặc định defaultProgress có freezesLeft = 1)
      await recordStudyActivity({ xpEarned: 30, source: 'lesson', activityKey: 'zh:u1:l1' });
      advanceTrustedMonotonicMsForTests(DAY_MS);
      const day2 = await recordStudyActivity({ xpEarned: 30, source: 'lesson', activityKey: 'zh:u1:l2' });
      expect(day2.streak).toBe(2);
      expect(day2.freezesLeft).toBe(1);

      // Lỡ Ngày 3, quay lại học ở Ngày 4 -> tự động tiêu thụ 1 freeze cho Ngày 3, streak nối thành 4!
      advanceTrustedMonotonicMsForTests(2 * DAY_MS);
      const day4 = await recordStudyActivity({ xpEarned: 30, source: 'lesson', activityKey: 'zh:u1:l3' });
      expect(day4.freezesLeft).toBe(0);
      expect(day4.frozenDates.length).toBe(1);
      expect(day4.streak).toBe(4);
    });

    it('lỡ 1 ngày khi đã hết freeze (freezesLeft = 0) -> áp ân hạn miễn phí 1 ngày/tuần (YL-041), không rớt về 0/1', async () => {
      // Đưa freezesLeft về 0 trước
      const p0 = await ensureProgress();
      const db = await getDb();
      await db.put('progress', { ...p0, freezesLeft: 0 });

      await recordStudyActivity({ xpEarned: 30, source: 'lesson', activityKey: 'zh:g1:l1' });
      advanceTrustedMonotonicMsForTests(DAY_MS);
      const day2 = await recordStudyActivity({ xpEarned: 30, source: 'lesson', activityKey: 'zh:g1:l2' });
      expect(day2.streak).toBe(2);
      expect(day2.freezesLeft).toBe(0);

      // Lỡ Ngày 3, quay lại Ngày 4 -> ân hạn miễn phí lấp Ngày 3, giữ chuỗi streak = 4!
      advanceTrustedMonotonicMsForTests(2 * DAY_MS);
      const day4 = await recordStudyActivity({ xpEarned: 30, source: 'lesson', activityKey: 'zh:g1:l3' });
      expect(day4.frozenDates.length).toBe(1);
      expect(day4.streak).toBe(4);

      // Kiểm tra nhịp tuần
      const rhythm = computeWeeklyRhythm(day4.activeDates, day4.frozenDates, 4);
      expect(rhythm.coveredDaysInWeek).toBe(4);
      expect(rhythm.goalMet).toBe(true);
    });

    it('nghỉ dài vượt quá đệm (gãy streak) -> KHÔNG xóa XP, bestStreak, bài đã hoàn thành, Ngọc hay thẻ FSRS', async () => {
      await addCardToSrs({ itemId: 'w-keep', facet: 'vocab', hanzi: '好', pinyin: 'hǎo', meaningVi: 'tốt' });
      await recordStudyActivity({
        xpEarned: 50,
        completedLessonId: 'zh:t1:l1',
        source: 'lesson',
        activityKey: 'zh:keep:l1',
      });
      advanceTrustedMonotonicMsForTests(DAY_MS);
      const beforeBreak = await recordStudyActivity({
        xpEarned: 50,
        completedLessonId: 'zh:t1:l2',
        source: 'lesson',
        activityKey: 'zh:keep:l2',
      });
      const gemsBeforeBreak = getGems(beforeBreak);
      const xpBeforeBreak = beforeBreak.xp;
      const bestBeforeBreak = beforeBreak.bestStreak;

      // Nghỉ hẳn 5 ngày (> 1 freeze + grace) rồi quay lại học
      advanceTrustedMonotonicMsForTests(5 * DAY_MS);
      const afterReturn = await recordStudyActivity({
        xpEarned: 20,
        source: 'lesson',
        activityKey: 'zh:keep:l3',
      });
      expect(afterReturn.streak).toBe(1);
      expect(afterReturn.xp).toBeGreaterThanOrEqual(xpBeforeBreak + 20);
      expect(afterReturn.bestStreak).toBeGreaterThanOrEqual(bestBeforeBreak);
      expect(afterReturn.completedLessons).toEqual(['zh:t1:l1', 'zh:t1:l2']);
      expect(getGems(afterReturn)).toBeGreaterThanOrEqual(gemsBeforeBreak);
      expect((await getAllCards()).some((c) => c.itemId === 'w-keep')).toBe(true);
      void spendGems;
    });
  });

  // =========================================================================
  // YL-102: Retention check trì hoãn trước khi tính "đã thuộc"
  // =========================================================================
  describe('YL-102 · Kiểm tra trì hoãn (Retention Check) — không tính "đã thuộc" ngay khi mới ôn xong', () => {
    it('thẻ vừa đạt chỉ ở trạng thái provisional; đạt lặp lại sau 2 phút vẫn chưa thuộc; qua >=10 phút đạt lại mới xác nhận "đã thuộc"', async () => {
      const card = await addCardToSrs({
        itemId: 'w-delay-1',
        facet: 'vocab',
        hanzi: '学习',
        pinyin: 'xué xí',
        meaningVi: 'học tập',
        tags: ['topic-1'],
      });

      // t = 0: đạt lần đầu -> CHỈ provisional, chưa thuộc!
      const r1 = recordRetentionCheckAttempt('w-delay-1', true);
      expect(r1.entry.status).toBe('provisional');
      expect(r1.isVerifiedMastered).toBe(false);
      expect(r1.promotedToMastered).toBe(false);
      expect(r1.delayRemainingMs).toBe(RETENTION_CHECK_MIN_DELAY_MS);

      // t = +2 phút (chưa đủ khoảng trì hoãn 10 phút): ôn lại đúng ngay -> VẪN chưa được tính "đã thuộc"!
      advanceTrustedMonotonicMsForTests(2 * 60_000);
      const rEarly = recordRetentionCheckAttempt('w-delay-1', true);
      expect(rEarly.entry.status).toBe('provisional');
      expect(rEarly.isVerifiedMastered).toBe(false);
      expect(rEarly.promotedToMastered).toBe(false);

      // t = +11 phút (đã vượt RETENTION_CHECK_MIN_DELAY_MS): thẻ vào hàng đợi cần retention check
      advanceTrustedMonotonicMsForTests(9 * 60_000);
      const statusDue = getItemRetentionStatus('w-delay-1');
      expect(statusDue.isDueForDelayedCheck).toBe(true);
      expect(statusDue.isVerifiedMastered).toBe(false);
      expect(getItemsNeedingDelayedRetentionCheck()).toContain('w-delay-1');

      // Thẻ xuất hiện luôn trong hàng đợi FSRS thống nhất để kiểm tra lại trong phiên học
      const unified = await getUnifiedDueCardsForSession({ lang: 'zh', limit: 5 });
      expect(unified.some((c) => c.itemId === 'w-delay-1')).toBe(true);

      // Lượt retry đã xem đáp án hoặc bấm bừa KHÔNG được thăng cấp "đã thuộc"
      const rNoise = recordRetentionCheckAttempt('w-delay-1', true, { seenAnswerRetry: true });
      expect(rNoise.skipped).toBe(true);
      expect(rNoise.isVerifiedMastered).toBe(false);

      // Qua reviewCard thật sau khoảng trì hoãn -> thăng cấp lên verified-mastered ("đã thuộc")!
      await reviewCard(card, 'Good');
      const finalStatus = getItemRetentionStatus('w-delay-1');
      expect(finalStatus.status).toBe('verified-mastered');
      expect(finalStatus.isVerifiedMastered).toBe(true);
      expect(finalStatus.delayedChecksPassed).toBeGreaterThanOrEqual(1);
    });
  });

  // =========================================================================
  // YL-125: Phát hiện trả lời ngẫu nhiên / quá nhanh — không cập nhật theta & không tính đạt
  // =========================================================================
  describe('YL-125 · Phát hiện bấm bừa / quá nhanh — chặn cập nhật theta IRT & FSRS', () => {
    it('lượt trả lời nhanh phi tự nhiên (< ngưỡng dạng bài) bị loại khỏi theta, attempts, correct và FSRS', async () => {
      expect(getMinHumanResponseMs('listen-meaning')).toBe(550);
      expect(getMinHumanResponseMs('word-bank')).toBe(800);
      expect(isImplausiblyFastResponse('listen-meaning', 180)).toBe(true);
      expect(isImplausiblyFastResponse('listen-meaning', 2200)).toBe(false);

      const before = getLangBrainState('zh');
      // Bấm đúng nhưng chỉ mất 150 ms (< 550 ms) -> bị chặn tuyệt đối!
      const fastRes = recordBrainAttempt({
        lang: 'zh',
        questionKind: 'listen-meaning',
        ok: true,
        responseMs: 150,
        itemId: 'w-fast-1',
      });
      expect(fastRes.skippedSuspiciousGuess).toBe(true);
      expect(fastRes.excludedReason).toBe('suspicious-guess');
      expect(fastRes.state.theta.listen).toBe(before.theta.listen);
      expect(fastRes.state.attempts).toBe(before.attempts);
      expect(fastRes.state.correct).toBe(before.correct);
      expect(fastRes.state.suspiciousGuessCount).toBe(1);

      // FSRS cũng từ chối cập nhật thẻ với suspiciousGuess = true
      const card = await addCardToSrs({ itemId: 'w-fast-1', facet: 'vocab', hanzi: '你', pinyin: 'nǐ', meaningVi: 'bạn' });
      const afterFastFsrs = await reviewCard(card, 'Easy', { suspiciousGuess: true });
      expect(afterFastFsrs.card.reps).toBe(card.card.reps);
      expect(afterFastFsrs.card.stability).toBe(card.card.stability);
    });

    it('SessionGamingDetector bắt đủ 4 mẫu gian lận (too-fast, rapid-burst, same-slot-spam, random-guessing) và 0 cảnh báo giả với người học thật', () => {
      // 1) Bấm quá nhanh đơn lẻ
      const d1 = new SessionGamingDetector();
      expect(d1.evaluate({ kind: 'meaning-to-hanzi', responseMs: 200, ok: true, optionIndex: 1 }).reason).toBe('too-fast');

      // 2) Chuỗi bấm liên hoàn quá nhanh (3 câu < 900 ms dù > 450 ms)
      const d2 = new SessionGamingDetector();
      expect(d2.evaluate({ kind: 'meaning-to-hanzi', responseMs: 650, ok: true, optionIndex: 0 }).suspicious).toBe(false);
      expect(d2.evaluate({ kind: 'meaning-to-hanzi', responseMs: 700, ok: false, optionIndex: 1 }).suspicious).toBe(false);
      expect(d2.evaluate({ kind: 'meaning-to-hanzi', responseMs: 720, ok: true, optionIndex: 2 }).reason).toBe('rapid-burst');

      // 3) Spam cùng 1 ô đáp án 4 lần liên tiếp (< 1400 ms trung bình)
      const d3 = new SessionGamingDetector();
      for (let i = 0; i < 3; i++) {
        d3.evaluate({ kind: 'meaning-to-hanzi', responseMs: 1100, ok: i === 0, optionIndex: 0 });
      }
      expect(d3.evaluate({ kind: 'meaning-to-hanzi', responseMs: 1100, ok: false, optionIndex: 0 }).reason).toBe('same-slot-spam');

      // 4) Đánh bừa ngẫu nhiên (5 câu trung vị < 1100 ms & đúng <= 40%)
      const d4 = new SessionGamingDetector();
      d4.evaluate({ kind: 'meaning-to-hanzi', responseMs: 1000, ok: false, optionIndex: 0 });
      d4.evaluate({ kind: 'meaning-to-hanzi', responseMs: 950, ok: true, optionIndex: 1 });
      d4.evaluate({ kind: 'meaning-to-hanzi', responseMs: 1020, ok: false, optionIndex: 2 });
      d4.evaluate({ kind: 'meaning-to-hanzi', responseMs: 980, ok: false, optionIndex: 3 });
      expect(d4.evaluate({ kind: 'meaning-to-hanzi', responseMs: 1050, ok: false, optionIndex: 1 }).reason).toBe('random-guessing');

      // 5) Người học thật giỏi (nhanh vừa phải 1500-2400 ms, đa dạng ô, đúng cao) -> 0 cảnh báo giả!
      const dReal = new SessionGamingDetector();
      for (let i = 0; i < 8; i++) {
        const ev = dReal.evaluate({
          kind: 'listen-meaning',
          responseMs: 1600 + (i % 3) * 350,
          ok: i !== 4,
          optionIndex: i % 4,
        });
        expect(ev.suspicious).toBe(false);
      }
      expect(dReal.getFlaggedCount()).toBe(0);
    });

    it('DT2-002 × YL-125: band 4–6 được miễn cơ chế chống bấm bừa & đẩy câu làm lại; band 7–11/12+/adult vẫn áp đủ', async () => {
      expect(getAgeBandPolicy('4-6').exemptFromAntiGuessing).toBe(true);
      expect(getAgeBandPolicy('7-11').exemptFromAntiGuessing).toBe(false);
      expect(getAgeBandPolicy('12+').exemptFromAntiGuessing).toBe(false);
      expect(getAgeBandPolicy('adult').exemptFromAntiGuessing).toBe(false);
      expect(isAgeBandExemptFromAntiGuessing('4-6')).toBe(true);
      expect(isAgeBandExemptFromAntiGuessing('7-11')).toBe(false);

      // Khi lưu hồ sơ band 4–6 -> engine tự đồng bộ miễn anti-guessing cho cả SessionGamingDetector lẫn yubaoBrain
      await saveSettings({ ageBand: '4-6', activeLang: 'zh' });
      expect(getActiveAntiGuessingAgeBand()).toBe('4-6');
      expect(isImplausiblyFastResponse('listen-meaning', 20)).toBe(false);

      const dKids = new SessionGamingDetector();
      for (let i = 0; i < 6; i++) {
        const res = dKids.evaluate({ kind: 'listen-meaning', responseMs: 25, ok: i % 3 === 0, optionIndex: 0 });
        expect(res.suspicious).toBe(false);
        expect(res.exemptByAgeBand).toBe(true);
      }
      expect(dKids.getFlaggedCount()).toBe(0);

      const brainKids = recordBrainAttempt({
        lang: 'zh',
        questionKind: 'listen-meaning',
        ok: true,
        responseMs: 25,
        itemId: 'kids-word-1',
      });
      expect(brainKids.skippedSuspiciousGuess).toBeUndefined();
      expect(brainKids.state.suspiciousGuessCount ?? 0).toBe(0);

      // Chuyển sang band 7–11 và adult -> chống bấm bừa hoạt động trở lại ngay lập tức
      for (const band of ['7-11', '12+', 'adult'] as const) {
        await saveSettings({ ageBand: band, activeLang: 'zh' });
        expect(getActiveAntiGuessingAgeBand()).toBe(band);
        expect(isImplausiblyFastResponse('listen-meaning', 25)).toBe(true);
        const det = new SessionGamingDetector();
        const ev = det.evaluate({ kind: 'listen-meaning', responseMs: 25, ok: true, optionIndex: 0 });
        expect(ev.suspicious).toBe(true);
        expect(ev.reason).toBe('too-fast');
      }
    });
  });
});
