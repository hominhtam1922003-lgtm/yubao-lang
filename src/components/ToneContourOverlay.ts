/**
 * Biểu đồ chồng đường cao độ F0 mẫu & giọng người học (`ToneContourOverlay.ts` — YL-143 / SPEC-THANH-DIEU Mục 3.3 & 6.2):
 *
 * Luật bất biến bắt buộc (`D-07`, `D-13`, `YL-135`):
 * 1. **0 tham chiếu ASR (`D-07`):** tuyệt đối không import/gọi `speechScore`, `pronunciationCoach`, `SpeechRecognition`.
 * 2. **100% cục bộ trong RAM (`D-13`):** 0 byte PCM/WAV gửi mạng; ngay khi thu lại, chuyển câu hoặc unmount:
 *    xoá 0 mảng `Float32Array` (`pcm.fill(0)`), gán `null`, gọi `revokeRecordedAudio(url)` (`URL.revokeObjectURL`).
 * 3. **Cấm vẽ contour sai khẳng định:** nếu `learnerContour.status !== 'ok'` → KHÔNG vẽ `[data-overlay-learner-path]`,
 *    hiển thị hộp trạng thái `"Chưa đo được đường cao độ"` + `unmeasurableReasonVi` + nút `"Thử thu lại"`.
 * 4. **Chỉ gợi ý nhìn (GĐ2):** TUYỆT ĐỐI không hiện điểm `%` và không phán Đúng/Sai khẳng định — chỉ sinh tối đa 1
 *    gợi ý quan sát hình dáng đường cao độ kèm chạm từng âm tiết nghe nối tiếp (mẫu → nghỉ 250ms → giọng bạn).
 */
import { UI_STROKE_ICONS } from './uiFlags';
import { audioService } from '../services/audioPlayer';
import {
  renderWave24Html,
  updateLiveMicMeterDom,
  updateWave24Dom,
} from '../services/audioQualityAnalyzer';
import { speakChineseTts, stopLangSpeech } from '../services/langSpeech';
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
import {
  alignSentenceSyllables,
  type SentenceSyllableSlot,
  type ToneContourShape,
} from '../services/toneBreakdown';
import {
  extractNormalizedF0Contour,
  type NormalizedF0Contour,
} from '../services/toneF0Core';
import { formatHanziForDisplay } from '../utils/hanziScript';
import { escapeHtml } from '../utils/html';

export interface ReferenceF0ManifestEntry {
  durSec: number;
  medianHz: number;
  bounds: Array<[number, number]>;
  st: Array<number | null>;
}

export interface ToneContourOverlayOptions {
  hanzi: string;
  pinyin: string;
  audio?: string;
  /** Contour mẫu trích offline (từ `public/audio/zh/f0-contours-s*.json` khi có); nếu chưa có sẽ dựng đường chuẩn Chao 5 bậc. */
  referenceContour?: ReferenceF0ManifestEntry | null;
  /** Tuỳ chọn cho test tự động để bơm PCM thật (sóng sin sweep / nhiễu / câm) không cần micro thật. */
  recorderFactory?: (opts?: ShadowRecorderOptions) => ShadowRecorder;
}

const CHART_W = 320;
const CHART_H = 140;
const PAD_L = 28;
const PAD_R = 12;
const PAD_T = 14;
const PAD_B = 24;
const PLOT_W = CHART_W - PAD_L - PAD_R;
const PLOT_H = CHART_H - PAD_T - PAD_B;
const ST_MIN = -6;
const ST_MAX = 6;

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function stToY(st: number): number {
  const norm = (clamp(st, ST_MIN, ST_MAX) - ST_MIN) / (ST_MAX - ST_MIN);
  return Number((PAD_T + (1 - norm) * PLOT_H).toFixed(1));
}

function tToX(tNorm: number): number {
  return Number((PAD_L + clamp(tNorm, 0, 1) * PLOT_W).toFixed(1));
}

/** Chuyển dãy điểm `(tNorm, st | null)` thành chuỗi SVG path có ngắt quãng trung thực ở đoạn `null` (vô thanh). */
export function buildContourSvgPath(points: ReadonlyArray<{ tNorm: number; st: number | null }>): string {
  let d = '';
  let drawing = false;
  for (const pt of points) {
    if (pt.st === null || !Number.isFinite(pt.st)) {
      drawing = false;
      continue;
    }
    const x = tToX(pt.tNorm);
    const y = stToY(pt.st);
    d += drawing ? ` L ${x} ${y}` : ` M ${x} ${y}`;
    drawing = true;
  }
  return d.trim();
}

/** Dựng đường mẫu tham chiếu từ thang 5 bậc Triệu Nguyên Nhậm (semitone tương đối) khi chưa có manifest F0 offline. */
function synthesizeChaoReferencePoints(
  hanziSlots: readonly SentenceSyllableSlot[],
): Array<{ tNorm: number; st: number | null }> {
  const n = Math.max(1, hanziSlots.length);
  const pts: Array<{ tNorm: number; st: number | null }> = [];
  const sampleShape = (shape: ToneContourShape, u: number): number | null => {
    if (shape === '55') return 3.2;
    if (shape === '35') return -1.2 + 4.4 * u;
    if (shape === '214') {
      return u < 0.55 ? -0.8 - 3.0 * (u / 0.55) : -3.8 + 4.6 * ((u - 0.55) / 0.45);
    }
    if (shape === '21') return -1.0 - 2.6 * u;
    if (shape === '51') return 3.8 - 7.4 * u;
    if (shape === 'dot') return u >= 0.25 && u <= 0.65 ? -0.5 : null;
    return null;
  };
  for (let i = 0; i < n; i++) {
    const start = i / n + 0.05 / n;
    const end = (i + 1) / n - 0.05 / n;
    const steps = 10;
    for (let k = 0; k <= steps; k++) {
      const u = k / steps;
      pts.push({
        tNorm: start + u * (end - start),
        st: sampleShape(hanziSlots[i].contourShape, u),
      });
    }
    if (i + 1 < n) {
      pts.push({ tNorm: (i + 1) / n, st: null });
    }
  }
  return pts;
}

function buildReferencePoints(
  hanziSlots: readonly SentenceSyllableSlot[],
  manifest?: ReferenceF0ManifestEntry | null,
): Array<{ tNorm: number; st: number | null }> {
  if (manifest && Array.isArray(manifest.st) && manifest.st.length >= 2) {
    const denom = Math.max(1, manifest.st.length - 1);
    return manifest.st.map((st, idx) => ({
      tNorm: idx / denom,
      st: typeof st === 'number' && Number.isFinite(st) ? st : null,
    }));
  }
  return synthesizeChaoReferencePoints(hanziSlots);
}

/**
 * Sinh tối đa 1 gợi ý quan sát trực quan (KHÔNG điểm %, KHÔNG phán Đúng/Sai khẳng định — SPEC-THANH-DIEU Mục 3.3).
 */
export function buildVisualObservationHint(
  hanziSlots: readonly SentenceSyllableSlot[],
  learnerContour: NormalizedF0Contour,
): string {
  if (learnerContour.status !== 'ok' || hanziSlots.length === 0) return '';
  const n = hanziSlots.length;
  let bestSlotIdx = 0;
  let bestGap = 0;
  let bestText = '';

  for (let i = 0; i < n; i++) {
    const lo = i / n;
    const hi = (i + 1) / n;
    const seg = learnerContour.points.filter((p) => p.tNorm >= lo && p.tNorm <= hi && p.st !== null);
    if (seg.length < 2) continue;
    const startSt = seg[0].st!;
    const endSt = seg[seg.length - 1].st!;
    const delta = endSt - startSt;
    const minSt = Math.min(...seg.map((p) => p.st!));
    const slot = hanziSlots[i];

    let gap = 0;
    let desc = '';
    if (slot.contourShape === '214' || slot.contourShape === '21') {
      if (minSt > -1.0) {
        gap = Math.abs(minSt + 2.5);
        desc = `Hãy nhìn ô số ${i + 1} (${slot.text}): đường mẫu hạ xuống vùng thấp${slot.contourShape === '214' ? ' rồi đi lên' : ' ngắn'}, còn đường của bạn đang hơi cao — bấm vào ô để nghe nối tiếp nhé.`;
      }
    } else if (slot.contourShape === '35' && delta < 1.0) {
      gap = 2.5 - delta;
      desc = `Hãy nhìn ô số ${i + 1} (${slot.text}): đường mẫu đi lên đều từ giữa lên cao, còn đường của bạn đang khá phẳng — bấm vào ô để nghe nối tiếp nhé.`;
    } else if (slot.contourShape === '51' && delta > -1.0) {
      gap = 2.5 + delta;
      desc = `Hãy nhìn ô số ${i + 1} (${slot.text}): đường mẫu rơi dứt khoát từ cao xuống thấp, còn đường của bạn chưa hạ rõ — bấm vào ô để nghe nối tiếp nhé.`;
    } else if (slot.contourShape === '55' && Math.abs(delta) > 2.2) {
      gap = Math.abs(delta);
      desc = `Hãy nhìn ô số ${i + 1} (${slot.text}): đường mẫu giữ cao và phẳng ngang, còn đường của bạn đang lên/xuống nhiều — bấm vào ô để nghe nối tiếp nhé.`;
    }

    if (gap > bestGap && desc) {
      bestGap = gap;
      bestSlotIdx = i;
      bestText = desc;
    }
  }

  if (bestText) return bestText;
  const firstSlot = hanziSlots[bestSlotIdx];
  return `Đường cao độ của bạn bám khá sát dáng đường mẫu — hãy chạm vào từng ô âm tiết (vd ô 1 "${firstSlot.text}") để nghe nối tiếp mẫu và giọng bạn tự kiểm chứng bằng tai nhé.`;
}

export function mountToneContourOverlay(
  host: HTMLElement,
  opts: ToneContourOverlayOptions,
): () => void {
  const breakdown = alignSentenceSyllables(opts.hanzi, opts.pinyin, { audio: opts.audio });
  const hanziSlots = breakdown.slots.filter((s) => !s.isNonHanzi);
  const syllableCount = Math.max(1, hanziSlots.length);
  const refPoints = buildReferencePoints(hanziSlots, opts.referenceContour);
  const refPath = buildContourSvgPath(refPoints);

  const recorder: ShadowRecorder = (opts.recorderFactory ?? createShadowRecorder)({
    captureMode: 'tone-f0',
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
  let learnerContour: NormalizedF0Contour | null = null;
  let activeSylIdx: number | null = null;
  let pairPlayTimer: number | null = null;
  let disposed = false;

  /** Giải phóng tức thì PCM & Blob URL trong RAM theo D-13 / YL-135. */
  const purgeLocalRecording = () => {
    if (pairPlayTimer !== null) {
      window.clearTimeout(pairPlayTimer);
      pairPlayTimer = null;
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

  const playReferenceThenLearner = (sylIdx: number) => {
    if (pairPlayTimer !== null) {
      window.clearTimeout(pairPlayTimer);
      pairPlayTimer = null;
    }
    activeSylIdx = sylIdx;
    render();
    const slot = hanziSlots[sylIdx];
    const playLearner = () => {
      if (disposed) return;
      if (recordedUrl) {
        void playRecordedAudio(recordedUrl);
      }
    };
    const scheduleLearnerAfterGap = () => {
      if (disposed) return;
      pairPlayTimer = window.setTimeout(() => {
        pairPlayTimer = null;
        playLearner();
      }, 250);
    };

    if (opts.audio) {
      void audioService.play(opts.audio, 0.92, scheduleLearnerAfterGap).then((ok) => {
        if (!ok && slot) {
          speakChineseTts(slot.text, 0.9, scheduleLearnerAfterGap);
        }
      });
    } else if (slot) {
      speakChineseTts(slot.text, 0.9, scheduleLearnerAfterGap);
    } else {
      scheduleLearnerAfterGap();
    }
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
      purgeLocalRecording();
      recordedUrl = stopRes.url;
      learnerPcm = stopRes.samples;
      if (learnerPcm && learnerPcm.length > 0 && stopRes.sampleRate > 0) {
        learnerContour = extractNormalizedF0Contour(learnerPcm, stopRes.sampleRate, { syllableCount });
      } else {
        learnerContour = extractNormalizedF0Contour(new Float32Array(0), 16_000, { syllableCount });
      }
      render();
      return;
    }

    // Bắt đầu thu lượt mới -> xoá sạch bản thu cũ trong RAM trước (D-13)
    purgeLocalRecording();
    learnerContour = null;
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
    const learnerOk = learnerContour?.status === 'ok';
    const learnerPath = learnerOk && learnerContour ? buildContourSvgPath(learnerContour.points) : '';
    const visualHint = learnerOk && learnerContour ? buildVisualObservationHint(hanziSlots, learnerContour) : '';

    // Đường lưới ngang [-6, -3, 0, +3, +6] semitone và vạch chia cột âm tiết
    const hGrid = [-6, -3, 0, 3, 6]
      .map((st) => {
        const y = stToY(st);
        const label = st > 0 ? `+${st}` : `${st}`;
        return `
          <line x1="${PAD_L}" y1="${y}" x2="${CHART_W - PAD_R}" y2="${y}" stroke="currentColor" stroke-opacity="${st === 0 ? '0.25' : '0.12'}" stroke-dasharray="${st === 0 ? '3 3' : ''}" stroke-width="0.9"/>
          <text x="${PAD_L - 5}" y="${y + 3}" text-anchor="end" font-size="8.5" fill="currentColor" fill-opacity="0.55">${label}</text>
        `;
      })
      .join('');

    const colDividers = hanziSlots
      .map((slot, i) => {
        const xLeft = tToX(i / syllableCount);
        const xMid = tToX((i + 0.5) / syllableCount);
        return `
          ${i > 0 ? `<line x1="${xLeft}" y1="${PAD_T}" x2="${xLeft}" y2="${CHART_H - PAD_B}" stroke="currentColor" stroke-opacity="0.18" stroke-dasharray="2 3" stroke-width="1"/>` : ''}
          <text x="${xMid}" y="${CHART_H - 6}" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">${escapeHtml(formatHanziForDisplay(slot.text))}</text>
        `;
      })
      .join('');

    host.innerHTML = `
      <section data-tone-contour-overlay data-overlay-ref-source="${opts.referenceContour ? 'manifest' : 'chao-fallback'}" style="margin-top:12px;padding:14px 16px;border-radius:16px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);text-align:left;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
          <div>
            <div style="font-size:13.5px;font-weight:800;color:var(--ac-ink);">So đường cao độ F0 (GĐ2 · Nhìn bằng mắt)</div>
            <div style="font-size:11.5px;color:var(--ac-muted);">100% xử lý cục bộ trong RAM (0 gửi mạng, không chấm điểm tự động) · Trục dọc: semitone tương đối.</div>
          </div>
          <div style="display:flex;gap:8px;align-items:center;font-size:11.5px;font-weight:700;">
            <span style="display:inline-flex;align-items:center;gap:4px;"><span style="width:14px;height:4px;border-radius:2px;background:#0F766E;opacity:0.5;display:inline-block;"></span>Mẫu</span>
            <span style="display:inline-flex;align-items:center;gap:4px;"><span style="width:14px;height:3px;border-radius:2px;background:#E11D48;display:inline-block;"></span>Giọng bạn</span>
          </div>
        </div>

        <div style="background:var(--ac-surface);border:1px solid var(--ac-border);border-radius:12px;padding:8px;margin-bottom:10px;color:var(--ac-ink);">
          <svg data-tone-overlay-svg viewBox="0 0 ${CHART_W} ${CHART_H}" width="100%" style="max-height:170px;display:block;" role="img" aria-label="Biểu đồ chồng đường cao độ F0 mẫu và giọng người học">
            ${hGrid}
            ${colDividers}
            ${refPath ? `<path data-overlay-ref-path d="${refPath}" fill="none" stroke="#0F766E" stroke-width="4" stroke-opacity="0.45" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
            ${learnerOk && learnerPath ? `<path data-overlay-learner-path d="${learnerPath}" fill="none" stroke="#E11D48" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
          </svg>
        </div>

        ${
          learnerContour && learnerContour.status !== 'ok'
            ? `<div data-overlay-unmeasurable="${learnerContour.status}" role="status" style="margin-bottom:10px;padding:10px 12px;border-radius:12px;background:var(--ac-gold-soft);border:1.5px solid rgba(217,119,6,0.45);font-size:12.5px;color:var(--ac-ink);line-height:1.5;">
                <div style="font-weight:800;color:var(--ac-gold-deep, #B45309);margin-bottom:2px;">Chưa đo được đường cao độ</div>
                <div>${escapeHtml(learnerContour.unmeasurableReasonVi ?? 'Tín hiệu chưa đủ rõ để vẽ đường cao độ — hãy thử thu lại ở nơi yên tĩnh hơn nhé.')}</div>
              </div>`
            : ''
        }

        ${
          visualHint
            ? `<div data-overlay-visual-hint style="margin-bottom:10px;padding:10px 12px;border-radius:12px;background:var(--ac-brand-soft);border:1px solid rgba(15,118,110,0.3);font-size:12.5px;color:var(--ac-ink);line-height:1.5;display:flex;align-items:flex-start;gap:7px;">
                ${UI_STROKE_ICONS.eye} <span>${escapeHtml(visualHint)}</span>
              </div>`
            : ''
        }

        ${isRecording ? `<div style="margin-bottom:10px;">${renderWave24Html()}</div>` : ''}
        ${recorderErr ? `<div data-overlay-mic-err style="margin-bottom:10px;padding:8px 11px;border-radius:10px;background:var(--ac-err-soft);color:var(--ac-err-deep);font-size:12px;font-weight:700;">${escapeHtml(recorderErr)}</div>` : ''}
        ${micPermissionDenied ? renderMicPermissionRecoveryHtml() : ''}

        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px;">
          <button type="button" class="btn btn-sm ${isRecording ? 'btn-err' : 'btn-comm'}" data-overlay-rec-btn ${!recorder.supported && !opts.recorderFactory ? 'disabled' : ''}>
            ${isRecording ? `${UI_STROKE_ICONS.stop} <span>Dừng &amp; Vẽ đường cao độ</span>` : learnerContour ? `${UI_STROKE_ICONS.mic} <span>Thử thu lại</span>` : `${UI_STROKE_ICONS.mic} <span>Thu giọng &amp; Chồng đường cao độ</span>`}
          </button>
          <button type="button" class="btn btn-sm btn-listen" data-overlay-play-ref>${UI_STROKE_ICONS.speaker} <span>Nghe mẫu</span></button>
          ${recordedUrl ? `<button type="button" class="btn btn-sm btn-soft" data-overlay-play-learner>${UI_STROKE_ICONS.play} <span>Nghe lại giọng bạn</span></button>` : ''}
          ${recordedUrl ? `<button type="button" class="btn btn-sm btn-soft" data-overlay-clear style="color:var(--ac-muted);">Xoá bản thu</button>` : ''}
        </div>

        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
          <span style="font-size:11.5px;color:var(--ac-muted);font-weight:700;">Chạm từng âm tiết (mẫu → 250ms → giọng bạn):</span>
          ${hanziSlots
            .map(
              (slot, i) => `
            <button type="button" class="btn btn-sm ${activeSylIdx === i ? 'btn-comm' : 'btn-soft'}" data-overlay-syl-btn="${i}" lang="zh-Hans" style="padding:3px 9px;font-size:12px;">
              ${i + 1}. ${escapeHtml(formatHanziForDisplay(slot.text))} (${escapeHtml(slot.surfacePinyin)})
            </button>
          `,
            )
            .join('')}
        </div>
      </section>
    `;

    host.querySelector('[data-overlay-rec-btn]')?.addEventListener('click', () => {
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
    host.querySelector('[data-overlay-play-ref]')?.addEventListener('click', () => {
      if (opts.audio) {
        void audioService.play(opts.audio, 0.92).then((ok) => {
          if (!ok) speakChineseTts(opts.hanzi, 0.9);
        });
      } else {
        speakChineseTts(opts.hanzi, 0.9);
      }
    });
    host.querySelector('[data-overlay-play-learner]')?.addEventListener('click', () => {
      if (recordedUrl) void playRecordedAudio(recordedUrl);
    });
    host.querySelector('[data-overlay-clear]')?.addEventListener('click', () => {
      purgeLocalRecording();
      learnerContour = null;
      activeSylIdx = null;
      render();
    });
    host.querySelectorAll<HTMLButtonElement>('[data-overlay-syl-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.overlaySylBtn);
        if (Number.isFinite(idx)) playReferenceThenLearner(idx);
      });
    });
  };

  render();
  return () => {
    disposed = true;
    if (isRecording) {
      isRecording = false;
      void recorder.stopWithPcm().then((r) => {
        if (r.samples) r.samples.fill(0);
        if (r.url) revokeRecordedAudio(r.url);
      });
    }
    purgeLocalRecording();
    host.innerHTML = '';
  };
}
