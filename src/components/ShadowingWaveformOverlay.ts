/**
 * Biểu đồ sóng âm chồng mẫu & giọng người học (`ShadowingWaveformOverlay.ts` — YL-154(c) / SPEC-VONG-HOC Mục 3.3):
 *
 * Luật bất biến bắt buộc (`QĐ9`, `D-13`, `YL-135`):
 * 1. **64 cột biên độ chuẩn hoá `[0..100]`** tính thuần JS trong RAM từ `recorder.stopWithPcm()` (~1ms, 0 gọi mạng).
 * 2. Vẽ 2 thanh sóng đối xứng trên (Mẫu) / dưới (Giọng mình) trên SVG; hỗ trợ `highlightTailFraction` (vd `0.3` cho
 *    drill `"Giữ âm cuối"` tiếng Anh phóng to vùng 30% cuối từ).
 * 3. Có đủ 2 nút phát đối chiếu: `[Nghe nối tiếp: Mẫu → Giọng mình]` và `[Phát song song đồng bộ mốc bắt đầu tiếng]`.
 * 4. **0 điểm `%` giả (`QĐ9`)**, **0 tham chiếu ASR (`D-07`)**, **0 gửi audio lên mạng (`D-13`)**;
 *    huỷ tức thì PCM (`pcm.fill(0)`) + `URL.revokeObjectURL` ngay khi thu lại, xoá hoặc rời màn hình.
 */
import { UI_STROKE_ICONS } from './uiFlags';
import { audioService } from '../services/audioPlayer';
import {
  renderWave24Html,
  updateLiveMicMeterDom,
  updateWave24Dom,
} from '../services/audioQualityAnalyzer';
import type { ActiveLanguage } from '../services/db';
import { speakChineseTts, speakLangText, stopLangSpeech } from '../services/langSpeech';
import {
  createShadowRecorder,
  playRecordedAudio,
  queryMicrophonePermissionState,
  renderMicPermissionRecoveryHtml,
  revokeRecordedAudio,
  stopRecordedPlayback,
  type ShadowRecorder,
  type ShadowRecorderOptions,
} from '../services/recorder';
import { loadReferencePeaks64 } from '../services/referencePeaksLoader';
import { escapeHtml } from '../utils/html';

export const WAVEFORM_BAR_COUNT = 64;

export interface ShadowingWaveformOverlayOptions {
  lang: ActiveLanguage;
  targetText: string;
  targetSubtitleVi?: string;
  audio?: string;
  /** Mảng 64 cột `[0..100]` của âm thanh mẫu (nếu đã trích offline từ `peaks-s*.json`). */
  referencePeaks64?: readonly number[] | null;
  /** Đánh dấu vùng cuối từ (vd `0.3` = 30% cuối từ cho drill `"Giữ âm cuối"` EN). */
  highlightTailFraction?: number;
  /** Nhãn nhịp phách hoặc lưu ý độ dài (vd mora pattern JA). */
  durationNoteVi?: string;
  /** Tuỳ chọn cho test tự động bơm PCM thật không cần micro vật lý. */
  recorderFactory?: (opts?: ShadowRecorderOptions) => ShadowRecorder;
}

/**
 * Trích đúng 64 cột biên độ RMS chuẩn hoá `[0..100]` từ `Float32Array` PCM sau khi cắt khoảng lặng đầu/cuối.
 */
export function extractWaveformPeaks64(pcm: Float32Array): {
  peaks: number[];
  isSilent: boolean;
  activeStartRatio: number;
  activeEndRatio: number;
} {
  const zeros = Array.from({ length: WAVEFORM_BAR_COUNT }, () => 0);
  if (!pcm || pcm.length === 0) {
    return { peaks: zeros, isSilent: true, activeStartRatio: 0, activeEndRatio: 0 };
  }

  let peakAbs = 0;
  for (let i = 0; i < pcm.length; i++) {
    const a = Math.abs(pcm[i]);
    if (a > peakAbs) peakAbs = a;
  }
  if (peakAbs < 0.008) {
    return { peaks: zeros, isSilent: true, activeStartRatio: 0, activeEndRatio: 0 };
  }

  // Cắt khoảng lặng đầu/cuối để đồng bộ mốc bắt đầu tiếng khi phát song song
  const onsetThresh = Math.max(0.008, peakAbs * 0.1);
  let startIdx = 0;
  while (startIdx < pcm.length - 1 && Math.abs(pcm[startIdx]) < onsetThresh) startIdx += 1;
  let endIdx = pcm.length - 1;
  while (endIdx > startIdx && Math.abs(pcm[endIdx]) < onsetThresh) endIdx -= 1;

  const activeLen = Math.max(WAVEFORM_BAR_COUNT, endIdx - startIdx + 1);
  const rawRms: number[] = [];
  let maxRms = 0;
  for (let b = 0; b < WAVEFORM_BAR_COUNT; b++) {
    const lo = startIdx + Math.floor((b * activeLen) / WAVEFORM_BAR_COUNT);
    const hi = Math.min(pcm.length, startIdx + Math.max(lo - startIdx + 1, Math.floor(((b + 1) * activeLen) / WAVEFORM_BAR_COUNT)));
    let sumSq = 0;
    const cnt = Math.max(1, hi - lo);
    for (let k = lo; k < hi; k++) {
      const v = pcm[k];
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / cnt);
    rawRms.push(rms);
    if (rms > maxRms) maxRms = rms;
  }

  if (maxRms < 0.004) {
    return { peaks: zeros, isSilent: true, activeStartRatio: 0, activeEndRatio: 0 };
  }

  const peaks = rawRms.map((r) => Math.max(2, Math.min(100, Math.round((r / maxRms) * 100))));
  return {
    peaks,
    isSilent: false,
    activeStartRatio: startIdx / pcm.length,
    activeEndRatio: endIdx / pcm.length,
  };
}

export function mountShadowingWaveformOverlay(
  host: HTMLElement,
  opts: ShadowingWaveformOverlayOptions,
): () => void {
  // Lỗi 105: TUYỆT ĐỐI không dựng sóng sine giả giống hệt mọi câu khi thiếu manifest sóng thật — chỉ vẽ sóng mẫu từ dữ liệu audio thật!
  let peaksSource: 'provided' | 'manifest' | 'none' =
    opts.referencePeaks64 && opts.referencePeaks64.length === WAVEFORM_BAR_COUNT ? 'provided' : 'none';
  let refPeaks: number[] | null =
    peaksSource === 'provided' && opts.referencePeaks64
      ? opts.referencePeaks64.map((v) => Math.max(0, Math.min(100, Math.round(v))))
      : null;

  const recorder: ShadowRecorder = (opts.recorderFactory ?? createShadowRecorder)({
    captureMode: 'speech',
    onLevel: (level01) => {
      updateLiveMicMeterDom(host, level01);
    },
    onSpectrum24: (bars) => {
      updateWave24Dom(host, bars);
    },
  });

  let isRecording = false;
  let recorderErr = '';
  let micPermissionDenied = false;
  let learnerPcm: Float32Array | null = null;
  let recordedUrl: string | null = null;
  let learnerPeaks: number[] | null = null;
  let learnerSilent = false;
  let seqTimer: number | null = null;
  let disposed = false;

  const purgeRecording = () => {
    if (seqTimer !== null) {
      window.clearTimeout(seqTimer);
      seqTimer = null;
    }
    stopRecordedPlayback();
    audioService.stop();
    stopLangSpeech();
    if (learnerPcm) {
      try {
        learnerPcm.fill(0);
      } catch {
        // ignore
      }
      learnerPcm = null;
    }
    if (recordedUrl) {
      revokeRecordedAudio(recordedUrl);
      recordedUrl = null;
    }
  };

  const playReferenceAudio = (onEnd?: () => void) => {
    if (opts.audio) {
      void audioService.play(opts.audio, 0.96, onEnd).then((ok) => {
        if (!ok) {
          if (opts.lang === 'zh') speakChineseTts(opts.targetText, 0.94, onEnd);
          else speakLangText(opts.lang, opts.targetText, 0.94, onEnd);
        }
      });
      return;
    }
    if (opts.lang === 'zh') speakChineseTts(opts.targetText, 0.94, onEnd);
    else speakLangText(opts.lang, opts.targetText, 0.94, onEnd);
  };

  const handleToggleRecord = async () => {
    if (isRecording) {
      isRecording = false;
      const stopRes = await recorder.stopWithPcm();
      if (disposed) {
        if (stopRes.samples) stopRes.samples.fill(0);
        if (stopRes.url) revokeRecordedAudio(stopRes.url);
        return;
      }
      purgeRecording();
      recordedUrl = stopRes.url;
      learnerPcm = stopRes.samples;
      if (learnerPcm && learnerPcm.length > 0) {
        const res = extractWaveformPeaks64(learnerPcm);
        learnerPeaks = res.isSilent ? null : res.peaks;
        learnerSilent = res.isSilent;
      } else {
        learnerPeaks = null;
        learnerSilent = true;
      }
      render();
      return;
    }

    purgeRecording();
    learnerPeaks = null;
    learnerSilent = false;
    recorderErr = '';
    micPermissionDenied = false;
    const started = await recorder.start();
    if (!started) {
      micPermissionDenied = recorder.lastError === 'permission-denied';
      recorderErr = recorder.getLastErrorMessage() || 'Không mở được micro cục bộ lúc này.';
      render();
      return;
    }
    isRecording = true;
    render();
  };

  const render = () => {
    const svgW = 320;
    const svgH = 116;
    const midY = 58;
    const maxBarH = 48;
    const stepX = svgW / WAVEFORM_BAR_COUNT;
    const barW = Math.max(2, stepX - 1.4);

    const tailFrac =
      typeof opts.highlightTailFraction === 'number' && opts.highlightTailFraction > 0 && opts.highlightTailFraction < 1
        ? opts.highlightTailFraction
        : 0;
    const tailX = tailFrac > 0 ? Number((svgW * (1 - tailFrac)).toFixed(1)) : 0;
    const tailW = tailFrac > 0 ? Number((svgW * tailFrac).toFixed(1)) : 0;

    const refBars = refPeaks
      ? refPeaks
          .map((val, i) => {
            const h = Math.max(2, Math.round((val / 100) * maxBarH));
            const x = Number((i * stepX + 0.7).toFixed(1));
            return `<rect data-wf-ref-bar="${i}" x="${x}" y="${midY - h - 1}" width="${barW.toFixed(1)}" height="${h}" rx="1.2" fill="#0F766E" fill-opacity="0.72"/>`;
          })
          .join('')
      : '';

    const learnerBars = learnerPeaks
      ? learnerPeaks
          .map((val, i) => {
            const h = Math.max(2, Math.round((val / 100) * maxBarH));
            const x = Number((i * stepX + 0.7).toFixed(1));
            return `<rect data-wf-learner-bar="${i}" x="${x}" y="${midY + 1}" width="${barW.toFixed(1)}" height="${h}" rx="1.2" fill="#2563EB" fill-opacity="0.82"/>`;
          })
          .join('')
      : '';

    host.innerHTML = `
      <section data-shadowing-waveform-overlay data-wf-peaks-source="${peaksSource}" style="margin-top:12px;padding:14px 16px;border-radius:16px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);text-align:left;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
          <div>
            <div style="font-size:13.5px;font-weight:800;color:var(--ac-ink);">Đọc nhại Shadowing · So sóng âm 64 cột</div>
            <div style="font-size:11.5px;color:var(--ac-muted);">Tự nghe & so nhịp bằng mắt/tai (0 điểm % giả, 100% xử lý trong RAM, 0 gửi mạng).</div>
          </div>
          <div style="display:flex;gap:8px;font-size:11.5px;font-weight:700;">
            <span style="color:#0F766E;">▲ Mẫu</span>
            <span style="color:#2563EB;">▼ Giọng mình</span>
          </div>
        </div>

        ${opts.durationNoteVi ? `<div style="font-size:12px;font-weight:700;color:var(--ac-brand-text);margin-bottom:8px;">${escapeHtml(opts.durationNoteVi)}</div>` : ''}

        <div style="background:var(--ac-surface);border:1px solid var(--ac-border);border-radius:12px;padding:8px;margin-bottom:10px;">
          <svg data-shadowing-waveform-svg viewBox="0 0 ${svgW} ${svgH}" width="100%" style="max-height:130px;display:block;" role="img" aria-label="Biểu đồ sóng âm đối xứng mẫu và giọng người học">
            ${
              tailFrac > 0
                ? `<rect data-wf-tail-highlight="${tailFrac}" x="${tailX}" y="2" width="${tailW}" height="${svgH - 4}" rx="4" fill="#F59E0B" fill-opacity="0.16" stroke="#D97706" stroke-opacity="0.45" stroke-dasharray="3 2"/>`
                : ''
            }
            <line x1="0" y1="${midY}" x2="${svgW}" y2="${midY}" stroke="currentColor" stroke-opacity="0.22" stroke-width="1"/>
            ${refBars}
            ${learnerBars}
          </svg>
          ${
            !refPeaks
              ? `<div data-wf-no-ref-notice style="font-size:11.5px;color:var(--ac-muted);font-weight:600;margin-top:4px;">Chưa có dữ liệu sóng mẫu từ audio gốc cho câu này — hãy bấm Nghe mẫu để so nhịp trực tiếp bằng tai.</div>`
              : ''
          }
          ${tailFrac > 0 ? `<div style="font-size:11px;color:var(--ac-gold-deep, #B45309);font-weight:700;margin-top:4px;text-align:right;">Vùng tô vàng: 30% cuối từ — kiểm tra xem sóng giọng mình có giữ rõ âm cuối không!</div>` : ''}
        </div>

        ${
          learnerSilent
            ? `<div data-wf-silent-notice style="margin-bottom:10px;padding:8px 11px;border-radius:10px;background:var(--ac-gold-soft);color:var(--ac-gold-deep, #B45309);font-size:12px;font-weight:700;">Chưa nghe rõ âm lượng giọng bạn — hãy đưa máy gần hơn và đọc to rõ lại nhé.</div>`
            : ''
        }
        ${isRecording ? `<div style="margin-bottom:10px;">${renderWave24Html()}</div>` : ''}
        ${recorderErr ? `<div style="margin-bottom:10px;padding:8px 11px;border-radius:10px;background:var(--ac-err-soft);color:var(--ac-err-deep);font-size:12px;font-weight:700;">${escapeHtml(recorderErr)}</div>` : ''}
        ${micPermissionDenied ? renderMicPermissionRecoveryHtml() : ''}

        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <button type="button" class="btn btn-sm ${isRecording ? 'btn-err' : 'btn-comm'}" data-wf-rec-btn ${!recorder.supported && !opts.recorderFactory ? 'disabled' : ''}>
            ${isRecording ? `${UI_STROKE_ICONS.stop} <span>Dừng &amp; Vẽ sóng âm</span>` : learnerPeaks ? `${UI_STROKE_ICONS.mic} <span>Thu lại</span>` : `${UI_STROKE_ICONS.mic} <span>Thu giọng Shadowing</span>`}
          </button>
          <button type="button" class="btn btn-sm btn-listen" data-wf-play-seq ${recordedUrl ? '' : 'data-ref-only="1"'}>
            ${UI_STROKE_ICONS.speaker} <span>${recordedUrl ? 'Nghe nối tiếp (Mẫu → Giọng mình)' : 'Nghe mẫu'}</span>
          </button>
          ${
            recordedUrl
              ? `<button type="button" class="btn btn-sm btn-soft" data-wf-play-sync>${UI_STROKE_ICONS.play} <span>Phát song song đồng bộ</span></button>
                 <button type="button" class="btn btn-sm btn-soft" data-wf-clear style="color:var(--ac-muted);">Xoá bản thu</button>`
              : ''
          }
        </div>
      </section>
    `;

    host.querySelector('[data-wf-rec-btn]')?.addEventListener('click', () => {
      void handleToggleRecord();
    });
    host.querySelector('[data-mic-retry]')?.addEventListener('click', () => {
      void queryMicrophonePermissionState().then((st) => {
        if (st !== 'denied') {
          micPermissionDenied = false;
          recorderErr = '';
          void handleToggleRecord();
        }
      });
    });
    host.querySelector('[data-wf-play-seq]')?.addEventListener('click', () => {
      if (seqTimer !== null) {
        window.clearTimeout(seqTimer);
        seqTimer = null;
      }
      playReferenceAudio(() => {
        if (disposed || !recordedUrl) return;
        seqTimer = window.setTimeout(() => {
          seqTimer = null;
          if (!disposed && recordedUrl) void playRecordedAudio(recordedUrl);
        }, 200);
      });
    });
    host.querySelector('[data-wf-play-sync]')?.addEventListener('click', () => {
      playReferenceAudio();
      if (recordedUrl) void playRecordedAudio(recordedUrl);
    });
    host.querySelector('[data-wf-clear]')?.addEventListener('click', () => {
      purgeRecording();
      learnerPeaks = null;
      learnerSilent = false;
      render();
    });
  };

  render();
  if (peaksSource === 'none' && opts.audio) {
    void loadReferencePeaks64(opts.lang, opts.audio).then((loaded) => {
      if (disposed || !loaded) return;
      refPeaks = loaded;
      peaksSource = 'manifest';
      render();
    });
  }
  return () => {
    disposed = true;
    if (isRecording) {
      isRecording = false;
      void recorder.stopWithPcm().then((r) => {
        if (r.samples) r.samples.fill(0);
        if (r.url) revokeRecordedAudio(r.url);
      });
    }
    purgeRecording();
    host.innerHTML = '';
  };
}
