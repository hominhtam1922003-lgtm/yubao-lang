#!/usr/bin/env node
/**
 * Trích xuất waveform peaks 64 cột chuẩn hoá [0..100] offline cho Shadowing Overlay (`YL-154(c)` / `SPEC-VONG-HOC.md` Mục 3.3):
 * - Thuật toán khớp 1–1 với `extractWaveformPeaks64()` trong `src/components/ShadowingWaveformOverlay.ts`:
 *   giải mã MP3 -> PCM 16 kHz mono bằng ffmpeg, cắt khoảng lặng đầu/cuối (`onsetThresh = max(0.008, peakAbs * 0.1)`),
 *   chia đều 64 khung RMS và chuẩn hoá về số nguyên `[2..100]`.
 * - Đóng gói tĩnh thành 12 manifest gọn nhẹ theo ngôn ngữ × chặng:
 *   `public/audio/{zh,en,ja}/peaks-s{1..4}.json` (khớp mọi từ + câu ví dụ chính + câu thoại chặng 1–4).
 * - Chế độ `--verify`: cổng kiểm toàn vẹn 12 manifest (100% file tồn tại, 0 mục thiếu, mọi mảng đúng 64 số nguyên `[0..100]`).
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

export const WAVEFORM_BAR_COUNT = 64;
const SAMPLE_RATE = 16_000;
const CONCURRENCY = 12;

function resolveFfmpegBin() {
  if (process.env.FFMPEG_BIN && fs.existsSync(process.env.FFMPEG_BIN)) {
    return process.env.FFMPEG_BIN;
  }
  return 'ffmpeg';
}

/**
 * Khớp 1–1 với `extractWaveformPeaks64()` trong `src/components/ShadowingWaveformOverlay.ts`.
 */
export function extractWaveformPeaks64FromPcm(pcm) {
  const zeros = Array.from({ length: WAVEFORM_BAR_COUNT }, () => 0);
  if (!pcm || pcm.length === 0) return zeros;

  let peakAbs = 0;
  for (let i = 0; i < pcm.length; i += 1) {
    const a = Math.abs(pcm[i]);
    if (a > peakAbs) peakAbs = a;
  }
  if (peakAbs < 0.008) return zeros;

  const onsetThresh = Math.max(0.008, peakAbs * 0.1);
  let startIdx = 0;
  while (startIdx < pcm.length - 1 && Math.abs(pcm[startIdx]) < onsetThresh) startIdx += 1;
  let endIdx = pcm.length - 1;
  while (endIdx > startIdx && Math.abs(pcm[endIdx]) < onsetThresh) endIdx -= 1;

  const activeLen = Math.max(WAVEFORM_BAR_COUNT, endIdx - startIdx + 1);
  const rawRms = [];
  let maxRms = 0;
  for (let b = 0; b < WAVEFORM_BAR_COUNT; b += 1) {
    const lo = startIdx + Math.floor((b * activeLen) / WAVEFORM_BAR_COUNT);
    const hi = Math.min(
      pcm.length,
      startIdx + Math.max(lo - startIdx + 1, Math.floor(((b + 1) * activeLen) / WAVEFORM_BAR_COUNT)),
    );
    let sumSq = 0;
    const cnt = Math.max(1, hi - lo);
    for (let k = lo; k < hi; k += 1) {
      const v = pcm[k];
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / cnt);
    rawRms.push(rms);
    if (rms > maxRms) maxRms = rms;
  }

  if (maxRms < 0.004) return zeros;
  return rawRms.map((r) => Math.max(2, Math.min(100, Math.round((r / maxRms) * 100))));
}

async function decodeMp3ToPcm16k(absMp3, ffmpegBin) {
  const { stdout } = await execFileAsync(
    ffmpegBin,
    ['-v', 'error', '-i', absMp3, '-ac', '1', '-ar', String(SAMPLE_RATE), '-f', 's16le', '-'],
    { encoding: 'buffer', maxBuffer: 16 * 1024 * 1024 },
  );
  const n = Math.floor(stdout.length / 2);
  const pcm = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    pcm[i] = stdout.readInt16LE(i * 2) / 32768;
  }
  return pcm;
}

/**
 * Thu thập tập đường dẫn audio duy nhất cần trích peaks cho từng (lang, stage).
 */
export function collectStageAudioTargets(root, lang, stage) {
  const targets = new Set();
  const addIfExists = (rel) => {
    if (typeof rel !== 'string' || !rel.endsWith('.mp3')) return;
    const norm = rel.replace(/^\/+/, '');
    if (fs.existsSync(path.join(root, 'public', norm))) {
      targets.add(norm);
    }
  };

  if (lang === 'zh') {
    const words = JSON.parse(fs.readFileSync(path.join(root, `content/stage-${stage}/words.json`), 'utf8'));
    for (const w of words) {
      addIfExists(w.audio);
      if (Array.isArray(w.examples) && w.examples[0]?.audio) {
        addIfExists(w.examples[0].audio);
      }
    }
    const lessonsPath = path.join(root, `content/stage-${stage}/lessons.json`);
    if (fs.existsSync(lessonsPath)) {
      const lessons = JSON.parse(fs.readFileSync(lessonsPath, 'utf8'));
      for (const l of lessons) {
        for (const d of l.dialogue || []) addIfExists(d.audio);
        for (const lt of l.listeningTracks || []) addIfExists(lt.audio);
      }
    }
  } else {
    const man = JSON.parse(fs.readFileSync(path.join(root, `public/audio/${lang}/manifest.json`), 'utf8'));
    const raw = JSON.parse(fs.readFileSync(path.join(root, `content/${lang}/stage-${stage}/words.json`), 'utf8'));
    const words = Array.isArray(raw) ? raw : raw.words || [];
    for (const w of words) {
      if (w.text && man[w.text]) addIfExists(man[w.text]);
      const exText = w.example?.target || (Array.isArray(w.examples) ? w.examples[0]?.target : null);
      if (exText && man[exText]) addIfExists(man[exText]);
    }
  }

  return Array.from(targets).sort();
}

export async function buildAllWaveformPeakManifests({ root = DEFAULT_ROOT } = {}) {
  const ffmpegBin = resolveFfmpegBin();
  const summary = {};

  for (const lang of ['zh', 'en', 'ja']) {
    for (const stage of [1, 2, 3, 4]) {
      const targets = collectStageAudioTargets(root, lang, stage);
      const items = {};
      let cursor = 0;

      async function worker() {
        while (cursor < targets.length) {
          const idx = cursor++;
          const rel = targets[idx];
          const abs = path.join(root, 'public', rel);
          const pcm = await decodeMp3ToPcm16k(abs, ffmpegBin);
          items[rel] = extractWaveformPeaks64FromPcm(pcm);
        }
      }

      await Promise.all(Array.from({ length: Math.min(CONCURRENCY, targets.length || 1) }, () => worker()));

      const ordered = {};
      for (const k of targets) ordered[k] = items[k];

      const manifest = {
        version: 1,
        lang,
        stage,
        bars: WAVEFORM_BAR_COUNT,
        count: targets.length,
        items: ordered,
      };

      const outPath = path.join(root, `public/audio/${lang}/peaks-s${stage}.json`);
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      const body = JSON.stringify(manifest);
      fs.writeFileSync(outPath, body + '\n', 'utf8');
      const kb = Number((Buffer.byteLength(body, 'utf8') / 1024).toFixed(1));
      summary[`${lang}-s${stage}`] = { count: targets.length, sizeKb: kb };
      console.log(`[YL-154(c)] Built public/audio/${lang}/peaks-s${stage}.json: ${targets.length} items, ${kb} KB`);
    }
  }

  return summary;
}

/**
 * Cổng kiểm cứng toàn vẹn 12 manifest peaks (`public/audio/{zh,en,ja}/peaks-s{1..4}.json`).
 */
export function verifyWaveformPeakManifests({ root = DEFAULT_ROOT } = {}) {
  const errors = [];
  const stats = {};

  for (const lang of ['zh', 'en', 'ja']) {
    for (const stage of [1, 2, 3, 4]) {
      const key = `${lang}-s${stage}`;
      const rel = `public/audio/${lang}/peaks-s${stage}.json`;
      const abs = path.join(root, rel);
      const expected = collectStageAudioTargets(root, lang, stage);

      if (!fs.existsSync(abs)) {
        errors.push(`MISSING_PEAKS_MANIFEST:${rel}`);
        stats[key] = { exists: false, expected: expected.length, actual: 0, missingCount: expected.length, invalidEntries: 0 };
        continue;
      }

      const data = JSON.parse(fs.readFileSync(abs, 'utf8'));
      const items = data.items || {};
      let missingCount = 0;
      let invalidEntries = 0;

      for (const audioRel of expected) {
        const arr = items[audioRel];
        if (!Array.isArray(arr)) {
          missingCount += 1;
          if (errors.length < 30) errors.push(`MISSING_PEAKS_ENTRY:${key}:${audioRel}`);
          continue;
        }
        const valid =
          arr.length === WAVEFORM_BAR_COUNT &&
          arr.every((v) => Number.isInteger(v) && v >= 0 && v <= 100) &&
          arr.some((v) => v > 0);
        if (!valid) {
          invalidEntries += 1;
          if (errors.length < 30) errors.push(`INVALID_PEAKS_ENTRY:${key}:${audioRel}`);
        }
      }

      stats[key] = {
        exists: true,
        expected: expected.length,
        actual: Object.keys(items).length,
        missingCount,
        invalidEntries,
        sizeKb: Number((fs.statSync(abs).size / 1024).toFixed(1)),
      };
    }
  }

  return { ok: errors.length === 0, stats, errors };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  if (process.argv.includes('--verify')) {
    const res = verifyWaveformPeakManifests();
    console.log('[YL-154(c)] verifyWaveformPeakManifests:', JSON.stringify(res, null, 2));
    if (!res.ok) process.exit(1);
  } else {
    buildAllWaveformPeakManifests()
      .then((s) => {
        const check = verifyWaveformPeakManifests();
        console.log('[YL-154(c)] Done. Verification ok =', check.ok, 'errors =', check.errors.length);
        if (!check.ok) process.exit(1);
      })
      .catch((err) => {
        console.error(err);
        process.exit(1);
      });
  }
}
