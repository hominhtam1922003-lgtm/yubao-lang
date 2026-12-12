import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ENGLISH_COURSE } from '../data/lang/englishCourse';
import { JAPANESE_COURSE } from '../data/lang/japaneseCourse';
import type { LangVocabItem } from '../data/lang/langTypes';
import { FLUENT_ILLUSTRATION_COUNT } from '../data/fluentEmojiIndex';
import { BESPOKE_CONCEPT_RULES } from '../data/vocabConceptSvgs';
import type { CurriculumMeta, LessonItem, WordItem } from '../types/curriculum';
import type { AgeBand } from './ageBandPolicy';
import { filterLangWordsForAgeBand, filterZhWordsForAgeBand, isUnitAllowedForAgeBand } from './ageContentGate';
import { buildScaffoldedDuoSession, buildTopicMicroLessons } from './duoSessionGenerator';
import { getVisualCueForMeaning, renderConceptVisualBadgeHtml } from './earlyLearnerAdapter';
import { buildLangLessonSession, buildLangMicroLessons } from './langCourseEngine';
import {
  buildTaughtLexicon,
  buildUnitGrammarLexiconText,
  validateBankTilesAgainstTaught,
  validateSentenceAgainstTaught,
  validateSentenceTopicRelevance,
} from './sentenceCurriculumGate';

const REPO_ROOT = path.resolve(__dirname, '../..');
const ALL_BANDS: AgeBand[] = ['4-6', '7-11', '12+', 'adult'];

function readJson<T>(relPath: string): T {
  return JSON.parse(fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8')) as T;
}

function loadMergedZhStageWords(track: string, stage: number): WordItem[] {
  const baseWords = readJson<WordItem[]>(`content/stage-${stage}/words.json`);
  if (track === 'co-ban') return baseWords;
  const trackWords = readJson<WordItem[]>(`content/tracks/${track}/stage-${stage}/words.json`);
  const trackByHanzi = new Map(trackWords.map((w) => [w.hanzi, w]));
  const baseHanzi = new Set(baseWords.map((w) => w.hanzi));
  const merged = baseWords.map((w) => trackByHanzi.get(w.hanzi) ?? w);
  merged.push(...trackWords.filter((w) => !baseHanzi.has(w.hanzi)));
  return merged;
}

function readLangStageWords(lang: 'en' | 'ja', stage: number): LangVocabItem[] {
  const raw = readJson<LangVocabItem[] | { words: LangVocabItem[] }>(`content/${lang}/stage-${stage}/words.json`);
  return Array.isArray(raw) ? raw : (raw.words ?? []);
}

function normalizeSvgMarkup(svg: string): string {
  return String(svg ?? '')
    .replace(/\s+/g, ' ')
    .replace(/>\s+</g, '><')
    .trim();
}

describe('Tab 2 — Minh hoạ 3 ngôn ngữ & Cổng Xếp Câu Giáo Trình Tuyệt Đối', () => {
  it('1. Phân tách chính xác từ dễ nhầm (想/车/车站/问题/吧/该/向/时候/时间), nhãn Lịch/Giờ & huy hiệu SVG không cắt chữ', () => {
    const s1Words = readJson<WordItem[]>('content/stage-1/words.json');
    const gai = s1Words.find((w) => w.id === 'w3-052');
    expect(gai?.hanzi).toBe('该');
    expect(gai?.partOfSpeech).toBe('Động từ');

    expect(getVisualCueForMeaning('nhớ / muốn', '想').id).toBe('state-want');
    expect(getVisualCueForMeaning('xe cộ / ô tô / tàu', '车').id).toBe('trans-car');
    expect(getVisualCueForMeaning('trạm xe / bến xe', '车站').id).toBe('trans-station');
    expect(getVisualCueForMeaning('vấn đề / câu hỏi', '问题').id).toBe('obj-question-issue');
    expect(getVisualCueForMeaning('nhé / đi / nhỉ', '吧').id).toBe('word-card');
    expect(getVisualCueForMeaning('nên / cần phải', '该').id).toBe('word-card');
    expect(getVisualCueForMeaning('hướng về / về phía', '向').id).toBe('word-card');
    expect(getVisualCueForMeaning('lúc / khi', '时候').id).toBe('word-card');
    expect(getVisualCueForMeaning('thời gian', '时间').id).toBe('word-card');

    const posChecks = [
      { meaning: 'nhé / đi / nhỉ', target: '吧', pos: 'Trợ từ', tokens: ['TRỢ', 'TỪ'] },
      { meaning: 'nên / cần phải', target: '该', pos: 'Động từ', tokens: ['TRỢ', 'Đ.TỪ'] },
      { meaning: 'hướng về / về phía', target: '向', pos: 'Giới từ', tokens: ['GIỚI', 'TỪ'] },
      { meaning: 'thời gian', target: '时间', pos: 'Danh từ', tokens: ['DANH', 'TỪ'] },
      { meaning: 'lúc / khi', target: '时候', pos: 'Danh từ', tokens: ['DANH', 'TỪ'] },
      { meaning: 'ý nghĩa', target: 'meaning', pos: 'n', tokens: ['DANH', 'TỪ'] },
      { meaning: 'phát âm', target: 'pronounce', pos: 'v', tokens: ['ĐỘNG', 'TỪ'] },
      { meaning: 'bản xứ', target: 'native', pos: 'adj', tokens: ['TÍNH', 'TỪ'] },
      { meaning: 'sau này / lát nữa', target: 'later', pos: 'adv', tokens: ['PHÓ', 'TỪ'] },
      { meaning: 'trong cái rủi có cái may', target: 'a blessing in disguise', pos: 'idiom', tokens: ['CỤM', 'TỪ'] },
      { meaning: 'nấu / làm ra', target: '作る', pos: '', tokens: ['ĐỘNG', 'TỪ'] },
      { meaning: 'kỹ lưỡng / tỉ mỉ', target: '細かい', pos: '', tokens: ['TÍNH', 'TỪ'] },
      { meaning: 'chiến lược', target: '戦略', pos: '', tokens: ['DANH', 'TỪ'] },
    ];
    for (const pc of posChecks) {
      const html = renderConceptVisualBadgeHtml(pc.meaning, pc.target, 40, pc.pos);
      expect(html).toContain('is-pos-badge');
      expect(html).toContain('<svg viewBox="0 0 48 48"');
      for (const t of pc.tokens) expect(html).toContain(t);
    }

    const ruleById = new Map(BESPOKE_CONCEPT_RULES.map((r) => [r.id, r]));
    const timeLabels: Array<[string, string]> = [
      ['cal-day-num', 'NGÀY'],
      ['cal-week', 'TUẦN'],
      ['cal-month', 'THÁNG'],
      ['cal-year', 'NĂM'],
      ['cal-weekend', 'CUỐI'],
      ['cal-everyday', 'MỖI'],
      ['time-hour-clock', 'GIỜ'],
      ['time-duration-hour', '1 GIỜ'],
      ['time-minute', 'PHÚT'],
      ['time-second', 'GIÂY'],
    ];
    const seenCalTime = new Set<string>();
    for (const [id, lbl] of timeLabels) {
      const rule = ruleById.get(id);
      expect(rule, `Thiếu rule ${id}`).toBeDefined();
      expect(rule!.svg).toContain(lbl);
      const norm = normalizeSvgMarkup(rule!.svg);
      expect(seenCalTime.has(norm), `Trùng SVG lịch/giờ ${id}`).toBe(false);
      seenCalTime.add(norm);
    }
  });

  it('2. Giữ đúng 8 Fluent pack >= 300 hình độc nhất & 0 va chạm minh hoạ trên 100% micro-lessons ZH/EN/JA × 4 nhóm tuổi', () => {
    const fluentDir = path.join(REPO_ROOT, 'public', 'illustrations', 'fluent');
    const packFiles = fs.readdirSync(fluentDir).filter((f) => /^pack-.*\.json$/.test(f)).sort();
    expect(packFiles).toHaveLength(8);

    const fluentSvgByCue = new Map<string, string>();
    const uniqueArtworks = new Set<string>();
    for (const pf of packFiles) {
      const data = JSON.parse(fs.readFileSync(path.join(fluentDir, pf), 'utf8')) as Record<string, string>;
      for (const [cueId, svg] of Object.entries(data)) {
        const norm = normalizeSvgMarkup(svg);
        fluentSvgByCue.set(cueId, norm);
        uniqueArtworks.add(norm);
      }
    }
    expect(FLUENT_ILLUSTRATION_COUNT).toBe(fluentSvgByCue.size);
    expect(uniqueArtworks.size).toBe(fluentSvgByCue.size);
    expect(uniqueArtworks.size).toBeGreaterThanOrEqual(300);

    const collisions: string[] = [];
    const inspectLesson = (tag: string, items: Array<{ target: string; meaningVi: string; partOfSpeech?: string }>) => {
      const seenCue = new Map<string, { target: string; meaningKey: string; meaningVi: string }>();
      const seenArt = new Map<string, { target: string; cueId: string; meaningKey: string }>();
      for (const item of items) {
        const cue = getVisualCueForMeaning(item.meaningVi, item.target);
        const badge = renderConceptVisualBadgeHtml(item.meaningVi, item.target, 40, item.partOfSpeech ?? '');
        expect(badge).toContain('<svg');
        if (cue.id === 'word-card') continue;
        const meaningKey = item.meaningVi.trim().toLowerCase().replace(/\s+/g, ' ');
        const prevCue = seenCue.get(cue.id);
        if (prevCue && prevCue.meaningKey !== meaningKey) {
          collisions.push(`${tag}: ${cue.id} (${prevCue.target} vs ${item.target})`);
        } else if (!prevCue) {
          seenCue.set(cue.id, { target: item.target, meaningKey, meaningVi: item.meaningVi });
        }
        const art = fluentSvgByCue.get(cue.id) ?? normalizeSvgMarkup(cue.svg);
        const prevArt = seenArt.get(art);
        if (prevArt && prevArt.meaningKey !== meaningKey && prevArt.cueId !== cue.id) {
          collisions.push(`${tag}: art(${prevArt.cueId}=${item.target})`);
        } else if (!prevArt) {
          seenArt.set(art, { target: item.target, cueId: cue.id, meaningKey });
        }
      }
    };

    for (const track of ['co-ban', 'bct', 'nang-cao']) {
      const curPath = track === 'co-ban' ? 'content/curriculum.json' : `content/curriculum-${track}.json`;
      const curriculum = readJson<CurriculumMeta>(curPath);
      const wordsByStage = new Map<number, WordItem[]>();
      const lessonsByStage = new Map<number, LessonItem[]>();
      for (const st of curriculum.stages) {
        wordsByStage.set(st.id, loadMergedZhStageWords(track, st.id));
        lessonsByStage.set(
          st.id,
          readJson<LessonItem[]>(
            track === 'co-ban'
              ? `content/stage-${st.id}/lessons.json`
              : `content/tracks/${track}/stage-${st.id}/lessons.json`,
          ),
        );
      }
      for (const band of ALL_BANDS) {
        for (const st of curriculum.stages) {
          if (band === '4-6' && st.id !== 1) continue;
          const stageW = filterZhWordsForAgeBand(wordsByStage.get(st.id) ?? [], band);
          const stageL = lessonsByStage.get(st.id) ?? [];
          for (const topic of st.topics) {
            if (!isUnitAllowedForAgeBand('zh', st.id, topic.id, band)) continue;
            for (const ml of buildTopicMicroLessons(topic.id, st.topics, stageW, stageL)) {
              inspectLesson(
                `ZH:${track}:S${st.id}:T${topic.id}:L${ml.lessonIndex}(${band})`,
                ml.words.map((w) => ({ target: w.hanzi, meaningVi: w.meaningVi, partOfSpeech: w.partOfSpeech })),
              );
            }
          }
        }
      }
    }

    for (const { lang, course } of [
      { lang: 'en' as const, course: ENGLISH_COURSE },
      { lang: 'ja' as const, course: JAPANESE_COURSE },
    ]) {
      const extraByStage = new Map([1, 2, 3, 4].map((s) => [s, readLangStageWords(lang, s)]));
      for (const band of ALL_BANDS) {
        for (const unit of course.units) {
          if (!isUnitAllowedForAgeBand(lang, unit.stage, unit.id, band)) continue;
          const stageExtra = filterLangWordsForAgeBand(extraByStage.get(unit.stage) ?? [], band);
          const filteredUnit = { ...unit, words: filterLangWordsForAgeBand(unit.words, band) };
          for (const ml of buildLangMicroLessons(filteredUnit, stageExtra, lang, { ageBand: band })) {
            inspectLesson(
              `${lang.toUpperCase()}:U${unit.id}:S${ml.stepIndex}(${band})`,
              ml.words.map((w) => ({
                target: w.text,
                meaningVi: w.meaningVi,
                partOfSpeech: w.pos ?? (w as { partOfSpeech?: string }).partOfSpeech,
              })),
            );
          }
        }
      }
    }

    expect(collisions).toEqual([]);
  });

  it('3. Negative test: cổng tự động BẮT BUỘC chặn câu chứa từ/chữ chưa học trên cả 3 ngôn ngữ ZH/EN/JA', () => {
    const enLex = buildTaughtLexicon({
      lang: 'en',
      allowedWords: [{ text: 'hello' }, { text: 'morning' }, { text: 'name' }],
      unitOrTopicId: 1,
      stage: 1,
    });
    const badEn = validateSentenceAgainstTaught('en', 'I am curious about her birthday at the market', enLex);
    expect(badEn.ok).toBe(false);
    expect(badEn.unknownTokens).toEqual(expect.arrayContaining(['curious', 'birthday', 'market']));

    const zhLex = buildTaughtLexicon({
      lang: 'zh',
      allowedWords: [{ hanzi: '你' }, { hanzi: '好' }, { hanzi: '我' }],
      unitOrTopicId: 1,
      stage: 1,
    });
    const badZh = validateSentenceAgainstTaught('zh', '我在图书馆学习', zhLex);
    expect(badZh.ok).toBe(false);
    expect(badZh.unknownTokens.length).toBeGreaterThan(0);

    const jaLex = buildTaughtLexicon({
      lang: 'ja',
      allowedWords: [{ text: 'こんにちは', reading: 'こんにちは' }],
      unitOrTopicId: 1,
      stage: 1,
    });
    const badJa = validateSentenceAgainstTaught('ja', '図書館で新聞を読みます', jaLex);
    expect(badJa.ok).toBe(false);
    expect(badJa.unknownTokens.length).toBeGreaterThan(0);
  });

  it('4. Quét tích luỹ toàn giáo trình ZH/EN/JA (tính cả EN 1/5): 0 từ chưa dạy, 0 thẻ nhiễu ngoài bài, 0 câu lạc chủ đề', () => {
    const violations: string[] = [];
    const ZH_SENT_KINDS = new Set(['listen-tap', 'word-bank', 'translate-zh-vi', 'cloze-blank', 'quick-speak']);
    const LANG_SENT_KINDS = new Set(['listen-tap', 'translate-to-target', 'translate-to-vi', 'pattern-cloze', 'quick-speak']);

    for (const track of ['co-ban', 'nang-cao', 'bct']) {
      const curPath = track === 'co-ban' ? 'content/curriculum.json' : `content/curriculum-${track}.json`;
      const curriculum = readJson<CurriculumMeta>(curPath);
      const stageData = curriculum.stages.map((st) => ({
        stage: st,
        words: loadMergedZhStageWords(track, st.id),
        lessons: readJson<LessonItem[]>(
          track === 'co-ban'
            ? `content/stage-${st.id}/lessons.json`
            : `content/tracks/${track}/stage-${st.id}/lessons.json`,
        ),
      }));

      for (const startingLevel of [1, 2]) {
        const taught: WordItem[] = [];
        const seenIds = new Set<string>();
        for (const { stage: st, words: stageWords, lessons: stageLessons } of stageData) {
          for (const topic of st.topics) {
            const topicLesson = stageLessons.find((l) => l.topicId === topic.id);
            const unitTaught: WordItem[] = [];
            for (const ml of buildTopicMicroLessons(topic.id, st.topics, stageWords, stageLessons)) {
              const prevWords = taught.slice(-8);
              for (const w of ml.words) {
                if (!seenIds.has(w.id)) {
                  seenIds.add(w.id);
                  taught.push(w);
                }
                unitTaught.push(w);
              }
              const grammarObj = topicLesson?.grammarSpotlight;
              const grammarText = grammarObj
                ? [grammarObj.title, grammarObj.formula, grammarObj.explainVi, grammarObj.vsVietnameseVi ?? ''].join(' ')
                : '';
              const lex = buildTaughtLexicon({
                lang: 'zh',
                allowedWords: taught,
                grammarText,
                unitOrTopicId: topic.id,
                stage: st.id,
              });
              const qs = buildScaffoldedDuoSession({
                topicId: topic.id,
                stage: st.id,
                lessonWords: ml.words,
                recapWords: prevWords,
                stagePool: stageWords,
                grammar: grammarObj,
                patterns: topicLesson?.patterns ?? [],
                allowedPool: taught,
                lessonIndex: ml.lessonIndex,
                startingLevel,
                seed: 20261212 + st.id * 1000 + topic.id * 37 + ml.lessonIndex * 7 + startingLevel,
              });
              for (const q of qs) {
                if (q.hasUntaughtDistractor || q.options?.some((o) => o.untaught)) {
                  violations.push(`ZH:${track}:S${st.id}:T${topic.id}:L${ml.lessonIndex}:${q.id}:untaught-distractor`);
                }
                if (!ZH_SENT_KINDS.has(q.kind)) continue;
                const sent = q.kind === 'quick-speak' ? (q.hanzi ?? '') : (q.sentenceHanzi ?? q.hanzi ?? '');
                if (sent && !validateSentenceAgainstTaught('zh', sent, lex).ok) {
                  violations.push(`ZH:${track}:S${st.id}:T${topic.id}:L${ml.lessonIndex}:${q.id}:${sent}`);
                }
                if ((q.kind === 'listen-tap' || q.kind === 'word-bank') && q.bankTiles) {
                  const chk = validateBankTilesAgainstTaught('zh', q.bankTiles, lex);
                  if (!chk.ok) violations.push(`ZH-tile:${q.id}:${chk.unknownTiles.join(',')}`);
                }
              }
            }
          }
        }
      }
    }

    for (const { lang, course } of [
      { lang: 'en' as const, course: ENGLISH_COURSE },
      { lang: 'ja' as const, course: JAPANESE_COURSE },
    ]) {
      const extraByStage = new Map([1, 2, 3, 4].map((s) => [s, readLangStageWords(lang, s)]));
      const allCourseWords = [
        ...course.units.flatMap((u) => u.words),
        ...[1, 2, 3, 4].flatMap((s) => extraByStage.get(s) ?? []),
      ];

      for (const startingLevel of [1, 2]) {
        const taught: LangVocabItem[] = [];
        const seenIds = new Set<string>();
        for (const unit of course.units) {
          const extraStageWords = extraByStage.get(unit.stage) ?? [];
          const unitTaught: LangVocabItem[] = [];
          for (const ml of buildLangMicroLessons(unit, extraStageWords, lang)) {
            for (const w of ml.words) {
              if (!seenIds.has(w.id)) {
                seenIds.add(w.id);
                taught.push(w);
              }
              unitTaught.push(w);
            }
            const lex = buildTaughtLexicon({
              lang,
              allowedWords: taught,
              grammarText: buildUnitGrammarLexiconText(unit.grammar),
              unitOrTopicId: unit.id,
              stage: unit.stage,
            });
            const qs = buildLangLessonSession({
              lang,
              unit,
              stepIndex: ml.stepIndex,
              allCourseWords,
              extraStageWords,
              allowedPool: taught,
              startingLevel,
              seed: 20261212 + unit.id * 100 + ml.stepIndex * 11 + startingLevel,
            });

            if (lang === 'en' && unit.id === 1 && (ml.stepIndex === 1 || ml.stepIndex === 5)) {
              const serialized = JSON.stringify(
                qs.map((q) => ({
                  targetText: q.targetText,
                  sentenceTarget: q.sentenceTarget,
                  bankTiles: q.bankTiles,
                  options: q.options?.map((o) => o.label),
                  pairs: q.pairs?.map((p) => p.target),
                  explainVi: q.explainVi,
                })),
              ).toLowerCase();
              const banned = ml.stepIndex === 1 ? ['curious', 'birthday', 'market', 'classmate'] : ['curious', 'market'];
              for (const b of banned) {
                if (new RegExp(`\\b${b}\\b`, 'i').test(serialized)) {
                  violations.push(`EN:U1:S${ml.stepIndex}:leaked:${b}`);
                }
              }
            }

            for (const q of qs) {
              if (q.options?.some((o) => o.untaught)) {
                violations.push(`${lang}:U${unit.id}:S${ml.stepIndex}:${q.id}:untaught-opt`);
              }
              if (!LANG_SENT_KINDS.has(q.kind)) continue;
              const sent = q.kind === 'quick-speak' ? (q.targetText ?? '') : (q.sentenceTarget ?? q.targetText ?? '');
              if (sent) {
                const res = validateSentenceAgainstTaught(lang, sent, lex);
                if (!res.ok) violations.push(`${lang}:U${unit.id}:S${ml.stepIndex}:${q.id}:${res.unknownTokens.join(',')}`);
                if (q.kind !== 'quick-speak' && q.kind !== 'pattern-cloze') {
                  if (!validateSentenceTopicRelevance(lang, sent, ml.words, unitTaught)) {
                    violations.push(`${lang}-rel:U${unit.id}:S${ml.stepIndex}:${q.id}:${sent}`);
                  }
                }
              }
              if ((q.kind === 'listen-tap' || q.kind === 'translate-to-target') && q.bankTiles) {
                const chk = validateBankTilesAgainstTaught(lang, q.bankTiles, lex);
                if (!chk.ok) violations.push(`${lang}-tile:U${unit.id}:S${ml.stepIndex}:${q.id}:${chk.unknownTiles.join(',')}`);
              }
            }
          }
        }
      }
    }

    expect(violations).toEqual([]);
  }, 120_000);
});
