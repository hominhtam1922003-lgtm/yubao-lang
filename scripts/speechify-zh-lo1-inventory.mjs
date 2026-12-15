/**
 * Kiểm kê toàn bộ kho dữ liệu tiếng Trung & lập danh sách sinh audio Speechify Lô 1
 * (Từ vựng + Câu ví dụ đi kèm từ vựng; bài đọc dài & Radio để lô sau).
 *
 * Đầu ra: `staging/speechify-zh-lo1/lo1-inventory.json`
 * Cách chạy: node scripts/speechify-zh-lo1-inventory.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ZH_VALID_POLYPHONES } from './verify-content-readings.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const CJK_CHAR_RE = /[\u4e00-\u9fff]/;
const CJK_GLOBAL_RE = /[\u4e00-\u9fff]/g;

// Valid Mandarin pinyin syllable matcher (handles joined syllables like yínháng, nǚ'ér, xiǎngyào)
const VOWEL_CHARS = 'aāáǎàeēéěèiīíǐìoōóǒòuūúǔùüǖǘǚǜv';
const PINYIN_SYLLABLE_RE = new RegExp(
  `(?:zh|ch|sh|[bpmfdtnlgkhjqxzcsryw])?(?:iang|iong|uang|ueng|ang|eng|ing|ong|iao|iou|uai|uei|ian|uan|üan|van|ai|ei|ao|ou|an|en|in|un|ün|vn|ia|ie|ua|uo|üe|ve|iu|ui|er|[${VOWEL_CHARS}])(?:[nN](?![${VOWEL_CHARS}])|ng(?![${VOWEL_CHARS}])|r(?![${VOWEL_CHARS}]))?`,
  'gi',
);

// Accurate greedy Mandarin pinyin syllable splitter using full normalized-to-plain match
const TONE_STRIP = new Map([
  ['ā', 'a'], ['á', 'a'], ['ǎ', 'a'], ['à', 'a'],
  ['ē', 'e'], ['é', 'e'], ['ě', 'e'], ['è', 'e'],
  ['ī', 'i'], ['í', 'i'], ['ǐ', 'i'], ['ì', 'i'],
  ['ō', 'o'], ['ó', 'o'], ['ǒ', 'o'], ['ò', 'o'],
  ['ū', 'u'], ['ú', 'u'], ['ǔ', 'u'], ['ù', 'u'],
  ['ǖ', 'ü'], ['ǘ', 'ü'], ['ǚ', 'ü'], ['ǜ', 'ü'],
  ['Ā', 'a'], ['Á', 'a'], ['Ǎ', 'a'], ['À', 'a'],
  ['Ē', 'e'], ['É', 'e'], ['Ě', 'e'], ['È', 'e'],
  ['Ī', 'i'], ['Í', 'i'], ['Ǐ', 'i'], ['Ì', 'i'],
  ['Ō', 'o'], ['Ó', 'o'], ['Ǒ', 'o'], ['Ò', 'o'],
  ['Ū', 'u'], ['Ú', 'u'], ['Ǔ', 'u'], ['Ù', 'u'],
  ['Ǖ', 'ü'], ['Ǘ', 'ü'], ['Ǚ', 'ü'], ['Ǜ', 'ü'],
]);

function stripTone(s) {
  let out = '';
  for (const ch of s) out += TONE_STRIP.get(ch) ?? ch.toLowerCase();
  return out;
}

const VALID_FINALS = new Set([
  'a', 'o', 'e', 'i', 'u', 'ü', 'v', 'ai', 'ei', 'ao', 'ou', 'an', 'en', 'ang', 'eng', 'ong', 'er',
  'ia', 'ie', 'iao', 'iu', 'ian', 'in', 'iang', 'ing', 'iong',
  'ua', 'uo', 'uai', 'ui', 'uan', 'un', 'uang', 'ueng', 'ue',
  'üe', 've', 'üan', 'van', 'ün', 'vn',
]);

const VALID_INITIALS = [
  'zh', 'ch', 'sh', 'b', 'p', 'm', 'f', 'd', 't', 'n', 'l',
  'g', 'k', 'h', 'j', 'q', 'x', 'r', 'z', 'c', 's', 'y', 'w', '',
];

function isValidPlainSyllable(plain) {
  if (!plain) return false;
  if (plain === 'r' || plain === 'n' || plain === 'm' || plain === 'hm' || plain === 'hng' || plain === 'ng') return true;
  for (const ini of VALID_INITIALS) {
    if (plain.startsWith(ini)) {
      const fin = plain.slice(ini.length);
      if (VALID_FINALS.has(fin)) return true;
    }
  }
  return false;
}

function splitWordPinyin(word) {
  // Split a single contiguous pinyin token (possibly multi-syllable like "yínháng", "nǚ'ér", or erhua "zhèr") into syllables
  const subparts = word.split(/['’\-]/).filter(Boolean);
  const out = [];
  for (const part of subparts) {
    // Handle erhua suffix like zhèr / nàr / yìdiǎnr (not standalone "er"/"ér"/"ěr"/"èr")
    const plainFull = stripTone(part);
    let corePart = part;
    let hasErhuaR = false;
    if (plainFull.length > 2 && plainFull.endsWith('r') && plainFull !== 'er') {
      corePart = part.slice(0, -1);
      hasErhuaR = true;
    }
    const plain = stripTone(corePart);
    const n = plain.length;
    // DP segmentation minimizing syllable count (preferring valid longest syllables)
    const dp = new Array(n + 1).fill(null);
    dp[0] = [];
    for (let i = 0; i < n; i++) {
      if (!dp[i]) continue;
      for (let len = 6; len >= 1; len--) {
        if (i + len > n) continue;
        const segPlain = plain.slice(i, i + len);
        if (isValidPlainSyllable(segPlain)) {
          const cand = [...dp[i], corePart.slice(i, i + len)];
          if (!dp[i + len] || cand.length < dp[i + len].length) {
            dp[i + len] = cand;
          }
        }
      }
    }
    if (dp[n]) {
      out.push(...dp[n]);
    } else {
      out.push(corePart);
    }
    if (hasErhuaR) out.push('r');
  }
  return out;
}

export function splitPinyinSyllables(pinyinStr) {
  const cleaned = String(pinyinStr || '')
    .replace(/[.,!?;:，。！？；：、""''（）()【】《》—…·\/\\~`]/g, ' ')
    .trim();
  if (!cleaned) return [];
  const rawTokens = cleaned.split(/\s+/).filter(Boolean);
  const syllables = [];
  for (const tok of rawTokens) {
    // Skip pure numbers or standalone Latin acronyms like TV, WiFi, APP, HSK
    if (/^\d+$/.test(tok)) continue;
    if (/^[A-Z]{2,}$/.test(tok)) continue;
    const parts = splitWordPinyin(tok);
    for (const p of parts) {
      if (/[a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]/.test(p)) {
        syllables.push(p);
      }
    }
  }
  return syllables;
}

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

function normRel(p) {
  return String(p || '').replace(/\\/g, '/').replace(/^\/+/, '');
}

function detectTrackStage(relFile) {
  const m = relFile.match(/stage-(\d+)/);
  const track = relFile.includes('tracks/bct/') ? 'bct' : relFile.includes('tracks/nang-cao/') ? 'nang-cao' : 'main';
  return { track, stage: m ? Number(m[1]) : 0 };
}

function canonicalPinyin(py) {
  return String(py || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function buildLo1Inventory() {
  const zhManifestPath = path.join(ROOT, 'public', 'audio', 'zh', 'manifest.json');
  const zhSlowManifestPath = path.join(ROOT, 'public', 'audio', 'zh', 'slow-manifest.json');
  const zhManifest = fs.existsSync(zhManifestPath) ? JSON.parse(fs.readFileSync(zhManifestPath, 'utf8')) : {};
  const zhSlowManifest = fs.existsSync(zhSlowManifestPath) ? JSON.parse(fs.readFileSync(zhSlowManifestPath, 'utf8')) : {};

  // Load polyphone overrides registry too
  const overridesPath = path.join(ROOT, 'scripts', 'tts-reading-overrides.json');
  const overrides = fs.existsSync(overridesPath) ? JSON.parse(fs.readFileSync(overridesPath, 'utf8')) : { zh: [] };
  const extraPolyChars = new Set(ZH_VALID_POLYPHONES);
  for (const r of overrides.zh || []) {
    for (const ch of String(r.surface || '').match(CJK_GLOBAL_RE) || []) {
      if (String(r.surface || '').length === 1) extraPolyChars.add(ch);
    }
  }

  const allZhJsons = walk(path.join(ROOT, 'content'))
    .map((p) => normRel(path.relative(ROOT, p)))
    .filter((rel) => rel.endsWith('.json') && !rel.startsWith('content/en/') && !rel.startsWith('content/ja/') && !rel.startsWith('content/explanations/'))
    .sort((a, b) => {
      // Deterministic curriculum order: main stage 1..4 -> bct 1..4 -> nang-cao 1..4
      const order = (r) => {
        const { track, stage } = detectTrackStage(r);
        const t = track === 'main' ? 0 : track === 'bct' ? 1 : 2;
        return t * 100 + stage;
      };
      return order(a) - order(b) || a.localeCompare(b);
    });

  // 1. Collect full Chinese inventory across words, examples, readings, Radio/lessons
  const rawLo1Items = [];
  const laterBatchStats = {
    readingsFull: 0,
    readingsParagraphs: 0,
    readingsChars: 0,
    radioListeningTracks: 0,
    radioChars: 0,
    dialogue: 0,
    roleplay: 0,
    patterns: 0,
    grammarExamples: 0,
    exercises: 0,
  };

  // Vocab dictionary map (hanzi -> pinyin) from repo words.json for compound polyphone lookup
  const vocabPinyinDict = new Map();

  for (const relFile of allZhJsons) {
    const abs = path.join(ROOT, relFile);
    const data = JSON.parse(fs.readFileSync(abs, 'utf8'));
    const { track, stage } = detectTrackStage(relFile);

    if (relFile.endsWith('/words.json')) {
      const list = Array.isArray(data) ? data : data.words || [];
      for (const w of list) {
        const hz = String(w.hanzi || '').trim();
        const py = String(w.pinyin || '').trim();
        if (hz && py && !vocabPinyinDict.has(hz)) {
          vocabPinyinDict.set(hz, py);
        }
        rawLo1Items.push({
          id: w.id,
          kind: 'word',
          track,
          stage,
          sourceFile: relFile,
          hanzi: hz,
          pinyin: py,
          meaning: String(w.meaning || '').trim(),
          audio: normRel(w.audio || ''),
          audioSlow: normRel(w.audioSlow || ''),
          manifestAudio: normRel(zhManifest[hz] || ''),
        });
        (w.examples || []).forEach((ex, idx) => {
          const ehz = String(ex.hanzi || '').trim();
          const epy = String(ex.pinyin || '').trim();
          rawLo1Items.push({
            id: `${w.id}#ex${idx}`,
            kind: 'word-example',
            track,
            stage,
            sourceFile: relFile,
            hanzi: ehz,
            pinyin: epy,
            meaning: String(ex.meaning || '').trim(),
            audio: normRel(ex.audio || ''),
            audioSlow: normRel(ex.audioSlow || ''),
            manifestAudio: normRel(zhManifest[ehz] || ''),
          });
        });
      }
    } else if (relFile.endsWith('/readings.json')) {
      for (const r of data) {
        if (r.audioFull) {
          laterBatchStats.readingsFull++;
          laterBatchStats.readingsChars += (r.paragraphs || []).map((p) => p.hanzi || '').join('').length;
        }
        for (const p of r.paragraphs || []) {
          if (p.audio) {
            laterBatchStats.readingsParagraphs++;
            laterBatchStats.readingsChars += (p.hanzi || '').length;
          }
        }
      }
    } else if (relFile.endsWith('/lessons.json')) {
      for (const l of data) {
        for (const t of l.listeningTracks || []) {
          if (t.audio) {
            laterBatchStats.radioListeningTracks++;
            laterBatchStats.radioChars += (t.hanzi || '').length;
          }
        }
        for (const d of l.dialogue || []) if (d.audio) laterBatchStats.dialogue++;
        for (const rp of l.roleplay || []) {
          if (rp.npcAudio) laterBatchStats.roleplay++;
          if (rp.replyAudio) laterBatchStats.roleplay++;
        }
        for (const p of l.patterns || []) if (p.audio) laterBatchStats.patterns++;
        for (const ex of l.grammarSpotlight?.examples || []) if (ex.audio) laterBatchStats.grammarExamples++;
        for (const g of l.grammarNotes || []) {
          for (const ex of g.examples || []) if (ex.audio) laterBatchStats.grammarExamples++;
        }
        for (const ex of [...(l.exercises || []), ...(l.stageTestItems || [])]) {
          if (ex.audio) laterBatchStats.exercises++;
        }
      }
    }
  }

  // 2. Check missing/conflicting pinyin across same hanzi
  const byHanziPinyins = new Map();
  const pendingReview = [];
  for (const item of rawLo1Items) {
    if (!item.pinyin) {
      pendingReview.push({
        id: item.id,
        hanzi: item.hanzi,
        pinyin: item.pinyin,
        reason: 'MISSING_PINYIN',
        sourceFile: item.sourceFile,
      });
      continue;
    }
    const cpy = canonicalPinyin(item.pinyin);
    if (!byHanziPinyins.has(item.hanzi)) byHanziPinyins.set(item.hanzi, new Set());
    byHanziPinyins.get(item.hanzi).add(cpy);
  }

  const conflictingHanzi = new Set();
  for (const [hz, pySet] of byHanziPinyins.entries()) {
    if (pySet.size > 1) {
      conflictingHanzi.add(hz);
    }
  }

  // 3. Deduplicate by (hanzi, canonicalPinyin) preserving curriculum order
  const dedupMap = new Map();
  for (const item of rawLo1Items) {
    if (!item.pinyin) continue;
    const cpy = canonicalPinyin(item.pinyin);
    if (conflictingHanzi.has(item.hanzi)) {
      pendingReview.push({
        id: item.id,
        hanzi: item.hanzi,
        pinyin: item.pinyin,
        reason: `CONFLICTING_PINYIN:${[...byHanziPinyins.get(item.hanzi)].join(' | ')}`,
        sourceFile: item.sourceFile,
      });
      continue;
    }
    const key = `${item.hanzi}|||${cpy}`;
    if (!dedupMap.has(key)) {
      dedupMap.set(key, {
        key,
        index: dedupMap.size,
        primaryId: item.id,
        kind: item.kind,
        isWord: item.kind === 'word',
        track: item.track,
        stage: item.stage,
        hanzi: item.hanzi,
        pinyin: item.pinyin,
        meaning: item.meaning,
        syllableCount: (item.hanzi.match(CJK_GLOBAL_RE) || []).length,
        charCount: item.hanzi.length,
        targetPaths: new Set(),
        targetSlowPaths: new Set(),
        refs: [],
      });
    }
    const entry = dedupMap.get(key);
    if (item.kind === 'word') entry.isWord = true;
    if (item.audio) entry.targetPaths.add(item.audio);
    if (item.manifestAudio) entry.targetPaths.add(item.manifestAudio);
    if (item.audioSlow) entry.targetSlowPaths.add(item.audioSlow);
    if (zhSlowManifest[item.hanzi]) entry.targetSlowPaths.add(normRel(zhSlowManifest[item.hanzi]));
    entry.refs.push({
      id: item.id,
      kind: item.kind,
      sourceFile: item.sourceFile,
      audio: item.audio,
      audioSlow: item.audioSlow,
      meaning: item.meaning,
    });
  }

  // 4. Build safe Speechify `pronunciations` strictly from repo pinyin + scripts/tts-reading-overrides.json
  // NOTE: Empirical calibration on Speechify simba-3.5 (zh-CN / nanxu) proved that Latin pinyin strings
  // in `pronunciations[].alias` (e.g. "nǐhǎo", "yínháng") corrupt Chinese synthesis into garbled syllables,
  // whereas unambiguous Hanzi homophone aliases from `scripts/tts-reading-overrides.json` + repo pinyin
  // preserve 100% native pronunciation and exact tone.
  const zhOverrides = overrides.zh || [];
  const SINGLE_CHAR_HOMOPHONE_BY_KEY = new Map([
    ['只|zhǐ', { alias: '纸', reason: 'tts-reading-overrides: zhǐ (tránh zhī)' }],
    ['长|cháng', { alias: '常', reason: 'tts-reading-overrides: cháng (tránh zhǎng)' }],
    ['长|zhǎng', { alias: '掌', reason: 'repo pinyin: zhǎng (tránh cháng)' }],
    ['行|xíng', { alias: '形', reason: 'repo pinyin: xíng (tránh háng)' }],
    ['行|háng', { alias: '航', reason: 'tts-reading-overrides: háng (tránh xíng)' }],
    ['教|jiāo', { alias: '交', reason: 'tts-reading-overrides: jiāo (tránh jiào)' }],
    ['教|jiào', { alias: '叫', reason: 'repo pinyin: jiào (tránh jiāo)' }],
    ['脏|zàng', { alias: '葬', reason: 'tts-reading-overrides: zàng (tránh zāng)' }],
    ['脏|zāng', { alias: '赃', reason: 'tts-reading-overrides: zāng (tránh zàng)' }],
    ['重|chóng', { alias: '虫', reason: 'tts-reading-overrides: chóng (tránh zhòng)' }],
    ['还|huán', { alias: '环', reason: 'tts-reading-overrides: huán (tránh hái)' }],
    ['乐|yuè', { alias: '月', reason: 'tts-reading-overrides: yuè (tránh lè)' }],
    ['发|fà', { alias: '珐', reason: 'tts-reading-overrides: fà (tránh fā)' }],
    ['好|hào', { alias: '浩', reason: 'tts-reading-overrides: hào (tránh hǎo)' }],
    ['空|kòng', { alias: '控', reason: 'tts-reading-overrides: kòng (tránh kōng)' }],
    ['为|wéi', { alias: '维', reason: 'tts-reading-overrides: wéi (tránh wèi)' }],
    ['数|shǔ', { alias: '暑', reason: 'tts-reading-overrides: shǔ (tránh shù)' }],
    ['系|jì', { alias: '计', reason: 'tts-reading-overrides: jì (tránh xì)' }],
    ['种|zhòng', { alias: '众', reason: 'tts-reading-overrides: zhòng (tránh zhǒng)' }],
    ['种|zhǒng', { alias: '肿', reason: 'repo pinyin: zhǒng (tránh zhòng)' }],
    ['差|chāi', { alias: '拆', reason: 'tts-reading-overrides: chāi (tránh chà)' }],
    ['干|gàn', { alias: '赣', reason: 'repo pinyin: gàn (tránh gān)' }],
    ['地|dì', { alias: '弟', reason: 'repo pinyin: dì (tránh trợ từ de)' }],
  ]);

  const CONTEXT_SENTENCE_BY_KEY = new Map([
    ['着|zhe', { ttsInput: '门开着。', reason: 'Trợ từ thanh nhẹ zhe — thu trong câu ngữ cảnh tránh đọc thành zháo/zhuó' }],
  ]);

  const COMPOUND_HOMOPHONE_BY_KEY = new Map([
    ['行长|háng zhǎng', { alias: '航掌', reason: 'repo pinyin: háng zhǎng (tránh xíng cháng)' }],
    ['行长|hángzhǎng', { alias: '航掌', reason: 'repo pinyin: hángzhǎng (tránh xíngcháng)' }],
    ['接种|jiē zhòng', { alias: '接众', reason: 'tts-reading-overrides: jiē zhòng (tránh zhǒng)' }],
    ['接种|jiēzhòng', { alias: '接众', reason: 'tts-reading-overrides: jiēzhòng (tránh zhǒng)' }],
    ['不得了|bù dé liǎo', { alias: '不得了', reason: 'tts-reading-overrides: bù dé liǎo' }],
  ]);

  const polyphoneForced = [];
  const jobs = [];

  for (const entry of dedupMap.values()) {
    const cjkChars = entry.hanzi.match(CJK_GLOBAL_RE) || [];
    const polyIndices = [];
    for (let i = 0; i < cjkChars.length; i++) {
      if (extraPolyChars.has(cjkChars[i])) polyIndices.push(i);
    }

    let ttsInput = entry.hanzi;
    const pronunciations = [];
    const normPy = canonicalPinyin(entry.pinyin);

    if (polyIndices.length > 0) {
      // Verify syllable alignment strictly against repo pinyin (never invent readings!)
      const syllables = splitPinyinSyllables(entry.pinyin);
      const aligned = syllables.length === cjkChars.length;

      // 1. Check context-sentence overrides for standalone neutral particles (了 le, 得 de)
      const exactOv = zhOverrides.find(
        (r) => r.matchMode === 'exact' && r.surface === entry.hanzi && canonicalPinyin(r.expectedReading) === normPy,
      );
      if (exactOv?.contextSentenceMode && exactOv.spokenOverride) {
        ttsInput = exactOv.spokenOverride;
        polyphoneForced.push({
          id: entry.primaryId,
          hanzi: entry.hanzi,
          pinyin: entry.pinyin,
          polyChars: [...new Set(polyIndices.map((i) => cjkChars[i]))],
          mode: 'context-sentence',
          ttsInput,
          pronunciations: [],
          reason: exactOv.reason,
        });
      } else if (cjkChars.length === 1 && CONTEXT_SENTENCE_BY_KEY.has(`${cjkChars[0]}|${normPy}`)) {
        const ctx = CONTEXT_SENTENCE_BY_KEY.get(`${cjkChars[0]}|${normPy}`);
        ttsInput = ctx.ttsInput;
        polyphoneForced.push({
          id: entry.primaryId,
          hanzi: entry.hanzi,
          pinyin: entry.pinyin,
          polyChars: [cjkChars[0]],
          mode: 'context-sentence',
          ttsInput,
          pronunciations: [],
          reason: ctx.reason,
        });
      } else if (cjkChars.length === 1) {
        const key1 = `${cjkChars[0]}|${normPy}`;
        const h1 = SINGLE_CHAR_HOMOPHONE_BY_KEY.get(key1);
        if (h1) {
          pronunciations.push({ text: cjkChars[0], alias: h1.alias });
          polyphoneForced.push({
            id: entry.primaryId,
            hanzi: entry.hanzi,
            pinyin: entry.pinyin,
            polyChars: [cjkChars[0]],
            mode: 'homophone-alias',
            pronunciations,
            reason: h1.reason,
          });
        }
      } else {
        // Multi-char word or example sentence: check explicit risky compounds
        const compKey = `${entry.hanzi}|${normPy}`;
        const hc = COMPOUND_HOMOPHONE_BY_KEY.get(compKey);
        if (hc && hc.alias !== entry.hanzi) {
          pronunciations.push({ text: entry.hanzi, alias: hc.alias });
          polyphoneForced.push({
            id: entry.primaryId,
            hanzi: entry.hanzi,
            pinyin: entry.pinyin,
            polyChars: [...new Set(polyIndices.map((i) => cjkChars[i]))],
            mode: 'compound-homophone-alias',
            pronunciations,
            reason: hc.reason,
          });
        } else {
          // Check substrings like 行长 or 接种 inside example sentences
          for (const [ck, hv] of COMPOUND_HOMOPHONE_BY_KEY.entries()) {
            const [surf] = ck.split('|');
            if (surf.length >= 2 && entry.hanzi.includes(surf) && hv.alias !== surf) {
              if (!pronunciations.some((p) => p.text === surf)) {
                pronunciations.push({ text: surf, alias: hv.alias });
              }
            }
          }
          if (pronunciations.length > 0) {
            polyphoneForced.push({
              id: entry.primaryId,
              hanzi: entry.hanzi,
              pinyin: entry.pinyin,
              polyChars: [...new Set(polyIndices.map((i) => cjkChars[i]))],
              mode: 'sentence-compound-homophone-alias',
              pronunciations,
            });
          } else if (!aligned) {
            pendingReview.push({
              id: entry.primaryId,
              hanzi: entry.hanzi,
              pinyin: entry.pinyin,
              reason: `POLYPHONE_SYLLABLE_ALIGN_MISMATCH:cjk=${cjkChars.length},syl=${syllables.length}`,
              sourceFile: entry.refs[0]?.sourceFile || '',
            });
          }
        }
      }
    }

    jobs.push({
      index: entry.index,
      primaryId: entry.primaryId,
      kind: entry.kind,
      isWord: entry.isWord,
      track: entry.track,
      stage: entry.stage,
      hanzi: entry.hanzi,
      ttsInput,
      pinyin: entry.pinyin,
      meaning: entry.meaning,
      syllableCount: entry.syllableCount,
      charCount: ttsInput.length,
      hasPolyphone: polyIndices.length > 0,
      polyChars: [...new Set(polyIndices.map((i) => cjkChars[i]))],
      pronunciations,
      targetPaths: [...entry.targetPaths].sort(),
      targetSlowPaths: [...entry.targetSlowPaths].sort(),
      refCount: entry.refs.length,
    });
  }

  const totalUniqueChars = jobs.reduce((acc, j) => acc + j.charCount, 0);
  const totalTargetNormalFiles = new Set(jobs.flatMap((j) => j.targetPaths)).size;
  const totalTargetSlowFiles = new Set(jobs.flatMap((j) => j.targetSlowPaths)).size;
  const singleCharCount = jobs.filter((j) => j.syllableCount === 1).length;
  const wordJobsCount = jobs.filter((j) => j.isWord).length;
  const exampleJobsCount = jobs.filter((j) => !j.isWord).length;

  const totalAllZhInventory =
    rawLo1Items.length +
    laterBatchStats.readingsFull +
    laterBatchStats.readingsParagraphs +
    laterBatchStats.radioListeningTracks +
    laterBatchStats.dialogue +
    laterBatchStats.roleplay +
    laterBatchStats.patterns +
    laterBatchStats.grammarExamples +
    laterBatchStats.exercises;

  const summary = {
    generatedAt: new Date().toISOString(),
    model: 'simba-3.5',
    voiceId: 'nanxu',
    language: 'zh-CN',
    totalAllZhInventoryItems: totalAllZhInventory,
    lo1RawItemsCount: rawLo1Items.length,
    lo1UniqueJobsCount: jobs.length,
    lo1WordJobsCount: wordJobsCount,
    lo1ExampleOnlyJobsCount: exampleJobsCount,
    lo1SingleCharJobsCount: singleCharCount,
    lo1TargetNormalFilesCount: totalTargetNormalFiles,
    lo1TargetSlowFilesCount: totalTargetSlowFiles,
    lo1EstimatedBillableChars: totalUniqueChars,
    monthlyRealQuotaLimit: 333000,
    safeBatchLimit: 300000,
    exceedsSafeBatchLimit: totalUniqueChars > 300000,
    polyphoneForcedCount: polyphoneForced.length,
    pendingReviewCount: pendingReview.length,
    laterBatchStats,
  };

  return { summary, jobs, polyphoneForced, pendingReview };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const out = buildLo1Inventory();
  const outDir = path.join(ROOT, 'staging', 'speechify-zh-lo1');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'lo1-inventory.json');
  fs.writeFileSync(outPath, JSON.stringify(out, null, 2) + '\n', 'utf8');
  console.log('[speechify-zh-lo1-inventory] Summary:');
  console.log(JSON.stringify(out.summary, null, 2));
  if (out.pendingReview.length > 0) {
    console.log('[speechify-zh-lo1-inventory] Pending review sample:', out.pendingReview.slice(0, 15));
  }
  console.log('[speechify-zh-lo1-inventory] Polyphone sample:', out.polyphoneForced.slice(0, 8));
  console.log(`[speechify-zh-lo1-inventory] Saved -> ${outPath}`);
}
