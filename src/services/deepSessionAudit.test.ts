import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildScaffoldedDuoSession,
  buildTopicMicroLessons,
  gradeChineseInput,
  gradeVietnameseInput,
} from './duoSessionGenerator';
import {
  buildLangLessonSession,
  buildLangMicroLessons,
  gradeLangTargetAnswer,
  gradeLangViAnswer,
  loadLangCourse,
} from './langCourseEngine';
import type { CurriculumMeta, LessonItem, WordItem } from '../types/curriculum';
import type { LangVocabItem } from '../data/lang/langTypes';

const root = process.cwd();

describe('Deep Multi-Round Session & Grader Integrity Audit', () => {
  it('Round 2A (ZH): 100% of generated ZH questions have unique option labels, unique match-pairs, valid tiles, and self-passing graders', () => {
    const curriculum: CurriculumMeta = JSON.parse(fs.readFileSync(path.join(root, 'content/curriculum.json'), 'utf8'));
    let qCount = 0;
    const bugs: string[] = [];

    for (const st of curriculum.stages) {
      const stageWords: WordItem[] = JSON.parse(fs.readFileSync(path.join(root, `content/stage-${st.id}/words.json`), 'utf8'));
      const stageLessons: LessonItem[] = JSON.parse(fs.readFileSync(path.join(root, `content/stage-${st.id}/lessons.json`), 'utf8'));
      for (const topic of st.topics) {
        const micro = buildTopicMicroLessons(topic.id, st.topics, stageWords, stageLessons);
        for (let stepIdx = 0; stepIdx < micro.length; stepIdx++) {
          const qs = buildScaffoldedDuoSession({
            topicId: topic.id,
            stage: st.id,
            lessonWords: micro[stepIdx].words,
            stagePool: stageWords,
            startingLevel: st.id === 1 ? 1 : 3,
            lessonIndex: stepIdx + 1,
            seed: topic.id * 97 + stepIdx,
          });
          for (const q of qs) {
            qCount++;
            if (q.options && q.options.length > 0) {
              const labels = q.options.map((o) => o.label.trim().toLowerCase());
              if (new Set(labels).size !== labels.length) {
                bugs.push(`ZH t${topic.id} s${stepIdx + 1} ${q.id} dup option labels: ${labels.join(' | ')}`);
              }
              if (!q.options.some((o) => o.value === q.answer)) {
                bugs.push(`ZH t${topic.id} s${stepIdx + 1} ${q.id} answer not in options: ${q.answer}`);
              }
            }
            if (q.kind === 'match-pairs' && q.pairs) {
              const lefts = q.pairs.map((p) => p.hanzi.trim());
              const rights = q.pairs.map((p) => p.vi.trim().toLowerCase());
              if (new Set(lefts).size !== lefts.length) bugs.push(`ZH t${topic.id} ${q.id} dup match left: ${lefts.join('|')}`);
              if (new Set(rights).size !== rights.length) bugs.push(`ZH t${topic.id} ${q.id} dup match right: ${rights.join('|')}`);
            }
            if ((q.kind === 'word-bank' || q.kind === 'listen-tap') && q.bankTiles) {
              const cleanAns = q.answer.replace(/[。，！？、\s,.!?]/g, '');
              const tilesJoined = q.bankTiles.join('');
              for (const ch of [...cleanAns]) {
                if (!tilesJoined.includes(ch)) {
                  bugs.push(`ZH t${topic.id} ${q.id} missing tile char "${ch}" for answer "${q.answer}"`);
                  break;
                }
              }
              const gZh = gradeChineseInput(q.answer, q.answer, q.sentencePinyin ?? q.pinyin);
              if (!gZh.ok) bugs.push(`ZH t${topic.id} ${q.id} gradeChineseInput rejected own answer "${q.answer}"`);
            }
            if (q.kind === 'translate-zh-vi' && q.answer) {
              const gVi = gradeVietnameseInput(q.answer, q.answer);
              if (!gVi.ok) bugs.push(`ZH t${topic.id} ${q.id} gradeVietnameseInput rejected own answer "${q.answer}"`);
            }
          }
        }
      }
    }
    console.log(`[Audit ZH] Checked ${qCount} questions, bugs=${bugs.length}`);
    if (bugs.length) console.log(bugs.slice(0, 20).join('\n'));
    expect(bugs, bugs.slice(0, 10).join('\n')).toEqual([]);
  }, 90_000); // Quét vét cạn 2.357 câu ZH (4 chặng) + tự chấm grader — tách chạy nối tiếp trên CI

  it('Round 2B (EN & JA): 100% of generated EN/JA questions have unique option labels, unique match-pairs, and self-passing graders', async () => {
    let qCount = 0;
    const bugs: string[] = [];
    for (const lang of ['en', 'ja'] as const) {
      const course = await loadLangCourse(lang);
      const stageExtra: Record<number, LangVocabItem[]> = {};
      for (const s of [1, 2, 3, 4]) {
        const f = path.join(root, 'content', lang, `stage-${s}`, 'words.json');
        const parsed = JSON.parse(fs.readFileSync(f, 'utf8'));
        stageExtra[s] = Array.isArray(parsed) ? parsed : (parsed.words || []);
      }
      const allCourseWords = course.units.flatMap((u) => u.words);
      for (const unit of course.units) {
        const extra = stageExtra[unit.stage] ?? [];
        const micro = buildLangMicroLessons(unit, extra, lang);
        for (let stepIdx = 0; stepIdx < micro.length; stepIdx++) {
          const qs = buildLangLessonSession({
            lang,
            unit,
            stepIndex: stepIdx + 1,
            allCourseWords,
            extraStageWords: extra,
            startingLevel: 1,
            seed: unit.id * 100 + stepIdx,
          });
          for (const q of qs) {
            qCount++;
            if (q.options && q.options.length > 0) {
              const labels = q.options.map((o) => o.label.trim().toLowerCase());
              if (new Set(labels).size !== labels.length) {
                bugs.push(`${lang.toUpperCase()} u${unit.id} s${stepIdx + 1} ${q.id} dup option labels: ${labels.join(' | ')}`);
              }
              if (!q.options.some((o) => o.value === q.answer)) {
                bugs.push(`${lang.toUpperCase()} u${unit.id} s${stepIdx + 1} ${q.id} answer not in options`);
              }
            }
            if (q.kind === 'match-pairs' && q.pairs) {
              const lefts = q.pairs.map((p) => p.target.trim().toLowerCase());
              const rights = q.pairs.map((p) => p.vi.trim().toLowerCase());
              if (new Set(lefts).size !== lefts.length) bugs.push(`${lang.toUpperCase()} u${unit.id} ${q.id} dup match left: ${lefts.join('|')}`);
              if (new Set(rights).size !== rights.length) bugs.push(`${lang.toUpperCase()} u${unit.id} ${q.id} dup match right: ${rights.join('|')}`);
            }
            if ((q.kind === 'translate-to-target' || q.kind === 'listen-tap') && (q.sentenceTarget || q.answer)) {
              const target = q.sentenceTarget ?? q.answer;
              const g = gradeLangTargetAnswer(lang, target, target, q.sentenceReading, q.phonetic);
              if (!g.ok) bugs.push(`${lang.toUpperCase()} u${unit.id} ${q.id} grader rejected own target "${target}"`);
            }
            if (q.kind === 'translate-to-vi' && q.answer) {
              const gVi = gradeLangViAnswer(q.answer, q.answer);
              if (!gVi.ok) bugs.push(`${lang.toUpperCase()} u${unit.id} ${q.id} gradeLangViAnswer rejected own answer "${q.answer}"`);
            }
          }
        }
      }
    }
    console.log(`[Audit EN/JA] Checked ${qCount} questions, bugs=${bugs.length}`);
    if (bugs.length) console.log(bugs.slice(0, 20).join('\n'));
    expect(bugs, bugs.slice(0, 10).join('\n')).toEqual([]);
  }, 90_000); // Quét vét cạn 4.710 câu EN+JA (32 unit) + tự chấm grader — tách chạy nối tiếp trên CI
});
