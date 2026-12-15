// @vitest-environment happy-dom
/**
 * Hồi quy D6 + D7 (RECHECK-LIVE-2026-12-09):
 * - D6(a): Prompt Lego người mới (Chủ đề 1 Bài 1..3) tuyệt đối không ghi sẵn đáp án trong ngoặc kiểu "(ghép từ 我 + 很 + 好)".
 * - D6(b): Tổng số câu dự kiến (`plannedTotal`) giữ cố định suốt phiên — không đổi `/6` thành `/7`, `/8` khi phát sinh câu ôn lại.
 * - D6(c)/D7: Số liệu màn kết quả nhất quán toán học (`firstTryAccuracyPct <= accuracyPct`, không bao giờ vừa `86%` vừa `"Đúng lần đầu 12/12 (100%)"`, và `SessionDiagnosticSummary` tôn trọng cờ `hintAssisted`).
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import type { LessonItem, WordItem } from '../types/curriculum';
import {
  appendAttemptEvent,
  buildSessionDiagnosticSummary,
  clearAttemptLogsForScope,
} from './attemptLogService';
import { clearAllDbStores, resetDbHandle } from './db';
import { buildScaffoldedDuoSession, buildTopicMicroLessons } from './duoSessionGenerator';
import {
  computeUnifiedSessionMetrics,
  formatSessionProgressLabel,
  SessionOutcomeTracker,
} from './promptFirstFeedback';
import { resetStorageDiagnosticsForTests } from './storageGuard';

const REPO_ROOT = process.cwd();

describe('D6 + D7 — Toàn vẹn sinh bài Lego, cố định tổng số câu phiên & nhất quán số liệu kết quả', () => {
  beforeEach(async () => {
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    await clearAllDbStores();
    await clearAttemptLogsForScope();
  });

  it('D6(a): 100% câu Lego Chủ đề 1 (Bài 1..3) KHÔNG lộ đáp án Hán tự hoặc "(ghép từ ...)" trong đề bài', () => {
    const words = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'content/stage-1/words.json'), 'utf8')) as WordItem[];
    const lessons = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'content/stage-1/lessons.json'), 'utf8')) as LessonItem[];
    const curriculum = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'content/curriculum.json'), 'utf8')) as {
      stages: Array<{ id: number; topics: Array<{ id: number }> }>;
    };
    const stage1Topics = curriculum.stages.find((s) => s.id === 1)?.topics ?? [];
    const micros = buildTopicMicroLessons(1, stage1Topics, words, lessons);

    // Chặng 1 (Bài 1..3) đẩy bài xếp thẻ Lego ra Chặng 2+ để người mới học thuần từ đơn
    for (const lessonIdx of [1, 2, 3]) {
      const micro = micros[lessonIdx - 1];
      if (!micro) continue;
      const qsStage1 = buildScaffoldedDuoSession({
        stage: 1,
        topicId: 1,
        lessonWords: micro.words,
        stagePool: words,
        allowedPool: micros.slice(0, lessonIdx).flatMap((m) => m.words),
        startingLevel: 1,
        lessonIndex: lessonIdx,
        seed: 100 + lessonIdx,
      });
      expect(qsStage1.filter((q) => q.id.startsWith('duo-lego-')).length).toBe(0);
      expect(qsStage1.filter((q) => q.kind === 'word-bank').length).toBe(0);
    }

    // Chặng 2+ (nơi mở bài xếp thẻ word-bank): 100% KHÔNG lộ đáp án Hán tự hoặc "(ghép từ ...)" trong đề bài
    const s2Words = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'content/stage-2/words.json'), 'utf8')) as WordItem[];
    const s2Lessons = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'content/stage-2/lessons.json'), 'utf8')) as LessonItem[];
    const stage2Topics = curriculum.stages.find((s) => s.id === 2)?.topics ?? [];
    let wbChecked = 0;
    for (const t of stage2Topics.slice(0, 3)) {
      const s2Micros = buildTopicMicroLessons(t.id, stage2Topics, s2Words, s2Lessons);
      const micro = s2Micros[0];
      if (!micro) continue;
      const qs = buildScaffoldedDuoSession({
        stage: 2,
        topicId: t.id,
        lessonWords: micro.words,
        stagePool: s2Words,
        allowedPool: [...words, ...micro.words],
        startingLevel: 1,
        lessonIndex: 1,
        seed: 200 + t.id,
      });
      const wbs = qs.filter((q) => q.kind === 'word-bank');
      for (const q of wbs) {
        wbChecked += 1;
        const promptSurface = `${q.promptVi ?? ''} ${q.sentenceVi ?? ''}`;
        expect(promptSurface).not.toMatch(/ghép từ/i);
        for (const ch of Array.from(q.answer)) {
          if (/[\u4E00-\u9FFF]/.test(ch)) {
            expect(q.sentenceVi ?? '').not.toContain(ch);
          }
        }
        expect((q.coachTipVi ?? '').length).toBeGreaterThan(10);
      }
    }
    expect(wbChecked).toBeGreaterThanOrEqual(2);
  });

  it('D6(b): Tổng số câu dự kiến cố định suốt phiên (6 câu không biến thành /7 /8 khi thêm câu ôn lại) & 3 màn hình học nối cứng formatSessionProgressLabel', () => {
    const plannedTotal = 6;
    // Giả lập queue bị đẩy thêm 2 câu retry/recheck (queueLength = 8)
    for (let i = 0; i < plannedTotal; i++) {
      const p = formatSessionProgressLabel({
        currentIndex: i,
        plannedTotal,
        queueLength: 8,
        answeredCurrent: false,
      });
      expect(p.label).toBe(`${i + 1}/6`);
      expect(p.label).not.toContain('/7');
      expect(p.label).not.toContain('/8');
      expect(p.isRetryPhase).toBe(false);
    }

    // Khi bước sang 2 câu ôn lại cuối phiên: hiện nhãn "Ôn lại 1/2", "Ôn lại 2/2", không đổi tổng 6 thành 7/8
    const r1 = formatSessionProgressLabel({ currentIndex: 6, plannedTotal, queueLength: 8 });
    const r2 = formatSessionProgressLabel({ currentIndex: 7, plannedTotal, queueLength: 8 });
    expect(r1.isRetryPhase).toBe(true);
    expect(r1.label).toBe('Ôn lại 1/2');
    expect(r2.label).toBe('Ôn lại 2/2');

    // Khẳng định cả 3 màn hình học chính đều dùng formatSessionProgressLabel, 0 chỗ render `${qIdx + 1}/${queue.length}`
    for (const rel of [
      'src/screens/DuoLessonScreen.ts',
      'src/screens/LangLessonScreen.ts',
      'src/screens/FoundationLessonScreen.ts',
    ]) {
      const src = fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
      expect(src).toContain('formatSessionProgressLabel(');
      expect(src).not.toContain('`${qIdx + 1}/${queue.length}`');
    }
  });

  it('D6(c)/D7: Số liệu kết quả nhất quán tuyệt đối — 12 câu đúng lần đầu + 2 câu bỏ qua KHÔNG bị mâu thuẫn 86% vs 12/12 (100%), và hintAssisted khớp 1-1', async () => {
    // Ca 1 (tái hiện đúng lỗi Gaia bắt: 12 câu đúng lần đầu + 2 câu bỏ qua nói/nghe)
    const trackerClean = new SessionOutcomeTracker();
    for (let i = 0; i < 12; i++) trackerClean.recordQuestionOutcome('first-try-correct', true);
    const metricsClean = computeUnifiedSessionMetrics(trackerClean.getSummary(), {
      skippedCount: 2,
      fallbackAttempts: 12,
      fallbackCorrect: 12,
    });
    expect(metricsClean.accuracyPct).toBe(100);
    expect(metricsClean.firstTryAccuracyPct).toBe(100);
    expect(metricsClean.firstTryAccuracyPct).toBeLessThanOrEqual(metricsClean.accuracyPct);
    expect(metricsClean.skippedCount).toBe(2);

    // Ca 2 (có câu tự sửa sau gợi ý hint-assisted + câu sai thật): SessionOutcomeTracker & SessionDiagnosticSummary khớp 100%
    const trackerMixed = new SessionOutcomeTracker();
    const events = [];
    const baseTs = Date.now() - 60_000;
    for (let i = 0; i < 8; i++) {
      trackerMixed.recordQuestionOutcome('first-try-correct', true);
      events.push(
        await appendAttemptEvent({
          sessionId: 'd7-mixed',
          lang: 'zh',
          itemId: `w-ft-${i}`,
          kind: 'listen-meaning',
          chosen: 'ok',
          expected: 'ok',
          correct: true,
          ts: baseTs + i * 2000,
        }),
      );
    }
    for (let i = 0; i < 2; i++) {
      trackerMixed.recordQuestionOutcome('hint-assisted-correct', true);
      events.push(
        await appendAttemptEvent({
          sessionId: 'd7-mixed',
          lang: 'zh',
          itemId: `w-ha-${i}`,
          kind: 'listen-meaning',
          chosen: 'ok',
          expected: 'ok',
          correct: true,
          hintAssisted: true,
          ts: baseTs + (8 + i) * 2000,
        }),
      );
    }
    for (let i = 0; i < 2; i++) {
      trackerMixed.recordQuestionOutcome('incorrect', false);
      events.push(
        await appendAttemptEvent({
          sessionId: 'd7-mixed',
          lang: 'zh',
          itemId: `w-err-${i}`,
          kind: 'listen-meaning',
          chosen: 'bad',
          expected: 'ok',
          correct: false,
          diagTag: 'tone-only',
          ts: baseTs + (10 + i) * 2000,
        }),
      );
    }

    const unifiedMixed = computeUnifiedSessionMetrics(trackerMixed.getSummary(), { skippedCount: 1 });
    const diagSummary = buildSessionDiagnosticSummary(events, []);

    expect(unifiedMixed.gradedCount).toBe(12);
    expect(unifiedMixed.accuracyPct).toBe(83); // 10/12 tự giải được trước khi lộ đáp án
    expect(unifiedMixed.firstTryAccuracyPct).toBe(67); // 8/12 đúng ngay lần đầu
    expect(unifiedMixed.firstTryAccuracyPct).toBeLessThanOrEqual(unifiedMixed.accuracyPct);
    expect(diagSummary.firstTryAttempts).toBe(12);
    expect(diagSummary.firstTryCorrect).toBe(8);
    expect(diagSummary.firstTryAccuracyPct).toBe(unifiedMixed.firstTryAccuracyPct);
  });
});
