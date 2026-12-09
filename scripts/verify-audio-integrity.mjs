#!/usr/bin/env node
/**
 * Cổng kiểm toàn vẹn kho âm thanh & đối chiếu manifest ↔ file ↔ tham chiếu (DT2-040 / YL-037 / DT2-013 / DT2-039 / YL-044).
 *
 * Kiểm bắt buộc (đỏ CI ngay nếu vi phạm):
 *   1. 0 tham chiếu audio gãy trong `content/` và `src/` và `manifest.json`.
 *   2. 0 file MP3 mồ côi trong `public/audio/` (file mới không có nội dung/manifest trỏ tới = ĐỎ CI).
 *   3. 0 mục manifest thừa / lỗi escape (`\`) / trỏ tới text không còn tồn tại trong ứng dụng.
 *   4. 0 file MP3 rỗng hoặc hỏng header MPEG.
 *   5. 0 mục có audio nhưng text đọc (`audioText` / `passageHanzi` không có `audioText` sạch) còn chứa `___`.
 *
 * Đồng thời xuất bảng độ phủ audio theo ngôn ngữ × chặng (DT2-039).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inspectMp3Buffer, validateSpokenSourceText } from './audio-qa-gate.mjs';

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
  const demand = { zh: new Set(), en: new Set(), ja: new Set() };
  const coverage = {
    en: { wordsTotal: 0, wordsCovered: 0, examplesTotal: 0, examplesCovered: 0 },
    ja: { wordsTotal: 0, wordsCovered: 0, examplesTotal: 0, examplesCovered: 0 },
    zh: { directRefs: 0 },
  };

  // 1. content/en & content/ja JSON
  for (const lang of ['en', 'ja']) {
    for (const f of walkFiles(path.join(root, 'content', lang)).filter((p) => p.endsWith('.json'))) {
      const raw = JSON.parse(fs.readFileSync(f, 'utf8'));
      const list = Array.isArray(raw) ? raw : raw.words || [];
      for (const w of list) {
        if (w.text) {
          addDemandText(demand[lang], w.text);
          coverage[lang].wordsTotal++;
        }
        addDemandText(demand[lang], w.reading);
        addDemandText(demand[lang], w.kana);
        if (w.example?.target) {
          addDemandText(demand[lang], w.example.target);
          coverage[lang].examplesTotal++;
        }
        if (Array.isArray(w.examples)) {
          for (const ex of w.examples) {
            if (ex?.target) {
              addDemandText(demand[lang], ex.target);
              coverage[lang].examplesTotal++;
            }
          }
        }
      }
    }
  }

  // 2. content/ ZH JSON (bỏ qua prereq-map.json vì chỉ chứa ID đồ thị tiên quyết, không có văn bản đọc)
  for (const f of walkFiles(path.join(root, 'content')).filter((p) => p.endsWith('.json'))) {
    const rel = path.relative(root, f).replace(/\\/g, '/');
    if (rel.startsWith('content/en/') || rel.startsWith('content/ja/') || rel === 'content/prereq-map.json') continue;
    const data = JSON.parse(fs.readFileSync(f, 'utf8'));
    const scan = (node) => {
      if (Array.isArray(node)) node.forEach(scan);
      else if (node && typeof node === 'object') {
        for (const k of ['hanzi', 'exampleHanzi', 'audioText', 'passageHanzi', 'sentenceHanzi', 'text', 'zh', 'titleHanzi']) {
          if (typeof node[k] === 'string') addDemandText(demand.zh, node[k]);
        }
        for (const v of Object.values(node)) scan(v);
      }
    };
    scan(data);
  }

  // 3. src/data/foundationCourse.ts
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

  // 4. src/data/lang/ files (handles both keyed fields & tuple strings cleanly)
  for (const [lang, files] of [
    ['en', ['src/data/lang/englishCourse.ts', 'src/data/lang/englishIpaData.ts']],
    ['ja', ['src/data/lang/japaneseCourse.ts', 'src/data/lang/japaneseKanaData.ts']],
  ]) {
    for (const rel of files) {
      const abs = path.join(root, rel);
      if (!fs.existsSync(abs)) continue;
      const body = fs.readFileSync(abs, 'utf8');
      for (const m of body.matchAll(/'([^'\\\r\n]*(?:\\.[^'\\\r\n]*)*)'|"([^"\\\r\n]*(?:\\.[^"\\\r\n]*)*)"/g)) {
        const val = (m[1] ?? m[2] ?? '').replace(/\\'/g, "'").replace(/\\"/g, '"');
        if (val && val !== 'line') addDemandText(demand[lang], val);
      }
    }
  }

  // 5. Active ZH & Onboarding screens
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

  return { demand, coverage };
}

/**
 * Full repository audio integrity audit.
 */
export function verifyAudioIntegrity(options = {}) {
  const root = options.root || DEFAULT_ROOT;
  const pubDir = path.join(root, 'public');
  const audioDir = path.join(pubDir, 'audio');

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

  function trackRef(relPath, source) {
    const norm = normalizeRelAudio(relPath);
    if (!norm) return;
    referenced.add(norm);
    if (!mp3Set.has(norm)) {
      brokenRefs.push({ audio: norm, source });
    }
  }

  // 1. Inspect every MP3 file header (tái dùng 1 buffer 4 KB thay vì cấp phát 8.383 buffer mới)
  const sharedHeadBuf = Buffer.allocUnsafe(4096);
  for (const rel of mp3Files) {
    const abs = path.join(pubDir, rel);
    const stat = fs.statSync(abs);
    if (stat.size < 200) {
      invalidMp3s.push({ audio: rel, reason: `TOO_SMALL:${stat.size}` });
      continue;
    }
    const fd = fs.openSync(abs, 'r');
    const readLen = Math.min(stat.size, 4096);
    fs.readSync(fd, sharedHeadBuf, 0, readLen, 0);
    fs.closeSync(fd);
    const info = inspectMp3Buffer(sharedHeadBuf.subarray(0, readLen));
    if (!info.valid) {
      invalidMp3s.push({ audio: rel, reason: info.reason });
    }
  }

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
          // Determine the actual spoken text associated with this audio item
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

  // 4. Audit zh/en/ja manifests against files AND active spoken demand
  const { demand, coverage } = collectSpokenDemand(root);
  const manifestStats = {};

  for (const lang of ['zh', 'en', 'ja']) {
    const mfPath = path.join(audioDir, lang, 'manifest.json');
    if (!fs.existsSync(mfPath)) continue;
    const mf = JSON.parse(fs.readFileSync(mfPath, 'utf8'));
    const entries = Object.entries(mf);
    manifestStats[lang] = entries.length;

    const mfLower = new Set();
    for (const [k, v] of entries) {
      trackRef(v, `public/audio/${lang}/manifest.json:${k}`);
      const clean = k.trim();
      const stripped = clean.replace(/[.!?。！？]+$/g, '').trim();
      mfLower.add(clean.toLowerCase());
      if (stripped) mfLower.add(stripped.toLowerCase());

      // Check broken key syntax (YL-044 / DT2-013)
      const keyCheck = validateSpokenSourceText(k, lang);
      if (!keyCheck.ok) {
        invalidManifestKeys.push({ lang, key: k, audio: v, errors: keyCheck.errors });
      }

      // Check manifest key still exists in active spoken demand (DT2-040)
      const hit =
        demand[lang].has(clean) ||
        demand[lang].has(clean.toLowerCase()) ||
        (stripped && (demand[lang].has(stripped) || demand[lang].has(stripped.toLowerCase())));
      if (!hit) {
        staleManifestEntries.push({ lang, key: k, audio: v });
      }
    }

    // Coverage census for EN/JA words.json (DT2-039 / DT2-051)
    if (lang === 'en' || lang === 'ja') {
      for (const f of walkFiles(path.join(root, 'content', lang)).filter((p) => p.endsWith('.json'))) {
        const raw = JSON.parse(fs.readFileSync(f, 'utf8'));
        const list = Array.isArray(raw) ? raw : raw.words || [];
        for (const w of list) {
          if (w.text) {
            const k = w.text.trim().toLowerCase();
            if (mfLower.has(k) || mfLower.has(k.replace(/[.!?。！？]+$/g, '').trim())) {
              coverage[lang].wordsCovered++;
            }
          }
          const exList = [...(w.example?.target ? [w.example.target] : []), ...(Array.isArray(w.examples) ? w.examples.map((e) => e?.target).filter(Boolean) : [])];
          for (const exText of exList) {
            const k = exText.trim().toLowerCase();
            if (mfLower.has(k) || mfLower.has(k.replace(/[.!?。！？]+$/g, '').trim())) {
              coverage[lang].examplesCovered++;
            }
          }
        }
      }
    }
  }

  // 5. Find orphan MP3 files
  const orphanFiles = mp3Files.filter((f) => !referenced.has(f)).sort();

  const ok =
    brokenRefs.length === 0 &&
    orphanFiles.length === 0 &&
    invalidMp3s.length === 0 &&
    invalidManifestKeys.length === 0 &&
    staleManifestEntries.length === 0 &&
    underscoreSpokenItems.length === 0;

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
      underscoreSpokenItemsCount: underscoreSpokenItems.length,
      coverage: {
        enWordsPct: coverage.en.wordsTotal ? Number(((coverage.en.wordsCovered / coverage.en.wordsTotal) * 100).toFixed(1)) : 0,
        enExamplesPct: coverage.en.examplesTotal ? Number(((coverage.en.examplesCovered / coverage.en.examplesTotal) * 100).toFixed(1)) : 0,
        jaWordsPct: coverage.ja.wordsTotal ? Number(((coverage.ja.wordsCovered / coverage.ja.wordsTotal) * 100).toFixed(1)) : 0,
        jaExamplesPct: coverage.ja.examplesTotal ? Number(((coverage.ja.examplesCovered / coverage.ja.examplesTotal) * 100).toFixed(1)) : 0,
        raw: coverage,
      },
    },
    brokenRefs,
    orphanFiles,
    invalidMp3s,
    invalidManifestKeys,
    staleManifestEntries,
    underscoreSpokenItems,
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const result = verifyAudioIntegrity();
  console.log('[qa:audio] Summary:', JSON.stringify(result.summary, null, 2));
  if (!result.ok) {
    if (result.brokenRefs.length) console.error('[qa:audio] Broken refs:', result.brokenRefs.slice(0, 20));
    if (result.orphanFiles.length) console.error('[qa:audio] Orphan files:', result.orphanFiles.slice(0, 20));
    if (result.invalidMp3s.length) console.error('[qa:audio] Invalid MP3s:', result.invalidMp3s.slice(0, 20));
    if (result.invalidManifestKeys.length) console.error('[qa:audio] Invalid manifest keys:', result.invalidManifestKeys);
    if (result.staleManifestEntries.length) console.error('[qa:audio] Stale manifest entries:', result.staleManifestEntries);
    if (result.underscoreSpokenItems.length) console.error('[qa:audio] Underscore spoken items:', result.underscoreSpokenItems);
    process.exit(1);
  }
  console.log('[qa:audio] PASS — 0 broken refs, 0 orphans, 0 stale/invalid manifest entries, 0 underscore spoken items.');
}
