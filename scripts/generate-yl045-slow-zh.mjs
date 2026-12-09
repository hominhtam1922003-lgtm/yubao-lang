/**
 * YL-045: Sinh bản chậm (tốc độ 0,75–0,80×, rate -25%, zh-CN-XiaoxiaoNeural) cho toàn bộ:
 *   1. Mọi câu ZH đọc quá nhanh (> 4,0 âm tiết/giây — bao gồm đủ 246+ câu & 37+ câu HSK 1).
 *   2. Mọi câu ZH có từ 11 âm tiết Hán trở lên chưa có bản chậm.
 * Gắn `audioSlow` trực tiếp vào `content/**\/*.json` và xuất `public/audio/zh/slow-manifest.json`.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { inspectMp3Buffer, validateSpokenSourceText } from './audio-qa-gate.mjs';
import { buildAudioSourceMap, countZhSyllables } from './build-audio-source-map.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUB = path.join(ROOT, 'public');
const VOICE = 'zh-CN-XiaoxiaoNeural';
const SLOW_RATE = '-25%';

function sha12(text) {
  return crypto.createHash('sha1').update(text).digest('hex').slice(0, 12);
}

function normRel(p) {
  return String(p || '').replace(/\\/g, '/').replace(/^\/+/, '');
}

function isValidMp3(absPath) {
  if (!fs.existsSync(absPath)) return false;
  try {
    const buf = fs.readFileSync(absPath);
    if (buf.length < 256) return false;
    const info = inspectMp3Buffer(buf);
    return info.valid && info.durationSec >= 0.2;
  } catch {
    return false;
  }
}

async function synthSlow(text, absPath, retries = 4) {
  const check = validateSpokenSourceText(text, 'zh');
  if (!check.ok) throw new Error(`Unsafe ZH text (${check.errors.join(',')}): ${text}`);
  if (isValidMp3(absPath)) return false;
  fs.mkdirSync(path.dirname(absPath), { recursive: true });
  let lastErr;
  for (let attempt = 1; attempt <= retries; attempt++) {
    const tts = new MsEdgeTTS();
    const timer = setTimeout(() => {
      try { tts.close(); } catch {}
    }, 25_000);
    try {
      await tts.setMetadata(VOICE, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
      const { audioStream } = tts.toStream(text, { rate: SLOW_RATE });
      const chunks = [];
      for await (const ch of audioStream) chunks.push(ch);
      const buf = Buffer.concat(chunks);
      const info = inspectMp3Buffer(buf);
      if (buf.length < 256 || !info.valid || info.durationSec < 0.2) {
        throw new Error(`Invalid MPEG buffer (${buf.length}B, dur=${info.durationSec}s)`);
      }
      const tmp = `${absPath}.${process.pid}.${attempt}.tmp`;
      fs.writeFileSync(tmp, buf);
      try {
        fs.renameSync(tmp, absPath);
      } catch {
        fs.writeFileSync(absPath, buf);
        try { fs.unlinkSync(tmp); } catch {}
      }
      return true;
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 450 * attempt + Math.floor(Math.random() * 250)));
    } finally {
      clearTimeout(timer);
      try { tts.close(); } catch {}
    }
  }
  throw lastErr;
}

async function runPool(items, concurrency, worker) {
  let idx = 0;
  let generated = 0;
  let skipped = 0;
  const failedItems = [];
  async function runner() {
    while (idx < items.length) {
      const i = idx++;
      const it = items[i];
      try {
        const created = await worker(it, i);
        if (created) generated++;
        else skipped++;
      } catch (err) {
        failedItems.push({ item: it, error: err?.message || String(err) });
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => runner()));
  return { generated, skipped, failedItems };
}

function walkJson(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walkJson(p, out);
    else if (e.name.endsWith('.json')) out.push(p);
  }
  return out;
}

async function main() {
  const srcMap = buildAudioSourceMap({ root: ROOT });
  const existingSlowByText = new Map();
  for (const [rel, meta] of Object.entries(srcMap.zhEntries)) {
    if (meta.variant === 'slow' && meta.text) {
      existingSlowByText.set(meta.text.trim(), rel);
    }
  }

  // Identify every ZH sentence needing a slow variant: rawSps > 4.0 OR syllables >= 11
  const neededByText = new Map();
  const fastCount = { total: 0, stage1: 0 };
  for (const [rel, meta] of Object.entries(srcMap.zhEntries)) {
    if (meta.variant !== 'normal' || !meta.text) continue;
    const kinds = meta.refs.map((r) => r.kind);
    if (kinds.includes('reading-full')) continue;
    const syl = countZhSyllables(meta.text);
    const absNormal = path.join(PUB, rel);
    if (!fs.existsSync(absNormal)) continue;
    const dur = inspectMp3Buffer(fs.readFileSync(absNormal)).durationSec;
    const rawSps = dur > 0.1 ? syl / dur : 0;
    const isFast = syl >= 5 && rawSps > 4.0;
    const isLong = syl >= 11;
    if (isFast) {
      fastCount.total++;
      if (meta.refs.some((r) => r.stage === 1)) fastCount.stage1++;
    }
    if (isFast || isLong) {
      const cleanText = meta.text.trim();
      const targetRel = existingSlowByText.get(cleanText) || `audio/slow-${sha12(cleanText)}.mp3`;
      if (!neededByText.has(cleanText)) {
        neededByText.set(cleanText, {
          text: cleanText,
          normalRel: rel,
          slowRel: targetRel,
          abs: path.join(PUB, targetRel),
          syl,
          rawSps: Number(rawSps.toFixed(2)),
          isFast,
          isLong,
        });
      }
    }
  }

  const allTargets = [...neededByText.values()];
  const toSynthesize = allTargets.filter((t) => !isValidMp3(t.abs));
  console.log(
    `[YL-045] Tổng mục ZH cần bản chậm (rawSps>4.0 [${fastCount.total}, S1=${fastCount.stage1}] ∪ ≥11 ât): ` +
      `${allTargets.length} | Đã có đĩa: ${allTargets.length - toSynthesize.length} | Cần sinh mới: ${toSynthesize.length}`,
  );

  const batchSize = 400;
  const totalBatches = Math.ceil(toSynthesize.length / batchSize);
  let totalGen = 0;
  let totalReuse = 0;
  const permFailed = [];

  for (let b = 0; b < totalBatches; b++) {
    let queue = toSynthesize.slice(b * batchSize, (b + 1) * batchSize);
    let bGen = 0;
    let bReuse = 0;
    for (let round = 1; round <= 6 && queue.length > 0; round++) {
      const conc = round === 1 ? 6 : 3;
      if (round > 1) {
        console.log(`[YL-045] Đợt ${b + 1}/${totalBatches} — Thử lại vòng ${round}/6 cho ${queue.length} mục...`);
        await new Promise((r) => setTimeout(r, 1500 * round));
      }
      const { generated, skipped, failedItems } = await runPool(queue, conc, (t) => synthSlow(t.text, t.abs));
      bGen += generated;
      bReuse += skipped;
      queue = failedItems.map((f) => f.item);
      if (round === 6 && failedItems.length > 0) permFailed.push(...failedItems);
    }
    totalGen += bGen;
    totalReuse += bReuse;
    console.log(
      `[YL-045] Xong đợt ${b + 1}/${totalBatches}: sinh mới=${bGen}, tái dùng=${bReuse}, còn lỗi=${queue.length}`,
    );
  }

  if (permFailed.length > 0) {
    console.error('[YL-045] Lỗi chưa sinh được:', permFailed.slice(0, 10));
    process.exit(2);
  }

  // Build full slow lookup map (existing + newly generated)
  const slowByText = new Map(existingSlowByText);
  for (const t of allTargets) {
    if (isValidMp3(t.abs)) slowByText.set(t.text, t.slowRel);
  }

  // Wire `audioSlow` into content/**/*.json wherever text is in slowByText and item has normal audio
  const zhJsonFiles = walkJson(path.join(ROOT, 'content')).filter((p) => {
    const rel = normRel(path.relative(ROOT, p));
    return !rel.startsWith('content/en/') && !rel.startsWith('content/ja/');
  });

  let wiredCount = 0;
  let updatedFiles = 0;

  function maybeWire(obj, text, field = 'audioSlow') {
    if (!obj || !text) return false;
    const clean = String(text).trim();
    const slowRel = slowByText.get(clean);
    if (!slowRel) return false;
    if (obj[field] === slowRel) return false;
    obj[field] = slowRel;
    wiredCount++;
    return true;
  }

  for (const absFile of zhJsonFiles) {
    const relFile = normRel(path.relative(ROOT, absFile));
    const data = JSON.parse(fs.readFileSync(absFile, 'utf8'));
    let dirty = false;

    if (relFile.endsWith('/words.json')) {
      const list = Array.isArray(data) ? data : data.words || [];
      for (const w of list) {
        for (const ex of w.examples || []) {
          if (ex.audio && maybeWire(ex, ex.hanzi)) dirty = true;
        }
      }
    } else if (relFile.endsWith('/readings.json')) {
      for (const r of data) {
        for (const p of r.paragraphs || []) {
          if (p.audio && maybeWire(p, p.hanzi)) dirty = true;
        }
      }
    } else if (relFile.endsWith('/lessons.json')) {
      for (const l of data) {
        for (const d of l.dialogue || []) if (d.audio && maybeWire(d, d.hanzi)) dirty = true;
        for (const t of l.listeningTracks || []) if (t.audio && maybeWire(t, t.hanzi)) dirty = true;
        for (const p of l.patterns || []) if (p.audio && maybeWire(p, p.exampleHanzi)) dirty = true;
        for (const rp of l.roleplay || []) {
          if (rp.npcAudio && maybeWire(rp, rp.npcHanzi, 'npcAudioSlow')) dirty = true;
          if (rp.replyAudio && maybeWire(rp, rp.expectedHanzi, 'replyAudioSlow')) dirty = true;
        }
        if (l.grammarSpotlight && Array.isArray(l.grammarSpotlight.examples)) {
          for (const ex of l.grammarSpotlight.examples) if (ex.audio && maybeWire(ex, ex.hanzi)) dirty = true;
        }
        for (const g of l.grammarNotes || []) {
          for (const ex of g.examples || []) if (ex.audio && maybeWire(ex, ex.hanzi)) dirty = true;
        }
        for (const arrKey of ['exercises', 'stageTestItems']) {
          for (const ex of l[arrKey] || []) {
            const spoken = ex.audioText || ex.passageHanzi || ex.sentenceHanzi || ex.hanzi || ex.answer || '';
            if (ex.audio && maybeWire(ex, spoken)) dirty = true;
          }
        }
      }
    }

    if (dirty) {
      fs.writeFileSync(absFile, JSON.stringify(data, null, 2) + '\n', 'utf8');
      updatedFiles++;
    }
  }

  // Write public/audio/zh/slow-manifest.json (sorted keys, 100% slow ZH pool)
  const sortedSlowManifest = Object.fromEntries(
    [...slowByText.entries()].sort((a, b) => a[0].localeCompare(b[0])),
  );
  const slowMfPath = path.join(PUB, 'audio', 'zh', 'slow-manifest.json');
  fs.mkdirSync(path.dirname(slowMfPath), { recursive: true });
  fs.writeFileSync(slowMfPath, JSON.stringify(sortedSlowManifest, null, 2) + '\n', 'utf8');

  console.log(
    `[YL-045] HOÀN TẤT! Sinh mới: ${totalGen}, tái dùng: ${totalReuse}, gắn audioSlow: ${wiredCount} mục trên ${updatedFiles} file JSON, slow-manifest: ${Object.keys(sortedSlowManifest).length} mục.`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
