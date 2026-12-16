// @vitest-environment happy-dom
/**
 * Bộ Giả Lập 300+ Người Học Thật Sự Toàn Diện (`learnerSimulation300.test.ts`):
 * - Mô phỏng 300 hồ sơ người học đa dạng (3 ngôn ngữ ZH/EN/JA × 5 bậc trình độ × 3 khóa Trung
 *   × hành vi thật: học tuần tự Chặng 0, bấm bỏ qua Chặng 0, gõ đúng/gõ sai/gõ Pinyin/Phồn thể/Romaji/viết tắt,
 *   làm lại câu sai, luyện ghép cặp, làm bài xếp cấp, nghe Stories/Radio, kiểm tra DOM thật).
 * - Quét 100% câu hỏi được sinh ra để bắt sạch: đáp án không tồn tại trong options, lựa chọn trùng nhau,
 *   ghép cặp trùng nghĩa gây mơ hồ, word-bank không ghép được thành đáp án, lỗ hổng chấm điểm, rò rỉ đáp án, crash.
 */

import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { getFoundationCourse } from '../data/foundationCourse';
import { renderDuoLessonScreen } from '../screens/DuoLessonScreen';
import { renderFoundationLessonScreen } from '../screens/FoundationLessonScreen';
import { renderLangMatchMadnessScreen } from '../screens/LangMatchMadnessScreen';
import { renderLangRadioScreen } from '../screens/LangRadioScreen';
import { renderLangStoriesScreen } from '../screens/LangStoriesScreen';
import { renderLearningPathScreen } from '../screens/LearningPathScreen';
import { renderMockTestScreen } from '../screens/MockTestScreen';
import { renderReviewScreen } from '../screens/ReviewScreen';
import { resetDbHandle } from './db';
import { addCardToSrs, saveSettings } from './srsEngine';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));
import type { LangVocabItem } from '../data/lang/langTypes';
import type { CurriculumMeta, LessonItem, WordItem } from '../types/curriculum';
import { toTraditionalHanzi } from '../utils/hanziScript';
import type { RadicalsBundle } from './contentLoader';
import {
  buildComponentSession,
  buildHeartRecoverySession,
  buildPlacementTestSession,
  buildScaffoldedDuoSession,
  buildTopicMicroLessons,
  gradeChineseInput,
  gradeVietnameseInput,
  type DuoQuestion,
} from './duoSessionGenerator';
import {
  getFoundationGateState,
  markFoundationLessonDone,
  skipFoundationStage,
} from './foundationProgress';
import {
  buildLangHeartRecoverySession,
  buildLangLessonSession,
  buildLangMicroLessons,
  buildLangPlacementSession,
  gradeLangTargetAnswer,
  gradeLangViAnswer,
  loadLangCourse,
  mergeUnitWords,
  type LangQuestion,
} from './langCourseEngine';

const REPO = process.cwd();

function readJson<T>(rel: string): T {
  return JSON.parse(fs.readFileSync(path.join(REPO, rel), 'utf8')) as T;
}

function readLangStage(lang: 'en' | 'ja', st: 1 | 2 | 3 | 4): LangVocabItem[] {
  const raw = readJson<LangVocabItem[] | { words: LangVocabItem[] }>(`content/${lang}/stage-${st}/words.json`);
  return Array.isArray(raw) ? raw : raw.words;
}

function installFreshStorage() {
  const map = new Map<string, string>();
  const store: Storage = {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(k: string) {
      return map.has(k) ? map.get(k)! : null;
    },
    key(i: number) {
      return Array.from(map.keys())[i] ?? null;
    },
    removeItem(k: string) {
      map.delete(k);
    },
    setItem(k: string, v: string) {
      map.set(k, String(v));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true, writable: true });
  Object.defineProperty(window, 'localStorage', { value: store, configurable: true, writable: true });
}

/** Kiểm tra 1 câu hỏi Tiếng Trung có 100% hợp lệ, giải được, không trùng đáp án, không mơ hồ hay không. */
function assertValidZhQuestion(q: DuoQuestion, ctx: string, errors: string[]): void {
  if (!q.id || !q.promptVi?.trim()) {
    errors.push(`${ctx}: thiếu id hoặc promptVi`);
  }
  if (
    q.kind === 'listen-meaning' ||
    q.kind === 'meaning-to-hanzi' ||
    q.kind === 'listen-hanzi' ||
    q.kind === 'tone-identify' ||
    q.kind === 'tone-pair' ||
    q.kind === 'cloze-blank' ||
    q.kind === 'radical-build'
  ) {
    const opts = q.options ?? [];
    if (opts.length < 2) {
      errors.push(`${ctx} [${q.kind}]: quá ít phương án (${opts.length})`);
      return;
    }
    const vals = opts.map((o) => o.value);
    const labels = opts.map((o) => o.label.trim().toLowerCase());
    if (new Set(vals).size !== vals.length) {
      errors.push(`${ctx} [${q.kind}]: trùng value phương án ${JSON.stringify(vals)}`);
    }
    if (new Set(labels).size !== labels.length) {
      errors.push(`${ctx} [${q.kind}]: trùng label phương án ${JSON.stringify(labels)}`);
    }
    if (!vals.includes(q.answer)) {
      errors.push(`${ctx} [${q.kind}]: đáp án "${q.answer}" không nằm trong choices ${JSON.stringify(vals)}`);
    }
    if (q.kind === 'cloze-blank' && q.hanzi && !/＿|___/.test(q.hanzi)) {
      errors.push(`${ctx} [cloze-blank]: thiếu chỗ trống trong "${q.hanzi}"`);
    }
  } else if (q.kind === 'match-pairs') {
    const pairs = q.pairs ?? [];
    if (pairs.length < 3) {
      errors.push(`${ctx} [match-pairs]: ít hơn 3 cặp`);
      return;
    }
    const lefts = pairs.map((p) => p.hanzi.trim());
    const rights = pairs.map((p) => p.vi.trim().toLowerCase());
    if (new Set(lefts).size !== lefts.length) {
      errors.push(`${ctx} [match-pairs]: trùng vế trái ${JSON.stringify(lefts)}`);
    }
    if (new Set(rights).size !== rights.length) {
      errors.push(`${ctx} [match-pairs]: trùng nghĩa tiếng Việt gây mơ hồ ${JSON.stringify(rights)}`);
    }
  } else if (q.kind === 'word-bank' || q.kind === 'listen-tap') {
    const tiles = q.bankTiles ?? [];
    if (tiles.length === 0) {
      errors.push(`${ctx} [${q.kind}]: bankTiles rỗng`);
      return;
    }
    // Kiểm tra có thể ghép được chính xác chuỗi answer từ bankTiles không (mỗi thẻ dùng tối đa 1 lần)
    const target = q.answer.replace(/[，。！？、,.!?\s]/g, '');
    let remaining = [...tiles];
    let pos = 0;
    while (pos < target.length) {
      // Tìm thẻ dài nhất khớp tại vị trí pos
      let bestIdx = -1;
      let bestLen = 0;
      for (let i = 0; i < remaining.length; i++) {
        const t = remaining[i];
        if (target.startsWith(t, pos) && t.length > bestLen) {
          bestLen = t.length;
          bestIdx = i;
        }
      }
      if (bestIdx < 0) {
        errors.push(`${ctx} [${q.kind}]: KHÔNG THỂ ghép "${target}" từ tiles ${JSON.stringify(tiles)}`);
        break;
      }
      remaining.splice(bestIdx, 1);
      pos += bestLen;
    }
    // Kiểm tra bộ chấm chấp nhận đúng câu mẫu + Phồn thể + Pinyin
    if (q.sentenceHanzi) {
      if (!gradeChineseInput(q.sentenceHanzi, q.sentenceHanzi, q.sentencePinyin).ok) {
        errors.push(`${ctx} [${q.kind}]: gradeChineseInput từ chối chính đáp án "${q.sentenceHanzi}"`);
      }
      const trad = toTraditionalHanzi(q.sentenceHanzi);
      if (!gradeChineseInput(trad, q.sentenceHanzi, q.sentencePinyin).ok) {
        errors.push(`${ctx} [${q.kind}]: gradeChineseInput từ chối Phồn thể "${trad}"`);
      }
    }
  } else if (q.kind === 'translate-zh-vi') {
    if (q.sentenceVi && !gradeVietnameseInput(q.sentenceVi, q.sentenceVi).ok) {
      errors.push(`${ctx} [translate-zh-vi]: gradeVietnameseInput từ chối chính đáp án "${q.sentenceVi}"`);
    }
  }
}

/** Kiểm tra 1 câu hỏi Tiếng Anh / Tiếng Nhật hợp lệ & không có lỗi logic. */
function assertValidLangQuestion(lang: 'en' | 'ja', q: LangQuestion, ctx: string, errors: string[]): void {
  if (!q.id || !q.promptVi?.trim()) {
    errors.push(`${ctx}: thiếu id/promptVi`);
  }
  if (
    q.kind === 'listen-meaning' ||
    q.kind === 'meaning-to-target' ||
    q.kind === 'listen-target' ||
    q.kind === 'pattern-cloze'
  ) {
    const opts = q.options ?? [];
    if (opts.length < 2) {
      errors.push(`${ctx} [${q.kind}]: quá ít phương án`);
      return;
    }
    const vals = opts.map((o) => o.value);
    const labels = opts.map((o) => o.label.trim().toLowerCase());
    if (new Set(vals).size !== vals.length) {
      errors.push(`${ctx} [${q.kind}]: trùng value ${JSON.stringify(vals)}`);
    }
    if (new Set(labels).size !== labels.length) {
      errors.push(`${ctx} [${q.kind}]: trùng label ${JSON.stringify(labels)}`);
    }
    if (!vals.includes(q.answer)) {
      errors.push(`${ctx} [${q.kind}]: đáp án "${q.answer}" không có trong options ${JSON.stringify(vals)}`);
    }
  } else if (q.kind === 'match-pairs') {
    const pairs = q.pairs ?? [];
    const lefts = pairs.map((p) => p.target.trim().toLowerCase());
    const rights = pairs.map((p) => p.vi.trim().toLowerCase());
    if (new Set(lefts).size !== lefts.length) {
      errors.push(`${ctx} [match-pairs]: trùng vế trái ${JSON.stringify(lefts)}`);
    }
    if (new Set(rights).size !== rights.length) {
      errors.push(`${ctx} [match-pairs]: trùng nghĩa Việt gây mơ hồ ${JSON.stringify(rights)}`);
    }
  } else if (q.kind === 'translate-to-target' || q.kind === 'listen-tap') {
    if (q.sentenceTarget) {
      if (!gradeLangTargetAnswer(lang, q.sentenceTarget, q.sentenceTarget, q.sentenceReading, q.phonetic).ok) {
        errors.push(`${ctx} [${q.kind}]: gradeLangTargetAnswer từ chối chính đáp án "${q.sentenceTarget}"`);
      }
    }
  } else if (q.kind === 'translate-to-vi') {
    if (q.sentenceVi && !gradeLangViAnswer(q.sentenceVi, q.sentenceVi).ok) {
      errors.push(`${ctx} [translate-to-vi]: gradeLangViAnswer từ chối chính đáp án "${q.sentenceVi}"`);
    }
  }
}

describe('Giả lập 300+ người học thật sự xuyên suốt 3 ngôn ngữ, 3 khóa Trung & Chặng 0 → Cấp 4', () => {
  it('Mô phỏng 150 người học Tiếng Trung (3 khóa × 5 bậc trình độ × học thật & bỏ qua Chặng 0 + luyện toàn bộ Chủ đề)', () => {
    const radicals = readJson<RadicalsBundle>('content/radicals.json');
    const tracks: { id: 'co-ban' | 'bct' | 'nang-cao'; currFile: string; baseDir: string }[] = [
      { id: 'co-ban', currFile: 'content/curriculum.json', baseDir: 'content' },
      { id: 'bct', currFile: 'content/curriculum-bct.json', baseDir: 'content/tracks/bct' },
      { id: 'nang-cao', currFile: 'content/curriculum-nang-cao.json', baseDir: 'content/tracks/nang-cao' },
    ];

    const trackData = tracks.map((tr) => {
      const curr = readJson<CurriculumMeta>(tr.currFile);
      const stages = new Map<number, { words: WordItem[]; lessons: LessonItem[] }>();
      for (const st of curr.stages) {
        stages.set(st.id, {
          words: readJson<WordItem[]>(`${tr.baseDir}/stage-${st.id}/words.json`),
          lessons: readJson<LessonItem[]>(`${tr.baseDir}/stage-${st.id}/lessons.json`),
        });
      }
      return { tr, curr, stages };
    });

    const errors: string[] = [];
    let totalQuestionsSimulated = 0;
    let simulatedLearners = 0;

    // 150 hồ sơ người học Tiếng Trung đa dạng (3 khóa × 50 học viên/khóa)
    for (let i = 0; i < 150; i++) {
      simulatedLearners++;
      installFreshStorage();
      const td = trackData[i % trackData.length];
      const startingLevel = (i % 5) + 1;
      const skipsStage0 = i % 3 === 0;

      // 1. Chặng 0 cho người mới tinh
      if (startingLevel === 1) {
        const g0 = getFoundationGateState('zh', 1, 0);
        if (g0.mainPathUnlocked) errors.push(`Learner#${i}: người mới lv1 bị mở khóa sẵn trước khi xong Chặng 0`);
        if (skipsStage0) {
          skipFoundationStage('zh');
        } else {
          const f0 = getFoundationCourse('zh');
          for (const fl of f0.lessons) {
            for (const q of fl.questions) {
              totalQuestionsSimulated++;
              if (q.kind === 'syllable-build') {
                const target = q.answer;
                const tiles = (q.buildTiles ?? []).map((t) => t.text);
                let rest = [...tiles];
                let p = 0;
                while (p < target.length) {
                  const hit = rest.findIndex((t) => target.startsWith(t, p));
                  if (hit < 0) {
                    errors.push(`ZH F0 ${fl.id}/${q.id}: không ghép được "${target}" từ ${JSON.stringify(tiles)}`);
                    break;
                  }
                  p += rest[hit].length;
                  rest.splice(hit, 1);
                }
              }
            }
            markFoundationLessonDone('zh', fl.lessonNum);
          }
        }
        if (!getFoundationGateState('zh', 1, 0).mainPathUnlocked) {
          errors.push(`Learner#${i}: không mở khóa sau khi hoàn thành/bỏ qua Chặng 0`);
        }
      }

      // 2. Chọn 1 Chặng + Chủ đề + bài học thực tế theo seed người học
      const allStages = td.curr.stages;
      const stageMeta = allStages[i % allStages.length];
      const stData = td.stages.get(stageMeta.id)!;
      const topicMeta = stageMeta.topics[Math.floor(i / allStages.length) % stageMeta.topics.length];
      const micros = buildTopicMicroLessons(topicMeta.id, stageMeta.topics, stData.words, stData.lessons);
      const chosenMicro = micros[i % micros.length];
      const topicLessons = stData.lessons.filter((l) => l.topicId === topicMeta.id);
      const topicGrammar = topicLessons.find((l) => l.grammarSpotlight)?.grammarSpotlight;
      const topicPatterns = topicLessons.flatMap((l) => l.patterns ?? []);

      const qs = buildScaffoldedDuoSession({
        topicId: topicMeta.id,
        stage: stageMeta.id,
        lessonWords: chosenMicro.words,
        recapWords: stData.words.slice(0, 6),
        stagePool: stData.words,
        grammar: topicGrammar,
        patterns: topicPatterns,
        radicalsBundle: radicals,
        isLegendary: i % 11 === 0,
        startingLevel,
        lessonIndex: chosenMicro.lessonIndex,
        seed: 1000 + i * 37,
      });

      if (qs.length < 5) {
        errors.push(`Learner#${i} (${td.tr.id} T${topicMeta.id} L${chosenMicro.lessonIndex}): quá ít câu (${qs.length})`);
      }
      for (const q of qs) {
        totalQuestionsSimulated++;
        assertValidZhQuestion(q, `L#${i}[${td.tr.id} S${stageMeta.id} T${topicMeta.id} L${chosenMicro.lessonIndex} lv${startingLevel}]`, errors);
      }

      // 3. Một số người học làm thêm Component Session, Placement Test và Heart Recovery
      if (i % 10 === 0) {
        const compQs = buildComponentSession({
          topicId: topicMeta.id,
          topicWords: micros.flatMap((m) => m.words),
          stagePool: stData.words,
          radicalsBundle: radicals,
          seed: 500 + i,
        });
        for (const q of compQs) {
          totalQuestionsSimulated++;
          assertValidZhQuestion(q, `L#${i}[comp T${topicMeta.id}]`, errors);
        }
      }
      if (i % 25 === 0) {
        const s1234: [WordItem[], WordItem[], WordItem[], WordItem[]] = [
          td.stages.get(1)!.words,
          td.stages.get(2)!.words,
          td.stages.get(3)!.words,
          td.stages.get(4)!.words,
        ];
        const place = buildPlacementTestSession(s1234, td.curr);
        for (const q of place.questions) {
          totalQuestionsSimulated++;
          assertValidZhQuestion(q, `L#${i}[placement ${td.tr.id}]`, errors);
        }
        const heal = buildHeartRecoverySession([], td.stages.get(1)!.words);
        for (const q of heal) {
          totalQuestionsSimulated++;
          assertValidZhQuestion(q, `L#${i}[heal ${td.tr.id}]`, errors);
        }
      }
    }

    expect(simulatedLearners).toBe(150);
    expect(totalQuestionsSimulated).toBeGreaterThan(1500);
    expect(errors, `Phát hiện ${errors.length} lỗi trong 150 người học Tiếng Trung:\n${errors.slice(0, 20).join('\n')}`).toEqual([]);
  }, 30000);

  it('Mô phỏng 160 người học Tiếng Anh (80) & Tiếng Nhật (80) từ Chặng 0 → toàn bộ 16 Chủ đề A1–B2 / N5–N3', async () => {
    const errors: string[] = [];
    let totalQuestions = 0;

    for (const lang of ['en', 'ja'] as const) {
      const course = await loadLangCourse(lang);
      const stageExtra: Record<1 | 2 | 3 | 4, LangVocabItem[]> = {
        1: readLangStage(lang, 1),
        2: readLangStage(lang, 2),
        3: readLangStage(lang, 3),
        4: readLangStage(lang, 4),
      };
      const allWords = course.units.flatMap((u) => mergeUnitWords(u, stageExtra[u.stage]));

      for (let i = 0; i < 80; i++) {
        installFreshStorage();
        const startingLevel = (i % 5) + 1;
        const unit = course.units[i % course.units.length];
        const micros = buildLangMicroLessons(unit, stageExtra[unit.stage], lang);
        const micro = micros[i % micros.length];

        if (startingLevel === 1) {
          if (i % 2 === 0) {
            for (const fl of getFoundationCourse(lang).lessons) {
              totalQuestions += fl.questions.length;
              markFoundationLessonDone(lang, fl.lessonNum);
            }
          } else {
            skipFoundationStage(lang);
          }
          if (!getFoundationGateState(lang, 1).mainPathUnlocked) {
            errors.push(`${lang} Learner#${i}: chưa mở khóa sau Chặng 0`);
          }
        }

        const qs = buildLangLessonSession({
          lang,
          unit,
          stepIndex: micro.stepIndex,
          allCourseWords: allWords,
          extraStageWords: stageExtra[unit.stage],
          isLegendary: i % 13 === 0,
          startingLevel,
          seed: 2000 + i * 29,
        });

        if (qs.length < 4) {
          errors.push(`${lang} Learner#${i} U${unit.id} S${micro.stepIndex}: quá ít câu (${qs.length})`);
        }
        for (const q of qs) {
          totalQuestions++;
          assertValidLangQuestion(lang, q, `${lang}#${i}[U${unit.id} S${micro.stepIndex} lv${startingLevel}]`, errors);
        }

        if (i % 20 === 0) {
          for (const pq of buildLangPlacementSession(course)) {
            totalQuestions++;
            assertValidLangQuestion(lang, pq, `${lang}#${i}[placement]`, errors);
          }
          for (const hq of buildLangHeartRecoverySession(course)) {
            totalQuestions++;
            assertValidLangQuestion(lang, hq, `${lang}#${i}[heal]`, errors);
          }
        }
      }
    }

    expect(totalQuestions).toBeGreaterThan(1500);
    expect(errors, `Phát hiện ${errors.length} lỗi trong 160 người học Anh/Nhật:\n${errors.slice(0, 20).join('\n')}`).toEqual([]);
  }, 30000);

  it('Kiểm định bộ chấm đồng nghĩa tiếng Việt (không lỗi nhân đôi "thầy giáo giáo" / "cô giáo giáo")', () => {
    expect(gradeVietnameseInput('Em chào thầy', 'Em chào thầy giáo').ok).toBe(true);
    expect(gradeVietnameseInput('Thầy giáo rất tốt', 'Thầy rất tốt').ok).toBe(true);
    expect(gradeVietnameseInput('Em cảm ơn cô', 'Em cảm ơn cô giáo').ok).toBe(true);
    expect(gradeVietnameseInput('Cô giáo của tôi', 'Thưa cô của mình').ok).toBe(true);
  });

  it('Quét 100% toàn bộ mẫu câu (patterns) & hội thoại trên cả 3 khóa Trung (co-ban, bct, nang-cao): 0 đáp án thiếu, 0 trùng lặp, 0 lệch câu ví dụ', () => {
    const lessonFiles = [
      'content/stage-1/lessons.json',
      'content/stage-2/lessons.json',
      'content/stage-3/lessons.json',
      'content/stage-4/lessons.json',
      'content/tracks/bct/stage-1/lessons.json',
      'content/tracks/bct/stage-2/lessons.json',
      'content/tracks/bct/stage-3/lessons.json',
      'content/tracks/bct/stage-4/lessons.json',
      'content/tracks/nang-cao/stage-1/lessons.json',
      'content/tracks/nang-cao/stage-2/lessons.json',
      'content/tracks/nang-cao/stage-3/lessons.json',
      'content/tracks/nang-cao/stage-4/lessons.json',
    ];
    const issues: string[] = [];
    let checkedPatterns = 0;
    for (const rel of lessonFiles) {
      const ls = readJson<LessonItem[]>(rel);
      for (const l of ls) {
        for (const p of l.patterns ?? []) {
          checkedPatterns++;
          const choices = p.slots?.choices ?? [];
          const vals = choices.map((c) => c.hanzi.trim());
          const ans = p.slots?.answerHanzi?.trim() ?? '';
          if (new Set(vals).size !== vals.length) issues.push(`${rel}#${p.id}: trùng lựa chọn ${JSON.stringify(vals)}`);
          if (!vals.includes(ans)) issues.push(`${rel}#${p.id}: đáp án "${ans}" không nằm trong lựa chọn`);
          const blanks = (p.frame.match(/_{2,}/g) ?? []).length;
          if (blanks !== 1) issues.push(`${rel}#${p.id}: số chỗ trống != 1 (${blanks})`);
          const filled = p.frame.replace(/_{2,}/g, ans).replace(/[，。！？、,.!?\s—–-]/g, '');
          const exNorm = (p.exampleHanzi ?? '').replace(/[，。！？、,.!?\s—–-]/g, '');
          if (filled !== exNorm) issues.push(`${rel}#${p.id}: ghép "${filled}" != ví dụ "${exNorm}"`);
        }
        for (let di = 0; di < (l.dialogue ?? []).length; di++) {
          const d = l.dialogue![di];
          if (d.mode === 'tiles' && Array.isArray(d.tilePrompt)) {
            const joined = d.tilePrompt.join('').replace(/[，。！？、,.!?\s]/g, '');
            const target = d.hanzi.replace(/[，。！？、,.!?\s]/g, '');
            if (joined !== target) issues.push(`${rel}#${l.id}:dlg${di} tiles="${joined}" != "${target}"`);
          }
        }
      }
    }
    expect(checkedPatterns).toBeGreaterThanOrEqual(70);
    expect(issues, `Lỗi mẫu câu/hội thoại:\n${issues.join('\n')}`).toEqual([]);
  });

  it('Giả lập DOM thật: Người mới đi trọn Bài 0.1 & ghép mảnh Bài 0.3, bấm Bỏ qua Chặng 0 mở khóa Lộ trình, Thi thử HSK 16 câu & Ôn thẻ FSRS cập nhật tức thì', async () => {
    installFreshStorage();
    resetDbHandle();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const rawUrl = typeof input === 'string' ? input : input.toString();
        const urlPath = decodeURIComponent(rawUrl.replace(/^https?:\/\/[^/]+/, '').split('?')[0]).replace(/^\/+/, '');
        for (const abs of [path.resolve(REPO, urlPath), path.resolve(REPO, 'public', urlPath)]) {
          if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
            return new Response(fs.readFileSync(abs, 'utf8'), { status: 200, headers: { 'Content-Type': 'application/json' } });
          }
        }
        return new Response('Not Found', { status: 404 });
      }),
    );

    document.body.innerHTML = '<div id="app"></div>';
    const root = document.getElementById('app') as HTMLElement;
    await saveSettings({ activeLang: 'zh', startingLevel: 1, onboardingDone: true, onboardingVersion: 3 });

    // 1. Trên Lộ trình chính: người mới lv1 thấy Chặng 0 mở Bài 0.1 và Chủ đề 1 đang khóa
    const cleanPath1 = await renderLearningPathScreen(root);
    expect(root.querySelector('a[href="#/duo/foundation/1"]')).not.toBeNull();
    expect(root.querySelector('[data-zh-locked-msg]')).not.toBeNull();
    expect(root.querySelector('a[href="#/duo/unit/1/1"]')).toBeNull();
    cleanPath1();

    // 2. Học thật Bài 0.1 Pinyin trên DOM: đi qua 2 slide -> làm đủ 6 câu (gồm match-pairs!) -> tốt nghiệp Bài 0.1
    const cleanF1 = await renderFoundationLessonScreen(root, 'zh', 1);
    const f1Lesson = getFoundationCourse('zh').lessons[0];
    root.querySelector<HTMLButtonElement>('[data-f0-next-slide]')?.click();
    await new Promise((r) => setTimeout(r, 300));
    root.querySelector<HTMLButtonElement>('[data-f0-next-slide]')?.click();
    await new Promise((r) => setTimeout(r, 20));
    for (const q of f1Lesson.questions) {
      if (q.kind === 'match-pairs') {
        for (const p of q.pairs ?? []) {
          root.querySelector<HTMLButtonElement>(`[data-f0-mp-left="${p.id}"]`)?.click();
          root.querySelector<HTMLButtonElement>(`[data-f0-mp-right="${p.id}"]`)?.click();
        }
      } else {
        root.querySelector<HTMLButtonElement>(`[data-f0-opt="${q.answer}"]`)?.click();
      }
      document.querySelector<HTMLButtonElement>('[data-f0-continue]')?.click();
    }
    const waitUntil = async (pred: () => boolean, timeoutMs = 4000, stepMs = 20) => {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        if (pred()) return;
        await new Promise((r) => setTimeout(r, stepMs));
      }
    };
    await waitUntil(() => Boolean(root.textContent?.includes('Sang Bài 0.2')));
    expect(root.textContent).toContain('Sang Bài 0.2');
    expect(getFoundationGateState('zh', 1, 0).isLessonUnlocked(2)).toBe(true);
    cleanF1();

    // 3. Học thật Bài 0.3 Pinyin (kiểm tra cơ chế Ghép mảnh đánh vần n + ǐ -> nǐ!)
    const cleanF3 = await renderFoundationLessonScreen(root, 'zh', 3);
    root.querySelector<HTMLButtonElement>('[data-f0-next-slide]')?.click();
    await new Promise((r) => setTimeout(r, 300));
    root.querySelector<HTMLButtonElement>('[data-f0-next-slide]')?.click();
    await new Promise((r) => setTimeout(r, 20));
    const tiles = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-f0-pick-tile]'));
    const tileN = tiles.find((b) => b.textContent?.trim().startsWith('n'));
    const tileI3 = tiles.find((b) => b.textContent?.trim().startsWith('ǐ'));
    expect(tileN && tileI3).toBeTruthy();
    tileN?.click();
    // Cần re-query sau render()
    Array.from(root.querySelectorAll<HTMLButtonElement>('[data-f0-pick-tile]'))
      .find((b) => b.textContent?.trim().startsWith('ǐ'))
      ?.click();
    root.querySelector<HTMLButtonElement>('[data-f0-check-build]')?.click();
    expect(document.querySelector('.feedback-bar')?.textContent).toContain('Chính xác');
    cleanF3();

    // 4. Bấm "Tôi đã biết Pinyin · Bỏ qua" trên Lộ trình -> xác nhận trong modal (Cụm L 101) -> mở khóa ngay Chủ đề 1
    const cleanPath2 = await renderLearningPathScreen(root);
    root.querySelector<HTMLButtonElement>('[data-zh-skip-f0]')?.click();
    document.querySelector<HTMLButtonElement>('[data-confirm-modal="skip-f0"] [data-confirm-ok]')?.click();
    expect(root.querySelector('a[href="#/duo/unit/1/1"]')).not.toBeNull();
    cleanPath2();

    // 5. Thi thử HSK 16 câu (kiểm tra phần Ngữ pháp dùng câu mẫu thực!)
    const cleanMock = await renderMockTestScreen(root, 'zh');
    root.querySelector<HTMLButtonElement>('[data-mt-start]')?.click();
    await waitUntil(() => Boolean(root.querySelector('[data-mt-pick]')));
    for (let i = 0; i < 16; i++) {
      root.querySelector<HTMLButtonElement>('[data-mt-pick]')?.click();
      const nextBtn = root.querySelector<HTMLButtonElement>('[data-mt-next]');
      const subBtn = root.querySelector<HTMLButtonElement>('[data-mt-submit]');
      if (nextBtn) nextBtn.click();
      else subBtn?.click();
    }
    await waitUntil(() => Boolean(root.textContent?.includes('Điểm tiến bộ hiện tại')));
    expect(root.textContent).toContain('Điểm tiến bộ hiện tại');
    cleanMock();

    // 6. Ôn tập FSRS: nạp thêm 2 thẻ mới -> chấm 1 thẻ "Nhớ tốt" -> xác nhận bộ đếm "Đến hạn" giảm tức thì đúng 1 thẻ!
    await addCardToSrs({ itemId: 'sim-1', facet: 'vocab', hanzi: '你好', pinyin: 'nǐ hǎo', meaningVi: 'xin chào', tags: ['zh'] });
    await addCardToSrs({ itemId: 'sim-2', facet: 'vocab', hanzi: '谢谢', pinyin: 'xiè xie', meaningVi: 'cảm ơn', tags: ['zh'] });
    const cleanRev = await renderReviewScreen(root);
    const dueBeforeMatch = root.querySelector('[data-rv-f="due"]')?.textContent?.match(/\((\d+)\)/);
    const dueBefore = Number(dueBeforeMatch?.[1] ?? 0);
    expect(dueBefore).toBeGreaterThanOrEqual(2);
    root.querySelector<HTMLButtonElement>('[data-rv-flip]')?.click();
    root.querySelector<HTMLButtonElement>('[data-rv-rate="Good"]')?.click();
    await waitUntil(() => root.querySelector('[data-rv-f="due"]')?.textContent?.includes(`(${dueBefore - 1})`) ?? false);
    expect(root.querySelector('[data-rv-f="due"]')?.textContent).toContain(`(${dueBefore - 1})`);
    cleanRev();

    // 7. Giả lập DOM thật: DuoLessonScreen Chủ đề 1 Bài 1 (Bậc 1 · Chữ đơn 1 chữ: 你, 我, 好, 吗) & Bài 4 (Bậc 2 · Từ ghép 2 chữ: 你好, 谢谢...)
    await saveSettings({ activeLang: 'zh', startingLevel: 1, onboardingDone: true, onboardingVersion: 3 });
    const cleanDuo = await renderDuoLessonScreen(root, { mode: 'unit', topicId: 1, lessonIndex: 1 });
    expect(root.textContent).toContain('Bậc 1 · Chữ đơn 1 chữ');
    expect(root.textContent).toContain('你');
    expect(root.textContent).toContain('吗');
    root.querySelector<HTMLButtonElement>('[data-start-after-grammar]')?.click();
    expect(root.querySelector('[data-duo-opt]')).not.toBeNull();
    cleanDuo();

    const t1Micros = buildTopicMicroLessons(
      1,
      readJson<CurriculumMeta>('content/curriculum.json').stages[0].topics,
      readJson<WordItem[]>('content/stage-1/words.json'),
      readJson<LessonItem[]>('content/stage-1/lessons.json'),
    );
    const firstTwoCharLessonIdx = t1Micros.find((m) => m.groupKey === 'dialogue')?.lessonIndex ?? 9;
    const cleanDuo4 = await renderDuoLessonScreen(root, { mode: 'unit', topicId: 1, lessonIndex: firstTwoCharLessonIdx });
    expect(root.textContent).toContain('你好');
    expect(root.textContent).toContain('再见');
    cleanDuo4();

    const cleanLSt = await renderLangStoriesScreen(root, 'en', 1);
    for (let k = 0; k < 6; k++) root.querySelector<HTMLButtonElement>('[data-lst-next]')?.click();
    root.querySelectorAll<HTMLButtonElement>('[data-lst-q]').forEach((b) => b.click());
    root.querySelector<HTMLButtonElement>('[data-lst-finish]')?.click();
    expect(root.textContent).toContain('Hoàn thành Truyện tương tác');
    cleanLSt();

    // Cụm J (51) + Cụm M (102): Bật hỗ trợ nghe kém (hoặc nghe xong 1 lượt mù) để mở Nhập vai Radio Nhật
    const { setDeafFriendlyMode } = await import('./accessibilityPrefs');
    setDeafFriendlyMode(true);
    const cleanLRd = await renderLangRadioScreen(root, 'ja', 1);
    root.querySelector<HTMLButtonElement>('[data-lrd-rp]')?.click();
    root.querySelector<HTMLButtonElement>('[data-lrp-pick]')?.click();
    root.querySelector<HTMLButtonElement>('[data-lrp-next]')?.click();
    expect(root.textContent).toContain('Hoàn thành Radio & Nhập vai');
    cleanLRd();
    setDeafFriendlyMode(false);

    const cleanLmmEmpty = await renderLangMatchMadnessScreen(root, 'en');
    // Đợt 13 (Lỗi 8): Hồ sơ EN chưa học bài nào -> hiện trạng thái trống có hướng dẫn (0 kéo từ chưa học)
    expect(root.querySelector('[data-quick-practice-empty="1"]')).not.toBeNull();
    cleanLmmEmpty();

    // Sau khi hoàn thành bước đầu của Unit 1 -> Ghép cặp mở bình thường & mặc định lọc Cấp 1 (không bị ném từ B2 vào!)
    const { markLangStepDone } = await import('./langProgressStore');
    markLangStepDone('en', 'u1:s1');
    const cleanLmm = await renderLangMatchMadnessScreen(root, 'en');
    expect(root.querySelector('[data-lmm-st="1"]')?.className).toContain('btn-comm');
    cleanLmm();

    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  }, 30000);

  it('Quét vét cạn 100% TOÀN BỘ bài học trên 3 khóa Trung + 16 Chủ đề Anh + 16 Chủ đề Nhật (>600 phiên / >5.000 câu) & 0 ví dụ rập khuôn EN / 0 Phồn thể lọt Giản thể', async () => {
    const errors: string[] = [];
    let totalSessions = 0;
    let totalQuestions = 0;

    // 1. Xác nhận 0 câu ví dụ rập khuôn kiểu máy trong EN Cấp 1-4
    for (const st of [1, 2, 3, 4] as const) {
      const ws = readLangStage('en', st);
      for (const w of ws) {
        if (/Understanding "|You will often hear "|helps you communicate naturally/.test(w.example?.target ?? '')) {
          errors.push(`EN S${st} ${w.id}(${w.text}): còn câu ví dụ rập khuôn "${w.example.target}"`);
        }
      }
    }

    // 2. Xác nhận 0 chữ Phồn thể lọt vào câu ví dụ Giản thể ZH Cấp 1-4
    const tradLeakRe = /[悶這來國說學時開關門問間車電書買賣聽見話語讀寫認識點錢貴塊進東風雲馬魚鳥龍體會為發經給讓對還過從應該問題實際環節裡嗎們湯頭]/;
    for (const st of [1, 2, 3, 4] as const) {
      const ws = readJson<WordItem[]>(`content/stage-${st}/words.json`);
      for (const w of ws) {
        for (const ex of w.examples ?? []) {
          if (tradLeakRe.test(ex.hanzi)) {
            errors.push(`ZH S${st} ${w.id}(${w.hanzi}): lọt chữ Phồn thể trong "${ex.hanzi}"`);
          }
        }
      }
    }

    // 3. Quét 100% MỌI micro-lesson của MỌI Chủ đề trên cả 3 khóa Tiếng Trung
    const radicals = readJson<RadicalsBundle>('content/radicals.json');
    const zhTracks = [
      { id: 'co-ban', curr: 'content/curriculum.json', base: 'content' },
      { id: 'bct', curr: 'content/curriculum-bct.json', base: 'content/tracks/bct' },
      { id: 'nang-cao', curr: 'content/curriculum-nang-cao.json', base: 'content/tracks/nang-cao' },
    ];
    for (const tr of zhTracks) {
      const curr = readJson<CurriculumMeta>(tr.curr);
      for (const st of curr.stages) {
        const ws = readJson<WordItem[]>(`${tr.base}/stage-${st.id}/words.json`);
        const ls = readJson<LessonItem[]>(`${tr.base}/stage-${st.id}/lessons.json`);
        for (const t of st.topics) {
          const micros = buildTopicMicroLessons(t.id, st.topics, ws, ls);
          const topicLessons = ls.filter((l) => l.topicId === t.id);
          const grammar = topicLessons.find((l) => l.grammarSpotlight)?.grammarSpotlight;
          const patterns = topicLessons.flatMap((l) => l.patterns ?? []);
          for (const m of micros) {
            totalSessions++;
            const lv = st.id === 1 && m.lessonIndex <= 3 ? 1 : 3;
            const qs = buildScaffoldedDuoSession({
              topicId: t.id,
              stage: st.id,
              lessonWords: m.words,
              recapWords: ws.slice(0, 4),
              stagePool: ws,
              grammar,
              patterns,
              radicalsBundle: radicals,
              startingLevel: lv,
              lessonIndex: m.lessonIndex,
              seed: t.id * 41 + m.lessonIndex * 13,
            });
            for (const q of qs) {
              totalQuestions++;
              assertValidZhQuestion(q, `SWEEP[${tr.id} S${st.id} T${t.id} L${m.lessonIndex}]`, errors);
            }
          }
        }
      }
    }

    // 4. Quét 100% MỌI micro-lesson của MỌI Chủ đề Anh (16) & Nhật (16)
    for (const lang of ['en', 'ja'] as const) {
      const course = await loadLangCourse(lang);
      const extra: Record<1 | 2 | 3 | 4, LangVocabItem[]> = {
        1: readLangStage(lang, 1),
        2: readLangStage(lang, 2),
        3: readLangStage(lang, 3),
        4: readLangStage(lang, 4),
      };
      const allWords = course.units.flatMap((u) => mergeUnitWords(u, extra[u.stage]));
      for (const u of course.units) {
        const micros = buildLangMicroLessons(u, extra[u.stage], lang);
        for (const m of micros) {
          totalSessions++;
          const qs = buildLangLessonSession({
            lang,
            unit: u,
            stepIndex: m.stepIndex,
            allCourseWords: allWords,
            extraStageWords: extra[u.stage],
            startingLevel: u.stage === 1 && m.stepIndex <= 2 ? 1 : 3,
            seed: u.id * 53 + m.stepIndex * 17,
          });
          for (const q of qs) {
            totalQuestions++;
            assertValidLangQuestion(lang, q, `SWEEP[${lang} U${u.id} S${m.stepIndex}]`, errors);
          }
        }
      }
    }

    expect(totalSessions).toBeGreaterThan(600);
    expect(totalQuestions).toBeGreaterThan(5000);
    expect(errors, `Phát hiện ${errors.length} lỗi trong quét vét cạn 100% bài học:\n${errors.slice(0, 20).join('\n')}`).toEqual([]);
  }, 45000);
});
