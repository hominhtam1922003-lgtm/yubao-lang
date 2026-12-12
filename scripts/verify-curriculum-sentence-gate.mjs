/**
 * Cổng CI Kiểm Định Xếp Câu & Từ Đã Dạy Toàn Giáo Trình 3 Ngôn Ngữ (`npm run qa:curriculum-sentences`)
 *
 * Mô phỏng học tuần tự tích luỹ (`taught_set`) xuyên 100% micro-lessons của:
 *  - ZH: Cơ bản (`co-ban`), Nâng cao (`nang-cao`), BCT (`bct`) — Chặng 1..4 × startingLevel 1 & 2
 *  - EN: Units 1..16 (gồm từ mở rộng từng chặng) × startingLevel 1 & 2
 *  - JA: Units 1..16 (gồm từ mở rộng từng chặng) × startingLevel 1 & 2
 *
 * Kiểm định MỌI bài xếp câu / nghe câu / dịch câu / điền khuyết / đọc câu:
 *  - `listen-tap`, `word-bank`, `translate-to-target`, `translate-to-vi`, `translate-zh-vi`,
 *    `pattern-cloze`, `cloze-blank`, `quick-speak`
 *
 * Bất kỳ từ/chữ chưa dạy, thẻ nhiễu ngoài `taught_set`, hay câu lạc chủ đề = EXIT 1 (CI ĐỎ).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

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
  const trackByHanzi = new Map(trackWords.map((w) => [w.hanzi, w]));
  const baseHanzi = new Set(baseWords.map((w) => w.hanzi));
  const merged = baseWords.map((w) => trackByHanzi.get(w.hanzi) ?? w);
  merged.push(...trackWords.filter((w) => !baseHanzi.has(w.hanzi)));
  return merged;
}

function readLangStageWords(lang, stage) {
  const raw = readJson(`content/${lang}/stage-${stage}/words.json`);
  return Array.isArray(raw) ? raw : (raw.words ?? []);
}

async function main() {
  const server = await createServer({
    root: ROOT,
    logLevel: 'silent',
    server: { middlewareMode: true },
    appType: 'custom',
  });

  try {
    const [gateMod, duoMod, langMod, enCourseMod, jaCourseMod] = await Promise.all([
      server.ssrLoadModule('/src/services/sentenceCurriculumGate.ts'),
      server.ssrLoadModule('/src/services/duoSessionGenerator.ts'),
      server.ssrLoadModule('/src/services/langCourseEngine.ts'),
      server.ssrLoadModule('/src/data/lang/englishCourse.ts'),
      server.ssrLoadModule('/src/data/lang/japaneseCourse.ts'),
    ]);

    const {
      buildTaughtLexicon,
      buildUnitGrammarLexiconText,
      validateSentenceAgainstTaught,
      validateSentenceTopicRelevance,
      validateBankTilesAgainstTaught,
    } = gateMod;
    const { buildTopicMicroLessons, buildScaffoldedDuoSession } = duoMod;
    const { buildLangMicroLessons, buildLangLessonSession } = langMod;
    const { ENGLISH_COURSE } = enCourseMod;
    const { JAPANESE_COURSE } = jaCourseMod;

    const violations = [];

    // 0. Negative self-check: chứng minh cổng BẮT ĐƯỢC từ chưa học ở cả 3 ngôn ngữ (CI sẽ đỏ nếu câu lọt từ lạ)
    const negEnLex = buildTaughtLexicon({
      lang: 'en',
      allowedWords: [{ text: 'hello' }, { text: 'morning' }, { text: 'name' }, { text: 'fine' }],
      unitOrTopicId: 1,
      stage: 1,
    });
    const negEnRes = validateSentenceAgainstTaught('en', 'I am curious about the birthday market', negEnLex);
    if (negEnRes.ok || !negEnRes.unknownTokens.includes('curious') || !negEnRes.unknownTokens.includes('birthday')) {
      violations.push(`[self-check:en] Negative gate không bắt được từ chưa học curious/birthday!`);
    }

    const negZhLex = buildTaughtLexicon({
      lang: 'zh',
      allowedWords: [{ hanzi: '你' }, { hanzi: '好' }, { hanzi: '我' }, { hanzi: '很' }],
      unitOrTopicId: 1,
      stage: 1,
    });
    const negZhRes = validateSentenceAgainstTaught('zh', '我在图书馆学习编程', negZhLex);
    if (negZhRes.ok || negZhRes.unknownTokens.length === 0) {
      violations.push(`[self-check:zh] Negative gate không bắt được chữ Hán chưa học!`);
    }

    const negJaLex = buildTaughtLexicon({
      lang: 'ja',
      allowedWords: [{ text: 'こんにちは', reading: 'こんにちは' }, { text: 'おはよう', reading: 'おはよう' }],
      unitOrTopicId: 1,
      stage: 1,
    });
    const negJaRes = validateSentenceAgainstTaught('ja', '図書館で新聞を読みます', negJaLex);
    if (negJaRes.ok || negJaRes.unknownTokens.length === 0) {
      violations.push(`[self-check:ja] Negative gate không bắt được từ tiếng Nhật chưa học!`);
    }

    let zhSessions = 0;
    let zhSentenceQs = 0;
    let enSessions = 0;
    let enSentenceQs = 0;
    let jaSessions = 0;
    let jaSentenceQs = 0;
    let enU1S5Verified = false;

    const ZH_SENTENCE_KINDS = new Set(['listen-tap', 'word-bank', 'translate-zh-vi', 'cloze-blank', 'quick-speak']);
    const LANG_SENTENCE_KINDS = new Set([
      'listen-tap',
      'translate-to-target',
      'translate-to-vi',
      'pattern-cloze',
      'quick-speak',
    ]);

    // 1. ZH: Quét toàn bộ 3 lộ trình (co-ban, nang-cao, bct) × startingLevel 1 & 2
    for (const track of ['co-ban', 'nang-cao', 'bct']) {
      const curPath = track === 'co-ban' ? 'content/curriculum.json' : `content/curriculum-${track}.json`;
      const curriculum = readJson(curPath);
      const stageData = curriculum.stages.map((st) => {
        const lessonPath =
          track === 'co-ban'
            ? `content/stage-${st.id}/lessons.json`
            : `content/tracks/${track}/stage-${st.id}/lessons.json`;
        return {
          stage: st,
          words: loadMergedZhStageWords(track, st.id),
          lessons: readJson(lessonPath),
        };
      });

      for (const startingLevel of [1, 2]) {
        const taughtWords = [];
        const seenTaughtIds = new Set();

        for (const { stage: st, words: stageWords, lessons: stageLessons } of stageData) {
          for (const topic of st.topics) {
            const topicLesson = stageLessons.find((l) => l.topicId === topic.id);
            const micros = buildTopicMicroLessons(topic.id, st.topics, stageWords, stageLessons);
            const unitTaughtWords = [];

            for (const ml of micros) {
              const prevWords = taughtWords.slice(-8);
              for (const w of ml.words) {
                if (!seenTaughtIds.has(w.id)) {
                  seenTaughtIds.add(w.id);
                  taughtWords.push(w);
                }
                unitTaughtWords.push(w);
              }

              const grammarObj = topicLesson?.grammarSpotlight;
              const grammarText = grammarObj
                ? [grammarObj.title, grammarObj.formula, grammarObj.explainVi, grammarObj.vsVietnameseVi ?? ''].join(' ')
                : '';
              const lexicon = buildTaughtLexicon({
                lang: 'zh',
                allowedWords: taughtWords,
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
                allowedPool: taughtWords,
                lessonIndex: ml.lessonIndex,
                startingLevel,
                seed: 20261212 + st.id * 1000 + topic.id * 37 + ml.lessonIndex * 7 + startingLevel,
              });
              zhSessions += 1;

              const loc = `ZH:${track}:S${st.id}:T${topic.id}:L${ml.lessonIndex}(lv${startingLevel})`;
              for (const q of qs) {
                if (q.hasUntaughtDistractor) {
                  violations.push(`[${loc}] ${q.id} (${q.kind}) có hasUntaughtDistractor=true`);
                }
                if (q.options?.some((o) => o.untaught)) {
                  violations.push(`[${loc}] ${q.id} (${q.kind}) chứa option.untaught=true`);
                }
                if (q.kind === 'match-pairs' && Array.isArray(q.pairs)) {
                  for (const pr of q.pairs) {
                    const h = String(pr.hanzi ?? '').trim();
                    if (h) {
                      const prRes = validateSentenceAgainstTaught('zh', h, lexicon);
                      if (!prRes.ok) {
                        violations.push(
                          `[${loc}] ${q.id} (match-pairs) cặp ghép chứa từ chưa dạy "${h}" (unknown=${prRes.unknownTokens.join(',')})`,
                        );
                      }
                    }
                  }
                }
                if ((q.kind === 'listen-hanzi' || q.kind === 'meaning-to-hanzi') && Array.isArray(q.options)) {
                  for (const opt of q.options) {
                    const val = String(opt.value ?? opt.label ?? '').trim();
                    if (!val) continue;
                    const optRes = validateSentenceAgainstTaught('zh', val, lexicon);
                    if (!optRes.ok) {
                      violations.push(
                        `[${loc}] ${q.id} (${q.kind}) phương án nhiễu chưa dạy "${val}" (unknown=${optRes.unknownTokens.join(',')})`,
                      );
                    }
                  }
                }
                if (!ZH_SENTENCE_KINDS.has(q.kind)) continue;
                zhSentenceQs += 1;

                const targetSentence =
                  q.kind === 'quick-speak' ? (q.hanzi ?? '') : (q.sentenceHanzi ?? q.hanzi ?? '');
                if (targetSentence) {
                  const res = validateSentenceAgainstTaught('zh', targetSentence, lexicon);
                  if (!res.ok) {
                    violations.push(
                      `[${loc}] ${q.id} (${q.kind}) lọt chữ Hán chưa dạy [${res.unknownTokens.join(',')}] trong "${targetSentence}"`,
                    );
                  }
                  if (q.kind !== 'quick-speak' && q.kind !== 'cloze-blank') {
                    const rel = validateSentenceTopicRelevance('zh', targetSentence, ml.words, unitTaughtWords);
                    if (!rel) {
                      violations.push(`[${loc}] ${q.id} (${q.kind}) câu "${targetSentence}" không bám chủ đề bài học`);
                    }
                  }
                }

                if ((q.kind === 'listen-tap' || q.kind === 'word-bank') && Array.isArray(q.bankTiles)) {
                  const tileCheck = validateBankTilesAgainstTaught('zh', q.bankTiles, lexicon);
                  if (!tileCheck.ok) {
                    violations.push(
                      `[${loc}] ${q.id} (${q.kind}) thẻ nhiễu chưa dạy: [${tileCheck.unknownTiles.join(', ')}]`,
                    );
                  }
                }

                if (q.kind === 'cloze-blank' && Array.isArray(q.options)) {
                  for (const opt of q.options) {
                    const val = String(opt.value ?? opt.label ?? '').trim();
                    if (!val) continue;
                    const optCheck = validateSentenceAgainstTaught('zh', val, lexicon);
                    if (!optCheck.ok) {
                      violations.push(
                        `[${loc}] ${q.id} (cloze-blank) lựa chọn chưa dạy "${val}" (unknown=${optCheck.unknownTokens.join(',')})`,
                      );
                    }
                  }
                }
              }
            }
          }
        }
      }
    }

    // 2. EN & JA: Quét toàn bộ Units 1..16 × startingLevel 1 & 2
    for (const { lang, course } of [
      { lang: 'en', course: ENGLISH_COURSE },
      { lang: 'ja', course: JAPANESE_COURSE },
    ]) {
      const extraByStage = new Map([1, 2, 3, 4].map((s) => [s, readLangStageWords(lang, s)]));
      const allCourseWords = [
        ...course.units.flatMap((u) => u.words),
        ...[1, 2, 3, 4].flatMap((s) => extraByStage.get(s)),
      ];

      for (const startingLevel of [1, 2]) {
        const taughtWords = [];
        const seenTaughtIds = new Set();

        for (const unit of course.units) {
          const extraStageWords = extraByStage.get(unit.stage);
          const micros = buildLangMicroLessons(unit, extraStageWords, lang);
          const unitTaughtWords = [];

          for (const ml of micros) {
            for (const w of ml.words) {
              if (!seenTaughtIds.has(w.id)) {
                seenTaughtIds.add(w.id);
                taughtWords.push(w);
              }
              unitTaughtWords.push(w);
            }

            const grammarText = buildUnitGrammarLexiconText(unit.grammar);
            const lexicon = buildTaughtLexicon({
              lang,
              allowedWords: taughtWords,
              grammarText,
              unitOrTopicId: unit.id,
              stage: unit.stage,
            });

            const qs = buildLangLessonSession({
              lang,
              unit,
              stepIndex: ml.stepIndex,
              allCourseWords,
              extraStageWords,
              allowedPool: taughtWords,
              startingLevel,
              seed: 20261212 + unit.id * 100 + ml.stepIndex * 11 + startingLevel,
            });
            if (lang === 'en') enSessions += 1;
            else jaSessions += 1;

            const loc = `${lang.toUpperCase()}:U${unit.id}:S${ml.stepIndex}(lv${startingLevel})`;

            // Kiểm tra đích danh lỗi thật EN Unit 1 Step 1 (trước khi dạy classmate/birthday) và Step 5 (trước curious/market)
            const serialized = JSON.stringify(
              qs.map((q) => ({
                targetText: q.targetText,
                sentenceTarget: q.sentenceTarget,
                bankTiles: q.bankTiles,
                options: q.options?.map((o) => o.label),
              })),
            ).toLowerCase();
            if (lang === 'en' && unit.id === 1 && ml.stepIndex === 1) {
              for (const banned of ['curious', 'birthday', 'market', 'classmate']) {
                if (new RegExp(`\\b${banned}\\b`, 'i').test(serialized)) {
                  violations.push(`[${loc}] Tái phát lỗi thật: lọt từ chưa học "${banned}" trong EN 1/1!`);
                }
              }
            }
            if (lang === 'en' && unit.id === 1 && ml.stepIndex === 5) {
              enU1S5Verified = true;
              for (const banned of ['curious', 'market']) {
                if (new RegExp(`\\b${banned}\\b`, 'i').test(serialized)) {
                  violations.push(`[${loc}] Tái phát lỗi thật: lọt từ chưa học "${banned}" trong EN 1/5!`);
                }
              }
            }

            for (const q of qs) {
              if (q.options?.some((o) => o.untaught)) {
                violations.push(`[${loc}] ${q.id} (${q.kind}) chứa option.untaught=true`);
              }
              if (q.kind === 'match-pairs' && Array.isArray(q.pairs)) {
                for (const pr of q.pairs) {
                  const t = String(pr.target ?? '').trim();
                  if (t) {
                    const prRes = validateSentenceAgainstTaught(lang, t, lexicon);
                    if (!prRes.ok) {
                      violations.push(
                        `[${loc}] ${q.id} (match-pairs) cặp ghép chứa từ chưa dạy "${t}" (unknown=${prRes.unknownTokens.join(',')})`,
                      );
                    }
                  }
                }
              }
              if ((q.kind === 'listen-target' || q.kind === 'meaning-to-target') && Array.isArray(q.options)) {
                for (const opt of q.options) {
                  const val = String(opt.value ?? opt.label ?? '').trim();
                  if (!val) continue;
                  const optRes = validateSentenceAgainstTaught(lang, val, lexicon);
                  if (!optRes.ok) {
                    violations.push(
                      `[${loc}] ${q.id} (${q.kind}) phương án nhiễu chưa dạy "${val}" (unknown=${optRes.unknownTokens.join(',')})`,
                    );
                  }
                }
              }
              if (!LANG_SENTENCE_KINDS.has(q.kind)) continue;
              if (lang === 'en') enSentenceQs += 1;
              else jaSentenceQs += 1;

              const targetSentence =
                q.kind === 'quick-speak' ? (q.targetText ?? '') : (q.sentenceTarget ?? q.targetText ?? '');
              if (targetSentence) {
                const res = validateSentenceAgainstTaught(lang, targetSentence, lexicon);
                if (!res.ok) {
                  violations.push(
                    `[${loc}] ${q.id} (${q.kind}) lọt từ chưa dạy [${res.unknownTokens.join(', ')}] trong "${targetSentence}"`,
                  );
                }
                if (q.kind !== 'quick-speak' && q.kind !== 'pattern-cloze') {
                  const rel = validateSentenceTopicRelevance(lang, targetSentence, ml.words, unitTaughtWords);
                  if (!rel) {
                    violations.push(`[${loc}] ${q.id} (${q.kind}) câu "${targetSentence}" không bám chủ đề Unit ${unit.id}`);
                  }
                }
              }

              if ((q.kind === 'listen-tap' || q.kind === 'translate-to-target') && Array.isArray(q.bankTiles)) {
                const tileCheck = validateBankTilesAgainstTaught(lang, q.bankTiles, lexicon);
                if (!tileCheck.ok) {
                  violations.push(
                    `[${loc}] ${q.id} (${q.kind}) thẻ nhiễu chưa dạy: [${tileCheck.unknownTiles.join(', ')}]`,
                  );
                }
              }

              if (q.kind === 'pattern-cloze' && Array.isArray(q.options)) {
                for (const opt of q.options) {
                  const val = String(opt.value ?? opt.label ?? '').trim();
                  if (!val) continue;
                  const optCheck = validateSentenceAgainstTaught(lang, val, lexicon);
                  if (!optCheck.ok) {
                    violations.push(
                      `[${loc}] ${q.id} (pattern-cloze) lựa chọn chưa dạy "${val}" (unknown=${optCheck.unknownTokens.join(',')})`,
                    );
                  }
                }
              }
            }
          }
        }
      }
    }

    if (!enU1S5Verified) {
      violations.push('[en] Không tìm thấy EN Unit 1 Step 5 để kiểm chứng hồi quy!');
    }

    if (violations.length > 0) {
      console.error(`❌ QA CURRICULUM SENTENCES FAILED (${violations.length} vi phạm):`);
      for (const v of violations.slice(0, 30)) console.error(`  • ${v}`);
      if (violations.length > 30) {
        console.error(`  ... và còn ${violations.length - 30} vi phạm khác.`);
      }
      process.exit(1);
    }

    console.log(
      `✅ QA CURRICULUM SENTENCES PASS — ZH=${zhSessions} sessions (${zhSentenceQs} Qs), EN=${enSessions} sessions (${enSentenceQs} Qs), JA=${jaSessions} sessions (${jaSentenceQs} Qs), EN 1/5 clean=OK, negative-checks=3/3, violations=0.`,
    );
  } finally {
    await server.close();
  }
}

main().catch((err) => {
  console.error('❌ QA CURRICULUM SENTENCES CRASH:', err);
  process.exit(1);
});
