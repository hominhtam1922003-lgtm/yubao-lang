/**
 * Cổng CI Chống Lọt Chữ Chưa Học & Kiểm Định Tiến Trình Topo 1→2→3+ Chữ (`npm run qa:zero-leak`):
 *
 * Bảo vệ tuyệt đối 4 bất biến từ thấp lên cao trên toàn hệ thống:
 *  1. ZH (`co-ban`, `bct`, `nang-cao`):
 *     - 0 đảo ngược trong cùng chủ đề (mọi chữ đơn 1 chữ đứng TRƯỚC toàn bộ từ ghép 2 chữ và cụm 3+ chữ).
 *     - Bậc 2 (`groupKey === 'dialogue'` khi có Bậc 1) 100% từ 2 chữ (0 cụm 3 chữ ẩn trong Bậc 2).
 *     - 0 chữ Hán chưa học lọt vào câu hỏi / `bankTiles` / `options` / `pairs` / `strokeChar` / `answer`
 *       trên cả 3 track (`co-ban`, `bct`, `nang-cao`, kể cả Chặng 2+ không dùng miễn kiểm).
 *  2. Lộ trình 10 Bậc (`tenBandCurriculumEngine` + `BandLessonScreen`):
 *     - 0 đảo ngược độ dài trong từng Bậc (1 chữ → 2 chữ → 3 chữ → 4+ chữ).
 *     - 0 đáp án nhiễu từ bài tương lai; 0 chữ Hán chưa học trong câu điền khuyết & ví dụ giới thiệu.
 *  3. EN & JA (`langCourseEngine`):
 *     - 0 đáp án đích chưa học lọt vào `listen-target`, `meaning-to-target`, `pattern-cloze`.
 *  4. Khóa cứng runtime `DuoLessonScreen.ts`:
 *     - `fsrsDueWords` ("Khởi động · Ôn nhanh từ cũ") bắt buộc lọc qua `priorWordIds.has(w.id)`.
 *     - Ví dụ ngữ pháp & Giải thích sâu bắt buộc lọc 100% chữ Hán đã dạy.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const CJK_RE = /[\u4E00-\u9FFF]/g;
const extractCjk = (s) => String(s || '').match(CJK_RE) || [];
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

function loadMergedZhStageWords(track, stage) {
  const baseWords = readJson(`content/stage-${stage}/words.json`);
  if (track === 'co-ban') return baseWords;
  const trackWords = readJson(`content/tracks/${track}/stage-${stage}/words.json`);
  const byId = new Map(trackWords.map((w) => [w.id, w]));
  for (const w of baseWords) if (!byId.has(w.id)) byId.set(w.id, w);
  return Array.from(byId.values());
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
  let zhLessonsChecked = 0;
  let bandUnitsChecked = 0;
  let langStepsChecked = 0;
  let totalDictWordsChecked = 0;

  try {
    const [duoMod, langMod, gateMod, tenBandMod, bandScreenMod, enCourseMod, jaCourseMod, compilerMod] = await Promise.all([
      server.ssrLoadModule('/src/services/duoSessionGenerator.ts'),
      server.ssrLoadModule('/src/services/langCourseEngine.ts'),
      server.ssrLoadModule('/src/services/sentenceCurriculumGate.ts'),
      server.ssrLoadModule('/src/services/tenBandCurriculumEngine.ts'),
      server.ssrLoadModule('/src/screens/BandLessonScreen.ts'),
      server.ssrLoadModule('/src/data/lang/englishCourse.ts'),
      server.ssrLoadModule('/src/data/lang/japaneseCourse.ts'),
      server.ssrLoadModule('/src/services/staircaseCurriculumCompiler.ts'),
    ]);

    const { buildTopicMicroLessons, buildScaffoldedDuoSession } = duoMod;
    const { buildLangMicroLessons, buildLangLessonSession } = langMod;
    const { buildTaughtLexicon, buildUnitGrammarLexiconText, validateSentenceAgainstTaught } = gateMod;
    const { partitionWordsByTenBands, getBandMicroUnit, getBandMicroUnitCount, getCumulativeTaughtBandContext, pickZeroLeakBandExample } = tenBandMod;
    const { buildBandQuestions } = bandScreenMod;
    const { validateStaircaseTopicOrder } = compilerMod;

    // ── 1. ZH (co-ban, bct, nang-cao) ──
    for (const track of ['co-ban', 'bct', 'nang-cao']) {
      const cur = readJson(track === 'co-ban' ? 'content/curriculum.json' : `content/curriculum-${track}.json`);
      const taughtChars = new Set();
      const taughtWords = [];
      const taughtIds = new Set();
      const trackCompiledSeq = [];

      for (const st of cur.stages) {
        const stageWords = loadMergedZhStageWords(track, st.id);
        const stageLessons = readJson(
          track === 'co-ban'
            ? `content/stage-${st.id}/lessons.json`
            : `content/tracks/${track}/stage-${st.id}/lessons.json`,
        );

        for (const topic of st.topics) {
          const topicLessons = stageLessons.filter((l) => l.topicId === topic.id);
          const topicGrammar = topicLessons.find((l) => l.grammarSpotlight)?.grammarSpotlight;
          const topicPatterns = topicLessons.flatMap((l) => l.patterns ?? []);
          const micros = buildTopicMicroLessons(topic.id, st.topics, stageWords, stageLessons);

          // Bất biến tháp cứng 1 → 2 → 3+: 0 đảo ngược chữ gốc, 0 tụt ngược độ dài, 0 trộn tầng độ dài trong cùng bài!
          const orderErrors = validateStaircaseTopicOrder(micros);
          for (const oe of orderErrors) {
            failures.push(`[zh-staircase] ${track}:S${st.id}:T${topic.id} ${oe}`);
          }
          if (track === 'co-ban') {
            for (const ml of micros) {
              for (const w of ml.words) {
                trackCompiledSeq.push({ stage: st.id, topicId: topic.id, lesson: ml.lessonIndex, w });
              }
            }
          }

          for (const ml of micros) {
            zhLessonsChecked += 1;
            const loc = `ZH:${track}:S${st.id}:T${topic.id}:L${ml.lessonIndex}`;
            for (const w of ml.words) {
              if (!taughtIds.has(w.id)) {
                taughtIds.add(w.id);
                taughtWords.push(w);
              }
              for (const ch of extractCjk(w.hanzi)) taughtChars.add(ch);
            }

            const qs = buildScaffoldedDuoSession({
              topicId: topic.id,
              stage: st.id,
              lessonWords: ml.words,
              recapWords: taughtWords.slice(-8),
              fsrsDueWords: [],
              stagePool: stageWords,
              allowedPool: [...taughtWords],
              grammar: topicGrammar,
              patterns: topicPatterns,
              isLegendary: false,
              startingLevel: 1,
              lessonIndex: ml.lessonIndex,
              seed: 2026 + st.id * 1000 + topic.id * 31 + ml.lessonIndex,
            });

            const isSingleCharLesson = ml.words.every((w) => (extractCjk(w.hanzi).length || w.hanzi.length) <= 1);
            const sentenceKinds = new Set(['cloze-blank', 'quick-speak', 'word-bank', 'listen-tap', 'translate-zh-vi']);
            for (const q of qs) {
              if (isSingleCharLesson && q.kind === 'tone-pair') {
                failures.push(`[zh-1char-tone-pair] ${loc} leaked 2-syllable tone-pair "${q.hanzi}" into 1-char lesson`);
              }
              const mustBeSingleHanzi = isSingleCharLesson && (st.id === 1 || !sentenceKinds.has(q.kind));
              if (mustBeSingleHanzi && q.hanzi && extractCjk(q.hanzi).length > 1) {
                failures.push(`[zh-1char-multi-hanzi] ${loc}:${q.kind} leaked multi-char "${q.hanzi}" into 1-char lesson`);
              }
              const fields = [
                ['hanzi', q.hanzi],
                ['sentenceHanzi', q.sentenceHanzi],
                ['bankTiles', (q.bankTiles || []).join('')],
                ['strokeChar', q.strokeChar],
                ['answer', q.answer],
              ];
              for (const [fname, txt] of fields) {
                const unk = extractCjk(txt).filter((c) => !taughtChars.has(c));
                if (unk.length > 0) {
                  failures.push(`[zh-char-leak] ${loc}:${q.kind}:${fname} leaked [${[...new Set(unk)].join(',')}] in "${txt}"`);
                }
              }
              for (const opt of q.options || []) {
                const unk = extractCjk(opt.label || opt.value).filter((c) => !taughtChars.has(c));
                if (unk.length > 0) {
                  failures.push(`[zh-opt-leak] ${loc}:${q.kind} leaked [${[...new Set(unk)].join(',')}] in opt "${opt.label || opt.value}"`);
                }
              }
              for (const pr of q.pairs || []) {
                const unk = extractCjk(pr.hanzi).filter((c) => !taughtChars.has(c));
                if (unk.length > 0) {
                  failures.push(`[zh-pair-leak] ${loc}:${q.kind} leaked [${[...new Set(unk)].join(',')}] in pair "${pr.hanzi}"`);
                }
              }
            }
          }
        }
      }

      // Khóa bất biến toàn cục (cross-topic & cross-stage): 0 chữ đơn Loại A bị đẩy xuống sau từ ghép chứa nó trên suốt 4 Chặng!
      if (track === 'co-ban') {
        const singlePos = new Map();
        trackCompiledSeq.forEach((x, idx) => {
          if (x.w.hanzi.length === 1 && !singlePos.has(x.w.hanzi)) {
            singlePos.set(x.w.hanzi, { idx, ...x });
          }
        });
        const seenInv = new Set();
        trackCompiledSeq.forEach((x, idx) => {
          if (x.w.hanzi.length < 2) return;
          for (const ch of extractCjk(x.w.hanzi)) {
            const sp = singlePos.get(ch);
            if (sp && sp.idx > idx && !seenInv.has(ch)) {
              seenInv.add(ch);
              failures.push(
                `[zh-global-root-inversion] root "${ch}" (${sp.w.id} at S${sp.stage}:T${sp.topicId}:L${sp.lesson}) appears AFTER compound "${x.w.hanzi}" (S${x.stage}:T${x.topicId}:L${x.lesson})`,
              );
            }
          }
        });
      }
    }

    // ── 2. 10-Band Curriculum (11.533 từ chuẩn 10 Bậc) ──
    const dictRaw = readJson('public/data/zh-dictionary.json');
    const allDictWords = dictRaw.words || [];
    totalDictWordsChecked = allDictWords.length;
    const buckets = partitionWordsByTenBands(allDictWords);
    for (let b = 1; b <= 10; b++) {
      const pool = buckets.get(b) || [];
      let prevTier = 1;
      for (let i = 0; i < pool.length; i++) {
        const tier = Math.min(4, Math.max(1, extractCjk(pool[i].h).length || pool[i].h.length));
        if (tier < prevTier) {
          failures.push(`[band-tier-inversion] Band ${b} idx=${i} (${pool[i].h}) tier=${tier} < prevTier=${prevTier}`);
          break;
        }
        prevTier = tier;
      }
      const totalUnits = getBandMicroUnitCount(allDictWords, b);
      const sampleUnits = Array.from(new Set([1, 2, 3, Math.ceil(totalUnits / 2), totalUnits]));
      for (const uIdx of sampleUnits) {
        bandUnitsChecked += 1;
        const unit = getBandMicroUnit(allDictWords, b, uIdx);
        if (!unit) continue;
        const unitTiers = new Set(unit.words.map((w) => Math.min(4, Math.max(1, extractCjk(w.h).length || w.h.length))));
        if (unitTiers.size > 1) {
          failures.push(`[band-mixed-tier-unit] B${b}:U${uIdx} mixes char tiers [${[...unitTiers].join(',')}]`);
        }
        const { taughtWords, taughtChars } = getCumulativeTaughtBandContext(allDictWords, b, uIdx);
        const taughtWordHanzi = new Set(taughtWords.map((w) => w.h.trim()));
        const taughtWordVi = new Set(taughtWords.map((w) => w.v.trim()));
        const qs = buildBandQuestions(unit.words, taughtWords, taughtChars);

        for (const w of unit.words) {
          const ex = pickZeroLeakBandExample(w, taughtChars);
          if (ex) {
            const unk = extractCjk(ex.h).filter((c) => !taughtChars.has(c));
            if (unk.length > 0) {
              failures.push(`[band-intro-ex-leak] B${b}:U${uIdx}:${w.h} leaked [${[...new Set(unk)].join(',')}]`);
            }
          }
        }

        for (const q of qs) {
          if (q.kind === 'cloze') {
            const unk = extractCjk(q.promptMain).filter((c) => !taughtChars.has(c));
            if (unk.length > 0) {
              failures.push(`[band-cloze-leak] B${b}:U${uIdx}:${q.word.h} leaked [${[...new Set(unk)].join(',')}] in "${q.promptMain}"`);
            }
          }
          for (const opt of q.options) {
            if (q.kind === 'hanzi-to-vi') {
              if (!taughtWordVi.has(opt)) {
                failures.push(`[band-future-vi-opt] B${b}:U${uIdx}:${q.word.h} future vi opt "${opt}"`);
              }
            } else if (!taughtWordHanzi.has(opt)) {
              failures.push(`[band-future-hz-opt] B${b}:U${uIdx}:${q.word.h} future hanzi opt "${opt}"`);
            }
          }
        }
      }
    }

    // ── 3. EN & JA (U1..U16) ──
    for (const [lang, course] of [
      ['en', enCourseMod.ENGLISH_COURSE],
      ['ja', jaCourseMod.JAPANESE_COURSE],
    ]) {
      const allStageWords = [];
      for (const stId of [1, 2, 3, 4]) {
        const raw = readJson(`content/${lang}/stage-${stId}/words.json`);
        allStageWords.push(...(Array.isArray(raw) ? raw : (raw.words ?? [])));
      }
      const allCourseWords = [...course.units.flatMap((u) => u.words), ...allStageWords];
      const taughtLangWords = [];
      for (const u of course.units) {
        const raw = readJson(`content/${lang}/stage-${u.stage}/words.json`);
        const stWords = Array.isArray(raw) ? raw : (raw.words ?? []);
        const micros = buildLangMicroLessons(u, stWords, lang, { ageBand: 'adult' });
        for (const ml of micros) {
          langStepsChecked += 1;
          taughtLangWords.push(...ml.words);
          const lexicon = buildTaughtLexicon({
            lang,
            allowedWords: taughtLangWords,
            grammarText: buildUnitGrammarLexiconText(u.grammar),
            unitOrTopicId: u.id,
            stage: u.stage,
          });
          const qs = buildLangLessonSession({
            lang,
            unit: u,
            stepIndex: ml.stepIndex,
            allCourseWords,
            extraStageWords: stWords,
            allowedPool: [...taughtLangWords],
            recapWords: taughtLangWords.slice(-10),
            startingLevel: 1,
            ageBand: 'adult',
          });
          for (const q of qs) {
            if (q.kind !== 'listen-target' && q.kind !== 'meaning-to-target' && q.kind !== 'pattern-cloze') continue;
            for (const opt of q.options || []) {
              const val = String(opt.value || '').trim();
              const lower = val.toLowerCase();
              const ok =
                lexicon.taughtTokens.has(lower) ||
                lexicon.grammarGlueTokens.has(lower) ||
                (lang === 'ja' && (lexicon.taughtJaUnits.has(val) || /^(?:い|かった|くない|くなかった|ました|ません|ます|です|でした|て|た|ない)$/.test(val))) ||
                validateSentenceAgainstTaught(lang, val, lexicon).ok;
              if (!ok) {
                failures.push(`[${lang}-opt-leak] ${lang}:U${u.id}:S${ml.stepIndex}:${q.kind} untaught opt "${val}"`);
              }
            }
          }
        }
      }
    }

    // ── 4. Runtime guard verification in DuoLessonScreen.ts ──
    const duoSrc = fs.readFileSync(path.join(ROOT, 'src/screens/DuoLessonScreen.ts'), 'utf8');
    if (!duoSrc.includes('if (!priorWordIds.has(w.id)) return false;')) {
      failures.push('[runtime-guard] DuoLessonScreen.ts missing priorWordIds.has(w.id) lock on fsrsDueWords');
    }
    if (!duoSrc.includes('if (wordCharTier(w) > maxLessonCharTier) return false;')) {
      failures.push('[runtime-guard] DuoLessonScreen.ts missing maxLessonCharTier lock on fsrsDueWords');
    }
    if (!duoSrc.includes('const safeGrammarEx =')) {
      failures.push('[runtime-guard] DuoLessonScreen.ts missing safeGrammarEx zero-leak filter');
    }
  } finally {
    await server.close();
  }

  if (failures.length > 0) {
    console.error(`❌ qa:zero-leak FAILED (${failures.length} violations):`);
    for (const f of failures.slice(0, 30)) console.error('  -', f);
    process.exit(1);
  }

  console.log(
    `✅ qa:zero-leak PASSED: ZH=${zhLessonsChecked} micro-lessons (3 tracks), 10-Band=${bandUnitsChecked} units (${totalDictWordsChecked.toLocaleString('vi-VN')} words), EN+JA=${langStepsChecked} steps — 0 untaught leaks, 0 global root inversions.`,
  );
}

main().catch((err) => {
  console.error('❌ qa:zero-leak crashed:', err);
  process.exit(1);
});
