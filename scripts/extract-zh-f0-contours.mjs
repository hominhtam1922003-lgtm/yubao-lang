#!/usr/bin/env node
/**
 * Trích xuất contour F0 mẫu offline cho Stage 1–4 ZH (`YL-143` / `SPEC-THANH-DIEU.md` Mục 3.2):
 * - Quét toàn bộ từ đơn, từ ghép và câu ví dụ ngắn (<= 6 chữ Hán) trong `content/stage-{1..4}/words.json`.
 * - Giải mã MP3 -> PCM 16 kHz bằng ffmpeg, chạy thuật toán YIN (32ms window, 10ms hop, 75–500 Hz,
 *   CMNDF 0.18 + nội suy parabol + lọc trung vị 5 frame + chuẩn hoá semitone theo medianHz,
 *   giữ nguyên `null` ở các đoạn vô thanh) khớp 1–1 với `src/services/toneF0Core.ts`.
 * - Xuất 4 manifest nhẹ tại `public/audio/zh/f0-contours-s{1..4}.json` khớp `ReferenceF0ManifestEntry`.
 * - Chế độ `--verify`: cổng kiểm toàn vẹn manifest (khớp schema, 100% file tồn tại, 0 thiếu mục).
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_ROOT = path.resolve(__dirname, '..');

const SAMPLE_RATE = 16_000;
const WIN_SAMPLES = Math.round(0.032 * SAMPLE_RATE); // 512
const HOP_SAMPLES = Math.round(0.010 * SAMPLE_RATE); // 160
const MIN_HZ = 75;
const MAX_HZ = 500;
const YIN_THRESHOLD = 0.18;

function resolveFfmpegBin() {
  if (process.env.FFMPEG_BIN && fs.existsSync(process.env.FFMPEG_BIN)) {
    return process.env.FFMPEG_BIN;
  }
  return 'ffmpeg';
}

function countHanzi(str) {
  return (String(str || '').match(/[\u4e00-\u9fff]/g) || []).length;
}

function median(arr) {
  if (arr.length === 0) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? (s[m - 1] + s[m]) / 2 : s[m];
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function frameRms(pcm, start, len) {
  const end = Math.min(pcm.length, start + len);
  const n = Math.max(1, end - start);
  let sum = 0;
  for (let i = start; i < end; i += 1) {
    const v = pcm[i];
    sum += v * v;
  }
  return Math.sqrt(sum / n);
}

function estimateYinF0(pcm, start, winLen) {
  const half = Math.floor(winLen / 2);
  const minTau = Math.max(2, Math.floor(SAMPLE_RATE / MAX_HZ));
  const maxTau = Math.min(half - 1, Math.floor(SAMPLE_RATE / MIN_HZ));
  if (maxTau <= minTau || start + winLen > pcm.length) return 0;

  const diff = new Float32Array(maxTau + 1);
  for (let tau = 1; tau <= maxTau; tau += 1) {
    let s = 0;
    for (let j = 0; j < half; j += 1) {
      const d = pcm[start + j] - pcm[start + j + tau];
      s += d * d;
    }
    diff[tau] = s;
  }

  const cmndf = new Float32Array(maxTau + 1);
  cmndf[0] = 1;
  let running = 0;
  for (let tau = 1; tau <= maxTau; tau += 1) {
    running += diff[tau];
    cmndf[tau] = running > 1e-12 ? (diff[tau] * tau) / running : 1;
  }

  let bestTau = -1;
  for (let tau = minTau; tau <= maxTau; tau += 1) {
    if (cmndf[tau] < YIN_THRESHOLD) {
      while (tau + 1 <= maxTau && cmndf[tau + 1] < cmndf[tau]) tau += 1;
      bestTau = tau;
      break;
    }
  }
  if (bestTau < 0) return 0;

  // Parabolic interpolation around bestTau
  let refined = bestTau;
  if (bestTau > minTau && bestTau < maxTau) {
    const y0 = cmndf[bestTau - 1];
    const y1 = cmndf[bestTau];
    const y2 = cmndf[bestTau + 1];
    const denom = 2 * (2 * y1 - y0 - y2);
    if (Math.abs(denom) > 1e-9) {
      refined = bestTau + (y2 - y0) / denom;
    }
  }
  const hz = SAMPLE_RATE / refined;
  return hz >= MIN_HZ && hz <= MAX_HZ ? hz : 0;
}

/** Trích ReferenceF0ManifestEntry từ Float32Array PCM 16kHz. */
export function extractReferenceContourFromPcm(pcm, syllableCount = 1) {
  const durSec = Number((pcm.length / SAMPLE_RATE).toFixed(3));
  if (pcm.length < WIN_SAMPLES) {
    return { durSec, medianHz: 0, bounds: [[0, durSec]], st: [] };
  }

  // Dynamic VAD trim matching toneF0Core.ts
  const rmsList = [];
  for (let pos = 0; pos + WIN_SAMPLES <= pcm.length; pos += HOP_SAMPLES) {
    rmsList.push(frameRms(pcm, pos, WIN_SAMPLES));
  }
  const peakRms = rmsList.reduce((a, b) => Math.max(a, b), 0);
  const vadThresh = Math.max(0.012, 0.12 * peakRms);

  let firstActive = 0;
  let lastActive = rmsList.length - 1;
  while (firstActive < rmsList.length && rmsList[firstActive] < vadThresh) firstActive += 1;
  while (lastActive > firstActive && rmsList[lastActive] < vadThresh) lastActive -= 1;

  if (firstActive >= lastActive) {
    return { durSec, medianHz: 0, bounds: [[0, durSec]], st: [] };
  }

  const padFrames = 2;
  const fStart = Math.max(0, firstActive - padFrames);
  const fEnd = Math.min(rmsList.length - 1, lastActive + padFrames);

  const rawHz = [];
  for (let i = fStart; i <= fEnd; i += 1) {
    const rms = rmsList[i];
    if (rms < vadThresh * 0.7) {
      rawHz.push(0);
    } else {
      rawHz.push(estimateYinF0(pcm, i * HOP_SAMPLES, WIN_SAMPLES));
    }
  }

  // 5-frame median filter on voiced frames
  const smoothed = rawHz.map((hz, idx) => {
    if (hz <= 0) return 0;
    const win = [];
    for (let k = Math.max(0, idx - 2); k <= Math.min(rawHz.length - 1, idx + 2); k += 1) {
      if (rawHz[k] > 0) win.push(rawHz[k]);
    }
    return win.length >= 2 ? median(win) : hz;
  });

  const voiced = smoothed.filter((v) => v > 0);
  const medHz = voiced.length > 0 ? Number(median(voiced).toFixed(1)) : 0;

  // Compute semitone relative to medianHz, downsample to max 48 points to keep manifest compact (~20-40KB gzip)
  const rawSt = smoothed.map((hz) => {
    if (hz <= 0 || medHz <= 0) return null;
    return Number(clamp(12 * Math.log2(hz / medHz), -7, 7).toFixed(2));
  });

  const maxPts = 48;
  let st = rawSt;
  if (rawSt.length > maxPts) {
    st = [];
    for (let i = 0; i < maxPts; i += 1) {
      const idx = Math.round((i * (rawSt.length - 1)) / (maxPts - 1));
      st.push(rawSt[idx]);
    }
  }

  // Build syllable bounds over the active window
  const activeStartSec = Number(((fStart * HOP_SAMPLES) / SAMPLE_RATE).toFixed(3));
  const activeEndSec = Number(Math.min(durSec, ((fEnd * HOP_SAMPLES + WIN_SAMPLES) / SAMPLE_RATE)).toFixed(3));
  const nSyl = Math.max(1, syllableCount);
  const span = Math.max(0.05, activeEndSec - activeStartSec);
  const bounds = [];
  for (let s = 0; s < nSyl; s += 1) {
    const a = Number((activeStartSec + (span * s) / nSyl).toFixed(3));
    const b = Number((activeStartSec + (span * (s + 1)) / nSyl).toFixed(3));
    bounds.push([a, b]);
  }

  return { durSec, medianHz: medHz, bounds, st };
}

async function decodeMp3To16kPcm(absMp3Path, ffmpegBin) {
  const { stdout } = await execFileAsync(
    ffmpegBin,
    ['-hide_banner', '-loglevel', 'error', '-i', absMp3Path, '-ac', '1', '-ar', String(SAMPLE_RATE), '-f', 'f32le', 'pipe:1'],
    { encoding: 'buffer', maxBuffer: 16 * 1024 * 1024 },
  );
  const aligned = stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + stdout.byteLength);
  return new Float32Array(aligned);
}

export function collectStageContourTargets(root, stageNum) {
  const wordsPath = path.join(root, 'content', `stage-${stageNum}`, 'words.json');
  const words = JSON.parse(fs.readFileSync(wordsPath, 'utf8'));
  const targets = new Map();
  for (const w of words) {
    if (w.audio && typeof w.audio === 'string' && w.audio.endsWith('.mp3')) {
      const nSyl = Math.max(1, countHanzi(w.hanzi));
      if (!targets.has(w.audio)) targets.set(w.audio, { hanzi: w.hanzi, syllables: nSyl });
    }
    for (const ex of w.examples || []) {
      const nSyl = countHanzi(ex.hanzi);
      if (ex.audio && typeof ex.audio === 'string' && ex.audio.endsWith('.mp3') && nSyl >= 1 && nSyl <= 6) {
        if (!targets.has(ex.audio)) targets.set(ex.audio, { hanzi: ex.hanzi, syllables: nSyl });
      }
    }
  }
  return targets;
}

export function verifyF0ContourManifests({ root = DEFAULT_ROOT } = {}) {
  const errors = [];
  const stats = {};
  for (const stage of [1, 2, 3, 4]) {
    const outPath = path.join(root, 'public', 'audio', 'zh', `f0-contours-s${stage}.json`);
    const targets = collectStageContourTargets(root, stage);
    if (!fs.existsSync(outPath)) {
      errors.push(`MISSING_F0_MANIFEST:public/audio/zh/f0-contours-s${stage}.json`);
      stats[`stage-${stage}`] = { exists: false, expected: targets.size, actual: 0, bytes: 0 };
      continue;
    }
    const raw = fs.readFileSync(outPath, 'utf8');
    const data = JSON.parse(raw);
    let missingCount = 0;
    let invalidEntries = 0;
    for (const audioKey of targets.keys()) {
      const entry = data[audioKey];
      if (!entry) {
        missingCount += 1;
        continue;
      }
      if (
        typeof entry.durSec !== 'number' ||
        typeof entry.medianHz !== 'number' ||
        !Array.isArray(entry.bounds) ||
        entry.bounds.length === 0 ||
        !Array.isArray(entry.st)
      ) {
        invalidEntries += 1;
      }
    }
    if (missingCount > 0) errors.push(`STAGE_${stage}_MISSING_CONTOURS:${missingCount}`);
    if (invalidEntries > 0) errors.push(`STAGE_${stage}_INVALID_CONTOURS:${invalidEntries}`);
    stats[`stage-${stage}`] = {
      exists: true,
      expected: targets.size,
      actual: Object.keys(data).length,
      missingCount,
      invalidEntries,
      bytes: Buffer.byteLength(raw, 'utf8'),
    };
  }
  return { ok: errors.length === 0, stats, errors };
}

async function buildAll({ root = DEFAULT_ROOT } = {}) {
  const ffmpegBin = resolveFfmpegBin();
  const outDir = path.join(root, 'public', 'audio', 'zh');
  fs.mkdirSync(outDir, { recursive: true });

  const concurrency = 12;
  for (const stage of [1, 2, 3, 4]) {
    const targets = collectStageContourTargets(root, stage);
    const entries = Array.from(targets.entries());
    const manifest = {};
    let idx = 0;
    let done = 0;

    async function worker() {
      while (idx < entries.length) {
        const cur = idx;
        idx += 1;
        const [audioKey, meta] = entries[cur];
        const absMp3 = path.join(root, 'public', audioKey);
        if (!fs.existsSync(absMp3)) continue;
        const pcm = await decodeMp3To16kPcm(absMp3, ffmpegBin);
        manifest[audioKey] = extractReferenceContourFromPcm(pcm, meta.syllables);
        done += 1;
        if (done % 200 === 0) console.log(`  [YL-143] stage-${stage}: ${done}/${entries.length}`);
      }
    }

    await Promise.all(Array.from({ length: concurrency }, () => worker()));
    const outPath = path.join(outDir, `f0-contours-s${stage}.json`);
    const jsonText = JSON.stringify(manifest);
    fs.writeFileSync(outPath, jsonText, 'utf8');
    console.log(
      `[YL-143] Built f0-contours-s${stage}.json: ${Object.keys(manifest).length} items, ${(Buffer.byteLength(jsonText) / 1024).toFixed(1)} KB`,
    );
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  if (process.argv.includes('--verify')) {
    const res = verifyF0ContourManifests();
    console.log('[YL-143] F0 Contour Manifests Verify:', JSON.stringify(res, null, 2));
    if (!res.ok) process.exit(1);
  } else {
    buildAll()
      .then(() => {
        const res = verifyF0ContourManifests();
        console.log('[YL-143] Verify after build:', JSON.stringify(res, null, 2));
        if (!res.ok) process.exit(1);
      })
      .catch((err) => {
        console.error(err);
        process.exit(1);
      });
  }
}
