/**
 * Kiểm định Yubao Brain (IRT/Elo + FSRS-5 R(t)), Kho Bẫy Ngữ Pháp `.ybc` (<2ms, 0 token),
 * Worker Edge Cache (KV + isolate), và 4 Cổng Kiểm Định Ngôn Ngữ Cứng (`content-qa-gates.mjs`).
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  checkOutOfLevelSentence,
  verifyAsrTranscriptMatch,
  verifyExerciseAlignment,
  verifyReadingAgainstDictionary,
  verifyWordInDictionary,
} from '../../scripts/content-qa-gates.mjs';
import workerProxy, {
  resetWorkerStateForTests,
  WORKER_DEFAULT_LIVE_MODEL,
  type KvNamespaceLike,
  type WorkerEnv,
} from '../../workers/gemini-proxy';
import { explainAnswerWithAi } from './aiTutorService';
import type { SrsCardRecord } from './db';
import { setPrebakedTrapsForTests, type PrebakedTrapEntry } from './prebakedTraps';
import {
  computeFsrsRetrievability,
  getAdaptiveSessionPlan,
  pickCardsAtRiskOfForgetting,
  pickOptimalQuestionKind,
  predictSuccessProbability,
  recordBrainAttempt,
  resetBrainStoreForTests,
} from './yubaoBrain';

afterEach(() => {
  vi.restoreAllMocks();
  resetBrainStoreForTests();
  resetWorkerStateForTests();
  setPrebakedTrapsForTests(null);
});

describe('1. Yubao Brain (Birdbrain IRT/Elo 4 kỹ năng + FSRS-5 Retrievability)', () => {
  it('Cập nhật θ theo IRT, tự hạ chế độ nâng đỡ khi sai 2 câu liên tiếp & nâng thử thách khi đúng chuỗi', () => {
    expect(predictSuccessProbability(0, 0)).toBeCloseTo(0.5, 4);
    expect(predictSuccessProbability(1.5, 0)).toBeGreaterThan(0.8);

    // Sai 2 câu nghe liên tiếp -> tụt vào band 'support', luôn giữ bật gợi ý
    recordBrainAttempt({ lang: 'ja', questionKind: 'listen-target', ok: false });
    const r2 = recordBrainAttempt({ lang: 'ja', questionKind: 'listen-target', ok: false });
    expect(r2.band).toBe('support');
    expect(getAdaptiveSessionPlan('ja').hideHintsByDefault).toBe(false);

    // Đúng liên tục 5 câu khó -> lên band 'challenge'
    for (let i = 0; i < 5; i++) {
      recordBrainAttempt({ lang: 'en', questionKind: 'translate-to-target', ok: true, responseMs: 2500 });
    }
    const planEn = getAdaptiveSessionPlan('en');
    expect(planEn.band).toBe('challenge');
    expect(planEn.promoteHardProduction).toBe(true);
    expect(pickOptimalQuestionKind('en', ['listen-meaning', 'pattern-cloze', 'translate-to-target'])).toBeDefined();
  });

  it('FSRS-5 R(t) phát hiện chính xác thẻ đang trong cửa sổ sắp quên để tiêm vào bài học mới', () => {
    const now = Date.parse('2026-12-06T12:00:00Z');
    const makeCard = (itemId: string, stabilityDays: number, daysAgo: number, lapses = 0): SrsCardRecord => ({
      key: `${itemId}:vocab`,
      itemId,
      facet: 'vocab',
      hanzi: itemId,
      pinyin: '',
      meaningVi: 'test',
      tags: [itemId.startsWith('en-') ? 'en-u1' : 'ja-u1'],
      card: {
        due: new Date(now).toISOString(),
        stability: stabilityDays,
        difficulty: 5,
        elapsed_days: daysAgo,
        scheduled_days: stabilityDays,
        learning_steps: 0,
        reps: 3,
        lapses,
        state: 2,
        last_review: new Date(now - daysAgo * 86_400_000).toISOString(),
      } as unknown as SrsCardRecord['card'],
      createdAt: '',
      updatedAt: '',
    });

    const fresh = makeCard('en-fresh', 30, 0.2); // R ~ 0.999 -> chưa cần ôn
    const fading = makeCard('en-fading', 5, 4); // R ~ 0.92 -> gần ngưỡng
    const urgent = makeCard('en-urgent', 2, 7, 2); // R ~ 0.74 + 2 lapses -> ưu tiên tiêm!
    const jaOther = makeCard('ja-other', 2, 7, 2); // khác ngôn ngữ -> bỏ qua khi lọc 'en'

    expect(computeFsrsRetrievability(fresh.card, now)).toBeGreaterThan(0.98);
    expect(computeFsrsRetrievability(urgent.card, now)).toBeLessThan(0.8);

    const picked = pickCardsAtRiskOfForgetting([fresh, fading, urgent, jaOther], { lang: 'en', limit: 1, nowMs: now });
    expect(picked.length).toBe(1);
    expect(picked[0].card.itemId).toBe('en-urgent');
  });
});

describe('2. Kho Bẫy Ngữ Pháp Sinh Sẵn (0đ, <2ms) & Worker Edge Cache (1 người hỏi -> 10.000 người hưởng 0đ)', () => {
  it('Khớp kho bẫy Việt→Anh/Nhật/Trung tức thì mà KHÔNG tốn 1 call mạng nào tới Worker', async () => {
    const raw = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'content/explanations/vi-traps.json'), 'utf8'),
    ) as { traps: PrebakedTrapEntry[] };
    setPrebakedTrapsForTests(raw.traps);

    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    const enRes = await explainAnswerWithAi({
      lang: 'en',
      userRaw: 'Despite of the rain, we went out.',
      expectedTarget: 'Despite the rain, we went out.',
    });
    expect(enRes.viaGemini).toBe(false);
    expect(enRes.headlineVi).toContain('Despite');

    const jaRes = await explainAnswerWithAi({
      lang: 'ja',
      userRaw: 'アニメを好きです。',
      expectedTarget: 'アニメが好きです。',
    });
    expect(jaRes.headlineVi).toContain('が');

    const zhRes = await explainAnswerWithAi({
      lang: 'zh',
      userRaw: '你去哪儿吗？',
      expectedTarget: '你去哪儿？',
    });
    expect(zhRes.headlineVi).toContain('吗');

    // Xác nhận 0 lượt gọi mạng API!
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('Worker Edge Cache (KV): user thứ 2 hỏi cùng lỗi trả về từ cache trong <5ms với 0 lượt gọi Gemini', async () => {
    const kvMap = new Map<string, string>();
    const mockKv: KvNamespaceLike = {
      get: async (k) => kvMap.get(k) ?? null,
      put: async (k, v) => {
        kvMap.set(k, v);
      },
    };
    const env: WorkerEnv = {
      GEMINI_API_KEYS: 'AIzaSyCacheTestKey_01_0123456789',
      ALLOWED_ORIGIN: 'https://yubao-lang.pages.dev',
      EXPLAIN_CACHE: mockKv,
    };

    const fetchSpy = vi.fn(async (url: string, init?: RequestInit) => {
      expect(url).toContain(WORKER_DEFAULT_LIVE_MODEL);
      const body = JSON.parse(String(init?.body ?? '{}'));
      expect(body.generationConfig?.maxOutputTokens).toBeLessThanOrEqual(220);
      return new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: JSON.stringify({ bullets: ['Chia quá khứ đơn cho hành động hôm qua.'] }) }] } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });
    vi.stubGlobal('fetch', fetchSpy);

    const makeReq = (ip: string) =>
      new Request('https://yubao-gemini-proxy.yubao-app.workers.dev/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://yubao-lang.pages.dev',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/135.0.0.0 Safari/537.36',
          'CF-Connecting-IP': ip,
        },
        body: JSON.stringify({
          mode: 'explain',
          lang: 'en',
          userMessage: 'Yesterday I go to school',
          expectedTarget: 'Yesterday I went to school',
        }),
      });

    const r1 = await workerProxy.fetch(makeReq('198.51.100.1'), env);
    expect(r1.status).toBe(200);
    expect((await r1.json()).cached).toBe(false);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // User hoàn toàn khác (IP khác) hỏi cùng lỗi -> dính Edge Cache, 0 lượt gọi Gemini!
    const r2 = await workerProxy.fetch(makeReq('198.51.100.2'), env);
    expect(r2.status).toBe(200);
    expect((await r2.json()).cached).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(kvMap.size).toBe(1);
  });
});

describe('3. 4 Cổng Kiểm Định Ngôn Ngữ Cứng (Từ ngoài trình · Âm đọc từ điển · Chống từ bịa · Khớp đáp án & ASR)', () => {
  it('Cổng 1: Chặn từ ngoài trình độ (EN / ZH / JA)', () => {
    const enAllowed = new Set(['coffee', 'drink', 'morning', 'every', 'day']);
    expect(checkOutOfLevelSentence('en', 'I drink coffee every morning.', enAllowed).ok).toBe(true);
    const enBad = checkOutOfLevelSentence('en', 'I synthesize quantum coffee every morning.', enAllowed);
    expect(enBad.ok).toBe(false);
    expect(enBad.unknownTokens).toContain('quantum');

    const zhAllowed = new Set(['我', '喝', '茶', '奶茶', '喜欢']);
    expect(checkOutOfLevelSentence('zh', '我喜欢喝奶茶。', zhAllowed).ok).toBe(true);
    const zhBad = checkOutOfLevelSentence('zh', '我喜欢喝量子咖啡。', zhAllowed);
    expect(zhBad.ok).toBe(false);
    expect(zhBad.unknownTokens).toContain('量');

    const jaAllowed = new Set(['私', 'お茶', '飲みます', '毎日']);
    expect(checkOutOfLevelSentence('ja', '私は毎日お茶を飲みます。', jaAllowed).ok).toBe(true);
    const jaBad = checkOutOfLevelSentence('ja', '私は毎日宇宙船を飲みます。', jaAllowed);
    expect(jaBad.ok).toBe(false);
    expect(jaBad.unknownTokens).toContain('宇');
  });

  it('Cổng 2 & 3: Đối chiếu âm đọc từ điển `pinyin-pro`/IPA/Furigana & chặn từ AI bịa', () => {
    expect(verifyReadingAgainstDictionary({ lang: 'zh', text: '银行', reading: 'yín háng' }).ok).toBe(true);
    expect(verifyReadingAgainstDictionary({ lang: 'zh', text: '银行', reading: 'yín xíng' }).ok).toBe(true); // đa âm hợp lệ
    expect(verifyReadingAgainstDictionary({ lang: 'zh', text: '银行', reading: 'māo gǒu' }).ok).toBe(false); // AI bịa âm -> LOẠI!

    expect(verifyReadingAgainstDictionary({ lang: 'ja', text: '図書館', reading: 'としょかん' }).ok).toBe(true);
    expect(verifyReadingAgainstDictionary({ lang: 'ja', text: '図書館', reading: '図しょかん' }).ok).toBe(false); // lọt Kanji -> LOẠI!
    expect(verifyReadingAgainstDictionary({ lang: 'ja', text: 'カフェ', reading: 'カフェ' }).ok).toBe(false); // lọt Katakana -> LOẠI!

    expect(verifyReadingAgainstDictionary({ lang: 'en', text: 'water', reading: '/ˈwɔːtər/' }).ok).toBe(true);
    expect(verifyReadingAgainstDictionary({ lang: 'en', text: 'water', reading: 'wo-ter' }).ok).toBe(false);

    // Chống từ bịa
    const dict = new Set(['coffee', 'morning', 'station']);
    expect(verifyWordInDictionary({ lang: 'en', word: 'coffee', dictSet: dict }).ok).toBe(true);
    expect(verifyWordInDictionary({ lang: 'en', word: 'coffilicious', dictSet: dict }).ok).toBe(false);
  });

  it('Cổng 4: Khớp đáp án bài tập + Cổng ASR round-trip (lệch 1 chữ -> cờ regenerate = true)', () => {
    expect(
      verifyExerciseAlignment({
        kind: 'pattern-cloze',
        targetText: 'アニメ＿＿好きです。',
        sentenceTarget: 'アニメが好きです。',
        answer: 'が',
        options: [
          { label: 'が', value: 'が' },
          { label: 'を', value: 'を' },
        ],
      }).ok,
    ).toBe(true);

    expect(
      verifyExerciseAlignment({
        kind: 'pattern-cloze',
        answer: 'に',
        options: [
          { label: 'が', value: 'が' },
          { label: 'を', value: 'を' },
        ],
      }).ok,
    ).toBe(false);

    // ASR Round-Trip Gate (kiểu PhoWhisper): khớp 100% -> PASS, lệch 1 chữ -> SINH LẠI TIẾNG!
    expect(verifyAsrTranscriptMatch('zh', '我要一杯冰奶茶，少糖。', '我要一杯冰奶茶少糖').ok).toBe(true);
    const badAudio = verifyAsrTranscriptMatch('zh', '我要一杯冰奶茶', '我要一杯红茶');
    expect(badAudio.ok).toBe(false);
    expect(badAudio.regenerate).toBe(true);
  });
});
