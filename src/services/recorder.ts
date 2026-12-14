import { UI_STROKE_ICONS } from '../components/uiFlags';
import { audioService } from './audioPlayer';
import {
  assessPcmRecordingQuality,
  computeSpectrum24FromPcm,
  MIC_WAVE_BAR_COUNT,
  type RecordingQualityReport,
} from './audioQualityAnalyzer';
import {
  acquireIosRecordAudioSession,
  configureIosPlaybackAudioSession,
  ensureAudioContextRunning,
} from './audioUnlock';
import { detectInAppBrowser, detectPlatformEnv } from './platformEnv';
import { downsampleTo16kHz } from './toneF0Core';
import { escapeHtml } from '../utils/html';
import {
  onAccountScopeChange,
  safeScopedGetItem,
  safeScopedRemoveItem,
  safeScopedSetItem,
} from './storageGuard';
import { clampFutureDeadlineMs, getTrustedNowMs } from './trustedClock';

export type RecorderErrorKind =
  | 'unsupported'
  | 'insecure-context'
  | 'permission-denied'
  | 'no-device'
  | 'device-busy'
  | 'audio-interrupted'
  | 'recorder-init-failed'
  | 'empty-or-silent'
  | 'unknown';

export type RecorderPipelineKind = 'worklet' | 'script-processor' | 'media-recorder' | 'none';

export interface RecordedPcmStopResult {
  url: string | null;
  samples: Float32Array | null;
  sampleRate: number;
}

const SPEAKING_MUTE_UNTIL_KEY = 'yubao-speaking-mute-until-v1';
const MAX_SPEAKING_SNOOZE_MS = 120 * 60_000;

/** Trả về số giây còn lại của chế độ tạm tắt bài luyện nói theo đồng hồ tin cậy (DT2-070). */
export function getSpeakingMuteRemainingSec(): number {
  const raw = safeScopedGetItem(SPEAKING_MUTE_UNTIL_KEY);
  if (!raw) return 0;
  const until = Number(raw);
  const now = getTrustedNowMs();
  if (!Number.isFinite(until) || now >= until) {
    safeScopedRemoveItem(SPEAKING_MUTE_UNTIL_KEY, 'recorder:clearExpiredMute');
    return 0;
  }
  const clampedUntil = clampFutureDeadlineMs(until, MAX_SPEAKING_SNOOZE_MS);
  if (clampedUntil <= now) {
    safeScopedRemoveItem(SPEAKING_MUTE_UNTIL_KEY, 'recorder:clearInvalidMute');
    return 0;
  }
  if (clampedUntil < until) {
    safeScopedSetItem(SPEAKING_MUTE_UNTIL_KEY, String(clampedUntil), 'recorder:clampFutureMute');
  }
  return Math.ceil((clampedUntil - now) / 1000);
}

/** Kiểm tra người học có đang tạm tắt bài luyện nói (để tránh bị hỏi quyền micro mỗi bài) hay không. */
export function isSpeakingMuted(): boolean {
  return getSpeakingMuteRemainingSec() > 0;
}

/** Tạm tắt toàn bộ câu luyện nói (không hỏi quyền micro nữa) trong `minutes` phút (mặc định 60 phút chuẩn Duolingo). */
export function snoozeSpeakingExercises(minutes = 60): void {
  const safeMin = Math.max(1, Math.min(120, Math.round(minutes)));
  const until = getTrustedNowMs() + safeMin * 60_000;
  safeScopedSetItem(SPEAKING_MUTE_UNTIL_KEY, String(until), 'recorder:snoozeSpeakingExercises');
}

export function clearSpeakingMute(): void {
  safeScopedRemoveItem(SPEAKING_MUTE_UNTIL_KEY, 'recorder:clearSpeakingMute');
}

export type MicPermissionState = 'granted' | 'denied' | 'prompt' | 'unknown';

export interface MicRecoveryGuide {
  osLabel: 'in-app-webview' | 'ios-safari' | 'ios-pwa' | 'android-chrome' | 'desktop';
  headlineVi: string;
  stepsVi: string[];
  canRetryDirectly: boolean;
}

/**
 * Kiểm tra trạng thái quyền Micro không làm bật hộp thoại xin quyền (SPEC-YL-054).
 * An toàn 100% trên Safari cũ / Node / Happy-DOM (trả `'unknown'` nếu API không hỗ trợ hoặc ném lỗi).
 */
export async function queryMicrophonePermissionState(opts?: {
  permissionsApi?: { query?: (desc: { name: string }) => Promise<{ state?: string }> } | null;
}): Promise<MicPermissionState> {
  try {
    const api =
      opts && 'permissionsApi' in opts
        ? opts.permissionsApi
        : typeof navigator !== 'undefined'
          ? (navigator as Navigator & { permissions?: { query?: (d: { name: string }) => Promise<{ state?: string }> } }).permissions
          : null;
    if (!api || typeof api.query !== 'function') return 'unknown';
    const res = await api.query({ name: 'microphone' });
    const st = res?.state;
    if (st === 'granted' || st === 'denied' || st === 'prompt') return st;
    return 'unknown';
  } catch {
    return 'unknown';
  }
}

/**
 * Trả về hướng dẫn khôi phục quyền Micro theo đúng 5 nhánh thiết bị/OS (SPEC-YL-054).
 * Không đổ lỗi người dùng, không hiện "ổ khóa" sai thiết bị trên iOS Safari / iOS PWA.
 */
export function getMicPermissionRecoveryGuide(opts?: {
  userAgent?: string;
  platform?: string;
  maxTouchPoints?: number;
  isStandalonePwa?: boolean;
}): MicRecoveryGuide {
  const ua = opts?.userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  const inApp = detectInAppBrowser(ua);
  if (inApp.isInApp) {
    return {
      osLabel: 'in-app-webview',
      headlineVi: `Trình duyệt trong ${inApp.appName ?? 'ứng dụng'} đang hạn chế Micro.`,
      stepsVi: [
        'Bấm biểu tượng ⋯ hoặc ⋮ ở góc trên màn hình.',
        'Chọn "Mở bằng Safari" hoặc "Mở bằng Chrome" để dùng trình duyệt chuẩn.',
        'Cho phép Micro rồi bấm "Tôi đã bật Micro — Thử lại".',
      ],
      canRetryDirectly: false,
    };
  }
  const env = detectPlatformEnv({
    userAgent: ua,
    platform: opts?.platform,
    maxTouchPoints: opts?.maxTouchPoints,
    navigatorStandalone: opts?.isStandalonePwa,
    displayModeStandalone: opts?.isStandalonePwa,
  });
  if (env.isIos && env.isStandalonePwa) {
    return {
      osLabel: 'ios-pwa',
      headlineVi: 'Bản ngoài Màn hình chính cần bật quyền Micro trong Cài đặt hệ thống.',
      stepsVi: [
        'Mở Cài đặt trên iPhone/iPad và chọn mục Safari (hoặc Yubao Lang).',
        'Vào mục Micro và chuyển sang Cho phép.',
        'Quay lại Yubao Lang và chạm "Tôi đã bật Micro — Thử lại".',
      ],
      canRetryDirectly: true,
    };
  }
  if (env.isIos) {
    return {
      osLabel: 'ios-safari',
      headlineVi: 'Trình duyệt Safari hiện chưa mở quyền Micro cho trang này.',
      stepsVi: [
        'Chạm biểu tượng aA (hoặc biểu tượng cài đặt bên trái thanh địa chỉ Safari).',
        'Chọn Cài đặt trang web (Website Settings) → Micro → chuyển sang Cho phép.',
        'Tải lại trang hoặc chạm "Tôi đã bật Micro — Thử lại".',
      ],
      canRetryDirectly: true,
    };
  }
  if (/Android/i.test(ua)) {
    return {
      osLabel: 'android-chrome',
      headlineVi: 'Trình duyệt Android hiện đang tắt quyền Micro cho trang này.',
      stepsVi: [
        'Chạm biểu tượng cài đặt / ổ khóa bên trái thanh địa chỉ.',
        'Chọn Quyền (Permissions) → bật Micro sang Cho phép.',
        'Chạm "Tôi đã bật Micro — Thử lại".',
      ],
      canRetryDirectly: true,
    };
  }
  return {
    osLabel: 'desktop',
    headlineVi: 'Trình duyệt trên máy tính hiện chưa cấp quyền Micro cho trang này.',
    stepsVi: [
      'Nhấp biểu tượng cài đặt / ổ khóa bên trái thanh địa chỉ trình duyệt.',
      'Chuyển mục Micro sang Cho phép trong bảng quyền trang web.',
      'Nhấn "Tôi đã bật Micro — Thử lại" để bắt đầu thu âm.',
    ],
    canRetryDirectly: true,
  };
}

/** Dựng thẻ hướng dẫn khôi phục quyền Micro dùng chung cho DuoLessonScreen & LangLessonScreen (SPEC-YL-054). */
export function renderMicPermissionRecoveryHtml(guide: MicRecoveryGuide = getMicPermissionRecoveryGuide()): string {
  return `
    <div data-mic-permission-guide="${guide.osLabel}" style="margin-top:12px;padding:12px 14px;border-radius:14px;background:var(--ac-gold-soft);border:1.5px solid rgba(245,158,11,0.5);text-align:left;">
      <div style="font-size:13.5px;font-weight:800;color:var(--ac-ink);margin-bottom:6px;display:flex;align-items:center;gap:6px;">${UI_STROKE_ICONS.mic}<span>${escapeHtml(guide.headlineVi)}</span></div>
      <ol style="margin:0 0 10px;padding-left:18px;font-size:12.5px;color:var(--ac-ink-2);line-height:1.55;">
        ${guide.stepsVi.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}
      </ol>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" class="btn btn-sm btn-comm" data-mic-retry>Tôi đã bật Micro — Thử lại</button>
        <button type="button" class="btn btn-sm btn-soft" data-skip-speak-snooze>Bỏ qua bài nói 1 giờ</button>
      </div>
    </div>
  `;
}

export function getRecorderErrorMessage(kind?: RecorderErrorKind | null, userAgent?: string): string {
  const inApp = detectInAppBrowser(userAgent);
  if (inApp.isInApp && (kind === 'permission-denied' || kind === 'unsupported')) {
    return `Trình duyệt trong ${inApp.appName ?? 'ứng dụng'} đang hạn chế Micro. Hãy bấm biểu tượng ⋯ hoặc ⋮ ở góc trên rồi chọn "Mở bằng Safari / Chrome" để luyện nói bình thường.`;
  }
  switch (kind) {
    case 'insecure-context':
      return 'Trình duyệt chặn Micro trên trang HTTP thường — hãy mở bằng HTTPS hoặc localhost.';
    case 'permission-denied': {
      const guide = getMicPermissionRecoveryGuide({ userAgent });
      const stepsClean = guide.stepsVi
        .map((s) => s.replace(/["“]Tôi đã bật Micro — Thử lại["”]/g, 'nút thử lại'))
        .join(' ');
      return `${guide.headlineVi} ${stepsClean}`;
    }
    case 'no-device':
      return 'Không tìm thấy thiết bị Micro (kiểm tra lại tai nghe hoặc micro của máy).';
    case 'device-busy':
      return 'Micro đang bị ứng dụng khác (Zoom/Meet/Zalo) chiếm dụng. Hãy đóng ứng dụng kia rồi thử lại.';
    case 'audio-interrupted':
      return 'Cuộc gọi, Siri hoặc thông báo vừa cắt ngang micro — hãy chạm Thu lại để tiếp tục nhé.';
    case 'recorder-init-failed':
      return 'Trình duyệt chưa khởi tạo được bộ thu âm lúc này — bạn vẫn có thể nghe mẫu, tự đọc theo rồi bấm Tiếp tục nhé.';
    case 'empty-or-silent':
      return 'Chưa nhận được tín hiệu âm thanh rõ từ micro — bạn thử đưa máy lại gần hơn một chút hoặc kiểm tra nguồn micro rồi thử lại nhé.';
    case 'unsupported':
      return 'Trình duyệt này chưa hỗ trợ ghi âm trực tiếp.';
    default:
      return 'Chưa mở được micro lúc này — bạn vẫn có thể nghe mẫu và luyện đọc tiếp bình thường.';
  }
}

export function classifyGetUserMediaError(err: unknown): RecorderErrorKind {
  const name = (err as { name?: string })?.name ?? '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return 'permission-denied';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'no-device';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') {
    return 'device-busy';
  }
  return 'unknown';
}

export function isSilentPcmBuffer(samples: Float32Array, thresholdRms = 0.002): boolean {
  if (!samples || samples.length === 0) return true;
  let sumSq = 0;
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const v = samples[i];
    const a = v < 0 ? -v : v;
    if (a > peak) peak = a;
    sumSq += v * v;
  }
  // Nếu có đỉnh giọng nói rõ (≥ 0.008) thì không loại oan chỉ vì có khoảng lặng dài ở đầu/cuối bản thu
  if (peak >= 0.008) return false;
  const rms = Math.sqrt(sumSq / samples.length);
  return rms < thresholdRms;
}

export interface ShadowRecorderOptions {
  captureMode?: 'speech' | 'tone-f0';
  /** Callback nhận mức âm lượng trực tiếp (0..1) ~15–20 lần/giây để vẽ thanh level meter (YL-071 / YL-012). */
  onLevel?: (level01: number, isZeroStream: boolean) => void;
  /** Callback nhận mảng 24 cột biên độ sóng trực tiếp (NC-MIC-03). */
  onSpectrum24?: (bars24: Float32Array) => void;
  /** Tự động kích hoạt dừng sau khi phát hiện im lặng liên tục N ms (sau khi đã nói, mặc định 0 = tắt; NC-MIC-03 dùng 900ms). */
  vadAutoStopMs?: number;
  /** Gọi đúng 1 lần khi VAD phát hiện đã ngừng nói đủ `vadAutoStopMs` ms. */
  onAutoSilenceStop?: () => void;
  /** Gọi khi phát hiện luồng PCM toàn 0 liên tục sau 400ms đầu và đã tự chuyển sang MediaRecorder, hoặc khi nguồn mic/iOS audio bị ngắt (YL-071 / YL-012). */
  onFallbackSwitched?: (reason: 'early-zero-pcm' | 'track-ended' | 'audio-interrupted') => void;
  /** Thời gian chờ phát hiện luồng PCM toàn 0 (mặc định 400ms). */
  earlyZeroTimeoutMs?: number;
}

export interface ShadowRecorder {
  supported: boolean;
  lastError: RecorderErrorKind | null;
  lastQualityReport: RecordingQualityReport | null;
  activePipeline: RecorderPipelineKind;
  getLastErrorMessage: () => string;
  start: () => Promise<boolean>;
  stop: () => Promise<string | null>;
  /** Dừng thu và trả kèm bản sao Float32Array PCM thuần RAM (phục vụ YL-154(c) waveform & YL-143 F0). */
  stopWithPcm: () => Promise<RecordedPcmStopResult>;
  /** Bản PCM 16 kHz mono gần nhất trong RAM để truyền vào bộ nhận dạng local (null nếu chưa thu / đã dọn). */
  getLastPcm16k?: () => Float32Array | null;
}

const WORKLET_PROCESSOR_NAME = 'yubao-pcm-capture-processor';
const WORKLET_PROCESSOR_SOURCE = `
class YubaoPcmCaptureProcessor extends AudioWorkletProcessor {
  process(inputs) {
    const input = inputs && inputs[0] && inputs[0][0];
    if (input && input.length > 0) {
      this.port.postMessage(new Float32Array(input));
    }
    return true;
  }
}
registerProcessor('${WORKLET_PROCESSOR_NAME}', YubaoPcmCaptureProcessor);
`;
const workletLoadedContexts = new WeakSet<AudioContext>();

async function ensurePcmWorkletLoaded(ctx: AudioContext): Promise<boolean> {
  if (workletLoadedContexts.has(ctx)) return true;
  const worklet = (ctx as AudioContext & { audioWorklet?: { addModule?: (u: string) => Promise<void> } }).audioWorklet;
  if (!worklet || typeof worklet.addModule !== 'function' || typeof AudioWorkletNode === 'undefined') {
    return false;
  }
  let modUrl: string | null = null;
  try {
    const blob = new Blob([WORKLET_PROCESSOR_SOURCE], { type: 'application/javascript' });
    modUrl = URL.createObjectURL(blob);
    await worklet.addModule(modUrl);
    workletLoadedContexts.add(ctx);
    return true;
  } catch {
    return false;
  } finally {
    if (modUrl) {
      try {
        URL.revokeObjectURL(modUrl);
      } catch {
        // ignore
      }
    }
  }
}

const MIME_CANDIDATES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
const MAX_RECORD_SECONDS = 30;

/**
 * Chính sách vòng đời bản thu giọng nói người học / trẻ em (SPEC-YL-135 · D-13):
 * - 100% chỉ tồn tại trong RAM cục bộ (0 byte xuống localStorage / IndexedDB / Cache / server).
 * - Tối đa 1 bản thu sống tại mọi thời điểm; tự huỷ + zero-fill ngay khi tạo mới, chuyển câu,
 *   rời màn hình, ẩn trang/pagehide, đổi tài khoản/hồ sơ con, hoặc quá 5 phút.
 */
export const VOICE_RECORDING_POLICY = {
  /** Lưu 0 giây trên server Yubao/Firebase (D-13). */
  serverRetentionSeconds: 0,
  /** Chỉ giữ tối đa 1 bản thu sống trong RAM tại mọi thời điểm. */
  maxLiveRamRecordings: 1,
  /** Tự động huỷ bản thu trong RAM sau 5 phút nếu người dùng bỏ dở màn hình. */
  maxRamTtlMs: 5 * 60_000,
  /** Tuyệt đối cấm ghi bản thu vào localStorage / IndexedDB / Cache Storage. */
  allowPersistentClientStorage: false,
} as const;

interface LiveRecordingEntry {
  url: string;
  buffer: AudioBuffer | null;
  createdAtMs: number;
  expiryTimerId: ReturnType<typeof setTimeout> | null;
}

let sharedAudioCtx: AudioContext | null = null;
let activeBufferSource: AudioBufferSourceNode | null = null;
let activeHtmlAudio: HTMLAudioElement | null = null;
const recordedBufferCache = new Map<string, AudioBuffer>();
const liveRecordings = new Map<string, LiveRecordingEntry>();
const activeCaptureAborters = new Set<() => void>();

function zeroFillAudioBuffer(buffer: AudioBuffer | null | undefined): void {
  if (!buffer) return;
  try {
    const channels = typeof buffer.numberOfChannels === 'number' && buffer.numberOfChannels > 0 ? buffer.numberOfChannels : 1;
    for (let ch = 0; ch < channels; ch++) {
      const data = buffer.getChannelData(ch);
      if (data && typeof data.fill === 'function') {
        data.fill(0);
      }
    }
  } catch {
    // ignore in mock environments
  }
}

function registerLiveRecording(url: string, buffer: AudioBuffer | null): void {
  // Cưỡng chế trần 1 bản thu duy nhất trong RAM (SPEC-YL-135): huỷ sạch mọi bản thu cũ trước khi nạp bản mới
  if (liveRecordings.size >= VOICE_RECORDING_POLICY.maxLiveRamRecordings) {
    purgeAllRecordedBuffers();
  }
  const expiryTimerId = setTimeout(() => {
    revokeRecordedAudio(url);
  }, VOICE_RECORDING_POLICY.maxRamTtlMs);
  liveRecordings.set(url, {
    url,
    buffer,
    createdAtMs: Date.now(),
    expiryTimerId,
  });
  if (buffer) {
    recordedBufferCache.set(url, buffer);
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new Ctor();
  }
  return sharedAudioCtx;
}

function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined;
  }
  return MIME_CANDIDATES.find((m) => {
    try {
      return MediaRecorder.isTypeSupported(m);
    } catch {
      return false;
    }
  });
}

/** Đóng gói mảng mẫu Float32 mono thành file chuẩn RIFF/WAVE 16-bit PCM — phát được trên 100% thiết bị (iOS/iPadOS/Android/PC). */
export function encodeMonoWavBlob(samples: Float32Array, sampleRate: number): Blob {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

function mergeFloat32Chunks(chunks: Float32Array[]): Float32Array {
  let total = 0;
  for (const c of chunks) total += c.length;
  const out = new Float32Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

export function revokeRecordedAudio(url: string | null | undefined): void {
  if (!url) return;
  stopRecordedPlayback();
  const entry = liveRecordings.get(url);
  if (entry) {
    if (entry.expiryTimerId !== null) {
      clearTimeout(entry.expiryTimerId);
      entry.expiryTimerId = null;
    }
    zeroFillAudioBuffer(entry.buffer);
    liveRecordings.delete(url);
  }
  const cached = recordedBufferCache.get(url);
  if (cached) {
    zeroFillAudioBuffer(cached);
    recordedBufferCache.delete(url);
  }
  try {
    URL.revokeObjectURL(url);
  } catch {
    // ignore
  }
}

/**
 * Tự huỷ tức thì toàn bộ bản thu giọng nói đang tồn tại trong RAM (SPEC-YL-135 · D-13):
 * - Dừng phát lại và hủy mọi luồng thu micro đang mở (kèm zero-fill mảng PCM tạm).
 * - Hủy toàn bộ timer TTL, zero-fill mọi kênh AudioBuffer, xoá khỏi RAM và gọi `URL.revokeObjectURL`.
 * Trả về số lượng bản thu đã được dọn sạch.
 */
export function purgeAllRecordedBuffers(): number {
  stopRecordedPlayback();
  for (const abortFn of Array.from(activeCaptureAborters)) {
    try {
      abortFn();
    } catch {
      // ignore
    }
  }
  const urls = new Set<string>([...liveRecordings.keys(), ...recordedBufferCache.keys()]);
  let purged = 0;
  for (const url of urls) {
    const entry = liveRecordings.get(url);
    if (entry) {
      if (entry.expiryTimerId !== null) {
        clearTimeout(entry.expiryTimerId);
        entry.expiryTimerId = null;
      }
      zeroFillAudioBuffer(entry.buffer);
      liveRecordings.delete(url);
    }
    const cached = recordedBufferCache.get(url);
    if (cached) {
      zeroFillAudioBuffer(cached);
      recordedBufferCache.delete(url);
    }
    try {
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
    purged += 1;
  }
  return purged;
}

/** Đếm số bản thu giọng nói hiện còn sống trong RAM (phục vụ kiểm toán & test SPEC-YL-135). */
export function getLiveRecordedCountForTests(): number {
  return liveRecordings.size;
}

/** Alias khớp SPEC-YL-141: đếm tổng số bản thu còn giữ trong bộ nhớ RAM (`liveRecordings` / `recordedBufferCache`). */
export function getRecordedBufferCacheSizeForTests(): number {
  return Math.max(liveRecordings.size, recordedBufferCache.size);
}

/** Đăng ký bản thu mô phỏng theo đúng quy trình vòng đời thật (phục vụ kiểm thử tự động SPEC-YL-135). */
export function registerRecordedBufferForTests(url: string, buffer: AudioBuffer | null = null): void {
  registerLiveRecording(url, buffer);
}

/**
 * Gắn hook tự huỷ bản thu giọng nói trong RAM theo vòng đời trình duyệt & tài khoản (SPEC-YL-135):
 * - `pagehide` (đóng tab / chuyển trang / kill tab) -> `purgeAllRecordedBuffers()`
 * - `visibilitychange` (`hidden` — khoá màn hình / chuyển ứng dụng) -> `purgeAllRecordedBuffers()`
 * - `onAccountScopeChange` (đăng xuất / đổi tài khoản) -> `purgeAllRecordedBuffers()`
 */
export function installVoiceLifecyclePurgeHooks(): () => void {
  const onPageHide = () => {
    purgeAllRecordedBuffers();
  };
  const onVisChange = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      purgeAllRecordedBuffers();
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', onPageHide);
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisChange);
  }
  const offScope = onAccountScopeChange(() => {
    purgeAllRecordedBuffers();
  });
  return () => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('pagehide', onPageHide);
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisChange);
    }
    offScope();
  };
}

export function stopRecordedPlayback(): void {
  if (activeBufferSource) {
    try {
      activeBufferSource.stop();
      activeBufferSource.disconnect();
    } catch {
      // ignore
    }
    activeBufferSource = null;
  }
  if (activeHtmlAudio) {
    try {
      activeHtmlAudio.pause();
    } catch {
      // ignore
    }
    activeHtmlAudio = null;
  }
}

/**
 * Phát lại bản thu an toàn tuyệt đối trên iPadOS/iOS Safari, Chrome iOS, Android & Desktop (YL-063 + YL-064):
 * 1) Dừng ngay giọng mẫu đang phát qua `audioService.stop()` để chống phát chồng (YL-069).
 * 2) Đặt `navigator.audioSession.type = 'playback'` (iOS 17+) và ưu tiên `<audio playsinline>`
 *    kênh Media để phát tiếng bình thường ngay cả khi iPhone gạt nút im lặng (YL-063).
 * 3) Fallback sang Web Audio API (`AudioBufferSourceNode` + `ensureAudioContextRunning` xử lý cả `'suspended'` và `'interrupted'`)
 *    nếu `<audio>.play()` ném lỗi giải mã trên WebKit cũ.
 */
export function getRecorderAudioContextForUnlock(): AudioContext | null {
  return sharedAudioCtx;
}

/** Đặt lại AudioContext dùng chung (dùng trong test tự động để cô lập giữa các kịch bản). */
export function resetRecorderAudioContextForTests(): void {
  sharedAudioCtx = null;
}

export async function playRecordedAudio(url: string): Promise<boolean> {
  if (!url) return false;
  audioService.stop();
  stopRecordedPlayback();
  configureIosPlaybackAudioSession();

  // 1) Ưu tiên <audio playsinline> kênh Media (vượt nút gạt im lặng iPhone — YL-063)
  if (typeof Audio !== 'undefined') {
    try {
      const el = new Audio();
      el.setAttribute?.('playsinline', '');
      el.preload = 'auto';
      el.src = url;
      activeHtmlAudio = el;
      el.load?.();
      await el.play();
      return true;
    } catch {
      if (activeHtmlAudio) {
        try {
          activeHtmlAudio.pause();
        } catch {
          // ignore
        }
        activeHtmlAudio = null;
      }
      // Rơi xuống Web Audio API bên dưới
    }
  }

  // 2) Fallback Web Audio API (xử lý cả 'suspended' và 'interrupted' — YL-064)
  const ctx = getAudioContext();
  if (ctx) {
    try {
      await ensureAudioContextRunning(ctx);
      let audioBuf = recordedBufferCache.get(url);
      if (!audioBuf) {
        const res = await fetch(url);
        const arr = await res.arrayBuffer();
        if (arr.byteLength > 0) {
          audioBuf = await ctx.decodeAudioData(arr.slice(0));
          recordedBufferCache.set(url, audioBuf);
        }
      }
      if (audioBuf && audioBuf.length > 0) {
        const src = ctx.createBufferSource();
        src.buffer = audioBuf;
        src.connect(ctx.destination);
        activeBufferSource = src;
        src.onended = () => {
          if (activeBufferSource === src) activeBufferSource = null;
        };
        src.start(0);
        return true;
      }
    } catch {
      return false;
    }
  }
  return false;
}

export function createShadowRecorder(options?: ShadowRecorderOptions): ShadowRecorder {
  const hasGetUserMedia =
    typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);
  const supported =
    hasGetUserMedia &&
    (typeof window !== 'undefined' &&
      (Boolean(window.AudioContext) ||
        Boolean((window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext) ||
        typeof MediaRecorder !== 'undefined'));

  let stream: MediaStream | null = null;
  let boundTrack: MediaStreamTrack | null = null;

  // Chế độ chính: Web Audio PCM WAV (AudioWorklet -> ScriptProcessorNode -> MediaRecorder — YL-012)
  let pcmSource: MediaStreamAudioSourceNode | null = null;
  let pcmWorkletNode: AudioWorkletNode | null = null;
  let pcmProcessor: ScriptProcessorNode | null = null;
  let pcmAnalyser: AnalyserNode | null = null;
  let pcmMuteGain: GainNode | null = null;
  let pcmChunks: Float32Array[] = [];
  let pcmSampleRate = 44100;
  let pcmTotalSamples = 0;
  let maxAbsInEarlyWindow = 0;
  let usingPcm = false;
  let activePipeline: RecorderPipelineKind = 'none';
  let watchedCtx: AudioContext | null = null;
  let onCtxStateChange: (() => void) | null = null;
  let releaseIosAudioSession: (() => void) | null = null;
  let earlyZeroTimerId: ReturnType<typeof setTimeout> | null = null;
  let levelPollTimerId: ReturnType<typeof setInterval> | null = null;
  let lastLevelEmitMs = 0;

  // Dự phòng: MediaRecorder (có timeslice 250ms)
  let recorder: MediaRecorder | null = null;
  let mrChunks: BlobPart[] = [];
  let chosenMime: string | undefined;
  let lastError: RecorderErrorKind | null = null;
  let lastQualityReport: RecordingQualityReport | null = null;
  let lastPcm16k: Float32Array | null = null;
  let vadDetectedSpeech = false;
  let vadSilenceAccumMs = 0;
  let vadFired = false;
  let lastVadCheckMs = 0;

  const zeroAndClearPcmChunks = () => {
    for (const chunk of pcmChunks) {
      chunk.fill(0);
    }
    pcmChunks = [];
    pcmTotalSamples = 0;
    maxAbsInEarlyWindow = 0;
  };

  const zeroLastPcm16k = () => {
    if (lastPcm16k) {
      lastPcm16k.fill(0);
      lastPcm16k = null;
    }
  };

  const stopTimers = () => {
    if (earlyZeroTimerId !== null) {
      clearTimeout(earlyZeroTimerId);
      earlyZeroTimerId = null;
    }
    if (levelPollTimerId !== null) {
      clearInterval(levelPollTimerId);
      levelPollTimerId = null;
    }
  };

  const disconnectPcmNodesOnly = () => {
    if (pcmWorkletNode) {
      try {
        pcmWorkletNode.port.onmessage = null;
        pcmWorkletNode.disconnect();
      } catch {
        // ignore
      }
      pcmWorkletNode = null;
    }
    if (pcmProcessor) {
      try {
        pcmProcessor.onaudioprocess = null;
        pcmProcessor.disconnect();
      } catch {
        // ignore
      }
      pcmProcessor = null;
    }
    if (pcmAnalyser) {
      try {
        pcmAnalyser.disconnect();
      } catch {
        // ignore
      }
      pcmAnalyser = null;
    }
    if (pcmSource) {
      try {
        pcmSource.disconnect();
      } catch {
        // ignore
      }
      pcmSource = null;
    }
    if (pcmMuteGain) {
      try {
        pcmMuteGain.disconnect();
      } catch {
        // ignore
      }
      pcmMuteGain = null;
    }
  };

  const emitLevelFromSamples = (buf: Float32Array) => {
    if (buf.length === 0) return;
    let sumSq = 0;
    let peak = 0;
    for (let i = 0; i < buf.length; i++) {
      const v = buf[i];
      const a = v < 0 ? -v : v;
      if (a > peak) peak = a;
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / buf.length);
    const now = Date.now();

    // VAD tự dừng sau `vadAutoStopMs` (vd 900ms) im lặng sau khi đã phát hiện có tiếng nói
    const vadMs = options?.vadAutoStopMs ?? 0;
    if (vadMs > 0 && usingPcm && !vadFired) {
      if (rms >= 0.014 || peak >= 0.03) {
        vadDetectedSpeech = true;
        vadSilenceAccumMs = 0;
      } else if (vadDetectedSpeech) {
        const dt = lastVadCheckMs > 0 ? Math.min(250, Math.max(10, now - lastVadCheckMs)) : 60;
        vadSilenceAccumMs += dt;
        if (vadSilenceAccumMs >= vadMs) {
          vadFired = true;
          try {
            options?.onAutoSilenceStop?.();
          } catch {
            // ignore
          }
        }
      }
      lastVadCheckMs = now;
    }

    if (now - lastLevelEmitMs < 55) return;
    lastLevelEmitMs = now;
    const normalized = Math.max(0, Math.min(1, rms * 4.5));
    if (options?.onLevel) {
      try {
        options.onLevel(normalized, peak < 0.00005);
      } catch {
        // ignore UI callback errors
      }
    }
    if (options?.onSpectrum24) {
      try {
        let bars: Float32Array | null = null;
        if (pcmAnalyser && typeof pcmAnalyser.getByteFrequencyData === 'function') {
          const freq = new Uint8Array(pcmAnalyser.frequencyBinCount || 128);
          pcmAnalyser.getByteFrequencyData(freq);
          bars = new Float32Array(MIC_WAVE_BAR_COUNT);
          const usable = Math.max(MIC_WAVE_BAR_COUNT, Math.floor(freq.length * 0.75));
          const step = usable / MIC_WAVE_BAR_COUNT;
          for (let b = 0; b < MIC_WAVE_BAR_COUNT; b++) {
            const s = Math.floor(b * step);
            const e = Math.max(s + 1, Math.floor((b + 1) * step));
            let acc = 0;
            for (let k = s; k < e && k < freq.length; k++) acc += freq[k];
            bars[b] = Math.max(0.12, Math.min(1, (acc / ((e - s) * 255)) * 1.6));
          }
        } else {
          bars = computeSpectrum24FromPcm(buf);
        }
        options.onSpectrum24(bars);
      } catch {
        // ignore spectrum callback errors
      }
    }
  };

  const startMediaRecorderOnCurrentStream = (): boolean => {
    if (typeof MediaRecorder === 'undefined' || !stream) return false;
    try {
      mrChunks = [];
      chosenMime = pickMimeType();
      try {
        recorder = chosenMime ? new MediaRecorder(stream, { mimeType: chosenMime }) : new MediaRecorder(stream);
      } catch {
        recorder = new MediaRecorder(stream);
      }
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) mrChunks.push(ev.data);
      };
      recorder.start(250);
      return true;
    } catch {
      recorder = null;
      return false;
    }
  };

  const abortLiveCapture = () => {
    usingPcm = false;
    stopTimers();
    zeroAndClearPcmChunks();
    zeroLastPcm16k();
    mrChunks = [];
    if (recorder) {
      const rec = recorder;
      recorder = null;
      try {
        rec.onstop = null;
        if (rec.state === 'recording') rec.stop();
      } catch {
        // ignore
      }
    }
    cleanupStream();
  };

  const cleanupStream = () => {
    activeCaptureAborters.delete(abortLiveCapture);
    stopTimers();
    disconnectPcmNodesOnly();
    activePipeline = 'none';
    if (watchedCtx && onCtxStateChange) {
      try {
        watchedCtx.removeEventListener?.('statechange', onCtxStateChange);
      } catch {
        // ignore
      }
      watchedCtx = null;
      onCtxStateChange = null;
    }
    if (boundTrack) {
      try {
        boundTrack.onended = null;
      } catch {
        // ignore
      }
      boundTrack = null;
    }
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      stream = null;
    }
    if (releaseIosAudioSession) {
      const rel = releaseIosAudioSession;
      releaseIosAudioSession = null;
      rel();
    }
  };

  const ingestPcmChunk = (input: Float32Array, maxSamples: number) => {
    if (!usingPcm || pcmTotalSamples >= maxSamples || input.length === 0) return;
    const copy = new Float32Array(input.length);
    copy.set(input);
    for (let i = 0; i < copy.length; i++) {
      const a = copy[i] < 0 ? -copy[i] : copy[i];
      if (a > maxAbsInEarlyWindow) maxAbsInEarlyWindow = a;
    }
    pcmChunks.push(copy);
    pcmTotalSamples += copy.length;
    emitLevelFromSamples(copy);
  };

  const attachAnalyserAndEarlyZeroWatchdog = (ctx: AudioContext) => {
    if (pcmSource && typeof ctx.createAnalyser === 'function') {
      try {
        pcmAnalyser = ctx.createAnalyser();
        pcmAnalyser.fftSize = 512;
        pcmSource.connect(pcmAnalyser);
        const timeBuf = new Float32Array(pcmAnalyser.fftSize);
        if ((options?.onLevel || options?.onSpectrum24 || (options?.vadAutoStopMs ?? 0) > 0) && typeof pcmAnalyser.getFloatTimeDomainData === 'function') {
          levelPollTimerId = setInterval(() => {
            if (!pcmAnalyser || !usingPcm) return;
            try {
              pcmAnalyser.getFloatTimeDomainData(timeBuf);
              emitLevelFromSamples(timeBuf);
            } catch {
              // ignore
            }
          }, 60);
        }
      } catch {
        pcmAnalyser = null;
      }
    }

    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const isAppleTouch =
      /iPhone|iPad|iPod/i.test(ua) ||
      (/Macintosh/i.test(ua) && (typeof navigator !== 'undefined' ? navigator.maxTouchPoints ?? 0 : 0) > 1);
    const defaultEarlyMs = isAppleTouch ? 900 : 400;
    const earlyMs = Math.max(50, options?.earlyZeroTimeoutMs ?? defaultEarlyMs);
    earlyZeroTimerId = setTimeout(() => {
      earlyZeroTimerId = null;
      if (!usingPcm) return;
      if (pcmTotalSamples === 0 || maxAbsInEarlyWindow < 0.00005) {
        usingPcm = false;
        stopTimers();
        disconnectPcmNodesOnly();
        zeroAndClearPcmChunks();
        const switched = startMediaRecorderOnCurrentStream();
        if (switched) {
          activePipeline = 'media-recorder';
          try {
            options?.onFallbackSwitched?.('early-zero-pcm');
          } catch {
            // ignore
          }
        }
      }
    }, earlyMs);
  };

  const stopInternal = (keepPcmCopy: boolean): Promise<RecordedPcmStopResult> => {
    return new Promise((resolve) => {
      stopTimers();
      if (usingPcm) {
        usingPcm = false;
        const merged = mergeFloat32Chunks(pcmChunks);
        const sr = pcmSampleRate;
        zeroAndClearPcmChunks();
        cleanupStream();
        const quality = assessPcmRecordingQuality(merged, sr);
        lastQualityReport = quality;
        zeroLastPcm16k();
        if (merged.length > 0 && quality.verdict !== 'silent-zero-stream') {
          lastPcm16k = downsampleTo16kHz(merged, sr);
        }
        if (quality.verdict === 'silent-zero-stream' || quality.verdict === 'too-quiet') {
          merged.fill(0);
          lastError = 'empty-or-silent';
          resolve({ url: null, samples: null, sampleRate: sr });
          return;
        }
        const wavBlob = encodeMonoWavBlob(merged, sr);
        const url = URL.createObjectURL(wavBlob);
        const pcmOut = keepPcmCopy ? new Float32Array(merged) : null;
        const ctx = getAudioContext();
        let cachedAb: AudioBuffer | null = null;
        if (ctx) {
          try {
            const ab = ctx.createBuffer(1, merged.length, sr);
            ab.getChannelData(0).set(merged);
            cachedAb = ab;
          } catch {
            // ignore
          }
        }
        merged.fill(0);
        registerLiveRecording(url, cachedAb);
        resolve({ url, samples: pcmOut, sampleRate: sr });
        return;
      }

      if (!recorder) {
        cleanupStream();
        resolve({ url: null, samples: null, sampleRate: pcmSampleRate });
        return;
      }
      const rec = recorder;
      let settled = false;
      const safetyTimer = setTimeout(() => {
        if (settled) return;
        settled = true;
        recorder = null;
        cleanupStream();
        lastError = 'empty-or-silent';
        resolve({ url: null, samples: null, sampleRate: pcmSampleRate });
      }, 2200);
      rec.onstop = () => {
        if (settled) return;
        settled = true;
        clearTimeout(safetyTimer);
        const blob = new Blob(mrChunks, { type: rec.mimeType || chosenMime || 'audio/mp4' });
        mrChunks = [];
        recorder = null;
        cleanupStream();
        if (blob.size <= 0) {
          lastError = 'empty-or-silent';
          resolve({ url: null, samples: null, sampleRate: pcmSampleRate });
          return;
        }
        const url = URL.createObjectURL(blob);
        const ctx = getAudioContext();
        const finalizeMr = (decodedBuf: AudioBuffer | null) => {
          let pcmOut: Float32Array | null = null;
          let outSr = pcmSampleRate;
          if (decodedBuf && decodedBuf.length > 0 && typeof decodedBuf.getChannelData === 'function') {
            try {
              const ch0 = decodedBuf.getChannelData(0);
              outSr = decodedBuf.sampleRate || pcmSampleRate;
              const quality = assessPcmRecordingQuality(ch0, outSr);
              lastQualityReport = quality;
              zeroLastPcm16k();
              if (quality.verdict !== 'silent-zero-stream') {
                lastPcm16k = downsampleTo16kHz(ch0, outSr);
              }
              if (keepPcmCopy) pcmOut = new Float32Array(ch0);
            } catch {
              // bỏ qua lỗi phân tích PCM từ Blob fallback
            }
          }
          registerLiveRecording(url, decodedBuf);
          resolve({ url, samples: pcmOut, sampleRate: outSr });
        };

        // Trên iPadOS/iOS khi rơi sang MediaRecorder (audio/mp4), giải mã Blob về PCM 16kHz để bộ chấm cục bộ & thanh điệu F0 vẫn chạy trọn vẹn
        if (ctx && typeof ctx.decodeAudioData === 'function' && typeof blob.arrayBuffer === 'function') {
          let decodeDone = false;
          const decodeGuard = setTimeout(() => {
            if (decodeDone) return;
            decodeDone = true;
            finalizeMr(null);
          }, 1200);
          void blob
            .arrayBuffer()
            .then((arr) => (arr.byteLength > 0 ? ctx.decodeAudioData(arr.slice(0)) : null))
            .then((ab) => {
              if (decodeDone) return;
              decodeDone = true;
              clearTimeout(decodeGuard);
              finalizeMr(ab);
            })
            .catch(() => {
              if (decodeDone) return;
              decodeDone = true;
              clearTimeout(decodeGuard);
              finalizeMr(null);
            });
          return;
        }
        finalizeMr(null);
      };
      try {
        if (typeof rec.requestData === 'function' && rec.state === 'recording') {
          rec.requestData();
        }
      } catch {
        // ignore
      }
      try {
        rec.stop();
      } catch {
        if (!settled) {
          settled = true;
          clearTimeout(safetyTimer);
          recorder = null;
          cleanupStream();
          lastError = 'recorder-init-failed';
          resolve({ url: null, samples: null, sampleRate: pcmSampleRate });
        }
      }
    });
  };

  return {
    supported,
    get lastError() {
      return lastError;
    },
    get lastQualityReport() {
      return lastQualityReport;
    },
    get activePipeline() {
      return activePipeline;
    },
    getLastErrorMessage() {
      return getRecorderErrorMessage(lastError);
    },
    async start() {
      lastError = null;
      lastQualityReport = null;
      zeroLastPcm16k();
      vadDetectedSpeech = false;
      vadSilenceAccumMs = 0;
      vadFired = false;
      lastVadCheckMs = 0;
      if (typeof window !== 'undefined' && window.isSecureContext === false) {
        lastError = 'insecure-context';
        return false;
      }
      if (!supported) {
        lastError = 'unsupported';
        return false;
      }
      stopRecordedPlayback();
      cleanupStream();
      recorder = null;
      usingPcm = false;

      // Chuyển kênh iOS/iPadOS sang 'play-and-record' TRƯỚC khi mở AudioContext/getUserMedia để không bị 'playback' khóa micro!
      releaseIosAudioSession = acquireIosRecordAudioSession();

      // Mở khóa AudioContext (xử lý cả 'suspended' và 'interrupted' — YL-064 / YL-012) ngay trong cử chỉ chạm đầu tiên
      const ctx = getAudioContext();
      await ensureAudioContextRunning(ctx, { forRecording: true });

      const isToneF0 = options?.captureMode === 'tone-f0';
      const getUserMediaWithTimeout = (constraints: MediaStreamConstraints): Promise<MediaStream> =>
        new Promise<MediaStream>((resolveGum, rejectGum) => {
          let gumSettled = false;
          const gumTimer = setTimeout(() => {
            if (gumSettled) return;
            gumSettled = true;
            const err = new Error('Micro phản hồi quá lâu (timeout)');
            err.name = 'AbortError';
            rejectGum(err);
          }, 8000);
          navigator.mediaDevices
            .getUserMedia(constraints)
            .then((s) => {
              if (gumSettled) {
                s.getTracks().forEach((t) => t.stop());
                return;
              }
              gumSettled = true;
              clearTimeout(gumTimer);
              resolveGum(s);
            })
            .catch((e) => {
              if (gumSettled) return;
              gumSettled = true;
              clearTimeout(gumTimer);
              rejectGum(e);
            });
        });
      try {
        stream = await getUserMediaWithTimeout({
          audio: isToneF0
            ? {
                echoCancellation: false,
                noiseSuppression: false,
                autoGainControl: false,
              }
            : {
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true,
              },
        });
      } catch (err1) {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch (err2) {
          cleanupStream();
          lastError = classifyGetUserMediaError(err2 ?? err1);
          return false;
        }
      }

      // Theo dõi track.onended khi tai nghe/micro bị ngắt giữa chừng (YL-071)
      const audioTrack = stream.getAudioTracks?.()[0] ?? null;
      if (audioTrack) {
        boundTrack = audioTrack;
        audioTrack.onended = () => {
          try {
            options?.onFallbackSwitched?.('track-ended');
          } catch {
            // ignore
          }
        };
      }

      // Đảm bảo AudioContext đã thực sự `running` SAU khi hộp thoại xin quyền micro đóng lại (YL-064 / YL-012)
      await ensureAudioContextRunning(ctx, { forRecording: true });

      // Lắng nghe iOS AudioContext `interrupted` trong khi đang thu (cuộc gọi / Siri chen ngang — YL-012)
      if (ctx) {
        watchedCtx = ctx;
        onCtxStateChange = () => {
          const st = String(ctx.state);
          if (st === 'interrupted') {
            lastError = 'audio-interrupted';
            try {
              options?.onFallbackSwitched?.('audio-interrupted');
            } catch {
              // ignore
            }
          }
        };
        try {
          ctx.addEventListener?.('statechange', onCtxStateChange);
        } catch {
          // ignore
        }
      }

      // Bậc 1 (Ưu tiên cao nhất — YL-012): AudioWorkletNode PCM WAV (không bị deprecated & ổn định hơn trên iOS 16–18)
      if (ctx && ctx.state === 'running' && (await ensurePcmWorkletLoaded(ctx))) {
        try {
          pcmChunks = [];
          pcmTotalSamples = 0;
          maxAbsInEarlyWindow = 0;
          lastLevelEmitMs = 0;
          pcmSampleRate = ctx.sampleRate || 44100;
          const maxSamples = pcmSampleRate * MAX_RECORD_SECONDS;
          pcmSource = ctx.createMediaStreamSource(stream);
          pcmWorkletNode = new AudioWorkletNode(ctx, WORKLET_PROCESSOR_NAME);
          pcmMuteGain = ctx.createGain();
          pcmMuteGain.gain.value = 0;
          pcmWorkletNode.port.onmessage = (ev: MessageEvent) => {
            const data = ev.data;
            if (data instanceof Float32Array) {
              ingestPcmChunk(data, maxSamples);
            }
          };
          pcmSource.connect(pcmWorkletNode);
          pcmWorkletNode.connect(pcmMuteGain);
          pcmMuteGain.connect(ctx.destination);
          usingPcm = true;
          activePipeline = 'worklet';
          activeCaptureAborters.add(abortLiveCapture);
          attachAnalyserAndEarlyZeroWatchdog(ctx);
          return true;
        } catch {
          disconnectPcmNodesOnly();
          zeroAndClearPcmChunks();
          // Rơi xuống Bậc 2 (ScriptProcessorNode) giữ nguyên stream
        }
      }

      // Bậc 2: ScriptProcessorNode PCM WAV (fallback cho WebKit/môi trường không hỗ trợ AudioWorklet)
      if (ctx && ctx.state === 'running' && typeof ctx.createScriptProcessor === 'function') {
        try {
          pcmChunks = [];
          pcmTotalSamples = 0;
          maxAbsInEarlyWindow = 0;
          lastLevelEmitMs = 0;
          pcmSampleRate = ctx.sampleRate || 44100;
          const maxSamples = pcmSampleRate * MAX_RECORD_SECONDS;
          pcmSource = ctx.createMediaStreamSource(stream);
          pcmProcessor = ctx.createScriptProcessor(4096, 1, 1);
          pcmMuteGain = ctx.createGain();
          pcmMuteGain.gain.value = 0;
          pcmProcessor.onaudioprocess = (ev) => {
            const input = ev.inputBuffer.getChannelData(0);
            if (input && input.length > 0) ingestPcmChunk(input, maxSamples);
          };
          pcmSource.connect(pcmProcessor);
          pcmProcessor.connect(pcmMuteGain);
          pcmMuteGain.connect(ctx.destination);
          usingPcm = true;
          activePipeline = 'script-processor';
          activeCaptureAborters.add(abortLiveCapture);
          attachAnalyserAndEarlyZeroWatchdog(ctx);
          return true;
        } catch {
          disconnectPcmNodesOnly();
          zeroAndClearPcmChunks();
          // Rơi xuống Bậc 3 (MediaRecorder) giữ nguyên stream
        }
      }

      // Bậc 3: MediaRecorder (audio/mp4 trên iOS 14.5+ hoặc audio/webm) với timeslice 250ms chống rỗng chunk
      if (!startMediaRecorderOnCurrentStream()) {
        const ctxWasInterrupted = ctx && String(ctx.state) === 'interrupted';
        cleanupStream();
        recorder = null;
        // YL-012 điểm gãy #2: mọi nhánh fail bắt buộc có mã lỗi cụ thể, tuyệt đối không trả false với lastError = null!
        lastError = ctxWasInterrupted ? 'audio-interrupted' : 'recorder-init-failed';
        return false;
      }
      activePipeline = 'media-recorder';
      activeCaptureAborters.add(abortLiveCapture);
      return true;
    },
    async stop() {
      const res = await stopInternal(false);
      return res.url;
    },
    stopWithPcm() {
      return stopInternal(true);
    },
    getLastPcm16k() {
      return lastPcm16k ? new Float32Array(lastPcm16k) : null;
    },
  };
}
