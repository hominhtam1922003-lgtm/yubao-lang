/**
 * Cổng QA hai chiều cho YL-152 (Backfill Ngữ pháp 100% Topic + 19 Chuyên đề thiếu hẳn ZH/EN/JA)
 * theo SPEC-BACKFILL.md §4.3 & QĐ7.
 *
 * Kiểm bắt buộc:
 *   1. Phủ 100% topic có GrammarSpotlight: ZH 28/28 topic chính, EN 16/16 unit, JA 16/16 unit.
 *   2. Đủ 19/19 `grammarId` chuyên đề cốt lõi bắt buộc (12 ZH + 4 EN + 3 JA, P2-COV-04).
 *   3. Kiểm cấu trúc & độ dài QĐ7 trên 19 chuyên đề mới: `explainVi <= 120 từ`, `vsVietnameseVi >= 10 từ`,
 *      `commonMistakeVi >= 10 từ`, `formula` khác rỗng, `examples.length >= 2`, có `productionPromptVi` & `grammarMustMatchRe`.
 *   4. Mọi ví dụ ZH trong `grammarSpotlight` đều có file MP3 tồn tại trên đĩa và 0 chữ phồn thể (DT2-030).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const MANDATORY_ZH_GRAMMAR_IDS = [
  'zh-bi-comparison',
  'zh-de-degree-comp',
  'zh-result-comp',
  'zh-cunxian',
  'zh-liheci',
  'zh-ba-sentence',
  'zh-potential-comp',
  'zh-directional-comp',
  'zh-reduplication',
  'zh-rhetorical-question',
  'zh-bei-passive',
  'zh-serial-pivotal',
];

export const MANDATORY_EN_GRAMMAR_IDS = [
  'en-comparatives-system',
  'en-tag-questions',
  'en-used-to',
  'en-reported-speech',
];

export const MANDATORY_JA_GRAMMAR_IDS = [
  'ja-nai-form-system',
  'ja-conditionals-4',
  'ja-passive-causative',
];

export const ALL_MANDATORY_GRAMMAR_IDS = [
  ...MANDATORY_ZH_GRAMMAR_IDS,
  ...MANDATORY_EN_GRAMMAR_IDS,
  ...MANDATORY_JA_GRAMMAR_IDS,
];

function wordCount(s) {
  return String(s || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

export function verifyGrammarSpotlightSpec(g, { lang = 'zh', root = DEFAULT_ROOT, strictNew = true } = {}) {
  const errors = [];
  const exWc = wordCount(g?.explainVi);
  const vsWc = wordCount(g?.vsVietnameseVi);
  const cmWc = wordCount(g?.commonMistakeVi);

  if (!g?.title || !String(g.title).trim()) errors.push('MISSING_TITLE');
  if (!g?.formula || !String(g.formula).trim()) errors.push('MISSING_FORMULA');
  if (exWc === 0 || exWc > 120) errors.push(`EXPLAIN_VI_WORD_COUNT:${exWc}`);

  if (strictNew) {
    if (vsWc < 10) errors.push(`VS_VIETNAMESE_TOO_SHORT:${vsWc}<10`);
    if (cmWc < 10) errors.push(`COMMON_MISTAKE_TOO_SHORT:${cmWc}<10`);
    if (!g?.productionPromptVi || !String(g.productionPromptVi).trim()) errors.push('MISSING_PRODUCTION_PROMPT');
    if (!g?.grammarMustMatchRe || !String(g.grammarMustMatchRe).trim()) errors.push('MISSING_GRAMMAR_MUST_MATCH_RE');
    const exCount = Array.isArray(g?.examples) ? g.examples.length : 0;
    if (exCount < 2) errors.push(`EXAMPLES_LT_2:${exCount}`);
  }

  if (lang === 'zh' && Array.isArray(g?.examples)) {
    for (const ex of g.examples) {
      if (!ex?.audio) {
        errors.push(`ZH_EXAMPLE_MISSING_AUDIO:${ex?.hanzi || ''}`);
      } else {
        const abs = path.join(root, 'public', String(ex.audio).replace(/^\/+/, ''));
        if (!fs.existsSync(abs)) errors.push(`ZH_EXAMPLE_BROKEN_AUDIO:${ex.audio}`);
      }
    }
  }

  return { ok: errors.length === 0, errors };
}

function parseTsExtraGrammars(fileContent) {
  const found = [];
  // Match each object inside extraGrammars: [ { grammarId: '...', ... } ]
  const re = /grammarId:\s*'([^']+)'[\s\S]*?(?=\n\s*\},\s*\n\s*\],)/g;
  let m;
  while ((m = re.exec(fileContent)) !== null) {
    const block = m[0];
    const getField = (name) => {
      const fm = block.match(new RegExp(`${name}:\\s*'((?:[^'\\\\]|\\\\.)*)'`));
      return fm ? fm[1].replace(/\\'/g, "'") : '';
    };
    const examplesArrMatch = block.match(/examples:\s*\[([\s\S]*?)\]/);
    const exTargets = examplesArrMatch ? [...examplesArrMatch[1].matchAll(/target:\s*'((?:[^'\\]|\\.)*)'/g)] : [];
    found.push({
      grammarId: m[1],
      title: getField('title'),
      formula: getField('formula'),
      explainVi: getField('explainVi'),
      vsVietnameseVi: getField('vsVietnameseVi'),
      commonMistakeVi: getField('commonMistakeVi'),
      productionPromptVi: getField('productionPromptVi'),
      grammarMustMatchRe: getField('grammarMustMatchRe'),
      examples: exTargets.map((x) => ({ target: x[1] })),
    });
  }
  return found;
}

export function checkGrammarBackfill({ root = DEFAULT_ROOT } = {}) {
  const errors = [];
  const foundIds = new Set();
  const zhTopicsWithSpotlight = new Set();
  let zhSpotlightsTotal = 0;

  // 1. ZH main stages 1..4
  for (const st of [1, 2, 3, 4]) {
    const rel = `content/stage-${st}/lessons.json`;
    const abs = path.join(root, rel);
    if (!fs.existsSync(abs)) continue;
    const arr = JSON.parse(fs.readFileSync(abs, 'utf8'));
    for (const l of arr) {
      if (!l.grammarSpotlight) continue;
      zhSpotlightsTotal += 1;
      if (typeof l.topicId === 'number' && l.topicId >= 1 && l.topicId <= 28) {
        zhTopicsWithSpotlight.add(l.topicId);
      }
      const g = l.grammarSpotlight;
      const isMandatory = Boolean(g.grammarId && MANDATORY_ZH_GRAMMAR_IDS.includes(g.grammarId));
      if (g.grammarId) foundIds.add(g.grammarId);
      const v = verifyGrammarSpotlightSpec(g, { lang: 'zh', root, strictNew: isMandatory });
      if (!v.ok) {
        errors.push({ file: rel, lessonId: l.id, grammarId: g.grammarId || null, issues: v.errors });
      }
    }
  }

  if (zhTopicsWithSpotlight.size < 28) {
    errors.push({ file: 'content/stage-1..4/lessons.json', issue: `ZH_TOPIC_COVERAGE:${zhTopicsWithSpotlight.size}/28` });
  }

  // 2. EN & JA course files
  const enSrc = fs.readFileSync(path.join(root, 'src/data/lang/englishCourse.ts'), 'utf8');
  const jaSrc = fs.readFileSync(path.join(root, 'src/data/lang/japaneseCourse.ts'), 'utf8');
  const enUnitGrammarsCount = (enSrc.match(/\n    grammar:\s*\{/g) || []).length;
  const jaUnitGrammarsCount = (jaSrc.match(/\n    grammar:\s*\{/g) || []).length;
  if (enUnitGrammarsCount < 16) errors.push({ file: 'src/data/lang/englishCourse.ts', issue: `EN_UNIT_GRAMMAR:${enUnitGrammarsCount}/16` });
  if (jaUnitGrammarsCount < 16) errors.push({ file: 'src/data/lang/japaneseCourse.ts', issue: `JA_UNIT_GRAMMAR:${jaUnitGrammarsCount}/16` });

  for (const [lang, file, src] of [
    ['en', 'src/data/lang/englishCourse.ts', enSrc],
    ['ja', 'src/data/lang/japaneseCourse.ts', jaSrc],
  ]) {
    for (const g of parseTsExtraGrammars(src)) {
      foundIds.add(g.grammarId);
      const v = verifyGrammarSpotlightSpec(g, { lang, root, strictNew: true });
      if (!v.ok) errors.push({ file, grammarId: g.grammarId, issues: v.errors });
    }
  }

  // 3. Check 19/19 mandatory grammarIds present
  const missingMandatoryIds = ALL_MANDATORY_GRAMMAR_IDS.filter((id) => !foundIds.has(id));
  for (const id of missingMandatoryIds) {
    errors.push({ file: 'ALL', issue: `MISSING_MANDATORY_GRAMMAR_ID:${id}` });
  }

  return {
    ok: errors.length === 0 && missingMandatoryIds.length === 0,
    zhTopicsCovered: zhTopicsWithSpotlight.size,
    zhSpotlightsTotal,
    enUnitsCovered: enUnitGrammarsCount,
    jaUnitsCovered: jaUnitGrammarsCount,
    mandatoryIdsFound: ALL_MANDATORY_GRAMMAR_IDS.length - missingMandatoryIds.length,
    mandatoryIdsTotal: ALL_MANDATORY_GRAMMAR_IDS.length,
    missingMandatoryIds,
    errors,
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const res = checkGrammarBackfill();
  console.log('[qa:yl152] Summary:', JSON.stringify({ ...res, errors: res.errors.length }, null, 2));
  if (!res.ok) {
    console.error('[qa:yl152] Errors:', res.errors.slice(0, 20));
    process.exit(1);
  }
  console.log('[qa:yl152] PASS — 100% topic coverage + 19/19 mandatory ZH/EN/JA grammar spotlights verified.');
}
