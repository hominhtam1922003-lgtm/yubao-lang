/**
 * Lõi trích xuất đường cao độ F0 thuần TypeScript bằng thuật toán YIN (`toneF0Core.ts`) — YL-143 (SPEC-THANH-DIEU.md Mục 3.1).
 *
 * Luật bất biến bắt buộc (`D-07`, `D-13`):
 * - 0 phụ thuộc Node / 0 gọi mạng / 0 tham chiếu bộ nhận dạng giọng nói ASR.
 * - Xử lý thuần trên `Float32Array` PCM trong RAM (tự giải phóng sau câu hỏi, 0 byte audio gửi lên server).
 * - Đủ 5 bước chống vẽ contour sai:
 *   1) Downsample về `16.000 Hz` (lọc boxcar chống aliasing nhẹ),
 *   2) Cắt khoảng lặng VAD theo ngưỡng RMS động (`max(0.012, 0.12 * peakRms)` + đệm 40ms),
 *   3) YIN cửa sổ 32ms / bước 10ms, dải `75–500 Hz` (phủ nam 85Hz, nữ 220Hz, trẻ em 260–420Hz), CMNDF `0.18` + nội suy parabol,
 *   4) Lọc trung vị 5 frame + đo tỉ lệ nhảy octave (`|12 * log2(f[i]/f[i-1])| > 10 st`),
 *   5) Cổng 5 trạng thái `"Không đo được"` (`too-quiet`, `too-short`, `unvoiced-loss`, `octave-unstable`, `too-noisy`)
 *      và chuẩn hoá semitone tương đối `[-7, +7]` so với `speakerMedianHz`.
 */

export interface F0Frame {
  timeSec: number;
  f0Hz: number;
  rms: number;
  voiced: boolean;
  /** Cao độ chuẩn hoá theo semitone tương đối so với speakerMedianHz (chỉ có khi voiced). */
  semitone?: number;
}

export type F0MeasurabilityStatus =
  | 'ok'
  | 'too-quiet'
  | 'too-noisy'
  | 'too-short'
  | 'octave-unstable'
  | 'unvoiced-loss';

export interface NormalizedF0Contour {
  status: F0MeasurabilityStatus;
  speakerMedianHz: number | null;
  voicedRatio: number;
  durationSec: number;
  /** Dãy điểm đã chuẩn hoá [tNorm ∈ 0..1 trên đoạn có tiếng, st ∈ [-7, +7] hoặc null khi vô thanh]. */
  points: Array<{ tNorm: number; st: number | null }>;
  frames: F0Frame[];
  /** Lý do tiếng Việt thân thiện không đổ lỗi khi `status !== 'ok'`. */
  unmeasurableReasonVi?: string;
}

export const F0_TARGET_SAMPLE_RATE = 16_000;
export const F0_WINDOW_SEC = 0.032; // 32ms = 512 mẫu @ 16kHz
export const F0_HOP_SEC = 0.010; // 10ms = 160 mẫu @ 16kHz
export const F0_MIN_HZ = 75;
export const F0_MAX_HZ = 500;
export const F0_YIN_THRESHOLD = 0.18;

const UNMEASURABLE_MESSAGES: Record<Exclude<F0MeasurabilityStatus, 'ok'>, string> = {
  'too-quiet': 'Chưa nghe rõ giọng của bạn — hãy đưa máy gần hơn một chút và đọc to rõ nhé.',
  'too-short': 'Đoạn đọc hơi ngắn nên chưa đủ dữ liệu vẽ đường cao độ — hãy thử đọc chậm rõ thêm chút nhé.',
  'unvoiced-loss': 'Tín hiệu giọng bị ngắt quãng nên chưa vẽ được đường cao độ — hãy thử đọc lại chậm và đều hơn nhé.',
  'octave-unstable': 'Nền có tạp âm hoặc âm bị vỡ nên chưa đo chính xác được — thử lại ở nơi yên tĩnh hơn nhé.',
  'too-noisy': 'Tiếng nền xung quanh đang khá lớn — thử đọc gần micro hơn hoặc ở chỗ yên tĩnh hơn nhé.',
};

function clamp(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  return Math.max(lo, Math.min(hi, v));
}

function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

/** Downsample PCM về `16.000 Hz` bằng bộ lọc trung bình 3 mẫu (boxcar anti-alias) + nội suy tuyến tính. */
export function downsampleTo16kHz(pcm: Float32Array, sampleRate: number): Float32Array {
  if (!pcm || pcm.length === 0) return new Float32Array(0);
  if (sampleRate === F0_TARGET_SAMPLE_RATE) {
    return pcm.slice();
  }
  const ratio = sampleRate / F0_TARGET_SAMPLE_RATE;
  const outLen = Math.max(1, Math.floor(pcm.length / ratio));
  const out = new Float32Array(outLen);
  const n = pcm.length;

  if (ratio > 1) {
    // Boxcar trung bình cục bộ chống aliasing khi giảm tần số lấy mẫu (vd 48kHz / 44.1kHz -> 16kHz)
    const halfWin = Math.max(1, Math.floor(ratio / 2));
    for (let i = 0; i < outLen; i++) {
      const center = Math.floor(i * ratio);
      const lo = Math.max(0, center - halfWin);
      const hi = Math.min(n - 1, center + halfWin);
      let sum = 0;
      for (let k = lo; k <= hi; k++) sum += pcm[k];
      out[i] = sum / (hi - lo + 1);
    }
    return out;
  }

  // Nội suy tuyến tính nếu sampleRate gốc < 16kHz
  for (let i = 0; i < outLen; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const a = pcm[Math.min(idx, n - 1)];
    const b = pcm[Math.min(idx + 1, n - 1)];
    out[i] = a + (b - a) * frac;
  }
  return out;
}

function frameRms(buf: Float32Array, start: number, len: number): number {
  let sum = 0;
  const end = Math.min(buf.length, start + len);
  const count = Math.max(1, end - start);
  for (let i = start; i < end; i++) {
    const s = buf[i];
    sum += s * s;
  }
  return Math.sqrt(sum / count);
}

/** Ước lượng F0 của 1 khung PCM 16kHz bằng thuật toán YIN (CMNDF + nội suy parabol). */
function yinFramePitch(buf: Float32Array, start: number, winSize: number, sampleRate: number): { f0Hz: number; cmndfMin: number } {
  const tauMin = Math.max(2, Math.floor(sampleRate / F0_MAX_HZ));
  const tauMax = Math.min(Math.floor(winSize / 2), Math.ceil(sampleRate / F0_MIN_HZ));
  if (tauMax <= tauMin || start + winSize > buf.length) {
    return { f0Hz: 0, cmndfMin: 1 };
  }

  const diffLen = tauMax + 1;
  const diff = new Float32Array(diffLen);
  const cmndf = new Float32Array(diffLen);
  cmndf[0] = 1;

  const half = Math.floor(winSize / 2);
  let runningSum = 0;
  for (let tau = 1; tau <= tauMax; tau++) {
    let sum = 0;
    for (let j = 0; j < half; j++) {
      const d = buf[start + j] - buf[start + j + tau];
      sum += d * d;
    }
    diff[tau] = sum;
    runningSum += sum;
    cmndf[tau] = runningSum > 0 ? (diff[tau] * tau) / runningSum : 1;
  }

  // Tìm cực tiểu đầu tiên rơi dưới ngưỡng YIN_THRESHOLD trong dải [tauMin, tauMax]
  let bestTau = -1;
  let bestVal = 1;
  for (let tau = tauMin; tau <= tauMax; tau++) {
    if (cmndf[tau] < F0_YIN_THRESHOLD) {
      while (tau + 1 <= tauMax && cmndf[tau + 1] < cmndf[tau]) {
        tau += 1;
      }
      bestTau = tau;
      bestVal = cmndf[tau];
      break;
    }
    if (cmndf[tau] < bestVal) {
      bestVal = cmndf[tau];
    }
  }

  if (bestTau < 0) {
    return { f0Hz: 0, cmndfMin: bestVal };
  }

  // Nội suy parabol quanh bestTau để đạt độ chính xác < 0.05 semitone
  let refinedTau = bestTau;
  if (bestTau > tauMin && bestTau < tauMax) {
    const s0 = cmndf[bestTau - 1];
    const s1 = cmndf[bestTau];
    const s2 = cmndf[bestTau + 1];
    const denom = 2 * (2 * s1 - s2 - s0);
    if (Math.abs(denom) > 1e-9) {
      refinedTau = bestTau + clamp((s2 - s0) / denom, -0.5, 0.5);
    }
  }

  const f0Hz = refinedTau > 0 ? sampleRate / refinedTau : 0;
  if (f0Hz < F0_MIN_HZ || f0Hz > F0_MAX_HZ) {
    return { f0Hz: 0, cmndfMin: bestVal };
  }
  return { f0Hz, cmndfMin: bestVal };
}

/**
 * Trích đường cao độ F0 chuẩn hoá theo semitone tương đối (`extractNormalizedF0Contour` — SPEC-THANH-DIEU Mục 3.1).
 * Đạt độ ổn định đa giọng nói (nam 110 Hz, nữ 220 Hz, trẻ em 320 Hz chênh < 0,3 semitone trên cùng thanh điệu)
 * và chặn tuyệt đối vẽ contour bừa với tín hiệu câm / quá ngắn / ồn / nhảy octave.
 */
export function extractNormalizedF0Contour(
  pcm: Float32Array,
  sampleRate: number,
  opts?: { syllableCount?: number },
): NormalizedF0Contour {
  const syllableCount = Math.max(1, Math.round(opts?.syllableCount ?? 1));
  const fail = (
    status: Exclude<F0MeasurabilityStatus, 'ok'>,
    durationSec = 0,
    voicedRatio = 0,
    frames: F0Frame[] = [],
  ): NormalizedF0Contour => ({
    status,
    speakerMedianHz: null,
    voicedRatio: Number(voicedRatio.toFixed(4)),
    durationSec: Number(durationSec.toFixed(4)),
    points: [],
    frames,
    unmeasurableReasonVi: UNMEASURABLE_MESSAGES[status],
  });

  if (!pcm || pcm.length < 32 || !Number.isFinite(sampleRate) || sampleRate <= 0) {
    return fail('too-quiet');
  }

  const sig = downsampleTo16kHz(pcm, sampleRate);
  const winSize = Math.round(F0_WINDOW_SEC * F0_TARGET_SAMPLE_RATE); // 512
  const hopSize = Math.round(F0_HOP_SEC * F0_TARGET_SAMPLE_RATE); // 160
  if (sig.length < winSize) {
    return fail('too-short', sig.length / F0_TARGET_SAMPLE_RATE);
  }

  // Bước 1: Tính RMS trên toàn bộ các khung để chạy VAD & đo SNR
  const frameStarts: number[] = [];
  const frameRmsList: number[] = [];
  let peakRms = 0;
  for (let pos = 0; pos + winSize <= sig.length; pos += hopSize) {
    const r = frameRms(sig, pos, winSize);
    frameStarts.push(pos);
    frameRmsList.push(r);
    if (r > peakRms) peakRms = r;
  }

  if (peakRms < 0.015) {
    return fail('too-quiet', sig.length / F0_TARGET_SAMPLE_RATE);
  }

  const vadThreshold = Math.max(0.012, 0.12 * peakRms);
  let firstActive = -1;
  let lastActive = -1;
  for (let i = 0; i < frameRmsList.length; i++) {
    if (frameRmsList[i] >= vadThreshold) {
      if (firstActive < 0) firstActive = i;
      lastActive = i;
    }
  }
  if (firstActive < 0 || lastActive < firstActive) {
    return fail('too-quiet', sig.length / F0_TARGET_SAMPLE_RATE);
  }

  // Kiểm tra SNR khi có đoạn nền im lặng đáng kể ở đầu/cuối
  const inactiveRms: number[] = [];
  const activeRms: number[] = [];
  for (let i = 0; i < frameRmsList.length; i++) {
    if (i < firstActive || i > lastActive) inactiveRms.push(frameRmsList[i]);
    else if (frameRmsList[i] >= vadThreshold) activeRms.push(frameRmsList[i]);
  }
  if (inactiveRms.length >= 6 && activeRms.length >= 4) {
    const noiseFloor = median(inactiveRms);
    const activeMed = median(activeRms);
    if (noiseFloor > 0.008 && activeMed / noiseFloor < 2.2) {
      return fail('too-noisy', (lastActive - firstActive + 1) * F0_HOP_SEC);
    }
  }

  // Đệm 40ms (4 khung) hai đầu đoạn có tiếng
  const padFrames = 4;
  const trimStart = Math.max(0, firstActive - padFrames);
  const trimEnd = Math.min(frameStarts.length - 1, lastActive + padFrames);
  const activeDurationSec = (lastActive - firstActive + 1) * F0_HOP_SEC;

  if (activeDurationSec < 0.12 * syllableCount) {
    return fail('too-short', activeDurationSec);
  }

  // Bước 2: Chạy YIN trên các khung trong vùng đã cắt lặng
  const rawFrames: F0Frame[] = [];
  for (let i = trimStart; i <= trimEnd; i++) {
    const pos = frameStarts[i];
    const r = frameRmsList[i];
    const timeSec = Number(((i - trimStart) * F0_HOP_SEC).toFixed(4));
    if (r < vadThreshold * 0.6) {
      rawFrames.push({ timeSec, f0Hz: 0, rms: r, voiced: false });
      continue;
    }
    const { f0Hz } = yinFramePitch(sig, pos, winSize, F0_TARGET_SAMPLE_RATE);
    rawFrames.push({
      timeSec,
      f0Hz,
      rms: r,
      voiced: f0Hz >= F0_MIN_HZ && f0Hz <= F0_MAX_HZ,
    });
  }

  const activeRegionFrames = rawFrames.slice(firstActive - trimStart, lastActive - trimStart + 1);
  const rawVoicedList = rawFrames.filter((f) => f.voiced);
  const voicedRatio =
    activeRegionFrames.length > 0
      ? activeRegionFrames.filter((f) => f.voiced).length / activeRegionFrames.length
      : 0;

  if (voicedRatio < 0.35 || rawVoicedList.length < 6 * syllableCount) {
    return fail('unvoiced-loss', activeDurationSec, voicedRatio, rawFrames);
  }

  // Bước 3: Đo tỉ lệ bước nhảy octave trước khi làm mượt (nếu > 20% khung nhảy > 10 semitone -> octave-unstable!)
  let octaveJumps = 0;
  let voicedPairs = 0;
  for (let i = 1; i < rawVoicedList.length; i++) {
    const prevF = rawVoicedList[i - 1].f0Hz;
    const curF = rawVoicedList[i].f0Hz;
    if (prevF > 0 && curF > 0) {
      voicedPairs += 1;
      const jumpSt = Math.abs(12 * Math.log2(curF / prevF));
      if (jumpSt > 10) octaveJumps += 1;
    }
  }
  if (voicedPairs > 0 && octaveJumps / voicedPairs > 0.2) {
    return fail('octave-unstable', activeDurationSec, voicedRatio, rawFrames);
  }

  // Bước 4: Bộ lọc trung vị 5 khung trên chuỗi voiced để khử gai 1–2 khung (creaky voice đáy thanh 3)
  const smoothedFrames: F0Frame[] = rawFrames.map((f, idx) => {
    if (!f.voiced) return { ...f };
    const neigh: number[] = [];
    for (let k = Math.max(0, idx - 2); k <= Math.min(rawFrames.length - 1, idx + 2); k++) {
      if (rawFrames[k].voiced && rawFrames[k].f0Hz > 0) neigh.push(rawFrames[k].f0Hz);
    }
    const medHz = neigh.length >= 3 ? median(neigh) : f.f0Hz;
    return { ...f, f0Hz: Number(medHz.toFixed(2)) };
  });

  // Bước 5: Chuẩn hoá semitone tương đối so với speakerMedianHz ([-7, +7])
  const allVoicedHz = smoothedFrames.filter((f) => f.voiced && f.f0Hz > 0).map((f) => f.f0Hz);
  const speakerMedianHz = Number(median(allVoicedHz).toFixed(2));
  if (speakerMedianHz <= 0) {
    return fail('unvoiced-loss', activeDurationSec, voicedRatio, smoothedFrames);
  }

  const totalTrimFrames = Math.max(1, smoothedFrames.length - 1);
  const points: Array<{ tNorm: number; st: number | null }> = smoothedFrames.map((f, idx) => {
    const tNorm = Number((idx / totalTrimFrames).toFixed(4));
    if (!f.voiced || f.f0Hz <= 0) {
      return { tNorm, st: null };
    }
    const st = Number(clamp(12 * Math.log2(f.f0Hz / speakerMedianHz), -7, 7).toFixed(3));
    f.semitone = st;
    return { tNorm, st };
  });

  return {
    status: 'ok',
    speakerMedianHz,
    voicedRatio: Number(voicedRatio.toFixed(4)),
    durationSec: Number(activeDurationSec.toFixed(4)),
    points,
    frames: smoothedFrames,
  };
}
