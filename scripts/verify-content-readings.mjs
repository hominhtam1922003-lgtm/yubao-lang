/**
 * Cổng kiểm chất lượng phiên âm / chính tả / từ điển ngữ cảnh / đọc câu JA / knownPercent — Tab C
 * (DT2-017 · YL-028 · YL-029 · DT2-030 · YL-073 · DT2-031 · DT2-032 · DT2-034 · DT2-035).
 *
 * Gồm 8 cổng cứng:
 *   1. DT2-017 (`checkEnIpaAgainstCmudict`): đối chiếu toàn kho EN IPA với bảng chuẩn CMUdict (99% phủ) + chặn cụm mất nguyên âm / sai trọng âm.
 *   2. YL-028  (`checkZhPinyinIntegrity`): kiểm hai chiều Pinyin ↔ Chữ Hán (qua `pinyin-pro`), chặn dính âm tiết (2+ dấu thanh trong 1 token) và chặn 1 từ không đa âm có 2 cách ghi Pinyin hiển thị mâu thuẫn.
 *   3. YL-029  (`checkJaRomajiConventions`): chốt 1 quy ước Hepburn duy nhất cho mẫu `っち` (`tch`: `matcha`, `sutoretchi`, `shutchou`), chặn `cch`.
 *   4. DT2-030 (`checkZhSimplifiedOnly`): dùng bảng OpenCC `TSCharacters` (3.553 ký tự phồn thể) chặn 100% chữ phồn thể lọt vào văn bản ZH hướng người học (trừ whitelist `radicals.json`, `vi-traps.json`).
 *   5. YL-073  (`checkTtsReadingOverridesRegistry`): kiểm tính hợp lệ của từ điển ép cách đọc ngữ cảnh ZH/JA (`scripts/tts-reading-overrides.json`).
 *   6. DT2-032 (`checkJaSentenceReadings`): phân đoạn-tái tạo DP cấp câu JA trên toàn bộ 4.374 cặp câu (words.json + japaneseCourse.ts) bằng từ điển `scripts/ja-kanji-readings.json`, chặn 100% sai cách đọc kanji, rớt trợ từ, lệch thì, mất/thừa âm.
 *   7. DT2-034 (`checkJaVaRowConvention`): thống nhất quy ước duy nhất cho hàng `ヴァ` trong trường `reading` (`ヴァ→ゔぁ, ヴィ→ゔぃ, ヴ→ゔ, ヴェ→ゔぇ, ヴォ→ゔぉ`, thuần Hiragana, cấm `ば行` lẫn Katakana `ヴ`).
 *   8. DT2-035 (`checkTrackReadingsKnownPercent`): tính lại & đối chiếu `knownPercent` thực tế theo vốn từ đã dạy trước khi mở bài trên 64 bài đọc của 2 track phụ (`bct` + `nang-cao`), cấm giá trị giữ chỗ `100` phẳng và sai lệch > ±1 điểm.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pinyin } from 'pinyin-pro';
import { checkZhHanVietBackfill, checkZhMetadataBackfill } from './verify-zh-backfill.mjs';
import { checkGrammarBackfill } from './verify-grammar-backfill.mjs';
import { checkOutOfLevelSentence } from './content-qa-gates.mjs';
import { checkCurriculumCoverage } from './verify-curriculum-coverage.mjs';

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));

const OPENCC_T2S = JSON.parse(fs.readFileSync(path.join(SCRIPT_DIR, 'opencc-trad-chars.json'), 'utf8'));
const EN_CMUDICT_REF = JSON.parse(fs.readFileSync(path.join(SCRIPT_DIR, 'en-cmudict-ref.json'), 'utf8'));
const JA_KANJI_READINGS_RAW = JSON.parse(fs.readFileSync(path.join(SCRIPT_DIR, 'ja-kanji-readings.json'), 'utf8'));
const ZH_LATIN_POLICY = JSON.parse(fs.readFileSync(path.join(SCRIPT_DIR, 'data', 'zh-latin-policy.json'), 'utf8'));
const ZH_PROPER_NAME_HANZI = new Set(Object.values(ZH_LATIN_POLICY.properNameMap || {}).map((v) => v.hanzi));
const ZH_ALLOWED_LATIN_EXCEPTIONS = new Set((ZH_LATIN_POLICY.allowedTechnicalExceptions || []).map((s) => s.toLowerCase()));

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

const ALLOWED_EN_IPA_RE = /^[a-zæɑɒɔəɛɜɪʊʌðθʃʒŋɡɹɾːˈˌ.\s\-\/()']+$/i;

function extractConsonantSkeleton(ipa) {
  return String(ipa || '')
    .toLowerCase()
    .replace(/^\/|\/$/g, '')
    .replace(/\(.*?\)/g, '')
    .replace(/g/g, 'ɡ')
    .replace(/[ːˈˌ.\s\-']/g, '')
    .replace(/[aeiouæɑɒɔəɛɜɪʊʌər]/g, '');
}

function levenshteinDist(a, b) {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i += 1) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j += 1) {
      const cur = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
  }
  return dp[n];
}

export function verifyEnIpaEntry(word, ipa, pos = '') {
  const cleanWord = String(word || '').trim().toLowerCase();
  const cleanIpa = String(ipa || '').trim();
  const issues = [];

  if (!cleanIpa.startsWith('/') || !cleanIpa.endsWith('/')) {
    return { ok: false, issues: [`IPA_BAD_DELIMITERS:${cleanIpa}`] };
  }
  if (!ALLOWED_EN_IPA_RE.test(cleanIpa)) {
    issues.push(`IPA_INVALID_CHARS:${cleanIpa}`);
  }
  const inner = cleanIpa.slice(1, -1);
  if (INVALID_CONSONANT_CLUSTER_RE.test(inner)) {
    issues.push(`IPA_DROPPED_SCHWA_CLUSTER:${cleanIpa}`);
  }

  // YL-030 + DT2-017: Validate 100% of EN words (single-word, multi-word, hyphenated, curated OOV) against EN_CMUDICT_REF
  const ref = EN_CMUDICT_REF[cleanWord];
  if (ref) {
    const ipaVowels = countIpaSyllables(cleanIpa);
    const minCmu = Math.min(...ref.v);
    const maxCmu = Math.max(...ref.v);
    if (ipaVowels === 0 || ipaVowels < minCmu - 1 || ipaVowels > maxCmu + 1) {
      issues.push(`IPA_SYLLABLE_MISMATCH:got=${ipaVowels},cmu=${ref.v.join('|')}`);
    }
    if (Array.isArray(ref.c) && ref.c.length > 0) {
      const appCons = extractConsonantSkeleton(cleanIpa);
      const minConsDist = Math.min(...ref.c.map((c) => levenshteinDist(appCons, c)));
      const maxAllowed = appCons.length >= 6 ? 2 : (cleanWord === 'reunion' ? 2 : 1);
      if (minConsDist > maxAllowed) {
        issues.push(`IPA_CONSONANT_MISMATCH:got=${appCons},ref=${ref.c.join('|')},dist=${minConsDist}`);
      }
    }
    if (cleanWord === 'overhead' && pos === 'n') {
      const stressIdx = getPrimaryStressSyllableIndex(cleanIpa);
      if (stressIdx !== 0) {
        issues.push(`IPA_NOUN_STRESS_MISMATCH:expected=0,got=${stressIdx}`);
      }
    }
    if (cleanWord === 'sedentary' && ipaVowels < 4) {
      issues.push(`IPA_MISSING_VOWELS:sedentary_expected>=4,got=${ipaVowels}`);
    }
    if (cleanWord === 'presentation' && ipaVowels < 4) {
      issues.push(`IPA_MISSING_SCHWA:presentation_expected>=4,got=${ipaVowels}`);
    }
    if (cleanWord === 'renaissance' && ipaVowels < 3) {
      issues.push(`IPA_MISSING_SCHWA:renaissance_expected>=3,got=${ipaVowels}`);
    }
  } else if (cleanWord.length > 0) {
    issues.push(`IPA_UNCOVERED_BY_DICTIONARY:${cleanWord}`);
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
const VI_DIACRITIC_RE = /[đĐăĂâÂêÊôÔơƠưƯạảãấầẩẫậắằẳẵặẹẻẽếềểễệịỉĩọỏõốồổỗộớờởỡợụủũứừửữựỳýỷỹỵ]/;

export function findGluedPinyinTokensInText(text) {
  const hits = [];
  const str = String(text || '');
  const tokens = str.split(/[\s,，。！？?!.;:：；'"“”‘’()（）\[\]【】\/\-—+·=<>]+/).filter(Boolean);
  for (const tok of tokens) {
    if (VI_DIACRITIC_RE.test(tok)) continue;
    const toneCount = (tok.match(TONE_VOWELS_RE) || []).length;
    if (toneCount >= 2) {
      hits.push(tok);
    }
  }
  return hits;
}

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

const ERHUA_SEP_R_RE = /([a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ])\s+r(?=\s|[.,!?;:"'）)\]}]|$)/i;
const ERHUA_SEP_NEUTRAL_ER_RE = /([a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ])\s+er(?=\s|[.,!?;:"'）)\]}]|$)/i;
const ERHUA_SEP_ER_RE = /\b(zhè|nà|nǎ|diǎn|wán|shì|tiáo|xià|huì|huǐ|hái|huà|hua|kòng|kuài|tóu|tou|tiān|niǎo)\s+ér\b(?!\s+(?:zi|tóng|nǚ)\b)/i;

export function hasNonstandardErhua(pinyinText) {
  const s = String(pinyinText || '');
  return ERHUA_SEP_R_RE.test(s) || ERHUA_SEP_NEUTRAL_ER_RE.test(s) || ERHUA_SEP_ER_RE.test(s);
}

export function checkZhPinyinIntegrity({ root = DEFAULT_ROOT } = {}) {
  const wordPinyins = new Map();
  const gluedErrors = [];
  const mismatchErrors = [];
  const auxFieldErrors = [];
  let erhuaFieldsChecked = 0;
  let erhuaErrors = 0;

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

  // Scan EVERY string field across ALL ZH content JSONs (YL-028: mnemonic, usageNoteVi, literalVi, cultureTipVi, explainVi, commonMistakeVi, answer, pinyin, etc.)
  const SKIP_PINYIN_SCAN_FIELDS = new Set([
    'id', 'audio', 'audioSlow', 'url', 'kind', 'type', 'icon', 'hanzi', 'target', 'audioText', 'file', 'image', 'ageBand',
  ]);

  for (const absFile of zhFiles) {
    const relFile = path.relative(root, absFile).replace(/\\/g, '/');
    const data = JSON.parse(fs.readFileSync(absFile, 'utf8'));

    const PINYIN_FIELD_NAMES = new Set(['pinyin', 'examplePinyin', 'pinyinPrompt', 'npcPinyin', 'passagePinyin']);
    const scanAux = (node, p, id, parentKey = '') => {
      if (typeof node === 'string') {
        if (SKIP_PINYIN_SCAN_FIELDS.has(parentKey)) return;
        const hits = findGluedPinyinTokensInText(node);
        for (const tok of hits) {
          auxFieldErrors.push({ file: relFile, id, field: parentKey, path: p, token: tok, issue: `AUX_GLUED_PINYIN:${parentKey}:${tok}` });
        }
        // DT2-027: enforce single unified fused erhua convention (-r, no separated ' r', neutral ' er', or erhua ' ér')
        if (PINYIN_FIELD_NAMES.has(parentKey)) {
          erhuaFieldsChecked += 1;
          if (hasNonstandardErhua(node)) {
            erhuaErrors += 1;
            auxFieldErrors.push({ file: relFile, id, field: parentKey, path: p, token: node.slice(0, 60), issue: `DT2027_NONSTANDARD_ERHUA:${parentKey}` });
          }
        }
      } else if (Array.isArray(node)) {
        node.forEach((v, i) => scanAux(v, `${p}[${i}]`, id, parentKey));
      } else if (node && typeof node === 'object') {
        const nid = node.id || id;
        for (const [k, v] of Object.entries(node)) {
          scanAux(v, `${p}.${k}`, nid, k);
        }
      }
    };
    scanAux(data, '', null);

    if (relFile.endsWith('/words.json')) {
      const list = Array.isArray(data) ? data : data.words || [];
      for (const w of list) {
        recordWord(w.hanzi, w.pinyin, `${relFile}:${w.id}`);
        const check = verifyZhPinyinPair(w.hanzi, w.pinyin);
        if (!check.ok) {
          for (const iss of check.issues) {
            if (iss.startsWith('GLUED_')) gluedErrors.push({ file: relFile, id: w.id, hanzi: w.hanzi, pinyin: w.pinyin, issue: iss });
            else mismatchErrors.push({ file: relFile, id: w.id, hanzi: w.hanzi, pinyin: w.pinyin, issue: iss });
          }
        }
        // Check parenthesized pinyin in mnemonic matches w.pinyin for the same headword
        const mn = String(w.mnemonic || '');
        const m = mn.match(/「([^」]+)」\s*\(([^)]+)\)/);
        if (m && m[1] === w.hanzi) {
          if (m[2].trim().toLowerCase() !== String(w.pinyin || '').trim().toLowerCase()) {
            auxFieldErrors.push({
              file: relFile,
              id: w.id,
              field: 'mnemonic',
              hanzi: w.hanzi,
              expected: w.pinyin,
              got: m[2].trim(),
              issue: `MNEMONIC_PINYIN_MISMATCH:${m[2].trim()}!=${w.pinyin}`,
            });
          }
        }
      }
    } else if (relFile.endsWith('/readings.json')) {
      for (const r of data) {
        for (const p of r.paragraphs || []) {
          for (const t of p.tokens || []) {
            if (t.w && t.pinyin) {
              recordWord(t.w, t.pinyin, `${relFile}:${r.id}`);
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
    ok: conflicts.length === 0 && gluedErrors.length === 0 && mismatchErrors.length === 0 && auxFieldErrors.length === 0,
    conflicts,
    gluedErrors,
    mismatchErrors,
    auxFieldErrors,
    erhuaFieldsChecked,
    erhuaErrors,
  };
}

// =========================================================================
// 3. YL-029 / DT2-022 / DT2-023 — JA Hepburn romaji convention gate
//    - `っち` -> `tch` only (no `cch`) [YL-029 / DT2-023]
//    - Published vowel-based long-vowel convention [DT2-022]:
//      ū/ā use macron; native Japanese long-o (おお/おう, reading without ー) uses written-out oo/ou (no ō macron);
//      katakana loanwords (reading with ー) keep ō macron.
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

export function verifyJaRomajiLongO(reading, romaji) {
  const r = String(reading || '').trim();
  const rom = String(romaji || '').trim();
  if (!/[ōŌ]/.test(rom)) return { ok: true, issues: [] };
  // Native Japanese words (no katakana prolonged sound mark ー in reading) must spell out oo/ou
  if (!r.includes('ー')) {
    return { ok: false, issues: [`JA_ROMAJI_NATIVE_O_MACRON:reading=${r},romaji=${rom}(expected_oo_or_ou)`] };
  }
  return { ok: true, issues: [] };
}

export function checkJaRomajiConventions({ root = DEFAULT_ROOT } = {}) {
  let tchiChecked = 0;
  let longOChecked = 0;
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
      if (/[ōŌ]/.test(String(w.phonetic || '')) || /おお|おう/.test(String(w.reading || ''))) {
        longOChecked++;
        const resO = verifyJaRomajiLongO(w.reading, w.phonetic);
        if (!resO.ok) errors.push({ file: rel, id: w.id, text: w.text, reading: w.reading, phonetic: w.phonetic, issues: resO.issues });
      }
    }
  }
  return { ok: errors.length === 0, tchiChecked, longOChecked, errors };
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

// =========================================================================
// 6. DT2-032 (+ DT2-031) — JA sentence-level reading DP gate
// =========================================================================
const JA_SENTENCE_PUNCT_RE = /[。、！？!?.,・「」『』（）()〜～\s\u3000\-—…：:／/]+/g;
const JA_RENDAKU_MAP = {
  か: ['が'], き: ['ぎ'], く: ['ぐ'], け: ['げ'], こ: ['ご'],
  さ: ['ざ'], し: ['じ'], す: ['ず'], せ: ['ぜ'], そ: ['ぞ'],
  た: ['だ'], ち: ['ぢ', 'じ'], つ: ['づ', 'ず'], て: ['で'], と: ['ど'],
  は: ['ば', 'ぱ'], ひ: ['び', 'ぴ'], ふ: ['ぶ', 'ぷ'], へ: ['べ', 'ぺ'], ほ: ['ぼ', 'ぽ'],
};

function jaKataToHira(str) {
  return String(str || '').replace(/[\u30a1-\u30f6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}

function buildExpandedJaReadingDict(rawDict) {
  const expanded = new Map();
  for (const [surface, rdgs] of Object.entries(rawDict)) {
    const set = new Set(rdgs);
    for (const r of rdgs) {
      if (!r) continue;
      if (JA_RENDAKU_MAP[r[0]]) {
        for (const alt of JA_RENDAKU_MAP[r[0]]) {
          set.add(alt + r.slice(1));
        }
      }
      if (r.length >= 2 && (r.endsWith('く') || r.endsWith('つ') || r.endsWith('ち') || r.endsWith('き'))) {
        set.add(`${r.slice(0, -1)}っ`);
      }
    }
    expanded.set(surface, [...set]);
  }
  return expanded;
}

const JA_EXPANDED_READINGS = buildExpandedJaReadingDict(JA_KANJI_READINGS_RAW);
JA_EXPANDED_READINGS.set('戻', [...new Set([...(JA_EXPANDED_READINGS.get('戻') || []), 'もど'])]);
JA_EXPANDED_READINGS.set('戻ります', [...new Set([...(JA_EXPANDED_READINGS.get('戻ります') || []), 'もどります'])]);
JA_EXPANDED_READINGS.set('AI', [...new Set([...(JA_EXPANDED_READINGS.get('AI') || []), 'えーあい'])]);

export function verifyJaSentenceReading(target, reading, { allowKatakanaInReading = false } = {}) {
  const rawTarget = String(target || '').trim();
  const rawReading = String(reading || '').trim();
  const issues = [];

  if (!rawTarget || !rawReading) {
    return { ok: false, issues: ['JA_SENTENCE_EMPTY_TARGET_OR_READING'] };
  }
  if (/[\u4e00-\u9fff]/.test(rawReading)) {
    issues.push(`JA_SENTENCE_READING_HAS_KANJI:${rawReading}`);
  }
  if (/[a-zA-Z]/.test(rawReading)) {
    issues.push(`JA_SENTENCE_READING_HAS_LATIN:${rawReading}`);
  }
  if (!allowKatakanaInReading && /[\u30a1-\u30fa]/.test(rawReading)) {
    issues.push(`JA_SENTENCE_READING_HAS_KATAKANA:${rawReading}`);
  }
  if (issues.length > 0) return { ok: false, issues };

  const t = jaKataToHira(rawTarget).replace(JA_SENTENCE_PUNCT_RE, '');
  const r = jaKataToHira(rawReading).replace(JA_SENTENCE_PUNCT_RE, '');
  const n = t.length;
  const m = r.length;
  const memo = new Map();

  const solve = (i, j) => {
    const key = i * (m + 1) + j;
    if (memo.has(key)) return memo.get(key);
    if (i === n) return j === m;
    const ch = t[i];
    const code = ch.charCodeAt(0);
    // Pure hiragana (including ゔ U+3094) or ー must match literally
    if ((code >= 0x3041 && code <= 0x3096) || ch === 'ー') {
      const ok = j < m && r[j] === ch && solve(i + 1, j + 1);
      memo.set(key, ok);
      return ok;
    }
    // Iteration mark 々 repeats previous kanji's reading (incl. rendaku)
    if (ch === '々' && i > 0) {
      const prevCands = JA_EXPANDED_READINGS.get(t[i - 1]) || [];
      for (const rd of prevCands) {
        if (r.startsWith(rd, j) && solve(i + 1, j + rd.length)) {
          memo.set(key, true);
          return true;
        }
      }
    }
    const maxL = Math.min(8, n - i);
    for (let L = maxL; L >= 1; L--) {
      const cands = JA_EXPANDED_READINGS.get(t.slice(i, i + L));
      if (!cands) continue;
      for (const rd of cands) {
        if (r.startsWith(rd, j) && solve(i + L, j + rd.length)) {
          memo.set(key, true);
          return true;
        }
      }
    }
    memo.set(key, false);
    return false;
  };

  if (!solve(0, 0)) {
    issues.push(`JA_SENTENCE_READING_MISMATCH:target="${rawTarget}",reading="${rawReading}"`);
  }
  return { ok: issues.length === 0, issues };
}

export function extractJaSentencePairs({ root = DEFAULT_ROOT } = {}) {
  const pairs = [];
  for (const s of [1, 2, 3, 4]) {
    const rel = `content/ja/stage-${s}/words.json`;
    const abs = path.join(root, rel);
    if (!fs.existsSync(abs)) continue;
    const raw = JSON.parse(fs.readFileSync(abs, 'utf8'));
    const list = Array.isArray(raw) ? raw : raw.words || [];
    for (const w of list) {
      if (w.example?.target && w.example?.reading) {
        pairs.push({ loc: `${rel}#${w.id}.example`, target: w.example.target, reading: w.example.reading, allowKatakana: false });
      }
      if (Array.isArray(w.examples)) {
        w.examples.forEach((ex, idx) => {
          if (ex?.target && ex?.reading) {
            pairs.push({ loc: `${rel}#${w.id}.examples[${idx}]`, target: ex.target, reading: ex.reading, allowKatakana: false });
          }
        });
      }
    }
  }
  const courseAbs = path.join(root, 'src/data/lang/japaneseCourse.ts');
  if (fs.existsSync(courseAbs)) {
    const lines = fs.readFileSync(courseAbs, 'utf8').split(/\r?\n/);
    lines.forEach((line, idx) => {
      const mTup = line.match(/\[\s*'([^']+)',\s*'([^']+)',\s*'([^']+)',\s*'([^']+)',\s*'([^']+)',\s*'([^']+)'/);
      if (mTup && /[\u3040-\u30ff\u4e00-\u9fff]/.test(mTup[1])) {
        pairs.push({ loc: `src/data/lang/japaneseCourse.ts:${idx + 1}`, target: mTup[5], reading: mTup[6], allowKatakana: true });
        return;
      }
      const mObj = line.match(/target:\s*'([^']+)',\s*reading:\s*'([^']+)'/);
      if (mObj) {
        pairs.push({ loc: `src/data/lang/japaneseCourse.ts:${idx + 1}`, target: mObj[1], reading: mObj[2], allowKatakana: true });
        return;
      }
      // DT2-033: Every JA pattern exampleTarget MUST carry exampleReading on the next line and pass DP reading check
      const mPat = line.match(/exampleTarget:\s*'([^']+)'/);
      if (mPat) {
        const nextLine = lines[idx + 1] || '';
        const mRead = nextLine.match(/exampleReading:\s*'([^']+)'/);
        pairs.push({
          loc: `src/data/lang/japaneseCourse.ts:${idx + 1}`,
          target: mPat[1],
          reading: mRead ? mRead[1] : '',
          allowKatakana: true,
        });
      }
    });
  }
  return pairs;
}

export function checkJaSentenceReadings({ root = DEFAULT_ROOT } = {}) {
  const pairs = extractJaSentencePairs({ root });
  const errors = [];
  for (const p of pairs) {
    const res = verifyJaSentenceReading(p.target, p.reading, { allowKatakanaInReading: p.allowKatakana });
    if (!res.ok) {
      errors.push({ loc: p.loc, target: p.target, reading: p.reading, issues: res.issues });
    }
  }
  return { ok: errors.length === 0, checked: pairs.length, dictEntries: JA_EXPANDED_READINGS.size, errors };
}

// =========================================================================
// 7. DT2-034 — JA `ヴァ` row unified convention gate (`ゔぁ/ゔぃ/ゔ/ゔぇ/ゔぉ` Hiragana)
// =========================================================================
const JA_VA_ROW_MAP = [
  ['ヴァ', 'ゔぁ', 'ば'],
  ['ヴィ', 'ゔぃ', 'び'],
  ['ヴェ', 'ゔぇ', 'べ'],
  ['ヴォ', 'ゔぉ', 'ぼ'],
  ['ヴ', 'ゔ', 'ぶ'],
];

export function verifyJaVaRowConvention(target, reading) {
  const t = String(target || '');
  const r = String(reading || '');
  const issues = [];
  if (/ヴ/.test(r)) {
    issues.push(`JA_VA_ROW_KATAKANA_IN_READING:${r}(expected_hiragana_ゔ行)`);
  }
  for (const [kata, hiraExpected] of JA_VA_ROW_MAP) {
    if (t.includes(kata) && !r.includes(hiraExpected)) {
      issues.push(`JA_VA_ROW_CONVENTION_MISMATCH:target_has_${kata},reading_missing_${hiraExpected}`);
      break;
    }
  }
  return { ok: issues.length === 0, issues };
}

export function checkJaVaRowConvention({ root = DEFAULT_ROOT } = {}) {
  const pairs = extractJaSentencePairs({ root });
  let vaRowChecked = 0;
  const errors = [];
  for (const p of pairs) {
    if (/[ヴゔ]/.test(p.target) || /[ヴゔ]/.test(p.reading)) {
      vaRowChecked++;
      const res = verifyJaVaRowConvention(p.target, p.reading);
      if (!res.ok) errors.push({ loc: p.loc, target: p.target, reading: p.reading, issues: res.issues });
    }
  }
  for (const s of [1, 2, 3, 4]) {
    const rel = `content/ja/stage-${s}/words.json`;
    const abs = path.join(root, rel);
    if (!fs.existsSync(abs)) continue;
    const raw = JSON.parse(fs.readFileSync(abs, 'utf8'));
    const list = Array.isArray(raw) ? raw : raw.words || [];
    for (const w of list) {
      if (/[ヴゔ]/.test(w.text || '') || /[ヴゔ]/.test(w.reading || '')) {
        vaRowChecked++;
        const res = verifyJaVaRowConvention(w.text, w.reading);
        if (!res.ok) errors.push({ loc: `${rel}#${w.id}`, target: w.text, reading: w.reading, issues: res.issues });
      }
    }
  }
  return { ok: errors.length === 0, convention: 'hiragana-vu-row (ヴァ→ゔぁ, ヴィ→ゔぃ, ヴ→ゔ, ヴェ→ゔぇ, ヴォ→ゔぉ)', vaRowChecked, errors };
}

// =========================================================================
// 8. DT2-035 — Secondary track readings knownPercent gate (bct + nang-cao)
// =========================================================================
export function computeTrackReadingKnownPercent(reading, taughtVocabSet) {
  const newSet = new Set(reading?.newWords || []);
  const hanziTokens = [];
  for (const p of reading?.paragraphs || []) {
    for (const t of p.tokens || []) {
      // Proper character names from YL-048 (玉宝, 小玲, 小安, 小河...) are non-vocabulary proper nouns, just like Latin "Yubao"/"Linh" before migration
      if (/[\u4e00-\u9fff]/.test(t.w || '') && !ZH_PROPER_NAME_HANZI.has(t.w)) hanziTokens.push(t);
    }
  }
  if (hanziTokens.length === 0) {
    return { known: 0, total: 0, exactPct: 100, knownPercent: 100 };
  }
  let known = 0;
  for (const t of hanziTokens) {
    if (t.isNew || newSet.has(t.w)) continue;
    if (taughtVocabSet.has(t.w)) known++;
  }
  const exactPct = (known / hanziTokens.length) * 100;
  return {
    known,
    total: hanziTokens.length,
    exactPct: Number(exactPct.toFixed(2)),
    knownPercent: Math.round(exactPct),
  };
}

export function verifyTrackReadingKnownPercentEntry(reading, taughtVocabSet, { tolerance = 1 } = {}) {
  const issues = [];
  const declared = Number(reading?.knownPercent);
  const calc = computeTrackReadingKnownPercent(reading, taughtVocabSet);
  const newWordsCount = (reading?.newWords || []).length;

  if (!Number.isFinite(declared)) {
    issues.push('TRACK_READING_KNOWN_PERCENT_MISSING');
  } else {
    if (declared === 100 && (newWordsCount > 0 || calc.knownPercent < 99)) {
      issues.push(`TRACK_READING_FLAT_100_PLACEHOLDER:declared=100,computed=${calc.knownPercent},newWords=${newWordsCount}`);
    }
    if (Math.abs(declared - calc.knownPercent) > tolerance) {
      issues.push(`TRACK_READING_KNOWN_PERCENT_DRIFT:declared=${declared},computed=${calc.knownPercent},exact=${calc.exactPct}`);
    }
  }
  return { ok: issues.length === 0, declared, computed: calc.knownPercent, exactPct: calc.exactPct, issues };
}

export function checkTrackReadingsKnownPercent({ root = DEFAULT_ROOT, tolerance = 1 } = {}) {
  const mainByStage = {};
  for (const st of [1, 2, 3, 4]) {
    const p = path.join(root, `content/stage-${st}/words.json`);
    mainByStage[st] = fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')).map((w) => w.hanzi) : [];
  }

  let checked = 0;
  let flat100Count = 0;
  const errors = [];

  for (const track of ['bct', 'nang-cao']) {
    const trackByStage = {};
    for (const st of [1, 2, 3, 4]) {
      const wp = path.join(root, `content/tracks/${track}/stage-${st}/words.json`);
      trackByStage[st] = fs.existsSync(wp) ? JSON.parse(fs.readFileSync(wp, 'utf8')).map((w) => w.hanzi) : [];
    }
    for (const st of [1, 2, 3, 4]) {
      const rel = `content/tracks/${track}/stage-${st}/readings.json`;
      const rp = path.join(root, rel);
      if (!fs.existsSync(rp)) continue;
      const taught = new Set();
      for (let s = 1; s <= st; s++) {
        for (const h of mainByStage[s]) taught.add(h);
        for (const h of trackByStage[s]) taught.add(h);
      }
      const readings = JSON.parse(fs.readFileSync(rp, 'utf8'));
      for (const r of readings) {
        checked++;
        if (r.knownPercent === 100) flat100Count++;
        const res = verifyTrackReadingKnownPercentEntry(r, taught, { tolerance });
        if (!res.ok) {
          errors.push({ file: rel, id: r.id, declared: res.declared, computed: res.computed, exactPct: res.exactPct, issues: res.issues });
        }
      }
    }
  }
  return { ok: errors.length === 0, checked, flat100Count, errors };
}

// =========================================================================
// 9. YL-046 — Tone 3 F0 catalog & teaching model quality gate
// =========================================================================
export function checkZhTone3Catalog({ root = DEFAULT_ROOT } = {}) {
  const runtimePath = path.join(root, 'src/data/zhTone3Catalog.json');
  const reportPath = path.join(root, 'docs/audit/zh-tone3-f0-catalog.json');
  const errors = [];

  if (!fs.existsSync(runtimePath)) {
    return { ok: false, total: 0, deep: 0, shallow: 0, reject: 0, errors: ['MISSING_ZH_TONE3_CATALOG_JSON'] };
  }
  if (!fs.existsSync(reportPath)) {
    return { ok: false, total: 0, deep: 0, shallow: 0, reject: 0, errors: ['MISSING_ZH_TONE3_AUDIT_REPORT_JSON'] };
  }

  const catalog = JSON.parse(fs.readFileSync(runtimePath, 'utf8'));
  const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));

  const deep = catalog.deepWordIds || [];
  const shallow = catalog.shallowWordIds || [];
  const rejected = catalog.rejectedWordIds || [];
  const total = deep.length + shallow.length + rejected.length;

  if (total < 84) errors.push(`TONE3_CATALOG_INCOMPLETE:total=${total}<84`);
  if (catalog.summary?.total !== total) errors.push(`TONE3_SUMMARY_MISMATCH:summary=${catalog.summary?.total},actual=${total}`);
  if (!deep.includes('w-014')) errors.push('TONE3_HAO_W014_NOT_DEEP');

  const seen = new Set();
  for (const id of [...deep, ...shallow, ...rejected]) {
    if (seen.has(id)) errors.push(`TONE3_DUPLICATE_WORD_ID:${id}`);
    seen.add(id);
  }

  const hao = report.round4Spotlight?.hao;
  if (!hao || hao.verdict !== 'deep' || hao.predictedTone !== 3 || hao.dipSemitones < 1.0) {
    errors.push(`TONE3_HAO_F0_FAIL:${JSON.stringify(hao || null)}`);
  }
  if (!report.round4Spotlight?.wang || !report.round4Spotlight?.ke) {
    errors.push('TONE3_MISSING_ROUND4_SPOTLIGHT');
  }

  return {
    ok: errors.length === 0,
    total,
    deep: deep.length,
    shallow: shallow.length,
    reject: rejected.length,
    haoDipSt: hao?.dipSemitones ?? 0,
    errors,
  };
}

// =========================================================================
// 10. YL-048 — Hard error gate blocking undeclared Latin tokens in ZH content
//     Covers primary ZH fields AND auxiliary exercise fields (tiles, answer, hanziPrompt,
//     acceptedAnswers, and CJK-bearing options/label/value/q).
// =========================================================================
export function checkZhLatinTextForViolations(text) {
  const toks = String(text || '').match(/[A-Za-zÀ-ỹ]{2,}/g) || [];
  return toks.filter((t) => !ZH_ALLOWED_LATIN_EXCEPTIONS.has(t.toLowerCase()));
}

export function checkZhLatinPolicy({ root = DEFAULT_ROOT } = {}) {
  const ZH_TEXT_KEYS = new Set([
    'hanzi', 'hanziPrompt', 'audioText', 'npcHanzi', 'exampleHanzi', 'passageHanzi', 'sentenceHanzi', 'titleHanzi', 'expectedHanzi', 'acceptedAnswers', 'w',
  ]);
  const CJK_AUX_KEYS = new Set(['answer', 'label', 'value', 'q', 'options']);
  const violations = [];
  let fieldsChecked = 0;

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
    if (
      rel.startsWith('content/en/') ||
      rel.startsWith('content/ja/') ||
      rel.endsWith('radicals.json') ||
      rel.endsWith('vi-traps.json') ||
      rel.endsWith('qa-content-baseline.json')
    ) continue;
    const data = JSON.parse(fs.readFileSync(absFile, 'utf8'));
    const scan = (node, p, parentKey = '') => {
      if (Array.isArray(node)) {
        const isZhTiles = parentKey === 'tiles' && node.some((x) => typeof x === 'string' && /[\u4e00-\u9fff]/.test(x));
        node.forEach((v, i) => {
          if (typeof v === 'string') {
            const hasCjk = /[\u4e00-\u9fff]/.test(v);
            const hasVi = VI_DIACRITIC_RE.test(v);
            if (isZhTiles || parentKey === 'acceptedAnswers' || (parentKey === 'options' && hasCjk && !hasVi)) {
              fieldsChecked++;
              const bad = checkZhLatinTextForViolations(v);
              if (bad.length > 0) violations.push({ file: rel, path: `${p}[${i}]`, field: parentKey, tokens: bad, text: v.slice(0, 100) });
            }
          } else {
            scan(v, `${p}[${i}]`, parentKey);
          }
        });
      } else if (node && typeof node === 'object') {
        for (const [k, v] of Object.entries(node)) {
          if (typeof v === 'string') {
            const hasCjk = /[\u4e00-\u9fff]/.test(v);
            const hasVi = VI_DIACRITIC_RE.test(v);
            if (ZH_TEXT_KEYS.has(k) || (CJK_AUX_KEYS.has(k) && hasCjk && !hasVi)) {
              const targetStr = (k === 'label' || k === 'value' || k === 'options') ? v.replace(/\s*\([^)]+\)\s*/g, ' ') : v;
              fieldsChecked++;
              const bad = checkZhLatinTextForViolations(targetStr);
              if (bad.length > 0) {
                violations.push({ file: rel, path: `${p}.${k}`, field: k, tokens: bad, text: v.slice(0, 100) });
              }
            }
          } else {
            scan(v, `${p}.${k}`, k);
          }
        }
      }
    };
    scan(data, '', '');
  }

  return {
    ok: violations.length === 0,
    fieldsChecked,
    allowedExceptionsCount: ZH_ALLOWED_LATIN_EXCEPTIONS.size,
    violations,
  };
}

// =========================================================================
// 11. YL-022 — Hard gate: 0 duplicate options (label/value case-folded) across all lessons.json
// =========================================================================
export function verifyExerciseOptionsUnique(ex) {
  const opts = Array.isArray(ex?.options) ? ex.options : [];
  const issues = [];
  if (opts.length < 2) return { ok: true, issues };
  const seenLabels = new Set();
  const seenValues = new Set();
  for (const o of opts) {
    const label = (typeof o === 'string' ? o : String(o?.label ?? '')).trim().toLowerCase();
    const value = (typeof o === 'string' ? o : String(o?.value ?? o?.label ?? '')).trim().toLowerCase();
    if (label && seenLabels.has(label)) issues.push(`DUPLICATE_OPTION_LABEL:${label}`);
    if (value && seenValues.has(value)) issues.push(`DUPLICATE_OPTION_VALUE:${value}`);
    if (label) seenLabels.add(label);
    if (value) seenValues.add(value);
  }
  return { ok: issues.length === 0, issues };
}

export function checkAllLessonsUniqueOptions({ root = DEFAULT_ROOT } = {}) {
  const errors = [];
  let exercisesChecked = 0;
  function walk(dir, out = []) {
    if (!fs.existsSync(dir)) return out;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p, out);
      else if (e.name === 'lessons.json') out.push(p);
    }
    return out;
  }
  for (const abs of walk(path.join(root, 'content'))) {
    const rel = path.relative(root, abs).replace(/\\/g, '/');
    const lessons = JSON.parse(fs.readFileSync(abs, 'utf8'));
    for (const l of Array.isArray(lessons) ? lessons : []) {
      for (const ex of l.exercises || []) {
        if (!Array.isArray(ex.options) || ex.options.length === 0) continue;
        exercisesChecked++;
        const res = verifyExerciseOptionsUnique(ex);
        if (!res.ok) errors.push({ file: rel, lessonId: l.id, exerciseId: ex.id, issues: res.issues });
      }
    }
  }
  return { ok: errors.length === 0, exercisesChecked, errors };
}

// =========================================================================
// 12. YL-024 + YL-025 — Hard gate: distinct glosses for 脚/腿 in same stage + accurate 感冒 gloss
// =========================================================================
export function checkZhGlossSafety({ root = DEFAULT_ROOT } = {}) {
  const errors = [];
  const s3Path = path.join(root, 'content/stage-3/words.json');
  if (fs.existsSync(s3Path)) {
    const s3 = JSON.parse(fs.readFileSync(s3Path, 'utf8'));
    const jiao = s3.find((w) => w.hanzi === '脚');
    const tui = s3.find((w) => w.hanzi === '腿');
    if (jiao && tui && String(jiao.meaningVi || '').trim().toLowerCase() === String(tui.meaningVi || '').trim().toLowerCase()) {
      errors.push({ code: 'YL024_DUPLICATE_JIAO_TUI_GLOSS', jiao: jiao.meaningVi, tui: tui.meaningVi });
    }
  }
  const s4Path = path.join(root, 'content/stage-4/words.json');
  if (fs.existsSync(s4Path)) {
    const s4 = JSON.parse(fs.readFileSync(s4Path, 'utf8'));
    const ganmao = s4.find((w) => w.id === 'w4-064' || w.hanzi === '感冒');
    if (ganmao && /hứng thú/i.test(String(ganmao.meaningVi || '') + ' ' + String(ganmao.mnemonic || ''))) {
      errors.push({ code: 'YL025_GANMAO_MISLEADING_GLOSS', id: ganmao.id, meaningVi: ganmao.meaningVi });
    }
    // DT2-037: 羊 w4-018 must not use bare Han-Viet "dương"
    const yang = s4.find((w) => w.id === 'w4-018' || w.hanzi === '羊');
    if (yang && /^dương$/i.test(String(yang.meaningVi || '').trim())) {
      errors.push({ code: 'DT2037_YANG_BARE_HANVIET', id: yang.id, meaningVi: yang.meaningVi });
    }
  }
  const s1Path = path.join(root, 'content/stage-1/words.json');
  const nc2Path = path.join(root, 'content/tracks/nang-cao/stage-2/words.json');
  if (fs.existsSync(s1Path) && fs.existsSync(nc2Path)) {
    const s1 = JSON.parse(fs.readFileSync(s1Path, 'utf8'));
    const nc2 = JSON.parse(fs.readFileSync(nc2Path, 'utf8'));
    const wei1 = s1.find((w) => w.id === 'w-263');
    const wei2 = nc2.find((w) => w.id === 'w-nc-t14-2');
    if (wei1 && !/cho ăn/i.test(String(wei1.meaningVi || ''))) {
      errors.push({ code: 'DT2037_WEI_MISSING_POLYSEMY_NOTE', id: wei1.id, meaningVi: wei1.meaningVi });
    }
    if (wei2 && !/alô/i.test(String(wei2.meaningVi || ''))) {
      errors.push({ code: 'DT2037_WEI_MISSING_POLYSEMY_NOTE', id: wei2.id, meaningVi: wei2.meaningVi });
    }
  }
  const en2Path = path.join(root, 'content/en/stage-2/words.json');
  if (fs.existsSync(en2Path)) {
    const en2Raw = JSON.parse(fs.readFileSync(en2Path, 'utf8'));
    const en2 = Array.isArray(en2Raw) ? en2Raw : en2Raw.words || [];
    const book = en2.find((w) => w.id === 'en-s2-u5-47');
    if (book && !/quyển sách/i.test(String(book.meaningVi || ''))) {
      errors.push({ code: 'DT2037_BOOK_MISSING_POLYSEMY_NOTE', id: book.id, meaningVi: book.meaningVi });
    }
  }
  return { ok: errors.length === 0, errors };
}

// =========================================================================
// 13. DT2-029 + DT2-028 — EN phonetics: no Vietnamese text in IPA/sub fields & full-sentence grammar IPA coverage
// =========================================================================
export function verifyEnPhoneticNoVietnamese(phonetic) {
  const s = String(phonetic || '').trim();
  if (!s) return { ok: true, issues: [] };
  if (VI_DIACRITIC_RE.test(s) || /[áàảãạéèẻẽẹíìỉĩịóòỏõọúùủũụýỳỷỹỵ]/i.test(s)) {
    return { ok: false, issues: [`VI_TEXT_IN_EN_PHONETIC:${s}`] };
  }
  return { ok: true, issues: [] };
}

export function verifyEnGrammarPhoneticCoverage(target, phonetic) {
  const tWords = String(target || '')
    .replace(/[^A-Za-z0-9'\-\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const pTokens = String(phonetic || '')
    .replace(/[\/,.;:!?()]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (tWords.length >= 4 && pTokens.length < Math.max(3, tWords.length - 2)) {
    return { ok: false, targetWords: tWords.length, phoneticTokens: pTokens.length, issue: `TRUNCATED_EN_PHONETIC:${pTokens.length}/${tWords.length}` };
  }
  return { ok: true, targetWords: tWords.length, phoneticTokens: pTokens.length };
}

export function checkEnCoursePhonetics({ root = DEFAULT_ROOT } = {}) {
  const srcPath = path.join(root, 'src/data/lang/englishCourse.ts');
  const src = fs.readFileSync(srcPath, 'utf8');
  const dt2029Errors = [];
  const dt2028Errors = [];
  let subChecked = 0;
  let grammarChecked = 0;

  // Check every sub: '...' in englishCourse.ts (DT2-029)
  const subRe = /sub:\s*'([^']+)'/g;
  let m;
  while ((m = subRe.exec(src))) {
    subChecked++;
    const res = verifyEnPhoneticNoVietnamese(m[1]);
    if (!res.ok) dt2029Errors.push({ field: 'sub', value: m[1], issues: res.issues });
  }
  // Check every phonetic: '...' in englishCourse.ts (DT2-029)
  const phRe = /phonetic:\s*'([^']+)'/g;
  while ((m = phRe.exec(src))) {
    const res = verifyEnPhoneticNoVietnamese(m[1]);
    if (!res.ok) dt2029Errors.push({ field: 'phonetic', value: m[1], issues: res.issues });
  }
  // Check every EN words.json phonetic (DT2-029)
  for (const s of [1, 2, 3, 4]) {
    const abs = path.join(root, `content/en/stage-${s}/words.json`);
    if (!fs.existsSync(abs)) continue;
    const raw = JSON.parse(fs.readFileSync(abs, 'utf8'));
    for (const w of Array.isArray(raw) ? raw : raw.words || []) {
      const res = verifyEnPhoneticNoVietnamese(w.phonetic);
      if (!res.ok) dt2029Errors.push({ file: `content/en/stage-${s}/words.json`, id: w.id, value: w.phonetic, issues: res.issues });
      // DT2-018: General American IPA convention in EN words.json (no stray UK ɒ symbol)
      if (/ɒ/.test(String(w.phonetic || ''))) {
        dt2029Errors.push({ file: `content/en/stage-${s}/words.json`, id: w.id, value: w.phonetic, issues: ['DT2018_STRAY_UK_LOT_SYMBOL'] });
      }
    }
  }
  // Check all 16 grammar example pairs in englishCourse.ts (DT2-028)
  const exRe = /example:\s*\{\s*target:\s*'([^']+)',\s*phonetic:\s*'([^']+)'/g;
  while ((m = exRe.exec(src))) {
    grammarChecked++;
    const cov = verifyEnGrammarPhoneticCoverage(m[1], m[2]);
    if (!cov.ok) dt2028Errors.push({ target: m[1], phonetic: m[2], ...cov });
  }

  return {
    ok: dt2029Errors.length === 0 && dt2028Errors.length === 0,
    subChecked,
    grammarChecked,
    dt2029Errors,
    dt2028Errors,
  };
}

// =========================================================================
// 14. DT2-041 — Hard gate: 0 untranslated CJK characters in ZH->VI translation fields
// =========================================================================
export function checkZhViTranslationClean({ root = DEFAULT_ROOT } = {}) {
  const errors = [];
  let checked = 0;
  function walk(dir, out = []) {
    if (!fs.existsSync(dir)) return out;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p, out);
      else if (e.name.endsWith('.json')) out.push(p);
    }
    return out;
  }
  for (const abs of walk(path.join(root, 'content'))) {
    const rel = path.relative(root, abs).replace(/\\/g, '/');
    if (rel.startsWith('content/en/') || rel.startsWith('content/ja/') || rel.endsWith('radicals.json') || rel.endsWith('vi-traps.json') || rel.endsWith('qa-content-baseline.json')) continue;
    const data = JSON.parse(fs.readFileSync(abs, 'utf8'));
    const scan = (node, p) => {
      if (Array.isArray(node)) node.forEach((v, i) => scan(v, `${p}[${i}]`));
      else if (node && typeof node === 'object') {
        for (const k of ['vi', 'passageVi']) {
          if (typeof node[k] === 'string' && !p.includes('lookalikes') && !p.includes('slots.choices')) {
            checked++;
            if (/[\u4e00-\u9fff]/.test(node[k])) {
              errors.push({ file: rel, path: `${p}.${k}`, issue: 'UNTRANSLATED_CJK_IN_VI', snippet: node[k].slice(0, 120) });
            }
          }
        }
        if (typeof node.hanzi === 'string' && typeof node.vi === 'string') {
          if (node.hanzi.includes('五百') && /ba nghìn/i.test(node.vi)) {
            errors.push({ file: rel, path: p, issue: 'NUMERIC_MISTRANSLATION_500_AS_3000', hanzi: node.hanzi, vi: node.vi });
          }
          if (node.hanzi.includes('初一') && /lớp sáu|lớp 6/i.test(node.vi)) {
            errors.push({ file: rel, path: p, issue: 'GRADE_MISTRANSLATION_CHUYI_AS_GRADE6', hanzi: node.hanzi, vi: node.vi });
          }
        }
        for (const [k, v] of Object.entries(node)) scan(v, `${p}.${k}`);
      }
    };
    scan(data, '');
  }
  return { ok: errors.length === 0, checked, errors };
}

// =========================================================================
// 15. DT2-024 + Polyphone Pinyin↔Audio Context Gate (谁 shéi/shuí, 都, 得, 地, 便宜, 行, 调, 处, 落, 着)
// =========================================================================
const POLY_PY_L = '(?<![a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü])';
const POLY_PY_R = '(?![a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü])';
const pyRe = (pat) => new RegExp(`${POLY_PY_L}${pat}${POLY_PY_R}`, 'i');

const ZH_COMPOUND_POLYPHONE_FORBIDDEN = [
  { compound: '遛狗', badRe: pyRe('liú\\s+gǒu'), expected: 'liù gǒu' },
  { compound: '成为', badRe: pyRe('chéng\\s+wèi'), expected: 'chéng wéi' },
  { compound: '接种', badRe: pyRe('jiē\\s+zhǒng'), expected: 'jiē zhòng' },
  { compound: '不得了', badRe: pyRe('bù\\s+d[ée]\\s+le'), expected: 'bù dé liǎo' },
  { compound: '睡觉', badRe: pyRe('shuì\\s+jué'), expected: 'shuì jiào' },
  { compound: '成绩', badRe: pyRe('chéng\\s+jī'), expected: 'chéng jì' },
  { compound: '麻将', badRe: pyRe('má\\s+jiāng'), expected: 'má jiàng' },
  { compound: '栅栏', badRe: pyRe('shān\\s+lán'), expected: 'zhà lán' },
  { compound: '照片', badRe: pyRe('zhào\\s+piān'), expected: 'zhào piàn' },
  { compound: '各奔东西', badRe: pyRe('gè\\s+bēn\\s+dōng\\s+xī'), expected: 'gè bèn dōng xī' },
  { compound: '咖哩', badRe: pyRe('kā\\s+lī'), expected: 'kā lǐ' },
  { compound: '四个人', badRe: pyRe('sì\\s+kǒu\\s+rén'), expected: 'sì gè rén' },
  // Spoken Mandarin / TTS alignment rules (Đợt mới #1):
  { compound: '谁', badRe: pyRe('shuí'), expected: 'shéi' },
  { compound: '便宜', badRe: pyRe('biàn\\s+y[íi]'), expected: 'pián yi' },
  { compound: '都会', badRe: pyRe('dū\\s+huì'), expected: 'dōu huì', guard: (hz) => !/都会区/.test(hz) },
  { compound: '都很', badRe: pyRe('dū\\s+hěn'), expected: 'dōu hěn' },
  { compound: '两行', badRe: pyRe('liǎng\\s+xíng'), expected: 'liǎng háng' },
  { compound: '调大', badRe: pyRe('diào\\s+dà'), expected: 'tiáo dà' },
  { compound: '用处', badRe: pyRe('yòng\\s+chǔ'), expected: 'yòng chù' },
  { compound: '落下', badRe: pyRe('là\\s+xià'), expected: 'luò xià' },
  { compound: '饿不着', badRe: pyRe('è\\s+bù\\s+zhe'), expected: 'è bù zháo' },
  { compound: '我得去', badRe: pyRe('wǒ\\s+dé\\s+qù'), expected: 'wǒ děi qù' },
  { compound: '犯得上', badRe: pyRe('fàn\\s+děi\\s+shàng'), expected: 'fàn de shàng' },
  { compound: '贵得不得了', badRe: pyRe('guì\\s+dé\\s+bù\\s+dé\\s+liǎo'), expected: 'guì de bù dé liǎo' },
  { compound: '跑得', badRe: pyRe('pǎo\\s+dé'), expected: 'pǎo de' },
  { compound: '生活得', badRe: pyRe('shēng\\s+huó\\s+dé'), expected: 'shēng huó de' },
  { compound: '玩得', badRe: pyRe('wán\\s+dé'), expected: 'wán de' },
  { compound: '过得', badRe: pyRe('guò\\s+dé'), expected: 'guò de' },
  { compound: '工作得', badRe: pyRe('gōng\\s+zuò\\s+dé'), expected: 'gōng zuò de' },
  { compound: '寂寞得', badRe: pyRe('jì\\s+mò\\s+dé'), expected: 'jì mò de' },
  { compound: '看得', badRe: pyRe('kàn\\s+dé'), expected: 'kàn de' },
  { compound: '长得', badRe: pyRe('zhǎng\\s+dé'), expected: 'zhǎng de' },
  { compound: '比得上', badRe: pyRe('bǐ\\s+dé\\s+shàng'), expected: 'bǐ de shàng' },
  { compound: '沉得', badRe: pyRe('chén\\s+dé'), expected: 'chén de' },
  { compound: '瘦得', badRe: pyRe('shòu\\s+dé'), expected: 'shòu de' },
  { compound: '快得很', badRe: pyRe('kuài\\s+dé\\s+hěn'), expected: 'kuài de hěn' },
  { compound: '最想得到', badRe: pyRe('zuì\\s+xiǎng\\s+de\\s+dào'), expected: 'zuì xiǎng dé dào' },
  { compound: '不停地', badRe: pyRe('bù\\s+tíng\\s+dì'), expected: 'bù tíng de' },
  { compound: '耐心地', badRe: pyRe('nài\\s+xīn\\s+dì'), expected: 'nài xīn de' },
  { compound: '慢慢地', badRe: pyRe('màn\\s+màn\\s+dì'), expected: 'màn màn de' },
  { compound: '很幸运地', badRe: pyRe('hěn\\s+xìng\\s+yùn\\s+dì'), expected: 'hěn xìng yùn de' },
  { compound: '努力地', badRe: pyRe('nǔ\\s+lì\\s+dì'), expected: 'nǔ lì de' },
  { compound: '一般地说', badRe: pyRe('yī\\s+bān\\s+dì\\s+shuō'), expected: 'yī bān de shuō' },
  { compound: '无一例外地', badRe: pyRe('wú\\s+yī\\s+lì\\s+wài\\s+dì'), expected: 'wú yī lì wài de' },
  { compound: '音乐', badRe: pyRe('yīn\\s+lè'), expected: 'yīn yuè' },
  { compound: '变为', badRe: pyRe('biàn\\s+wèi'), expected: 'biàn wéi' },
];

export function verifyZhSentencePolyphonePinyin(hanzi, py) {
  const hz = String(hanzi || '');
  const p = String(py || '');
  const issues = [];
  for (const rule of ZH_COMPOUND_POLYPHONE_FORBIDDEN) {
    if (hz.includes(rule.compound) && (!rule.guard || rule.guard(hz)) && rule.badRe.test(p)) {
      issues.push(`POLYPHONE_CONTEXT_MISMATCH:${rule.compound}:expected_${rule.expected.replace(/\s+/g, '_')}`);
    }
  }
  return { ok: issues.length === 0, issues };
}

export function checkZhSentencePolyphonePinyin({ root = DEFAULT_ROOT } = {}) {
  const errors = [];
  let checked = 0;
  function walk(dir, out = []) {
    if (!fs.existsSync(dir)) return out;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p, out);
      else if (e.name.endsWith('.json')) out.push(p);
    }
    return out;
  }
  const PAIRS = [['hanzi', 'pinyin'], ['w', 'pinyin'], ['npcHanzi', 'npcPinyin'], ['hanziPrompt', 'pinyinPrompt'], ['exampleHanzi', 'examplePinyin'], ['passageHanzi', 'passagePinyin']];
  const ADV_DE_PRECEDING_RE = /(高兴|快乐|慢慢|努力|认真|小心|轻轻|大声|安静|耐心|不停)$/;
  for (const abs of walk(path.join(root, 'content'))) {
    const rel = path.relative(root, abs).replace(/\\/g, '/');
    if (rel.startsWith('content/en/') || rel.startsWith('content/ja/') || rel.endsWith('radicals.json') || rel.endsWith('vi-traps.json')) continue;
    const data = JSON.parse(fs.readFileSync(abs, 'utf8'));
    const scan = (node, p) => {
      if (Array.isArray(node)) {
        for (let i = 1; i < node.length; i++) {
          const prev = node[i - 1];
          const cur = node[i];
          if (prev && cur && typeof prev.w === 'string' && cur.w === '地' && cur.pinyin === 'dì' && ADV_DE_PRECEDING_RE.test(prev.w)) {
            checked++;
            errors.push({ file: rel, path: `${p}[${i}]`, hanzi: `${prev.w}地`, pinyin: `${prev.pinyin} dì`, issues: ['POLYPHONE_CONTEXT_MISMATCH:adverbial_地:expected_de'] });
          }
        }
        node.forEach((v, i) => scan(v, `${p}[${i}]`));
      } else if (node && typeof node === 'object') {
        for (const [hk, pk] of PAIRS) {
          if (typeof node[hk] === 'string' && typeof node[pk] === 'string') {
            checked++;
            const r = verifyZhSentencePolyphonePinyin(node[hk], node[pk]);
            if (!r.ok) errors.push({ file: rel, path: p, hanzi: node[hk], pinyin: node[pk], issues: r.issues });
          }
        }
        for (const [k, v] of Object.entries(node)) scan(v, `${p}.${k}`);
      }
    };
    scan(data, '');
  }
  return { ok: errors.length === 0, checked, rulesCount: ZH_COMPOUND_POLYPHONE_FORBIDDEN.length, errors };
}

// =========================================================================
// 16. DT2-038 — Hard gate: English weekdays MUST be capitalized in example sentences
// =========================================================================
export function checkEnWeekdayCapitalization({ root = DEFAULT_ROOT } = {}) {
  const errors = [];
  let checked = 0;
  const lowerWeekdayRe = /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/;
  for (const s of [1, 2, 3, 4]) {
    const rel = `content/en/stage-${s}/words.json`;
    const abs = path.join(root, rel);
    if (!fs.existsSync(abs)) continue;
    const raw = JSON.parse(fs.readFileSync(abs, 'utf8'));
    for (const w of Array.isArray(raw) ? raw : raw.words || []) {
      for (const ex of w.examples || []) {
        const t = String(ex.target || ex.en || '');
        if (!t) continue;
        checked++;
        const m = t.match(lowerWeekdayRe);
        if (m) errors.push({ file: rel, id: w.id, word: w.text, weekday: m[1], sentence: t });
      }
    }
  }
  return { ok: errors.length === 0, checked, errors };
}

// =========================================================================
// 17. DT2-044 — Hard gate: 0 sentinel frequencies (1_000_000 / 9_999) or mass flat placeholders (>=50% identical)
// =========================================================================
export function checkNoSentinelFrequencies({ root = DEFAULT_ROOT } = {}) {
  const errors = [];
  let checked = 0;
  function walk(dir, out = []) {
    if (!fs.existsSync(dir)) return out;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p, out);
      else if (e.name === 'words.json') out.push(p);
    }
    return out;
  }
  for (const abs of walk(path.join(root, 'content'))) {
    const rel = path.relative(root, abs).replace(/\\/g, '/');
    const raw = JSON.parse(fs.readFileSync(abs, 'utf8'));
    const list = Array.isArray(raw) ? raw : raw.words || [];
    const counts = new Map();
    let numericCount = 0;
    for (const w of list) {
      if (typeof w.frequency !== 'number') continue;
      checked++;
      numericCount++;
      if (w.frequency === 1000000 || w.frequency === 9999) {
        errors.push({ file: rel, id: w.id, frequency: w.frequency, issue: `SENTINEL_FREQUENCY:${w.frequency}` });
      }
      counts.set(w.frequency, (counts.get(w.frequency) || 0) + 1);
    }
    if (numericCount >= 20) {
      for (const [val, cnt] of counts.entries()) {
        if (cnt / numericCount >= 0.5) {
          errors.push({ file: rel, frequency: val, count: cnt, total: numericCount, issue: `FLAT_PLACEHOLDER_FREQUENCY:${val}(${cnt}/${numericCount})` });
        }
      }
    }
  }
  return { ok: errors.length === 0, checked, errors };
}

// =========================================================================
// 18. YL-023 — Bidirectional ZH polyphone pinyin <-> primary gloss gate
//     Primary gloss (before parenthetical '; âm khác ...' note) MUST NOT contain
//     meanings belonging to a different untaught reading of the same polyphone character.
// =========================================================================
const ZH_POLYPHONE_GLOSS_FORBIDDEN = [
  { hanzi: '行', pinyin: 'xíng', forbiddenPrimaryRe: /\b(hàng|ngành)\b/i },
  { hanzi: '乐', pinyin: 'lè', forbiddenPrimaryRe: /\bâm nhạc\b/i },
  { hanzi: '长', pinyin: 'cháng', forbiddenPrimaryRe: /\btrưởng\b/i },
  { hanzi: '得', pinyin: 'de', forbiddenPrimaryRe: /\b(đạt được|mắc)\b/i },
  { hanzi: '着', pinyin: 'zhe', forbiddenPrimaryRe: /\b(nước cờ|chiêu trò)\b/i },
  { hanzi: '只', pinyin: 'zhǐ', forbiddenPrimaryRe: /\b(lượng từ|con)\b/i },
  { hanzi: '地', pinyin: 'dì', forbiddenPrimaryRe: /\btrợ từ\b/i },
  { hanzi: '为', pinyin: 'wèi', forbiddenPrimaryRe: /(?:^|,)\s*là(?:\s|,|$)/i },
  { hanzi: '种', pinyin: 'zhǒng', forbiddenPrimaryRe: /\btrồng\b/i },
  { hanzi: '干', pinyin: 'gàn', forbiddenPrimaryRe: /\bkhô\b/i },
  { hanzi: '卡', pinyin: 'kǎ', forbiddenPrimaryRe: /\b(kẹt|chặn)\b/i },
  { hanzi: '差', pinyin: 'chà', forbiddenPrimaryRe: /\bkhác biệt\b/i },
];

export function verifyZhPolyphoneGlossAlignment(hanzi, py, meaningVi) {
  const hz = String(hanzi || '').trim();
  const p = String(py || '').trim().toLowerCase();
  // Strip explicit cross-reference note "(... âm khác ...)" before checking primary taught gloss
  const primary = String(meaningVi || '').replace(/\([^)]*âm khác[^)]*\)/gi, '').trim();
  const issues = [];
  for (const rule of ZH_POLYPHONE_GLOSS_FORBIDDEN) {
    if (hz === rule.hanzi && p === rule.pinyin && rule.forbiddenPrimaryRe.test(primary)) {
      issues.push(`POLYPHONE_GLOSS_MIXES_OTHER_READING:${hz}(${p}):primary="${primary}"`);
    }
  }
  return { ok: issues.length === 0, issues };
}

export function checkZhPolyphoneGlossAlignment({ root = DEFAULT_ROOT } = {}) {
  const errors = [];
  let checked = 0;
  for (const s of [1, 2, 3, 4]) {
    const rel = `content/stage-${s}/words.json`;
    const abs = path.join(root, rel);
    if (!fs.existsSync(abs)) continue;
    for (const w of JSON.parse(fs.readFileSync(abs, 'utf8'))) {
      if (ZH_POLYPHONE_GLOSS_FORBIDDEN.some((r) => r.hanzi === w.hanzi)) {
        checked++;
        const res = verifyZhPolyphoneGlossAlignment(w.hanzi, w.pinyin, w.meaningVi);
        if (!res.ok) errors.push({ file: rel, id: w.id, hanzi: w.hanzi, pinyin: w.pinyin, meaningVi: w.meaningVi, issues: res.issues });
      }
    }
  }
  return { ok: errors.length === 0, checked, rulesCount: ZH_POLYPHONE_GLOSS_FORBIDDEN.length, errors };
}

// =========================================================================
// 19. DT2-025 — Unified GB/T 16159-2012 citation-tone convention for 一/不
//     Always write citation tone `yī` for 一 and `bù` for 不 across all ZH
//     pinyin fields (matching 3+3 citation convention & YL-142 surface engine).
// =========================================================================
const YIBU_PY_TOKEN_RE = /[a-zA-ZāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüĀÁǍÀĒÉĚÈĪÍǏÌŌÓǑÒŪÚǓÙ]+/g;

function alignHanziUnitsForPinyin(hanzi, pyTokens) {
  const chars = [...String(hanzi || '')].filter((c) => /[\u4e00-\u9fff]/.test(c));
  if (chars.length === pyTokens.length) return chars;
  const collapsed = [];
  for (let i = 0; i < chars.length; i += 1) {
    if (
      chars[i] === '儿' &&
      collapsed.length > 0 &&
      collapsed[collapsed.length - 1] !== '女' &&
      collapsed[collapsed.length - 1] !== '孤' &&
      collapsed[collapsed.length - 1] !== '婴'
    ) {
      collapsed[collapsed.length - 1] += '儿';
    } else {
      collapsed.push(chars[i]);
    }
  }
  return collapsed.length === pyTokens.length ? collapsed : null;
}

const PY_BOUND_L = '(?<![a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü])';
const PY_BOUND_R = '(?![a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü])';
const BU_UNALIGNED_RE = new RegExp(`${PY_BOUND_L}bú${PY_BOUND_R}`, 'i');
const YI2_UNALIGNED_RE = new RegExp(`${PY_BOUND_L}yí\\s+(?:gè|ge|gòng|dìng|yàng|cì|xià|bàn|kuài|kuàir|jiàn|fèn|duàn|jù|shù|lù|shùn|zhì|xiàng|tào|bù|huì|huìr|zhèn|fān|zhòng)${PY_BOUND_R}`, 'i');
const YI4_UNALIGNED_RE = new RegExp(`${PY_BOUND_L}yì\\s+(?:qǐ|bān|biān|zhí|xiē|diǎn|diǎnr|tiān|nián|zhǒng|zhāng|bǎi|qiān|wàn|běn|bēi|tiáo|zhī|zhǐ|gèng|tóng|shēng|kǒu|shǒu|xīn|zǎo|wǎn|shí|xīng|fēn|mǐ|gōng|liǎng|chǎng|jiā|bù|qún|zuò|pái|duī|píng|wǎn|pán|háng|kē|máo|jiǎo|duǒ|fēng|bǎ|tái|liàng|jià|sōu|dòng|suǒ|shǒu|piān|jié|mén|táng|cì|huí|biàn|zhèn|fān|tàng|dùn|yǎn|xià)${PY_BOUND_R}`, 'i');

export function verifyZhYiBuCitationPair(hanzi, pinyinText) {
  const hz = String(hanzi || '');
  const py = String(pinyinText || '');
  if (!py) return { ok: true, issues: [] };
  const issues = [];
  const matches = [...py.matchAll(YIBU_PY_TOKEN_RE)];
  const tokens = matches.map((m) => m[0].toLowerCase());
  const units = hz ? alignHanziUnitsForPinyin(hz, tokens) : null;

  if (units) {
    for (let i = 0; i < units.length; i += 1) {
      if (units[i] === '不' && tokens[i] === 'bú') {
        issues.push(`DT2025_NON_CITATION_BU:pos=${i}:bú->bù`);
      } else if (units[i] === '一' && (tokens[i] === 'yí' || tokens[i] === 'yì')) {
        issues.push(`DT2025_NON_CITATION_YI:pos=${i}:${tokens[i]}->yī`);
      }
    }
  } else {
    if ((!hz || hz.includes('不')) && BU_UNALIGNED_RE.test(py)) {
      issues.push('DT2025_NON_CITATION_BU:unaligned:bú->bù');
    }
    if ((!hz || hz.includes('一')) && (YI2_UNALIGNED_RE.test(py) || YI4_UNALIGNED_RE.test(py))) {
      issues.push('DT2025_NON_CITATION_YI:unaligned:yí/yì->yī');
    }
  }
  return { ok: issues.length === 0, issues };
}

export function checkZhYiBuSandhiConvention({ root = DEFAULT_ROOT } = {}) {
  const errors = [];
  let checked = 0;
  const zhFiles = [];
  const walk = (d) => {
    if (!fs.existsSync(d)) return;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) {
        if (e.name === 'en' || e.name === 'ja') continue;
        walk(p);
      } else if (e.name.endsWith('.json') && e.name !== 'radicals.json' && e.name !== 'vi-traps.json') {
        zhFiles.push(p);
      }
    }
  };
  walk(path.join(root, 'content'));

  const PAIR_KEYS = [
    ['hanzi', 'pinyin'],
    ['w', 'pinyin'],
    ['pattern', 'pinyin'],
    ['exampleHanzi', 'examplePinyin'],
    ['hanziPrompt', 'pinyinPrompt'],
    ['npcHanzi', 'npcPinyin'],
    ['passage', 'passagePinyin'],
  ];

  for (const abs of zhFiles) {
    const rel = path.relative(root, abs).replace(/\\/g, '/');
    const data = JSON.parse(fs.readFileSync(abs, 'utf8'));
    const scan = (node, id) => {
      if (Array.isArray(node)) {
        node.forEach((v) => scan(v, id));
        return;
      }
      if (!node || typeof node !== 'object') return;
      const nid = node.id || id;
      const handled = new Set();
      for (const [hk, pk] of PAIR_KEYS) {
        if (typeof node[pk] === 'string' && typeof node[hk] === 'string') {
          handled.add(pk);
          checked += 1;
          const res = verifyZhYiBuCitationPair(node[hk], node[pk]);
          if (!res.ok) errors.push({ file: rel, id: nid, field: pk, hanzi: node[hk], pinyin: node[pk], issues: res.issues });
        }
      }
      for (const pk of ['pinyin', 'examplePinyin', 'pinyinPrompt', 'npcPinyin', 'passagePinyin']) {
        if (!handled.has(pk) && typeof node[pk] === 'string') {
          checked += 1;
          const ctxH = node.hanzi || node.target || node.answer || node.expectedHanzi || '';
          const res = verifyZhYiBuCitationPair(ctxH, node[pk]);
          if (!res.ok) errors.push({ file: rel, id: nid, field: pk, hanzi: ctxH, pinyin: node[pk], issues: res.issues });
        }
      }
      for (const v of Object.values(node)) scan(v, nid);
    };
    scan(data, null);
  }
  return { ok: errors.length === 0, checked, convention: 'citation-tone (一=yī, 不=bù; surface computed by YL-142)', errors };
}

// =========================================================================
// 20. DT2-026 — Unified Modern Chinese Dictionary neutral-tone lexicon gate
//     Enforces 25 canonical neutral-tone entries (这个/那个/一个/东西/告诉/意思/
//     喜欢/朋友/漂亮/休息/时候/事情/明白/认识/衣服/先生/谢谢/客气/关系/眼睛/孩子/知道)
// =========================================================================
const mkPyPairRe = (a, b) => new RegExp(`${PY_BOUND_L}${a}\\s+${b}${PY_BOUND_R}`, 'i');
const DT2026_NEUTRAL_TONE_RULES = [
  { hanzi: '这个', bad: mkPyPairRe('zhè', 'gè'), good: 'zhè ge' },
  { hanzi: '那个', bad: mkPyPairRe('nà', 'gè'), good: 'nà ge' },
  { hanzi: '哪个', bad: mkPyPairRe('nǎ', 'gè'), good: 'nǎ ge' },
  { hanzi: '一个', bad: mkPyPairRe('yī', 'gè'), good: 'yī ge' },
  { hanzi: '几个', bad: mkPyPairRe('jǐ', 'gè'), good: 'jǐ ge' },
  { hanzi: '每个', bad: mkPyPairRe('měi', 'gè'), good: 'měi ge' },
  { hanzi: '东西', bad: mkPyPairRe('dōng', 'xī'), good: 'dōng xi', skipIfHanzi: /(各奔东西|东西方|东西南北)/ },
  { hanzi: '告诉', bad: mkPyPairRe('gào', 'sù'), good: 'gào su' },
  { hanzi: '意思', bad: mkPyPairRe('yì', 'sī'), good: 'yì si' },
  { hanzi: '喜欢', bad: mkPyPairRe('xǐ', 'huān'), good: 'xǐ huan' },
  { hanzi: '朋友', bad: mkPyPairRe('péng', 'yǒu'), good: 'péng you' },
  { hanzi: '漂亮', bad: mkPyPairRe('piào', 'liàng'), good: 'piào liang' },
  { hanzi: '休息', bad: mkPyPairRe('xiū', 'xī'), good: 'xiū xi' },
  { hanzi: '时候', bad: mkPyPairRe('shí', 'hòu'), good: 'shí hou' },
  { hanzi: '事情', bad: mkPyPairRe('shì', 'qíng'), good: 'shì qing' },
  { hanzi: '明白', bad: mkPyPairRe('míng', 'bái'), good: 'míng bai' },
  { hanzi: '认识', bad: mkPyPairRe('rèn', 'shí'), good: 'rèn shi' },
  { hanzi: '衣服', bad: mkPyPairRe('yī', 'fú'), good: 'yī fu' },
  { hanzi: '先生', bad: mkPyPairRe('xiān', 'shēng'), good: 'xiān sheng' },
  { hanzi: '谢谢', bad: mkPyPairRe('xiè', 'xiè'), good: 'xiè xie' },
  { hanzi: '客气', bad: mkPyPairRe('kè', 'qì'), good: 'kè qi' },
  { hanzi: '关系', bad: mkPyPairRe('guān', 'xì'), good: 'guān xi' },
  { hanzi: '眼睛', bad: mkPyPairRe('yǎn', 'jīng'), good: 'yǎn jing' },
  { hanzi: '孩子', bad: mkPyPairRe('hái', 'zǐ'), good: 'hái zi' },
  { hanzi: '知道', bad: mkPyPairRe('zhī', 'dào'), good: 'zhī dao' },
];

export function verifyZhNeutralTonePair(hanzi, pinyinText) {
  const hz = String(hanzi || '');
  const py = String(pinyinText || '');
  if (!py) return { ok: true, issues: [] };
  const issues = [];
  for (const rule of DT2026_NEUTRAL_TONE_RULES) {
    if (rule.skipIfHanzi && hz && rule.skipIfHanzi.test(hz)) continue;
    if (hz && !hz.includes(rule.hanzi)) continue;
    if (rule.bad.test(py)) {
      issues.push(`DT2026_NON_NEUTRAL:${rule.hanzi}:expected=${rule.good}`);
    }
  }
  return { ok: issues.length === 0, issues };
}

export function checkZhNeutralToneConvention({ root = DEFAULT_ROOT } = {}) {
  const errors = [];
  let checked = 0;
  const zhFiles = [];
  const walk = (d) => {
    if (!fs.existsSync(d)) return;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) {
        if (e.name === 'en' || e.name === 'ja') continue;
        walk(p);
      } else if (e.name.endsWith('.json') && e.name !== 'radicals.json' && e.name !== 'vi-traps.json') {
        zhFiles.push(p);
      }
    }
  };
  walk(path.join(root, 'content'));

  const PAIR_KEYS = [
    ['hanzi', 'pinyin'],
    ['w', 'pinyin'],
    ['pattern', 'pinyin'],
    ['exampleHanzi', 'examplePinyin'],
    ['hanziPrompt', 'pinyinPrompt'],
    ['npcHanzi', 'npcPinyin'],
    ['passage', 'passagePinyin'],
  ];

  for (const abs of zhFiles) {
    const rel = path.relative(root, abs).replace(/\\/g, '/');
    const data = JSON.parse(fs.readFileSync(abs, 'utf8'));
    const scan = (node, id) => {
      if (Array.isArray(node)) {
        node.forEach((v) => scan(v, id));
        return;
      }
      if (!node || typeof node !== 'object') return;
      const nid = node.id || id;
      const handled = new Set();
      for (const [hk, pk] of PAIR_KEYS) {
        if (typeof node[pk] === 'string' && typeof node[hk] === 'string') {
          handled.add(pk);
          checked += 1;
          const res = verifyZhNeutralTonePair(node[hk], node[pk]);
          if (!res.ok) errors.push({ file: rel, id: nid, field: pk, hanzi: node[hk], pinyin: node[pk], issues: res.issues });
        }
      }
      for (const pk of ['pinyin', 'examplePinyin', 'pinyinPrompt', 'npcPinyin', 'passagePinyin']) {
        if (!handled.has(pk) && typeof node[pk] === 'string') {
          checked += 1;
          const ctxH = node.hanzi || node.target || node.answer || node.expectedHanzi || '';
          const res = verifyZhNeutralTonePair(ctxH, node[pk]);
          if (!res.ok) errors.push({ file: rel, id: nid, field: pk, hanzi: ctxH, pinyin: node[pk], issues: res.issues });
        }
      }
      for (const v of Object.values(node)) scan(v, nid);
    };
    scan(data, null);
  }
  return { ok: errors.length === 0, checked, rulesCount: DT2026_NEUTRAL_TONE_RULES.length, errors };
}

// =========================================================================
// 21. YL-042 / YL-127 — Zero fake certificate labels (CEFR/JLPT/HSK ranges)
//     in course metadata fields (englishCourse.ts, japaneseCourse.ts, foundationCourse.ts)
// =========================================================================
export function checkCourseDataNoCertLabels({ root = DEFAULT_ROOT } = {}) {
  const targets = [
    'src/data/lang/englishCourse.ts',
    'src/data/lang/japaneseCourse.ts',
    'src/data/foundationCourse.ts',
  ];
  const META_FIELD_RE = /^\s*(?:levelBadge|subtitle|schoolSubVi|shortLabel|levelRange|stageSubtitleVi|afterStageLabelVi)\s*:\s*['"]([^'"]+)['"]/;
  const CERT_LABEL_RE = /\b(?:CEFR|JLPT|HSK\s*[1-4]|A1|A2|B1|B2|N5\+?|N4|N3)\b/i;
  const errors = [];
  let checked = 0;

  for (const rel of targets) {
    const abs = path.join(root, rel);
    if (!fs.existsSync(abs)) continue;
    const lines = fs.readFileSync(abs, 'utf8').split(/\r?\n/);
    lines.forEach((ln, idx) => {
      const m = ln.match(META_FIELD_RE);
      if (!m) return;
      checked += 1;
      if (CERT_LABEL_RE.test(m[1])) {
        errors.push({ file: rel, line: idx + 1, value: m[1] });
      }
    });
  }
  return { ok: errors.length === 0, checked, errors };
}

// =========================================================================
// 22. YL-016 / YL-017 — Main ZH Readings Stage-Leak & knownPercent Drift Gate
//     Blocks any token taught in a higher stage or later topic of the same stage
//     (matching readingCoverage.ts + strict whole-word higher-stage check) and
//     requires baked knownPercent drift === 0 across all 32 Stage 1-4 readings.
// =========================================================================
const YL016_PROPER_NOUNS = new Set([
  '玉宝', '小玲', '小明', '小红', '小华', '小美', '小王', '小李', '大卫', '玛丽', '安娜',
  '中国', '北京', '上海', '广州', '成都', '四川', '长安', '西湖', '越南', '河内', '胡志明',
]);

export function verifyZhReadingStageCoverageEntry(reading, allWords) {
  const clean = (s) => String(s || '').replace(/[^\u4e00-\u9fff]/g, '');
  const corpusStage = new Map();
  const corpusTopic = new Map();
  for (const w of allWords) {
    const c = clean(w.hanzi);
    if (!c) continue;
    const lv = Number(w.level) || 1;
    const tp = Number(w.topicId) || 999;
    if (!corpusStage.has(c) || lv < corpusStage.get(c)) corpusStage.set(c, lv);
    if (!corpusTopic.has(c) || tp < corpusTopic.get(c)) corpusTopic.set(c, tp);
  }
  const taught = allWords.filter((w) => {
    const lv = Number(w.level) || 1;
    if (lv < reading.stage) return true;
    if (lv === reading.stage && typeof w.topicId === 'number') return w.topicId <= reading.topicId;
    return lv === reading.stage;
  });
  const tw = new Set();
  const tc = new Set();
  for (const w of taught) {
    const c = clean(w.hanzi);
    if (!c) continue;
    tw.add(c);
    for (const ch of c) tc.add(ch);
  }
  const newSet = new Set((reading.newWords || []).map(clean).filter(Boolean));
  let total = 0;
  let known = 0;
  const auditLeaks = [];
  const strictHigherLeaks = [];

  for (const p of reading.paragraphs || []) {
    for (const tok of p.tokens || []) {
      const c = clean(tok.w);
      if (!c) continue;
      total++;
      if (YL016_PROPER_NOUNS.has(c)) {
        known++;
        continue;
      }
      if (tok.isNew || newSet.has(c)) continue;
      const exactKnown = tw.has(c);
      const charsAllKnown = c.length > 1 && Array.from(c).every((ch) => tc.has(ch));
      if (exactKnown || charsAllKnown) known++;
      const st = corpusStage.get(c);
      const tp = corpusTopic.get(c);
      if (!exactKnown && !charsAllKnown && st !== undefined) {
        auditLeaks.push(`${c}(S${st}/T${tp})`);
      }
      if (!exactKnown && st !== undefined && st > reading.stage) {
        strictHigherLeaks.push(`${c}(S${st}/T${tp})`);
      }
    }
  }
  const computedKnownPercent = total > 0 ? Math.round((known / total) * 100) : 100;
  const declaredKnownPercent = Number.isFinite(reading.knownPercent) ? Math.round(reading.knownPercent) : 0;
  const driftPoints = Math.abs(declaredKnownPercent - computedKnownPercent);
  const uniqAudit = Array.from(new Set(auditLeaks));
  const uniqStrict = Array.from(new Set(strictHigherLeaks));
  return {
    ok: uniqAudit.length === 0 && uniqStrict.length === 0 && driftPoints === 0,
    computedKnownPercent,
    declaredKnownPercent,
    driftPoints,
    auditLeaks: uniqAudit,
    strictHigherLeaks: uniqStrict,
  };
}

export function checkZhReadingsStageCoverage({ root = DEFAULT_ROOT } = {}) {
  const allWords = [];
  for (let s = 1; s <= 4; s++) {
    allWords.push(...JSON.parse(fs.readFileSync(path.join(root, `content/stage-${s}/words.json`), 'utf8')));
  }
  let checked = 0;
  let maxDrift = 0;
  const errors = [];
  for (let s = 1; s <= 4; s++) {
    const rel = `content/stage-${s}/readings.json`;
    const readings = JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
    for (const r of readings) {
      checked++;
      const res = verifyZhReadingStageCoverageEntry(r, allWords);
      if (res.driftPoints > maxDrift) maxDrift = res.driftPoints;
      if (!res.ok) {
        errors.push({ file: rel, id: r.id, stage: r.stage, topicId: r.topicId, ...res });
      }
    }
  }
  return { ok: errors.length === 0, checked, maxDrift, errors };
}

// =========================================================================
// 23. EN Cross-Source IPA Completeness & Consistency Gate
//     Verifies words.json (S1-4) + englishCourse.ts (words/patterns/grammar) + englishIpaData.ts
//     have 0 missing IPAs and 0 cross-source IPA conflicts.
// =========================================================================
export function checkEnIpaCrossConsistency({ root = DEFAULT_ROOT } = {}) {
  const enMap = new Map();
  const errors = [];
  let checked = 0;

  const record = (word, rawIpa, loc) => {
    const key = String(word || '').trim().toLowerCase();
    const ipa = String(rawIpa || '').replace(/\s*\(UK:[^)]+\)/, '').trim();
    checked++;
    if (!ipa || !ipa.startsWith('/') || !ipa.endsWith('/')) {
      errors.push({ loc, word, ipa, issue: 'MISSING_OR_MALFORMED_IPA' });
      return;
    }
    if (!enMap.has(key)) enMap.set(key, new Map());
    const m = enMap.get(key);
    if (!m.has(ipa)) m.set(ipa, []);
    m.get(ipa).push(loc);
  };

  for (let s = 1; s <= 4; s++) {
    const rel = `content/en/stage-${s}/words.json`;
    const raw = JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
    for (const w of Array.isArray(raw) ? raw : raw.words || []) {
      record(w.text, w.phonetic || w.ipa, `${rel}#${w.id}`);
    }
  }

  const ecPath = path.join(root, 'src/data/lang/englishCourse.ts');
  if (fs.existsSync(ecPath)) {
    const ec = fs.readFileSync(ecPath, 'utf8');
    const tupleRe = /\[\s*'([^']+)'\s*,\s*'(\/[^']+)'\s*,\s*'([^']+)'\s*,\s*'([^']+)'\s*,\s*'([^']+)'/g;
    let m;
    while ((m = tupleRe.exec(ec)) !== null) record(m[1], m[2], 'englishCourse.ts:word');
    const patRe = /\{\s*text:\s*'([^']+)'\s*,\s*sub:\s*'([^']+)'/g;
    while ((m = patRe.exec(ec)) !== null) {
      if (enMap.has(m[1].trim().toLowerCase())) record(m[1], m[2], 'englishCourse.ts:pattern');
    }
  }

  const ipaPath = path.join(root, 'src/data/lang/englishIpaData.ts');
  if (fs.existsSync(ipaPath)) {
    const ipaSrc = fs.readFileSync(ipaPath, 'utf8');
    const itemRe = /example:\s*'([^']+)'\s*,\s*wordIpa:\s*'([^']+)'/g;
    let m;
    while ((m = itemRe.exec(ipaSrc)) !== null) {
      if (enMap.has(m[1].trim().toLowerCase())) record(m[1], m[2], 'englishIpaData.ts');
    }
  }

  for (const [word, variants] of enMap.entries()) {
    if (variants.size > 1) {
      errors.push({ word, issue: 'CROSS_SOURCE_IPA_CONFLICT', variants: Object.fromEntries(variants) });
    }
  }

  return { ok: errors.length === 0, checked, uniqueWords: enMap.size, errors };
}

// =========================================================================
// 24. JA Kana <-> Romaji Display Alignment Gate
//     Verifies kana (reading) and romaji (phonetic/sub/romaji) match 1-to-1 across
//     content/ja/stage-{1..4}/words.json + japaneseCourse.ts + japaneseKanaData.ts.
// =========================================================================
const JA_KANA_ROMAJI_MAP = {
  きゃ: 'kya', きゅ: 'kyu', きょ: 'kyo', しゃ: 'sha', しゅ: 'shu', しょ: 'sho',
  ちゃ: 'cha', ちゅ: 'chu', ちょ: 'cho', にゃ: 'nya', にゅ: 'nyu', にょ: 'nyo',
  ひゃ: 'hya', ひゅ: 'hyu', ひょ: 'hyo', みゃ: 'mya', みゅ: 'myu', みょ: 'myo',
  りゃ: 'rya', りゅ: 'ryu', りょ: 'ryo', ぎゃ: 'gya', ぎゅ: 'gyu', ぎょ: 'gyo',
  じゃ: 'ja', じゅ: 'ju', じょ: 'jo', びゃ: 'bya', びゅ: 'byu', びょ: 'byo',
  ぴゃ: 'pya', ぴゅ: 'pyu', ぴょ: 'pyo', ふぁ: 'fa', ふぃ: 'fi', ふぇ: 'fe', ふぉ: 'fo',
  てぃ: 'ti', でぃ: 'di', とぅ: 'tu', どぅ: 'du', うぃ: 'wi', うぇ: 'we', うぉ: 'wo',
  ゔぁ: 'va', ゔぃ: 'vi', ゔぇ: 've', ゔぉ: 'vo', ゔ: 'vu',
  ちぇ: 'che', しぇ: 'she', じぇ: 'je', つぁ: 'tsa', つぃ: 'tsi', つぇ: 'tse', つぉ: 'tso',
  あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o', か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko',
  さ: 'sa', し: 'shi', す: 'su', せ: 'se', そ: 'so', た: 'ta', ち: 'chi', つ: 'tsu', て: 'te', と: 'to',
  な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no', は: 'ha', ひ: 'hi', ふ: 'fu', へ: 'he', ほ: 'ho',
  ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo', や: 'ya', ゆ: 'yu', よ: 'yo',
  ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro', わ: 'wa', を: 'o', ん: 'n',
  が: 'ga', ぎ: 'gi', ぐ: 'gu', げ: 'ge', ご: 'go', ざ: 'za', じ: 'ji', ず: 'zu', ぜ: 'ze', ぞ: 'zo',
  だ: 'da', ぢ: 'ji', づ: 'zu', で: 'de', ど: 'do', ば: 'ba', び: 'bi', ぶ: 'bu', べ: 'be', ぼ: 'bo',
  ぱ: 'pa', ぴ: 'pi', ぷ: 'pu', ぺ: 'pe', ぽ: 'po',
  ぁ: 'a', ぃ: 'i', ぅ: 'u', ぇ: 'e', ぉ: 'o', ゃ: 'ya', ゅ: 'yu', ょ: 'yo', ゎ: 'wa',
};

export function kanaToHepburnRomaji(raw) {
  const h = String(raw || '')
    .replace(/[\u30a1-\u30f6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60))
    .replace(/[^ぁ-んゔー]/g, '');
  let out = '';
  for (let i = 0; i < h.length; i += 1) {
    const ch = h[i];
    if (ch === 'っ') {
      const r = JA_KANA_ROMAJI_MAP[h.slice(i + 1, i + 3)] || JA_KANA_ROMAJI_MAP[h[i + 1] || ''] || '';
      out += r.startsWith('ch') ? 't' : (r ? r[0] : '');
      continue;
    }
    if (ch === 'ー') {
      if (out.length && 'aeiou'.includes(out[out.length - 1])) out += out[out.length - 1];
      continue;
    }
    const pair = h.slice(i, i + 2);
    if (JA_KANA_ROMAJI_MAP[pair]) {
      out += JA_KANA_ROMAJI_MAP[pair];
      i += 1;
      continue;
    }
    out += JA_KANA_ROMAJI_MAP[ch] || ch;
  }
  return out;
}

export function verifyJaKanaRomajiPair(kana, romaji) {
  const norm = (s) =>
    String(s || '')
      .toLowerCase()
      .replace(/ā/g, 'aa')
      .replace(/ī/g, 'ii')
      .replace(/ū/g, 'uu')
      .replace(/ē/g, 'ee')
      .replace(/ō/g, 'ou')
      .replace(/[^a-z]/g, '')
      .replace(/oo/g, 'ou')
      .replace(/ei/g, 'ee')
      .replace(/wo/g, 'o')
      .replace(/wa/g, 'ha')
      .replace(/m(?=[bmp])/g, 'n');
  const expected = kanaToHepburnRomaji(kana);
  const nExp = norm(expected);
  const nGot = norm(romaji);
  if (nExp === nGot) return { ok: true, expected };
  // Allow sentence directional particle へ -> e (e.g., きょうとへいきます -> kyouto e ikimasu)
  if (String(kana || '').includes('へ') && nExp.replace(/he/g, 'e') === nGot.replace(/he/g, 'e')) {
    return { ok: true, expected };
  }
  return { ok: false, expected, got: String(romaji || '') };
}

export function checkJaKanaRomajiAlignment({ root = DEFAULT_ROOT } = {}) {
  const errors = [];
  let checked = 0;

  for (let s = 1; s <= 4; s++) {
    const rel = `content/ja/stage-${s}/words.json`;
    const raw = JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
    for (const w of Array.isArray(raw) ? raw : raw.words || []) {
      checked++;
      const r = verifyJaKanaRomajiPair(w.reading, w.phonetic);
      if (!r.ok) errors.push({ loc: `${rel}#${w.id}`, text: w.text, reading: w.reading, phonetic: w.phonetic, expected: r.expected });
    }
  }

  const jcPath = path.join(root, 'src/data/lang/japaneseCourse.ts');
  if (fs.existsSync(jcPath)) {
    const jc = fs.readFileSync(jcPath, 'utf8');
    const pairRe = /reading:\s*'([^']+)'\s*,\s*phonetic:\s*'([^']+)'/g;
    let m;
    while ((m = pairRe.exec(jc)) !== null) {
      checked++;
      const r = verifyJaKanaRomajiPair(m[1], m[2]);
      if (!r.ok) errors.push({ loc: 'japaneseCourse.ts:grammar', reading: m[1], phonetic: m[2], expected: r.expected });
    }
    const patRe = /\{\s*text:\s*'([^']+)'\s*,\s*sub:\s*'([^']+)'/g;
    while ((m = patRe.exec(jc)) !== null) {
      if (!/[\u4e00-\u9fffA-Za-z0-9]/.test(m[1])) {
        checked++;
        const okParticle = (m[1] === 'へ' && m[2] === 'e') || (m[1] === 'は' && m[2] === 'wa') || (m[1] === 'を' && (m[2] === 'o' || m[2] === 'wo'));
        const r = okParticle ? { ok: true } : verifyJaKanaRomajiPair(m[1], m[2]);
        if (!r.ok) errors.push({ loc: 'japaneseCourse.ts:pattern', reading: m[1], phonetic: m[2], expected: r.expected });
      }
    }
  }

  const jkPath = path.join(root, 'src/data/lang/japaneseKanaData.ts');
  if (fs.existsSync(jkPath)) {
    const jk = fs.readFileSync(jkPath, 'utf8');
    const jkRe = /kana:\s*'([^']+)'\s*,\s*romaji:\s*'([^']+)'\s*,\s*row:\s*'[^']*'\s*,\s*example:\s*'([^']+)'/g;
    let m;
    while ((m = jkRe.exec(jk)) !== null) {
      checked++;
      const baseRom = m[2].replace(/\s*\(.*\)/, '').trim();
      const r1 = verifyJaKanaRomajiPair(m[1], baseRom);
      if (!r1.ok) errors.push({ loc: 'japaneseKanaData.ts:char', reading: m[1], phonetic: m[2], expected: r1.expected });
      const exM = m[3].match(/^([^\s(]+)\s*\(([^)]+)\)/);
      if (exM) {
        checked++;
        const r2 = verifyJaKanaRomajiPair(exM[1], exM[2]);
        if (!r2.ok) errors.push({ loc: 'japaneseKanaData.ts:example', reading: exM[1], phonetic: exM[2], expected: r2.expected });
      }
    }
  }

  return { ok: errors.length === 0, checked, errors };
}

// =========================================================================
// 25. YL-017 — Core ZH Function-Word Stage Ceiling Gate
//     Blocks fundamental HSK-1/2 function words (particles, prepositions,
//     conjunctions, core adverbs, basic classifiers) from ever drifting back
//     into Stage 3/4 and re-introducing systematic YL-015/YL-016 leakage.
// =========================================================================
const YL017_STAGE1_FUNCTION_WORDS = [
  '把', '被', '为', '中', '如果', '又', '该', '更', '需要', '才', '向', '应该',
  '一定', '一直', '一样', '而且', '必须', '然后', '张', '或者', '别人', '可是',
  '以后', '以前', '别的', '辆', '一边', '的话', '常常', '不但',
  '就', '着', '啊', '让', '但', '自己', '得', '过', '从', '等', '已经', '最',
  '因为', '次', '但是', '可能', '地', '跟', '比', '所以', '位', '条', '每',
  '虽然', '往', '离', '经常',
];
const YL017_STAGE2_MAX_FUNCTION_WORDS = [
  '其实', '突然', '刚才', '种', '行', '只有', '只要', '关于', '终于',
  '除了', '总是', '好像', '愿意', '马上', '几乎', '后来', '遍', '大概',
];

export function verifyZhFunctionWordStageCeiling(wordStageMap) {
  const errors = [];
  for (const w of YL017_STAGE1_FUNCTION_WORDS) {
    const st = wordStageMap.get(w);
    if (st === undefined || st > 1) {
      errors.push({ hanzi: w, expectedMaxStage: 1, actualStage: st ?? null, issue: 'CORE_FUNCTION_WORD_STAGE_TOO_HIGH' });
    }
  }
  for (const w of YL017_STAGE2_MAX_FUNCTION_WORDS) {
    const st = wordStageMap.get(w);
    if (st === undefined || st > 2) {
      errors.push({ hanzi: w, expectedMaxStage: 2, actualStage: st ?? null, issue: 'INTERMEDIATE_FUNCTION_WORD_STAGE_TOO_HIGH' });
    }
  }
  return { ok: errors.length === 0, checked: YL017_STAGE1_FUNCTION_WORDS.length + YL017_STAGE2_MAX_FUNCTION_WORDS.length, errors };
}

export function checkZhFunctionWordsStagePolicy({ root = DEFAULT_ROOT } = {}) {
  const wordStageMap = new Map();
  for (let s = 1; s <= 4; s++) {
    const words = JSON.parse(fs.readFileSync(path.join(root, `content/stage-${s}/words.json`), 'utf8'));
    for (const w of words) {
      const hz = String(w.hanzi || '').replace(/[^\u4e00-\u9fff]/g, '');
      if (!hz) continue;
      if (!wordStageMap.has(hz) || s < wordStageMap.get(hz)) {
        wordStageMap.set(hz, s);
      }
    }
  }
  return verifyZhFunctionWordStageCeiling(wordStageMap);
}

// =========================================================================
// 26. ZH Card <-> Example/Sentence "One Word, One Reading" Consistency Gate
//     Ensures every multi-character headword in ZH words.json (main + tracks)
//     uses the exact same canonical pinyin across all examples, dialogues, and readings.
// =========================================================================
const CARD_PY_TOKEN_RE = /Wi-Fi|SSH|C\+\+|(?<![a-zA-Z])C(?![a-zA-Z])|[a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]+/g;

function tokenizeZhCardUnits(hanzi) {
  const s = String(hanzi || '');
  const units = [];
  const re = /[\u4e00-\u9fff]|Wi-Fi|SSH|C\+\+|(?<![a-zA-Z])C(?![a-zA-Z])/g;
  let m;
  while ((m = re.exec(s)) !== null) {
    const tok = m[0];
    if (tok === '儿' && units.length > 0 && /[\u4e00-\u9fff]/.test(units[units.length - 1]) && units[units.length - 1] !== '女') {
      const nextCh = s[m.index + 1];
      if (nextCh !== '子' && nextCh !== '童' && nextCh !== '女') {
        units[units.length - 1] += '儿';
        continue;
      }
    }
    units.push(tok);
  }
  return units;
}

function isCardSubstringFalsePositive(eStr, pos, k) {
  if (k === '东西' && (eStr.slice(pos, pos + 3) === '东西方' || eStr.slice(Math.max(0, pos - 2), pos + 2) === '各奔东西')) return true;
  if (k === '外地' && pos > 0 && eStr.slice(pos - 1, pos + 2) === '例外地') return true;
  if (k === '上去' && pos > 0 && eStr.slice(pos - 1, pos + 2) === '看上去') return true;
  if (k === '起来' && pos > 0 && eStr.slice(pos - 1, pos + 2) === '看起来') return true;
  if (k === '大人' && pos > 0 && /[大利]/.test(eStr[pos - 1])) return true;
  if (k === '马上' && pos > 0 && eStr[pos - 1] === '在') return true;
  if (k === '看来' && pos > 0 && eStr[pos - 1] === '起') return true;
  if (k === '为了' && pos > 0 && /[成作认以变]/.test(eStr[pos - 1])) return true;
  if (k === '坐下' && eStr.slice(pos, pos + 3) === '坐下来') return true;
  return false;
}

export function verifyZhCardExamplePinyinPair(hanzi, pinyin, sortedCards) {
  const units = tokenizeZhCardUnits(hanzi);
  const syls = (String(pinyin || '').match(CARD_PY_TOKEN_RE) || []).map((x) => x.toLowerCase());
  if (units.length < 1 || units.length !== syls.length) {
    return { ok: true, aligned: units.length === syls.length, issues: [] };
  }
  const covered = new Uint8Array(units.length);
  const issues = [];
  // Build unit-boundary map so card keys match exact contiguous slices of units
  const eStr = units.join('');
  const charToUnit = new Map();
  let off = 0;
  for (let i = 0; i < units.length; i++) {
    charToUnit.set(off, i);
    off += units[i].length;
  }
  const endToUnit = new Map();
  off = 0;
  for (let i = 0; i < units.length; i++) {
    off += units[i].length;
    endToUnit.set(off, i + 1);
  }
  for (const [k, cardSyls] of sortedCards) {
    if (!eStr.includes(k)) continue;
    let pos = eStr.indexOf(k);
    while (pos !== -1) {
      const uStart = charToUnit.get(pos);
      const uEnd = endToUnit.get(pos + k.length);
      if (uStart !== undefined && uEnd !== undefined && uEnd - uStart === cardSyls.length) {
        let overlap = false;
        for (let j = uStart; j < uEnd; j++) if (covered[j]) { overlap = true; break; }
        if (!overlap && !isCardSubstringFalsePositive(eStr, pos, k)) {
          const slice = syls.slice(uStart, uEnd);
          if (slice.join(' ') !== cardSyls.join(' ')) {
            issues.push(`${k}:card=${cardSyls.join(' ')}!=text=${slice.join(' ')}`);
          }
          for (let j = uStart; j < uEnd; j++) covered[j] = 1;
        }
      }
      pos = eStr.indexOf(k, pos + 1);
    }
  }
  return { ok: issues.length === 0, aligned: true, issues };
}

export function checkZhCardExamplePinyinConsistency({ root = DEFAULT_ROOT } = {}) {
  const zhWordFiles = [
    'content/stage-1/words.json', 'content/stage-2/words.json', 'content/stage-3/words.json', 'content/stage-4/words.json',
    'content/tracks/bct/stage-1/words.json', 'content/tracks/bct/stage-2/words.json', 'content/tracks/bct/stage-3/words.json', 'content/tracks/bct/stage-4/words.json',
    'content/tracks/nang-cao/stage-1/words.json', 'content/tracks/nang-cao/stage-2/words.json', 'content/tracks/nang-cao/stage-3/words.json', 'content/tracks/nang-cao/stage-4/words.json',
  ];
  const cardMap = new Map();
  const errors = [];
  for (const rel of zhWordFiles) {
    const abs = path.join(root, rel);
    if (!fs.existsSync(abs)) continue;
    for (const w of JSON.parse(fs.readFileSync(abs, 'utf8'))) {
      const units = tokenizeZhCardUnits(w.hanzi);
      const py = (String(w.pinyin || '').match(CARD_PY_TOKEN_RE) || []).map((x) => x.toLowerCase());
      const k = units.join('');
      if (k.length >= 2 && units.length === py.length) {
        if (cardMap.has(k) && cardMap.get(k).join(' ') !== py.join(' ')) {
          errors.push({ file: rel, id: w.id, issue: `CARD_VS_CARD_CONFLICT:${k}:${cardMap.get(k).join(' ')}!=${py.join(' ')}` });
        } else if (!cardMap.has(k)) {
          cardMap.set(k, py);
        }
      }
    }
  }
  const sortedCards = [...cardMap.entries()].sort((a, b) => b[0].length - a[0].length);

  function walk(dir, out = []) {
    if (!fs.existsSync(dir)) return out;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p, out);
      else if (e.name.endsWith('.json')) out.push(p);
    }
    return out;
  }

  let checked = 0;
  let tracksChecked = 0;
  let unaligned = 0;
  for (const abs of walk(path.join(root, 'content'))) {
    const rel = path.relative(root, abs).replace(/\\/g, '/');
    if (rel.startsWith('content/en/') || rel.startsWith('content/ja/') || rel.endsWith('radicals.json') || rel.endsWith('vi-traps.json') || rel.endsWith('qa-content-baseline.json')) continue;
    const isTrack = rel.startsWith('content/tracks/');
    const data = JSON.parse(fs.readFileSync(abs, 'utf8'));
    const scan = (node, p) => {
      if (Array.isArray(node)) { node.forEach((v, i) => scan(v, `${p}[${i}]`)); return; }
      if (!node || typeof node !== 'object') return;
      for (const [hk, pk] of [['hanzi', 'pinyin'], ['w', 'pinyin'], ['npcHanzi', 'npcPinyin'], ['exampleHanzi', 'examplePinyin'], ['passageHanzi', 'passagePinyin'], ['sentenceHanzi', 'sentencePinyin'], ['hanziPrompt', 'pinyinPrompt']]) {
        if (typeof node[hk] === 'string' && typeof node[pk] === 'string' && /[\u4e00-\u9fff]/.test(node[hk])) {
          checked++;
          if (isTrack) tracksChecked++;
          const r = verifyZhCardExamplePinyinPair(node[hk], node[pk], sortedCards);
          if (!r.aligned) unaligned++;
          if (!r.ok) errors.push({ file: rel, path: p, hanzi: node[hk], pinyin: node[pk], issues: r.issues });
        }
      }
      for (const [k, v] of Object.entries(node)) scan(v, `${p}.${k}`);
    };
    scan(data, '');
  }
  return { ok: errors.length === 0 && unaligned === 0, checked, tracksChecked, unaligned, canonicalWords: cardMap.size, errors };
}

// =========================================================================
// 30. YL-015 — ZH Example Sentence Stage Leakage & Vocabulary Coverage Gate
//     Verifies 0 later-stage word leaks (strict longest-match word segmenter
//     across all 1,315 core words) AND 0 out-of-level unknown chars on all
//     1,585 core ZH example sentences in content/stage-{1..4}/words.json.
// =========================================================================
export function verifyZhExampleSentenceStageLeak(hanzi, stage, allWordStage, allowedCum) {
  const clean = String(hanzi || '').replace(/[^\u4e00-\u9fff]/g, '');
  const toks = [];
  let i = 0;
  while (i < clean.length) {
    let matched = '';
    for (let len = Math.min(4, clean.length - i); len >= 1; len -= 1) {
      const sub = clean.slice(i, i + len);
      if (allWordStage.has(sub)) {
        matched = sub;
        break;
      }
    }
    if (matched) {
      toks.push(matched);
      i += matched.length;
    } else {
      toks.push(clean[i]);
      i += 1;
    }
  }
  const laterStageTokens = Array.from(new Set(
    toks.filter((t) => allWordStage.has(t) && allWordStage.get(t) > stage).map((t) => `${t}(S${allWordStage.get(t)})`),
  ));
  const qaRes = checkOutOfLevelSentence('zh', hanzi, allowedCum);
  return {
    ok: laterStageTokens.length === 0 && qaRes.ok,
    laterStageTokens,
    unknownTokens: qaRes.unknownTokens,
  };
}

export function checkZhExampleStageCoverage({ root = DEFAULT_ROOT } = {}) {
  const stageWords = {};
  const allWordStage = new Map();
  for (let s = 1; s <= 4; s += 1) {
    const words = JSON.parse(fs.readFileSync(path.join(root, `content/stage-${s}/words.json`), 'utf8'));
    stageWords[s] = words;
    for (const w of words) {
      if (!allWordStage.has(w.hanzi) || allWordStage.get(w.hanzi) > s) {
        allWordStage.set(w.hanzi, s);
      }
    }
  }
  const allowedCum = new Set();
  for (const info of Object.values(ZH_LATIN_POLICY.properNameMap || {})) {
    if (info?.hanzi) {
      allowedCum.add(info.hanzi);
      for (const ch of info.hanzi) if (/[\u4e00-\u9fff]/.test(ch)) allowedCum.add(ch);
    }
  }
  let checked = 0;
  let stage1To3Checked = 0;
  let laterStageLeakedCount = 0;
  let unknownCharCount = 0;
  const errors = [];
  for (let s = 1; s <= 4; s += 1) {
    for (const w of stageWords[s]) {
      allowedCum.add(w.hanzi);
      for (const ch of w.hanzi) if (/[\u4e00-\u9fff]/.test(ch)) allowedCum.add(ch);
    }
    for (const w of stageWords[s]) {
      for (let idx = 0; idx < (w.examples || []).length; idx += 1) {
        const ex = w.examples[idx];
        checked += 1;
        if (s <= 3) stage1To3Checked += 1;
        const r = verifyZhExampleSentenceStageLeak(ex.hanzi, s, allWordStage, allowedCum);
        if (r.laterStageTokens.length > 0) laterStageLeakedCount += 1;
        if (r.unknownTokens.length > 0) unknownCharCount += 1;
        if (!r.ok) {
          errors.push({ stage: s, wordId: w.id, exIdx: idx, hanzi: ex.hanzi, laterStageTokens: r.laterStageTokens, unknownTokens: r.unknownTokens });
        }
      }
    }
  }
  return {
    ok: errors.length === 0,
    checked,
    stage1To3Checked,
    laterStageLeakedCount,
    unknownCharCount,
    errors,
  };
}

// =========================================================================
// 31. DT2-036 + YL-018 — EN Example Template Elimination & Stage Leakage Gate
//     Verifies 0 legacy 8-template sentences, 0 fake CEFR B2 labels,
//     0 later-stage EN word leaks across all 2,628 EN examples, and >= 2,000
//     unique surrounding vocabulary types.
// =========================================================================
const DT2036_BANNED_EN_TEMPLATES = [
  /^You will often hear "[^"]+" in natural conversation\.$/i,
  /^We try to .+ well every single day\.$/i,
  /^Everyone agrees that it feels very .+\.$/i,
  /^You can apply "[^"]+" naturally in B2 discussions\.$/i,
  /^We practice how to .+ clearly in real life\.$/i,
  /^This experience feels genuinely .+ today\.$/i,
  /^Native speakers often say "[^"]+" in conversation\.$/i,
  /^Speak .+ so everyone understands your message\.$/i,
  /\b(B1|B2|A1|A2|C1|C2)\s+(discussions?|levels?|exams?|courses?)\b/i,
  /\bLevel\s+(A1|A2|B1|B2|C1|C2)\b/i,
];

function getEnStemsForLeak(tok) {
  const c = [tok];
  if (tok.endsWith('ies') && tok.length > 4) c.push(`${tok.slice(0, -3)}y`);
  if (tok.endsWith('es') && tok.length > 3) c.push(tok.slice(0, -2));
  if (tok.endsWith('s') && tok.length > 3) c.push(tok.slice(0, -1));
  if (tok.endsWith('ing') && tok.length > 5) {
    c.push(tok.slice(0, -3));
    c.push(`${tok.slice(0, -3)}e`);
  }
  if (tok.endsWith('ed') && tok.length > 4) {
    c.push(tok.slice(0, -2));
    c.push(tok.slice(0, -1));
  }
  return c;
}

export function verifyEnExampleSentenceQuality(target, stage, allWordStage, allowedCum) {
  const t = String(target || '').trim();
  const issues = [];
  if (DT2036_BANNED_EN_TEMPLATES.some((r) => r.test(t))) {
    issues.push('DT2036_BANNED_TEMPLATE_OR_CERT_LABEL');
  }
  const toks = t.toLowerCase().replace(/[’`]/g, "'").replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean);
  const later = Array.from(new Set(
    toks.filter((tk) => {
      if (allowedCum.has(tk)) return false;
      return getEnStemsForLeak(tk).some((st) => allWordStage.has(st) && allWordStage.get(st) > stage);
    }),
  ));
  if (later.length > 0) {
    issues.push(`YL018_STAGE_LEAK:${later.join(',')}`);
  }
  return { ok: issues.length === 0, issues, laterStageTokens: later };
}

export function checkEnExampleQualityGate({ root = DEFAULT_ROOT } = {}) {
  const stageWords = {};
  const allWordStage = new Map();
  for (let s = 1; s <= 4; s += 1) {
    const raw = JSON.parse(fs.readFileSync(path.join(root, `content/en/stage-${s}/words.json`), 'utf8'));
    const words = Array.isArray(raw) ? raw : raw.words || [];
    stageWords[s] = words;
    for (const w of words) {
      const k = String(w.text || '').toLowerCase().trim();
      if (k && (!allWordStage.has(k) || allWordStage.get(k) > s)) allWordStage.set(k, s);
    }
  }
  const allowedCum = new Set();
  const surroundingTypes = new Set();
  let checked = 0;
  let templateViolations = 0;
  let stageLeakViolations = 0;
  const errors = [];
  for (let s = 1; s <= 4; s += 1) {
    for (const w of stageWords[s]) {
      for (const part of String(w.text || '').toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean)) {
        allowedCum.add(part);
      }
    }
    for (const w of stageWords[s]) {
      const esc = String(w.text || '').toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const reW = esc ? new RegExp(esc, 'gi') : null;
      for (let idx = 0; idx < (w.examples || []).length; idx += 1) {
        const ex = w.examples[idx];
        checked += 1;
        const r = verifyEnExampleSentenceQuality(ex.target, s, allWordStage, allowedCum);
        if (r.issues.some((x) => x.startsWith('DT2036_'))) templateViolations += 1;
        if (r.laterStageTokens.length > 0) stageLeakViolations += 1;
        if (!r.ok) {
          errors.push({ stage: s, wordId: w.id, exIdx: idx, target: ex.target, issues: r.issues });
        }
        const masked = reW ? String(ex.target || '').toLowerCase().replace(reW, ' ') : String(ex.target || '').toLowerCase();
        for (const tk of masked.replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean)) surroundingTypes.add(tk);
      }
    }
  }
  const uniqueSurroundingTypes = surroundingTypes.size;
  if (uniqueSurroundingTypes < 2000) {
    errors.push({ issue: 'DT2036_LOW_VOCAB_DIVERSITY', uniqueSurroundingTypes, minRequired: 2000 });
  }
  return {
    ok: errors.length === 0,
    checked,
    templateViolations,
    stageLeakViolations,
    uniqueSurroundingTypes,
    errors,
  };
}

// =========================================================================
// 32. DT2-043 — JA Example Sentence Quality & Anti-Template Gate
//     Verifies 0 legacy "会話で「...」をよく使います。" template sentences,
//     max frame share < 10%, and >= 3,000 unique surrounding Japanese chunks
//     across all 2,720 JA examples (content/ja/stage-{1..4}/words.json).
// =========================================================================
const DT2043_BANNED_JA_TEMPLATES = [
  /会話で「[^」]+」をよく使います。?/,
];

export function verifyJaExampleSentenceQuality(target) {
  const t = String(target || '').trim();
  const issues = [];
  if (DT2043_BANNED_JA_TEMPLATES.some((r) => r.test(t))) {
    issues.push('DT2043_BANNED_TEMPLATE');
  }
  return { ok: issues.length === 0, issues };
}

export function checkJaExampleQualityGate({ root = DEFAULT_ROOT } = {}) {
  let checked = 0;
  let templateViolations = 0;
  const frameCounts = new Map();
  const surroundingChunks = new Set();
  const errors = [];

  for (let s = 1; s <= 4; s += 1) {
    const raw = JSON.parse(fs.readFileSync(path.join(root, `content/ja/stage-${s}/words.json`), 'utf8'));
    const words = Array.isArray(raw) ? raw : raw.words || [];
    for (const w of words) {
      const wordText = String(w.text || '').trim();
      for (let idx = 0; idx < (w.examples || []).length; idx += 1) {
        const ex = w.examples[idx];
        checked += 1;
        const snt = String(ex.target || '').trim();
        const r = verifyJaExampleSentenceQuality(snt);
        if (!r.ok) {
          templateViolations += 1;
          errors.push({ stage: s, wordId: w.id, exIdx: idx, target: snt, issues: r.issues });
        }
        const frame = wordText ? snt.split(wordText).join('§') : snt;
        frameCounts.set(frame, (frameCounts.get(frame) || 0) + 1);
        const masked = wordText ? snt.split(wordText).join(' ') : snt;
        const runs = masked.match(/[\u4E00-\u9FFF]+|[\u30A0-\u30FFー]+|[\u3040-\u309F]{2,}/g) || [];
        for (const chunk of runs) surroundingChunks.add(chunk);
      }
    }
  }

  let maxFrameCount = 0;
  let topFrame = '';
  for (const [f, c] of frameCounts.entries()) {
    if (c > maxFrameCount) {
      maxFrameCount = c;
      topFrame = f;
    }
  }
  const maxFrameSharePct = checked > 0 ? Number(((maxFrameCount / checked) * 100).toFixed(3)) : 0;
  if (maxFrameSharePct >= 10) {
    errors.push({ issue: 'DT2043_HIGH_FRAME_REPETITION', topFrame, maxFrameCount, maxFrameSharePct, maxAllowedPct: 10 });
  }
  const uniqueSurroundingChunks = surroundingChunks.size;
  if (uniqueSurroundingChunks < 3000) {
    errors.push({ issue: 'DT2043_LOW_VOCAB_DIVERSITY', uniqueSurroundingChunks, minRequired: 3000 });
  }

  return {
    ok: errors.length === 0,
    checked,
    templateViolations,
    maxFrameCount,
    maxFrameSharePct,
    uniqueSurroundingChunks,
    errors,
  };
}

export function verifyAllContentReadings({ root = DEFAULT_ROOT } = {}) {
  const dt2017 = checkEnIpaAgainstCmudict({ root });
  const yl028 = checkZhPinyinIntegrity({ root });
  const yl029 = checkJaRomajiConventions({ root });
  const dt2030 = checkZhSimplifiedOnly({ root });
  const yl073 = checkTtsReadingOverridesRegistry({ root });
  const dt2032 = checkJaSentenceReadings({ root });
  const dt2034 = checkJaVaRowConvention({ root });
  const dt2035 = checkTrackReadingsKnownPercent({ root });
  const yl046 = checkZhTone3Catalog({ root });
  const yl048 = checkZhLatinPolicy({ root });
  const yl022 = checkAllLessonsUniqueOptions({ root });
  const yl024_025 = checkZhGlossSafety({ root });
  const dt2028_029 = checkEnCoursePhonetics({ root });
  const dt2041 = checkZhViTranslationClean({ root });
  const dt2024 = checkZhSentencePolyphonePinyin({ root });
  const dt2038 = checkEnWeekdayCapitalization({ root });
  const dt2044 = checkNoSentinelFrequencies({ root });
  const yl023 = checkZhPolyphoneGlossAlignment({ root });
  const dt2025 = checkZhYiBuSandhiConvention({ root });
  const dt2026 = checkZhNeutralToneConvention({ root });
  const yl042Course = checkCourseDataNoCertLabels({ root });
  const yl016Readings = checkZhReadingsStageCoverage({ root });
  const enIpaCross = checkEnIpaCrossConsistency({ root });
  const jaKanaRomaji = checkJaKanaRomajiAlignment({ root });
  const yl017FnStage = checkZhFunctionWordsStagePolicy({ root });
  const zhCardExample = checkZhCardExamplePinyinConsistency({ root });
  const yl150HanViet = checkZhHanVietBackfill({ root });
  const yl151Metadata = checkZhMetadataBackfill({ root });
  const yl152Grammar = checkGrammarBackfill({ root });
  const yl015Examples = checkZhExampleStageCoverage({ root });
  const dt2036EnExamples = checkEnExampleQualityGate({ root });
  const dt2043JaExamples = checkJaExampleQualityGate({ root });
  const dt2045Curriculum = checkCurriculumCoverage({ root });

  const ok =
    dt2017.ok && yl028.ok && yl029.ok && dt2030.ok && yl073.ok &&
    dt2032.ok && dt2034.ok && dt2035.ok && yl046.ok && yl048.ok &&
    yl022.ok && yl024_025.ok && dt2028_029.ok && dt2041.ok && dt2024.ok && dt2038.ok && dt2044.ok && yl023.ok && dt2025.ok && dt2026.ok && yl042Course.ok && yl016Readings.ok && enIpaCross.ok && jaKanaRomaji.ok && yl017FnStage.ok && zhCardExample.ok && yl150HanViet.ok && yl151Metadata.ok && yl152Grammar.ok && yl015Examples.ok && dt2036EnExamples.ok && dt2043JaExamples.ok && dt2045Curriculum.ok;
  return { ok, dt2017, yl028, yl029, dt2030, yl073, dt2032, dt2034, dt2035, yl046, yl048, yl022, yl024_025, dt2028_029, dt2041, dt2024, dt2038, dt2044, yl023, dt2025, dt2026, yl042Course, yl016Readings, enIpaCross, jaKanaRomaji, yl017FnStage, zhCardExample, yl150HanViet, yl151Metadata, yl152Grammar, yl015Examples, dt2036EnExamples, dt2043JaExamples, dt2045Curriculum };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const res = verifyAllContentReadings();
  console.log('[qa:readings] Summary:', JSON.stringify({
    ok: res.ok,
    dt2017_enIpa: { checked: res.dt2017.checked, dictCovered: res.dt2017.dictCovered, errors: res.dt2017.errors.length },
    yl028_zhPinyin: { conflicts: res.yl028.conflicts.length, glued: res.yl028.gluedErrors.length, mismatch: res.yl028.mismatchErrors.length, auxFieldErrors: res.yl028.auxFieldErrors.length, erhuaFieldsChecked: res.yl028.erhuaFieldsChecked, erhuaErrors: res.yl028.erhuaErrors },
    yl029_jaRomajiTchi: { checked: res.yl029.tchiChecked, longOChecked: res.yl029.longOChecked, errors: res.yl029.errors.length },
    dt2030_openCcTrad: { tableSize: res.dt2030.openCcTableSize, violations: res.dt2030.violations.length },
    yl073_ttsOverrides: { zhRules: res.yl073.zhRulesCount, jaRules: res.yl073.jaRulesCount, errors: res.yl073.errors.length },
    dt2032_jaSentenceReadings: { checked: res.dt2032.checked, dictEntries: res.dt2032.dictEntries, errors: res.dt2032.errors.length },
    dt2034_jaVaRow: { checked: res.dt2034.vaRowChecked, convention: res.dt2034.convention, errors: res.dt2034.errors.length },
    dt2035_trackKnownPercent: { checked: res.dt2035.checked, flat100Count: res.dt2035.flat100Count, errors: res.dt2035.errors.length },
    yl046_zhTone3Catalog: { total: res.yl046.total, deep: res.yl046.deep, shallow: res.yl046.shallow, reject: res.yl046.reject, haoDipSt: res.yl046.haoDipSt, errors: res.yl046.errors.length },
    yl048_zhLatinPolicy: { fieldsChecked: res.yl048.fieldsChecked, allowedExceptions: res.yl048.allowedExceptionsCount, violations: res.yl048.violations.length },
    yl022_uniqueOptions: { exercisesChecked: res.yl022.exercisesChecked, errors: res.yl022.errors.length },
    yl024_025_zhGlossSafety: { errors: res.yl024_025.errors.length },
    dt2028_029_enPhonetics: { subChecked: res.dt2028_029.subChecked, grammarChecked: res.dt2028_029.grammarChecked, dt2029Errors: res.dt2028_029.dt2029Errors.length, dt2028Errors: res.dt2028_029.dt2028Errors.length },
    dt2041_zhViClean: { checked: res.dt2041.checked, errors: res.dt2041.errors.length },
    dt2024_zhPolyphoneSentence: { checked: res.dt2024.checked, rules: res.dt2024.rulesCount, errors: res.dt2024.errors.length },
    dt2038_enWeekdays: { checked: res.dt2038.checked, errors: res.dt2038.errors.length },
    dt2044_sentinelFreq: { checked: res.dt2044.checked, errors: res.dt2044.errors.length },
    yl023_polyphoneGloss: { checked: res.yl023.checked, rules: res.yl023.rulesCount, errors: res.yl023.errors.length },
    dt2025_yiBuCitation: { checked: res.dt2025.checked, convention: res.dt2025.convention, errors: res.dt2025.errors.length },
    dt2026_neutralTone: { checked: res.dt2026.checked, rules: res.dt2026.rulesCount, errors: res.dt2026.errors.length },
    yl042_courseDataCertLabels: { checked: res.yl042Course.checked, errors: res.yl042Course.errors.length },
    yl016_readingStageLeak: { checked: res.yl016Readings.checked, maxDrift: res.yl016Readings.maxDrift, errors: res.yl016Readings.errors.length },
    enIpaCrossConsistency: { checked: res.enIpaCross.checked, uniqueWords: res.enIpaCross.uniqueWords, errors: res.enIpaCross.errors.length },
    jaKanaRomajiAlignment: { checked: res.jaKanaRomaji.checked, errors: res.jaKanaRomaji.errors.length },
    yl017_functionWordsStage: { checked: res.yl017FnStage.checked, errors: res.yl017FnStage.errors.length },
    zhCardExamplePinyin: { checked: res.zhCardExample.checked, tracksChecked: res.zhCardExample.tracksChecked, unaligned: res.zhCardExample.unaligned, canonicalWords: res.zhCardExample.canonicalWords, errors: res.zhCardExample.errors.length },
    yl150_zhHanViet: { totalWords: res.yl150HanViet.totalWords, coreWords: res.yl150HanViet.coreWords, trackWords: res.yl150HanViet.trackWords, falseFriends: res.yl150HanViet.falseFriends, errors: res.yl150HanViet.errors.length },
    yl151_zhMetadata: { totalWords: res.yl151Metadata.totalWords, coreComplete: res.yl151Metadata.coreComplete, coreCoveragePct: res.yl151Metadata.coreCoveragePct, trackComplete: res.yl151Metadata.trackComplete, duplicateTemplatesCount: res.yl151Metadata.duplicateTemplatesCount, errors: res.yl151Metadata.errors.length },
    yl152_grammarBackfill: { zhTopicsCovered: res.yl152Grammar.zhTopicsCovered, zhSpotlightsTotal: res.yl152Grammar.zhSpotlightsTotal, enUnitsCovered: res.yl152Grammar.enUnitsCovered, jaUnitsCovered: res.yl152Grammar.jaUnitsCovered, mandatoryIds: `${res.yl152Grammar.mandatoryIdsFound}/${res.yl152Grammar.mandatoryIdsTotal}`, errors: res.yl152Grammar.errors.length },
    yl015_zhExampleStageLeak: { checked: res.yl015Examples.checked, stage1To3Checked: res.yl015Examples.stage1To3Checked, laterStageLeakedCount: res.yl015Examples.laterStageLeakedCount, unknownCharCount: res.yl015Examples.unknownCharCount, errors: res.yl015Examples.errors.length },
    dt2036_yl018_enExampleQuality: { checked: res.dt2036EnExamples.checked, templateViolations: res.dt2036EnExamples.templateViolations, stageLeakViolations: res.dt2036EnExamples.stageLeakViolations, uniqueSurroundingTypes: res.dt2036EnExamples.uniqueSurroundingTypes, errors: res.dt2036EnExamples.errors.length },
    dt2043_jaExampleQuality: { checked: res.dt2043JaExamples.checked, templateViolations: res.dt2043JaExamples.templateViolations, maxFrameCount: res.dt2043JaExamples.maxFrameCount, maxFrameSharePct: res.dt2043JaExamples.maxFrameSharePct, uniqueSurroundingChunks: res.dt2043JaExamples.uniqueSurroundingChunks, errors: res.dt2043JaExamples.errors.length },
    dt2045_curriculumTopicCoverage: { summary: res.dt2045Curriculum.summary, errors: res.dt2045Curriculum.errors.length },
  }, null, 2));
  if (!res.ok) {
    if (res.dt2017.errors.length) console.error('[DT2-017 errors]:', res.dt2017.errors.slice(0, 15));
    if (res.yl028.conflicts.length) console.error('[YL-028 conflicts]:', res.yl028.conflicts);
    if (res.yl028.gluedErrors.length) console.error('[YL-028 glued]:', res.yl028.gluedErrors);
    if (res.yl028.mismatchErrors.length) console.error('[YL-028 mismatch]:', res.yl028.mismatchErrors.slice(0, 15));
    if (res.yl028.auxFieldErrors.length) console.error('[YL-028 auxFieldErrors]:', res.yl028.auxFieldErrors.slice(0, 15));
    if (res.yl029.errors.length) console.error('[YL-029/DT2-022 errors]:', res.yl029.errors);
    if (res.dt2030.violations.length) console.error('[DT2-030 violations]:', res.dt2030.violations.slice(0, 15));
    if (res.yl073.errors.length) console.error('[YL-073 errors]:', res.yl073.errors);
    if (res.dt2032.errors.length) console.error('[DT2-032/033 JA sentence reading errors]:', res.dt2032.errors.slice(0, 15));
    if (res.dt2034.errors.length) console.error('[DT2-034 JA ヴァ row errors]:', res.dt2034.errors);
    if (res.dt2035.errors.length) console.error('[DT2-035 track knownPercent errors]:', res.dt2035.errors.slice(0, 15));
    if (res.yl046.errors.length) console.error('[YL-046 ZH Tone 3 catalog errors]:', res.yl046.errors);
    if (res.yl048.violations.length) console.error('[YL-048 ZH Latin policy violations]:', res.yl048.violations.slice(0, 15));
    if (res.yl022.errors.length) console.error('[YL-022 duplicate exercise options]:', res.yl022.errors);
    if (res.yl024_025.errors.length) console.error('[YL-024/025/DT2-037 ZH gloss safety errors]:', res.yl024_025.errors);
    if (res.dt2028_029.dt2029Errors.length) console.error('[DT2-029/018 VI/UK text in EN phonetics]:', res.dt2028_029.dt2029Errors);
    if (res.dt2028_029.dt2028Errors.length) console.error('[DT2-028 truncated EN grammar phonetics]:', res.dt2028_029.dt2028Errors);
    if (res.dt2041.errors.length) console.error('[DT2-041 ZH->VI translation errors]:', res.dt2041.errors);
    if (res.dt2024.errors.length) console.error('[DT2-024 ZH sentence polyphone errors]:', res.dt2024.errors);
    if (res.dt2038.errors.length) console.error('[DT2-038 EN lowercase weekday errors]:', res.dt2038.errors);
    if (res.dt2044.errors.length) console.error('[DT2-044 sentinel frequency errors]:', res.dt2044.errors);
    if (res.yl023.errors.length) console.error('[YL-023 polyphone gloss errors]:', res.yl023.errors);
    if (res.yl042Course.errors.length) console.error('[YL-042 course cert label errors]:', res.yl042Course.errors);
    if (res.yl016Readings.errors.length) console.error('[YL-016 reading stage-leak / drift errors]:', res.yl016Readings.errors.slice(0, 15));
    if (res.enIpaCross.errors.length) console.error('[EN cross-source IPA consistency errors]:', res.enIpaCross.errors.slice(0, 15));
    if (res.jaKanaRomaji.errors.length) console.error('[JA kana<->romaji alignment errors]:', res.jaKanaRomaji.errors.slice(0, 15));
    if (res.yl017FnStage.errors.length) console.error('[YL-017 core function-word stage errors]:', res.yl017FnStage.errors.slice(0, 15));
    if (res.zhCardExample.errors.length) console.error('[ZH card<->example pinyin errors]:', res.zhCardExample.errors.slice(0, 15));
    if (res.yl150HanViet.errors.length) console.error('[YL-150 ZH Han-Viet & False Friends errors]:', res.yl150HanViet.errors.slice(0, 15));
    if (res.yl151Metadata.errors.length) console.error('[YL-151 ZH POS/literalVi/usageNoteVi errors]:', res.yl151Metadata.errors.slice(0, 15));
    if (res.yl152Grammar.errors.length) console.error('[YL-152 Grammar Backfill errors]:', res.yl152Grammar.errors.slice(0, 15));
    if (res.yl015Examples.errors.length) console.error('[YL-015 ZH example stage-leak errors]:', res.yl015Examples.errors.slice(0, 15));
    if (res.dt2036EnExamples.errors.length) console.error('[DT2-036/YL-018 EN example quality errors]:', res.dt2036EnExamples.errors.slice(0, 15));
    if (res.dt2043JaExamples.errors.length) console.error('[DT2-043 JA example quality errors]:', res.dt2043JaExamples.errors.slice(0, 15));
    if (res.dt2045Curriculum.errors.length) console.error('[DT2-045 Curriculum topic 1..k coverage errors]:', res.dt2045Curriculum.errors.slice(0, 15));
    process.exit(1);
  }
  console.log('[qa:readings] PASS — all Tab C reading/phonetics/translation gates green.');
}
