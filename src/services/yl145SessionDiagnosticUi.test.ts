// @vitest-environment happy-dom
/**
 * Test DOM UI YL-145 — Bảng chẩn đoán sau buổi học & Drill đích danh 1 chạm (`SPEC-BOT-LOI.md` Mục 2.3 & 6):
 * 1. Gieo 6 mã lỗi vượt ngưỡng → DOM hiển thị TỐI ĐA 3 thẻ `[data-diag-weakness-card]` (D-03), mỗi thẻ chứa
 *    ví dụ thật từ phiên học (`[data-diag-example]`) và mẹo cố định tiếng Việt ≤ 25 từ (`[data-diag-tip]`).
 * 2. Bấm nút thật `[data-diag-primary-drill]` → mở bộ chạy Drill đích danh 5 câu **100% nằm trong `taught_set`**,
 *    bấm trả lời trọn 5 câu tới màn hoàn thành `[data-targeted-drill-done="1"]` và quay lại bảng tổng kết.
 * 3. Phiên sạch hoặc chỉ sai do `untaught` / `seenAnswerRetry` → 0 thẻ điểm yếu, hiện lời khen `[data-diag-clean-praise]`.
 * 4. Tương thích bố cục `YL-153`: `[data-yl145-diagnostic-summary]` không ghi đè `[data-yl153-free-prod-host]`,
 *    và cả `DuoLessonScreen.ts` + `LangLessonScreen.ts` đều nối `appendAttemptEvent` + `mountSessionDiagnosticSummary`.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountSessionDiagnosticSummary } from '../components/SessionDiagnosticSummary';
import type { WordItem } from '../types/curriculum';
import {
  buildSessionDiagnosticSummary,
  type TargetedDrillQuestion,
} from './attemptLogService';
import type { AttemptLogRecord } from './db';

const TAUGHT_ZH_WORDS: WordItem[] = [
  { id: 'w-mai3', hanzi: '买', pinyin: 'mǎi', meaningVi: 'mua', topicId: 1, radical: '乛', level: 1, examples: [] },
  { id: 'w-mai4', hanzi: '卖', pinyin: 'mài', meaningVi: 'bán', topicId: 1, radical: '十', level: 1, examples: [] },
  { id: 'w-ma1', hanzi: '妈', pinyin: 'mā', meaningVi: 'mẹ', topicId: 1, radical: '女', level: 1, examples: [] },
  { id: 'w-ma3', hanzi: '马', pinyin: 'mǎ', meaningVi: 'ngựa', topicId: 1, radical: '马', level: 1, examples: [] },
  { id: 'w-hao3', hanzi: '好', pinyin: 'hǎo', meaningVi: 'tốt', topicId: 1, radical: '女', level: 1, examples: [] },
  { id: 'w-da4', hanzi: '大', pinyin: 'dà', meaningVi: 'to', topicId: 1, radical: '大', level: 1, examples: [] },
];

function makeEvent(partial: Partial<AttemptLogRecord> & { id: string; diagCode: string; correct: boolean }): AttemptLogRecord {
  return {
    scope: 'guest',
    ts: 1_765_000_000_000,
    dayKey: '2026-12-09',
    sessionId: 'sess-now',
    lang: 'zh',
    itemId: 'w-mai3',
    wordId: 'w-mai3',
    kind: 'listen-meaning',
    skill: 'listen',
    chosen: 'mài',
    expected: 'mǎi',
    untaught: false,
    seenAnswerRetry: false,
    predictedP: 0.72,
    confidenceTier: 'verified',
    promptPreview: '买东西',
    ...partial,
  };
}

describe('YL-145: SessionDiagnosticSummary & Targeted Drill DOM UI (Tab B)', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div id="wrap">
        <div data-yl145-diagnostic-summary></div>
        <div data-yl153-free-prod-host><span data-keep-fp>YL-153 intact</span></div>
      </div>
    `;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('caps weaknesses at <=3 (D-03) when 6 error codes exceed threshold, shows real examples, and launches 100% taught_set drill on real click', () => {
    const codes = [
      'zh.listen.tone.3->2',
      'zh.read.hanzi.lookalike',
      'zh.listen.initial.zh-ch',
      'zh.listen.final.an-ang',
      'zh.read.vocab.near-synonym',
      'zh.write.grammar.de',
    ];
    const sessionEvents: AttemptLogRecord[] = [];
    const historyEvents: AttemptLogRecord[] = [];
    let seq = 1;
    for (const code of codes) {
      // 2 lần sai ở buổi trước + 2 lần sai ở buổi này → vượt ngưỡng xác nhận cho cả 6 mã
      historyEvents.push(
        makeEvent({ id: `h-${seq++}`, sessionId: 'sess-prev', ts: 1_764_900_000_000, diagCode: code, correct: false }),
        makeEvent({ id: `h-${seq++}`, sessionId: 'sess-prev', ts: 1_764_900_010_000, diagCode: code, correct: false }),
      );
      sessionEvents.push(
        makeEvent({
          id: `s-${seq++}`,
          sessionId: 'sess-now',
          ts: 1_765_000_000_000 + seq * 1000,
          diagCode: code,
          correct: false,
          promptPreview: `Câu mẫu ${code}`,
          chosen: 'sai',
          expected: 'đúng',
        }),
        makeEvent({
          id: `s-${seq++}`,
          sessionId: 'sess-now',
          ts: 1_765_000_000_000 + seq * 1000,
          diagCode: code,
          correct: false,
          promptPreview: `Câu mẫu ${code}`,
          chosen: 'sai',
          expected: 'đúng',
        }),
      );
    }

    const summary = buildSessionDiagnosticSummary(sessionEvents, historyEvents);
    const diagHost = document.querySelector<HTMLElement>('[data-yl145-diagnostic-summary]')!;
    let launchedQuestions: TargetedDrillQuestion[] = [];

    mountSessionDiagnosticSummary(diagHost, {
      summary,
      taughtZhWords: TAUGHT_ZH_WORDS,
      onStartTargetedDrill: (_code, qs) => {
        launchedQuestions = qs;
      },
    });

    // 1. Trần cứng D-03: tối đa 3 thẻ điểm yếu dù gieo 6 mã vượt ngưỡng
    const cards = diagHost.querySelectorAll('[data-diag-weakness-card]');
    expect(cards.length).toBeGreaterThan(0);
    expect(cards.length).toBeLessThanOrEqual(3);

    // Mỗi thẻ đều có ví dụ thật của phiên học và mẹo tiếng Việt ngắn gọn
    cards.forEach((card) => {
      const ex = card.querySelector('[data-diag-example]')?.textContent ?? '';
      const tip = card.querySelector('[data-diag-tip]')?.textContent ?? '';
      expect(ex).toContain('Câu mẫu');
      expect(tip.trim().length).toBeGreaterThan(5);
    });

    // Không ghi đè [data-yl153-free-prod-host]
    expect(document.querySelector('[data-yl153-free-prod-host] [data-keep-fp]')?.textContent).toBe('YL-153 intact');

    // 2. Bấm thật nút Drill đích danh → sinh đúng 5 câu 100% trong TAUGHT_ZH_WORDS
    const primaryBtn = diagHost.querySelector<HTMLButtonElement>('[data-diag-primary-drill]');
    expect(primaryBtn).toBeTruthy();
    primaryBtn!.click();

    expect(launchedQuestions.length).toBe(5);
    const taughtIds = new Set(TAUGHT_ZH_WORDS.map((w) => w.id));
    for (const q of launchedQuestions) {
      expect(q.verifiedInTaughtSet).toBe(true);
      expect(taughtIds.has(q.targetWordId)).toBe(true);
      for (const opt of q.options) {
        expect(taughtIds.has(opt.wordId)).toBe(true);
      }
    }

    // 3. Chơi thật trọn 5 câu trong DOM tới màn hoàn thành
    expect(diagHost.querySelector('[data-targeted-drill-panel]')).toBeTruthy();
    for (let i = 0; i < 5; i++) {
      const firstOpt = diagHost.querySelector<HTMLButtonElement>('[data-drill-opt]');
      expect(firstOpt).toBeTruthy();
      firstOpt!.click();
      const nextBtn = diagHost.querySelector<HTMLButtonElement>('[data-drill-next]');
      expect(nextBtn).toBeTruthy();
      nextBtn!.click();
    }
    expect(diagHost.querySelector('[data-targeted-drill-done="1"]')).toBeTruthy();

    // Quay lại bảng tổng kết
    diagHost.querySelector<HTMLButtonElement>('[data-drill-back]')!.click();
    expect(diagHost.querySelector('[data-session-diagnostic-card]')).toBeTruthy();
  });

  it('renders zero weakness cards and shows clean praise when errors are only untaught/seenAnswerRetry', () => {
    const events: AttemptLogRecord[] = [
      makeEvent({ id: 'c1', diagCode: 'zh.listen.tone.3->2', correct: true }),
      makeEvent({ id: 'c2', diagCode: 'zh.listen.tone.3->2', correct: true }),
      makeEvent({ id: 'u1', diagCode: 'system.untaught', correct: false, untaught: true }),
      makeEvent({ id: 'u2', diagCode: 'system.untaught', correct: false, untaught: true }),
      makeEvent({ id: 'r1', diagCode: 'zh.read.hanzi.lookalike', correct: false, seenAnswerRetry: true }),
      makeEvent({ id: 'r2', diagCode: 'zh.read.hanzi.lookalike', correct: false, seenAnswerRetry: true }),
    ];
    const summary = buildSessionDiagnosticSummary(events, []);
    const diagHost = document.querySelector<HTMLElement>('[data-yl145-diagnostic-summary]')!;
    mountSessionDiagnosticSummary(diagHost, { summary, taughtZhWords: TAUGHT_ZH_WORDS });

    expect(diagHost.querySelectorAll('[data-diag-weakness-card]').length).toBe(0);
    expect(diagHost.querySelector('[data-diag-clean-praise]')).toBeTruthy();
  });

  it('both DuoLessonScreen.ts and LangLessonScreen.ts wire appendAttemptEvent and mountSessionDiagnosticSummary', () => {
    const duoSrc = readFileSync(resolve(process.cwd(), 'src/screens/DuoLessonScreen.ts'), 'utf8');
    const langSrc = readFileSync(resolve(process.cwd(), 'src/screens/LangLessonScreen.ts'), 'utf8');
    expect(duoSrc).toContain('appendAttemptEvent(');
    expect(duoSrc).toContain('mountSessionDiagnosticSummary(');
    expect(duoSrc).toContain('data-yl145-diagnostic-summary');
    expect(langSrc).toContain('appendAttemptEvent(');
    expect(langSrc).toContain('mountSessionDiagnosticSummary(');
    expect(langSrc).toContain('data-yl145-diagnostic-summary');
  });
});
