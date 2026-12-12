/**
 * Cổng CI Kiểm Định Minh Hoạ 3 Ngôn Ngữ (ZH / EN / JA) & Huy Hiệu Từ Loại SVG (`npm run qa:visuals`)
 *
 * Quét 100% micro-lessons xuyên:
 *  - ZH: Cơ bản (`co-ban`), BCT (`bct`), Nâng cao (`nang-cao`) — Chặng 1..4
 *  - EN: Units 1..16 (gồm từ mở rộng từng chặng)
 *  - JA: Units 1..16 (gồm từ mở rộng từng chặng)
 *  - × 4 nhóm tuổi (`4-6`, `7-11`, `12+`, `adult`)
 *
 * Bảo đảm:
 *  1. 0 trùng icon / 0 trùng hình SVG giữa 2 từ khác nghĩa trong CÙNG 1 micro-lesson.
 *  2. 0 ô minh hoạ trống hoặc không có `<svg`.
 *  3. Kho Fluent Emoji giữ đúng 8 pack JSON với >= 300 hình độc nhất (0 trùng SVG giữa các cue).
 *  4. Các lỗi thực tế đã sửa không hồi quy (`想`, `车`, `吧`, `该` + `w3-052`, `向`, `问题`, `时候`/`时间`).
 *  5. Lịch & Đồng hồ hiển thị rõ nhãn đơn vị tiếng Việt (`NGÀY`, `TUẦN`, `THÁNG`, `NĂM`, `THỨ`, `GIỜ`, `PHÚT`, `GIÂY`).
 *  6. Huy hiệu từ loại dùng `<svg viewBox="0 0 48 48">` chống cắt chữ.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const ALL_BANDS = ['4-6', '7-11', '12+', 'adult'];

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

function normalizeMeaningKey(vi) {
  return String(vi ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function normalizeSvgMarkup(svg) {
  return String(svg ?? '')
    .replace(/\s+/g, ' ')
    .replace(/>\s+</g, '><')
    .trim();
}

async function main() {
  const errors = [];

  // 1. Kiểm tra đúng 8 Fluent pack JSON & 100% artwork độc nhất >= 300
  const fluentDir = path.join(ROOT, 'public', 'illustrations', 'fluent');
  const packFiles = fs
    .readdirSync(fluentDir)
    .filter((f) => /^pack-.*\.json$/.test(f))
    .sort();
  if (packFiles.length !== 8) {
    errors.push(`[fluent-packs] Phải có đúng 8 file pack-*.json, hiện có ${packFiles.length}: ${packFiles.join(', ')}`);
  }

  const fluentSvgByCueId = new Map();
  const cueIdsBySvgHash = new Map();
  for (const pf of packFiles) {
    const data = JSON.parse(fs.readFileSync(path.join(fluentDir, pf), 'utf8'));
    const entries = data && typeof data === 'object' ? Object.entries(data) : [];
    for (const [cueId, svg] of entries) {
      const norm = normalizeSvgMarkup(svg);
      if (!norm.includes('<svg')) {
        errors.push(`[fluent-packs] Cue "${cueId}" trong ${pf} thiếu thẻ <svg`);
        continue;
      }
      fluentSvgByCueId.set(cueId, norm);
      const list = cueIdsBySvgHash.get(norm) ?? [];
      list.push(cueId);
      cueIdsBySvgHash.set(norm, list);
    }
  }
  const duplicateFluentArtworks = [...cueIdsBySvgHash.values()].filter((ids) => ids.length > 1);
  if (duplicateFluentArtworks.length > 0) {
    errors.push(
      `[fluent-packs] Có ${duplicateFluentArtworks.length} nhóm cue dùng trùng SVG Fluent: ${duplicateFluentArtworks
        .slice(0, 8)
        .map((g) => g.join('='))
        .join(' | ')}`,
    );
  }
  if (cueIdsBySvgHash.size < 300) {
    errors.push(`[fluent-packs] Số hình độc nhất phải >= 300, hiện chỉ có ${cueIdsBySvgHash.size}`);
  }

  // 2. Kiểm tra dữ liệu nguồn w3-052 (该)
  const zhS1Words = readJson('content/stage-1/words.json');
  const gaiWord = zhS1Words.find((w) => w.id === 'w3-052');
  if (!gaiWord || gaiWord.hanzi !== '该' || gaiWord.partOfSpeech !== 'Động từ') {
    errors.push(
      `[data] w3-052 (该) phải có partOfSpeech="Động từ", hiện là: ${gaiWord ? `${gaiWord.hanzi}/${gaiWord.partOfSpeech}` : 'MISSING'}`,
    );
  }

  const server = await createServer({
    root: ROOT,
    logLevel: 'silent',
    server: { middlewareMode: true },
    appType: 'custom',
  });

  try {
    const [
      earlyMod,
      bespokeMod,
      fluentIdxMod,
      duoMod,
      langMod,
      ageGateMod,
      enCourseMod,
      jaCourseMod,
    ] = await Promise.all([
      server.ssrLoadModule('/src/services/earlyLearnerAdapter.ts'),
      server.ssrLoadModule('/src/data/vocabConceptSvgs.ts'),
      server.ssrLoadModule('/src/data/fluentEmojiIndex.ts'),
      server.ssrLoadModule('/src/services/duoSessionGenerator.ts'),
      server.ssrLoadModule('/src/services/langCourseEngine.ts'),
      server.ssrLoadModule('/src/services/ageContentGate.ts'),
      server.ssrLoadModule('/src/data/lang/englishCourse.ts'),
      server.ssrLoadModule('/src/data/lang/japaneseCourse.ts'),
    ]);

    const { getVisualCueForMeaning, renderConceptVisualBadgeHtml } = earlyMod;
    const { BESPOKE_CONCEPT_RULES } = bespokeMod;
    const { FLUENT_ILLUSTRATION_COUNT } = fluentIdxMod;
    const { buildTopicMicroLessons } = duoMod;
    const { buildLangMicroLessons } = langMod;
    const { filterZhWordsForAgeBand, filterLangWordsForAgeBand, isUnitAllowedForAgeBand } = ageGateMod;
    const { ENGLISH_COURSE } = enCourseMod;
    const { JAPANESE_COURSE } = jaCourseMod;

    if (FLUENT_ILLUSTRATION_COUNT !== fluentSvgByCueId.size || FLUENT_ILLUSTRATION_COUNT < 300) {
      errors.push(
        `[fluent-index] FLUENT_ILLUSTRATION_COUNT=${FLUENT_ILLUSTRATION_COUNT} lệch với số cue thực tế=${fluentSvgByCueId.size}`,
      );
    }

    // 3. Regression probes cho các lỗi thực tế đã phát hiện
    const expectCue = (meaningVi, target, expectedId, label) => {
      const cue = getVisualCueForMeaning(meaningVi, target);
      if (cue.id !== expectedId) {
        errors.push(`[probe:${label}] (${target} / ${meaningVi}) kỳ vọng cue="${expectedId}", thực tế="${cue.id}"`);
      }
      return cue;
    };
    expectCue('nhớ / muốn', '想', 'state-want', '想');
    expectCue('xe cộ / ô tô / tàu', '车', 'trans-car', '车');
    expectCue('trạm xe / bến xe', '车站', 'trans-station', '车站');
    expectCue('vấn đề / câu hỏi', '问题', 'obj-question-issue', '问题');
    expectCue('nhé / đi / nhỉ', '吧', 'word-card', '吧');
    expectCue('nên / cần phải', '该', 'word-card', '该');
    expectCue('hướng về / về phía', '向', 'word-card', '向');
    expectCue('lúc / khi', '时候', 'word-card', '时候');
    expectCue('thời gian', '时间', 'word-card', '时间');

    // Kiểm tra POS badge SVG chống cắt chữ & nhãn đúng
    const posProbes = [
      { meaning: 'nhé / đi / nhỉ', target: '吧', pos: 'Trợ từ', expectTokens: ['TRỢ', 'TỪ'] },
      { meaning: 'nên / cần phải', target: '该', pos: 'Động từ', expectTokens: ['TRỢ', 'Đ.TỪ'] },
      { meaning: 'hướng về / về phía', target: '向', pos: 'Giới từ', expectTokens: ['GIỚI', 'TỪ'] },
      { meaning: 'thời gian', target: '时间', pos: 'Danh từ', expectTokens: ['DANH', 'TỪ'] },
      { meaning: 'lúc / khi', target: '时候', pos: 'Danh từ', expectTokens: ['DANH', 'TỪ'] },
      { meaning: 'ý nghĩa', target: 'meaning', pos: 'n', expectTokens: ['DANH', 'TỪ'] },
      { meaning: 'phát âm', target: 'pronounce', pos: 'v', expectTokens: ['ĐỘNG', 'TỪ'] },
      { meaning: 'bản xứ', target: 'native', pos: 'adj', expectTokens: ['TÍNH', 'TỪ'] },
      { meaning: 'sau này / lát nữa', target: 'later', pos: 'adv', expectTokens: ['PHÓ', 'TỪ'] },
      { meaning: 'trong cái rủi có cái may', target: 'a blessing in disguise', pos: 'idiom', expectTokens: ['CỤM', 'TỪ'] },
      { meaning: 'nấu / làm ra', target: '作る', pos: '', expectTokens: ['ĐỘNG', 'TỪ'] },
      { meaning: 'kỹ lưỡng / tỉ mỉ', target: '細かい', pos: '', expectTokens: ['TÍNH', 'TỪ'] },
      { meaning: 'chiến lược', target: '戦略', pos: '', expectTokens: ['DANH', 'TỪ'] },
    ];
    for (const p of posProbes) {
      const html = renderConceptVisualBadgeHtml(p.meaning, p.target, 40, p.pos);
      if (!html.includes('is-pos-badge') || !html.includes('<svg viewBox="0 0 48 48"')) {
        errors.push(`[pos-badge] (${p.target}) thiếu SVG POS badge viewBox="0 0 48 48"`);
      }
      const textMatches = [...html.matchAll(/<text[^>]*font-size="([\d.]+)"[^>]*>([^<]+)<\/text>/g)];
      if (textMatches.length === 0) {
        errors.push(`[pos-badge] (${p.target}) thiếu thẻ <text> bên trong SVG POS badge`);
      }
      for (const tm of textMatches) {
        const fs = Number(tm[1]);
        const txt = String(tm[2] ?? '').trim();
        if (!(fs > 0 && fs <= 11.5) || txt.length > 6) {
          errors.push(`[pos-badge] (${p.target}) chữ "${txt}" (font-size=${fs}) có nguy cơ tràn/cắt chữ trong viewBox 48x48`);
        }
      }
      for (const tok of p.expectTokens) {
        if (!html.includes(tok)) {
          errors.push(`[pos-badge] (${p.target}) thiếu nhãn "${tok}" trong SVG POS badge`);
        }
      }
    }

    // 4. Kiểm tra lịch & đồng hồ có nhãn đơn vị tiếng Việt phân biệt rõ ràng
    const ruleById = new Map(BESPOKE_CONCEPT_RULES.map((r) => [r.id, r]));
    const requiredTimeLabels = [
      ['cal-day-num', 'NGÀY'],
      ['cal-sunday', 'THỨ'],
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
    const seenCalTimeSvgs = new Map();
    for (const [id, expectedLabel] of requiredTimeLabels) {
      const rule = ruleById.get(id);
      if (!rule) {
        errors.push(`[cal-time] Thiếu BESPOKE_CONCEPT_RULES id="${id}"`);
        continue;
      }
      if (!rule.svg.includes(expectedLabel)) {
        errors.push(`[cal-time] SVG "${id}" thiếu nhãn đơn vị "${expectedLabel}"`);
      }
      const norm = normalizeSvgMarkup(rule.svg);
      if (seenCalTimeSvgs.has(norm)) {
        errors.push(`[cal-time] SVG "${id}" trùng hoàn toàn với "${seenCalTimeSvgs.get(norm)}"`);
      } else {
        seenCalTimeSvgs.set(norm, id);
      }
    }

    // 5. Quét va chạm hình minh hoạ trên 100% micro-lessons × 4 nhóm tuổi × 5 lộ trình (ZH co-ban/bct/nang-cao + EN + JA)
    let totalLessonsChecked = 0;
    let totalWordsChecked = 0;
    const collisionSamples = [];

    const checkLessonVisuals = (lessonTag, items) => {
      totalLessonsChecked += 1;
      const seenCueId = new Map();
      const seenArtwork = new Map();

      for (const item of items) {
        totalWordsChecked += 1;
        const cue = getVisualCueForMeaning(item.meaningVi, item.target);
        const badgeHtml = renderConceptVisualBadgeHtml(item.meaningVi, item.target, 40, item.partOfSpeech ?? '');
        if (!badgeHtml || !badgeHtml.includes('<svg')) {
          errors.push(`[empty-tile] ${lessonTag} · ${item.target} (${item.meaningVi}) không sinh được SVG`);
          continue;
        }
        if (cue.id === 'word-card') {
          if (!badgeHtml.includes('is-pos-badge') || !badgeHtml.includes('<svg viewBox="0 0 48 48"')) {
            errors.push(`[pos-svg] ${lessonTag} · ${item.target} dùng word-card nhưng không render SVG POS badge chuẩn`);
          }
          continue;
        }

        const meaningKey = normalizeMeaningKey(item.meaningVi);
        const prevByCue = seenCueId.get(cue.id);
        if (prevByCue && prevByCue.meaningKey !== meaningKey) {
          collisionSamples.push(
            `${lessonTag}: cue="${cue.id}" trùng giữa [${prevByCue.target}="${prevByCue.meaningVi}"] và [${item.target}="${item.meaningVi}"]`,
          );
        } else if (!prevByCue) {
          seenCueId.set(cue.id, { target: item.target, meaningVi: item.meaningVi, meaningKey });
        }

        const artwork = fluentSvgByCueId.get(cue.id) ?? normalizeSvgMarkup(cue.svg);
        const prevByArt = seenArtwork.get(artwork);
        if (prevByArt && prevByArt.meaningKey !== meaningKey && prevByArt.cueId !== cue.id) {
          collisionSamples.push(
            `${lessonTag}: artwork trùng giữa [${prevByArt.target}/${prevByArt.cueId}] và [${item.target}/${cue.id}]`,
          );
        } else if (!prevByArt) {
          seenArtwork.set(artwork, { target: item.target, cueId: cue.id, meaningKey });
        }
      }
    };

    // ZH: 3 tracks (co-ban, bct, nang-cao)
    for (const track of ['co-ban', 'bct', 'nang-cao']) {
      const curPath = track === 'co-ban' ? 'content/curriculum.json' : `content/curriculum-${track}.json`;
      const curriculum = readJson(curPath);
      const stageWordsMap = new Map();
      const stageLessonsMap = new Map();
      for (const st of curriculum.stages) {
        const lessonPath =
          track === 'co-ban'
            ? `content/stage-${st.id}/lessons.json`
            : `content/tracks/${track}/stage-${st.id}/lessons.json`;
        stageWordsMap.set(st.id, loadMergedZhStageWords(track, st.id));
        stageLessonsMap.set(st.id, readJson(lessonPath));
      }

      for (const band of ALL_BANDS) {
        for (const st of curriculum.stages) {
          if (band === '4-6' && st.id !== 1) continue;
          const stageW = filterZhWordsForAgeBand(stageWordsMap.get(st.id), band);
          const stageL = stageLessonsMap.get(st.id);
          for (const topic of st.topics) {
            if (!isUnitAllowedForAgeBand('zh', st.id, topic.id, band)) continue;
            const micros = buildTopicMicroLessons(topic.id, st.topics, stageW, stageL);
            for (const ml of micros) {
              checkLessonVisuals(
                `ZH:${track}:S${st.id}:T${topic.id}:L${ml.lessonIndex}(${band})`,
                ml.words.map((w) => ({
                  target: w.hanzi,
                  meaningVi: w.meaningVi,
                  partOfSpeech: w.partOfSpeech ?? '',
                })),
              );
            }
          }
        }
      }
    }

    // EN & JA: Units 1..16
    for (const { lang, course } of [
      { lang: 'en', course: ENGLISH_COURSE },
      { lang: 'ja', course: JAPANESE_COURSE },
    ]) {
      const extraByStage = new Map([1, 2, 3, 4].map((s) => [s, readLangStageWords(lang, s)]));
      for (const band of ALL_BANDS) {
        for (const unit of course.units) {
          if (!isUnitAllowedForAgeBand(lang, unit.stage, unit.id, band)) continue;
          const stageExtra = filterLangWordsForAgeBand(extraByStage.get(unit.stage), band);
          const filteredUnit = {
            ...unit,
            words: filterLangWordsForAgeBand(unit.words, band),
          };
          const micros = buildLangMicroLessons(filteredUnit, stageExtra, lang, { ageBand: band });
          for (const ml of micros) {
            checkLessonVisuals(
              `${lang.toUpperCase()}:U${unit.id}:S${ml.stepIndex}(${band})`,
              ml.words.map((w) => ({
                target: w.text,
                meaningVi: w.meaningVi,
                partOfSpeech: w.pos ?? w.partOfSpeech ?? '',
              })),
            );
          }
        }
      }
    }

    if (collisionSamples.length > 0) {
      errors.push(
        `[collisions] Phát hiện ${collisionSamples.length} va chạm icon trong cùng micro-lesson:\n  - ${collisionSamples
          .slice(0, 25)
          .join('\n  - ')}`,
      );
    }

    if (errors.length > 0) {
      console.error(`❌ QA VISUALS FAILED (${errors.length} lỗi):`);
      for (const err of errors) console.error(`  • ${err}`);
      process.exit(1);
    }

    console.log(
      `✅ QA VISUALS PASS — fluentPacks=${packFiles.length} (${cueIdsBySvgHash.size} unique SVGs), lessons=${totalLessonsChecked}, words=${totalWordsChecked}, collisions=0, calTimeLabels=OK, posSvgBadges=OK.`,
    );
  } finally {
    await server.close();
  }
}

main().catch((err) => {
  console.error('❌ QA VISUALS CRASH:', err);
  process.exit(1);
});
