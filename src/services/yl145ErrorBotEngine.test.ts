import { beforeEach, describe, expect, it } from 'vitest';
import type { LangVocabItem } from '../data/lang/langTypes';
import type { WordItem } from '../types/curriculum';
import {
  appendAttemptEvent,
  buildSessionDiagnosticSummary,
  buildTargetedDiagnosticDrill,
  clearAttemptLogsForScope,
  listAttemptEventsForScope,
  MAX_SESSION_SUMMARY_WEAKNESSES,
} from './attemptLogService';
import { compactOldAttemptLogs } from './attemptLogCompactor';
import { clearAllDbStores, resetDbHandle } from './db';
import {
  classifyAttemptErrorCode,
  classifyCrossSkillByWordId,
  DIAG_CODE_TEMPLATES,
  evaluateWeaknessConfirmation,
  isConfirmedWeakness,
} from './errorClassifier';
import { resetStorageDiagnosticsForTests, setActiveAccountScope } from './storageGuard';
import { invalidateBrainCache, resetBrainStoreForTests } from './yubaoBrain';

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

const TAUGHT_ZH_WORDS: WordItem[] = [
  {
    id: 'zh_w1',
    hanzi: '买',
    pinyin: 'mǎi',
    meaningVi: 'mua',
    radical: '乙',
    level: 1,
    examples: [{ hanzi: '买东西', pinyin: 'mǎi dōngxi', vi: 'mua đồ' }],
  },
  {
    id: 'zh_w2',
    hanzi: '卖',
    pinyin: 'mài',
    meaningVi: 'bán',
    radical: '十',
    level: 1,
    examples: [{ hanzi: '卖水果', pinyin: 'mài shuǐguǒ', vi: 'bán trái cây' }],
  },
  {
    id: 'zh_w3',
    hanzi: '你好',
    pinyin: 'nǐ hǎo',
    meaningVi: 'xin chào',
    radical: '亻',
    level: 1,
    examples: [{ hanzi: '你好吗', pinyin: 'nǐ hǎo ma', vi: 'bạn khoẻ không' }],
  },
  {
    id: 'zh_w4',
    hanzi: '大',
    pinyin: 'dà',
    meaningVi: 'to, lớn',
    radical: '大',
    level: 1,
    examples: [{ hanzi: '很大', pinyin: 'hěn dà', vi: 'rất to' }],
  },
  {
    id: 'zh_w5',
    hanzi: '太',
    pinyin: 'tài',
    meaningVi: 'quá, lắm',
    radical: '大',
    level: 1,
    examples: [{ hanzi: '太好了', pinyin: 'tài hǎo le', vi: 'tốt quá rồi' }],
  },
  {
    id: 'zh_w6',
    hanzi: '不是',
    pinyin: 'bù shì',
    meaningVi: 'không phải',
    radical: '一',
    level: 1,
    examples: [{ hanzi: '不是我', pinyin: 'bù shì wǒ', vi: 'không phải tôi' }],
  },
];

const TAUGHT_EN_WORDS: LangVocabItem[] = [
  {
    id: 'en_w1',
    unitId: 1,
    text: 'hello',
    phonetic: '/həˈloʊ/',
    meaningVi: 'xin chào',
    example: { target: 'Hello everyone', vi: 'Xin chào mọi người' },
  },
  {
    id: 'en_w2',
    unitId: 1,
    text: 'morning',
    phonetic: '/ˈmɔːrnɪŋ/',
    meaningVi: 'buổi sáng',
    example: { target: 'Good morning', vi: 'Chào buổi sáng' },
  },
  {
    id: 'en_w3',
    unitId: 1,
    text: 'water',
    phonetic: '/ˈwɔːtər/',
    meaningVi: 'nước uống',
    example: { target: 'Drink water', vi: 'Uống nước' },
  },
  {
    id: 'en_w4',
    unitId: 1,
    text: 'coffee',
    phonetic: '/ˈkɔːfi/',
    meaningVi: 'cà phê',
    example: { target: 'Hot coffee', vi: 'Cà phê nóng' },
  },
  {
    id: 'en_w5',
    unitId: 1,
    text: 'friend',
    phonetic: '/frend/',
    meaningVi: 'người bạn',
    example: { target: 'My friend', vi: 'Bạn của tôi' },
  },
];

describe('YL-145: Bot lỗi GĐ1 — attemptLog + phân loại 4 tầng + tổng kết sau buổi học + drill 100% taught_set', () => {
  beforeEach(async () => {
    installMemoryLocalStorage();
    resetStorageDiagnosticsForTests();
    setActiveAccountScope('bot_learner_1');
    resetDbHandle();
    await clearAllDbStores();
    invalidateBrainCache();
    resetBrainStoreForTests();
  });

  it('Tiêu chí 1 (SPEC-BOT-LOI): ghi đủ 12 sự kiện Duo (ZH) + 10 sự kiện Lang (EN) với sessionId, predictedP, diagTag, diagCode, untaught, seenAnswerRetry', async () => {
    const baseTs = Date.UTC(2026, 11, 9, 10, 0, 0);

    for (let i = 0; i < 12; i++) {
      await appendAttemptEvent({
        sessionId: 'duo_sess_1',
        lang: 'zh',
        itemId: `zh_item_${i + 1}`,
        wordId: TAUGHT_ZH_WORDS[i % TAUGHT_ZH_WORDS.length].id,
        kind: i % 2 === 0 ? 'tone-pair' : 'meaning-to-hanzi',
        chosen: i % 3 === 0 ? 'mài' : 'mǎi',
        expected: 'mǎi',
        correct: i % 3 !== 0,
        responseMs: 1400 + i * 50,
        diagTag: i % 2 === 0 ? 'tone-only' : 'lookalike-char',
        detail: i % 2 === 0 ? '3->2' : undefined,
        untaught: false,
        seenAnswerRetry: false,
        promptPreview: '买东西',
        ts: baseTs + i * 4000,
      });
    }

    for (let i = 0; i < 10; i++) {
      await appendAttemptEvent({
        sessionId: 'lang_sess_1',
        lang: 'en',
        itemId: `en_item_${i + 1}`,
        wordId: TAUGHT_EN_WORDS[i % TAUGHT_EN_WORDS.length].id,
        kind: i % 2 === 0 ? 'listen-target' : 'meaning-to-target',
        chosen: i % 4 === 0 ? 'coffee' : 'water',
        expected: 'water',
        correct: i % 4 !== 0,
        responseMs: 1200 + i * 60,
        diagTag: 'same-topic',
        untaught: false,
        seenAnswerRetry: false,
        promptPreview: 'Drink water',
        ts: baseTs + 100_000 + i * 3000,
      });
    }

    const zhEvents = await listAttemptEventsForScope({ lang: 'zh', sessionId: 'duo_sess_1' });
    const enEvents = await listAttemptEventsForScope({ lang: 'en', sessionId: 'lang_sess_1' });
    const allEvents = await listAttemptEventsForScope();

    expect(zhEvents.length).toBe(12);
    expect(enEvents.length).toBe(10);
    expect(allEvents.length).toBe(22);

    for (const ev of allEvents) {
      expect(ev.sessionId).toBeTruthy();
      expect(typeof ev.predictedP).toBe('number');
      expect(ev.predictedP).toBeGreaterThan(0);
      expect(ev.predictedP).toBeLessThan(1);
      expect(ev.diagTag).toBeTruthy();
      expect(ev.diagCode?.split('.').length).toBe(4);
      expect(typeof ev.untaught).toBe('boolean');
      expect(typeof ev.seenAnswerRetry).toBe('boolean');
    }

    // Cô lập phạm vi tài khoản (DT2-075): đổi uid khác không thấy dữ kiện của user trước
    setActiveAccountScope('bot_learner_2');
    const otherUserEvents = await listAttemptEventsForScope();
    expect(otherUserEvents.length).toBe(0);

    setActiveAccountScope('bot_learner_1');
    expect((await clearAttemptLogsForScope())).toBe(22);
  });

  it('Tiêu chí 2 (SPEC-BOT-LOI): bất biến sạch — 5 sai untaught + 5 sai seenAnswerRetry + 3 sai flaggedContent tạo ĐÚNG 0 điểm yếu', async () => {
    const baseTs = Date.UTC(2026, 11, 9, 11, 0, 0);
    const events = [];

    for (let i = 0; i < 5; i++) {
      events.push(
        await appendAttemptEvent({
          sessionId: `sess_dirty_${i}`,
          lang: 'zh',
          itemId: `untaught_${i}`,
          wordId: 'zh_untaught_x',
          kind: 'listen-hanzi',
          chosen: '卖',
          expected: '买',
          correct: false,
          diagTag: 'untaught-distractor',
          untaught: true,
          seenAnswerRetry: false,
          ts: baseTs + i * 3_600_000,
        }),
      );
    }

    for (let i = 0; i < 5; i++) {
      events.push(
        await appendAttemptEvent({
          sessionId: `sess_retry_${i}`,
          lang: 'zh',
          itemId: `retry_${i}`,
          wordId: 'zh_w1',
          kind: 'tone-pair',
          chosen: 'mài',
          expected: 'mǎi',
          correct: false,
          diagTag: 'tone-only',
          detail: '3->2',
          untaught: false,
          seenAnswerRetry: true,
          ts: baseTs + (i + 10) * 3_600_000,
        }),
      );
    }

    for (let i = 0; i < 3; i++) {
      events.push(
        await appendAttemptEvent({
          sessionId: `sess_flagged_${i}`,
          lang: 'zh',
          itemId: 'flagged_item_99',
          wordId: 'zh_w2',
          kind: 'meaning-to-hanzi',
          chosen: '太',
          expected: '大',
          correct: false,
          diagTag: 'lookalike-char',
          flaggedContent: true,
          ts: baseTs + (i + 20) * 3_600_000,
        }),
      );
    }

    expect(isConfirmedWeakness(events)).toBe(false);
    const summary = buildSessionDiagnosticSummary(events);
    expect(summary.weaknesses.length).toBe(0);
    expect(summary.recommendedDrillCode).toBeNull();
    expect(summary.systemLeakageCount).toBe(5);
    expect(summary.seenAnswerRetryCount).toBe(5);
  });

  it('Tiêu chí 3 (SPEC-BOT-LOI): chẩn đoán chéo kỹ năng (sai nghe đúng đọc -> listen.decode) + ngưỡng 3 lần / 2 buổi cách >30p / >=40%', async () => {
    const t0 = Date.UTC(2026, 11, 9, 8, 0, 0);

    // (a) Chéo kỹ năng: cùng wordId `zh_w1` — sai listen + đúng read -> zh.listen.decode.audio
    const listenWrong = await appendAttemptEvent({
      sessionId: 's_cross_1',
      lang: 'zh',
      itemId: 'item_listen_w1',
      wordId: 'zh_w1',
      kind: 'listen-meaning',
      chosen: 'bán',
      expected: 'mua',
      correct: false,
      diagTag: 'antonym',
      ts: t0,
    });
    const readRight = await appendAttemptEvent({
      sessionId: 's_cross_1',
      lang: 'zh',
      itemId: 'item_read_w1',
      wordId: 'zh_w1',
      kind: 'meaning-to-hanzi',
      chosen: '买',
      expected: '买',
      correct: true,
      ts: t0 + 10_000,
    });
    const crossResults = classifyCrossSkillByWordId([listenWrong, readRight], { nowMs: t0 + 20_000 });
    expect(crossResults.some((c) => c.wordId === 'zh_w1' && c.diagCode.includes('.listen.decode.'))).toBe(true);

    // (b) Sai 3 lần cùng diagCode trong CÙNG 1 buổi (chỉ 1 session) -> CHƯA xác nhận yếu!
    const sameSession3 = [];
    for (let i = 0; i < 3; i++) {
      sameSession3.push(
        await appendAttemptEvent({
          sessionId: 'sess_single',
          lang: 'zh',
          itemId: `t_${i}`,
          wordId: 'zh_w1',
          kind: 'tone-pair',
          chosen: 'mài',
          expected: 'mǎi',
          correct: false,
          diagTag: 'tone-only',
          detail: '3->2',
          ts: t0 + i * 60_000,
        }),
      );
    }
    const evalSingle = evaluateWeaknessConfirmation(sameSession3);
    expect(evalSingle.wrongCount).toBe(3);
    expect(evalSingle.distinctWrongSessions).toBe(1);
    expect(evalSingle.confirmed).toBe(false);

    // (c) Buổi thứ 2 cách > 30 phút (45 phút sau) với tỉ lệ sai >= 40% -> XÁC NHẬN điểm yếu thật!
    const secondSessionWrong = await appendAttemptEvent({
      sessionId: 'sess_second',
      lang: 'zh',
      itemId: 't_4',
      wordId: 'zh_w1',
      kind: 'tone-pair',
      chosen: 'mài',
      expected: 'mǎi',
      correct: false,
      diagTag: 'tone-only',
      detail: '3->2',
      ts: t0 + 45 * 60_000,
    });
    const evalTwoSessions = evaluateWeaknessConfirmation([...sameSession3.slice(0, 2), secondSessionWrong]);
    expect(evalTwoSessions.wrongCount).toBe(3);
    expect(evalTwoSessions.distinctWrongSessions).toBe(2);
    expect(evalTwoSessions.wrongRate).toBeGreaterThanOrEqual(0.4);
    expect(evalTwoSessions.confirmed).toBe(true);
  });

  it('Tiêu chí 4 & D-03 / D-04: gieo 6 mã lỗi vượt ngưỡng -> summary trần cứng <= 3 điểm + ví dụ thật + cấm ASR suy mã thanh điệu + drill 5 câu 100% taught_set', async () => {
    const t0 = Date.UTC(2026, 11, 9, 9, 0, 0);
    const sixCodes: Array<{ kind: string; diagTag: string; detail?: string; prompt: string; chosen: string; expected: string }> = [
      { kind: 'tone-pair', diagTag: 'tone-only', detail: '3->2', prompt: '买东西', chosen: 'mài', expected: 'mǎi' },
      { kind: 'listen-hanzi', diagTag: 'initial-only', detail: 'zh-ch', prompt: '知道', chosen: 'chīdào', expected: 'zhīdào' },
      { kind: 'listen-hanzi', diagTag: 'final-only', detail: 'an-ang', prompt: '饭馆', chosen: 'fàng', expected: 'fàn' },
      { kind: 'meaning-to-hanzi', diagTag: 'lookalike-char', prompt: '很大', chosen: '太', expected: '大' },
      { kind: 'meaning-to-hanzi', diagTag: 'near-synonym', prompt: '想/要', chosen: '要', expected: '想' },
      { kind: 'word-bank', diagTag: 'grammar-form', detail: 'de', prompt: '我的书', chosen: '我书的', expected: '我的书' },
    ];

    const historyEvents = [];
    const sessionEvents = [];

    for (let c = 0; c < sixCodes.length; c++) {
      const cfg = sixCodes[c];
      // Lịch sử buổi trước (hôm qua): 2 lần sai mỗi mã
      for (let k = 0; k < 2; k++) {
        historyEvents.push(
          await appendAttemptEvent({
            sessionId: 'sess_yesterday',
            lang: 'zh',
            itemId: `hist_${c}_${k}`,
            wordId: TAUGHT_ZH_WORDS[c % TAUGHT_ZH_WORDS.length].id,
            kind: cfg.kind,
            chosen: cfg.chosen,
            expected: cfg.expected,
            correct: false,
            diagTag: cfg.diagTag,
            detail: cfg.detail,
            promptPreview: cfg.prompt,
            ts: t0 - 86_400_000 + (c * 10 + k) * 5000,
          }),
        );
      }
      // Buổi hiện tại: 2 lần sai mỗi mã -> cả 6 mã đều đạt ngưỡng xác nhận!
      for (let k = 0; k < 2; k++) {
        sessionEvents.push(
          await appendAttemptEvent({
            sessionId: 'sess_today',
            lang: 'zh',
            itemId: `today_${c}_${k}`,
            wordId: TAUGHT_ZH_WORDS[c % TAUGHT_ZH_WORDS.length].id,
            kind: cfg.kind,
            chosen: cfg.chosen,
            expected: cfg.expected,
            correct: false,
            responseMs: cfg.kind.startsWith('listen') || cfg.kind === 'tone-pair' ? 500 : 1800,
            diagTag: cfg.diagTag,
            detail: cfg.detail,
            promptPreview: cfg.prompt,
            ts: t0 + (c * 10 + k) * 5000,
          }),
        );
      }
    }

    // D-04: Bơm sự kiện nói qua Web Speech ASR (low-asr-unverified) cố gắn diagTag='tone-only'
    const asrSpeakEvent = await appendAttemptEvent({
      sessionId: 'sess_today',
      lang: 'zh',
      itemId: 'speak_asr_1',
      wordId: 'zh_w3',
      kind: 'quick-speak',
      chosen: 'ni hao',
      expected: 'nǐ hǎo',
      correct: false,
      diagTag: 'tone-only',
      detail: '3->2',
      confidenceTier: 'low-asr-unverified',
      ts: t0 + 999_000,
    });
    expect(asrSpeakEvent.diagCode).toBe('zh.speak.asr.raw-mismatch');
    expect(asrSpeakEvent.diagCode).not.toContain('.tone.');
    expect(
      classifyAttemptErrorCode({
        lang: 'zh',
        kind: 'quick-speak',
        skill: 'speak',
        diagCode: 'zh.speak.tone.3->2',
        confidenceTier: 'low-asr-unverified',
      }),
    ).toBe('zh.speak.asr.raw-mismatch');

    const summary = buildSessionDiagnosticSummary([...sessionEvents, asrSpeakEvent], historyEvents);
    expect(summary.weaknesses.length).toBeLessThanOrEqual(MAX_SESSION_SUMMARY_WEAKNESSES);
    expect(summary.weaknesses.length).toBe(3);

    // Mỗi thẻ đều có ví dụ thật từ chính phiên và câu mẹo cố định <= 25 từ
    for (const w of summary.weaknesses) {
      expect(w.confirmed).toBe(true);
      expect(w.example.promptPreview.length).toBeGreaterThan(0);
      expect(w.example.summaryVi).toContain(w.example.chosen);
      expect(w.example.summaryVi).toContain(w.example.expected);
      expect(w.tipVi.split(/\s+/).length).toBeLessThanOrEqual(25);
    }

    // Mọi mẫu câu cố định trong DIAG_CODE_TEMPLATES đều giữ <= 25 từ
    for (const tpl of Object.values(DIAG_CODE_TEMPLATES)) {
      expect(tpl.tipVi.split(/\s+/).length).toBeLessThanOrEqual(25);
    }

    // Lưu ý hành vi: >= 3 lần nghe sai với responseMs < 900ms
    expect(summary.behaviorHints.some((h) => h.code === 'fast-listen-tap')).toBe(true);

    // Drill đích danh: sinh đủ 5 câu và 100% nằm trong TAUGHT_ZH_WORDS (0% leakage!)
    const taughtIds = new Set(TAUGHT_ZH_WORDS.map((w) => w.id));
    const drill = buildTargetedDiagnosticDrill({
      lang: 'zh',
      targetDiagCode: summary.recommendedDrillCode!,
      taughtZhWords: TAUGHT_ZH_WORDS,
      questionCount: 5,
    });
    expect(drill.length).toBe(5);
    for (const q of drill) {
      expect(q.verifiedInTaughtSet).toBe(true);
      expect(taughtIds.has(q.targetWordId)).toBe(true);
      expect(q.options.length).toBeGreaterThanOrEqual(2);
      for (const opt of q.options) {
        expect(taughtIds.has(opt.wordId)).toBe(true);
      }
      for (const dId of q.distractorWordIds) {
        expect(taughtIds.has(dId)).toBe(true);
      }
    }
  });

  it('Hồi quy YL-145 (dayKey backdate): sự kiện gieo ts quá khứ đóng đúng dayKey quá khứ, tách buổi chuẩn và gom đúng monthKey khi nén (YL-146)', async () => {
    const june15Ts = Date.UTC(2026, 5, 15, 9, 0, 0); // 2026-06-15
    const june18Ts = Date.UTC(2026, 5, 18, 14, 30, 0); // 2026-06-18
    const aug05Ts = Date.UTC(2026, 7, 5, 10, 0, 0); // 2026-08-05
    const nowDec09Ts = Date.UTC(2026, 11, 9, 12, 0, 0); // 2026-12-09 (> 90 ngày sau cả 3 mốc)

    const ev1 = await appendAttemptEvent({
      sessionId: 'sess_backdate_1',
      lang: 'zh',
      itemId: 'zh_bd_1',
      wordId: 'zh_w1',
      kind: 'tone-pair',
      chosen: 'mài',
      expected: 'mǎi',
      correct: false,
      diagTag: 'tone-only',
      detail: '3->4',
      ts: june15Ts,
    });
    const ev2 = await appendAttemptEvent({
      sessionId: 'sess_backdate_1',
      lang: 'zh',
      itemId: 'zh_bd_2',
      wordId: 'zh_w1',
      kind: 'tone-pair',
      chosen: 'mài',
      expected: 'mǎi',
      correct: false,
      diagTag: 'tone-only',
      detail: '3->4',
      ts: june15Ts + 15_000,
    });
    const ev3 = await appendAttemptEvent({
      sessionId: 'sess_backdate_2',
      lang: 'zh',
      itemId: 'zh_bd_3',
      wordId: 'zh_w2',
      kind: 'tone-pair',
      chosen: 'mài',
      expected: 'mǎi',
      correct: false,
      diagTag: 'tone-only',
      detail: '3->4',
      ts: june18Ts,
    });
    const ev4 = await appendAttemptEvent({
      sessionId: 'sess_backdate_3',
      lang: 'zh',
      itemId: 'zh_bd_4',
      wordId: 'zh_w2',
      kind: 'tone-pair',
      chosen: 'mǎi',
      expected: 'mài',
      correct: true,
      diagTag: 'tone-only',
      detail: '3->4',
      ts: aug05Ts,
    });

    // Bắt lỗi cũ: trước vá, getTrustedIsoDate(new Date(ts)) bỏ qua đối số -> đóng dấu ngày hiện tại
    expect(ev1.dayKey).toBe('2026-06-15');
    expect(ev2.dayKey).toBe('2026-06-15');
    expect(ev3.dayKey).toBe('2026-06-18');
    expect(ev4.dayKey).toBe('2026-08-05');

    // Phân buổi & xác nhận điểm yếu dựa trên sự kiện backdate (3 sai qua 2 buổi khác ngày)
    const evalRes = evaluateWeaknessConfirmation([ev1, ev2, ev3, ev4], 'zh.listen.tone.3->4');
    expect(evalRes.confirmed).toBe(true);
    expect(evalRes.distinctWrongSessions).toBe(2);

    // Ca sắc bén bắt lỗi cũ: 2 buổi chỉ cách nhau 10 phút (<30p) nhưng vắt qua 00:00 UTC (2026-06-15 vs 2026-06-16)
    // Nếu dayKey bị đóng dấu ngày hiện tại (bug cũ), cả 2 đều trùng dayKey nên distinctWrongSessions bị tụt còn 1!
    const lateJune15 = await appendAttemptEvent({
      sessionId: 'sess_midnight_a',
      lang: 'zh',
      itemId: 'zh_mid_1',
      wordId: 'zh_w1',
      kind: 'tone-pair',
      chosen: 'mài',
      expected: 'mǎi',
      correct: false,
      diagTag: 'tone-only',
      detail: '3->2',
      ts: Date.UTC(2026, 5, 15, 23, 55, 0),
    });
    const earlyJune16 = await appendAttemptEvent({
      sessionId: 'sess_midnight_b',
      lang: 'zh',
      itemId: 'zh_mid_2',
      wordId: 'zh_w1',
      kind: 'tone-pair',
      chosen: 'mài',
      expected: 'mǎi',
      correct: false,
      diagTag: 'tone-only',
      detail: '3->2',
      ts: Date.UTC(2026, 5, 16, 0, 5, 0),
    });
    const earlyJune16b = await appendAttemptEvent({
      sessionId: 'sess_midnight_b',
      lang: 'zh',
      itemId: 'zh_mid_3',
      wordId: 'zh_w1',
      kind: 'tone-pair',
      chosen: 'mài',
      expected: 'mǎi',
      correct: false,
      diagTag: 'tone-only',
      detail: '3->2',
      ts: Date.UTC(2026, 5, 16, 0, 6, 0),
    });
    expect(lateJune15.dayKey).toBe('2026-06-15');
    expect(earlyJune16.dayKey).toBe('2026-06-16');
    const midnightEval = evaluateWeaknessConfirmation([lateJune15, earlyJune16, earlyJune16b], 'zh.listen.tone.3->2');
    expect(midnightEval.distinctWrongSessions).toBe(2);
    expect(midnightEval.confirmed).toBe(true);

    // Nén 90 ngày phải gom đúng monthKey quá khứ ('2026-06' và '2026-08'), KHÔNG dồn vào tháng hiện tại
    const compactRes = await compactOldAttemptLogs({ nowMs: nowDec09Ts });
    expect(compactRes.compactedCount).toBe(7);
    const months = Array.from(new Set(compactRes.monthlyRollups.map((r) => r.monthKey))).sort();
    expect(months).toEqual(['2026-06', '2026-08']);
    const juneTone34 = compactRes.monthlyRollups.find((r) => r.monthKey === '2026-06' && r.diagCode === 'zh.listen.tone.3->4')!;
    const juneTone32 = compactRes.monthlyRollups.find((r) => r.monthKey === '2026-06' && r.diagCode === 'zh.listen.tone.3->2')!;
    const augRollup = compactRes.monthlyRollups.find((r) => r.monthKey === '2026-08')!;
    expect(juneTone34.wrong).toBe(3);
    expect(juneTone34.attempts).toBe(3);
    expect(juneTone32.wrong).toBe(3);
    expect(augRollup.attempts).toBe(1);
    expect(augRollup.wrong).toBe(0);
  });
});
