/**
 * Trình Xuất Ngân Hàng Bài Tập Kèm Đáp Án & Nguồn Sinh (3 Ngôn Ngữ ZH / EN / JA)
 * Phục vụ Vòng Kiểm Nội Dung Hệ Thống hậu Lượt 12 (`DAC-TA-KIEM-NOI-DUNG.md` Mảng (a)).
 *
 * NGUYÊN TẮC BẤT BIẾN:
 * - Chỉ trích xuất nguyên liệu trung lập, tái lập được (`seed` cố định): mỗi mục ghi rõ
 *   **Đề (`prompt`) + Đáp án (`answer`) + Nguồn từ/câu sinh ra nó (`source`)**.
 * - TUYỆT ĐỐI KHÔNG tự phán quyết đúng/sai (`verdict` / `pass` / `fail`) — quyền rà & kết luận
 *   thuộc Gaia trong Vòng Kiểm Nội Dung.
 */
import fs from 'node:fs';
import path from 'node:path';
import { getFoundationCourse } from '../data/foundationCourse';
import { ENGLISH_COURSE } from '../data/lang/englishCourse';
import { JAPANESE_COURSE } from '../data/lang/japaneseCourse';
import type { LangCourseBundle, LangVocabItem } from '../data/lang/langTypes';
import type { LessonItem, ReadingItem, WordItem } from '../types/curriculum';
import type { ActiveLanguage } from './db';
import { buildScaffoldedDuoSession, buildTopicMicroLessons } from './duoSessionGenerator';
import { buildLangLessonSession, buildLangMicroLessons } from './langCourseEngine';

export type ExerciseExportLayer = 'static' | 'dynamic';

export interface ExerciseBankExportPrompt {
  badge?: string;
  promptVi: string;
  stimulus?: string;
  readingOrPinyin?: string;
  meaningVi?: string;
  options?: Array<{ label: string; sub?: string; value: string }>;
  bankTiles?: string[];
  pairs?: Array<{ left: string; right: string; reading?: string }>;
}

export interface ExerciseBankExportAnswer {
  canonical: string;
  answerIndex?: number;
  explainVi?: string;
  coachTipVi?: string;
}

export interface ExerciseBankExportSource {
  file: string;
  wordId?: string;
  text?: string;
  reading?: string;
  meaningVi?: string;
  exampleTarget?: string;
  exampleReading?: string;
  exampleVi?: string;
  passageTitle?: string;
  passageExcerpt?: string;
}

export interface ExerciseBankExportItem {
  exportId: string;
  layer: ExerciseExportLayer;
  lang: ActiveLanguage;
  track: string;
  stage: number;
  unitOrTopicId: number | string;
  lessonRef: string;
  kind: string;
  prompt: ExerciseBankExportPrompt;
  answer: ExerciseBankExportAnswer;
  source: ExerciseBankExportSource;
}

export interface ExerciseBankExportCounts {
  total: number;
  byLang: Record<ActiveLanguage, number>;
  byLayer: Record<ExerciseExportLayer, number>;
  byKind: Record<string, number>;
}

export interface ExerciseBankExportBundle {
  schemaVersion: 'yubao-exercise-bank-export-v1';
  generatedAt: string;
  seed: number;
  counts: ExerciseBankExportCounts;
  items: ExerciseBankExportItem[];
}

export interface ExportExerciseBankOptions {
  repoRoot?: string;
  langs?: readonly ActiveLanguage[];
  layers?: readonly ExerciseExportLayer[];
  seed?: number;
  /** Số micro-lesson lấy mẫu động mỗi topic/unit (mặc định 2: bài đầu + bài giữa có đủ listen-tap/word-bank). */
  dynamicLessonsPerTopic?: number;
}

function readJsonIfExists<T>(absPath: string): T | null {
  if (!fs.existsSync(absPath)) return null;
  return JSON.parse(fs.readFileSync(absPath, 'utf8')) as T;
}

function loadWordList(absPath: string): WordItem[] {
  const doc = readJsonIfExists<WordItem[] | { words?: WordItem[] }>(absPath);
  if (!doc) return [];
  return Array.isArray(doc) ? doc : (doc.words ?? []);
}

function loadLangWordList(absPath: string): LangVocabItem[] {
  const doc = readJsonIfExists<LangVocabItem[] | { words?: LangVocabItem[] }>(absPath);
  if (!doc) return [];
  return Array.isArray(doc) ? doc : (doc.words ?? []);
}

function loadLessonList(absPath: string): LessonItem[] {
  const doc = readJsonIfExists<LessonItem[] | { lessons?: LessonItem[] }>(absPath);
  if (!doc) return [];
  return Array.isArray(doc) ? doc : (doc.lessons ?? []);
}

function loadReadingList(absPath: string): ReadingItem[] {
  const doc = readJsonIfExists<ReadingItem[] | { readings?: ReadingItem[] }>(absPath);
  if (!doc) return [];
  return Array.isArray(doc) ? doc : (doc.readings ?? []);
}

function excerptParagraphs(paragraphs: ReadingItem['paragraphs'] | undefined): string {
  if (!Array.isArray(paragraphs) || paragraphs.length === 0) return '';
  return paragraphs
    .map((p) => (typeof p === 'string' ? p : p.hanzi || ''))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 220);
}

function exportFoundationStatic(lang: ActiveLanguage): ExerciseBankExportItem[] {
  const course = getFoundationCourse(lang);
  const out: ExerciseBankExportItem[] = [];
  for (const lesson of course.lessons) {
    for (const q of lesson.questions) {
      out.push({
        exportId: `${lang}:static:foundation:f0-${lesson.lessonNum}:${q.id}`,
        layer: 'static',
        lang,
        track: 'foundation',
        stage: 0,
        unitOrTopicId: `f0-${lesson.lessonNum}`,
        lessonRef: `f0:${lesson.lessonNum}`,
        kind: q.kind,
        prompt: {
          badge: q.badgeVi,
          promptVi: q.promptVi,
          stimulus: q.displayBig || q.speakText,
          readingOrPinyin: q.displaySub,
          options: q.options?.map((o) => ({ label: o.label, sub: o.sub, value: o.value })),
          bankTiles: q.buildTiles?.map((t) => t.text),
          pairs: q.pairs?.map((p) => ({ left: p.left, right: p.right, reading: p.leftSub })),
        },
        answer: {
          canonical: q.answer,
          explainVi: q.explainVi,
        },
        source: {
          file: 'src/data/foundationCourse.ts',
          text: q.displayBig || q.speakText || q.answer,
          reading: q.displaySub,
          passageTitle: lesson.titleVi,
        },
      });
    }
  }
  return out;
}

function exportZhStatic(repoRoot: string): ExerciseBankExportItem[] {
  const out: ExerciseBankExportItem[] = [...exportFoundationStatic('zh')];

  const trackDirs: Array<{ track: string; stages: number[]; baseRel: string }> = [
    { track: 'co-ban', stages: [1, 2, 3, 4], baseRel: 'content' },
    { track: 'bct', stages: [1, 2, 3], baseRel: 'content/tracks/bct' },
    { track: 'nang-cao', stages: [1, 2, 3], baseRel: 'content/tracks/nang-cao' },
  ];

  for (const cfg of trackDirs) {
    for (const stage of cfg.stages) {
      const wordsRel = `${cfg.baseRel}/stage-${stage}/words.json`;
      const lessonsRel = `${cfg.baseRel}/stage-${stage}/lessons.json`;
      const readingsRel = `${cfg.baseRel}/stage-${stage}/readings.json`;

      const words = loadWordList(path.join(repoRoot, wordsRel));
      const wordById = new Map(words.map((w) => [w.id, w]));
      const wordByHanzi = new Map(words.map((w) => [w.hanzi, w]));

      const lessons = loadLessonList(path.join(repoRoot, lessonsRel));
      for (const lesson of lessons) {
        const lessonWords = (lesson.newWords ?? [])
          .map((id) => wordById.get(id))
          .filter((w): w is WordItem => Boolean(w));

        // 1) Bài tập tĩnh `exercises[]`
        for (const ex of lesson.exercises ?? []) {
          const matchedWord =
            (ex.hanziPrompt ? wordByHanzi.get(ex.hanziPrompt) : undefined) ??
            (ex.answer ? wordByHanzi.get(ex.answer) : undefined) ??
            lessonWords[0];
          const canonicalAnswer =
            typeof ex.answer === 'string' && ex.answer.trim().length > 0
              ? ex.answer
              : Array.isArray(ex.pairs) && ex.pairs.length > 0
                ? ex.pairs.map((p) => `${p.hanzi}=${p.vi}`).join('; ')
                : ex.audioText || ex.hanziPrompt || '';
          out.push({
            exportId: `zh:static:${cfg.track}:s${stage}:${lesson.id}:${ex.id}`,
            layer: 'static',
            lang: 'zh',
            track: cfg.track,
            stage,
            unitOrTopicId: lesson.topicId,
            lessonRef: lesson.id,
            kind: ex.kind,
            prompt: {
              promptVi: ex.promptVi,
              stimulus: ex.hanziPrompt || ex.audioText || ex.audio,
              readingOrPinyin: ex.pinyinPrompt,
              options: ex.options?.map((o) => ({ label: o.label, sub: o.sub, value: o.value })),
              bankTiles: ex.tiles,
              pairs: ex.pairs?.map((p) => ({ left: p.hanzi, right: p.vi, reading: p.pinyin })),
            },
            answer: {
              canonical: canonicalAnswer,
              explainVi: ex.explainVi,
            },
            source: {
              file: lessonsRel,
              wordId: matchedWord?.id,
              text: matchedWord?.hanzi ?? ex.hanziPrompt ?? ex.audioText,
              reading: matchedWord?.pinyin ?? ex.pinyinPrompt,
              meaningVi: matchedWord?.meaningVi,
              exampleTarget: matchedWord?.examples?.[0]?.hanzi,
              exampleReading: matchedWord?.examples?.[0]?.pinyin,
              exampleVi: matchedWord?.examples?.[0]?.vi,
              passageTitle: lesson.title,
            },
          });
        }

        // 1b) Hội thoại nhập vai tĩnh `roleplay[]`
        (lesson.roleplay ?? []).forEach((rp, rpIdx) => {
          const correctOpt = rp.options?.find((o) => o.correct);
          const canonical = rp.expectedHanzi || correctOpt?.hanzi || '';
          if (!canonical) return;
          out.push({
            exportId: `zh:static:${cfg.track}:s${stage}:${lesson.id}:rp-${rpIdx + 1}`,
            layer: 'static',
            lang: 'zh',
            track: cfg.track,
            stage,
            unitOrTopicId: lesson.topicId,
            lessonRef: lesson.id,
            kind: 'roleplay-choice',
            prompt: {
              badge: 'Nhập vai hội thoại',
              promptVi: rp.promptVi,
              stimulus: rp.npcHanzi,
              readingOrPinyin: rp.npcPinyin,
              meaningVi: rp.npcVi,
              options: (rp.options ?? []).map((o) => ({
                label: o.hanzi,
                sub: `${o.pinyin} · ${o.vi}`,
                value: o.hanzi,
              })),
            },
            answer: {
              canonical,
              explainVi: correctOpt ? `${correctOpt.hanzi} (${correctOpt.pinyin}) — ${correctOpt.vi}` : undefined,
            },
            source: {
              file: lessonsRel,
              text: rp.npcHanzi,
              reading: rp.npcPinyin,
              meaningVi: rp.npcVi,
              passageTitle: lesson.title,
            },
          });
        });

        // 1c) Câu hỏi kiểm tra chặng `stageTestItems[]`
        for (const stItem of lesson.stageTestItems ?? []) {
          out.push({
            exportId: `zh:static:${cfg.track}:s${stage}:${lesson.id}:test:${stItem.id}`,
            layer: 'static',
            lang: 'zh',
            track: cfg.track,
            stage,
            unitOrTopicId: lesson.topicId,
            lessonRef: lesson.id,
            kind: `stage-test:${stItem.skill}`,
            prompt: {
              badge: `Kiểm tra chặng · ${stItem.skill}`,
              promptVi: stItem.promptVi,
              stimulus: stItem.passageHanzi || stItem.audioText || stItem.writingChar?.char,
              readingOrPinyin: stItem.passagePinyin || stItem.writingChar?.pinyin,
              meaningVi: stItem.passageVi || stItem.writingChar?.meaningVi,
              options: stItem.options?.map((o) => ({ label: o.label, value: o.value })),
            },
            answer: {
              canonical: stItem.answer,
              explainVi: stItem.explainVi,
            },
            source: {
              file: lessonsRel,
              text: stItem.passageHanzi || stItem.audioText || stItem.writingChar?.char,
              reading: stItem.passagePinyin || stItem.writingChar?.pinyin,
              meaningVi: stItem.passageVi || stItem.writingChar?.meaningVi,
              passageTitle: lesson.title,
            },
          });
        }

        // 2) Mẫu câu điền chỗ trống tĩnh `patterns[]`
        for (const pat of lesson.patterns ?? []) {
          if (!pat.slots?.answerHanzi) continue;
          const matchedWord = wordByHanzi.get(pat.slots.answerHanzi);
          out.push({
            exportId: `zh:static:${cfg.track}:s${stage}:${lesson.id}:pat:${pat.id}`,
            layer: 'static',
            lang: 'zh',
            track: cfg.track,
            stage,
            unitOrTopicId: lesson.topicId,
            lessonRef: lesson.id,
            kind: 'pattern-cloze',
            prompt: {
              badge: 'Mẫu câu ngữ pháp',
              promptVi: pat.slots.promptVi || 'Chọn từ thích hợp điền vào ô trống:',
              stimulus: pat.frame,
              readingOrPinyin: pat.pinyin,
              meaningVi: pat.meaningVi,
              options: (pat.slots.choices ?? []).map((c) => ({
                label: c.hanzi,
                sub: `${c.pinyin} · ${c.vi}`,
                value: c.hanzi,
              })),
            },
            answer: {
              canonical: pat.slots.answerHanzi,
              explainVi: `${pat.exampleHanzi} (${pat.examplePinyin}) — ${pat.exampleVi}`,
            },
            source: {
              file: lessonsRel,
              wordId: matchedWord?.id,
              text: pat.slots.answerHanzi,
              reading: matchedWord?.pinyin,
              meaningVi: matchedWord?.meaningVi,
              exampleTarget: pat.exampleHanzi,
              exampleReading: pat.examplePinyin,
              exampleVi: pat.exampleVi,
              passageTitle: lesson.title,
            },
          });
        }
      }

      // 3) Câu hỏi đọc hiểu `readings.json`
      const readings = loadReadingList(path.join(repoRoot, readingsRel));
      for (const reading of readings) {
        const excerpt = excerptParagraphs(reading.paragraphs);
        for (const rq of reading.questions ?? []) {
          const ansIdx = typeof rq.answer === 'number' ? rq.answer : undefined;
          const canonical =
            ansIdx !== undefined && Array.isArray(rq.options) && rq.options[ansIdx] !== undefined
              ? rq.options[ansIdx]
              : String(rq.answer ?? '');
          out.push({
            exportId: `zh:static:${cfg.track}:s${stage}:reading:${reading.id}:${rq.id}`,
            layer: 'static',
            lang: 'zh',
            track: cfg.track,
            stage,
            unitOrTopicId: reading.topicId,
            lessonRef: reading.id,
            kind: 'reading-comprehension',
            prompt: {
              badge: 'Đọc hiểu',
              promptVi: rq.q,
              stimulus: reading.title,
              options: (rq.options ?? []).map((opt, idx) => ({
                label: opt,
                value: String(idx),
              })),
            },
            answer: {
              canonical,
              answerIndex: ansIdx,
              explainVi: rq.explainVi,
            },
            source: {
              file: readingsRel,
              passageTitle: reading.title,
              passageExcerpt: excerpt,
            },
          });
        }
      }
    }
  }

  return out;
}

function exportLangStatic(lang: 'en' | 'ja', course: LangCourseBundle): ExerciseBankExportItem[] {
  const sourceFile = lang === 'en' ? 'src/data/lang/englishCourse.ts' : 'src/data/lang/japaneseCourse.ts';
  const out: ExerciseBankExportItem[] = [...exportFoundationStatic(lang)];

  for (const unit of course.units) {
    for (const pat of unit.patterns ?? []) {
      out.push({
        exportId: `${lang}:static:u${unit.id}:pat:${pat.id}`,
        layer: 'static',
        lang,
        track: 'main',
        stage: unit.stage,
        unitOrTopicId: unit.id,
        lessonRef: `u${unit.id}:pat`,
        kind: 'pattern-cloze',
        prompt: {
          badge: 'Mẫu câu ngữ pháp',
          promptVi: pat.promptVi,
          stimulus: pat.frame,
          readingOrPinyin: pat.exampleReading,
          meaningVi: pat.exampleVi,
          options: pat.choices.map((c) => ({
            label: c.text,
            sub: c.sub ? `${c.sub} · ${c.vi}` : c.vi,
            value: c.text,
          })),
        },
        answer: {
          canonical: pat.answer,
          explainVi: `${pat.exampleTarget} — ${pat.exampleVi}`,
        },
        source: {
          file: sourceFile,
          text: pat.answer,
          exampleTarget: pat.exampleTarget,
          exampleReading: pat.exampleReading,
          exampleVi: pat.exampleVi,
          passageTitle: unit.title,
        },
      });
    }
  }

  for (const unit of course.units) {
    const story = unit.story;
    if (story) {
      const excerpt = story.lines
        .map((l) => `${l.speaker}: ${l.target}`)
        .join(' / ')
        .slice(0, 220);
      for (const sq of story.questions ?? []) {
        const canonical = sq.options[sq.answer] !== undefined ? sq.options[sq.answer] : String(sq.answer);
        out.push({
          exportId: `${lang}:static:story:u${unit.id}:${sq.id}`,
          layer: 'static',
          lang,
          track: 'main',
          stage: unit.stage,
          unitOrTopicId: unit.id,
          lessonRef: `story-u${unit.id}`,
          kind: 'reading-comprehension',
          prompt: {
            badge: 'Truyện tương tác',
            promptVi: sq.q,
            stimulus: story.title,
            options: sq.options.map((opt, idx) => ({ label: opt, value: String(idx) })),
          },
          answer: {
            canonical,
            answerIndex: sq.answer,
            explainVi: sq.explainVi,
          },
          source: {
            file: sourceFile,
            passageTitle: story.title,
            passageExcerpt: excerpt,
          },
        });
      }
    }

    const ep = unit.radio;
    if (ep) {
      (ep.roleplay ?? []).forEach((turn, tIdx) => {
        const correctOpt = turn.options.find((o) => o.correct);
        out.push({
          exportId: `${lang}:static:radio:u${unit.id}:turn-${tIdx + 1}`,
          layer: 'static',
          lang,
          track: 'main',
          stage: unit.stage,
          unitOrTopicId: unit.id,
          lessonRef: `radio-u${unit.id}`,
          kind: 'roleplay-choice',
          prompt: {
            badge: 'Radio & Nhập vai',
            promptVi: turn.promptVi,
            stimulus: turn.npcTarget,
            readingOrPinyin: turn.npcPhonetic || turn.npcReading,
            meaningVi: turn.npcVi,
            options: turn.options.map((o) => ({
              label: o.target,
              sub: [o.reading, o.phonetic, o.vi].filter(Boolean).join(' · '),
              value: o.target,
            })),
          },
          answer: {
            canonical: correctOpt?.target ?? '',
            explainVi: correctOpt ? `${correctOpt.target} — ${correctOpt.vi}` : undefined,
          },
          source: {
            file: sourceFile,
            text: turn.npcTarget,
            reading: turn.npcPhonetic || turn.npcReading,
            meaningVi: turn.npcVi,
            passageTitle: ep.title,
          },
        });
      });
    }
  }

  return out;
}

function exportZhDynamic(repoRoot: string, seed: number, lessonsPerTopic: number): ExerciseBankExportItem[] {
  const out: ExerciseBankExportItem[] = [];
  const curriculum = readJsonIfExists<{ stages: Array<{ id: number; topics: Array<{ id: number; title?: string }> }> }>(
    path.join(repoRoot, 'content/curriculum.json'),
  );
  if (!curriculum) return out;

  for (const stageMeta of curriculum.stages) {
    const stage = stageMeta.id as 1 | 2 | 3 | 4;
    const wordsRel = `content/stage-${stage}/words.json`;
    const lessonsRel = `content/stage-${stage}/lessons.json`;
    const words = loadWordList(path.join(repoRoot, wordsRel));
    const lessons = loadLessonList(path.join(repoRoot, lessonsRel));
    if (words.length === 0) continue;

    for (const topic of stageMeta.topics) {
      const micros = buildTopicMicroLessons(topic.id, stageMeta.topics, words, lessons);
      if (micros.length === 0) continue;
      const pickedIndices = Array.from(
        new Set(
          lessonsPerTopic <= 1
            ? [Math.min(micros.length, 2)]
            : [1, Math.min(micros.length, 3)].slice(0, lessonsPerTopic),
        ),
      );

      for (const lessonIdx of pickedIndices) {
        const micro = micros[lessonIdx - 1];
        if (!micro) continue;
        const allowedPool = micros.slice(0, lessonIdx).flatMap((m) => m.words);
        const qs = buildScaffoldedDuoSession({
          stage,
          topicId: topic.id,
          lessonWords: micro.words,
          stagePool: words,
          allowedPool,
          startingLevel: lessonIdx === 1 && topic.id === 1 ? 1 : 3,
          lessonIndex: lessonIdx,
          seed: seed + stage * 1000 + topic.id * 31 + lessonIdx,
        });
        qs.forEach((q, qIdx) => {
          const sw = q.sourceWord;
          out.push({
            exportId: `zh:dynamic:s${stage}:t${topic.id}:l${lessonIdx}:${qIdx + 1}:${q.id}`,
            layer: 'dynamic',
            lang: 'zh',
            track: 'co-ban',
            stage,
            unitOrTopicId: topic.id,
            lessonRef: `co-ban:t${topic.id}:l${lessonIdx}`,
            kind: q.kind,
            prompt: {
              badge: q.badge,
              promptVi: q.promptVi,
              stimulus: q.sentenceHanzi ?? q.hanzi ?? q.strokeChar,
              readingOrPinyin: q.sentencePinyin ?? q.pinyin,
              meaningVi: q.sentenceVi ?? q.meaningVi,
              options: q.options?.map((o) => ({ label: o.label, sub: o.sub, value: o.value })),
              bankTiles: q.bankTiles,
              pairs: q.pairs?.map((p) => ({ left: p.hanzi, right: p.vi, reading: p.pinyin })),
            },
            answer: {
              canonical: q.answer,
              explainVi: q.explainVi,
              coachTipVi: q.coachTipVi,
            },
            source: {
              file: wordsRel,
              wordId: sw?.id,
              text: sw?.hanzi ?? q.sentenceHanzi ?? q.hanzi,
              reading: sw?.pinyin ?? q.sentencePinyin ?? q.pinyin,
              meaningVi: sw?.meaningVi ?? q.sentenceVi ?? q.meaningVi,
              exampleTarget: sw?.examples?.[0]?.hanzi,
              exampleReading: sw?.examples?.[0]?.pinyin,
              exampleVi: sw?.examples?.[0]?.vi,
              passageTitle: topic.title,
            },
          });
        });
      }
    }
  }
  return out;
}

function exportLangDynamic(
  repoRoot: string,
  lang: 'en' | 'ja',
  course: LangCourseBundle,
  seed: number,
  lessonsPerTopic: number,
): ExerciseBankExportItem[] {
  const out: ExerciseBankExportItem[] = [];
  const extraByStage = new Map<1 | 2 | 3 | 4, LangVocabItem[]>();
  for (const st of [1, 2, 3, 4] as const) {
    extraByStage.set(st, loadLangWordList(path.join(repoRoot, `content/${lang}/stage-${st}/words.json`)));
  }
  const allCourseWords = [
    ...course.units.flatMap((u) => u.words),
    ...[1, 2, 3, 4].flatMap((st) => extraByStage.get(st as 1 | 2 | 3 | 4) ?? []),
  ];

  for (const unit of course.units) {
    const extra = extraByStage.get(unit.stage) ?? [];
    const micros = buildLangMicroLessons(unit, extra, lang);
    if (micros.length === 0) continue;
    const pickedSteps = Array.from(
      new Set(
        lessonsPerTopic <= 1
          ? [Math.min(micros.length, 4)]
          : [1, Math.min(micros.length, 4)].slice(0, lessonsPerTopic),
      ),
    );

    const wordsRel = `content/${lang}/stage-${unit.stage}/words.json`;
    const courseRel = lang === 'en' ? 'src/data/lang/englishCourse.ts' : 'src/data/lang/japaneseCourse.ts';
    const courseWordIds = new Set(unit.words.map((w) => w.id));

    for (const stepIndex of pickedSteps) {
      const qs = buildLangLessonSession({
        lang,
        unit,
        stepIndex,
        allCourseWords,
        extraStageWords: extra,
        startingLevel: 3,
        seed: seed + unit.id * 97 + stepIndex * 31,
      });

      qs.forEach((q, qIdx) => {
        const sw = q.sourceWord;
        const srcFile = sw && courseWordIds.has(sw.id) ? courseRel : wordsRel;
        out.push({
          exportId: `${lang}:dynamic:s${unit.stage}:u${unit.id}:s${stepIndex}:${qIdx + 1}:${q.id}`,
          layer: 'dynamic',
          lang,
          track: 'main',
          stage: unit.stage,
          unitOrTopicId: unit.id,
          lessonRef: `u${unit.id}:s${stepIndex}`,
          kind: q.kind,
          prompt: {
            badge: q.badge,
            promptVi: q.promptVi,
            stimulus: q.sentenceTarget ?? q.targetText,
            readingOrPinyin: q.sentenceReading ?? q.reading ?? q.phonetic,
            meaningVi: q.sentenceVi ?? q.meaningVi,
            options: q.options?.map((o) => ({ label: o.label, sub: o.sub, value: o.value })),
            bankTiles: q.bankTiles,
            pairs: q.pairs?.map((p) => ({ left: p.target, right: p.vi, reading: p.phonetic ?? p.reading })),
          },
          answer: {
            canonical: q.answer,
            explainVi: q.explainVi,
            coachTipVi: q.coachTipVi,
          },
          source: {
            file: srcFile,
            wordId: sw?.id,
            text: sw?.text ?? q.sentenceTarget ?? q.targetText,
            reading: sw ? (sw.reading && sw.reading !== sw.text ? `${sw.reading} · ${sw.phonetic}` : sw.phonetic) : (q.reading ?? q.phonetic),
            meaningVi: sw?.meaningVi ?? q.sentenceVi ?? q.meaningVi,
            exampleTarget: sw?.example?.target,
            exampleReading: sw?.example?.reading ?? sw?.example?.phonetic,
            exampleVi: sw?.example?.vi,
            passageTitle: unit.title,
          },
        });
      });
    }
  }

  return out;
}

/**
 * Xuất toàn bộ ngân hàng bài tập (tầng tĩnh 100% + tầng sinh động theo seed cố định) cho cả 3 ngôn ngữ ZH/EN/JA.
 * Trung lập tuyệt đối: chỉ xuất Đề + Đáp án + Nguồn sinh, không tự chấm đúng/sai.
 */
export function exportFullExerciseBank(opts: ExportExerciseBankOptions = {}): ExerciseBankExportBundle {
  const repoRoot = opts.repoRoot ?? process.cwd();
  const langs = opts.langs ?? (['zh', 'en', 'ja'] as const);
  const layers = opts.layers ?? (['static', 'dynamic'] as const);
  const seed = opts.seed ?? 20261209;
  const dynamicLessonsPerTopic = opts.dynamicLessonsPerTopic ?? 2;

  const includeStatic = layers.includes('static');
  const includeDynamic = layers.includes('dynamic');
  const items: ExerciseBankExportItem[] = [];

  if (langs.includes('zh')) {
    if (includeStatic) items.push(...exportZhStatic(repoRoot));
    if (includeDynamic) items.push(...exportZhDynamic(repoRoot, seed, dynamicLessonsPerTopic));
  }
  if (langs.includes('en')) {
    if (includeStatic) items.push(...exportLangStatic('en', ENGLISH_COURSE));
    if (includeDynamic) items.push(...exportLangDynamic(repoRoot, 'en', ENGLISH_COURSE, seed, dynamicLessonsPerTopic));
  }
  if (langs.includes('ja')) {
    if (includeStatic) items.push(...exportLangStatic('ja', JAPANESE_COURSE));
    if (includeDynamic) items.push(...exportLangDynamic(repoRoot, 'ja', JAPANESE_COURSE, seed, dynamicLessonsPerTopic));
  }

  const byLang: Record<ActiveLanguage, number> = { zh: 0, en: 0, ja: 0 };
  const byLayer: Record<ExerciseExportLayer, number> = { static: 0, dynamic: 0 };
  const byKind: Record<string, number> = {};

  for (const it of items) {
    byLang[it.lang] += 1;
    byLayer[it.layer] += 1;
    byKind[it.kind] = (byKind[it.kind] ?? 0) + 1;
  }

  return {
    schemaVersion: 'yubao-exercise-bank-export-v1',
    generatedAt: new Date().toISOString(),
    seed,
    counts: {
      total: items.length,
      byLang,
      byLayer,
      byKind,
    },
    items,
  };
}

function escapeMdCell(raw: string | undefined): string {
  return String(raw ?? '')
    .replace(/\|/g, '\\|')
    .replace(/\r?\n/g, ' ')
    .trim();
}

/**
 * Kết xuất dạng Markdown đọc-rà được trực tiếp cho Gaia (mỗi dòng gồm: Mã · Dạng · Đề & Lựa chọn · Đáp án · Nguồn sinh).
 */
export function renderExerciseBankMarkdown(
  bundle: ExerciseBankExportBundle,
  opts?: { langFilter?: ActiveLanguage; maxItems?: number },
): string {
  const filtered = opts?.langFilter ? bundle.items.filter((i) => i.lang === opts.langFilter) : bundle.items;
  const shown = opts?.maxItems ? filtered.slice(0, opts.maxItems) : filtered;
  const titleLang = opts?.langFilter ? opts.langFilter.toUpperCase() : 'ZH / EN / JA';

  const lines: string[] = [
    `# NGÂN HÀNG BÀI TẬP & ĐÁP ÁN XUẤT RÀ — ${titleLang}`,
    '',
    `- **Schema:** \`${bundle.schemaVersion}\` · **Seed cố định:** \`${bundle.seed}\``,
    `- **Tổng số mục trong tệp này:** \`${shown.length}\` (trên tổng lọc \`${filtered.length}\`)`,
    `- **Lưu ý:** Nguyên liệu trung lập phục vụ Gaia rà đáp án từng mục (không tự kết luận đúng/sai).`,
    '',
    '| Mã mục | Tầng / Chặng | Dạng bài | Đề & Lựa chọn / Thẻ | Đáp án chuẩn & Giải thích | Nguồn từ / câu sinh |',
    '|---|---|---|---|---|---|',
  ];

  for (const it of shown) {
    const promptParts: string[] = [it.prompt.promptVi];
    if (it.prompt.stimulus) promptParts.push(`Đề: "${it.prompt.stimulus}"`);
    if (it.prompt.readingOrPinyin) promptParts.push(`(${it.prompt.readingOrPinyin})`);
    if (it.prompt.options && it.prompt.options.length > 0) {
      promptParts.push(`PA: [${it.prompt.options.map((o) => o.label).join(' / ')}]`);
    }
    if (it.prompt.bankTiles && it.prompt.bankTiles.length > 0) {
      promptParts.push(`Thẻ: [${it.prompt.bankTiles.join(' · ')}]`);
    }
    if (it.prompt.pairs && it.prompt.pairs.length > 0) {
      promptParts.push(`Cặp: ${it.prompt.pairs.map((p) => `${p.left}=${p.right}`).join('; ')}`);
    }

    const ansParts: string[] = [`**${it.answer.canonical}**`];
    if (it.answer.explainVi) ansParts.push(it.answer.explainVi);

    const srcParts: string[] = [`\`${it.source.file}\``];
    if (it.source.wordId) srcParts.push(`id=\`${it.source.wordId}\``);
    if (it.source.text) srcParts.push(`${it.source.text}${it.source.reading ? ` (${it.source.reading})` : ''}`);
    if (it.source.meaningVi) srcParts.push(`= ${it.source.meaningVi}`);
    if (it.source.exampleTarget) srcParts.push(`VD: ${it.source.exampleTarget}`);
    if (it.source.passageTitle && !it.source.wordId) srcParts.push(`Bài: ${it.source.passageTitle}`);

    lines.push(
      `| \`${escapeMdCell(it.exportId)}\` | ${it.layer} · S${it.stage} (${escapeMdCell(it.track)}) | \`${escapeMdCell(it.kind)}\` | ${escapeMdCell(promptParts.join(' · '))} | ${escapeMdCell(ansParts.join(' — '))} | ${escapeMdCell(srcParts.join(' · '))} |`,
    );
  }

  return `${lines.join('\n')}\n`;
}
