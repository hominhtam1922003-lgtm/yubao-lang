/**
 * YL-048 — Chuẩn hoá tên riêng Latin trong nội dung ZH & lập danh sách audio cần sinh lại.
 *
 * Theo docs/audit/SPEC-YL-048-TEN-RIENG-LATIN-ZH.md:
 *  1. Đọc bảng quy ước scripts/data/zh-latin-policy.json (9 tên riêng SPEC + Hà -> chữ Hán + Pinyin tách âm tiết chuẩn YL-028).
 *  2. Quét toàn bộ file JSON tiếng Trung trong content/ (trừ en/, ja/, radicals.json, vi-traps.json, qa-content-baseline.json).
 *  3. Đổi tên riêng Latin sang chữ Hán trong các trường ZH (hanzi, audioText, npcHanzi, exampleHanzi, passageHanzi,
 *     sentenceHanzi, titleHanzi, expectedHanzi, tokens[].w), đồng bộ trường Pinyin tương ứng (pinyin, npcPinyin,
 *     examplePinyin, tokens[].pinyin), giữ nguyên bản dịch tiếng Việt (vi, meaningVi, title, subtitle).
 *  4. Xuất manifest đợt sinh lại docs/audit/yl-048-affected-audio.json (bao gồm cả 2 ca ngoại lệ kỹ thuật Wi-Fi, SSH
 *     và cả các file audioSlow / story / paragraph / dialogue / word example bị ảnh hưởng).
 *
 * Dùng:
 *   node scripts/fix-yl048-zh-latin.mjs --dry-run
 *   node scripts/fix-yl048-zh-latin.mjs --apply
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const POLICY = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/data/zh-latin-policy.json'), 'utf8'));
const NAME_ENTRIES = Object.entries(POLICY.properNameMap).sort((a, b) => b[0].length - a[0].length);

const ZH_TEXT_KEYS = new Set([
  'hanzi', 'audioText', 'npcHanzi', 'exampleHanzi', 'passageHanzi', 'sentenceHanzi', 'titleHanzi', 'expectedHanzi', 'w',
]);
const PINYIN_KEYS = new Set(['pinyin', 'npcPinyin', 'examplePinyin', 'pinyinPrompt']);
const AUDIO_KEYS = ['audio', 'audioSlow', 'npcAudio', 'exampleAudio'];

function replaceNamesInHanzi(str) {
  let out = String(str);
  for (const [latin, info] of NAME_ENTRIES) {
    const rx = new RegExp(`(?<![A-Za-zÀ-ỹ])${latin}(?![A-Za-zÀ-ỹ])`, 'g');
    out = out.replace(rx, info.hanzi);
  }
  return out;
}

function replaceNamesInPinyin(str) {
  let out = String(str);
  for (const [latin, info] of NAME_ENTRIES) {
    const rx = new RegExp(`(?<![A-Za-zÀ-ỹ])${latin}(?![A-Za-zÀ-ỹ])`, 'g');
    out = out.replace(rx, info.pinyin);
  }
  return out;
}

function walkJsonFiles(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walkJsonFiles(p, out);
    else if (e.name.endsWith('.json')) out.push(p);
  }
  return out;
}

function detectVoiceKind(audioRel) {
  const base = path.basename(audioRel);
  if (base.startsWith('slow-')) return { voice: 'zh-CN-XiaoxiaoNeural', rate: '-25%', kind: 'slow' };
  if (base.startsWith('male-')) return { voice: 'zh-CN-YunxiNeural', rate: '-5%', kind: 'male' };
  if (base.startsWith('female-')) return { voice: 'zh-CN-XiaoxiaoNeural', rate: '-5%', kind: 'female' };
  if (base.startsWith('story-')) return { voice: 'zh-CN-XiaoxiaoNeural', rate: '-5%', kind: 'story' };
  return { voice: 'zh-CN-XiaoxiaoNeural', rate: '-5%', kind: 'teacher' };
}

function extractNodeSpokenText(node) {
  if (typeof node.audioText === 'string' && node.audioText.trim()) return node.audioText.trim();
  if (typeof node.hanzi === 'string' && node.hanzi.trim()) return node.hanzi.trim();
  if (typeof node.npcHanzi === 'string' && node.npcHanzi.trim()) return node.npcHanzi.trim();
  if (typeof node.exampleHanzi === 'string' && node.exampleHanzi.trim()) return node.exampleHanzi.trim();
  if (typeof node.passageHanzi === 'string' && node.passageHanzi.trim()) return node.passageHanzi.trim();
  if (typeof node.sentenceHanzi === 'string' && node.sentenceHanzi.trim()) return node.sentenceHanzi.trim();
  if (Array.isArray(node.paragraphs)) {
    return node.paragraphs.map((p) => (typeof p === 'string' ? p : p.hanzi || '')).filter(Boolean).join('');
  }
  return '';
}

const applyMode = process.argv.includes('--apply');
const zhFiles = walkJsonFiles(path.join(ROOT, 'content')).filter((p) => {
  const rel = path.relative(ROOT, p).replace(/\\/g, '/');
  return !rel.startsWith('content/en/') && !rel.startsWith('content/ja/') && !rel.endsWith('radicals.json') && !rel.endsWith('vi-traps.json') && !rel.endsWith('qa-content-baseline.json');
});

const affectedAudioMap = new Map(); // audioPath -> { audio, spokenText, oldText, voice, rate, kind, sources: [] }
let filesChanged = 0;
let fieldsChanged = 0;

for (const abs of zhFiles) {
  const rel = path.relative(ROOT, abs).replace(/\\/g, '/');
  const raw = fs.readFileSync(abs, 'utf8');
  const data = JSON.parse(raw);
  let fileTouched = false;

  const visit = (node) => {
    if (Array.isArray(node)) {
      let anyChildChanged = false;
      for (const item of node) {
        if (visit(item)) anyChildChanged = true;
      }
      return anyChildChanged;
    }
    if (!node || typeof node !== 'object') return false;

    const oldSpoken = extractNodeSpokenText(node);
    let nodeChanged = false;

    // 1. Recurse children first (so whole-reading audio sees if any paragraph changed!)
    for (const [k, v] of Object.entries(node)) {
      if (v && typeof v === 'object') {
        if (visit(v)) nodeChanged = true;
      }
    }

    // 2. Transform direct string properties
    for (const [k, v] of Object.entries(node)) {
      if (typeof v !== 'string') continue;
      if (ZH_TEXT_KEYS.has(k)) {
        const next = replaceNamesInHanzi(v);
        if (next !== v) {
          node[k] = next;
          nodeChanged = true;
          fileTouched = true;
          fieldsChanged++;
          // If this is a reading token `{ w: "Yubao", pinyin: "" }`, also populate pinyin!
          if (k === 'w' && Object.prototype.hasOwnProperty.call(node, 'pinyin') && !node.pinyin) {
            const py = replaceNamesInPinyin(v);
            if (py !== v) node.pinyin = py;
          }
        }
      } else if (PINYIN_KEYS.has(k)) {
        const next = replaceNamesInPinyin(v);
        if (next !== v) {
          node[k] = next;
          nodeChanged = true;
          fileTouched = true;
          fieldsChanged++;
        }
      }
    }

    const newSpoken = extractNodeSpokenText(node);
    const isTechException = /Wi-?Fi|SSH/i.test(newSpoken);

    // 3. Record any attached audio paths if this node (or its paragraphs) changed OR is a Wi-Fi/SSH technical exception
    if ((nodeChanged && newSpoken && newSpoken !== oldSpoken) || isTechException) {
      for (const ak of AUDIO_KEYS) {
        const aPath = node[ak];
        if (typeof aPath !== 'string' || !aPath.endsWith('.mp3')) continue;
        // For npcAudio specifically use npcHanzi
        const textForAudio = ak === 'npcAudio' && node.npcHanzi ? node.npcHanzi : newSpoken;
        if (!textForAudio) continue;
        const meta = detectVoiceKind(aPath);
        if (!affectedAudioMap.has(aPath)) {
          affectedAudioMap.set(aPath, {
            audio: aPath,
            oldText: oldSpoken,
            spokenText: textForAudio,
            voice: meta.voice,
            rate: ak === 'audioSlow' ? '-25%' : meta.rate,
            kind: ak === 'audioSlow' ? 'slow' : meta.kind,
            isTechException,
            sources: [rel],
          });
        } else {
          const ex = affectedAudioMap.get(aPath);
          if (!ex.sources.includes(rel)) ex.sources.push(rel);
        }
      }
    }

    return nodeChanged;
  };

  visit(data);
  if (fileTouched) {
    filesChanged++;
    if (applyMode) {
      fs.writeFileSync(abs, JSON.stringify(data, null, 2) + '\n', 'utf8');
    }
  }
}

// Also update public/audio/zh/slow-manifest.json keys so slow variants match the migrated Hanzi text!
const slowManifestPath = path.join(ROOT, 'public/audio/zh/slow-manifest.json');
const slowManifest = JSON.parse(fs.readFileSync(slowManifestPath, 'utf8'));
const newSlowManifest = {};
let slowKeysMigrated = 0;
for (const [k, v] of Object.entries(slowManifest)) {
  const nextK = replaceNamesInHanzi(k);
  if (nextK !== k) {
    slowKeysMigrated++;
    if (!affectedAudioMap.has(v)) {
      affectedAudioMap.set(v, {
        audio: v,
        oldText: k,
        spokenText: nextK,
        voice: 'zh-CN-XiaoxiaoNeural',
        rate: '-25%',
        kind: 'slow',
        isTechException: false,
        sources: ['public/audio/zh/slow-manifest.json'],
      });
    }
  }
  newSlowManifest[nextK] = v;
}
if (applyMode && slowKeysMigrated > 0) {
  fs.writeFileSync(slowManifestPath, JSON.stringify(newSlowManifest, null, 2) + '\n', 'utf8');
}

const affectedList = [...affectedAudioMap.values()].sort((a, b) => a.audio.localeCompare(b.audio));
console.log(JSON.stringify({
  mode: applyMode ? 'APPLY' : 'DRY_RUN',
  filesChanged,
  fieldsChanged,
  slowKeysMigrated,
  affectedAudioCount: affectedList.length,
  byKind: affectedList.reduce((acc, x) => { acc[x.kind] = (acc[x.kind] || 0) + 1; return acc; }, {}),
}, null, 2));

if (applyMode) {
  fs.writeFileSync(
    path.join(ROOT, 'docs/audit/yl-048-affected-audio.json'),
    JSON.stringify({ ticket: 'YL-048', totalAffectedAudio: affectedList.length, items: affectedList }, null, 2) + '\n',
    'utf8',
  );
  console.log(`Wrote docs/audit/yl-048-affected-audio.json (${affectedList.length} MP3s to regenerate).`);
}
