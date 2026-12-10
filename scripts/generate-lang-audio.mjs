/**
 * Bộ trích xuất danh mục văn bản cần sinh âm thanh & lập kế hoạch sinh audio free-tier (DT2-039 / YL-049).
 *
 * Chế độ chạy:
 *   node scripts/generate-lang-audio.mjs --plan [--out docs/audit/dt2-039-generation-plan.json]
 *     -> Không gọi mạng / không dùng Edge TTS; xuất danh sách đầy đủ file EN/JA thiếu kèm kế hoạch free-tier Google Neural2.
 *
 * Lưu ý YL-049: kênh Edge TTS không chính thức ĐÃ ĐÓNG BĂNG cho bản phát hành.
 * Mọi đợt sinh chính thức phải dùng Azure F0 (ZH) / Google Neural2 (EN/JA) và đi qua cổng kiểm 5 lớp (`scripts/audio-qa-gate.mjs`).
 */
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyTtsReadingOverrides, inspectMp3Buffer, validateSpokenSourceText } from './audio-qa-gate.mjs';

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONCURRENCY = Math.max(1, Number(process.env.TTS_CONCURRENCY || 6));

export function sha12(text) {
  return crypto.createHash('sha1').update(text).digest('hex').slice(0, 12);
}

function walkJsonFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walkJsonFiles(p, out);
    else if (e.name.endsWith('.json')) out.push(p);
  }
  return out;
}

export const ONBOARDING_SAMPLES = {
  zh: ['你好', '你好！欢迎来到 Yubao。'],
  en: ["How's it going?", 'Hello! Welcome to Yubao Language Academy.'],
  ja: ['おはよう', 'こんにちは！はじめまして。'],
};

/**
 * Unescape JS single/double quoted string literal content.
 */
function unescapeJsString(raw) {
  return raw
    .replace(/\\'/g, "'")
    .replace(/\\"/g, '"')
    .replace(/\\n/g, '\n')
    .replace(/\\t/g, '\t')
    .replace(/\\\\/g, '\\');
}

/**
 * Quote- & escape-aware parser for JS/TS array-of-string-tuples calls:
 *   makeWords(unitId, [ ['hello', '/.../', 'xin chào', 'Hello, how are you?', '...'], ... ])
 *   makeJaWords(unitId, [ ['こんにちは', 'こんにちは', 'konnichiwa', 'xin chào', 'こんにちは、お元気ですか。', ...], ... ])
 *
 * Fixes DT2-039 structural gap where regex-by-field-name missed 100% of tuple rows in englishCourse.ts / japaneseCourse.ts.
 */
export function parseCourseWordTuples(sourceCode, fnName) {
  const results = [];
  const callRx = new RegExp(`\\b${fnName}\\s*\\(\\s*(\\d+)\\s*,\\s*\\[`, 'g');
  let match;

  while ((match = callRx.exec(sourceCode)) !== null) {
    const unitId = Number(match[1]);
    const stage = Math.min(4, Math.max(1, Math.ceil(unitId / 4)));
    let i = match.index + match[0].length;
    let outerDepth = 1; // already inside outer '['

    while (i < sourceCode.length && outerDepth > 0) {
      const ch = sourceCode[i];

      // Skip line comments
      if (ch === '/' && sourceCode[i + 1] === '/') {
        while (i < sourceCode.length && sourceCode[i] !== '\n') i++;
        continue;
      }
      // Skip block comments
      if (ch === '/' && sourceCode[i + 1] === '*') {
        i += 2;
        while (i < sourceCode.length && !(sourceCode[i] === '*' && sourceCode[i + 1] === '/')) i++;
        i += 2;
        continue;
      }
      if (ch === ']') {
        outerDepth--;
        i++;
        continue;
      }
      if (ch === '[') {
        // Parse one tuple row: [ 'a', 'b', ... ]
        i++;
        const tupleValues = [];
        let rowDepth = 1;
        while (i < sourceCode.length && rowDepth > 0) {
          const rc = sourceCode[i];
          if (rc === '/' && sourceCode[i + 1] === '/') {
            while (i < sourceCode.length && sourceCode[i] !== '\n') i++;
            continue;
          }
          if (rc === "'" || rc === '"') {
            const quote = rc;
            i++;
            let buf = '';
            while (i < sourceCode.length) {
              const sc = sourceCode[i];
              if (sc === '\\' && i + 1 < sourceCode.length) {
                buf += sc + sourceCode[i + 1];
                i += 2;
                continue;
              }
              if (sc === quote) {
                i++;
                break;
              }
              buf += sc;
              i++;
            }
            tupleValues.push(unescapeJsString(buf).trim());
            continue;
          }
          if (rc === '[') rowDepth++;
          else if (rc === ']') rowDepth--;
          i++;
        }
        if (tupleValues.length >= 4) {
          results.push({ unitId, stage, values: tupleValues });
        }
        continue;
      }
      i++;
    }
  }

  return results;
}

/**
 * Split englishCourse.ts / japaneseCourse.ts into per-unit blocks so keyed spoken strings
 * (story, radio, roleplay, grammar.example, patterns) get accurate `stage` attribution (1..4).
 */
function parseCourseUnitBlocks(sourceCode) {
  const unitStarts = [...sourceCode.matchAll(/\{\s*\r?\n\s*id:\s*(\d+)\s*,\s*\r?\n\s*stage:\s*(\d+)\s*,/g)];
  const blocks = [];
  for (let idx = 0; idx < unitStarts.length; idx++) {
    const start = unitStarts[idx].index;
    const end = idx + 1 < unitStarts.length ? unitStarts[idx + 1].index : sourceCode.length;
    blocks.push({
      unitId: Number(unitStarts[idx][1]),
      stage: Number(unitStarts[idx][2]),
      body: sourceCode.slice(start, end),
    });
  }
  return blocks;
}

export function extractFoundationSpeaks(lang, root = DEFAULT_ROOT) {
  const fcPath = path.join(root, 'src', 'data', 'foundationCourse.ts');
  if (!fs.existsSync(fcPath)) return [];
  const fc = fs.readFileSync(fcPath, 'utf8');
  const [zhPart, rest = ''] = fc.split('const JA_FOUNDATION');
  const [jaPart, enPart = ''] = rest.split('const EN_FOUNDATION');
  const block = lang === 'zh' ? zhPart : lang === 'ja' ? jaPart : enPart;
  const out = [];
  for (const m of block.matchAll(/speakText:\s*(?:'([^'\\\r\n]*(?:\\.[^'\\\r\n]*)*)'|"([^"\\\r\n]*(?:\\.[^"\\\r\n]*)*)")/g)) {
    const v = unescapeJsString(m[1] ?? m[2] ?? '').trim();
    if (v) out.push(v);
  }
  return [...new Set(out)];
}

/**
 * Extract the COMPLETE spoken catalog for EN or JA with stage + category metadata.
 * Covers 100% of:
 *   - Stage 0 Foundation + Onboarding + IPA/Kana/Kanji Lab
 *   - Course word tuples (`makeWords` / `makeJaWords`: BOTH word headword AND example sentence!)
 *   - Course grammar examples, patterns, stories, radio tracks, roleplay NPC & options
 *   - `content/{lang}/stage-{1..4}/words.json` (ALL words + ALL `example.target` + ALL `examples[].target`)
 */
export function extractLangSpokenCatalog(lang, { root = DEFAULT_ROOT, coreOnly = false } = {}) {
  const langFilter = lang === 'en' ? /[a-zA-Z]/ : /[\u3040-\u30ff\u4e00-\u9fff]/;
  const entries = [];
  const seenKey = new Set();

  function add(text, stage, category, source) {
    const clean = String(text || '').trim();
    if (!clean || clean === 'line' || !langFilter.test(clean)) return;
    // Skip Vietnamese diacritic text accidentally captured from non-target fields
    if (lang === 'en' && /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(clean)) return;
    const dedup = `${stage}|${category}|${clean}`;
    if (seenKey.has(dedup)) return;
    seenKey.add(dedup);
    entries.push({ text: clean, stage, category, source });
  }

  // 1. Stage 0 Foundation + Onboarding
  for (const t of extractFoundationSpeaks(lang, root)) {
    add(t, 0, 'foundation', 'src/data/foundationCourse.ts');
  }
  for (const t of ONBOARDING_SAMPLES[lang] || []) {
    add(t, 0, 'onboarding', 'src/screens/OnboardingScreen.ts');
  }

  // 2. Course file (tuples + keyed spoken fields per unit/stage)
  const courseRel = lang === 'en' ? 'src/data/lang/englishCourse.ts' : 'src/data/lang/japaneseCourse.ts';
  const courseAbs = path.join(root, courseRel);
  if (fs.existsSync(courseAbs)) {
    const body = fs.readFileSync(courseAbs, 'utf8');

    // 2a. Tuple rows (DT2-039 structural fix!)
    const fnName = lang === 'en' ? 'makeWords' : 'makeJaWords';
    const exIndex = lang === 'en' ? 3 : 4;
    for (const row of parseCourseWordTuples(body, fnName)) {
      if (coreOnly && row.stage > 1) continue;
      if (row.values[0]) add(row.values[0], row.stage, 'course-word', courseRel);
      if (!coreOnly && row.values[exIndex]) add(row.values[exIndex], row.stage, 'course-example', courseRel);
    }

    // 2b. Keyed spoken fields per unit (grammar.example, patterns, story.lines, radio.tracks, radio.roleplay)
    for (const unit of parseCourseUnitBlocks(body)) {
      if (coreOnly && unit.stage > 1) continue;
      for (const m of unit.body.matchAll(
        /\b(target|exampleTarget|npcTarget|npcText|text):\s*(?:'([^'\\\r\n]*(?:\\.[^'\\\r\n]*)*)'|"([^"\\\r\n]*(?:\\.[^"\\\r\n]*)*)")/g,
      )) {
        const key = m[1];
        const val = unescapeJsString(m[2] ?? m[3] ?? '').trim();
        const cat =
          key === 'exampleTarget' || key === 'text'
            ? 'course-pattern'
            : key === 'npcTarget' || key === 'npcText'
              ? 'course-roleplay'
              : 'course-dialogue';
        add(val, unit.stage, cat, courseRel);
      }
    }
  }

  // 3. IPA / Kana / Kanji Lab data (Stage 0)
  if (lang === 'en') {
    const ipaRel = 'src/data/lang/englishIpaData.ts';
    const ipaAbs = path.join(root, ipaRel);
    if (fs.existsSync(ipaAbs)) {
      const body = fs.readFileSync(ipaAbs, 'utf8');
      for (const m of body.matchAll(/\b(?:example|a|b):\s*(?:'([^'\\\r\n]*(?:\\.[^'\\\r\n]*)*)'|"([^"\\\r\n]*(?:\\.[^"\\\r\n]*)*)")/g)) {
        const val = unescapeJsString(m[1] ?? m[2] ?? '').trim();
        if (!val.startsWith('/')) add(val, 0, 'lab-ipa', ipaRel);
      }
    }
  } else if (lang === 'ja') {
    const kanaRel = 'src/data/lang/japaneseKanaData.ts';
    const kanaAbs = path.join(root, kanaRel);
    if (fs.existsSync(kanaAbs)) {
      const body = fs.readFileSync(kanaAbs, 'utf8');
      for (const m of body.matchAll(/\b(?:kana|word|dict|masu|te|ta|nai|potential):\s*(?:'([^'\\\r\n]*(?:\\.[^'\\\r\n]*)*)'|"([^"\\\r\n]*(?:\\.[^"\\\r\n]*)*)")/g)) {
        const raw = unescapeJsString(m[1] ?? m[2] ?? '').trim();
        // Strip parenthetical reading hints like "来ます (きます)" -> "来ます"
        const clean = raw.replace(/\s*\([^)]*\)\s*/g, '').trim();
        // Bỏ qua nhãn ký hiệu không phát âm được (vd: 'っ· ー' từ 'っ (Sokuon) · ー (Trường âm)')
        if (/^[っッー·・\s]+$/.test(clean)) continue;
        add(clean, 0, 'lab-kana-kanji', kanaRel);
      }
    }
  }

  // 4. Stage words.json (Stage 1..4)
  const stages = coreOnly ? [1] : [1, 2, 3, 4, 5];
  for (const s of stages) {
    const rel = `content/${lang}/stage-${s}/words.json`;
    const abs = path.join(root, rel);
    if (!fs.existsSync(abs)) continue;
    const raw = JSON.parse(fs.readFileSync(abs, 'utf8'));
    const list = Array.isArray(raw) ? raw : raw.words || [];
    for (const w of list) {
      if (w.text) add(w.text, s, 'stage-word', rel);
      if (!coreOnly) {
        if (w.example?.target) add(w.example.target, s, 'stage-example', rel);
        if (Array.isArray(w.examples)) {
          for (const ex of w.examples) {
            if (ex?.target) add(ex.target, s, 'stage-example', rel);
          }
        }
      }
    }
  }

  return entries;
}

/**
 * Build the complete DT2-039 free-tier audio generation plan for EN & JA (ZERO Edge synthesis!).
 * Ready to execute immediately once Google Cloud TTS Neural2 free-tier key arrives (D-11).
 */
export function buildFreeTierGenerationPlan({ root = DEFAULT_ROOT } = {}) {
  const pubDir = path.join(root, 'public');
  const plan = {
    generatedAt: new Date().toISOString(),
    ticket: 'DT2-039',
    policy: {
      budgetVnd: 0,
      unofficialEdgeFrozen: true,
      enJaProvider: 'google-cloud-tts-neural2-free',
      enVoices: { default: 'en-US-Neural2-F', male: 'en-US-Neural2-D' },
      jaVoices: { default: 'ja-JP-Neural2-B', male: 'ja-JP-Neural2-C' },
      monthlyFreeLimitChars: 1_000_000,
      softDailyCapChars: 50_000,
      requiredQaGate: 'scripts/audio-qa-gate.mjs (5-layer gate: G0..G5)',
    },
    summary: {},
    itemsToGenerate: { en: [], ja: [] },
  };

  for (const lang of ['en', 'ja']) {
    const mfPath = path.join(pubDir, 'audio', lang, 'manifest.json');
    const mf = fs.existsSync(mfPath) ? JSON.parse(fs.readFileSync(mfPath, 'utf8')) : {};
    const mfLower = new Set();
    for (const k of Object.keys(mf)) {
      const clean = k.trim().toLowerCase();
      mfLower.add(clean);
      mfLower.add(clean.replace(/[.!?。！？]+$/g, '').trim());
    }

    const catalog = extractLangSpokenCatalog(lang, { root, coreOnly: false });
    // Deduplicate unique texts while preserving lowest stage & primary category
    const uniqueMap = new Map();
    for (const item of catalog) {
      const key = item.text.toLowerCase();
      if (!uniqueMap.has(key)) {
        uniqueMap.set(key, item);
      }
    }

    const byStage = {};
    const byCategory = {};
    const missingItems = [];
    let totalUnique = 0;
    let coveredUnique = 0;
    let missingNormalChars = 0;

    for (const item of uniqueMap.values()) {
      totalUnique++;
      const lower = item.text.toLowerCase();
      const stripped = lower.replace(/[.!?。！？]+$/g, '').trim();
      const isCovered = mfLower.has(lower) || mfLower.has(stripped);
      if (isCovered) coveredUnique++;

      const stKey = `stage-${item.stage}`;
      byStage[stKey] = byStage[stKey] || { total: 0, covered: 0, missing: 0 };
      byStage[stKey].total++;
      if (isCovered) byStage[stKey].covered++;
      else byStage[stKey].missing++;

      byCategory[item.category] = byCategory[item.category] || { total: 0, covered: 0, missing: 0 };
      byCategory[item.category].total++;
      if (isCovered) byCategory[item.category].covered++;
      else byCategory[item.category].missing++;

      if (!isCovered) {
        const chars = item.text.length;
        missingNormalChars += chars;
        missingItems.push({
          lang,
          stage: item.stage,
          category: item.category,
          text: item.text,
          relPath: `audio/${lang}/${sha12(item.text)}.mp3`,
          billedCharsNormal: chars,
          billedCharsWithSlow: chars * 2,
          source: item.source,
        });
      }
    }

    // Sort priority: Stage 0 -> Stage 1 -> Stage 2 -> Stage 3 -> Stage 4, words before examples
    missingItems.sort((a, b) => a.stage - b.stage || a.category.localeCompare(b.category) || a.text.localeCompare(b.text));

    plan.summary[lang] = {
      uniqueTextsTotal: totalUnique,
      coveredUnique,
      missingUnique: missingItems.length,
      coveragePct: totalUnique ? Number(((coveredUnique / totalUnique) * 100).toFixed(1)) : 0,
      missingNormalChars,
      missingCharsWithSlowVariant: missingNormalChars * 2,
      estimatedDaysAt50kCap: Math.ceil((missingNormalChars * 2) / 50_000),
      byStage,
      byCategory,
    };
    plan.itemsToGenerate[lang] = missingItems;
  }

  return plan;
}

function isValidExistingMp3(absPath) {
  if (!fs.existsSync(absPath)) return false;
  try {
    const stat = fs.statSync(absPath);
    if (stat.size < 256) return false;
    const buf = fs.readFileSync(absPath);
    const info = inspectMp3Buffer(buf);
    return info.valid && info.durationSec >= 0.08;
  } catch {
    return false;
  }
}

async function synthToFile(MsEdgeTTS, OUTPUT_FORMAT, voice, text, absPath, retries = 4, force = false) {
  const srcCheck = validateSpokenSourceText(text, voice.startsWith('zh') ? 'zh' : voice.startsWith('ja') ? 'ja' : 'en');
  if (!srcCheck.ok) {
    throw new Error(`Blocked unsafe TTS source text (${srcCheck.errors.join(',')}): ${JSON.stringify(text)}`);
  }
  if (!force && isValidExistingMp3(absPath)) return false;
  fs.mkdirSync(path.dirname(absPath), { recursive: true });
  let lastErr;
  for (let attempt = 1; attempt <= retries; attempt++) {
    const tts = new MsEdgeTTS();
    const timer = setTimeout(() => {
      try { tts.close(); } catch {}
    }, 25_000);
    try {
      await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
      // YL-073: Luôn tra từ điển ép cách đọc ngữ cảnh (đa âm ZH / kanji đa cách đọc JA) trước khi tổng hợp
      const ttsLang = voice.startsWith('zh') ? 'zh' : voice.startsWith('ja') ? 'ja' : 'en';
      const { spokenText: overridden, matchedRule } = applyTtsReadingOverrides(text, ttsLang);
      // Với tiếng Nhật chứa dấu '/' ngăn cặp từ (vd: '右 / 左'), đọc ngắt '、' thay vì 'スラッシュ'
      const spokenText = ttsLang === 'ja' ? overridden.replace(/\s*\/\s*/g, '、') : overridden;
      const streamOpts = matchedRule?.rateOverride ? { rate: matchedRule.rateOverride } : undefined;
      const { audioStream } = streamOpts ? tts.toStream(spokenText, streamOpts) : tts.toStream(spokenText);
      const chunks = [];
      for await (const ch of audioStream) chunks.push(ch);
      const buf = Buffer.concat(chunks);
      if (buf.length < 256) throw new Error(`Empty/short audio (${buf.length} bytes)`);
      const mp3Info = inspectMp3Buffer(buf);
      if (!mp3Info.valid || mp3Info.durationSec < 0.08) {
        throw new Error(`Invalid MPEG buffer (valid=${mp3Info.valid}, dur=${mp3Info.durationSec}s)`);
      }
      const tmpPath = `${absPath}.${process.pid}.${attempt}.tmp`;
      fs.writeFileSync(tmpPath, buf);
      try {
        fs.renameSync(tmpPath, absPath);
      } catch {
        fs.writeFileSync(absPath, buf);
        try { fs.unlinkSync(tmpPath); } catch {}
      }
      return true;
    } catch (err) {
      lastErr = err;
      const jitter = Math.floor(Math.random() * 250);
      await new Promise((r) => setTimeout(r, 450 * attempt + jitter));
    } finally {
      clearTimeout(timer);
      try { tts.close(); } catch {}
    }
  }
  throw lastErr;
}

async function runPool(items, concurrency, worker) {
  let nextIdx = 0;
  let generated = 0;
  let skipped = 0;
  const failedItems = [];
  async function runner() {
    while (nextIdx < items.length) {
      const i = nextIdx++;
      const item = items[i];
      try {
        const created = await worker(item, i);
        if (created) generated++;
        else skipped++;
      } catch (err) {
        failedItems.push({ item, error: err?.message || String(err) });
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => runner()));
  return { generated, skipped, failed: failedItems.length, failedItems };
}

async function runZh(MsEdgeTTS, OUTPUT_FORMAT, root) {
  const pubDir = path.join(root, 'public');
  const voice = 'zh-CN-XiaoxiaoNeural';
  const jsonFiles = walkJsonFiles(path.join(root, 'content')).filter((p) => {
    const rel = path.relative(root, p).replace(/\\/g, '/');
    return !rel.startsWith('content/en/') && !rel.startsWith('content/ja/');
  });

  const zhExisting = new Map();
  const tasks = [];
  const modifiedFiles = new Map();

  for (const file of jsonFiles) {
    let parsed;
    try {
      parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
      continue;
    }
    const arr = Array.isArray(parsed) ? parsed : parsed.words || parsed.items || [];
    for (const w of arr) {
      if (!w || !w.hanzi) continue;
      if (w.audio && fs.existsSync(path.join(pubDir, w.audio))) {
        zhExisting.set(w.hanzi.trim(), w.audio);
      }
      if (Array.isArray(w.examples)) {
        for (const ex of w.examples) {
          if (!ex || !ex.hanzi) continue;
          const clean = ex.hanzi.trim();
          if (ex.audio && fs.existsSync(path.join(pubDir, ex.audio))) {
            zhExisting.set(clean, ex.audio);
          } else {
            const rel = `audio/teacher-${sha12(clean)}.mp3`;
            ex.audio = rel;
            modifiedFiles.set(file, parsed);
            tasks.push({ text: clean, rel, abs: path.join(pubDir, rel) });
          }
        }
      }
    }
  }

  const manifestPath = path.join(pubDir, 'audio', 'zh', 'manifest.json');
  const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : {};
  const extraZh = [...new Set([...extractFoundationSpeaks('zh', root), ...ONBOARDING_SAMPLES.zh])];
  for (const text of extraZh) {
    const existing = zhExisting.get(text);
    if (existing) {
      manifest[text] = existing;
    } else {
      const rel = `audio/zh/${sha12(text)}.mp3`;
      manifest[text] = rel;
      tasks.push({ text, rel, abs: path.join(pubDir, rel) });
    }
  }

  const uniqueTasks = [...new Map(tasks.map((t) => [t.abs, t])).values()];
  console.log(`[yubao-audio:zh] Cần sinh ${uniqueTasks.length} file MP3 mới (concurrency=${CONCURRENCY})...`);

  const { generated, failed } = await runPool(uniqueTasks, CONCURRENCY, async (t) => {
    return synthToFile(MsEdgeTTS, OUTPUT_FORMAT, voice, t.text, t.abs);
  });

  for (const [file, parsed] of modifiedFiles.entries()) {
    fs.writeFileSync(file, JSON.stringify(parsed, null, 2) + '\n', 'utf8');
  }
  fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  console.log(
    `[yubao-audio:zh] Xong! Sinh mới: ${generated}, lỗi: ${failed}, cập nhật ${modifiedFiles.size} file content JSON + manifest (${Object.keys(manifest).length} mục).`,
  );
}

function saveManifestAtomic(manifestPath, manifest) {
  const payload = JSON.stringify(manifest, null, 2) + '\n';
  const tmpPath = `${manifestPath}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, payload, 'utf8');
  try {
    fs.renameSync(tmpPath, manifestPath);
  } catch {
    fs.writeFileSync(manifestPath, payload, 'utf8');
    try { fs.unlinkSync(tmpPath); } catch {}
  }
}

async function runEnJa(
  MsEdgeTTS,
  OUTPUT_FORMAT,
  lang,
  coreOnly,
  forceShortJa = false,
  root = DEFAULT_ROOT,
  opts = {},
) {
  const pubDir = path.join(root, 'public');
  // Giữ ĐÚNG voice đã dùng cho toàn bộ tồn kho EN/JA hiện tại (không đổi voice)
  const defaultVoice = lang === 'en' ? 'en-US-AriaNeural' : 'ja-JP-NanamiNeural';
  const outDir = path.join(pubDir, 'audio', lang);
  fs.mkdirSync(outDir, { recursive: true });
  const manifestPath = path.join(outDir, 'manifest.json');
  const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : {};

  const batchSize = Math.max(1, Number(opts.batchSize || 500));
  const maxRounds = Math.max(1, Number(opts.maxRounds || 6));
  const concurrency = Math.max(1, Number(opts.concurrency || CONCURRENCY));
  const limit = opts.limit ? Math.max(1, Number(opts.limit)) : null;

  let pendingItems;
  if (forceShortJa) {
    const catalog = extractLangSpokenCatalog(lang, { root, coreOnly });
    const texts = [...new Set(catalog.map((c) => c.text))];
    pendingItems = texts
      .map((text) => {
        const rel = `audio/${lang}/${sha12(text)}.mp3`;
        const isShortJa = lang === 'ja' && /^[\u3040-\u30ff]{1,2}$/.test(text);
        const voice = isShortJa ? 'ja-JP-KeitaNeural' : defaultVoice;
        return { text, rel, abs: path.join(pubDir, rel), voice, force: isShortJa, stage: 0, category: 'short-kana' };
      })
      .filter((it) => it.force || !isValidExistingMp3(it.abs));
  } else {
    // Khớp 100% danh sách thiếu của plan DT2-039 (dedupe không phân biệt hoa/thường & bỏ dấu câu cuối theo langSpeech.ts)
    const plan = buildFreeTierGenerationPlan({ root });
    let planItems = plan.itemsToGenerate[lang] || [];
    if (coreOnly) planItems = planItems.filter((it) => it.stage <= 1);
    pendingItems = planItems.map((it) => {
      const isShortJa = lang === 'ja' && /^[\u3040-\u30ff]{1,2}$/.test(it.text);
      const voice = isShortJa ? 'ja-JP-KeitaNeural' : defaultVoice;
      return {
        text: it.text,
        rel: it.relPath,
        abs: path.join(pubDir, it.relPath),
        voice,
        force: false,
        stage: it.stage,
        category: it.category,
      };
    });
  }

  if (limit && pendingItems.length > limit) {
    pendingItems = pendingItems.slice(0, limit);
  }

  const totalBatches = Math.ceil(pendingItems.length / batchSize);
  console.log(
    `[yubao-audio:${lang}] Bắt đầu sinh ${pendingItems.length} mục thiếu | voice=${defaultVoice}` +
      (lang === 'ja' ? ' (kana 1-2: ja-JP-KeitaNeural)' : '') +
      ` | batches=${totalBatches} (size=${batchSize}) | concurrency=${concurrency}`,
  );

  let totalGenerated = 0;
  let totalReused = 0;
  const generatedLog = [];
  const permanentFailed = [];

  for (let b = 0; b < totalBatches; b++) {
    const start = b * batchSize;
    const batchItems = pendingItems.slice(start, start + batchSize);
    let queue = batchItems;
    let batchGen = 0;
    let batchReused = 0;
    let processedInBatch = 0;

    for (let round = 1; round <= maxRounds && queue.length > 0; round++) {
      const roundConcurrency = round === 1 ? concurrency : Math.max(2, Math.floor(concurrency / 2));
      if (round > 1) {
        const waitMs = Math.min(8000, 1500 * round);
        console.log(
          `[yubao-audio:${lang}] Đợt ${b + 1}/${totalBatches} — Thử lại vòng ${round}/${maxRounds} cho ${queue.length} mục lỗi (chờ ${waitMs}ms, concurrency=${roundConcurrency})...`,
        );
        await new Promise((r) => setTimeout(r, waitMs));
      }

      const { generated, skipped, failedItems } = await runPool(queue, roundConcurrency, async (t) => {
        const created = await synthToFile(MsEdgeTTS, OUTPUT_FORMAT, t.voice, t.text, t.abs, 4, t.force);
        manifest[t.text] = t.rel;
        generatedLog.push({
          lang,
          stage: t.stage,
          category: t.category,
          text: t.text,
          rel: t.rel,
          voice: t.voice,
          created,
        });
        processedInBatch++;
        if (processedInBatch % 25 === 0) {
          saveManifestAtomic(manifestPath, manifest);
        }
        return created;
      });

      batchGen += generated;
      batchReused += skipped;
      saveManifestAtomic(manifestPath, manifest);
      queue = failedItems.map((f) => f.item);
      if (round === maxRounds && failedItems.length > 0) {
        permanentFailed.push(...failedItems);
      }
    }

    totalGenerated += batchGen;
    totalReused += batchReused;
    console.log(
      `[yubao-audio:${lang}] Xong đợt ${b + 1}/${totalBatches} (${Math.min(start + batchSize, pendingItems.length)}/${pendingItems.length}): ` +
        `sinh mới=${batchGen}, tái dùng=${batchReused}, còn lỗi=${queue.length} | manifest=${Object.keys(manifest).length}`,
    );
  }

  saveManifestAtomic(manifestPath, manifest);
  if (opts.outGenerated) {
    const outPath = path.resolve(root, opts.outGenerated);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify({ lang, voice: defaultVoice, count: generatedLog.length, items: generatedLog }, null, 2) + '\n', 'utf8');
  }

  console.log(
    `[yubao-audio:${lang}] HOÀN TẤT! Sinh mới: ${totalGenerated}, tái dùng đĩa: ${totalReused}, lỗi còn lại: ${permanentFailed.length}, manifest: ${Object.keys(manifest).length} mục.`,
  );
  if (permanentFailed.length > 0) {
    console.error(`[yubao-audio:${lang}] Mẫu lỗi còn lại:`, permanentFailed.slice(0, 10).map((f) => ({ text: f.item.text, err: f.error })));
    process.exitCode = 2;
  }
}

function getArgValue(args, flag) {
  const idx = args.indexOf(flag);
  return idx !== -1 && args[idx + 1] && !args[idx + 1].startsWith('--') ? args[idx + 1] : null;
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--plan')) {
    const plan = buildFreeTierGenerationPlan({ root: DEFAULT_ROOT });
    const outArg = getArgValue(args, '--out');
    if (outArg) {
      const outPath = path.resolve(DEFAULT_ROOT, outArg);
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, JSON.stringify(plan, null, 2) + '\n', 'utf8');
      console.log(`[yubao-audio:plan] Đã xuất kế hoạch sinh EN/JA tại: ${outPath}`);
    }
    console.log(JSON.stringify(plan.summary, null, 2));
    return;
  }

  // YL-049: Kênh Edge TTS yêu cầu cờ tường minh `--allow-emergency-edge` (DT2-039 chạy theo lệnh chốt của user 09/12/2026).
  if (!args.includes('--allow-emergency-edge')) {
    console.error(
      '[yubao-audio] Kênh Edge TTS yêu cầu cờ tường minh `--allow-emergency-edge` (YL-049). ' +
        'Dùng `--plan` để xem danh sách file thiếu.',
    );
    process.exit(1);
  }

  const opts = {
    limit: getArgValue(args, '--limit'),
    batchSize: getArgValue(args, '--batch-size'),
    maxRounds: getArgValue(args, '--max-rounds'),
    concurrency: getArgValue(args, '--concurrency'),
    outGenerated: getArgValue(args, '--out-generated'),
  };

  const flagValues = new Set(Object.values(opts).filter(Boolean));
  const mode = args.find((a) => !a.startsWith('-') && !flagValues.has(a)) || 'zh';
  let MsEdgeTTS, OUTPUT_FORMAT;
  try {
    ({ MsEdgeTTS, OUTPUT_FORMAT } = await import('msedge-tts'));
  } catch {
    console.error('Cài đặt gói TTS trước: npm install -D msedge-tts');
    process.exit(1);
  }
  if (mode === 'zh') await runZh(MsEdgeTTS, OUTPUT_FORMAT, DEFAULT_ROOT);
  else if (mode === 'en-core') await runEnJa(MsEdgeTTS, OUTPUT_FORMAT, 'en', true, false, DEFAULT_ROOT, opts);
  else if (mode === 'ja-core') await runEnJa(MsEdgeTTS, OUTPUT_FORMAT, 'ja', true, false, DEFAULT_ROOT, opts);
  else if (mode === 'ja-singles') await runEnJa(MsEdgeTTS, OUTPUT_FORMAT, 'ja', true, true, DEFAULT_ROOT, opts);
  else if (mode === 'en') await runEnJa(MsEdgeTTS, OUTPUT_FORMAT, 'en', false, false, DEFAULT_ROOT, opts);
  else if (mode === 'ja') await runEnJa(MsEdgeTTS, OUTPUT_FORMAT, 'ja', false, false, DEFAULT_ROOT, opts);
  else {
    console.error('Mode hợp lệ: --plan | zh | en-core | ja-core | en | ja');
    process.exit(1);
  }
  // Khoá gốc YL-036: Tự động đồng bộ docs/build-profile.json & README.md ngay sau mọi đợt sinh/cập nhật audio
  execFileSync(process.execPath, [path.resolve(DEFAULT_ROOT, 'scripts/verify-build-profile.mjs'), '--sync'], {
    stdio: 'inherit',
  });
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
