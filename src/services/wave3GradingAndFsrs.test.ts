/**
 * Bộ test hồi quy tự động — Khối A — Cụm Chấm điểm & Lịch ôn (YL-005, YL-006, YL-007, YL-008, YL-009, YL-050).
 * Mỗi test đều được thiết kế để bắt chết lỗi cũ nếu bị hồi quy.
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WordItem } from '../types/curriculum';
import { getDb } from './db';
import {
  buildScaffoldedDuoSession,
  buildToneIdentifyQuestion,
  computeSurfaceTones,
  gradeChineseInput,
  gradePinyinTwoLayer,
  mapFsrsCardsToWordItems,
} from './duoSessionGenerator';
import { clearMistakes, listMistakes, markMistakePracticed, recordMistake } from './mistakeBank';
import {
  buildMaskedDiffHint,
  classifyCorrectOutcome,
  createPromptFirstItemState,
  evaluateWrongAttemptPrompt,
  sanitizeHintAgainstAnswerLeak,
  SessionOutcomeTracker,
} from './promptFirstFeedback';
import {
  addCardToSrs,
  FSRS_RETENTION_CONFIG,
  getAllCards,
  getCanonicalScheduleForItem,
  getUnifiedDueCardsForSession,
  recordMistakeInFsrs,
  resolveMistakeInFsrs,
  reviewCard,
} from './srsEngine';
import {
  getEffectiveItemBeta,
  getLangBrainState,
  recalibrateItemBetasFromCleanLog,
  recordBrainAttempt,
  resetBrainStoreForTests,
} from './yubaoBrain';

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

async function resetAllStores() {
  installMemoryLocalStorage();
  resetBrainStoreForTests();
  clearMistakes();
  const db = await getDb();
  await db.clear('cards');
  await db.clear('progress');
  await db.clear('settings');
}

const SAMPLE_STAGE1_WORDS: WordItem[] = [
  { id: 'w-ni', topicId: 1, hanzi: '你', pinyin: 'nǐ', meaningVi: 'bạn', radical: '亻', level: 1, examples: [] },
  { id: 'w-hao', topicId: 1, hanzi: '好', pinyin: 'hǎo', meaningVi: 'tốt / khỏe', radical: '女', level: 1, examples: [] },
  { id: 'w-wo', topicId: 1, hanzi: '我', pinyin: 'wǒ', meaningVi: 'tôi', radical: '戈', level: 1, examples: [] },
  { id: 'w-ta', topicId: 1, hanzi: '他', pinyin: 'tā', meaningVi: 'anh ấy', radical: '亻', level: 1, examples: [] },
  { id: 'w-shi', topicId: 1, hanzi: '是', pinyin: 'shì', meaningVi: 'là', radical: '日', level: 1, examples: [] },
  { id: 'w-bu', topicId: 1, hanzi: '不', pinyin: 'bù', meaningVi: 'không', radical: '一', level: 1, examples: [] },
  { id: 'w-xie', topicId: 1, hanzi: '谢谢', pinyin: 'xiè xie', meaningVi: 'cảm ơn', radical: '讠', level: 1, examples: [] },
  { id: 'w-zaijian', topicId: 1, hanzi: '再见', pinyin: 'zài jiàn', meaningVi: 'tạm biệt', radical: '冂', level: 1, examples: [] },
];

describe('Khối A — Cụm Chấm điểm & Lịch ôn (YL-005..009 & YL-050)', () => {
  beforeEach(async () => {
    await resetAllStores();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // =========================================================================
  // YL-005: Prompt-first 3 nấc (không lộ đáp án ở nấc 1–2) & retry "đã xem đáp án"
  // =========================================================================
  describe('YL-005 · Prompt-first 3 nấc & tách retry sau khi đã xem đáp án', () => {
    it('dạng sản xuất (gõ phím/word-bank): sai nấc 1 & 2 KHÔNG lộ đáp án đúng, nấc 3 mới lộ', () => {
      let state = createPromptFirstItemState({ kind: 'word-bank' });
      const expected = '我爱中国';
      const expectedPy = 'wǒ ài Zhōng guó';

      // Sai lần 1 -> Nấc 1: chỉ báo diff che kín đáp án, tuyệt đối không chứa đáp án đúng
      const r1 = evaluateWrongAttemptPrompt({
        state,
        kind: 'word-bank',
        userRaw: '我喜欢美国',
        expectedAnswer: expected,
        expectedPinyin: expectedPy,
        coachTipVi: `Đáp án đúng là ${expected} (${expectedPy}), dùng động từ trước tân ngữ.`,
        explainVi: `${expected} (${expectedPy}) = Tôi yêu Trung Quốc`,
      });
      state = r1.nextState;
      expect(r1.tier).toBe(1);
      expect(r1.revealsAnswer).toBe(false);
      expect(r1.hintVi).not.toContain(expected);
      expect(r1.hintVi).not.toContain(expectedPy);
      expect(r1.hintVi).toContain('□');

      // Sai lần 2 -> Nấc 2: gợi ý metalinguistic đã lọc sạch đáp án đúng kể cả khi coach có ghi đáp án
      const r2 = evaluateWrongAttemptPrompt({
        state,
        kind: 'word-bank',
        userRaw: '我爱美国',
        expectedAnswer: expected,
        expectedPinyin: expectedPy,
        coachTipVi: `Hãy nhớ mẫu ${expected} (${expectedPy}) đặt chủ ngữ đầu câu.`,
        explainVi: `${expected} (${expectedPy}) = Tôi yêu Trung Quốc`,
      });
      state = r2.nextState;
      expect(r2.tier).toBe(2);
      expect(r2.revealsAnswer).toBe(false);
      expect(r2.hintVi).not.toContain(expected);
      expect(r2.hintVi).not.toContain(expectedPy);

      // Nếu người học tự sửa đúng ở sau nấc 2 (chưa lộ đáp án) -> phân loại hint-assisted-correct
      expect(classifyCorrectOutcome(state)).toBe('hint-assisted-correct');

      // Sai lần 3 -> Nấc 3: lúc này mới lộ đáp án & đánh dấu answerRevealed = true
      const r3 = evaluateWrongAttemptPrompt({
        state,
        kind: 'word-bank',
        userRaw: '他爱美国',
        expectedAnswer: expected,
        expectedPinyin: expectedPy,
        explainVi: `${expected} (${expectedPy}) = Tôi yêu Trung Quốc`,
      });
      state = r3.nextState;
      expect(r3.tier).toBe(3);
      expect(r3.revealsAnswer).toBe(true);
      expect(state.answerRevealed).toBe(true);
      expect(r3.hintVi).toContain(expected);

      // Kiểm tra trực tiếp hàm diff & sanitizer chống rò đáp án
      const diff = buildMaskedDiffHint('我喜欢国', expected);
      expect(diff.maskedPattern).toBe('我□□国');
      expect(diff.summaryVi).not.toContain(expected);
      expect(sanitizeHintAgainstAnswerLeak(`Câu chuẩn: ${expected}`, expected)).not.toContain(expected);
    });

    it('trắc nghiệm (MCQ): sai lần 1 loại phương án sai và cho chọn lại 1 lần không lộ đáp án; sai lần 2 mới lộ', () => {
      let state = createPromptFirstItemState({ kind: 'listen-meaning' });
      const r1 = evaluateWrongAttemptPrompt({
        state,
        kind: 'listen-meaning',
        expectedAnswer: 'xin chào',
        chosenOptionValue: 'w-bu',
        explainVi: '你好 (nǐ hǎo) = xin chào',
      });
      state = r1.nextState;
      expect(r1.tier).toBe(1);
      expect(r1.revealsAnswer).toBe(false);
      expect(r1.eliminatedOptionValue).toBe('w-bu');
      expect(state.eliminatedOptionValues).toContain('w-bu');
      expect(r1.hintVi).not.toContain('xin chào');

      const r2 = evaluateWrongAttemptPrompt({
        state,
        kind: 'listen-meaning',
        expectedAnswer: 'xin chào',
        chosenOptionValue: 'w-ta',
        explainVi: '你好 (nǐ hǎo) = xin chào',
      });
      expect(r2.tier).toBe(3);
      expect(r2.revealsAnswer).toBe(true);
      expect(r2.nextState.answerRevealed).toBe(true);
    });

    it('retry sau khi đã xem đáp án KHÔNG tính đạt cho IRT, FSRS, mistakeBank hay đúng-lần-đầu', async () => {
      const retryState = createPromptFirstItemState({ kind: 'word-bank', isSeenAnswerRetryItem: true });
      expect(classifyCorrectOutcome(retryState)).toBe('seen-answer-retry');

      // Thống kê phiên tách 3 loại rõ ràng
      const tracker = new SessionOutcomeTracker();
      tracker.recordQuestionOutcome('first-try-correct', true);
      tracker.recordQuestionOutcome('hint-assisted-correct', true);
      tracker.recordQuestionOutcome('incorrect', false);
      tracker.recordQuestionOutcome('seen-answer-retry', true);
      const sum = tracker.getSummary();
      expect(sum.gradedFirstPassCount).toBe(3);
      expect(sum.firstTryCorrect).toBe(1);
      expect(sum.hintAssistedCorrect).toBe(1);
      expect(sum.incorrect).toBe(1);
      expect(sum.seenAnswerRetryCorrect).toBe(1);
      expect(sum.firstTryAccuracyPct).toBe(33);
      expect(sum.selfSolvedAccuracyPct).toBe(67);

      // IRT: retry sau khi xem đáp án KHÔNG được tăng theta/attempts/correct
      const beforeBrain = getLangBrainState('zh');
      const brainRes = recordBrainAttempt({
        lang: 'zh',
        questionKind: 'word-bank',
        ok: true,
        itemId: 'w-ni',
        seenAnswerRetry: true,
      });
      expect(brainRes.skippedSeenAnswerRetry).toBe(true);
      expect(brainRes.excludedReason).toBe('seen-answer-retry');
      expect(brainRes.state.theta.write).toBe(beforeBrain.theta.write);
      expect(brainRes.state.attempts).toBe(beforeBrain.attempts);
      expect(brainRes.state.correct).toBe(beforeBrain.correct);
      expect(brainRes.state.seenAnswerRetryCount).toBe(1);

      // FSRS: reviewCard với seenAnswerRetry=true KHÔNG được kéo giãn stability/due
      const card = await addCardToSrs({
        itemId: 'w-ni',
        facet: 'vocab',
        hanzi: '你',
        pinyin: 'nǐ',
        meaningVi: 'bạn',
      });
      const afterSeenRetry = await reviewCard(card, 'Good', { seenAnswerRetry: true });
      expect(afterSeenRetry.card.stability).toBe(card.card.stability);
      expect(afterSeenRetry.card.reps).toBe(card.card.reps);

      // MistakeBank: seenAnswerRetry=true KHÔNG tăng streakCorrect và KHÔNG gỡ lỗi
      recordMistake({ id: 'w-ni', hanzi: '你', pinyin: 'nǐ', meaningVi: 'bạn' });
      const mRes = markMistakePracticed('w-ni', true, { seenAnswerRetry: true });
      expect(mRes.resolved).toBe(false);
      expect(listMistakes().find((m) => m.id === 'w-ni')?.streakCorrect).toBe(0);
    });
  });

  // =========================================================================
  // YL-006: IRT/FSRS hiệu chuẩn sạch — lọc nhiễu untaught/systemError/seenAnswer/ungraded & β theo item
  // =========================================================================
  describe('YL-006 · Lọc dữ liệu nhiễu khỏi IRT/FSRS & hiệu chuẩn β theo itemId', () => {
    it('lỗi chưa dạy (untaught), lỗi hệ thống (systemError) và ungraded KHÔNG làm tụt theta hay tăng lapses FSRS', async () => {
      // Tạo nền năng lực sạch ban đầu
      const cleanPass = recordBrainAttempt({
        lang: 'zh',
        questionKind: 'listen-meaning',
        ok: true,
        itemId: 'w-ni',
      });
      const thetaBefore = cleanPass.state.theta.listen;
      const attemptsBefore = cleanPass.state.attempts;

      // 1) Sai do nhiễu chưa dạy (diagTag = 'untaught-distractor')
      const rUntaught = recordBrainAttempt({
        lang: 'zh',
        questionKind: 'listen-meaning',
        ok: false,
        itemId: 'w-ni',
        diagTag: 'untaught-distractor',
      });
      expect(rUntaught.skippedUntaught).toBe(true);
      expect(rUntaught.excludedReason).toBe('untaught');
      expect(rUntaught.state.theta.listen).toBe(thetaBefore);
      expect(rUntaught.state.attempts).toBe(attemptsBefore);
      expect(rUntaught.state.streakMiss).toBe(0);

      // 2) Lỗi hệ thống (systemError = true)
      const rSys = recordBrainAttempt({
        lang: 'zh',
        questionKind: 'listen-meaning',
        ok: false,
        itemId: 'w-ni',
        systemError: true,
      });
      expect(rSys.skippedSystemError).toBe(true);
      expect(rSys.excludedReason).toBe('system-error');
      expect(rSys.state.theta.listen).toBe(thetaBefore);
      expect(rSys.state.attempts).toBe(attemptsBefore);

      // 3) FSRS reviewCard cũng chặn tuyệt đối untaught & systemError
      const rec = await addCardToSrs({
        itemId: 'w-hao',
        facet: 'vocab',
        hanzi: '好',
        pinyin: 'hǎo',
        meaningVi: 'tốt',
      });
      const afterUntaughtFsrs = await reviewCard(rec, 'Again', { untaught: true, diagTag: 'untaught-distractor' });
      const afterSysFsrs = await reviewCard(rec, 'Again', { systemError: true });
      expect(afterUntaughtFsrs.card.lapses).toBe(rec.card.lapses);
      expect(afterUntaughtFsrs.card.stability).toBe(rec.card.stability);
      expect(afterSysFsrs.card.lapses).toBe(rec.card.lapses);
      expect(afterSysFsrs.card.reps).toBe(rec.card.reps);
    });

    it('hiệu chuẩn độ khó β riêng theo từng itemId từ dữ liệu sạch và bỏ qua toàn bộ bản ghi nhiễu', () => {
      // Cho item 'item-hard' sai sạch 8/10 lần, item 'item-easy' đúng sạch 9/10 lần, xen kẽ nhiều bản ghi nhiễu
      const mixedLog = [
        ...Array.from({ length: 8 }, () => ({ itemId: 'item-hard', questionKind: 'listen-meaning', ok: false })),
        ...Array.from({ length: 2 }, () => ({ itemId: 'item-hard', questionKind: 'listen-meaning', ok: true })),
        ...Array.from({ length: 9 }, () => ({ itemId: 'item-easy', questionKind: 'listen-meaning', ok: true })),
        { itemId: 'item-easy', questionKind: 'listen-meaning', ok: false },
        // Nhiễu bị tiêm vào 'item-easy' (nếu không lọc sẽ kéo item-easy thành cực khó!)
        ...Array.from({ length: 15 }, () => ({
          itemId: 'item-easy',
          questionKind: 'listen-meaning',
          ok: false,
          untaught: true,
          diagTag: 'untaught-distractor' as const,
        })),
        ...Array.from({ length: 10 }, () => ({
          itemId: 'item-easy',
          questionKind: 'listen-meaning',
          ok: false,
          systemError: true,
        })),
        // Nhiễu retry thổi phồng vào 'item-hard'
        ...Array.from({ length: 12 }, () => ({
          itemId: 'item-hard',
          questionKind: 'listen-meaning',
          ok: true,
          seenAnswerRetry: true,
        })),
        // Nhiễu tự xác nhận nói
        { itemId: 'item-speak', questionKind: 'quick-speak', ok: true, ungraded: true },
      ];

      const recal = recalibrateItemBetasFromCleanLog(mixedLog);
      expect(recal.cleanCount).toBe(20);
      expect(recal.excludedCount).toBe(38);
      expect(recal.excludedByReason.untaught).toBe(15);
      expect(recal.excludedByReason['system-error']).toBe(10);
      expect(recal.excludedByReason['seen-answer-retry']).toBe(12);
      expect(recal.excludedByReason['ungraded-speaking']).toBe(1);
      expect(recal.itemBetas['item-hard'].beta).toBeGreaterThan(recal.itemBetas['item-easy'].beta + 1.0);
      expect(recal.itemBetas['item-speak']).toBeUndefined();

      // Kiểm tra cập nhật β online ngay trong recordBrainAttempt
      for (let i = 0; i < 6; i++) {
        recordBrainAttempt({ lang: 'zh', questionKind: 'listen-meaning', ok: false, itemId: 'online-hard' });
        recordBrainAttempt({ lang: 'zh', questionKind: 'listen-meaning', ok: true, itemId: 'online-easy' });
      }
      const betaHard = getEffectiveItemBeta('zh', 'online-hard', 'listen-meaning');
      const betaEasy = getEffectiveItemBeta('zh', 'online-easy', 'listen-meaning');
      expect(betaHard).toBeGreaterThan(betaEasy);
    });
  });

  // =========================================================================
  // YL-007: Chấm Pinyin 2 lớp theo thanh bề mặt sau biến điệu (你好 = [2, 3])
  // =========================================================================
  describe('YL-007 · Chấm Pinyin giữ dấu thanh & chấm theo thanh bề mặt sau biến điệu', () => {
    it('tính đúng thanh bề mặt sau biến điệu: 你好=[2,3], 不是=[2,4], 一个=[2,4], 一起=[4,3]', () => {
      expect(computeSurfaceTones('你好', 'nǐ hǎo')).toEqual([2, 3]);
      expect(computeSurfaceTones('不是', 'bù shì')).toEqual([2, 4]);
      expect(computeSurfaceTones('一个', 'yī gè')).toEqual([2, 4]);
      expect(computeSurfaceTones('一起', 'yī qǐ')).toEqual([4, 3]);
      expect(computeSurfaceTones('妈妈', 'mā ma')).toEqual([1, 5]);
    });

    it('你好 chấm [2,3]: gõ đúng thanh bề mặt ĐẠT; sai thanh hoặc bỏ dấu thanh là SAI kèm mã zh.write.tone.*', () => {
      const okMark = gradeChineseInput('ní hǎo', '你好', 'nǐ hǎo');
      expect(okMark.ok).toBe(true);

      const okNum = gradeChineseInput('ni2 hao3', '你好', 'nǐ hǎo');
      expect(okNum.ok).toBe(true);

      // Lỗi cũ: bỏ dấu thanh 'ni hao' từng được tính ĐÚNG -> nay BẮT BUỘC SAI kèm toneError & diagCode!
      const missingTone = gradeChineseInput('ni hao', '你好', 'nǐ hǎo');
      expect(missingTone.ok).toBe(false);
      expect(missingTone.toneError).toBe(true);
      expect(missingTone.diagTag).toBe('tone-only');
      expect(missingTone.diagCode).toBe('zh.write.tone.2->5');

      // Gõ sai thanh (1-4 thay vì bề mặt 2-3) -> SAI + ghi nhận chẩn đoán thanh 2->1
      const wrongTone = gradeChineseInput('ni1 hao4', '你好', 'nǐ hǎo');
      expect(wrongTone.ok).toBe(false);
      expect(wrongTone.toneError).toBe(true);
      expect(wrongTone.diagCode).toBe('zh.write.tone.2->1');

      // Gõ thanh gốc [3,3] chưa biến điệu khi chấm bề mặt [2,3] -> SAI (đúng quyết định kiểm toán)
      const citationTone = gradePinyinTwoLayer('ni3 hao3', '你好', 'nǐ hǎo');
      expect(citationTone.syllableOk).toBe(true);
      expect(citationTone.toneOk).toBe(false);
      expect(citationTone.ok).toBe(false);
      expect(citationTone.expectedSurfaceTones).toEqual([2, 3]);
      expect(citationTone.userTones).toEqual([3, 3]);
      expect(citationTone.diagCode).toBe('zh.write.tone.2->3');

      // Biến điệu 不 trước thanh 4: 不是 -> bú shì [2,4]
      expect(gradeChineseInput('bú shì', '不是', 'bù shì').ok).toBe(true);
      const buWrong = gradeChineseInput('bù shì', '不是', 'bù shì');
      expect(buWrong.ok).toBe(false);
      expect(buWrong.toneError).toBe(true);
      expect(buWrong.diagCode).toBe('zh.write.tone.2->4');

      // Gõ Hán tự chuẩn vẫn đạt bình thường
      expect(gradeChineseInput('你好', '你好', 'nǐ hǎo').ok).toBe(true);
    });
  });

  // =========================================================================
  // YL-008: Quick-speak bỏ tự xác nhận tính ĐẠT, ghi "chưa chấm được" khi không có ASR
  // =========================================================================
  describe('YL-008 · Quick-speak bỏ đường tự xác nhận tính ĐẠT 100%, ghi "chưa chấm được"', () => {
    it('lượt nói không có ASR ghi ungraded: KHÔNG tăng theta.speak, attempts hay verifiedSpeakAttempts', () => {
      const before = getLangBrainState('zh');
      const res = recordBrainAttempt({
        lang: 'zh',
        questionKind: 'quick-speak',
        ok: false,
        itemId: 'w-ni',
        ungraded: true,
        selfConfirmed: true,
      });
      expect(res.skippedUngraded).toBe(true);
      expect(res.excludedReason).toBe('ungraded-speaking');
      expect(res.state.theta.speak).toBe(before.theta.speak);
      expect(res.state.attempts).toBe(before.attempts);
      expect(res.state.correct).toBe(before.correct);
      expect(res.state.verifiedSpeakAttempts).toBe(0);
      expect(res.state.ungradedSpeakCount).toBe(1);

      const tracker = new SessionOutcomeTracker();
      tracker.recordSpeaking('asr-passed');
      tracker.recordSpeaking('asr-below-threshold');
      tracker.recordSpeaking('ungraded');
      tracker.recordSpeaking('ungraded');
      const sum = tracker.getSummary();
      expect(sum.speaking).toEqual({ asrPassed: 1, asrBelowThreshold: 1, ungraded: 2 });
      expect(sum.ungradedSpeakingPct).toBe(50);
    });

    it('màn hình DuoLessonScreen & LangLessonScreen không còn cho nút tự xác nhận gọi pass (ok=true)', () => {
      const rootDir = path.resolve(__dirname, '..', '..');
      const duoSrc = fs.readFileSync(path.join(rootDir, 'src/screens/DuoLessonScreen.ts'), 'utf8');
      const langSrc = fs.readFileSync(path.join(rootDir, 'src/screens/LangLessonScreen.ts'), 'utf8');

      // Bắt chết lỗi cũ: [data-duo-speak-done] / [data-ls-spdone] từng gọi finishQuestion(true, ...) / finishQ(true, ...)
      const duoBlock = duoSrc.slice(duoSrc.indexOf("'[data-duo-speak-done]'"), duoSrc.indexOf("'[data-duo-speak-skip]'"));
      expect(duoBlock).toContain('ungraded: true');
      expect(duoBlock).not.toMatch(/finishQuestion\(\s*true/);

      const langBlock = langSrc.slice(langSrc.indexOf("'[data-ls-spdone]'"), langSrc.indexOf("'[data-ls-spskip]'"));
      expect(langBlock).toContain('ungraded: true');
      expect(langBlock).not.toMatch(/finishQ\(\s*true/);
    });
  });

  // =========================================================================
  // YL-009: Tone-identify KHÔNG ép thanh nhẹ (5) về Thanh 1
  // =========================================================================
  describe('YL-009 · Bài tone-identify giữ thanh nhẹ (neutral tone = 5), không ép thành Thanh 1', () => {
    it('từ mang thanh nhẹ (吗/呢/的/吧/了) có đáp án đúng là "5" (Thanh nhẹ), tuyệt đối không phải "1"', () => {
      const neutralWords: WordItem[] = [
        { id: 'w-ma', topicId: 1, hanzi: '吗', pinyin: 'ma', meaningVi: 'không? (trợ từ hỏi)', radical: '口', level: 1, examples: [] },
        { id: 'w-ne', topicId: 1, hanzi: '呢', pinyin: 'ne', meaningVi: 'thế còn...? (trợ từ)', radical: '口', level: 1, examples: [] },
        { id: 'w-de', topicId: 1, hanzi: '的', pinyin: 'de', meaningVi: 'của (trợ từ)', radical: '白', level: 1, examples: [] },
        { id: 'w-ba', topicId: 1, hanzi: '吧', pinyin: 'ba', meaningVi: 'nhé / đi (trợ từ)', radical: '口', level: 1, examples: [] },
        { id: 'w-le', topicId: 1, hanzi: '了', pinyin: 'le', meaningVi: 'rồi (trợ từ)', radical: '乙', level: 1, examples: [] },
      ];

      for (const w of neutralWords) {
        const q = buildToneIdentifyQuestion(w);
        expect(q.kind).toBe('tone-identify');
        expect(q.answer).toBe('5');
        expect(q.answer).not.toBe('1');
        expect(q.options?.some((o) => o.value === '5' && /nhẹ/i.test(o.label))).toBe(true);
        expect(q.explainVi).toMatch(/Thanh nhẹ/i);
        expect(q.explainVi).not.toMatch(/Thanh 1/);
      }

      // Kiểm tra 4 thanh chính vẫn chấm đúng
      const t1 = buildToneIdentifyQuestion({ id: 't1', topicId: 1, hanzi: '妈', pinyin: 'mā', meaningVi: 'mẹ', radical: '女', level: 1, examples: [] });
      const t2 = buildToneIdentifyQuestion({ id: 't2', topicId: 1, hanzi: '麻', pinyin: 'má', meaningVi: 'gai', radical: '麻', level: 1, examples: [] });
      const t3 = buildToneIdentifyQuestion({ id: 't3', topicId: 1, hanzi: '马', pinyin: 'mǎ', meaningVi: 'ngựa', radical: '马', level: 1, examples: [] });
      const t4 = buildToneIdentifyQuestion({ id: 't4', topicId: 1, hanzi: '骂', pinyin: 'mà', meaningVi: 'mắng', radical: '口', level: 1, examples: [] });
      expect([t1.answer, t2.answer, t3.answer, t4.answer]).toEqual(['1', '2', '3', '4']);
    });
  });

  // =========================================================================
  // YL-050: Hợp nhất về FSRS làm lịch ôn duy nhất
  // =========================================================================
  describe('YL-050 · FSRS là lịch ôn duy nhất (1 hằng số retention, mở đầu phiên Duo, mistakeBank gắn FSRS)', () => {
    it('chỉ có đúng 1 nguồn hằng số FSRS_RETENTION_CONFIG (0.90 lõi / 0.85 bổ trợ) trong toàn src/services/', () => {
      expect(FSRS_RETENTION_CONFIG.coreRequestRetention).toBe(0.9);
      expect(FSRS_RETENTION_CONFIG.supplementalRequestRetention).toBe(0.85);

      const servicesDir = path.resolve(__dirname);
      const tsFiles = fs.readdirSync(servicesDir).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'));
      const filesDefiningRetention: string[] = [];
      for (const file of tsFiles) {
        const content = fs.readFileSync(path.join(servicesDir, file), 'utf8');
        if (/request_retention/.test(content)) {
          filesDefiningRetention.push(file);
        }
      }
      expect(filesDefiningRetention).toEqual(['srsEngine.ts']);
    });

    it('một thẻ chỉ có DUY NHẤT 1 lịch ôn FSRS; lỗi sai và thẻ đến hạn xuất hiện ngay đầu phiên Duo chính', async () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date('2026-12-09T08:00:00.000Z'));

      // 1) Tạo thẻ lõi w-xie (đến hạn quá khứ) + ghi lỗi sai w-zaijian vào FSRS
      const dueCard = await addCardToSrs({
        itemId: 'w-xie',
        facet: 'vocab',
        hanzi: '谢谢',
        pinyin: 'xiè xie',
        meaningVi: 'cảm ơn',
        tags: ['topic-1'],
      });
      // Đẩy thẻ về quá hạn 2 ngày trước
      const db = await getDb();
      await db.put('cards', {
        ...dueCard,
        card: { ...dueCard.card, due: new Date('2026-12-07T08:00:00.000Z') },
      });

      // Ghi lỗi sai w-zaijian vào cả mistakeBank (view) & FSRS duy nhất (gắn tag 'mistake')
      recordMistake({ id: 'w-zaijian', hanzi: '再见', pinyin: 'zài jiàn', meaningVi: 'tạm biệt' });
      await recordMistakeInFsrs({
        itemId: 'w-zaijian',
        lang: 'zh',
        hanzi: '再见',
        pinyin: 'zài jiàn',
        meaningVi: 'tạm biệt',
        tags: ['topic-1'],
      });
      // Ghi sai lần 2 cùng item -> tuyệt đối KHÔNG tạo thẻ trùng lặp!
      await recordMistakeInFsrs({
        itemId: 'w-zaijian',
        lang: 'zh',
        hanzi: '再见',
        pinyin: 'zài jiàn',
        meaningVi: 'tạm biệt',
        tags: ['topic-1'],
      });

      // Thẻ bổ trợ (supplemental) dùng retention 0.85 từ đúng FSRS_RETENTION_CONFIG
      await addCardToSrs({
        itemId: 'w-supp-1',
        facet: 'vocab',
        hanzi: '客气',
        pinyin: 'kè qi',
        meaningVi: 'khách sáo',
        tags: ['supplemental'],
      });

      // Chứng minh mỗi itemId chỉ có ĐÚNG 1 lịch ôn FSRS duy nhất (matchingCardCount === 1)
      const schedMistake = await getCanonicalScheduleForItem('w-zaijian');
      expect(schedMistake).not.toBeNull();
      expect(schedMistake!.matchingCardCount).toBe(1);
      expect(schedMistake!.isMistakeTagged).toBe(true);
      expect(schedMistake!.requestRetention).toBe(0.9);

      const schedSupp = await getCanonicalScheduleForItem('w-supp-1');
      expect(schedSupp!.retentionTier).toBe('supplemental');
      expect(schedSupp!.requestRetention).toBe(0.85);

      // Hàng đợi thống nhất lấy ra cả thẻ 'mistake' (ưu tiên đầu) lẫn thẻ quá hạn FSRS
      const unifiedDue = await getUnifiedDueCardsForSession({
        lang: 'zh',
        limit: 3,
        excludeItemIds: new Set(['w-ni', 'w-hao', 'w-wo', 'w-ta']),
      });
      const dueIds = unifiedDue.map((c) => c.itemId);
      expect(dueIds[0]).toBe('w-zaijian');
      expect(dueIds).toContain('w-xie');

      // Bài 1 chữ (Bậc 1) khóa cứng độ dài: không kéo thẻ FSRS 2 chữ (再见/谢谢) vào bài chữ đơn
      const fsrsDueWords = mapFsrsCardsToWordItems(unifiedDue, SAMPLE_STAGE1_WORDS, 1);
      const oneCharSessionQs = buildScaffoldedDuoSession({
        topicId: 1,
        stage: 1,
        lessonWords: SAMPLE_STAGE1_WORDS.slice(0, 4),
        fsrsDueWords,
        maxFsrsDueOpening: 3,
        stagePool: SAMPLE_STAGE1_WORDS,
        allowedPool: SAMPLE_STAGE1_WORDS,
        seed: 77,
      });
      expect(oneCharSessionQs.some((q) => q.isFsrsDue)).toBe(false);

      // Phiên Duo chính cùng tầng 2 chữ mở đầu trực tiếp bằng các thẻ FSRS due này (không chỉ ở ReviewScreen!)
      const twoCharFocusWords: WordItem[] = [
        { id: 'w-nihao', topicId: 1, hanzi: '你好', pinyin: 'nǐ hǎo', meaningVi: 'xin chào', radical: '亻', level: 1, examples: [] },
        { id: 'w-laoshi', topicId: 1, hanzi: '老师', pinyin: 'lǎo shī', meaningVi: 'thầy cô', radical: '耂', level: 1, examples: [] },
        { id: 'w-dajia', topicId: 1, hanzi: '大家', pinyin: 'dà jiā', meaningVi: 'mọi người', radical: '大', level: 1, examples: [] },
        { id: 'w-gaoxing', topicId: 1, hanzi: '高兴', pinyin: 'gāo xìng', meaningVi: 'vui vẻ', radical: '高', level: 1, examples: [] },
      ];
      const sessionQs = buildScaffoldedDuoSession({
        topicId: 1,
        stage: 1,
        lessonWords: twoCharFocusWords,
        fsrsDueWords,
        maxFsrsDueOpening: 3,
        stagePool: [...SAMPLE_STAGE1_WORDS, ...twoCharFocusWords],
        allowedPool: [...SAMPLE_STAGE1_WORDS, ...twoCharFocusWords],
        seed: 77,
      });
      expect(sessionQs[0].isFsrsDue).toBe(true);
      expect(sessionQs[0].sourceWord?.id).toBe('w-zaijian');
      expect(sessionQs.some((q) => q.isFsrsDue && q.sourceWord?.id === 'w-xie')).toBe(true);

      // Ôn lại sau khi đã xem đáp án (seenAnswerRetry) KHÔNG được gỡ tag 'mistake'
      const skippedResolve = await resolveMistakeInFsrs('w-zaijian', true, { seenAnswerRetry: true });
      expect(skippedResolve.skipped).toBe(true);
      expect(skippedResolve.resolved).toBe(false);
      expect((await getCanonicalScheduleForItem('w-zaijian'))!.isMistakeTagged).toBe(true);

      // Ôn đạt thật qua FSRS -> cập nhật chính thẻ FSRS duy nhất (không tạo thẻ thứ 2)
      // FSRS Learning/Relearning có thể cần 1–2 lần Good mới sang State.Review với due > now
      let resolvedFlag = false;
      for (let i = 0; i < 4 && !resolvedFlag; i++) {
        vi.setSystemTime(new Date(Date.now() + 15 * 60_000));
        const res = await resolveMistakeInFsrs('w-zaijian', true);
        resolvedFlag = res.resolved;
      }
      expect(resolvedFlag).toBe(true);
      const afterResolve = await getCanonicalScheduleForItem('w-zaijian');
      expect(afterResolve!.matchingCardCount).toBe(1);
      expect(afterResolve!.isMistakeTagged).toBe(false);
      // View mistakeBank tự động đồng bộ gỡ mục đã hết hạn trên FSRS
      expect(listMistakes().some((m) => m.id === 'w-zaijian')).toBe(false);
      // Tổng số thẻ mang itemId 'w-zaijian' trên toàn DB vẫn là 1
      expect((await getAllCards()).filter((c) => c.itemId === 'w-zaijian').length).toBe(1);
    });
  });
});
