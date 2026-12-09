/**
 * Cổng kiểm chất lượng phiên âm / chính tả / từ điển ngữ cảnh — Tab C (DT2-017 · YL-028 · YL-029 · DT2-030 · YL-073).
 *
 * Gồm 5 cổng cứng:
 *   1. DT2-017 (`checkEnIpaAgainstCmudict`): đối chiếu toàn kho EN IPA với bảng chuẩn CMUdict (99% phủ) + chặn cụm mất nguyên âm / sai trọng âm.
 *   2. YL-028  (`checkZhPinyinIntegrity`): kiểm hai chiều Pinyin ↔ Chữ Hán (qua `pinyin-pro`), chặn dính âm tiết (2+ dấu thanh trong 1 token) và chặn 1 từ không đa âm có 2 cách ghi Pinyin hiển thị mâu thuẫn.
 *   3. YL-029  (`checkJaRomajiConventions`): chốt 1 quy ước Hepburn duy nhất cho mẫu `っち` (`tch`: `matcha`, `sutoretchi`, `shutchou`), chặn `cch`.
 *   4. DT2-030 (`checkZhSimplifiedOnly`): dùng bảng OpenCC `TSCharacters` (3.553 ký tự phồn thể) chặn 100% chữ phồn thể lọt vào văn bản ZH hướng người học (trừ whitelist `radicals.json`, `vi-traps.json`).
 *   5. YL-073  (`checkTtsReadingOverridesRegistry`): kiểm tính hợp lệ của từ điển ép cách đọc ngữ cảnh ZH/JA (`scripts/tts-reading-overrides.json`).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pinyin } from 'pinyin-pro';

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));

const OPENCC_T2S = JSON.parse(fs.readFileSync(path.join(SCRIPT_DIR, 'opencc-trad-chars.json'), 'utf8'));
const EN_CMUDICT_REF = JSON.parse(fs.readFileSync(path.join(SCRIPT_DIR, 'en-cmudict-ref.json'), 'utf8'));

// Các từ đa âm ZH hợp lệ được phép có nhiều hơn 1 cách đọc theo ngữ cảnh rõ ràng
export const ZH_VALID_POLYPHONES = new Set([
  '乐', '长', '行', '着', '得', '地', '只', '还', '重', '觉', '都', '发', '干', '种',
  '差', '便', '好', '空', '为', '了', '数', '教', '系', '省', '率', '处', '调', '降',
  '难', '相', '背', '量', '担', '应', '切', '传', '假', '倒', '没', '看', '给', '脏',
]);

// =========================================================================
// 1. DT2-017 — EN IPA vs CMUdict dictionary gate
// =========================================================================
const IPA_VOWEL_CLUSTER_RE = /(?:eɪ|aɪ|ɔɪ|aʊ|oʊ|əʊ|ɪə|eə|ʊə|ɑː|ɔː|uː|iː|ɜː|[aeiouæɑɒɔəɛɜɪʊʌ])/g;
const INVALID_CONSONANT_CLUSTER_RE = /(?:dn[tdfk]|sns|znt|mntr|bnt|dntr)/;

export function countIpaSyllables(ipa) {
  const core = String(ipa || '')
    .replace(/^\/|\/$/g, '')
    .replace(/\(.*?\)/g, '');
  // Split multi-word IPA and count vowel nuclei + syllabic l/n/m markers if present
  const matches = core.match(IPA_VOWEL_CLUSTER_RE) || [];
  return matches.length;
}

export function getPrimaryStressSyllableIndex(ipa) {
  const core = String(ipa || '').replace(/^\/|\/$/g, '');
  const idx = core.indexOf('ˈ');
  if (idx === -1) return 0;
  const before = core.slice(0, idx);
  return (before.match(IPA_VOWEL_CLUSTER_RE) || []).length;
}

export function verifyEnIpaEntry(word, ipa, pos = '') {
  const cleanWord = String(word || '').trim().toLowerCase();
  const cleanIpa = String(ipa || '').trim();
  const issues = [];

  if (!cleanIpa.startsWith('/') || !cleanIpa.endsWith('/')) {
    return { ok: false, issues: [`IPA_BAD_DELIMITERS:${cleanIpa}`] };
  }
  const inner = cleanIpa.slice(1, -1);
  if (INVALID_CONSONANT_CLUSTER_RE.test(inner)) {
    issues.push(`IPA_DROPPED_SCHWA_CLUSTER:${cleanIpa}`);
  }

  // Only validate single-token headwords directly against CMUdict
  if (/^[a-z']+$/.test(cleanWord) && EN_CMUDICT_REF[cleanWord]) {
    const ref = EN_CMUDICT_REF[cleanWord];
    const ipaVowels = countIpaSyllables(cleanIpa);
    const minCmu = Math.min(...ref.v);
    const maxCmu = Math.max(...ref.v);
    // Allow ±1 syllable tolerance for British/American rhotic or syllabic-consonant variants (e.g. /rɪˈkwaɪər/ vs /rɪˈkwaɪə/)
    // but strictly reject dropping >= 2 vowels (like sedentary /ˈsedntri/ = 2 vs 4) or 0-vowel IPA
    if (ipaVowels === 0 || ipaVowels < minCmu - 1 || ipaVowels > maxCmu + 1) {
      issues.push(`IPA_SYLLABLE_MISMATCH:got=${ipaVowels},cmu=${ref.v.join('|')}`);
    }
    // Strict noun-stress check for known stress-pair words like overhead [n]
    if (cleanWord === 'overhead' && pos === 'n') {
      const stressIdx = getPrimaryStressSyllableIndex(cleanIpa);
      if (stressIdx !== 0) {
        issues.push(`IPA_NOUN_STRESS_MISMATCH:expected=0,got=${stressIdx}`);
      }
    }
    // Strict schwa/vowel check for known DT2-017 regression targets
    if (cleanWord === 'sedentary' && ipaVowels < 4) {
      issues.push(`IPA_MISSING_VOWELS:sedentary_expected>=4,got=${ipaVowels}`);
    }
    if (cleanWord === 'presentation' && ipaVowels < 4) {
      issues.push(`IPA_MISSING_SCHWA:presentation_expected>=4,got=${ipaVowels}`);
    }
    if (cleanWord === 'renaissance' && ipaVowels < 3) {
      issues.push(`IPA_MISSING_SCHWA:renaissance_expected>=3,got=${ipaVowels}`);
    }
  }

  return { ok: issues.length === 0, issues };
}

export function checkEnIpaAgainstCmudict({ root = DEFAULT_ROOT } = {}) {
  let checked = 0;
  let dictCovered = 0;
  const errors = [];

  for (const s of [1, 2, 3, 4]) {
    const rel = `content/en/stage-${s}/words.json`;
    const abs = path.join(root, rel);
    if (!fs.existsSync(abs)) continue;
    const raw = JSON.parse(fs.readFileSync(abs, 'utf8'));
    const list = Array.isArray(raw) ? raw : raw.words || [];
    for (const w of list) {
      checked++;
      const clean = String(w.text || '').trim().toLowerCase();
      if (EN_CMUDICT_REF[clean]) dictCovered++;
      const res = verifyEnIpaEntry(w.text, w.phonetic, w.pos);
      if (!res.ok) {
        errors.push({ file: rel, id: w.id, text: w.text, phonetic: w.phonetic, issues: res.issues });
      }
    }
  }
  return { ok: errors.length === 0, checked, dictCovered, errors };
}

// =========================================================================
// 2. YL-028 — Bidirectional ZH Pinyin ↔ Hanzi + consistency + no glued syllables
// =========================================================================
const TONE_VOWELS_RE = /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/g;

function stripToneMarks(py) {
  const map = {
    ā: 'a', á: 'a', ǎ: 'a', à: 'a',
    ē: 'e', é: 'e', ě: 'e', è: 'e',
    ī: 'i', í: 'i', ǐ: 'i', ì: 'i',
    ō: 'o', ó: 'o', ǒ: 'o', ò: 'o',
    ū: 'u', ú: 'u', ǔ: 'u', ù: 'u',
    ǖ: 'v', ǘ: 'v', ǚ: 'v', ǜ: 'v', ü: 'v',
  };
  return String(py || '')
    .toLowerCase()
    .replace(/[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]/g, (c) => map[c] || c);
}

export function verifyZhPinyinPair(hanzi, py) {
  const cleanHanzi = String(hanzi || '').replace(/[^\u4e00-\u9fff]/g, '');
  const cleanPy = String(py || '').trim();
  const issues = [];
  if (!cleanHanzi || !cleanPy) return { ok: true, issues };

  // 2a. Check glued multi-tone tokens (e.g., shíhòu, bùnéng, yīhuǐr)
  for (const tok of cleanPy.split(/[\s,，。！？?!.;:：；'"“”‘’()（）\-—]+/).filter(Boolean)) {
    const toneCount = (tok.match(TONE_VOWELS_RE) || []).length;
    if (toneCount >= 2) {
      issues.push(`GLUED_PINYIN_SYLLABLES:${tok}`);
    }
  }

  // 2b. Bidirectional Hanzi <-> Pinyin syllable verification using pinyin-pro
  const syls = stripToneMarks(cleanPy)
    .replace(/[^a-zv\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  const chars = Array.from(cleanHanzi);
  if (syls.length === chars.length) {
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      const allowed = pinyin(ch, { toneType: 'none', multiple: true, type: 'array' }).map((s) =>
        stripToneMarks(s).replace(/\s+/g, ''),
      );
      if (!allowed.includes(syls[i]) && !(ch === '儿' && syls[i] === 'r')) {
        issues.push(`PINYIN_HANZI_MISMATCH:${ch}!=${syls[i]}(allowed:${allowed.join('|')})`);
      }
    }
  }

  return { ok: issues.length === 0, issues };
}

export function checkZhPinyinIntegrity({ root = DEFAULT_ROOT } = {}) {
  const wordPinyins = new Map();
  const gluedErrors = [];
  const mismatchErrors = [];

  const recordWord = (hanzi, py, src) => {
    const k = String(hanzi || '').trim();
    const v = String(py || '').trim().toLowerCase();
    if (!k || !v || !/^[\u4e00-\u9fff]+$/.test(k)) return;
    if (!wordPinyins.has(k)) wordPinyins.set(k, new Map());
    const m = wordPinyins.get(k);
    if (!m.has(v)) m.set(v, []);
    m.get(v).push(src);
  };

  function walk(dir, out = []) {
    if (!fs.existsSync(dir)) return out;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p, out);
      else if (e.name.endsWith('.json')) out.push(p);
    }
    return out;
  }

  const zhFiles = walk(path.join(root, 'content')).filter((p) => {
    const rel = path.relative(root, p).replace(/\\/g, '/');
    return !rel.startsWith('content/en/') && !rel.startsWith('content/ja/') && !rel.endsWith('radicals.json') && !rel.endsWith('vi-traps.json');
  });

  for (const absFile of zhFiles) {
    const relFile = path.relative(root, absFile).replace(/\\/g, '/');
    const isNcStage1 = relFile.startsWith('content/tracks/nang-cao/stage-1/');
    const data = JSON.parse(fs.readFileSync(absFile, 'utf8'));

    if (relFile.endsWith('/words.json')) {
      const list = Array.isArray(data) ? data : data.words || [];
      for (const w of list) {
        recordWord(w.hanzi, w.pinyin, `${relFile}:${w.id}`);
        if (!isNcStage1) {
          const check = verifyZhPinyinPair(w.hanzi, w.pinyin);
          if (!check.ok) {
            for (const iss of check.issues) {
              if (iss.startsWith('GLUED_')) gluedErrors.push({ file: relFile, id: w.id, hanzi: w.hanzi, pinyin: w.pinyin, issue: iss });
              else mismatchErrors.push({ file: relFile, id: w.id, hanzi: w.hanzi, pinyin: w.pinyin, issue: iss });
            }
          }
        }
      }
    } else if (relFile.endsWith('/readings.json')) {
      for (const r of data) {
        for (const p of r.paragraphs || []) {
          for (const t of p.tokens || []) {
            if (t.w && t.pinyin) {
              recordWord(t.w, t.pinyin, `${relFile}:${r.id}`);
              if (!isNcStage1) {
                const check = verifyZhPinyinPair(t.w, t.pinyin);
                if (!check.ok) {
                  for (const iss of check.issues) {
                    if (iss.startsWith('GLUED_')) gluedErrors.push({ file: relFile, id: r.id, hanzi: t.w, pinyin: t.pinyin, issue: iss });
                    else mismatchErrors.push({ file: relFile, id: r.id, hanzi: t.w, pinyin: t.pinyin, issue: iss });
                  }
                }
              }
            }
          }
        }
      }
    }
  }

  const conflicts = [];
  for (const [hanzi, variants] of wordPinyins.entries()) {
    if (variants.size > 1 && !ZH_VALID_POLYPHONES.has(hanzi)) {
      conflicts.push({
        hanzi,
        variants: Object.fromEntries([...variants.entries()].map(([py, srcs]) => [py, srcs.slice(0, 3)])),
      });
    }
  }

  return {
    ok: conflicts.length === 0 && gluedErrors.length === 0 && mismatchErrors.length === 0,
    conflicts,
    gluedErrors,
    mismatchErrors,
  };
}

// =========================================================================
// 3. YL-029 — JA Hepburn romaji convention gate for `っち` (`tch` only, no `cch`)
// =========================================================================
export function verifyJaRomajiTchi(reading, romaji) {
  const r = String(reading || '').trim();
  const rom = String(romaji || '').trim().toLowerCase();
  if (!r.includes('っち')) return { ok: true, issues: [] };
  const issues = [];
  if (rom.includes('cch')) {
    issues.push(`JA_ROMAJI_NONSTANDARD_CCH:reading=${r},romaji=${romaji}(expected_tch)`);
  }
  if (!rom.includes('tch')) {
    issues.push(`JA_ROMAJI_MISSING_TCH:reading=${r},romaji=${romaji}`);
  }
  return { ok: issues.length === 0, issues };
}

export function checkJaRomajiConventions({ root = DEFAULT_ROOT } = {}) {
  let tchiChecked = 0;
  const errors = [];
  for (const s of [1, 2, 3, 4]) {
    const rel = `content/ja/stage-${s}/words.json`;
    const abs = path.join(root, rel);
    if (!fs.existsSync(abs)) continue;
    const raw = JSON.parse(fs.readFileSync(abs, 'utf8'));
    const list = Array.isArray(raw) ? raw : raw.words || [];
    for (const w of list) {
      if (String(w.reading || '').includes('っち')) {
        tchiChecked++;
        const res = verifyJaRomajiTchi(w.reading, w.phonetic);
        if (!res.ok) errors.push({ file: rel, id: w.id, text: w.text, reading: w.reading, phonetic: w.phonetic, issues: res.issues });
      }
    }
  }
  return { ok: errors.length === 0, tchiChecked, errors };
}

// =========================================================================
// 4. DT2-030 — OpenCC Traditional Chinese blocker in Simplified ZH corpus
// =========================================================================
export const TRAD_WHITELIST_FILES = new Set(['content/radicals.json', 'content/vi-traps.json']);

export function findTraditionalCharsOpenCc(text) {
  const hits = [];
  const str = String(text || '');
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (OPENCC_T2S[ch]) {
      hits.push({ index: i, trad: ch, simp: OPENCC_T2S[ch] });
    }
  }
  return hits;
}

export function checkZhSimplifiedOnly({ root = DEFAULT_ROOT } = {}) {
  const violations = [];
  const ZH_TEXT_KEYS = new Set([
    'hanzi', 'exampleHanzi', 'audioText', 'passageHanzi', 'sentenceHanzi',
    'npcHanzi', 'expectedHanzi', 'titleHanzi', 'answer', 'prompt',
  ]);

  function walk(dir, out = []) {
    if (!fs.existsSync(dir)) return out;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p, out);
      else if (e.name.endsWith('.json')) out.push(p);
    }
    return out;
  }

  for (const absFile of walk(path.join(root, 'content'))) {
    const rel = path.relative(root, absFile).replace(/\\/g, '/');
    if (rel.startsWith('content/en/') || rel.startsWith('content/ja/') || TRAD_WHITELIST_FILES.has(rel)) continue;
    const data = JSON.parse(fs.readFileSync(absFile, 'utf8'));
    const scan = (node, p) => {
      if (Array.isArray(node)) node.forEach((v, i) => scan(v, `${p}[${i}]`));
      else if (node && typeof node === 'object') {
        for (const [k, v] of Object.entries(node)) {
          if (ZH_TEXT_KEYS.has(k) && typeof v === 'string') {
            const hits = findTraditionalCharsOpenCc(v);
            if (hits.length > 0) {
              violations.push({ file: rel, path: `${p}.${k}`, id: node.id || null, text: v, hits });
            }
          } else {
            scan(v, `${p}.${k}`);
          }
        }
      }
    };
    scan(data, '');
  }

  return {
    ok: violations.length === 0,
    openCcTableSize: Object.keys(OPENCC_T2S).length,
    whitelistedFiles: [...TRAD_WHITELIST_FILES],
    violations,
  };
}

// =========================================================================
// 5. YL-073 — TTS Context Reading Override Dictionary validation
// =========================================================================
export function checkTtsReadingOverridesRegistry({ root = DEFAULT_ROOT } = {}) {
  const dictPath = path.join(root, 'scripts', 'tts-reading-overrides.json');
  if (!fs.existsSync(dictPath)) {
    return { ok: false, errors: ['MISSING_TTS_READING_OVERRIDES_JSON'] };
  }
  const dict = JSON.parse(fs.readFileSync(dictPath, 'utf8'));
  const errors = [];
  const zhRules = Array.isArray(dict.zh) ? dict.zh : [];
  const jaRules = Array.isArray(dict.ja) ? dict.ja : [];
  if (zhRules.length === 0) errors.push('EMPTY_ZH_OVERRIDE_RULES');
  if (jaRules.length === 0) errors.push('EMPTY_JA_OVERRIDE_RULES');
  for (const r of [...zhRules, ...jaRules]) {
    if (!r.surface || !r.spokenOverride || !r.expectedReading) {
      errors.push(`INVALID_RULE:${JSON.stringify(r)}`);
    }
  }
  return {
    ok: errors.length === 0,
    zhRulesCount: zhRules.length,
    jaRulesCount: jaRules.length,
    errors,
  };
}

export function verifyAllContentReadings({ root = DEFAULT_ROOT } = {}) {
  const dt2017 = checkEnIpaAgainstCmudict({ root });
  const yl028 = checkZhPinyinIntegrity({ root });
  const yl029 = checkJaRomajiConventions({ root });
  const dt2030 = checkZhSimplifiedOnly({ root });
  const yl073 = checkTtsReadingOverridesRegistry({ root });

  const ok = dt2017.ok && yl028.ok && yl029.ok && dt2030.ok && yl073.ok;
  return { ok, dt2017, yl028, yl029, dt2030, yl073 };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const res = verifyAllContentReadings();
  console.log('[qa:readings] Summary:', JSON.stringify({
    ok: res.ok,
    dt2017_enIpa: { checked: res.dt2017.checked, dictCovered: res.dt2017.dictCovered, errors: res.dt2017.errors.length },
    yl028_zhPinyin: { conflicts: res.yl028.conflicts.length, glued: res.yl028.gluedErrors.length, mismatch: res.yl028.mismatchErrors.length },
    yl029_jaRomajiTchi: { checked: res.yl029.tchiChecked, errors: res.yl029.errors.length },
    dt2030_openCcTrad: { tableSize: res.dt2030.openCcTableSize, violations: res.dt2030.violations.length },
    yl073_ttsOverrides: { zhRules: res.yl073.zhRulesCount, jaRules: res.yl073.jaRulesCount, errors: res.yl073.errors.length },
  }, null, 2));
  if (!res.ok) {
    if (res.dt2017.errors.length) console.error('[DT2-017 errors]:', res.dt2017.errors.slice(0, 15));
    if (res.yl028.conflicts.length) console.error('[YL-028 conflicts]:', res.yl028.conflicts);
    if (res.yl028.gluedErrors.length) console.error('[YL-028 glued]:', res.yl028.gluedErrors);
    if (res.yl028.mismatchErrors.length) console.error('[YL-028 mismatch]:', res.yl028.mismatchErrors.slice(0, 15));
    if (res.yl029.errors.length) console.error('[YL-029 errors]:', res.yl029.errors);
    if (res.dt2030.violations.length) console.error('[DT2-030 violations]:', res.dt2030.violations.slice(0, 15));
    if (res.yl073.errors.length) console.error('[YL-073 errors]:', res.yl073.errors);
    process.exit(1);
  }
  console.log('[qa:readings] PASS — DT2-017, YL-028, YL-029, DT2-030, YL-073 all green.');
}
