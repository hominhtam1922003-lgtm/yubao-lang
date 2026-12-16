/**
 * Cổng kiểm toàn vẹn kho âm thanh & census độ phủ theo Ngôn ngữ × Chặng (DT2-039 / DT2-040 / YL-037 / DT2-013 / YL-044).
 *
 * Kiểm bắt buộc (đỏ CI ngay nếu vi phạm):
 *   1. 0 tham chiếu audio gãy trong `content/`, `src/` và `manifest.json`.
 *   2. 0 file MP3 mồ côi trong `public/audio/` (file mới không có nội dung/manifest trỏ tới = ĐỎ CI).
 *   3. 0 mục manifest thừa / lỗi escape (`\`) / trỏ tới text không còn tồn tại trong ứng dụng.
 *   4. 0 file MP3 rỗng hoặc hỏng header MPEG.
 *   5. 0 mục có audio nhưng text đọc (`audioText` / `passageHanzi` không có `audioText` sạch) còn chứa `___`.
 *   6. 100% phủ audio ZH trên toàn bộ chặng & track (words, examples, readings, paragraphs, dialogue, listeningTracks, patterns, roleplay, grammarSpotlight, listeningSteps).
 *
 * Đồng thời xuất bảng census độ phủ audio theo Ngôn ngữ × Chặng mỗi lần chạy QA (DT2-039 mục 3).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inspectMp3Buffer, validateSpokenSourceText } from './audio-qa-gate.mjs';
import { buildAudioSourceMap } from './build-audio-source-map.mjs';
import { extractFoundationSpeaks, extractLangSpokenCatalog, ONBOARDING_SAMPLES } from './generate-lang-audio.mjs';
import { verifyAllContentReadings } from './verify-content-readings.mjs';

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function walkFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(abs, out);
    else out.push(abs);
  }
  return out;
}

function normalizeRelAudio(rel) {
  return String(rel || '').replace(/^\/+/, '').replace(/\\/g, '/');
}

function addDemandText(set, raw) {
  if (!raw || typeof raw !== 'string') return;
  const clean = raw.trim();
  if (!clean) return;
  set.add(clean);
  set.add(clean.toLowerCase());
  const stripped = clean.replace(/[.!?。！？]+$/g, '').trim();
  if (stripped) {
    set.add(stripped);
    set.add(stripped.toLowerCase());
  }
}

/**
 * Collect all genuinely spoken text demand across `content/` and active `src/` modules.
 * Intentionally excludes `.test.ts` and disabled `vietPhoneticBridge.ts`.
 */
export function collectSpokenDemand(root = DEFAULT_ROOT) {
  const demand = { zh: new Set(), en: new Set(), ja: new Set(), vi: new Set() };

  for (const lang of ['en', 'ja']) {
    for (const item of extractLangSpokenCatalog(lang, { root, coreOnly: false })) {
      addDemandText(demand[lang], item.text);
    }
    // Also accept readings / kana / extra course literals referenced via manifest
    for (const f of walkFiles(path.join(root, 'content', lang)).filter((p) => p.endsWith('.json'))) {
      const raw = JSON.parse(fs.readFileSync(f, 'utf8'));
      const list = Array.isArray(raw) ? raw : raw.words || [];
      for (const w of list) {
        addDemandText(demand[lang], w.reading);
        addDemandText(demand[lang], w.kana);
      }
    }
    for (const rel of lang === 'en'
      ? ['src/data/lang/englishCourse.ts', 'src/data/lang/englishIpaData.ts']
      : ['src/data/lang/japaneseCourse.ts', 'src/data/lang/japaneseKanaData.ts', 'src/services/jaDurationDrill.ts']) {
      const abs = path.join(root, rel);
      if (!fs.existsSync(abs)) continue;
      const body = fs.readFileSync(abs, 'utf8');
      for (const m of body.matchAll(/'([^'\\\r\n]*(?:\\.[^'\\\r\n]*)*)'|"([^"\\\r\n]*(?:\\.[^"\\\r\n]*)*)"/g)) {
        const val = (m[1] ?? m[2] ?? '').replace(/\\'/g, "'").replace(/\\"/g, '"');
        if (val && val !== 'line') addDemandText(demand[lang], val);
      }
    }
  }

  // ZH content JSON
  for (const f of walkFiles(path.join(root, 'content')).filter((p) => p.endsWith('.json'))) {
    const rel = path.relative(root, f).replace(/\\/g, '/');
    if (rel.startsWith('content/en/') || rel.startsWith('content/ja/')) continue;
    const data = JSON.parse(fs.readFileSync(f, 'utf8'));
    const scan = (node) => {
      if (Array.isArray(node)) node.forEach(scan);
      else if (node && typeof node === 'object') {
        for (const k of ['hanzi', 'exampleHanzi', 'audioText', 'passageHanzi', 'sentenceHanzi', 'text', 'zh', 'titleHanzi', 'npcHanzi', 'expectedHanzi']) {
          if (typeof node[k] === 'string') addDemandText(demand.zh, node[k]);
        }
        for (const v of Object.values(node)) scan(v);
      }
    };
    scan(data);
  }

  // Foundation & active screens
  const fcPath = path.join(root, 'src', 'data', 'foundationCourse.ts');
  if (fs.existsSync(fcPath)) {
    const fc = fs.readFileSync(fcPath, 'utf8');
    const [zhPart, rest = ''] = fc.split('const JA_FOUNDATION');
    const [jaPart, enPart = ''] = rest.split('const EN_FOUNDATION');
    for (const [lang, block] of [['zh', zhPart], ['ja', jaPart], ['en', enPart]]) {
      for (const m of block.matchAll(/(?:speakText|symbol|display|word|example|text|value):\s*'([^'\\\r\n]*(?:\\.[^'\\\r\n]*)*)'/g)) {
        addDemandText(demand[lang], m[1].replace(/\\'/g, "'"));
      }
      for (const m of block.matchAll(/(?:speakText|symbol|display|word|example|text|value):\s*"([^"\\\r\n]*(?:\\.[^"\\\r\n]*)*)"/g)) {
        addDemandText(demand[lang], m[1].replace(/\\"/g, '"'));
      }
    }
  }

  for (const rel of [
    'src/screens/OnboardingScreen.ts',
    'src/services/duoSessionGenerator.ts',
    'src/screens/StoriesScreen.ts',
    'src/screens/RadioScreen.ts',
    'src/screens/PinyinLabScreen.ts',
  ]) {
    const abs = path.join(root, rel);
    if (!fs.existsSync(abs)) continue;
    const body = fs.readFileSync(abs, 'utf8');
    for (const m of body.matchAll(/'([^'\\\r\n]*(?:\\.[^'\\\r\n]*)*)'|"([^"\\\r\n]*(?:\\.[^"\\\r\n]*)*)"/g)) {
      const val = (m[1] ?? m[2] ?? '').replace(/\\'/g, "'").replace(/\\"/g, '"');
      if (!val) continue;
      if (rel === 'src/screens/OnboardingScreen.ts') {
        addDemandText(demand.zh, val);
        addDemandText(demand.en, val);
        addDemandText(demand.ja, val);
      } else {
        addDemandText(demand.zh, val);
      }
    }
  }

  // Vietnamese UI voice prompts (guide, feedback, reminders, praise)
  const viManifestTsPath = path.join(root, 'src', 'data', 'viUiAudioManifest.ts');
  if (fs.existsSync(viManifestTsPath)) {
    const body = fs.readFileSync(viManifestTsPath, 'utf8');
    for (const m of body.matchAll(/text:\s*"([^"\\\r\n]*(?:\\.[^"\\\r\n]*)*)"/g)) {
      addDemandText(demand.vi, m[1].replace(/\\"/g, '"'));
    }
    for (const m of body.matchAll(/text:\s*'([^'\\\r\n]*(?:\\.[^'\\\r\n]*)*)'/g)) {
      addDemandText(demand.vi, m[1].replace(/\\'/g, "'"));
    }
  }

  // Từ điển Trung-Việt (DictionaryScreen.ts) + các âm tiết Hán tự đơn trong SentenceToneBreakdown.ts
  const zhDictPath = path.join(root, 'public', 'data', 'zh-dictionary.json');
  if (fs.existsSync(zhDictPath)) {
    const dictData = JSON.parse(fs.readFileSync(zhDictPath, 'utf8'));
    for (const w of dictData.words || []) {
      if (typeof w?.h === 'string' && w.h.trim()) {
        addDemandText(demand.zh, w.h);
        for (const ch of Array.from(w.h.replace(/[^\u4e00-\u9fff]/g, ''))) {
          addDemandText(demand.zh, ch);
        }
      }
      if (Array.isArray(w?.ex)) {
        for (const ex of w.ex) {
          if (typeof ex?.h === 'string' && ex.h.trim()) {
            addDemandText(demand.zh, ex.h);
          }
        }
      }
    }
  }

  return demand;
}

/**
 * Build Language × Stage audio coverage census (DT2-039 mục 3).
 * Covers ZH (Stage 0 + main stages 1..4 + bct 1..4 + nang-cao 1..4), EN (Stage 0..4), JA (Stage 0..4).
 */
export function buildAudioCoverageCensus({ root = DEFAULT_ROOT, mp3Set } = {}) {
  const pubDir = path.join(root, 'public');
  const audioDir = path.join(pubDir, 'audio');
  const filesSet =
    mp3Set ||
    new Set(
      walkFiles(audioDir)
        .filter((p) => p.endsWith('.mp3'))
        .map((p) => normalizeRelAudio(path.relative(pubDir, p))),
    );

  const hasMp3 = (rel) => Boolean(rel && filesSet.has(normalizeRelAudio(rel)));
  const rows = [];
  const zhMissingItems = [];

  // ---- 1. ZH Stage 0 (Foundation + Onboarding via zh/manifest.json) ----
  const zhMfPath = path.join(audioDir, 'zh', 'manifest.json');
  const zhMf = fs.existsSync(zhMfPath) ? JSON.parse(fs.readFileSync(zhMfPath, 'utf8')) : {};
  const zhStage0Texts = [...new Set([...extractFoundationSpeaks('zh', root), ...ONBOARDING_SAMPLES.zh])];
  let zh0Covered = 0;
  for (const t of zhStage0Texts) {
    if (hasMp3(zhMf[t])) zh0Covered++;
    else zhMissingItems.push({ stage: 'stage-0', category: 'foundation', text: t });
  }
  rows.push({
    lang: 'ZH',
    stage: 'stage-0',
    covered: zh0Covered,
    total: zhStage0Texts.length,
    missing: zhStage0Texts.length - zh0Covered,
    coveragePct: zhStage0Texts.length ? Number(((zh0Covered / zhStage0Texts.length) * 100).toFixed(1)) : 100,
    breakdown: { foundationAndOnboarding: `${zh0Covered}/${zhStage0Texts.length}` },
  });

  // ---- 2. ZH Stages 1..4 (main + bct + nang-cao) ----
  const zhStageGroups = [
    { label: 'stage-1', dirs: ['content/stage-1'] },
    { label: 'stage-2', dirs: ['content/stage-2'] },
    { label: 'stage-3', dirs: ['content/stage-3'] },
    { label: 'stage-4', dirs: ['content/stage-4'] },
    { label: 'bct-s1..4', dirs: ['content/tracks/bct/stage-1', 'content/tracks/bct/stage-2', 'content/tracks/bct/stage-3', 'content/tracks/bct/stage-4'] },
    { label: 'nc-s1..4', dirs: ['content/tracks/nang-cao/stage-1', 'content/tracks/nang-cao/stage-2', 'content/tracks/nang-cao/stage-3', 'content/tracks/nang-cao/stage-4'] },
  ];

  for (const grp of zhStageGroups) {
    const c = {
      words: [0, 0],
      examples: [0, 0],
      readings: [0, 0],
      paragraphs: [0, 0],
      dialogue: [0, 0],
      listeningTracks: [0, 0],
      patterns: [0, 0],
      roleplay: [0, 0],
      grammarExamples: [0, 0],
      listeningSteps: [0, 0],
    };
    const count = (cat, ok, info) => {
      c[cat][1]++;
      if (ok) c[cat][0]++;
      else zhMissingItems.push({ stage: grp.label, category: cat, ...info });
    };

    for (const dirRel of grp.dirs) {
      const wordsFile = path.join(root, dirRel, 'words.json');
      if (fs.existsSync(wordsFile)) {
        const raw = JSON.parse(fs.readFileSync(wordsFile, 'utf8'));
        const list = Array.isArray(raw) ? raw : raw.words || [];
        for (const w of list) {
          count('words', hasMp3(w.audio), { id: w.id, text: w.hanzi });
          for (const ex of w.examples || []) {
            count('examples', hasMp3(ex.audio), { id: w.id, text: ex.hanzi });
          }
        }
      }

      const readingsFile = path.join(root, dirRel, 'readings.json');
      if (fs.existsSync(readingsFile)) {
        const arr = JSON.parse(fs.readFileSync(readingsFile, 'utf8'));
        for (const r of arr) {
          count('readings', hasMp3(r.audioFull), { id: r.id });
          (r.paragraphs || []).forEach((p, idx) => {
            const paraOk = hasMp3(p.audio) && hasMp3(r.audioSentences?.[idx] || p.audio);
            count('paragraphs', paraOk, { id: `${r.id}[${idx}]`, text: p.hanzi });
          });
        }
      }

      const lessonsFile = path.join(root, dirRel, 'lessons.json');
      if (fs.existsSync(lessonsFile)) {
        const arr = JSON.parse(fs.readFileSync(lessonsFile, 'utf8'));
        for (const l of arr) {
          for (const d of l.dialogue || []) count('dialogue', hasMp3(d.audio), { id: l.id, text: d.hanzi });
          for (const t of l.listeningTracks || []) count('listeningTracks', hasMp3(t.audio), { id: l.id, text: t.hanzi });
          for (const p of l.patterns || []) count('patterns', hasMp3(p.audio), { id: p.id, text: p.exampleHanzi });
          for (const rp of l.roleplay || []) {
            count('roleplay', hasMp3(rp.npcAudio) && hasMp3(rp.replyAudio), { id: l.id, text: rp.npcHanzi });
          }
          for (const ge of l.grammarSpotlight?.examples || []) {
            count('grammarExamples', hasMp3(ge.audio), { id: l.id, text: ge.hanzi });
          }
          for (const ex of l.exercises || []) {
            if ('audioText' in ex || ex.kind === 'dictation' || String(ex.kind).startsWith('listen-')) {
              count('listeningSteps', hasMp3(ex.audio), { id: ex.id, text: ex.audioText });
            }
          }
          for (const st of l.stageTestItems || []) {
            if ('audioText' in st || st.skill === 'nghe') {
              count('listeningSteps', hasMp3(st.audio), { id: st.id, text: st.audioText });
            }
          }
        }
      }
    }

    const covered = Object.values(c).reduce((s, [ok]) => s + ok, 0);
    const total = Object.values(c).reduce((s, [, tot]) => s + tot, 0);
    rows.push({
      lang: 'ZH',
      stage: grp.label,
      covered,
      total,
      missing: total - covered,
      coveragePct: total ? Number(((covered / total) * 100).toFixed(1)) : 100,
      breakdown: Object.fromEntries(Object.entries(c).map(([k, [ok, tot]]) => [k, `${ok}/${tot}`])),
    });
  }

  // ---- 3. EN & JA Stages 0..4 (tuple-aware catalog vs manifest.json) ----
  const enJaSummary = {};
  for (const lang of ['en', 'ja']) {
    const mfPath = path.join(audioDir, lang, 'manifest.json');
    const mf = fs.existsSync(mfPath) ? JSON.parse(fs.readFileSync(mfPath, 'utf8')) : {};
    const mfLower = new Set();
    for (const [k, v] of Object.entries(mf)) {
      if (!hasMp3(v)) continue;
      const clean = k.trim().toLowerCase();
      mfLower.add(clean);
      mfLower.add(clean.replace(/[.!?。！？]+$/g, '').trim());
    }

    const catalog = extractLangSpokenCatalog(lang, { root, coreOnly: false });
    const uniqueByStage = new Map();
    const seenGlobal = new Set();
    let globalCovered = 0;
    let globalTotal = 0;

    for (const item of catalog) {
      const lower = item.text.toLowerCase();
      if (seenGlobal.has(lower)) continue;
      seenGlobal.add(lower);

      const stripped = lower.replace(/[.!?。！？]+$/g, '').trim();
      const ok = mfLower.has(lower) || mfLower.has(stripped);
      globalTotal++;
      if (ok) globalCovered++;

      const stKey = `stage-${item.stage}`;
      if (!uniqueByStage.has(stKey)) {
        uniqueByStage.set(stKey, { covered: 0, total: 0, cats: {} });
      }
      const bucket = uniqueByStage.get(stKey);
      bucket.total++;
      if (ok) bucket.covered++;
      if (!bucket.cats[item.category]) bucket.cats[item.category] = [0, 0];
      bucket.cats[item.category][1]++;
      if (ok) bucket.cats[item.category][0]++;
    }

    for (const stNum of [0, 1, 2, 3, 4]) {
      const stKey = `stage-${stNum}`;
      const b = uniqueByStage.get(stKey) || { covered: 0, total: 0, cats: {} };
      rows.push({
        lang: lang.toUpperCase(),
        stage: stKey,
        covered: b.covered,
        total: b.total,
        missing: b.total - b.covered,
        coveragePct: b.total ? Number(((b.covered / b.total) * 100).toFixed(1)) : 0,
        breakdown: Object.fromEntries(Object.entries(b.cats).map(([k, [ok, tot]]) => [k, `${ok}/${tot}`])),
      });
    }

    enJaSummary[lang] = {
      covered: globalCovered,
      total: globalTotal,
      missing: globalTotal - globalCovered,
      coveragePct: globalTotal ? Number(((globalCovered / globalTotal) * 100).toFixed(1)) : 0,
    };
  }

  return {
    rows,
    zhMissingCount: zhMissingItems.length,
    zhMissingItems,
    en: enJaSummary.en,
    ja: enJaSummary.ja,
  };
}

/**
 * Format Language × Stage audio coverage census into a readable ASCII/Markdown table for QA logs.
 */
export function formatAudioCoverageTable(census) {
  const lines = [
    '| Lang | Stage     | Covered / Total | Coverage | Missing | Breakdown |',
    '|------|-----------|-----------------|----------|---------|-----------|',
  ];
  for (const r of census.rows) {
    const ratio = `${r.covered}/${r.total}`.padEnd(15);
    const pct = `${r.coveragePct.toFixed(1)}%`.padStart(6);
    const miss = String(r.missing).padStart(7);
    const bStr = Object.entries(r.breakdown)
      .map(([k, v]) => `${k}:${v}`)
      .join(' · ');
    lines.push(`| ${r.lang.padEnd(4)} | ${r.stage.padEnd(9)} | ${ratio} | ${pct}   | ${miss} | ${bStr} |`);
  }
  return lines.join('\n');
}

/**
 * Phân nhóm đường dẫn audio tương đối theo ngôn ngữ/thư mục (`zh` | `en` | `ja`)
 * để shard quét 100% header MP3 trong suite song song mà không nới trần timeout (DT2-040).
 */
export function classifyAudioBucket(relAudioPath) {
  const norm = normalizeRelAudio(relAudioPath);
  if (norm.startsWith('audio/en/')) return 'en';
  if (norm.startsWith('audio/ja/')) return 'ja';
  return 'zh';
}

/**
 * Quét 100% header MPEG + kích thước >= 200 byte cho một phân vùng (hoặc toàn bộ kho nếu `bucket` bỏ trống).
 * Tái sử dụng 1 buffer 4KB cố định + `fstatSync` để giảm số syscall NTFS trên Windows.
 */
export function inspectAudioHeaderFiles({ root = DEFAULT_ROOT, mp3Files = null, bucket = null } = {}) {
  const pubDir = path.join(root, 'public');
  const audioDir = path.join(pubDir, 'audio');
  const allFiles =
    Array.isArray(mp3Files)
      ? mp3Files
      : walkFiles(audioDir)
          .filter((p) => p.endsWith('.mp3'))
          .map((p) => normalizeRelAudio(path.relative(pubDir, p)));
  const targetFiles = bucket ? allFiles.filter((rel) => classifyAudioBucket(rel) === bucket) : allFiles;

  const invalidMp3s = [];
  const durationByRel = new Map();
  const sharedBuf = Buffer.allocUnsafe(4096);

  for (const rel of targetFiles) {
    const abs = path.join(pubDir, rel);
    let fd;
    try {
      fd = fs.openSync(abs, 'r');
      const size = fs.fstatSync(fd).size;
      if (size < 200) {
        invalidMp3s.push({ audio: rel, reason: `TOO_SMALL:${size}` });
        continue;
      }
      const bytesToRead = Math.min(size, sharedBuf.length);
      const readLen = fs.readSync(fd, sharedBuf, 0, bytesToRead, 0);
      const view = readLen === sharedBuf.length ? sharedBuf : sharedBuf.subarray(0, readLen);
      const info = inspectMp3Buffer(view);
      if (!info.valid) {
        invalidMp3s.push({ audio: rel, reason: info.reason });
      } else {
        const kbps = info.bitrateKbps || 48;
        durationByRel.set(rel, Number(((size * 8) / (kbps * 1000)).toFixed(3)));
      }
    } catch (err) {
      invalidMp3s.push({ audio: rel, reason: `IO_ERROR:${err instanceof Error ? err.message : String(err)}` });
    } finally {
      if (fd !== undefined) fs.closeSync(fd);
    }
  }

  return {
    bucket: bucket || 'all',
    totalDiskMp3s: allFiles.length,
    totalChecked: targetFiles.length,
    invalidMp3s,
    durationByRel,
  };
}

/**
 * Full repository audio integrity audit + Language × Stage coverage census.
 */
export function verifyAudioIntegrity(options = {}) {
  const root = options.root || DEFAULT_ROOT;
  const pubDir = path.join(root, 'public');
  const audioDir = path.join(pubDir, 'audio');
  const headerBuckets = Array.isArray(options.headerBuckets) ? new Set(options.headerBuckets) : null;

  const mp3Files = walkFiles(audioDir)
    .filter((p) => p.endsWith('.mp3'))
    .map((p) => normalizeRelAudio(path.relative(pubDir, p)));
  const mp3Set = new Set(mp3Files);

  const referenced = new Set();
  const brokenRefs = [];
  const invalidMp3s = [];
  const underscoreSpokenItems = [];
  const invalidManifestKeys = [];
  const staleManifestEntries = [];
  const manifestCollisions = [];
  const clipDurationAnomalies = [];
  const manifestFileToKeys = new Map();

  function trackRef(relPath, source) {
    const norm = normalizeRelAudio(relPath);
    if (!norm) return;
    referenced.add(norm);
    if (!mp3Set.has(norm)) {
      brokenRefs.push({ audio: norm, source });
    }
  }

  // 1. Inspect MP3 file headers (100% mặc định khi chạy CLI `qa:audio`, hoặc lọc theo `headerBuckets` khi shard song song)
  const filesToInspectHeaders = headerBuckets
    ? mp3Files.filter((rel) => headerBuckets.has(classifyAudioBucket(rel)))
    : mp3Files;
  const headerScan = inspectAudioHeaderFiles({ root, mp3Files: filesToInspectHeaders });
  invalidMp3s.push(...headerScan.invalidMp3s);
  const mp3DurationByRel = headerScan.durationByRel;

  // 2. Scan content/**/*.json for direct audio refs & DT2-013 underscore spoken-text bugs
  for (const f of walkFiles(path.join(root, 'content')).filter((p) => p.endsWith('.json'))) {
    const relFile = path.relative(root, f).replace(/\\/g, '/');
    const txt = fs.readFileSync(f, 'utf8');
    for (const m of txt.matchAll(/audio\/[A-Za-z0-9_\/.-]+\.mp3/g)) {
      trackRef(m[0], relFile);
    }

    let data;
    try {
      data = JSON.parse(txt);
    } catch {
      continue;
    }

    const scan = (node, p) => {
      if (Array.isArray(node)) {
        node.forEach((v, i) => scan(v, `${p}[${i}]`));
      } else if (node && typeof node === 'object') {
        if ((node.audio || node.audioSlow) && !p.includes('.patterns[')) {
          const spoken =
            typeof node.audioText === 'string' && node.audioText.trim()
              ? node.audioText
              : typeof node.passageHanzi === 'string' && node.passageHanzi.trim()
                ? node.passageHanzi
                : typeof node.hanzi === 'string' && node.hanzi.trim()
                  ? node.hanzi
                  : null;
          if (spoken) {
            const check = validateSpokenSourceText(spoken, 'zh');
            if (!check.ok && check.errors.includes('CONTAINS_BLANK_UNDERSCORES')) {
              underscoreSpokenItems.push({
                file: relFile,
                path: p,
                id: node.id || null,
                audio: node.audio || node.audioSlow,
                spoken,
              });
            }
          }
        }
        for (const [k, v] of Object.entries(node)) scan(v, `${p}.${k}`);
      }
    };
    scan(data, '');
  }

  // 3. Scan src/, scripts/, workers/ for direct audio refs (excluding tests)
  for (const dir of ['src', 'scripts', 'workers']) {
    for (const f of walkFiles(path.join(root, dir))) {
      if (f.includes('.test.')) continue;
      const relFile = path.relative(root, f).replace(/\\/g, '/');
      const txt = fs.readFileSync(f, 'utf8');
      for (const m of txt.matchAll(/audio\/[A-Za-z0-9_\/.-]+\.mp3/g)) {
        trackRef(m[0], relFile);
      }
    }
  }

  // 4. Audit zh/en/ja/vi manifests against files AND active spoken demand
  const demand = collectSpokenDemand(root);
  const manifestStats = {};

  for (const lang of ['zh', 'en', 'ja', 'vi']) {
    const mfPath = path.join(audioDir, lang, 'manifest.json');
    if (!fs.existsSync(mfPath)) continue;
    const mf = JSON.parse(fs.readFileSync(mfPath, 'utf8'));
    const entries = Object.entries(mf);
    manifestStats[lang] = entries.length;

    for (const [k, v] of entries) {
      trackRef(v, `public/audio/${lang}/manifest.json:${k}`);
      const normRel = normalizeRelAudio(v);
      if (normRel) {
        if (!manifestFileToKeys.has(normRel)) manifestFileToKeys.set(normRel, []);
        manifestFileToKeys.get(normRel).push({ scope: lang, key: k });
      }
      const clean = k.trim();
      const stripped = clean.replace(/[.!?。！？]+$/g, '').trim();

      const keyCheck = validateSpokenSourceText(k, lang, {
        // Legacy UI onboarding brand samplePhrase owned by Tab B (OnboardingScreen.ts:46); its MP3 speaks 玉宝
        latinExceptions: lang === 'zh' && clean === '你好！欢迎来到 Yubao。' ? ['Yubao'] : [],
      });
      if (!keyCheck.ok) {
        invalidManifestKeys.push({ lang, key: k, audio: v, errors: keyCheck.errors });
      }

      const hit =
        demand[lang].has(clean) ||
        demand[lang].has(clean.toLowerCase()) ||
        (stripped && (demand[lang].has(stripped) || demand[lang].has(stripped.toLowerCase())));
      if (!hit) {
        staleManifestEntries.push({ lang, key: k, audio: v });
      }
    }
  }

  // 4b. Audit ZH slow-manifest.json (YL-045)
  const slowMfPath = path.join(audioDir, 'zh', 'slow-manifest.json');
  const zhSlowManifest = fs.existsSync(slowMfPath) ? JSON.parse(fs.readFileSync(slowMfPath, 'utf8')) : {};
  if (fs.existsSync(slowMfPath)) {
    const slowEntries = Object.entries(zhSlowManifest);
    manifestStats.zhSlow = slowEntries.length;
    for (const [k, v] of slowEntries) {
      trackRef(v, `public/audio/zh/slow-manifest.json:${k}`);
      const normRel = normalizeRelAudio(v);
      if (normRel) {
        if (!manifestFileToKeys.has(normRel)) manifestFileToKeys.set(normRel, []);
        manifestFileToKeys.get(normRel).push({ scope: 'zhSlow', key: k });
      }
      const clean = k.trim();
      const stripped = clean.replace(/[.!?。！？]+$/g, '').trim();
      const keyCheck = validateSpokenSourceText(k, 'zh');
      if (!keyCheck.ok) {
        invalidManifestKeys.push({ lang: 'zh-slow', key: k, audio: v, errors: keyCheck.errors });
      }
      const hit = demand.zh.has(clean) || (stripped && demand.zh.has(stripped));
      if (!hit) {
        staleManifestEntries.push({ lang: 'zh-slow', key: k, audio: v });
      }
    }
  }

  // 4c. Anti-Clip-Bleed Gate: 0 manifest collisions (no 2 texts sharing 1 MP3) + 0 extreme duration anomalies
  for (const [rel, owners] of manifestFileToKeys.entries()) {
    if (owners.length > 1) {
      manifestCollisions.push({ audio: rel, owners });
    }
    const dur = mp3DurationByRel.get(rel);
    if (typeof dur === 'number') {
      const { scope, key } = owners[0];
      let maxOk;
      if (scope === 'zh' || scope === 'zhSlow') {
        const n = (String(key).match(/[\u4e00-\u9fff]/g) || []).length;
        maxOk = Math.max(3.0, n * (scope === 'zhSlow' || rel.includes('slow-') ? 0.95 : 0.65) + 2.0);
      } else if (scope === 'ja') {
        const n = String(key).replace(/[\s。、！？?!.,「」『』（）()・]/g, '').length;
        maxOk = Math.max(2.8, n * 0.45 + 2.0);
      } else if (scope === 'vi') {
        const n = Math.max(1, (String(key).match(/[\p{L}\p{N}]+/gu) || []).length);
        maxOk = Math.max(3.5, n * 0.65 + 2.5);
      } else {
        const n = Math.max(1, (String(key).match(/[A-Za-z0-9']+/g) || []).length);
        maxOk = Math.max(2.8, n * 0.85 + 2.0);
      }
      if (dur < 0.12 || dur > maxOk) {
        clipDurationAnomalies.push({
          scope,
          audio: rel,
          text: key,
          durSec: dur,
          maxOkSec: Number(maxOk.toFixed(2)),
          issue: dur < 0.12 ? 'TOO_SHORT' : 'TOO_LONG_BLEED_SUSPECT',
        });
      }
    }
  }

  // 5. Find orphan MP3 files
  const orphanFiles = mp3Files.filter((f) => !referenced.has(f)).sort();

  // 6. Language × Stage coverage census (DT2-039 mục 3)
  const enforceZhFullCoverage = options.enforceZhFullCoverage ?? fs.existsSync(path.join(root, 'content/stage-1/readings.json'));
  const census = buildAudioCoverageCensus({ root, mp3Set });

  // 7. YL-045 Speaking-rate & mandatory slow-variant gate (ZH sentences > 4.0 syl/s OR >= 11 syllables)
  const yl045Violations = [];
  if (enforceZhFullCoverage) {
    const checkedNormalRel = new Set();
    for (const f of walkFiles(path.join(root, 'content')).filter((p) => p.endsWith('.json'))) {
      const relFile = path.relative(root, f).replace(/\\/g, '/');
      if (relFile.startsWith('content/en/') || relFile.startsWith('content/ja/')) continue;
      const data = JSON.parse(fs.readFileSync(f, 'utf8'));
      const checkZhSentence = (text, normalRel, slowRel, id) => {
        if (!text || !normalRel) return;
        const norm = normalizeRelAudio(normalRel);
        if (checkedNormalRel.has(norm)) return;
        checkedNormalRel.add(norm);
        const syl = (String(text).match(/[\u4e00-\u9fff]/g) || []).length;
        const dur = mp3DurationByRel.get(norm) || 0;
        if (dur <= 0.1) return;
        const rawSps = syl / dur;
        const isFast = syl >= 5 && rawSps > 4.0;
        const isLong = syl >= 11;
        if (!isFast && !isLong) return;

        const resolvedSlow = normalizeRelAudio(slowRel || zhSlowManifest[String(text).trim()] || '');
        if (!resolvedSlow || !mp3Set.has(resolvedSlow)) {
          yl045Violations.push({ id, file: norm, reason: isFast ? 'FAST_ZH_MISSING_SLOW' : 'LONG_ZH_GTE11_MISSING_SLOW', syl, rawSps: Number(rawSps.toFixed(2)) });
          return;
        }
        const slowDur = mp3DurationByRel.get(resolvedSlow) || 0;
        const slowSps = slowDur > 0.1 ? syl / slowDur : 99;
        if (slowDur < dur * 1.12 || slowSps > 4.0) {
          yl045Violations.push({
            id,
            file: norm,
            slowFile: resolvedSlow,
            reason: 'SLOW_VARIANT_TOO_FAST',
            syl,
            normalSps: Number(rawSps.toFixed(2)),
            slowSps: Number(slowSps.toFixed(2)),
            ratio: Number((slowDur / dur).toFixed(2)),
          });
        }
      };

      if (relFile.endsWith('/words.json')) {
        const list = Array.isArray(data) ? data : data.words || [];
        for (const w of list) {
          for (const ex of w.examples || []) checkZhSentence(ex.hanzi, ex.audio, ex.audioSlow, w.id);
        }
      } else if (relFile.endsWith('/readings.json')) {
        for (const r of data) {
          for (const p of r.paragraphs || []) checkZhSentence(p.hanzi, p.audio, p.audioSlow, r.id);
        }
      } else if (relFile.endsWith('/lessons.json')) {
        for (const l of data) {
          for (const d of l.dialogue || []) checkZhSentence(d.hanzi, d.audio, d.audioSlow, l.id);
          for (const t of l.listeningTracks || []) checkZhSentence(t.hanzi, t.audio, t.audioSlow, t.id);
          for (const p of l.patterns || []) checkZhSentence(p.exampleHanzi, p.audio, p.audioSlow, p.id);
          for (const rp of l.roleplay || []) {
            checkZhSentence(rp.npcHanzi, rp.npcAudio, rp.npcAudioSlow, l.id);
            checkZhSentence(rp.expectedHanzi, rp.replyAudio, rp.replyAudioSlow, l.id);
          }
          for (const ex of l.grammarSpotlight?.examples || []) checkZhSentence(ex.hanzi, ex.audio, ex.audioSlow, l.id);
          for (const g of l.grammarNotes || []) {
            for (const ex of g.examples || []) checkZhSentence(ex.hanzi, ex.audio, ex.audioSlow, l.id);
          }
          for (const arrKey of ['exercises', 'stageTestItems']) {
            for (const ex of l[arrKey] || []) {
              const spoken = ex.audioText || ex.passageHanzi || ex.sentenceHanzi || ex.hanzi || ex.answer || '';
              checkZhSentence(spoken, ex.audio, ex.audioSlow, ex.id);
            }
          }
        }
      }
    }
  }

  // 8. YL-067 Loudness consistency report verification (when present in full repo)
  const loudnessReportPath = path.join(root, 'docs', 'audit', 'yl-067-loudness-report.json');
  let loudnessSummary = null;
  let loudnessViolationsCount = 0;
  if (enforceZhFullCoverage && fs.existsSync(loudnessReportPath)) {
    const lr = JSON.parse(fs.readFileSync(loudnessReportPath, 'utf8'));
    loudnessViolationsCount = Number(lr?.after?.violations_count ?? 0) + Number(lr?.errors_count ?? 0);
    if (Number(lr?.total_files) !== mp3Files.length) {
      loudnessViolationsCount += Math.abs(mp3Files.length - Number(lr?.total_files || 0));
    }
    loudnessSummary = {
      totalAudited: lr?.total_files ?? 0,
      normalizedFiles: lr?.normalized_files ?? 0,
      afterMedianRmsDbfs: lr?.after?.active_rms_dbfs?.all?.median ?? null,
      afterSpreadP95P05Db: lr?.after?.active_rms_dbfs?.all?.spread_p95_p05 ?? null,
      violationsCount: loudnessViolationsCount,
    };
  }

  // 9. Tab C Reading / Phonetics / OpenCC Simplified / TTS Overrides gate (DT2-017 · YL-028 · YL-029 · DT2-030 · YL-073)
  const contentReadings = enforceZhFullCoverage ? verifyAllContentReadings({ root }) : { ok: true };

  // 10. YL-038 Audio Source Map gate: 100% file MP3 trên đĩa phải ánh xạ được về câu gốc + ngôn ngữ (0 unmapped, 0 emptyText)
  const checkSourceMap = options.enforceSourceMap ?? enforceZhFullCoverage;
  const sourceMap = checkSourceMap ? buildAudioSourceMap({ root }) : null;
  const sourceMapOk = !sourceMap || (sourceMap.summary.unmappedCount === 0 && sourceMap.summary.emptyTextCount === 0);

  const ok =
    brokenRefs.length === 0 &&
    orphanFiles.length === 0 &&
    invalidMp3s.length === 0 &&
    invalidManifestKeys.length === 0 &&
    staleManifestEntries.length === 0 &&
    manifestCollisions.length === 0 &&
    clipDurationAnomalies.length === 0 &&
    underscoreSpokenItems.length === 0 &&
    sourceMapOk &&
    (!enforceZhFullCoverage ||
      (census.zhMissingCount === 0 && yl045Violations.length === 0 && loudnessViolationsCount === 0 && contentReadings.ok));

  return {
    ok,
    summary: {
      totalMp3Files: mp3Files.length,
      referencedMp3Files: referenced.size,
      manifestStats,
      brokenRefsCount: brokenRefs.length,
      orphanFilesCount: orphanFiles.length,
      invalidMp3sCount: invalidMp3s.length,
      invalidManifestKeysCount: invalidManifestKeys.length,
      staleManifestEntriesCount: staleManifestEntries.length,
      manifestCollisionsCount: manifestCollisions.length,
      clipDurationAnomaliesCount: clipDurationAnomalies.length,
      underscoreSpokenItemsCount: underscoreSpokenItems.length,
      zhMissingItemsCount: census.zhMissingCount,
      yl045ViolationsCount: yl045Violations.length,
      loudnessSummary,
      contentReadingsOk: contentReadings.ok,
      sourceMapSummary: sourceMap ? sourceMap.summary : null,
      coverageByLang: {
        en: census.en,
        ja: census.ja,
      },
    },
    census,
    contentReadings,
    sourceMapSummary: sourceMap ? sourceMap.summary : null,
    unmappedAudioFiles: sourceMap ? sourceMap.unmappedFiles : [],
    emptyTextAudioFiles: sourceMap ? sourceMap.emptyTextFiles : [],
    brokenRefs,
    orphanFiles,
    invalidMp3s,
    invalidManifestKeys,
    staleManifestEntries,
    manifestCollisions,
    clipDurationAnomalies,
    underscoreSpokenItems,
    yl045Violations,
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const result = verifyAudioIntegrity();
  console.log('[qa:audio] Summary:', JSON.stringify(result.summary, null, 2));
  console.log('\n[qa:audio] BẢNG ĐỘ PHỦ AUDIO THEO NGÔN NGỮ × CHẶNG (DT2-039):');
  console.log(formatAudioCoverageTable(result.census));
  console.log('');
  if (!result.ok) {
    if (result.brokenRefs.length) console.error('[qa:audio] Broken refs:', result.brokenRefs.slice(0, 20));
    if (result.orphanFiles.length) console.error('[qa:audio] Orphan files:', result.orphanFiles.slice(0, 20));
    if (result.invalidMp3s.length) console.error('[qa:audio] Invalid MP3s:', result.invalidMp3s.slice(0, 20));
    if (result.invalidManifestKeys.length) console.error('[qa:audio] Invalid manifest keys:', result.invalidManifestKeys);
    if (result.staleManifestEntries.length) console.error('[qa:audio] Stale manifest entries:', result.staleManifestEntries);
    if (result.manifestCollisions?.length) console.error('[qa:audio] Anti-clip-bleed manifest collisions:', result.manifestCollisions.slice(0, 20));
    if (result.clipDurationAnomalies?.length) console.error('[qa:audio] Anti-clip-bleed duration anomalies:', result.clipDurationAnomalies.slice(0, 20));
    if (result.underscoreSpokenItems.length) console.error('[qa:audio] Underscore spoken items:', result.underscoreSpokenItems);
    if (result.census.zhMissingCount) console.error('[qa:audio] ZH missing audio items:', result.census.zhMissingItems.slice(0, 20));
    if (result.yl045Violations?.length) console.error('[qa:audio] YL-045 fast/long ZH missing valid slow:', result.yl045Violations.slice(0, 20));
    if (result.summary.loudnessSummary?.violationsCount) console.error('[qa:audio] YL-067 loudness violations:', result.summary.loudnessSummary);
    if (result.unmappedAudioFiles?.length) console.error('[qa:audio] YL-038 unmapped MP3s:', result.unmappedAudioFiles.slice(0, 20));
    if (result.emptyTextAudioFiles?.length) console.error('[qa:audio] YL-038 empty-text MP3s:', result.emptyTextAudioFiles.slice(0, 20));
    process.exit(1);
  }
  console.log('[qa:audio] PASS — 0 broken refs, 0 orphans, 0 stale/invalid manifest entries, 0 underscore spoken items, 100% ZH coverage, 0 YL-045 speed violations.');
}
