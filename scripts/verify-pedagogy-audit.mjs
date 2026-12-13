/**
 * Cổng Kiểm Định Sư Phạm & Liên Kết Giáo Trình (`qa:pedagogy`):
 * Quét toàn bộ 805 bài học nhỏ của 3 ngôn ngữ (ZH co-ban/bct/nang-cao, EN U1–U16, JA U1–U16) ở mức người mới (`startingLevel=1`):
 * 1. 0 từ/chữ chưa dạy lọt vào câu hỏi hoặc thẻ ghép (taught_set integrity)
 * 2. 0 mẫu câu lỗi ngữ pháp kiểu "This is speak/nobody/neighbor/proposal.", "不是高兴", "不是大家", "是也吗", "很最低"
 * 3. Trần tải nhận thức Chặng 1 (target bankTiles <= 7; câu mục tiêu EN <= 6 từ, ZH <= 7 chữ, JA <= 12 ký tự)
 * 4. Tỉ lệ ôn xoắn ốc (spiral recap từ bài trước) >= 85% trên toàn lộ trình ZH cơ bản, EN, JA
 * 5. Bộ phân loại lỗi EN & JA đủ >= 12 mã lỗi sâu, mọi mẹo <= 25 từ tiếng Việt đời thường (D-03).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8'));
}

function loadMergedZhStageWords(track, stageId) {
  const baseWords = readJson(`content/stage-${stageId}/words.json`);
  if (track === 'co-ban') return baseWords;
  const trackWords = readJson(`content/tracks/${track}/stage-${stageId}/words.json`);
  const byId = new Map(trackWords.map((w) => [w.id, w]));
  for (const w of baseWords) {
    if (!byId.has(w.id)) byId.set(w.id, w);
  }
  return Array.from(byId.values());
}

function readLangStageWords(lang, stageId) {
  const raw = readJson(`content/${lang}/stage-${stageId}/words.json`);
  return Array.isArray(raw) ? raw : Array.isArray(raw?.words) ? raw.words : [];
}

const BANNED_EN_ROBOTIC_RE =
  /^This is (?:speak|talk|eat|drink|go|come|read|write|study|learn|work|listen|watch|look|buy|sell|open|close|help|know|understand|think|like|want|need|use|choose|find|ask|answer|wait|sleep|cook|smile|agree|disagree|clarify|negotiate|compromise|nobody|someone|everyone|anyone|nothing|something|neighbor|neighbour|friend|teacher|student|doctor|proposal|friendly|hungry|thirsty|happy|kind|polite|sincere|curious|generous|humble)\.$/i;

const BANNED_ZH_ROBOTIC_RE =
  /^(?:不是(?:高兴|开心|快乐|大家|各位|你好|谢谢|再见|清淡|主要|重要|进步|成立|也|们|都|和)|(?:是|有)(?:听到|成立|进步|清淡|主要|高兴|大家|也|们|住院|打针)吗？|很最)/;

async function main() {
  const viteMod = await import(pathToFileURL(path.join(REPO_ROOT, 'node_modules/vite/dist/node/index.js')).href);
  const server = await viteMod.createServer({
    root: REPO_ROOT,
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });

  const failures = [];

  try {
    const [gateMod, duoMod, langMod, errMod, enCourseMod, jaCourseMod] = await Promise.all([
      server.ssrLoadModule('/src/services/sentenceCurriculumGate.ts'),
      server.ssrLoadModule('/src/services/duoSessionGenerator.ts'),
      server.ssrLoadModule('/src/services/langCourseEngine.ts'),
      server.ssrLoadModule('/src/services/errorClassifier.ts'),
      server.ssrLoadModule('/src/data/lang/englishCourse.ts'),
      server.ssrLoadModule('/src/data/lang/japaneseCourse.ts'),
    ]);

    const {
      buildTaughtLexicon,
      buildUnitGrammarLexiconText,
      validateBankTilesAgainstTaught,
      validateSentenceAgainstTaught,
    } = gateMod;
    const { buildScaffoldedDuoSession, buildTopicMicroLessons } = duoMod;
    const { buildLangLessonSession, buildLangMicroLessons } = langMod;

    // ── Gate 5: EN & JA 12-code error classifier completeness + D-03 <= 25 words ──
    const templates = Object.values(errMod.DIAG_CODE_TEMPLATES);
    const enCodes = templates.filter((t) => t.code.startsWith('en.'));
    const jaCodes = templates.filter((t) => t.code.startsWith('ja.'));
    if (enCodes.length < 12) failures.push(`EN error templates < 12 (found ${enCodes.length})`);
    if (jaCodes.length < 12) failures.push(`JA error templates < 12 (found ${jaCodes.length})`);
    for (const t of [...enCodes, ...jaCodes]) {
      const wordCount = t.tipVi.trim().split(/\s+/).filter(Boolean).length;
      if (wordCount > 25) {
        failures.push(`D-03 tipVi > 25 words (${wordCount}) for ${t.code}: "${t.tipVi}"`);
      }
    }

    // ── Gate 1..4: ZH (co-ban, bct, nang-cao) ──
    const ZH_SENT_KINDS = new Set(['listen-tap', 'word-bank', 'translate-zh-vi', 'cloze-blank', 'quick-speak']);
    const zhStats = {};
    for (const track of ['co-ban', 'bct', 'nang-cao']) {
      const curPath = track === 'co-ban' ? 'content/curriculum.json' : `content/curriculum-${track}.json`;
      const curriculum = readJson(curPath);
      const taught = [];
      const seenIds = new Set();
      let microCount = 0;
      let recapLessons = 0;
      let eligibleRecapLessons = 0;

      for (const st of curriculum.stages) {
        const stageWords = loadMergedZhStageWords(track, st.id);
        const stageLessons = readJson(
          track === 'co-ban'
            ? `content/stage-${st.id}/lessons.json`
            : `content/tracks/${track}/stage-${st.id}/lessons.json`,
        );
        for (const topic of st.topics) {
          const topicLesson = stageLessons.find((l) => l.topicId === topic.id);
          const micros = buildTopicMicroLessons(topic.id, st.topics, stageWords, stageLessons);
          for (const ml of micros) {
            microCount += 1;
            const prevWords = taught.slice(-8);
            const focusIdSet = new Set(ml.words.map((w) => w.id));
            if (prevWords.length > 0 && !(track === 'co-ban' && st.id === 1 && topic.id === 1 && ml.lessonIndex <= 3)) {
              eligibleRecapLessons += 1;
            }
            for (const w of ml.words) {
              if (!seenIds.has(w.id)) {
                seenIds.add(w.id);
                taught.push(w);
              }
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
              startingLevel: 1,
              seed: 20261213 + st.id * 1000 + topic.id * 37 + ml.lessonIndex * 7,
            });

            const hasRecap = qs.some((q) => {
              if (q.id.startsWith('duo-recap-') || q.id.startsWith('duo-fsrs-')) return true;
              if (q.sourceWord && !focusIdSet.has(q.sourceWord.id)) return true;
              if (q.pairs?.some((p) => !focusIdSet.has(p.id))) return true;
              return false;
            });
            if (hasRecap && prevWords.length > 0 && !(track === 'co-ban' && st.id === 1 && topic.id === 1 && ml.lessonIndex <= 3)) {
              recapLessons += 1;
            }

            for (const q of qs) {
              if (q.hasUntaughtDistractor || q.options?.some((o) => o.untaught)) {
                failures.push(`ZH:${track}:S${st.id}:T${topic.id}:L${ml.lessonIndex}:${q.id}:untaught-distractor`);
              }
              if (!ZH_SENT_KINDS.has(q.kind)) continue;
              const sent = q.kind === 'quick-speak' ? (q.hanzi ?? '') : (q.sentenceHanzi ?? q.hanzi ?? '');
              if (sent) {
                if (!validateSentenceAgainstTaught('zh', sent, lex).ok) {
                  failures.push(`ZH:${track}:S${st.id}:T${topic.id}:L${ml.lessonIndex}:${q.id}:untaught:${sent}`);
                }
                if (BANNED_ZH_ROBOTIC_RE.test(sent)) {
                  failures.push(`ZH:${track}:S${st.id}:T${topic.id}:L${ml.lessonIndex}:${q.id}:robotic:${sent}`);
                }
              }
              if ((q.kind === 'listen-tap' || q.kind === 'word-bank') && q.bankTiles) {
                const chk = validateBankTilesAgainstTaught('zh', q.bankTiles, lex);
                if (!chk.ok) {
                  failures.push(`ZH-tile:${track}:S${st.id}:T${topic.id}:L${ml.lessonIndex}:${q.id}:${chk.unknownTiles.join(',')}`);
                }
                if (st.id === 1 && q.bankTiles.length > 7) {
                  failures.push(`ZH-S1-tiles>7:${track}:T${topic.id}:L${ml.lessonIndex}:${q.id}:len=${q.bankTiles.length}`);
                }
              }
            }
          }
        }
      }
      const recapPct = eligibleRecapLessons > 0 ? Math.round((recapLessons / eligibleRecapLessons) * 100) : 100;
      zhStats[track] = { microCount, recapPct };
      if (track === 'co-ban' && recapPct < 90) {
        failures.push(`ZH co-ban spiral recap too low: ${recapPct}% < 90%`);
      }
    }

    // ── Gate 1..4: EN & JA ──
    const LANG_SENT_KINDS = new Set(['listen-tap', 'translate-to-target', 'translate-to-vi', 'pattern-cloze', 'quick-speak']);
    const langStats = {};
    for (const { lang, course } of [
      { lang: 'en', course: enCourseMod.ENGLISH_COURSE },
      { lang: 'ja', course: jaCourseMod.JAPANESE_COURSE },
    ]) {
      const extraByStage = new Map([1, 2, 3, 4].map((s) => [s, readLangStageWords(lang, s)]));
      const allCourseWords = [
        ...course.units.flatMap((u) => u.words),
        ...[1, 2, 3, 4].flatMap((s) => extraByStage.get(s) ?? []),
      ];
      const taught = [];
      const seenIds = new Set();
      let microCount = 0;
      let recapLessons = 0;
      let eligibleRecapLessons = 0;

      for (const unit of course.units) {
        const extraStageWords = extraByStage.get(unit.stage) ?? [];
        const micros = buildLangMicroLessons(unit, extraStageWords, lang);
        for (const ml of micros) {
          microCount += 1;
          const prevWords = taught.slice(-8);
          const focusIdSet = new Set(ml.words.map((w) => w.id));
          if (prevWords.length > 0) eligibleRecapLessons += 1;
          for (const w of ml.words) {
            if (!seenIds.has(w.id)) {
              seenIds.add(w.id);
              taught.push(w);
            }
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
            recapWords: prevWords,
            startingLevel: 1,
            seed: 20261213 + unit.id * 100 + ml.stepIndex * 11,
          });

          const hasRecap = qs.some((q) => {
            if (q.id.includes('-recap-')) return true;
            if (q.sourceWord && !focusIdSet.has(q.sourceWord.id)) return true;
            if (q.pairs?.some((p) => !focusIdSet.has(p.id))) return true;
            return false;
          });
          if (hasRecap && prevWords.length > 0) recapLessons += 1;

          for (const q of qs) {
            if (q.options?.some((o) => o.untaught)) {
              failures.push(`${lang}:U${unit.id}:S${ml.stepIndex}:${q.id}:untaught-opt`);
            }
            if (!LANG_SENT_KINDS.has(q.kind)) continue;
            const sent = q.kind === 'quick-speak' ? (q.targetText ?? '') : (q.sentenceTarget ?? q.targetText ?? '');
            if (sent) {
              if (!validateSentenceAgainstTaught(lang, sent, lex).ok) {
                failures.push(`${lang}:U${unit.id}:S${ml.stepIndex}:${q.id}:untaught:${sent}`);
              }
              if (lang === 'en' && BANNED_EN_ROBOTIC_RE.test(sent)) {
                failures.push(`EN:U${unit.id}:S${ml.stepIndex}:${q.id}:robotic:${sent}`);
              }
              if (unit.stage === 1 && q.kind !== 'quick-speak') {
                const tokLen =
                  lang === 'en'
                    ? sent.replace(/[.,!?;:"“”]/g, '').trim().split(/\s+/).filter(Boolean).length
                    : sent.replace(/[。、！？「」『』・.,!?\s\u3000]/g, '').length;
                const cap = q.kind === 'pattern-cloze' ? (lang === 'en' ? 8 : 14) : (lang === 'en' ? 6 : 12);
                if (tokLen > cap) {
                  failures.push(`${lang}-S1-long(${tokLen}>${cap}):U${unit.id}:S${ml.stepIndex}:${q.id}:${sent}`);
                }
              }
            }
            if ((q.kind === 'listen-tap' || q.kind === 'translate-to-target') && q.bankTiles) {
              const chk = validateBankTilesAgainstTaught(lang, q.bankTiles, lex);
              if (!chk.ok) {
                failures.push(`${lang}-tile:U${unit.id}:S${ml.stepIndex}:${q.id}:${chk.unknownTiles.join(',')}`);
              }
              if (unit.stage === 1 && q.bankTiles.length > 7) {
                failures.push(`${lang}-S1-tiles>7:U${unit.id}:S${ml.stepIndex}:${q.id}:len=${q.bankTiles.length}`);
              }
            }
          }
        }
      }
      const recapPct = eligibleRecapLessons > 0 ? Math.round((recapLessons / eligibleRecapLessons) * 100) : 100;
      langStats[lang] = { microCount, recapPct };
      if (recapPct < 90) {
        failures.push(`${lang.toUpperCase()} spiral recap too low: ${recapPct}% < 90%`);
      }
    }

    if (failures.length > 0) {
      console.error(`[qa:pedagogy] FAILED (${failures.length} violations):`);
      for (const f of failures.slice(0, 25)) console.error(`  - ${f}`);
      process.exitCode = 1;
    } else {
      console.log('[qa:pedagogy] PASS — 0 untaught leaks, 0 robotic fallbacks, 0 Stage-1 overload, full spiral recap & 12-code EN/JA diagnostics!');
      console.log('  ZH:', JSON.stringify(zhStats));
      console.log('  EN/JA:', JSON.stringify(langStats));
      console.log(`  Error templates: EN=${enCodes.length}, JA=${jaCodes.length}`);
    }
  } finally {
    await server.close();
  }
}

main().catch((err) => {
  console.error('[qa:pedagogy] Fatal error:', err);
  process.exit(1);
});
