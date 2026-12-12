/**
 * Bộ phân tích chất lượng tín hiệu PCM thuần hàm & giao diện thanh mức âm lượng trực tiếp (`audioQualityAnalyzer.ts` — YL-071).
 *
 * - Thuần tính toán trong RAM trên `Float32Array` (0 lưu trữ, 0 mạng — tuân thủ D-13 / YL-135).
 * - Phân loại 5 trạng thái vật lý: `good`, `silent-zero-stream`, `too-quiet`, `noisy-background`, `clipped`.
 * - Ngôn ngữ gợi ý hoàn toàn tích cực, không đổ lỗi cho người học (DT2-009).
 */

import { UI_STROKE_ICONS } from '../components/uiFlags';
import { escapeHtml } from '../utils/html';

export type RecordingQualityVerdict =
  | 'good'
  | 'silent-zero-stream'
  | 'too-quiet'
  | 'noisy-background'
  | 'clipped';

export interface RecordingQualityReport {
  verdict: RecordingQualityVerdict;
  /** RMS toàn đoạn (0..1). */
  rms: number;
  /** Đỉnh biên độ tuyệt đối (0..1). */
  peak: number;
  /** Tỉ lệ mẫu chạm ngưỡng rè >= 0.98 (0..1). */
  clipRatio: number;
  /** Ước lượng SNR (dB) từ phân vị P90 năng lượng khung 20ms trừ phân vị P15 (nhiễu nền). */
  estimatedSnrDb: number;
  /** Số khung 20ms phân tích được. */
  frameCount: number;
  /** Gợi ý thân thiện bằng tiếng Việt (không đổ lỗi người học; null nếu verdict === 'good'). */
  adviceVi: string | null;
}

const CLIP_THRESHOLD = 0.98;

export function assessPcmRecordingQuality(
  samples: Float32Array,
  sampleRate = 44100,
): RecordingQualityReport {
  const n = samples?.length ?? 0;
  if (n === 0) {
    return {
      verdict: 'silent-zero-stream',
      rms: 0,
      peak: 0,
      clipRatio: 0,
      estimatedSnrDb: 0,
      frameCount: 0,
      adviceVi: 'Thiết bị chưa nhận tín hiệu từ micro — ứng dụng sẽ thử chuyển sang chế độ thu dự phòng.',
    };
  }

  let sumSq = 0;
  let peak = 0;
  let clippedCount = 0;
  for (let i = 0; i < n; i++) {
    const v = samples[i];
    const a = v < 0 ? -v : v;
    if (a > peak) peak = a;
    if (a >= CLIP_THRESHOLD) clippedCount += 1;
    sumSq += v * v;
  }
  const rms = Math.sqrt(sumSq / n);
  const clipRatio = clippedCount / n;

  // Tính năng lượng khung 20ms không chồng lấp để ước lượng SNR (P90 - P15)
  const sr = Number.isFinite(sampleRate) && sampleRate > 0 ? sampleRate : 44100;
  const frameLen = Math.max(16, Math.round(sr * 0.02));
  const frameCount = Math.floor(n / frameLen);
  const frameRms: number[] = [];
  for (let f = 0; f < frameCount; f++) {
    const start = f * frameLen;
    let fSum = 0;
    for (let j = 0; j < frameLen; j++) {
      const s = samples[start + j];
      fSum += s * s;
    }
    frameRms.push(Math.sqrt(fSum / frameLen));
  }
  frameRms.sort((a, b) => a - b);

  const p15 = frameRms.length > 0 ? frameRms[Math.floor((frameRms.length - 1) * 0.15)] : rms;
  const p90 = frameRms.length > 0 ? frameRms[Math.floor((frameRms.length - 1) * 0.9)] : rms;
  const estimatedSnrDb =
    frameRms.length >= 2
      ? 20 * Math.log10(Math.max(p90, 1e-7) / Math.max(p15, 1e-7))
      : 0;

  // 1) Luồng toàn 0 (bug pipeline / ScriptProcessorNode WebKit)
  if (n < 256 || peak < 0.0001) {
    return {
      verdict: 'silent-zero-stream',
      rms,
      peak,
      clipRatio,
      estimatedSnrDb,
      frameCount,
      adviceVi: 'Thiết bị chưa nhận tín hiệu từ micro — ứng dụng sẽ thử chuyển sang chế độ thu dự phòng.',
    };
  }

  // 2) Giọng quá nhỏ
  if (peak < 0.008 && rms < 0.002) {
    return {
      verdict: 'too-quiet',
      rms,
      peak,
      clipRatio,
      estimatedSnrDb,
      frameCount,
      adviceVi: 'Âm lượng thu vào hơi nhỏ — bạn thử đưa máy lại gần hơn một chút và nói to rõ hơn nhé.',
    };
  }

  // 3) Rè / quá gần micro (clipping >= 2%)
  if (clipRatio >= 0.02) {
    return {
      verdict: 'clipped',
      rms,
      peak,
      clipRatio,
      estimatedSnrDb,
      frameCount,
      adviceVi: 'Tiếng thu hơi bị rè do micro quá sát miệng — thử giữ máy cách khoảng 15–20 cm nhé.',
    };
  }

  // 4) Nền ồn phẳng kéo dài (SNR thấp < 6 dB trên nền >= 0.025)
  if (frameCount >= 10 && p15 >= 0.025 && estimatedSnrDb < 6.0) {
    return {
      verdict: 'noisy-background',
      rms,
      peak,
      clipRatio,
      estimatedSnrDb,
      frameCount,
      adviceVi: 'Xung quanh đang hơi ồn nên máy khó tách rõ giọng bạn — thử lại ở chỗ yên tĩnh hơn hoặc sát micro hơn nhé.',
    };
  }

  // 5) Tín hiệu tốt
  return {
    verdict: 'good',
    rms,
    peak,
    clipRatio,
    estimatedSnrDb,
    frameCount,
    adviceVi: null,
  };
}

/** Dựng thanh mức âm lượng trực tiếp 5 cột (chỉ dùng CSS transform, tôn trọng prefers-reduced-motion — YL-071 / YL-113). */
export function renderLiveMicMeterHtml(level01 = 0): string {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(level01) ? level01 : 0));
  const weights = [0.55, 0.85, 1.0, 0.85, 0.55];
  const bars = weights
    .map((w, idx) => {
      const scale = Math.max(0.18, Math.min(1, 0.18 + clamped * w * 0.82));
      return `<span data-mic-meter-bar="${idx}" style="display:inline-block;width:4px;height:20px;border-radius:3px;background:var(--ac-brand);transform-origin:bottom center;transform:scaleY(${scale.toFixed(2)});transition:transform 60ms linear;"></span>`;
    })
    .join('');
  return `<span data-mic-level-meter role="status" aria-label="Mức âm lượng micro trực tiếp" style="display:inline-flex;align-items:flex-end;gap:3px;height:22px;padding:0 8px;border-radius:10px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);vertical-align:middle;">${bars}</span>`;
}

/** Cập nhật chiều cao 5 cột mức âm lượng trực tiếp không cần re-render toàn màn hình. */
export function updateLiveMicMeterDom(root: ParentNode, level01: number): void {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(level01) ? level01 : 0));
  const weights = [0.55, 0.85, 1.0, 0.85, 0.55];
  const bars = root.querySelectorAll<HTMLElement>('[data-mic-level-meter] [data-mic-meter-bar]');
  bars.forEach((bar, idx) => {
    const w = weights[idx] ?? 0.8;
    const scale = Math.max(0.18, Math.min(1, 0.18 + clamped * w * 0.82));
    bar.style.transform = `scaleY(${scale.toFixed(2)})`;
  });
}

/** Hộp gợi ý chất lượng thu âm thân thiện (không đổ lỗi người học — YL-071). */
export function renderMicQualityAdviceHtml(report: RecordingQualityReport | null | undefined): string {
  if (!report || !report.adviceVi || report.verdict === 'good') return '';
  return `<div data-mic-quality-advice="${report.verdict}" style="margin-top:8px;padding:9px 12px;border-radius:11px;background:var(--ac-gold-soft);border:1px solid rgba(245,158,11,0.45);font-size:12.5px;font-weight:700;color:var(--ac-ink-2);line-height:1.45;display:flex;align-items:flex-start;gap:7px;">${UI_STROKE_ICONS.warn}<span>${escapeHtml(report.adviceVi)}</span></div>`;
}

export const MIC_WAVE_BAR_COUNT = 24;

/** Tính 24 cột mức sóng từ đoạn PCM thô (dùng khi không có AnalyserNode FFT hoặc trong kiểm thử). */
export function computeSpectrum24FromPcm(samples: Float32Array): Float32Array {
  const bars = new Float32Array(MIC_WAVE_BAR_COUNT);
  if (!samples || samples.length === 0) return bars;
  const segLen = Math.max(1, Math.floor(samples.length / MIC_WAVE_BAR_COUNT));
  for (let b = 0; b < MIC_WAVE_BAR_COUNT; b++) {
    const start = b * segLen;
    const end = b === MIC_WAVE_BAR_COUNT - 1 ? samples.length : Math.min(samples.length, start + segLen);
    let sumSq = 0;
    for (let i = start; i < end; i++) {
      const v = samples[i];
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / Math.max(1, end - start));
    bars[b] = Math.max(0.08, Math.min(1, rms * 4.5));
  }
  return bars;
}

/** Dựng thanh sóng 24 cột trực tiếp (NC-MIC-03, tôn trọng prefers-reduced-motion — YL-113). */
export function renderWave24Html(
  bars?: ArrayLike<number>,
  opts?: { tone?: 'brand' | 'warn' | 'err'; ariaLabel?: string },
): string {
  const toneColor =
    opts?.tone === 'err'
      ? 'var(--ac-err)'
      : opts?.tone === 'warn'
        ? 'var(--ac-gold)'
        : 'var(--ac-brand)';
  const aria = opts?.ariaLabel ?? 'Biểu đồ sóng 24 cột trực tiếp';
  const items: string[] = [];
  for (let i = 0; i < MIC_WAVE_BAR_COUNT; i++) {
    const raw = bars && i < bars.length ? Number(bars[i]) : 0.14;
    const clamped = Math.max(0.12, Math.min(1, Number.isFinite(raw) ? raw : 0.14));
    items.push(
      `<span data-wave-bar="${i}" style="display:inline-block;flex:1;min-width:2px;height:28px;border-radius:3px;background:${toneColor};transform-origin:bottom center;transform:scaleY(${clamped.toFixed(2)});transition:transform 70ms linear;"></span>`,
    );
  }
  return `<div data-mic-wave-24 role="status" aria-label="${escapeHtml(aria)}" style="display:flex;align-items:flex-end;gap:2.5px;height:34px;padding:4px 8px;border-radius:10px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);overflow:hidden;">${items.join('')}</div>`;
}

/** Cập nhật trực tiếp 24 cột sóng theo dữ liệu thực mà không render lại DOM. */
export function updateWave24Dom(root: ParentNode, bars: ArrayLike<number>): void {
  const nodes = root.querySelectorAll<HTMLElement>('[data-mic-wave-24] [data-wave-bar]');
  nodes.forEach((bar, idx) => {
    const raw = idx < bars.length ? Number(bars[idx]) : 0.14;
    const scale = Math.max(0.12, Math.min(1, Number.isFinite(raw) ? raw : 0.14));
    bar.style.transform = `scaleY(${scale.toFixed(2)})`;
  });
}
