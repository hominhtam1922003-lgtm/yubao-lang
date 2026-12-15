/**
 * Cổng kiểm chất lượng âm thanh 5 lớp (Yubao Lang — Khối Âm Thanh · YL-049 / DT2-013 / DT2-016 / YL-045 / YL-046):
 *
 * Nguyên tắc cứng: File KHÔNG qua đủ 5 lớp = KHÔNG được phép vào kho `public/audio/` (đưa vào quarantine,
 * giữ nguyên file cũ). Không tin ASR để chấm thanh điệu — thanh điệu phải đo từ contour F0 thật.
 *
 * 5 lớp kiểm:
 *   Lớp 1 (G0) — Toàn vẹn & định dạng & ánh xạ: MP3 hợp lệ, mono 24 kHz 48 kbps, thời lượng tối thiểu, im lặng đầu/cuối ≤200ms, khớp manifest/path.
 *   Lớp 2 (G1) — Đúng text gốc & không ký tự lạ: chặn `___`, `\`, artifact ASR ("下划线", "字幕", "backslash"), khoá language="zh" + cắt lặng, CER ≤2% (từ ≤3 âm tiết = 0%).
 *   Lớp 3 (G2/G3) — Đúng thanh điệu qua đo F0 (không tin ASR): tính thanh bề mặt sau biến điệu (一/不/thanh 3), trích F0 (YIN/autocorrelation), phân loại contour; tầng B/C/D 100%, tầng khác ≥90%, sát ngưỡng -> F0-mờ.
 *   Lớp 4 (G4) — Tốc độ đọc: đo trên phần có tiếng (sau cắt lặng); trần cứng ≤4,0 âm tiết/giây cho mọi câu ZH; dải HSK1 thường 2,40–2,93 ât/s, chậm 1,87–2,29 ât/s, tách 250–700ms/ât.
 *   Lớp 5 (G5) — Đủ biến thể thường/chậm & cổng nhập kho: câu ZH ≥11 âm tiết BẮT BUỘC có bản chậm 0,75–0,8×; file rớt bất kỳ lớp nào -> quarantine, không ghi đè kho.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// ============================================================================
// 1. MP3 MPEG Layer III Binary Frame Inspector (zero external deps)
// ============================================================================

const BITRATES_V1_L3 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0];
const BITRATES_V2_L3 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0];

const SAMPLE_RATES = {
  3: [44100, 48000, 32000, 0], // MPEG-1
  2: [22050, 24000, 16000, 0], // MPEG-2
  0: [11025, 12000, 8000, 0], // MPEG-2.5
};

/**
 * Inspect raw MP3 buffer by walking real MPEG Layer III frame headers.
 * Accurately computes sampleRate, bitrateKbps, mono/stereo, frameCount, and durationSec.
 */
export function inspectMp3Buffer(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 4) {
    return { valid: false, reason: 'EMPTY_OR_TOO_SHORT', byteLength: buf?.length ?? 0 };
  }

  let offset = 0;
  // Skip ID3v2 tag if present
  if (buf.length >= 10 && buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) {
    const tagSize =
      ((buf[6] & 0x7f) << 21) |
      ((buf[7] & 0x7f) << 14) |
      ((buf[8] & 0x7f) << 7) |
      (buf[9] & 0x7f);
    offset = 10 + tagSize;
  }

  let frameCount = 0;
  let totalSamples = 0;
  let bitrateSum = 0;
  let sampleRate = 0;
  let mono = false;
  let mpegVersion = null;

  // Locate first valid sync frame within initial scan window
  while (offset + 4 <= buf.length) {
    if (buf[offset] === 0xff && (buf[offset + 1] & 0xe0) === 0xe0) {
      const versionBits = (buf[offset + 1] >> 3) & 0x03;
      const layerBits = (buf[offset + 1] >> 1) & 0x03;
      const bitrateIdx = (buf[offset + 2] >> 4) & 0x0f;
      const srIdx = (buf[offset + 2] >> 2) & 0x03;
      const padding = (buf[offset + 2] >> 1) & 0x01;
      const channelMode = (buf[offset + 3] >> 6) & 0x03;

      // Layer III = 0b01; versionBits !== 0b01 (reserved)
      if (versionBits !== 1 && layerBits === 1 && bitrateIdx > 0 && bitrateIdx < 15 && srIdx < 3) {
        const sr = SAMPLE_RATES[versionBits][srIdx];
        const br = versionBits === 3 ? BITRATES_V1_L3[bitrateIdx] : BITRATES_V2_L3[bitrateIdx];
        const samplesPerFrame = versionBits === 3 ? 1152 : 576;
        const coeff = versionBits === 3 ? 144 : 72;
        const frameLen = Math.floor((coeff * br * 1000) / sr) + padding;

        if (frameLen >= 4 && offset + frameLen <= buf.length) {
          if (frameCount === 0) {
            sampleRate = sr;
            mono = channelMode === 3;
            mpegVersion = versionBits === 3 ? 'MPEG1' : versionBits === 2 ? 'MPEG2' : 'MPEG2.5';
          }
          frameCount++;
          totalSamples += samplesPerFrame;
          bitrateSum += br;
          offset += frameLen;
          continue;
        }
      }
    }
    // Ignore trailing ID3v1 tag ("TAG")
    if (frameCount > 0 && buf[offset] === 0x54 && buf[offset + 1] === 0x41 && buf[offset + 2] === 0x47) {
      break;
    }
    offset++;
  }

  if (frameCount === 0 || sampleRate === 0) {
    return { valid: false, reason: 'NO_VALID_MP3_FRAMES', byteLength: buf.length };
  }

  const durationSec = Number((totalSamples / sampleRate).toFixed(4));
  const bitrateKbps = Math.round(bitrateSum / frameCount);

  return {
    valid: true,
    byteLength: buf.length,
    mpegVersion,
    sampleRate,
    bitrateKbps,
    mono,
    frameCount,
    durationSec,
  };
}

// ============================================================================
// 2. Spoken Text & Syllable Utilities + Mandarin Surface Tone Sandhi
// ============================================================================

export const FORBIDDEN_SPOKEN_ARTIFACTS = [
  '下划线',
  '底线',
  '字幕',
  'backslash',
  'underscore',
];

const CJK_REGEX = /[\u4e00-\u9fff]/g;
const KANA_MORA_REGEX = /[\u3041-\u3096\u30a1-\u30f6\u30fc\u4e00-\u9fff]/g;
const LATIN_WORD_REGEX = /[A-Za-z]+(?:'[A-Za-z]+)?/g;

export function countSpokenSyllables(text, lang = 'zh') {
  const clean = String(text || '').trim();
  if (!clean) return 0;
  if (lang === 'zh') {
    const hanzi = clean.match(CJK_REGEX) || [];
    // Include spoken digit chunks if any
    const digits = clean.match(/\d+/g) || [];
    return hanzi.length + digits.length;
  }
  if (lang === 'ja') {
    const smallKana = (clean.match(/[ゃゅょぁぃぅぇぉャュョァィゥェォ]/g) || []).length;
    const base = (clean.match(KANA_MORA_REGEX) || []).length;
    return Math.max(1, base - smallKana);
  }
  // EN syllable estimate
  const words = clean.match(LATIN_WORD_REGEX) || [];
  let total = 0;
  for (const w of words) {
    const cleaned = w.toLowerCase().replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
    const groups = cleaned.match(/[aeiouy]{1,2}/g);
    total += Math.max(1, groups ? groups.length : 1);
  }
  return total;
}

const ZH_LATIN_POLICY_PATH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'data', 'zh-latin-policy.json');
const DEFAULT_ZH_LATIN_EXCEPTIONS = fs.existsSync(ZH_LATIN_POLICY_PATH)
  ? (JSON.parse(fs.readFileSync(ZH_LATIN_POLICY_PATH, 'utf8')).allowedTechnicalExceptions || [])
  : ['wifi', 'wi', 'fi', 'app', 'hsk', 'ssh', 'ppt', 'pdf', 'vip', 'ktv', 'atm', 'usb', 'gps', 'ceo', 'ai', 'qr'];

/**
 * Validate raw source text BEFORE sending to TTS or auditing content items.
 * Catches DT2-013 (`___`), YL-044 (escaped `\`), raw markup, and YL-048 (Latin proper names in ZH — HARD ERROR).
 */
export function validateSpokenSourceText(text, lang = 'zh', options = {}) {
  const errors = [];
  const warnings = [];
  const raw = String(text ?? '');
  const clean = raw.trim();

  if (!clean) {
    errors.push('EMPTY_TEXT');
    return { ok: false, errors, warnings };
  }

  if (/_{2,}|＿{2,}/.test(clean)) {
    errors.push('CONTAINS_BLANK_UNDERSCORES');
  }
  if (clean.includes('\\')) {
    errors.push('CONTAINS_BACKSLASH_ESCAPE');
  }
  if (/<\/?[a-zA-Z][^>]*>/.test(clean) && !options.allowSsml) {
    errors.push('CONTAINS_RAW_MARKUP');
  }
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffd]/.test(clean)) {
    errors.push('CONTAINS_CONTROL_OR_REPLACEMENT_CHAR');
  }
  if (/\*\*|__|```/.test(clean)) {
    errors.push('CONTAINS_MARKDOWN_SYNTAX');
  }

  // YL-048: HARD ERROR on undeclared Latin/Vietnamese-accented tokens (>=2 letters) embedded in ZH text
  if (lang === 'zh') {
    const latinTokens = clean.match(/[A-Za-zÀ-ỹ]{2,}/g) || [];
    const allowed = new Set([
      ...DEFAULT_ZH_LATIN_EXCEPTIONS.map((s) => s.toLowerCase()),
      ...(options.latinExceptions || []).map((s) => s.toLowerCase()),
    ]);
    const undeclared = latinTokens.filter((t) => !allowed.has(t.toLowerCase()));
    if (undeclared.length > 0) {
      errors.push(`LATIN_TOKENS_IN_ZH:${undeclared.join(',')}`);
    }
  }

  // Lớp âm giao diện tiếng Việt (`public/audio/vi/`): CẤM lẫn chữ Hán, Kana Nhật, ký hiệu IPA /.../ hoặc mũi tên/gạch nối kỹ thuật
  if (lang === 'vi') {
    if (/[\u3400-\u9FFF\uF900-\uFAFF\u3040-\u30FF]/.test(clean)) {
      errors.push('FOREIGN_CJK_OR_KANA_IN_VI_UI');
    }
    if (/\/[^/\s][^/]*\//.test(clean)) {
      errors.push('RAW_IPA_SLASH_IN_VI_UI');
    }
    if (/[→←↔·•—–|=<>[\]{}~^]/.test(clean)) {
      errors.push('TECHNICAL_SYMBOL_IN_VI_UI');
    }
  }

  return { ok: errors.length === 0, errors, warnings };
}

/**
 * Sanitize dialogue/fill-blank text for TTS synthesis so `___` is never spoken as "下划线".
 */
export function sanitizeClozeTextForSpeech(text, { mode = 'pause', promptLeadIn = '' } = {}) {
  const raw = String(text || '').trim();
  if (!raw) return '';
  let out = raw.replace(/_{2,}|＿{2,}/g, mode === 'pause' ? '……' : '');
  out = out.replace(/\s+/g, ' ').trim();
  if (promptLeadIn) {
    out = `${out.replace(/[：:……。\s]+$/, '')}。${promptLeadIn}`;
  }
  return out;
}

const TONE_MARK_MAP = new Map([
  ['ā', 1], ['ē', 1], ['ī', 1], ['ō', 1], ['ū', 1], ['ǖ', 1],
  ['á', 2], ['é', 2], ['í', 2], ['ó', 2], ['ú', 2], ['ǘ', 2],
  ['ǎ', 3], ['ě', 3], ['ǐ', 3], ['ǒ', 3], ['ǔ', 3], ['ǚ', 3],
  ['à', 4], ['è', 4], ['ì', 4], ['ò', 4], ['ù', 4], ['ǜ', 4],
]);

export function parsePinyinSyllableTone(syllable) {
  const s = String(syllable || '').trim().toLowerCase();
  if (!s) return null;
  const numMatch = s.match(/([0-5])$/);
  if (numMatch) {
    const n = Number(numMatch[1]);
    return n === 5 ? 0 : n;
  }
  for (const ch of s) {
    if (TONE_MARK_MAP.has(ch)) return TONE_MARK_MAP.get(ch);
  }
  return /[a-züv]/.test(s) ? 0 : null;
}

/**
 * Compute surface tone sequence (0..4) for Mandarin Chinese after tone sandhi rules:
 * - 一 sandhi: stays 1 in counting sequence (一二三 / 一、二、三) or utterance-final; 2 before tone 4; 4 before tones 1/2/3.
 * - 不 sandhi: 2 before tone 4; preserves 0 if marked neutral (e.g. 对不起 duì bu qǐ).
 * - Tone 3 + Tone 3 sandhi: leading 3 -> 2 (runs right-to-left across consecutive 3s).
 * Also flags half-3rd positions (surface tone 3 followed by tone 1/2/4/0).
 */
export function computeZhSurfaceTones(hanzi, pinyin) {
  const chars = (String(hanzi || '').match(CJK_REGEX) || []);
  const rawTokens = String(pinyin || '')
    .replace(/[.,!?;:，。！？；：、""''（）()\-—]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t && !/^\d+$/.test(t));

  // Filter out standalone Latin proper name tokens if they exceed hanzi count
  const syllableTones = rawTokens.map(parsePinyinSyllableTone).filter((t) => t !== null);
  const baseTones = syllableTones.slice(0, chars.length || syllableTones.length);
  const surface = [...baseTones];

  const isCountingOne = /一[、,，\s]*二/.test(String(hanzi || '')) || /第\s*一/.test(String(hanzi || ''));

  // 1. 一 & 不 sandhi
  for (let i = 0; i < surface.length; i++) {
    const ch = chars[i];
    const next = i + 1 < surface.length ? surface[i + 1] : null;
    if (ch === '一' && next !== null && !isCountingOne && baseTones[i] === 1) {
      if (next === 4) surface[i] = 2;
      else if (next === 1 || next === 2 || next === 3) surface[i] = 4;
    } else if (ch === '不' && next === 4 && baseTones[i] === 4) {
      surface[i] = 2;
    }
  }

  // 2. Tone 3 + Tone 3 sandhi (consecutive 3s become 2...2 3)
  let runStart = -1;
  for (let i = 0; i <= surface.length; i++) {
    if (i < surface.length && surface[i] === 3) {
      if (runStart === -1) runStart = i;
    } else {
      if (runStart !== -1 && i - runStart >= 2) {
        for (let j = runStart; j < i - 1; j++) {
          surface[j] = 2;
        }
      }
      runStart = -1;
    }
  }

  // 3. Identify half-3rd positions (3 before non-final 1/2/4/0)
  const halfThirdIndices = [];
  for (let i = 0; i < surface.length - 1; i++) {
    if (surface[i] === 3 && surface[i + 1] !== 3) {
      halfThirdIndices.push(i);
    }
  }

  return {
    baseTones,
    surfaceTones: surface,
    baseString: baseTones.join(''),
    surfaceString: surface.join(''),
    halfThirdIndices,
  };
}

// ============================================================================
// 3. Levenshtein CER & Layer 1..5 Gate Implementations
// ============================================================================

export function normalizeForCer(text, latinExceptions = []) {
  let out = String(text || '').toLowerCase();
  for (const ex of latinExceptions) {
    if (ex) {
      out = out.replace(new RegExp(ex.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '');
    }
  }
  return out.replace(/[\s\p{P}\p{S}]+/gu, '');
}

export function levenshteinDistance(a, b) {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  let curr = new Array(n + 1).fill(0);
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, curr] = [curr, prev];
  }
  return prev[n];
}

/**
 * Layer 1 (G0): Format integrity, duration, silence margins, and manifest mapping.
 */
export function runGate0Format(item, mp3Buffer, options = {}) {
  const issues = [];
  const mp3 = inspectMp3Buffer(mp3Buffer);
  if (!mp3.valid) {
    return {
      gate: 'G0',
      status: 'FAIL',
      issues: [`INVALID_MP3:${mp3.reason}`],
      metrics: mp3,
    };
  }

  const expectedSampleRate = options.expectedSampleRate ?? 24000;
  const allowedBitrates = options.expectedBitrate != null ? [options.expectedBitrate] : [48, 64];
  const requireMono = options.requireMono ?? true;

  if (mp3.byteLength < 200) issues.push(`FILE_TOO_SMALL:${mp3.byteLength}`);
  if (mp3.sampleRate !== expectedSampleRate) issues.push(`SAMPLE_RATE_MISMATCH:${mp3.sampleRate}!=${expectedSampleRate}`);
  if (!allowedBitrates.some((br) => Math.abs(mp3.bitrateKbps - br) <= 4)) {
    issues.push(`BITRATE_MISMATCH:${mp3.bitrateKbps}!=${allowedBitrates.join('|')}`);
  }
  if (requireMono && !mp3.mono) issues.push('NOT_MONO');

  const syllables = countSpokenSyllables(item.text, item.lang || 'zh');
  const minDur = syllables <= 3 ? 0.25 : 0.8;
  if (mp3.durationSec < minDur) {
    issues.push(`DURATION_TOO_SHORT:${mp3.durationSec}s<${minDur}s`);
  }

  if (options.silenceMs) {
    const maxSilenceMs = options.maxSilenceMs ?? 200;
    if (options.silenceMs.leading > maxSilenceMs) {
      issues.push(`LEADING_SILENCE_EXCESS:${options.silenceMs.leading}ms>${maxSilenceMs}ms`);
    }
    if (options.silenceMs.trailing > maxSilenceMs) {
      issues.push(`TRAILING_SILENCE_EXCESS:${options.silenceMs.trailing}ms>${maxSilenceMs}ms`);
    }
  }

  if (options.expectedPath && options.actualPath && options.expectedPath !== options.actualPath) {
    issues.push(`PATH_MISMATCH:${options.actualPath}!=${options.expectedPath}`);
  }

  return {
    gate: 'G0',
    status: issues.length === 0 ? 'PASS' : 'FAIL',
    issues,
    metrics: { ...mp3, syllables },
  };
}

/**
 * Layer 2 (G1): Source text cleanliness + Reverse-ASR transcript verification (no spoken artifacts).
 */
export function runGate1TextAndAsr(item, asrResult, options = {}) {
  const issues = [];
  const lang = item.lang || 'zh';
  const latinExceptions = item.latinExceptions || options.latinExceptions || [];

  // Static check on source text first (DT2-013 / YL-044 / YL-048)
  const srcCheck = validateSpokenSourceText(item.text, lang, { latinExceptions });
  if (!srcCheck.ok) {
    issues.push(...srcCheck.errors.map((e) => `SOURCE_${e}`));
  }

  if (!asrResult) {
    if (options.requireAsr !== false) {
      issues.push('MISSING_ASR_VERIFICATION');
    }
    return {
      gate: 'G1',
      status: issues.length === 0 ? 'PASS' : 'FAIL',
      issues,
      warnings: srcCheck.warnings,
      metrics: { cer: null },
    };
  }

  // YL-047 / DT2-016 mandatory ASR rules for ZH: lock language="zh" + trim silence first
  if (lang === 'zh') {
    if (asrResult.language !== 'zh') {
      issues.push(`ASR_LANGUAGE_NOT_LOCKED:${asrResult.language || 'unset'}`);
    }
    if (asrResult.silenceTrimmed !== true) {
      issues.push('ASR_SILENCE_NOT_TRIMMED');
    }
  }

  const transcript = String(asrResult.transcript || '');
  const expectedLower = String(item.text || '').toLowerCase();
  const transcriptLower = transcript.toLowerCase();

  // Check forbidden spoken artifacts ("下划线", "字幕", "backslash", etc.)
  for (const artifact of FORBIDDEN_SPOKEN_ARTIFACTS) {
    if (transcriptLower.includes(artifact) && !expectedLower.includes(artifact)) {
      issues.push(`FORBIDDEN_SPOKEN_ARTIFACT:${artifact}`);
    }
  }

  const normExpected = normalizeForCer(item.text, latinExceptions);
  const normActual = normalizeForCer(transcript, latinExceptions);
  const dist = levenshteinDistance(normExpected, normActual);
  const cer = normExpected.length > 0 ? dist / normExpected.length : 0;

  const syllables = countSpokenSyllables(item.text, lang);
  const maxCer = syllables <= 3 ? 0 : (options.maxSentenceCer ?? 0.02);
  if (cer > maxCer) {
    issues.push(`CER_EXCEEDED:${(cer * 100).toFixed(2)}%>${(maxCer * 100).toFixed(1)}%`);
  }

  return {
    gate: 'G1',
    status: issues.length === 0 ? 'PASS' : 'FAIL',
    issues,
    warnings: srcCheck.warnings,
    metrics: { cer: Number(cer.toFixed(4)), normExpected, normActual },
  };
}

// ============================================================================
// 4. Layer 3 (G2/G3): Pure-JS YIN F0 Pitch Extraction & Mandarin Tone Classifier
// ============================================================================

/**
 * Pure-JS YIN F0 estimator on Float32Array PCM samples.
 * Returns per-frame `{ timeSec, f0Hz, rms, voiced }`.
 */
export function extractF0Track(samples, sampleRate = 24000, options = {}) {
  const frameSize = options.frameSize ?? Math.round(sampleRate * 0.032); // 32ms window
  const hopSize = options.hopSize ?? Math.round(sampleRate * 0.01); // 10ms hop
  const minHz = options.minHz ?? 75;
  const maxHz = options.maxHz ?? 500;
  const threshold = options.yinThreshold ?? 0.18;
  const minRms = options.minRms ?? 0.015;

  const tauMin = Math.max(2, Math.floor(sampleRate / maxHz));
  const tauMax = Math.min(Math.floor(frameSize / 2) - 1, Math.ceil(sampleRate / minHz));
  const frames = [];

  for (let start = 0; start + frameSize <= samples.length; start += hopSize) {
    let sumSq = 0;
    for (let i = 0; i < frameSize; i++) {
      const v = samples[start + i];
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / frameSize);
    const timeSec = (start + frameSize / 2) / sampleRate;

    if (rms < minRms || tauMax <= tauMin) {
      frames.push({ timeSec, f0Hz: 0, rms, voiced: false });
      continue;
    }

    // YIN difference function d(tau)
    const diff = new Float32Array(tauMax + 1);
    for (let tau = 1; tau <= tauMax; tau++) {
      let s = 0;
      for (let i = 0; i < frameSize - tau; i++) {
        const delta = samples[start + i] - samples[start + i + tau];
        s += delta * delta;
      }
      diff[tau] = s;
    }

    // Cumulative mean normalized difference d'(tau)
    const cmndf = new Float32Array(tauMax + 1);
    cmndf[0] = 1;
    let runningSum = 0;
    for (let tau = 1; tau <= tauMax; tau++) {
      runningSum += diff[tau];
      cmndf[tau] = runningSum > 0 ? (diff[tau] * tau) / runningSum : 1;
    }

    // Absolute threshold search for first local minimum
    let bestTau = -1;
    for (let tau = tauMin; tau <= tauMax; tau++) {
      if (cmndf[tau] < threshold) {
        while (tau + 1 <= tauMax && cmndf[tau + 1] < cmndf[tau]) tau++;
        bestTau = tau;
        break;
      }
    }

    if (bestTau === -1) {
      frames.push({ timeSec, f0Hz: 0, rms, voiced: false });
      continue;
    }

    // Parabolic interpolation around bestTau
    let refinedTau = bestTau;
    if (bestTau > tauMin && bestTau < tauMax) {
      const s0 = cmndf[bestTau - 1];
      const s1 = cmndf[bestTau];
      const s2 = cmndf[bestTau + 1];
      const denom = 2 * (2 * s1 - s2 - s0);
      if (Math.abs(denom) > 1e-6) {
        refinedTau = bestTau + (s0 - s2) / denom;
      }
    }

    const f0Hz = sampleRate / refinedTau;
    const voiced = f0Hz >= minHz && f0Hz <= maxHz;
    frames.push({ timeSec, f0Hz: voiced ? f0Hz : 0, rms, voiced });
  }

  return frames;
}

/**
 * Classify a single syllable's F0 contour (array of voiced Hz points) relative to speaker median F0.
 * Returns `{ predictedTone, confidence, borderline, features }`.
 */
export function classifySyllableToneContour(f0HzList, speakerMedianHz, options = {}) {
  const valid = f0HzList.filter((v) => v > 50);
  if (valid.length < 3 || !speakerMedianHz || speakerMedianHz <= 0) {
    return { predictedTone: null, confidence: 0, borderline: true, features: null };
  }

  // Convert Hz -> semitones relative to speaker median
  const st = valid.map((f) => 12 * Math.log2(f / speakerMedianHz));
  const n = st.length;
  const meanSt = st.reduce((a, b) => a + b, 0) / n;
  const minSt = Math.min(...st);
  const maxSt = Math.max(...st);
  const minIdx = st.indexOf(minSt);

  // Linear regression slope (total semitone delta from start to end)
  const meanX = (n - 1) / 2;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (i - meanX) * (st[i] - meanSt);
    den += (i - meanX) * (i - meanX);
  }
  const slopePerFrame = den > 0 ? num / den : 0;
  const totalDeltaSt = slopePerFrame * (n - 1);

  const startSt = st[0];
  const endSt = st[n - 1];
  const dipDepthSt = Math.min(startSt - minSt, endSt - minSt);
  const hasInteriorDip = minIdx > 0 && minIdx < n - 1 && dipDepthSt >= 0.9;

  const features = {
    meanSt: Number(meanSt.toFixed(2)),
    minSt: Number(minSt.toFixed(2)),
    maxSt: Number(maxSt.toFixed(2)),
    totalDeltaSt: Number(totalDeltaSt.toFixed(2)),
    dipDepthSt: Number(dipDepthSt.toFixed(2)),
    frameCount: n,
  };

  // Neutral tone (short & low energy when signaled)
  if (options.isShortLowEnergy) {
    return { predictedTone: 0, confidence: 0.85, borderline: false, features };
  }

  // Tone 3: clear dipping contour OR low-flat half-3rd (when expected in half-3rd slot or very low)
  if (hasInteriorDip && minSt <= -0.8) {
    const borderline = dipDepthSt < 1.1; // YL-046 depth threshold ≥ 1 semitone
    return { predictedTone: 3, confidence: borderline ? 0.6 : 0.9, borderline, features };
  }
  if (minSt <= -1.8 && meanSt <= -1.0 && Math.abs(totalDeltaSt) < 2.2) {
    return { predictedTone: 3, confidence: 0.8, borderline: false, features };
  }

  // Tone 4: clear falling contour
  if (totalDeltaSt <= -1.8) {
    const borderline = totalDeltaSt > -2.2;
    return { predictedTone: 4, confidence: borderline ? 0.6 : 0.9, borderline, features };
  }

  // Tone 2: clear rising contour
  if (totalDeltaSt >= 1.5) {
    const borderline = totalDeltaSt < 2.0;
    return { predictedTone: 2, confidence: borderline ? 0.6 : 0.9, borderline, features };
  }

  // Tone 1: high & flat
  if (Math.abs(totalDeltaSt) < 1.5 && meanSt >= -0.3) {
    const borderline = meanSt < 0.4;
    return { predictedTone: 1, confidence: borderline ? 0.6 : 0.9, borderline, features };
  }

  // Ambiguous fallback (low-ish flat -> possible half-3rd)
  return {
    predictedTone: meanSt < -0.5 ? 3 : 1,
    confidence: 0.45,
    borderline: true,
    features,
  };
}

/**
 * Segment voiced F0 track into N syllable contours (equal-voiced-time fallback when energy dips don't split cleanly).
 */
export function segmentTrackIntoSyllables(frames, expectedCount) {
  const voiced = frames.filter((f) => f.voiced && f.f0Hz > 50);
  if (!voiced.length || expectedCount <= 0) return [];
  const segments = [];
  for (let i = 0; i < expectedCount; i++) {
    const a = Math.floor((i * voiced.length) / expectedCount);
    const b = Math.floor(((i + 1) * voiced.length) / expectedCount);
    segments.push(voiced.slice(a, Math.max(a + 1, b)));
  }
  return segments;
}

/**
 * Layer 3 (G2/G3): Mandarin tone gate using F0 contour (NEVER trusts ASR alone!).
 * Accepts either:
 *   - `f0Input.pcmSamples` (Float32Array) + `f0Input.sampleRate`
 *   - `f0Input.syllableContours` (pre-extracted array of `{ f0Hz: number[], isShortLowEnergy?: boolean }`)
 *   - `f0Input.speakerMedianHz`
 */
export function runGate23ToneF0(item, f0Input, options = {}) {
  const lang = item.lang || 'zh';
  if (lang !== 'zh') {
    return { gate: 'G3', status: 'PASS', issues: [], metrics: { skipped: 'non-zh' } };
  }

  const sandhi = item.expectedSurfaceTones
    ? {
        surfaceTones: Array.isArray(item.expectedSurfaceTones)
          ? item.expectedSurfaceTones
          : String(item.expectedSurfaceTones).split('').map(Number),
        halfThirdIndices: item.halfThirdIndices || [],
      }
    : computeZhSurfaceTones(item.text, item.pinyin || '');

  const expected = sandhi.surfaceTones;
  if (!expected.length) {
    return { gate: 'G3', status: 'FAIL', issues: ['NO_EXPECTED_TONES'], metrics: {} };
  }

  // Policy: NEVER trust ASR alone for tone validation!
  if (!f0Input || (!f0Input.pcmSamples && !f0Input.syllableContours)) {
    return {
      gate: 'G3',
      status: 'FAIL',
      issues: ['MISSING_F0_VERIFICATION_ASR_NOT_TRUSTED'],
      metrics: { expectedTones: expected.join('') },
    };
  }

  let syllableContours = f0Input.syllableContours;
  let speakerMedianHz = f0Input.speakerMedianHz;

  if (!syllableContours && f0Input.pcmSamples) {
    const track = extractF0Track(f0Input.pcmSamples, f0Input.sampleRate || 24000);
    const voicedHz = track.filter((f) => f.voiced).map((f) => f.f0Hz).sort((a, b) => a - b);
    if (!voicedHz.length) {
      return { gate: 'G3', status: 'FAIL', issues: ['NO_VOICED_F0_DETECTED'], metrics: {} };
    }
    speakerMedianHz = speakerMedianHz || voicedHz[Math.floor(voicedHz.length / 2)];
    const segs = segmentTrackIntoSyllables(track, expected.length);
    const avgRms = track.filter((f) => f.voiced).reduce((s, f) => s + f.rms, 0) / voicedHz.length;
    syllableContours = segs.map((seg) => {
      const segRms = seg.reduce((s, f) => s + f.rms, 0) / Math.max(1, seg.length);
      return {
        f0Hz: seg.map((f) => f.f0Hz),
        isShortLowEnergy: seg.length <= 5 && segRms < avgRms * 0.65,
      };
    });
  }

  if (!speakerMedianHz) {
    const allHz = syllableContours.flatMap((c) => c.f0Hz).filter((v) => v > 50).sort((a, b) => a - b);
    speakerMedianHz = allHz.length ? allHz[Math.floor(allHz.length / 2)] : 200;
  }

  const tier = String(item.tier || 'A').toUpperCase();
  const isStrictTargetTier = ['B', 'C', 'D'].includes(tier);
  const targetIndices = new Set(item.targetSyllableIndices || []);
  const halfThirdSet = new Set(sandhi.halfThirdIndices || []);

  const perSyllable = [];
  let matched = 0;
  let borderlineCount = 0;
  const issues = [];

  for (let i = 0; i < expected.length; i++) {
    const expTone = expected[i];
    const seg = syllableContours[i] || { f0Hz: [] };
    const cls = classifySyllableToneContour(seg.f0Hz, speakerMedianHz, {
      isShortLowEnergy: seg.isShortLowEnergy,
    });

    // Accept low-flat for half-3rd or neutral tone following previous syllable
    let ok = cls.predictedTone === expTone;
    if (!ok && expTone === 3 && halfThirdSet.has(i) && cls.features && cls.features.meanSt <= -0.8) {
      ok = true;
    }
    if (!ok && expTone === 0 && seg.isShortLowEnergy) {
      ok = true;
    }

    if (ok) matched++;
    if (cls.borderline) borderlineCount++;

    perSyllable.push({
      index: i,
      expected: expTone,
      predicted: cls.predictedTone,
      ok,
      borderline: cls.borderline,
      features: cls.features,
    });

    if (!ok && isStrictTargetTier && (targetIndices.size === 0 || targetIndices.has(i))) {
      issues.push(`TARGET_TONE_MISMATCH_AT_${i}:expected=${expTone},got=${cls.predictedTone}`);
    }
  }

  const matchRatio = matched / expected.length;
  const minRatio = isStrictTargetTier ? 1.0 : (options.minToneMatchRatio ?? 0.9);
  if (matchRatio < minRatio && issues.length === 0) {
    issues.push(`TONE_MATCH_BELOW_THRESHOLD:${(matchRatio * 100).toFixed(1)}%<${(minRatio * 100).toFixed(0)}%`);
  }

  let status = 'PASS';
  if (issues.length > 0) {
    // Only borderline near-threshold cases without hard mismatches get F0-mo
    const allMismatchesBorderline = perSyllable.filter((s) => !s.ok).every((s) => s.borderline);
    status = allMismatchesBorderline && !isStrictTargetTier ? 'F0-mo' : 'FAIL';
  } else if (borderlineCount > 0 && isStrictTargetTier) {
    status = 'F0-mo';
  }

  return {
    gate: 'G3',
    status,
    issues,
    metrics: {
      expectedTones: expected.join(''),
      predictedTones: perSyllable.map((s) => (s.predicted === null ? '?' : s.predicted)).join(''),
      matchRatio: Number(matchRatio.toFixed(4)),
      speakerMedianHz: Number(speakerMedianHz.toFixed(1)),
      perSyllable,
    },
  };
}

/**
 * Layer 4 (G4): Speaking rate gate (measured on voiced duration after silence trim).
 * - Hard ceiling: ≤ 4.0 syl/s for ALL ZH sentences (YL-045 / KHOI-AM-THANH item 4).
 * - Pilot HSK1 target bands: normal 2.40–2.93 syl/s; slow 1.87–2.29 syl/s; split 250–700 ms/syl.
 */
export function runGate4SpeakingRate(item, voicedDurationSec, options = {}) {
  const lang = item.lang || 'zh';
  const variant = item.variant || 'normal';
  const syllables = countSpokenSyllables(item.text, lang);
  const issues = [];

  if (!voicedDurationSec || voicedDurationSec <= 0) {
    return {
      gate: 'G4',
      status: 'FAIL',
      issues: ['INVALID_VOICED_DURATION'],
      metrics: { syllables, voicedDurationSec, sylPerSec: null },
    };
  }

  // Split variant (word <= 3 syllables): check 250–700 ms per syllable (excluding <break>)
  if (variant === 'split') {
    const breakMs = options.totalBreakMs ?? Math.max(0, syllables - 1) * 250;
    const speechMs = Math.max(1, voicedDurationSec * 1000 - breakMs);
    const msPerSyl = speechMs / Math.max(1, syllables);
    if (msPerSyl < 250 || msPerSyl > 700) {
      issues.push(`SPLIT_SYLLABLE_DURATION_OUT_OF_BAND:${msPerSyl.toFixed(0)}ms`);
    }
    return {
      gate: 'G4',
      status: issues.length === 0 ? 'PASS' : 'FAIL',
      issues,
      metrics: { syllables, voicedDurationSec, msPerSyl: Number(msPerSyl.toFixed(1)) },
    };
  }

  const sylPerSec = syllables / voicedDurationSec;

  // For short words (<4 syllables), only ensure not impossibly fast
  if (syllables < 4) {
    if (sylPerSec > 6.5) issues.push(`WORD_RATE_TOO_FAST:${sylPerSec.toFixed(2)}`);
    return {
      gate: 'G4',
      status: issues.length === 0 ? 'PASS' : 'FAIL',
      issues,
      metrics: { syllables, voicedDurationSec, sylPerSec: Number(sylPerSec.toFixed(2)) },
    };
  }

  // Hard ceiling from KHOI-AM-THANH item 4 & YL-045: ≤ 4.0 syl/s for all ZH sentences
  const hardCeiling = options.maxSyllablesPerSec ?? 4.0;
  if (lang === 'zh' && sylPerSec > hardCeiling) {
    issues.push(`RATE_EXCEEDS_HARD_CEILING:${sylPerSec.toFixed(2)}>${hardCeiling}`);
  }

  // Strict HSK1 pilot bands when enabled
  if (options.strictHsk1Band) {
    if (variant === 'normal' && (sylPerSec < 2.4 || sylPerSec > 2.93)) {
      issues.push(`HSK1_NORMAL_RATE_OUT_OF_BAND:${sylPerSec.toFixed(2)} not in [2.40,2.93]`);
    }
    if (variant === 'slow' && (sylPerSec < 1.87 || sylPerSec > 2.29)) {
      issues.push(`HSK1_SLOW_RATE_OUT_OF_BAND:${sylPerSec.toFixed(2)} not in [1.87,2.29]`);
    }
  } else if (variant === 'slow') {
    // General slow variant (0.75–0.8x): must be clearly slower than normal ceiling (≤ 3.2 syl/s)
    if (sylPerSec > 3.2) {
      issues.push(`SLOW_VARIANT_TOO_FAST:${sylPerSec.toFixed(2)}>3.20`);
    }
    if (options.normalSylPerSec) {
      const ratio = sylPerSec / options.normalSylPerSec;
      if (ratio < 0.65 || ratio > 0.88) {
        issues.push(`SLOW_RATIO_OUT_OF_BAND:${ratio.toFixed(2)} not in [0.65,0.88]`);
      }
    }
  }

  return {
    gate: 'G4',
    status: issues.length === 0 ? 'PASS' : 'FAIL',
    issues,
    metrics: { syllables, voicedDurationSec: Number(voicedDurationSec.toFixed(3)), sylPerSec: Number(sylPerSec.toFixed(2)) },
  };
}

/**
 * Layer 5 (G5): Required variant completeness (normal + mandatory slow 0.75–0.8x for ZH >= 11 syllables).
 */
export function runGate5Variants(item, availableVariants = {}, options = {}) {
  const lang = item.lang || 'zh';
  const syllables = countSpokenSyllables(item.text, lang);
  const issues = [];

  const required = new Set(item.requiredVariants || ['normal']);
  // Mandatory rule from KHOI-AM-THANH item 4 & YL-045: ZH sentences >= 11 syllables MUST have slow 0.75–0.8x
  if (lang === 'zh' && syllables >= 11) {
    required.add('slow');
  }
  if (options.requireSplitForShortWords && lang === 'zh' && syllables > 0 && syllables <= 3) {
    required.add('split');
  }

  for (const v of required) {
    const info = availableVariants[v];
    if (!info || !info.exists) {
      issues.push(
        v === 'slow' && syllables >= 11
          ? `MISSING_MANDATORY_SLOW_VARIANT_GE11:${syllables}_syllables`
          : `MISSING_REQUIRED_VARIANT:${v}`,
      );
    } else if (info.gateVerdict && info.gateVerdict !== 'PASS') {
      issues.push(`VARIANT_FAILED_GATE:${v}:${info.gateVerdict}`);
    }
  }

  // Verify slow/normal duration ratio if both exist (slow should be ~1.20–1.40x duration of normal => 0.71–0.83x speed)
  if (availableVariants.normal?.durationSec > 0 && availableVariants.slow?.durationSec > 0) {
    const speedRatio = availableVariants.normal.durationSec / availableVariants.slow.durationSec;
    if (speedRatio < 0.65 || speedRatio > 0.88) {
      issues.push(`SLOW_SPEED_RATIO_OUT_OF_BAND:${speedRatio.toFixed(2)}x (expected 0.75-0.80x)`);
    }
  }

  return {
    gate: 'G5',
    status: issues.length === 0 ? 'PASS' : 'FAIL',
    issues,
    metrics: { syllables, requiredVariants: [...required] },
  };
}

// ============================================================================
// 5. Full 5-Layer Evaluator & Strict Promotion-to-Repo Gate
// ============================================================================

/**
 * Evaluate all 5 layers for a candidate audio item.
 * Verdict is 'PASS' ONLY when G0..G5 all pass (or 'HUMAN_REVIEW' if only G3 is F0-mo).
 * Otherwise 'QUARANTINE' — file is NEVER allowed into `public/audio/`.
 */
export function evaluateAudioCandidate(candidate, options = {}) {
  const g0 = runGate0Format(candidate.item, candidate.mp3Buffer, options.g0);
  const g1 = runGate1TextAndAsr(candidate.item, candidate.asrResult, options.g1);
  const g3 = runGate23ToneF0(candidate.item, candidate.f0Input, options.g3);
  const voicedDuration =
    candidate.voicedDurationSec ??
    (g0.metrics?.durationSec ? Math.max(0.1, g0.metrics.durationSec - (options.estimatedEdgeSilenceSec ?? 0.2)) : 0);
  const g4 = runGate4SpeakingRate(candidate.item, voicedDuration, options.g4);
  const g5 = runGate5Variants(candidate.item, candidate.variants || { [candidate.item.variant || 'normal']: { exists: g0.status === 'PASS', durationSec: g0.metrics?.durationSec } }, options.g5);

  const gates = { G0: g0, G1: g1, G3: g3, G4: g4, G5: g5 };
  const statuses = Object.values(gates).map((g) => g.status);

  let verdict = 'PASS';
  if (statuses.includes('FAIL')) {
    verdict = 'QUARANTINE';
  } else if (statuses.includes('F0-mo')) {
    verdict = 'HUMAN_REVIEW';
  }

  return {
    itemId: candidate.item.id || candidate.item.text,
    verdict,
    canPromoteToRepo: verdict === 'PASS',
    gates,
    failedGates: Object.entries(gates)
      .filter(([, g]) => g.status !== 'PASS')
      .map(([k, g]) => ({ gate: k, status: g.status, issues: g.issues })),
  };
}

/**
 * Strict Promotion Gate: copies staging MP3 -> production `targetAbsPath` ONLY if `evaluation.canPromoteToRepo === true`.
 * If failed, preserves existing target file untouched and writes quarantine entry to optional ledger file.
 */
export function promoteAudioIfPassed({ stagingPath, targetPath, evaluation, ledgerPath }) {
  const record = {
    item_id: evaluation.itemId,
    staging_path: stagingPath,
    target_path: targetPath,
    verdict: evaluation.verdict,
    promoted: false,
    failed_gates: evaluation.failedGates,
    updated_at: new Date().toISOString(),
  };

  if (evaluation.canPromoteToRepo) {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.copyFileSync(stagingPath, targetPath);
    record.promoted = true;
  }

  if (ledgerPath) {
    fs.mkdirSync(path.dirname(ledgerPath), { recursive: true });
    fs.appendFileSync(ledgerPath, JSON.stringify(record) + '\n', 'utf8');
  }

  return record;
}

/**
 * Optional ffprobe silence/format helper (used automatically on Linux/Gaia machines with ffmpeg installed).
 */
export function probeAudioWithFfprobe(filePath) {
  try {
    const out = execFileSync(
      'ffprobe',
      ['-v', 'error', '-show_entries', 'format=duration,bit_rate:stream=sample_rate,channels', '-of', 'json', filePath],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    );
    return JSON.parse(out);
  } catch {
    return null;
  }
}

/**
 * Format batch evaluation results into `pilot-gate-results.csv` (matching pilot-package.md Mục 3).
 */
export function formatGateResultsCsv(evaluations) {
  const header = 'item_id,verdict,G0,G1,G3,G4,G5,cer,tones_expected,tones_predicted,syl_per_sec,notes';
  const rows = evaluations.map((ev) => {
    const notes = ev.failedGates.map((f) => `${f.gate}:${f.issues.join('|')}`).join('; ');
    const cols = [
      ev.itemId,
      ev.verdict,
      ev.gates.G0.status,
      ev.gates.G1.status,
      ev.gates.G3.status,
      ev.gates.G4.status,
      ev.gates.G5.status,
      ev.gates.G1.metrics?.cer ?? '',
      ev.gates.G3.metrics?.expectedTones ?? '',
      ev.gates.G3.metrics?.predictedTones ?? '',
      ev.gates.G4.metrics?.sylPerSec ?? '',
      `"${notes.replace(/"/g, '""')}"`,
    ];
    return cols.join(',');
  });
  return [header, ...rows].join('\n') + '\n';
}

/**
 * Measure active speech RMS dBFS & peak dBFS on Float32Array PCM samples (YL-067).
 */
export function measurePcmLoudness(samples, sampleRate = 24000, options = {}) {
  const frameLen = Math.max(1, Math.round(sampleRate * ((options.frameMs ?? 20) / 1000)));
  const nFrames = Math.max(1, Math.floor(samples.length / frameLen));
  const frameRms = [];
  let peakRms = 0;
  let peakAmp = 0;

  for (let i = 0; i < samples.length; i++) {
    const a = Math.abs(samples[i]);
    if (a > peakAmp) peakAmp = a;
  }

  for (let f = 0; f < nFrames; f++) {
    let sumSq = 0;
    const base = f * frameLen;
    for (let j = 0; j < frameLen; j++) {
      const v = samples[base + j] ?? 0;
      sumSq += v * v;
    }
    const r = Math.sqrt(sumSq / frameLen + 1e-12);
    frameRms.push(r);
    if (r > peakRms) peakRms = r;
  }

  const thresh = Math.max(0.004, peakRms * Math.pow(10, -35 / 20));
  let activeSumSq = 0;
  let activeFrames = 0;
  for (let f = 0; f < nFrames; f++) {
    if (frameRms[f] >= thresh) {
      activeSumSq += frameRms[f] * frameRms[f];
      activeFrames++;
    }
  }
  const activeRms = activeFrames > 0 ? Math.sqrt(activeSumSq / activeFrames) : peakRms;
  const activeRmsDbfs = Number((20 * Math.log10(Math.max(activeRms, 1e-9))).toFixed(2));
  const peakDbfs = Number((20 * Math.log10(Math.max(peakAmp, 1e-9))).toFixed(2));
  return { activeRmsDbfs, peakDbfs, activeFrames, totalFrames: nFrames };
}

/**
 * Layer 6 (G6 — YL-067): Loudness consistency & digital clipping gate.
 * Accepts either pre-measured `{ activeRmsDbfs, peakDbfs }` or raw `Float32Array` PCM.
 */
export function runGate6Loudness(pcmOrMetrics, options = {}) {
  const targetDbfs = options.targetDbfs ?? -18.0;
  const toleranceDb = options.toleranceDb ?? 3.5;
  const maxPeakDbfs = options.maxPeakDbfs ?? -0.1;

  const metrics =
    pcmOrMetrics instanceof Float32Array || Array.isArray(pcmOrMetrics)
      ? measurePcmLoudness(pcmOrMetrics, options.sampleRate ?? 24000)
      : {
          activeRmsDbfs: Number(pcmOrMetrics?.activeRmsDbfs ?? pcmOrMetrics?.active_rms_dbfs),
          peakDbfs: Number(pcmOrMetrics?.peakDbfs ?? pcmOrMetrics?.peak_dbfs),
        };

  const issues = [];
  if (!Number.isFinite(metrics.activeRmsDbfs)) {
    issues.push('MISSING_LOUDNESS_METRIC');
  } else {
    const delta = Number((metrics.activeRmsDbfs - targetDbfs).toFixed(2));
    if (Math.abs(delta) > toleranceDb) {
      issues.push(`LOUDNESS_OUT_OF_BAND:${metrics.activeRmsDbfs}dBFS(target=${targetDbfs}±${toleranceDb})`);
    }
  }
  if (Number.isFinite(metrics.peakDbfs) && metrics.peakDbfs > maxPeakDbfs) {
    issues.push(`PEAK_CLIPPING_RISK:${metrics.peakDbfs}dBFS>${maxPeakDbfs}dBFS`);
  }

  return {
    gate: 'G6',
    status: issues.length === 0 ? 'PASS' : 'FAIL',
    issues,
    metrics: {
      ...metrics,
      targetDbfs,
      toleranceDb,
      maxPeakDbfs,
    },
  };
}

// ============================================================================
// 5b. YL-073: Context Reading Override Dictionary Helper (ZH polyphones / JA kanji)
// ============================================================================

let _cachedTtsOverrides = null;

export function loadTtsReadingOverrides(dictPath = path.join(path.dirname(fileURLToPath(import.meta.url)), 'tts-reading-overrides.json')) {
  if (!_cachedTtsOverrides || dictPath !== path.join(path.dirname(fileURLToPath(import.meta.url)), 'tts-reading-overrides.json')) {
    const data = JSON.parse(fs.readFileSync(dictPath, 'utf8'));
    if (dictPath === path.join(path.dirname(fileURLToPath(import.meta.url)), 'tts-reading-overrides.json')) {
      _cachedTtsOverrides = data;
    }
    return data;
  }
  return _cachedTtsOverrides;
}

/**
 * Tra từ điển ép cách đọc theo ngữ cảnh (YL-073) trước khi gọi TTS.
 * Nếu khớp surface (+ expectedReading khi truyền pinyin/reading), trả về chuỗi `spokenText` đã ép đọc.
 */
export function applyTtsReadingOverrides(text, lang, context = {}) {
  const clean = String(text || '').trim();
  if (!clean || (lang !== 'zh' && lang !== 'ja')) {
    return { spokenText: clean, matchedRule: null };
  }
  const dict = loadTtsReadingOverrides();
  const rules = Array.isArray(dict[lang]) ? dict[lang] : [];
  const hint = String(context.expectedReading || context.reading || context.pinyin || '').trim().toLowerCase();

  for (const rule of rules) {
    if (rule.matchMode === 'exact' && clean === rule.surface) {
      if (hint && rule.expectedReading && hint !== rule.expectedReading.toLowerCase()) {
        continue;
      }
      return { spokenText: rule.spokenOverride || clean, matchedRule: rule };
    }
  }
  return { spokenText: clean, matchedRule: null };
}

// ============================================================================
// 6. CLI Entrypoint (inspect single MP3 or batch manifest JSON)
// ============================================================================

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  const fileIdx = args.indexOf('--file');
  if (fileIdx !== -1 && args[fileIdx + 1]) {
    const mp3Path = path.resolve(args[fileIdx + 1]);
    const textIdx = args.indexOf('--text');
    const langIdx = args.indexOf('--lang');
    const text = textIdx !== -1 ? args[textIdx + 1] : '';
    const lang = langIdx !== -1 ? args[langIdx + 1] : 'zh';
    const buf = fs.readFileSync(mp3Path);
    const g0 = runGate0Format({ text, lang }, buf);
    const srcCheck = text ? validateSpokenSourceText(text, lang) : { ok: true, errors: [], warnings: [] };
    const g4 = text && g0.metrics?.durationSec ? runGate4SpeakingRate({ text, lang }, Math.max(0.1, g0.metrics.durationSec - 0.2)) : null;
    console.log(JSON.stringify({ file: mp3Path, G0: g0, sourceTextCheck: srcCheck, G4: g4 }, null, 2));
    if (g0.status !== 'PASS' || !srcCheck.ok || (g4 && g4.status !== 'PASS')) {
      process.exit(1);
    }
  } else {
    console.log('Usage: node scripts/audio-qa-gate.mjs --file <path.mp3> [--text "<source>"] [--lang zh|en|ja]');
  }
}
