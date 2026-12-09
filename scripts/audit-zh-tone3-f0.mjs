/**
 * YL-046 — Kiểm định F0 thực tế cho toàn bộ từ đơn thanh 3 ZH trong kho audio.
 *
 * Quy trình chuẩn theo docs/audit/SPEC-YL-046-THANH-3-GIONG-MAU.md:
 *  1. Quét động toàn bộ content/stage-{1..4}/words.json + content/tracks/{bct,nang-cao}/stage-{1..4}/words.json,
 *     lọc mọi từ đơn 1 chữ Hán có thanh 3 (parsePinyinSyllableTone === 3) và file MP3 hợp lệ.
 *  2. Giải mã từng MP3 qua ffmpeg → PCM f32le mono 24.000 Hz, cắt khoảng lặng đầu/cuối (RMS > 10% đỉnh).
 *  3. Trích đường F0 qua extractF0Track (scripts/audio-qa-gate.mjs), khử nhiễu nhảy quãng tám cục bộ,
 *     chuẩn hoá semitone theo speakerMedianHz và phân loại bằng classifySyllableToneContour.
 *  4. Phân hạng 3 bậc tường minh:
 *     - deep:    predictedTone === 3 && dipSemitones >= 1.0
 *     - shallow: predictedTone !== 2 && dipSemitones >= 0.35 && dipSemitones < 1.0 (hoặc predictedTone === 3 && >= 0.35)
 *     - reject:  predictedTone === 2 || dipSemitones < 0.35 || unvoicedRatio > 0.6
 *  5. Xuất docs/audit/zh-tone3-f0-catalog.json (kèm kiểm chứng đích danh 好 / 往 / 渴)
 *     và src/data/zhTone3Catalog.json cho ứng dụng & cổng kiểm tự động.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  classifySyllableToneContour,
  extractF0Track,
  measurePcmLoudness,
  parsePinyinSyllableTone,
} from './audio-qa-gate.mjs';

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SAMPLE_RATE = 24000;

export const TONE3_F0_THRESHOLDS = {
  deepMinDipSemitones: 1.0,
  shallowMinDipSemitones: 0.35,
  maxUnvoicedRatio: 0.6,
};

export function collectSingleCharTone3Words(root = DEFAULT_ROOT) {
  const relFiles = [
    'content/stage-1/words.json',
    'content/stage-2/words.json',
    'content/stage-3/words.json',
    'content/stage-4/words.json',
    'content/tracks/bct/stage-1/words.json',
    'content/tracks/bct/stage-2/words.json',
    'content/tracks/bct/stage-3/words.json',
    'content/tracks/bct/stage-4/words.json',
    'content/tracks/nang-cao/stage-1/words.json',
    'content/tracks/nang-cao/stage-2/words.json',
    'content/tracks/nang-cao/stage-3/words.json',
    'content/tracks/nang-cao/stage-4/words.json',
  ];

  const items = [];
  for (const rel of relFiles) {
    const abs = path.join(root, rel);
    if (!fs.existsSync(abs)) continue;
    const raw = JSON.parse(fs.readFileSync(abs, 'utf8'));
    const list = Array.isArray(raw) ? raw : raw.words || [];
    for (const w of list) {
      const hanzi = String(w.hanzi || '').trim();
      const chars = Array.from(hanzi);
      if (chars.length !== 1 || !/^[\u4e00-\u9fff]$/.test(hanzi)) continue;
      const tone = parsePinyinSyllableTone(w.pinyin || '');
      if (tone !== 3) continue;
      if (!w.audio) continue;
      const absAudio = path.join(root, 'public', w.audio);
      if (!fs.existsSync(absAudio)) continue;
      items.push({
        id: w.id,
        hanzi,
        pinyin: w.pinyin,
        meaningVi: w.meaningVi || '',
        sourceFile: rel,
        audio: w.audio,
        absAudio,
      });
    }
  }
  return items;
}

export function decodeMp3ToFloat32Pcm(mp3Path, ffmpegBin = process.env.FFMPEG_BIN || 'ffmpeg') {
  const buf = execFileSync(
    ffmpegBin,
    ['-v', 'error', '-i', mp3Path, '-f', 'f32le', '-acodec', 'pcm_f32le', '-ac', '1', '-ar', String(SAMPLE_RATE), 'pipe:1'],
    { maxBuffer: 25 * 1024 * 1024 },
  );
  // Copy into aligned ArrayBuffer so Float32Array works reliably on any Buffer offset
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  return new Float32Array(ab);
}

export function trimSilenceByRms(pcm, sampleRate = SAMPLE_RATE, ratioThreshold = 0.1) {
  const win = Math.round(sampleRate * 0.01); // 10ms
  const nFrames = Math.floor(pcm.length / win);
  if (nFrames === 0) return pcm;
  const rms = new Float32Array(nFrames);
  let peakRms = 0;
  for (let i = 0; i < nFrames; i++) {
    let s = 0;
    const base = i * win;
    for (let j = 0; j < win; j++) {
      const v = pcm[base + j];
      s += v * v;
    }
    const r = Math.sqrt(s / win);
    rms[i] = r;
    if (r > peakRms) peakRms = r;
  }
  if (peakRms <= 1e-6) return pcm;
  const thr = peakRms * ratioThreshold;
  let first = 0;
  while (first < nFrames && rms[first] < thr) first++;
  let last = nFrames - 1;
  while (last > first && rms[last] < thr) last--;
  // Keep 20ms margin on each side for clean onset/offset F0 frames
  const pad = 2;
  const startSample = Math.max(0, (first - pad) * win);
  const endSample = Math.min(pcm.length, (last + 1 + pad) * win);
  return pcm.subarray(startSample, endSample);
}

/** 3-point median filter on voiced F0 to suppress isolated single-frame YIN octave glitches */
function medianFilter3(arr) {
  if (arr.length < 3) return arr.slice();
  const out = arr.slice();
  for (let i = 1; i < arr.length - 1; i++) {
    const trio = [arr[i - 1], arr[i], arr[i + 1]].sort((a, b) => a - b);
    out[i] = trio[1];
  }
  return out;
}

function median(vals) {
  if (!vals.length) return 0;
  const s = vals.slice().sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export function analyzeTone3VoicedContour(voicedF0Raw, speakerMedianHz, unvoicedRatio = 0) {
  if (!voicedF0Raw || voicedF0Raw.length < 3 || !speakerMedianHz || speakerMedianHz <= 0) {
    return {
      predictedTone: null,
      minSt: 0,
      startSt: 0,
      endSt: 0,
      dipSemitones: 0,
      symmetricDipSemitones: 0,
      minPosRatio: 0,
      unvoicedRatio: Number(unvoicedRatio.toFixed(3)),
      voicedFrames: voicedF0Raw ? voicedF0Raw.length : 0,
      verdict: 'reject',
      reason: 'INSUFFICIENT_VOICED_FRAMES',
    };
  }

  const voicedF0 = medianFilter3(voicedF0Raw);
  const st = voicedF0.map((f) => 12 * Math.log2(f / speakerMedianHz));
  const n = st.length;
  const minSt = Math.min(...st);
  const minIdx = st.indexOf(minSt);
  const minPosRatio = n > 1 ? minIdx / (n - 1) : 0.5;

  const segLen = Math.max(1, Math.round(n * 0.2));
  const startSt = st.slice(0, segLen).reduce((a, b) => a + b, 0) / segLen;
  const endSt = st.slice(n - segLen).reduce((a, b) => a + b, 0) / segLen;

  // SPEC-YL-046 2.1: dipSemitones when minimum lies in core [15%, 85%] (or interior dip)
  const inCore = minPosRatio >= 0.15 && minPosRatio <= 0.85;
  const fallFromStart = Math.max(0, startSt - minSt);
  const riseToEnd = Math.max(0, endSt - minSt);
  const dipSemitones = inCore ? Math.max(fallFromStart, riseToEnd) : 0;
  const symmetricDipSemitones = inCore ? Math.min(fallFromStart, riseToEnd) : 0;

  // Use classifier from audio-qa-gate.mjs
  const cls = classifySyllableToneContour(voicedF0, speakerMedianHz);
  let predictedTone = cls.predictedTone;

  // Also refine: if monotonic rising with start near minimum and strong rise >= 1.5st without core dip -> tone 2
  const isMonotonicRise = minPosRatio < 0.15 && (endSt - startSt) >= 1.5;
  if (isMonotonicRise) predictedTone = 2;

  let verdict = 'shallow';
  let reason = 'SHALLOW_DIP';
  if (unvoicedRatio > TONE3_F0_THRESHOLDS.maxUnvoicedRatio) {
    verdict = 'reject';
    reason = 'HIGH_UNVOICED_RATIO';
  } else if (predictedTone === 2 || isMonotonicRise) {
    verdict = 'reject';
    reason = 'TONE2_RISING_COLLAPSE';
  } else if (dipSemitones < TONE3_F0_THRESHOLDS.shallowMinDipSemitones) {
    verdict = 'reject';
    reason = 'NO_CORE_DIP';
  } else if (predictedTone === 3 && dipSemitones >= TONE3_F0_THRESHOLDS.deepMinDipSemitones) {
    verdict = 'deep';
    reason = 'DEEP_TONE3_DIP';
  } else {
    verdict = 'shallow';
    reason = 'SHALLOW_TONE3_DIP';
  }

  return {
    predictedTone,
    minSt: Number(minSt.toFixed(2)),
    startSt: Number(startSt.toFixed(2)),
    endSt: Number(endSt.toFixed(2)),
    dipSemitones: Number(dipSemitones.toFixed(2)),
    symmetricDipSemitones: Number(symmetricDipSemitones.toFixed(2)),
    minPosRatio: Number(minPosRatio.toFixed(2)),
    unvoicedRatio: Number(unvoicedRatio.toFixed(3)),
    voicedFrames: n,
    verdict,
    reason,
  };
}

export function auditSingleMp3Tone3(mp3Path, speakerMedianHz, ffmpegBin = process.env.FFMPEG_BIN || 'ffmpeg') {
  const rawPcm = decodeMp3ToFloat32Pcm(mp3Path, ffmpegBin);
  const loud = measurePcmLoudness(rawPcm, SAMPLE_RATE);
  const trimmed = trimSilenceByRms(rawPcm, SAMPLE_RATE, 0.1);
  const track = extractF0Track(trimmed, SAMPLE_RATE, { minHz: 75, maxHz: 500, yinThreshold: 0.22, minRms: 0.01 });
  const voicedF0 = track.filter((f) => f.voiced).map((f) => f.f0Hz);
  const unvoicedRatio = track.length > 0 ? 1 - voicedF0.length / track.length : 1;
  const f0MedHz = voicedF0.length ? Number(median(voicedF0).toFixed(1)) : 0;
  const metrics = analyzeTone3VoicedContour(voicedF0, speakerMedianHz || f0MedHz, unvoicedRatio);
  return {
    f0MedHz,
    trimmedSec: Number((trimmed.length / SAMPLE_RATE).toFixed(3)),
    loudness: {
      activeRmsDbfs: Number(loud.activeRmsDbfs.toFixed(2)),
      peakDbfs: Number(loud.peakDbfs.toFixed(2)),
    },
    ...metrics,
  };
}

export function runTone3F0Audit({ root = DEFAULT_ROOT, ffmpegBin = process.env.FFMPEG_BIN || 'ffmpeg', writeOutputs = false } = {}) {
  const words = collectSingleCharTone3Words(root);

  // Pass 1: decode & extract raw voiced F0 to compute speakerMedianHz across the main teacher voice pool
  const extracted = [];
  const allVoicedHz = [];
  for (const w of words) {
    const rawPcm = decodeMp3ToFloat32Pcm(w.absAudio, ffmpegBin);
    const loud = measurePcmLoudness(rawPcm, SAMPLE_RATE);
    const trimmed = trimSilenceByRms(rawPcm, SAMPLE_RATE, 0.1);
    const track = extractF0Track(trimmed, SAMPLE_RATE, { minHz: 75, maxHz: 500, yinThreshold: 0.22, minRms: 0.01 });
    const voicedF0 = track.filter((f) => f.voiced).map((f) => f.f0Hz);
    const unvoicedRatio = track.length > 0 ? 1 - voicedF0.length / track.length : 1;
    const f0MedHz = voicedF0.length ? median(voicedF0) : 0;
    // Pool female teacher voice medians (~160-380 Hz) for stable global speakerMedianHz
    if (f0MedHz >= 150 && f0MedHz <= 400) {
      allVoicedHz.push(...voicedF0);
    }
    extracted.push({ w, loud, trimmed, voicedF0, unvoicedRatio, f0MedHz });
  }

  // Note: Tone 3 syllables sit ~2-4 semitones BELOW a speaker's full-register median!
  // We compute the 80th percentile of Tone-3 voiced frames (or known XiaoxiaoNeural neutral median ~245 Hz)
  // so Tone-3 dips sit accurately negative in semitones relative to speaker mid-register.
  const sortedHz = allVoicedHz.slice().sort((a, b) => a - b);
  const p85Hz = sortedHz.length ? sortedHz[Math.floor(sortedHz.length * 0.85)] : 245;
  const speakerMedianHz = Number(p85Hz.toFixed(1));

  const results = [];
  for (const item of extracted) {
    // If an entry uses a male voice (e.g. YunxiNeural < 150 Hz), use its own 85th-percentile register
    const refHz = item.f0MedHz > 0 && item.f0MedHz < 145
      ? Number((item.voicedF0.slice().sort((a, b) => a - b)[Math.floor(item.voicedF0.length * 0.85)] || 135).toFixed(1))
      : speakerMedianHz;
    const metrics = analyzeTone3VoicedContour(item.voicedF0, refHz, item.unvoicedRatio);
    results.push({
      id: item.w.id,
      hanzi: item.w.hanzi,
      pinyin: item.w.pinyin,
      meaningVi: item.w.meaningVi,
      sourceFile: item.w.sourceFile,
      audio: item.w.audio,
      refSpeakerHz: refHz,
      f0MedHz: Number(item.f0MedHz.toFixed(1)),
      trimmedSec: Number((item.trimmed.length / SAMPLE_RATE).toFixed(3)),
      loudness: {
        activeRmsDbfs: Number(item.loud.activeRmsDbfs.toFixed(2)),
        peakDbfs: Number(item.loud.peakDbfs.toFixed(2)),
      },
      ...metrics,
    });
  }

  const deep = results.filter((r) => r.verdict === 'deep');
  const shallow = results.filter((r) => r.verdict === 'shallow');
  const rejected = results.filter((r) => r.verdict === 'reject');

  const spotlight = {
    hao: results.find((r) => r.id === 'w-014' || r.hanzi === '好') || null,
    wang: results.find((r) => r.hanzi === '往') || null,
    ke: results.find((r) => r.hanzi === '渴') || null,
  };

  const nowIso = new Date().toISOString();
  const fullReport = {
    ticket: 'YL-046',
    schemaVersion: 1,
    measuredAt: nowIso,
    sampleRateHz: SAMPLE_RATE,
    speakerReferenceHz: speakerMedianHz,
    thresholds: TONE3_F0_THRESHOLDS,
    summary: {
      total: results.length,
      deep: deep.length,
      shallow: shallow.length,
      reject: rejected.length,
    },
    round4Spotlight: spotlight,
    results,
  };

  const runtimeCatalog = {
    schemaVersion: 1,
    measuredAt: nowIso,
    thresholds: {
      deepMinDipSemitones: TONE3_F0_THRESHOLDS.deepMinDipSemitones,
      shallowMinDipSemitones: TONE3_F0_THRESHOLDS.shallowMinDipSemitones,
    },
    summary: fullReport.summary,
    deepWordIds: deep.map((r) => r.id),
    shallowWordIds: shallow.map((r) => r.id),
    rejectedWordIds: rejected.map((r) => r.id),
  };

  if (writeOutputs) {
    fs.writeFileSync(path.join(root, 'docs/audit/zh-tone3-f0-catalog.json'), JSON.stringify(fullReport, null, 2) + '\n', 'utf8');
    fs.writeFileSync(path.join(root, 'src/data/zhTone3Catalog.json'), JSON.stringify(runtimeCatalog, null, 2) + '\n', 'utf8');
  }

  return { fullReport, runtimeCatalog };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const writeOutputs = process.argv.includes('--write');
  const { fullReport } = runTone3F0Audit({ writeOutputs });
  console.log('[yl046:f0] Summary:', JSON.stringify(fullReport.summary));
  console.log('[yl046:f0] Speaker ref Hz:', fullReport.speakerReferenceHz);
  console.log('[yl046:f0] Round-4 Spotlight:');
  for (const [k, v] of Object.entries(fullReport.round4Spotlight)) {
    if (v) {
      console.log(`  ${k}: ${v.id} ${v.hanzi} (${v.pinyin}) -> verdict=${v.verdict} predTone=${v.predictedTone} dip=${v.dipSemitones}st start=${v.startSt} min=${v.minSt} end=${v.endSt} pos=${v.minPosRatio} (${v.reason})`);
    }
  }
  const rejects = fullReport.results.filter((r) => r.verdict === 'reject');
  console.log(`[yl046:f0] Reject list (${rejects.length}):`);
  for (const r of rejects) {
    console.log(`  REJECT ${r.id.padEnd(10)} ${r.hanzi} (${r.pinyin.padEnd(5)}) pred=${r.predictedTone} dip=${r.dipSemitones}st start=${r.startSt} min=${r.minSt} end=${r.endSt} pos=${r.minPosRatio} reason=${r.reason} file=${r.audio}`);
  }
}
