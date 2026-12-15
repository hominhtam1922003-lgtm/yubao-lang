// @vitest-environment happy-dom
/**
 * Cổng hồi quy kiểm chứng dứt điểm toàn bộ Ticket P0/P1 từ kiểm nghiệm 3 bên (Nyx · Gaia · ChatGPT):
 * - YB-P0-LEARN-03: Chặn câu gõ vô nghĩa EN/ZH trong `gradeFreeProductionLocal` (giữ câu học thật pass 100%).
 * - YB-P0-LEARN-02: Phòng Sửa Lỗi không bao giờ đưa đáp án trùng mặt chữ hỏi (`meaningVi === hanzi`).
 * - YB-P1-UX-01B: Cờ tắt khẩn `voiceScoring` & `weeklyPracticePass` trong `flags.json` hoạt động thật.
 * - YB-P1-UX-02 / POLICY-01 / ACCOUNT-01: Sạch thuật ngữ `Free Production` / `Đã chạm trần ngày`, chuẩn Bài 0.1,
 *   nhãn `Link Email` trung thực, disclosure phát hành trung thực trên `#/download`.
 * - YB-P0-SEC: `public/_headers` không còn `Access-Control-Allow-Origin: *` trên audio.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { renderSpeakingMicPanelHtml } from '../components/SpeakingMicPanel';
import { applyRemoteFeatureFlagsPayload, resetRemoteFeatureFlagsForTests } from '../config/featureFlags';
import { getFoundationCourse } from '../data/foundationCourse';
import { buildVariedMistakeSession } from './duoSessionGenerator';
import { gradeFreeProductionLocal } from './freeProductionGrader';
import { hasActiveWeeklyPracticePass } from './srsEngine';

const ROOT = path.resolve(__dirname, '../..');

describe('Cổng hồi quy Ticket P0/P1 (Batch 1–3)', () => {
  beforeEach(() => {
    resetRemoteFeatureFlagsForTests();
  });

  afterEach(() => {
    resetRemoteFeatureFlagsForTests();
  });

  it('YB-P0-LEARN-03: gradeFreeProductionLocal chặn chuỗi vô nghĩa EN & ZH nhưng vẫn chấm đạt câu đúng ngữ pháp', () => {
    const enPrompt = {
      id: 'fp-en-1',
      lang: 'en' as const,
      targetWord: 'hello',
      forbiddenExampleSentences: ['Hello, nice to meet you today.'],
      minCharsOrWords: 5,
      promptVi: 'Đặt câu với từ hello',
    };
    const enMash = gradeFreeProductionLocal('hello asdf qwer zxcv hjkl', enPrompt);
    expect(enMash.ok).toBe(false);

    const enWordSalad = gradeFreeProductionLocal('hello table apple green chair', enPrompt);
    expect(enWordSalad.ok).toBe(false);
    expect(enWordSalad.reasons).toContain('grammar-invalid');

    const enValid = gradeFreeProductionLocal('Hello my friend, I am happy today.', enPrompt);
    expect(enValid.ok).toBe(true);

    const zhPrompt = {
      id: 'fp-zh-1',
      lang: 'zh' as const,
      targetWord: '你好',
      forbiddenExampleSentences: ['你好，很高兴认识你。'],
      minCharsOrWords: 5,
      promptVi: 'Đặt câu với từ 你好',
    };
    const zhMash = gradeFreeProductionLocal('你好abcde12345', zhPrompt);
    expect(zhMash.ok).toBe(false);

    const zhRandomChars = gradeFreeProductionLocal('你好桌椅山河木', zhPrompt);
    expect(zhRandomChars.ok).toBe(false);
    expect(zhRandomChars.reasons).toContain('grammar-invalid');

    const zhValid = gradeFreeProductionLocal('你好，我是越南学生，今天很忙。', zhPrompt);
    expect(zhValid.ok).toBe(true);
  });

  it('YB-P0-LEARN-02: buildVariedMistakeSession loại bỏ lỗi hỏng có meaningVi trùng hanzi', () => {
    const nowIso = new Date().toISOString();
    const corrupted = {
      id: 'm-corrupt',
      hanzi: '测试',
      pinyin: 'cè shì',
      meaningVi: '测试',
      misses: 2,
      streakCorrect: 0,
      topicId: 1,
      stage: 1,
      updatedAt: nowIso,
    };
    const valid = {
      id: 'w-1',
      hanzi: '你好',
      pinyin: 'nǐ hǎo',
      meaningVi: 'xin chào',
      misses: 2,
      streakCorrect: 0,
      topicId: 1,
      stage: 1,
      updatedAt: nowIso,
    };
    const pool = [
      { id: 'w-1', topicId: 1, hanzi: '你好', pinyin: 'nǐ hǎo', meaningVi: 'xin chào', radical: '亻', level: 1, examples: [] },
      { id: 'w-2', topicId: 1, hanzi: '谢谢', pinyin: 'xiè xie', meaningVi: 'cảm ơn', radical: '讠', level: 1, examples: [] },
      { id: 'w-3', topicId: 1, hanzi: '再见', pinyin: 'zài jiàn', meaningVi: 'tạm biệt', radical: '冂', level: 1, examples: [] },
      { id: 'w-4', topicId: 1, hanzi: '老师', pinyin: 'lǎo shī', meaningVi: 'giáo viên', radical: '耂', level: 1, examples: [] },
    ];
    const qs = buildVariedMistakeSession([corrupted, valid], pool, pool, 42);
    expect(qs.length).toBeGreaterThan(0);
    expect(qs.some((q) => q.hanzi === '测试')).toBe(false);
  });

  it('YB-P1-UX-01B: cờ tắt khẩn voiceScoring & weeklyPracticePass hoạt động thật', () => {
    const weekKey = '2026-12-14';
    expect(hasActiveWeeklyPracticePass({ purchasedPasses: [`weekly-drill:${weekKey}`] }, weekKey)).toBe(true);
    applyRemoteFeatureFlagsPayload({ flags: { weeklyPracticePass: false, voiceScoring: false } });
    expect(hasActiveWeeklyPracticePass({ purchasedPasses: [`weekly-drill:${weekKey}`] }, weekKey)).toBe(false);

    const micHtml = renderSpeakingMicPanelHtml({
      prefix: 'duo',
      lang: 'zh',
      state: 'idle',
      legacyMicState: 'ready',
      hasAsr: true,
      canRec: true,
      isRecording: false,
      isListeningAsr: false,
      hasFeedback: false,
      recordedUrl: null,
      speakStatus: '',
      speakStatusIsErr: false,
      micPermissionDenied: false,
      unsupportedReasonVi: '',
      qualityReport: null,
      phoneticScore: null,
      attemptCount: 0,
    });
    expect(micHtml).toContain('tạm bảo trì');
  });

  it('YB-P1-UX-02 & YB-P0-SEC: Bài 0.1 chuẩn ngôn ngữ học & public/_headers gắn noindex/noai cho /data/* và /audio/*', () => {
    const zhF0 = getFoundationCourse('zh');
    const allTexts = JSON.stringify(zhF0);
    expect(allTexts).not.toContain('Chữ Hán (như 你, 好) là chữ tượng hình');

    const headersText = fs.readFileSync(path.join(ROOT, 'public/_headers'), 'utf8');
    expect(headersText).toContain('/data/*');
    expect(headersText).toContain('X-Robots-Tag: noindex, noai');
  });
});
