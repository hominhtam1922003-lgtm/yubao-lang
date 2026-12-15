/**
 * Component Mic 7 Trạng Thái Dùng Chung (`SpeakingMicPanel.ts` — NC-MIC-03):
 * - Đủ 7 trạng thái icon SVG nét thống nhất (0 emoji):
 *   1. `idle` (mic sẵn sàng)
 *   2. `loading-model` (đang chuẩn bị bộ nghe lần đầu + thanh tiến trình)
 *   3. `listening` (đang thu — bấm tắt hoặc VAD tự dừng sau 900ms im lặng)
 *   4. `analyzing` (đang chấm điểm)
 *   5. `passed` (đạt / đã qua luyện nói)
 *   6. `retry-or-uncertain` (thử lại hoặc máy nghe chưa chắc)
 *   7. `blocked-or-error` (chặn quyền mic / lỗi thiết bị — kèm hướng dẫn 3 bước đúng OS)
 * - Tích hợp thanh sóng 24 cột (`renderWave24Html`), cảnh báo tín hiệu nhỏ/ồn/rè TRƯỚC khi chấm ASR,
 *   nút nghe lại bản thu của mình và nút `"Mình đã tự đọc theo mẫu → Tiếp tục"` luôn hiện sẵn.
 */

import {
  renderMicQualityAdviceHtml,
  renderWave24Html,
  type RecordingQualityReport,
} from '../services/audioQualityAnalyzer';
import type { ActiveLanguage } from '../services/db';
import {
  evaluatePityOutcome,
  renderPhoneticFeedbackHtml,
  type PityEvaluationState,
  type WeightedPhoneticScore,
} from '../services/phoneticScoringEngine';
import { renderMicPermissionRecoveryHtml } from '../services/recorder';
import { isAppleTouchDevice } from '../services/speechScore';
import { isFeatureEnabled } from '../config/featureFlags';
import { escapeHtml } from '../utils/html';
import { UI_STROKE_ICONS } from './uiFlags';

export type SpeakingMicUiState =
  | 'idle'
  | 'loading-model'
  | 'listening'
  | 'analyzing'
  | 'passed'
  | 'retry-or-uncertain'
  | 'blocked-or-error';

export interface SpeakingMicPanelProps {
  prefix: 'duo' | 'ls';
  lang: ActiveLanguage;
  state: SpeakingMicUiState;
  legacyMicState: 'unsupported' | 'denied' | 'granted' | 'ready';
  hasAsr: boolean;
  canRec: boolean;
  isRecording: boolean;
  isListeningAsr: boolean;
  hasFeedback: boolean;
  recordedUrl: string | null;
  speakStatus: string;
  speakStatusIsErr: boolean;
  micPermissionDenied: boolean;
  unsupportedReasonVi: string;
  qualityReport: RecordingQualityReport | null | undefined;
  phoneticScore: WeightedPhoneticScore | null;
  attemptCount: number;
  modelProgressPct?: number;
  /** Văn bản máy nghe được trực tiếp khi người dùng đang giữ nút nói. */
  liveHeardText?: string;
  extraAudioControlsHtml?: string;
  playAttr?: string;
}

const STATE_META: Record<SpeakingMicUiState, { labelVi: string; toneCss: string; iconHtml: string }> = {
  idle: {
    labelVi: 'Sẵn sàng đọc mẫu',
    toneCss: 'background:var(--ac-bg-soft);color:var(--ac-ink-2);border-color:var(--ac-border);',
    iconHtml: UI_STROKE_ICONS.mic,
  },
  'loading-model': {
    labelVi: 'Đang chuẩn bị bộ nghe…',
    toneCss: 'background:var(--ac-sky-soft, #E0F2FE);color:var(--ac-ink);border-color:var(--ac-sky, #0284C7);',
    iconHtml: UI_STROKE_ICONS.loader,
  },
  listening: {
    labelVi: 'Đang thu · Thả tay hoặc bấm để chấm',
    toneCss: 'background:var(--ac-brand-soft);color:var(--ac-brand-text);border-color:var(--ac-brand);',
    iconHtml: UI_STROKE_ICONS.mic,
  },
  analyzing: {
    labelVi: 'Đang đối chiếu phát âm…',
    toneCss: 'background:var(--ac-sky-soft, #E0F2FE);color:var(--ac-ink);border-color:var(--ac-brand);',
    iconHtml: UI_STROKE_ICONS.loader,
  },
  passed: {
    labelVi: 'Đã ghi nhận luyện nói',
    toneCss: 'background:var(--ac-brand-soft);color:var(--ac-brand-text);border-color:var(--ac-brand);',
    iconHtml: UI_STROKE_ICONS.check,
  },
  'retry-or-uncertain': {
    labelVi: 'Thử đọc lại hoặc bỏ qua nhẹ',
    toneCss: 'background:var(--ac-gold-soft);color:var(--ac-ink);border-color:var(--ac-gold);',
    iconHtml: UI_STROKE_ICONS.warn,
  },
  'blocked-or-error': {
    labelVi: 'Cần kiểm tra quyền micro',
    toneCss: 'background:var(--ac-err-soft);color:var(--ac-err-deep);border-color:var(--ac-err);',
    iconHtml: UI_STROKE_ICONS.micOff,
  },
};

export function resolveSpeakingMicUiState(opts: {
  micPermissionDenied: boolean;
  hasMicSupport: boolean;
  isLoadingModel?: boolean;
  isListening: boolean;
  isAnalyzing?: boolean;
  phoneticScore: WeightedPhoneticScore | null;
  qualityReport?: RecordingQualityReport | null;
  hasError?: boolean;
}): SpeakingMicUiState {
  if (opts.micPermissionDenied || !opts.hasMicSupport) return 'blocked-or-error';
  if (opts.isLoadingModel) return 'loading-model';
  if (opts.isAnalyzing) return 'analyzing';
  if (opts.isListening) return 'listening';
  if (opts.phoneticScore) {
    if (opts.phoneticScore.verdict === 'passed' || opts.phoneticScore.verdict === 'pity-passed') {
      return 'passed';
    }
    return 'retry-or-uncertain';
  }
  if (opts.qualityReport && opts.qualityReport.verdict !== 'good') {
    return opts.qualityReport.verdict === 'silent-zero-stream' ? 'blocked-or-error' : 'retry-or-uncertain';
  }
  if (opts.hasError) return 'retry-or-uncertain';
  return 'idle';
}

export function renderSpeakingMicPanelHtml(props: SpeakingMicPanelProps): string {
  const isDuo = props.prefix === 'duo';
  const attrPlay = isDuo ? 'data-duo-play' : 'data-ls-play';
  const attrAsr = isDuo ? 'data-duo-asr' : 'data-ls-asr';
  const attrAsrStop = isDuo ? 'data-duo-asr-stop' : 'data-ls-asr-stop';
  const attrRec = isDuo ? 'data-duo-rec' : 'data-ls-rec';
  const attrPlayRec = isDuo ? 'data-duo-play-rec' : 'data-ls-playrec';
  const attrMicUnavail = isDuo ? 'data-duo-mic-unavailable' : 'data-ls-mic-unavailable';
  const attrStatus = isDuo ? 'data-duo-speak-status' : 'data-ls-speak-status';
  const attrDone = isDuo ? 'data-duo-speak-done' : 'data-ls-spdone';
  const attrSkip = isDuo ? 'data-duo-speak-skip' : 'data-ls-spskip';

  const meta = STATE_META[props.state];
  const waveTone =
    props.qualityReport && props.qualityReport.verdict !== 'good'
      ? props.qualityReport.verdict === 'silent-zero-stream'
        ? 'err'
        : 'warn'
      : 'brand';

  const loadingBarHtml =
    props.state === 'loading-model'
      ? `<div data-mic-model-progress style="margin-top:8px;">
           <div style="height:6px;border-radius:999px;background:var(--ac-border);overflow:hidden;">
             <div style="height:100%;width:${Math.max(5, Math.min(100, props.modelProgressPct ?? 15))}%;background:var(--ac-brand);transition:width 120ms linear;"></div>
           </div>
         </div>`
      : '';

  const pityState: PityEvaluationState | undefined = props.phoneticScore
    ? evaluatePityOutcome(props.phoneticScore.verdict, props.attemptCount)
    : undefined;

  const voiceScoringEnabled = isFeatureEnabled('voiceScoring');
  const canUseSmartMic = voiceScoringEnabled && (props.canRec || props.hasAsr);
  const activeListeningUi = props.isListeningAsr && !props.hasFeedback;
  const isAppleTouch = isAppleTouchDevice();
  const readyBtnLabel = isAppleTouch
    ? props.phoneticScore
      ? 'Chạm để đọc lại'
      : 'Chạm để nói (tự chấm)'
    : props.phoneticScore
      ? 'Giữ để đọc lại'
      : 'Giữ để nói · Thả để chấm';
  const listeningBtnLabel = isAppleTouch
    ? 'Đang nghe… Đọc xong tự chấm (hoặc chạm dừng)'
    : 'Đang thu… Thả tay (hoặc chạm) để chấm';
  const tipText = isAppleTouch
    ? 'Mẹo iPad/iPhone: Chạm 1 lần rồi đọc to rõ — máy tự chấm ngay khi bạn ngừng đọc (nếu đang gọi Meet/Zoom, hãy tắt mic cuộc gọi vì iPad chỉ cho 1 ứng dụng dùng micro cùng lúc).'
    : 'Mẹo: Đè giữ nút xanh trong lúc đọc rồi thả tay ra để chấm ngay (hoặc chạm 1 lần để bật, chạm lại để dừng).';

  return `
    <div data-speaking-mic-panel data-mic-panel-state="${props.hasFeedback && props.state === 'listening' ? 'idle' : props.state}" style="display:flex;flex-direction:column;gap:12px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-sm btn-listen" ${attrPlay}="1">${UI_STROKE_ICONS.speaker} <span>Nghe mẫu</span></button>
          <button type="button" class="btn btn-sm btn-soft" ${attrPlay}="0.72"><span>Đọc chậm</span></button>
          ${props.extraAudioControlsHtml ?? ''}
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <span data-mic-status-badge="${props.state}" style="display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;border:1.5px solid;font-size:12px;font-weight:800;${meta.toneCss}">
            ${meta.iconHtml}
            <span>${escapeHtml(meta.labelVi)}</span>
          </span>
          ${props.attemptCount > 0 && props.state !== 'passed' ? `<span data-mic-pity-counter style="font-size:12px;font-weight:700;color:var(--ac-muted);">Lượt thử: ${props.attemptCount}/2</span>` : ''}
        </div>
      </div>

      <!-- Khối Micro Push-to-Talk tập trung (Desktop/Android: Giữ-Thả · iPadOS/iOS: Chạm-Tự chấm tránh xung đột AVAudioSession) -->
      <div data-mic-state="${props.legacyMicState}" style="padding:14px 16px;border-radius:16px;background:var(--ac-surface-soft);border:1.5px solid ${activeListeningUi ? 'var(--ac-brand)' : 'var(--ac-border)'};display:flex;flex-direction:column;gap:10px;">
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;justify-content:space-between;">
          <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
            ${
              canUseSmartMic
                ? activeListeningUi
                  ? `<button type="button" class="btn btn-write" ${attrAsrStop} data-ptt-active="1" style="min-height:46px;padding:10px 18px;font-size:15px;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;">${UI_STROKE_ICONS.stop} <span>${listeningBtnLabel}</span></button>`
                  : `<button type="button" class="btn btn-comm" ${attrAsr} data-ptt-trigger="1" ${props.hasFeedback || props.isRecording || props.state === 'analyzing' ? 'disabled' : ''} style="min-height:46px;padding:10px 20px;font-size:15px;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;">${UI_STROKE_ICONS.mic} <span>${readyBtnLabel}</span></button>`
                : `<button type="button" class="btn btn-soft" ${attrMicUnavail} ${props.hasFeedback || !voiceScoringEnabled ? 'disabled' : ''}>${UI_STROKE_ICONS.micOff} <span>${voiceScoringEnabled ? 'Micro không khả dụng' : 'Chấm phát âm đang tạm bảo trì'}</span></button>`
            }
            ${
              props.recordedUrl
                ? `<button type="button" class="btn btn-sm btn-soft" ${attrPlayRec} data-mic-playback>${UI_STROKE_ICONS.play} <span>Nghe lại giọng mình</span></button>`
                : ''
            }
          </div>
          ${
            props.canRec && !activeListeningUi
              ? `<button type="button" class="btn btn-sm ${props.isRecording ? 'btn-write' : 'btn-soft'}" ${attrRec} ${props.isListeningAsr || props.hasFeedback ? 'disabled' : ''} style="font-size:12px;">${UI_STROKE_ICONS.mic} <span>${props.isRecording ? 'Dừng thu tự nghe' : 'Thu âm tự nghe'}</span></button>`
              : ''
          }
        </div>
        ${
          !props.hasFeedback && canUseSmartMic && !activeListeningUi && !props.phoneticScore
            ? `<div style="font-size:12px;color:var(--ac-muted);font-weight:600;">${tipText}</div>`
            : ''
        }
        ${
          props.liveHeardText && activeListeningUi
            ? `<div data-mic-live-heard style="padding:7px 11px;border-radius:10px;background:var(--ac-surface);border:1px solid var(--ac-brand);font-size:13.5px;font-weight:700;color:var(--ac-ink);">Đang nghe được: “${escapeHtml(props.liveHeardText)}”</div>`
            : ''
        }
        ${loadingBarHtml}
        ${props.canRec ? renderWave24Html(undefined, { tone: waveTone }) : ''}
      </div>

      ${
        props.unsupportedReasonVi && !props.hasFeedback && !(props.speakStatus && props.speakStatusIsErr)
          ? `<div data-mic-unsupported-notice role="status" style="padding:10px 12px;border-radius:12px;font-size:13px;font-weight:600;background:var(--ac-gold-soft);border:1.5px solid rgba(217,119,6,0.45);color:var(--ac-ink);line-height:1.45;">${escapeHtml(props.unsupportedReasonVi)}</div>`
          : ''
      }
      ${
        props.speakStatus && (!(props.micPermissionDenied && !props.hasFeedback && props.speakStatusIsErr) || props.speakStatus.includes('đang chặn quyền micro'))
          ? `<div ${attrStatus} role="status" style="padding:10px 12px;border-radius:12px;font-size:13.5px;font-weight:700;background:${props.speakStatusIsErr ? 'var(--ac-err-soft)' : 'var(--ac-brand-soft)'};color:${props.speakStatusIsErr ? 'var(--ac-err-deep)' : 'var(--ac-brand-text)'};">${escapeHtml(props.speakStatus)}</div>`
          : ''
      }
      ${!props.isRecording && !props.isListeningAsr ? renderMicQualityAdviceHtml(props.qualityReport) : ''}
      ${props.micPermissionDenied && !props.hasFeedback ? renderMicPermissionRecoveryHtml() : ''}
      ${props.phoneticScore ? renderPhoneticFeedbackHtml(props.phoneticScore, props.lang, pityState) : ''}

      ${
        !props.hasFeedback
          ? `<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:6px;padding-top:12px;border-top:1.5px solid var(--ac-border);">
               <button type="button" class="btn btn-soft" ${attrDone}>Mình đã tự đọc theo mẫu → Tiếp tục</button>
               <button type="button" class="btn btn-soft" ${attrSkip}>Hiện không nói được (tắt bài nói 1 giờ)</button>
             </div>`
          : ''
      }
    </div>
  `;
}
