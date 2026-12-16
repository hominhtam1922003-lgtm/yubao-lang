/**
 * Cổng CI Đồng Bộ Thẻ Giới Thiệu ↔ Câu Hỏi Thực Tế (`npm run qa:intro-sync`):
 *
 * Khóa cứng 5 bất biến trên 100% micro-lessons của ZH (co-ban, nang-cao, bct), EN, JA:
 *  1. Mọi bài học nhỏ đều có `words.length <= 6` (0 bài bị cắt ẩn từ #7–#8 ở màn giới thiệu).
 *  2. 100% từ mới hiển thị trên thẻ giới thiệu (`introWords`) đều được luyện trong phiên,
 *     và 0 từ ngoài `introWords` trong cùng bài bị lén đưa vào câu hỏi (kể cả `startingLevel = 1` & `2`).
 *  3. Kịch bản nhảy bài (`fresh jump`, chưa hoàn thành bài trước): 0 rò từ bài trước vào câu hỏi hoặc đáp án nhiễu!
 *  4. Chế độ Mầm non 4–6 tuổi (`adaptDuoLessonForPreschool` / `adaptLangLessonForPreschool`):
 *     100% câu hỏi và 100% đáp án trắc nghiệm chỉ thuộc đúng 3 `coreWords` đã hiện cho bé.
 *  5. Không có tham chiếu `newWords` chết trong `content/stage-1..4/lessons.json` và `content/tracks/**`.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, relPath), 'utf8'));
}

function loadMergedZhStageWords(track, stage) {
  const baseWords = readJson(`content/stage-${stage}/words.json`);
  if (track === 'co-ban') return baseWords;
  const trackWords = readJson(`content/tracks/${track}/stage-${stage}/words.json`);
  const byId = new Map(trackWords.map((w) => [w.id, w]));
  for (const w of baseWords) {
    if (!byId.has(w.id)) byId.set(w.id, w);
  }
  return Array.from(byId.values());
}

function readLangStageWords(lang, stage) {
  const raw = readJson(`content/${lang}/stage-${stage}/words.json`);
  return Array.isArray(raw) ? raw : (raw.words ?? []);
}

async function main() {
  const viteMod = await import(pathToFileURL(path.join(ROOT, 'node_modules/vite/dist/node/index.js')).href);
  const server = await viteMod.createServer({
    root: ROOT,
    logLevel: 'silent',
    server: { middlewareMode: true },
    appType: 'custom',
  });

  const failures = [];
  let zhTotal = 0;
  let enTotal = 0;
  let jaTotal = 0;

  try {
    const [duoMod, langMod, prereqMod, earlyMod, enCourseMod, jaCourseMod] = await Promise.all([
      server.ssrLoadModule('/src/services/duoSessionGenerator.ts'),
      server.ssrLoadModule('/src/services/langCourseEngine.ts'),
      server.ssrLoadModule('/src/services/prereqGraph.ts'),
      server.ssrLoadModule('/src/services/earlyLearnerAdapter.ts'),
      server.ssrLoadModule('/src/data/lang/englishCourse.ts'),
      server.ssrLoadModule('/src/data/lang/japaneseCourse.ts'),
    ]);

    const { buildTopicMicroLessons, buildScaffoldedDuoSession } = duoMod;
    const { buildLangMicroLessons, buildLangLessonSession } = langMod;
    const { getTaughtSet, resolveTaughtWordPool, getLangTaughtSet, resolveLangTaughtWordPool } = prereqMod;
    const { adaptDuoLessonForPreschool, adaptLangLessonForPreschool } = earlyMod;
    const prereqMap = readJson('content/prereq-map.json');

    // ── 1. ZH (co-ban, nang-cao, bct) ──
    for (const track of ['co-ban', 'nang-cao', 'bct']) {
      const cur = readJson(track === 'co-ban' ? 'content/curriculum.json' : `content/curriculum-${track}.json`);
      const prereqNodes = prereqMap.tracks.zh[track] ?? [];

      for (const st of cur.stages) {
        const stageWords = loadMergedZhStageWords(track, st.id);
        const stageLessons = readJson(
          track === 'co-ban'
            ? `content/stage-${st.id}/lessons.json`
            : `content/tracks/${track}/stage-${st.id}/lessons.json`,
        );
        const stageWordIds = new Set(stageWords.map((w) => w.id));

        // Bất biến 5: không có newWords chết trong lessons.json
        for (const l of stageLessons) {
          for (const wid of l.newWords ?? []) {
            if (!stageWordIds.has(wid)) {
              failures.push(`[dead-newWord] ZH:${track}:S${st.id}:${l.id} references missing wordId ${wid}`);
            }
          }
        }

        for (const topic of st.topics) {
          const topicLessons = stageLessons.filter((l) => l.topicId === topic.id);
          const topicGrammar = topicLessons.find((l) => l.grammarSpotlight)?.grammarSpotlight;
          const topicPatterns = topicLessons.flatMap((l) => l.patterns ?? []);
          const micros = buildTopicMicroLessons(topic.id, st.topics, stageWords, stageLessons);

          for (const ml of micros) {
            zhTotal += 1;
            const loc = `ZH:${track}:S${st.id}:T${topic.id}:L${ml.lessonIndex}`;

            // Bất biến 1: words.length <= 6
            if (ml.words.length > 6) {
              failures.push(`[over-6] ${loc} has ${ml.words.length} words (exceeds 6-card intro limit)`);
            }

            const introWords = ml.words.slice(0, 6);
            const introIdSet = new Set(introWords.map((w) => w.id));
            const introHanziSet = new Set(introWords.map((w) => w.hanzi));

            // Bất biến 2 & 3: Fresh jump (0 completed) across startingLevel 1 & 2
            for (const startingLevel of [1, 2]) {
              const futureTopicWordIds = new Set(micros.slice(ml.lessonIndex).flatMap((m) => m.words.map((w) => w.id)));
              const taughtIds = getTaughtSet({
                prereqNodes,
                track,
                completedNodeKeys: [],
                completedUnitIds: [],
                currentTopicId: topic.id,
                currentLessonIndex: ml.lessonIndex,
                currentLessonWords: ml.words,
                recapWords: [],
                includePrerequisiteAncestors: false,
              });
              for (const fid of futureTopicWordIds) taughtIds.delete(fid);
              const allowedPool = resolveTaughtWordPool(stageWords, taughtIds, ml.words).filter(
                (w) => !futureTopicWordIds.has(w.id) && (typeof w.topicId !== 'number' || w.topicId <= topic.id),
              );

              const qs = buildScaffoldedDuoSession({
                topicId: topic.id,
                stage: st.id,
                lessonWords: ml.words,
                recapWords: [],
                fsrsDueWords: [],
                stagePool: stageWords,
                allowedPool,
                grammar: topicGrammar,
                patterns: topicPatterns,
                isLegendary: false,
                startingLevel,
                lessonIndex: ml.lessonIndex,
                seed: 20261216 + st.id * 100 + topic.id * 17 + ml.lessonIndex * 3 + startingLevel,
              });

              const testedIntroIds = new Set();
              for (const q of qs) {
                if (q.sourceWord) {
                  if (introIdSet.has(q.sourceWord.id)) testedIntroIds.add(q.sourceWord.id);
                  else failures.push(`[fresh-target-leak] ${loc}(lv${startingLevel}) ${q.id} asks untaught target "${q.sourceWord.hanzi}"`);
                }
                if (q.pairs) {
                  for (const p of q.pairs) {
                    if (introIdSet.has(p.id)) testedIntroIds.add(p.id);
                    else failures.push(`[fresh-pair-leak] ${loc}(lv${startingLevel}) ${q.id} has pair outside intro "${p.hanzi}"`);
                  }
                }
                if (q.options && q.kind === 'listen-meaning') {
                  for (const o of q.options) {
                    if (!introIdSet.has(o.value)) {
                      failures.push(`[fresh-opt-leak] ${loc}(lv${startingLevel}) ${q.id} has option outside intro "${o.label}"`);
                    }
                  }
                }
                if (q.options && (q.kind === 'listen-hanzi' || q.kind === 'meaning-to-hanzi')) {
                  for (const o of q.options) {
                    if (!introHanziSet.has(o.value)) {
                      failures.push(`[fresh-opt-leak] ${loc}(lv${startingLevel}) ${q.id} has hanzi option outside intro "${o.value}"`);
                    }
                  }
                }
              }
              for (const iw of introWords) {
                if (!testedIntroIds.has(iw.id)) {
                  failures.push(`[intro-never-tested] ${loc}(lv${startingLevel}) intro word "${iw.hanzi}" never tested in session`);
                }
              }

              // Bất biến 4: Preschool 4–6 mode on Stage 1
              if (track === 'co-ban' && st.id === 1 && startingLevel === 1) {
                const adapted = adaptDuoLessonForPreschool(qs, ml.words, stageWords);
                const coreIds = new Set(adapted.coreWords.map((w) => w.id));
                const coreHanzi = new Set(adapted.coreWords.map((w) => w.hanzi));
                for (const pq of adapted.queue) {
                  if (pq.sourceWord && !coreIds.has(pq.sourceWord.id)) {
                    failures.push(`[preschool-target-leak] ${loc} ${pq.id} asks non-core word "${pq.sourceWord.hanzi}"`);
                  }
                  if (pq.options) {
                    for (const o of pq.options) {
                      if (pq.kind === 'listen-meaning' && !coreIds.has(o.value)) {
                        failures.push(`[preschool-opt-leak] ${loc} ${pq.id} has non-core meaning option "${o.label}"`);
                      }
                      if (pq.kind === 'listen-hanzi' && !coreHanzi.has(o.value)) {
                        failures.push(`[preschool-opt-leak] ${loc} ${pq.id} has non-core hanzi option "${o.value}"`);
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }

    // ── 2. EN & JA ──
    for (const { lang, course } of [
      { lang: 'en', course: enCourseMod.ENGLISH_COURSE },
      { lang: 'ja', course: jaCourseMod.JAPANESE_COURSE },
    ]) {
      const extraByStage = new Map([1, 2, 3, 4].map((s) => [s, readLangStageWords(lang, s)]));
      const allWords = [
        ...course.units.flatMap((u) => u.words),
        ...[1, 2, 3, 4].flatMap((s) => extraByStage.get(s) ?? []),
      ];
      const langPrereqNodes = prereqMap.tracks[lang] ?? [];

      for (const unit of course.units) {
        const extraStageWords = extraByStage.get(unit.stage) ?? [];
        const micros = buildLangMicroLessons(unit, extraStageWords, lang);

        for (const ml of micros) {
          if (lang === 'en') enTotal += 1;
          else jaTotal += 1;
          const loc = `${lang.toUpperCase()}:S${unit.stage}:U${unit.id}:S${ml.stepIndex}`;

          if (ml.words.length > 6) {
            failures.push(`[over-6] ${loc} has ${ml.words.length} words`);
          }

          const introWords = ml.words.slice(0, 6);
          const introIdSet = new Set(introWords.map((w) => w.id));
          const introTextSet = new Set(introWords.map((w) => w.text));
          const futureUnitWordIds = new Set(micros.slice(ml.stepIndex).flatMap((m) => m.words.map((w) => w.id)));

          const taughtIds = getLangTaughtSet({
            lang,
            prereqNodes: langPrereqNodes,
            completedSteps: [],
            completedLegendaryUnits: [],
            currentUnitId: unit.id,
            currentStepIndex: ml.stepIndex,
            currentStepWords: ml.words,
            includePrerequisiteAncestors: false,
          });
          for (const fid of futureUnitWordIds) taughtIds.delete(fid);
          const allowedPool = resolveLangTaughtWordPool(allWords, taughtIds, ml.words).filter(
            (w) => !futureUnitWordIds.has(w.id) && (typeof w.unitId !== 'number' || w.unitId <= unit.id),
          );

          const qs = buildLangLessonSession({
            lang,
            unit,
            stepIndex: ml.stepIndex,
            allCourseWords: allWords,
            extraStageWords,
            allowedPool,
            recapWords: [],
            isLegendary: false,
            startingLevel: 1,
            seed: 20261216 + unit.id * 41 + ml.stepIndex * 7,
          });

          const testedIntroIds = new Set();
          for (const q of qs) {
            if (q.sourceWord) {
              if (introIdSet.has(q.sourceWord.id)) testedIntroIds.add(q.sourceWord.id);
              else failures.push(`[fresh-target-leak] ${loc} ${q.id} asks untaught target "${q.sourceWord.text}"`);
            }
            if (q.pairs) {
              for (const p of q.pairs) {
                if (introIdSet.has(p.id)) testedIntroIds.add(p.id);
                else failures.push(`[fresh-pair-leak] ${loc} ${q.id} has pair outside intro "${p.target}"`);
              }
            }
            if (q.options && q.kind === 'listen-meaning') {
              for (const o of q.options) {
                if (!introIdSet.has(o.value)) {
                  failures.push(`[fresh-opt-leak] ${loc} ${q.id} has option outside intro "${o.label}"`);
                }
              }
            }
            if (q.options && (q.kind === 'listen-target' || q.kind === 'meaning-to-target')) {
              for (const o of q.options) {
                if (!introTextSet.has(o.value)) {
                  failures.push(`[fresh-opt-leak] ${loc} ${q.id} has target option outside intro "${o.value}"`);
                }
              }
            }
          }
          for (const iw of introWords) {
            if (!testedIntroIds.has(iw.id)) {
              failures.push(`[intro-never-tested] ${loc} intro word "${iw.text}" never tested`);
            }
          }

          if (unit.stage === 1) {
            const adapted = adaptLangLessonForPreschool(qs, introWords, allWords);
            const coreIds = new Set(adapted.coreWords.map((w) => w.id));
            const coreTexts = new Set(adapted.coreWords.map((w) => w.text));
            for (const pq of adapted.queue) {
              if (pq.sourceWord && !coreIds.has(pq.sourceWord.id)) {
                failures.push(`[preschool-target-leak] ${loc} ${pq.id} asks non-core word "${pq.sourceWord.text}"`);
              }
              if (pq.options) {
                for (const o of pq.options) {
                  if (pq.kind === 'listen-meaning' && !coreIds.has(o.value)) {
                    failures.push(`[preschool-opt-leak] ${loc} ${pq.id} has non-core meaning option "${o.label}"`);
                  }
                  if (pq.kind === 'listen-target' && !coreTexts.has(o.value)) {
                    failures.push(`[preschool-opt-leak] ${loc} ${pq.id} has non-core target option "${o.value}"`);
                  }
                }
              }
            }
          }
        }
      }
    }

    if (failures.length > 0) {
      console.error(`❌ qa:intro-sync FAILED (${failures.length} violations):`);
      for (const f of failures.slice(0, 30)) console.error('  -', f);
      process.exit(1);
    }

    console.log(
      `✅ qa:intro-sync PASSED: ${zhTotal + enTotal + jaTotal} micro-lessons verified (ZH=${zhTotal}, EN=${enTotal}, JA=${jaTotal}) — 0 over-6, 0 intro drops, 0 fresh-jump leaks, 0 preschool leaks, 0 dead newWords.`,
    );
  } finally {
    await server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
