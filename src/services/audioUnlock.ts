/**
 * YL-064 (+ YL-063, YL-066, YL-070): Tiện ích chuẩn mở khóa AudioContext & cấu hình kênh phát iOS Safari.
 * - Xử lý cả trạng thái `'suspended'` lẫn `'interrupted'` đặc thù của iOS WebKit sau cuộc gọi/Siri/chuyển app.
 * - Gán `navigator.audioSession.type = 'playback'` trên iOS 17+ giúp phát âm học tập không bị câm bởi nút gạt im lặng.
 * - Cung cấp hook mở khóa 1 lần theo cử chỉ chạm/phím đầu tiên toàn cục (`installGlobalAudioUnlockHook`).
 */

export type AudioPlayFailureReason =
  | 'none'
  | 'autoplay-blocked'
  | 'network-or-decode'
  | 'stalled-timeout'
  | 'interrupted-by-os'
  | 'superseded'
  | 'invalid-path';

export interface AudioPlayResult {
  ok: boolean;
  reason: AudioPlayFailureReason;
  retried: boolean;
}

let iosAudioCaptureDepth = 0;

const MIC_CONTROL_SELECTOR =
  '[data-duo-asr],[data-ls-asr],[data-duo-asr-stop],[data-ls-asr-stop],[data-duo-rec],[data-ls-rec],[data-song-ptt],[data-ai-mic],[data-ai-mic-stop],[data-ptt-trigger],[data-ptt-active],[data-live-call-start],[data-wf-rec-btn],[data-overlay-rec-btn]';

function setIosAudioSessionType(targetType: 'playback' | 'play-and-record'): boolean {
  if (typeof navigator === 'undefined') return false;
  try {
    const nav = navigator as Navigator & { audioSession?: { type?: string } };
    if (nav.audioSession && 'type' in nav.audioSession) {
      if (nav.audioSession.type !== targetType) {
        nav.audioSession.type = targetType;
      }
      return true;
    }
  } catch {
    // Trình duyệt không cho gán audioSession.type -> bỏ qua an toàn
  }
  return false;
}

/** Kiểm tra hiện có phiên thu âm / nhận dạng giọng nói / gọi thoại nào đang giữ micro trên iOS/iPadOS không. */
export function isIosAudioCaptureActive(): boolean {
  return iosAudioCaptureDepth > 0;
}

/** Đặt lại bộ đếm phiên thu âm (dùng cô lập giữa các kịch bản test). */
export function resetIosAudioCaptureStateForTests(): void {
  iosAudioCaptureDepth = 0;
}

/**
 * Chuyển kênh AudioSession iOS/iPadOS 17+ sang `'play-and-record'` (`AVAudioSessionCategoryPlayAndRecord`)
 * để mở đồng thời micro thu âm + loa phát, tránh bị `'playback'` (chỉ phát) câm cứng đầu vào micro.
 */
export function configureIosRecordAudioSession(): boolean {
  return setIosAudioSessionType('play-and-record');
}

/**
 * Giữ khóa phiên thu âm theo cơ chế đếm tham chiếu trên iOS/iPadOS:
 * - Chuyển ngay `navigator.audioSession.type = 'play-and-record'`.
 * - Trong lúc khóa còn hiệu lực, mọi lệnh `configureIosPlaybackAudioSession()` và hook `pointerdown`/`touchstart`
 *   toàn cục TUYỆT ĐỐI không ghi đè lại `'playback'` làm đứt micro giữa chừng.
 * - Trả về hàm `release()` gọi nhiều lần vẫn an toàn.
 */
export function acquireIosRecordAudioSession(): () => void {
  iosAudioCaptureDepth += 1;
  configureIosRecordAudioSession();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    iosAudioCaptureDepth = Math.max(0, iosAudioCaptureDepth - 1);
  };
}

/**
 * Thiết lập kênh AudioSession kiểu `'playback'` khi iOS 17+ hỗ trợ (vượt nút gạt im lặng — YL-063).
 * Nếu đang có phiên thu âm / ASR hoạt động (`iosAudioCaptureDepth > 0`), giữ nguyên `'play-and-record'`
 * để tránh cắt đầu vào micro trên iPadOS/iOS Safari.
 */
export function configureIosPlaybackAudioSession(): boolean {
  if (iosAudioCaptureDepth > 0) {
    return configureIosRecordAudioSession();
  }
  return setIosAudioSessionType('playback');
}

/**
 * Đảm bảo AudioContext đang chạy trên cả Desktop lẫn iOS Safari:
 * - Xử lý CẢ `'suspended'` VÀ `'interrupted'` (trạng thái đặc thù WebKit sau cuộc gọi/Siri/background).
 * - Tôn trọng chế độ thu âm (`forRecording: true` hoặc phiên thu đang mở) để không ép về `'playback'`.
 */
export async function ensureAudioContextRunning(
  ctx: AudioContext | null,
  opts?: { forRecording?: boolean },
): Promise<boolean> {
  if (opts?.forRecording || iosAudioCaptureDepth > 0) {
    configureIosRecordAudioSession();
  } else {
    configureIosPlaybackAudioSession();
  }
  if (!ctx) return false;
  const st = ctx.state as string;
  if (st === 'closed') return false;
  if (st === 'suspended' || st === 'interrupted') {
    try {
      await ctx.resume();
    } catch {
      return false;
    }
  }
  return (ctx.state as string) === 'running';
}

function isMicControlEventTarget(target: EventTarget | null): boolean {
  if (!target || typeof (target as { closest?: unknown }).closest !== 'function') return false;
  try {
    return Boolean((target as Element).closest(MIC_CONTROL_SELECTOR));
  } catch {
    return false;
  }
}

/**
 * Gắn bộ mở khóa cử chỉ người dùng toàn cục (pointerdown / touchstart / keydown)
 * để tự động đánh thức các AudioContext đang bị `'suspended'` hoặc `'interrupted'`.
 * Trên iPadOS/iOS 17+: nếu cử chỉ chạm rơi vào nút micro hoặc đang thu âm, chuyển trước sang `'play-and-record'`
 * thay vì `'playback'` để `AVAudioSession` sẵn sàng nhận giọng trước khi sự kiện `click` mở mic.
 */
export function installGlobalAudioUnlockHook(getCtxList: () => (AudioContext | null)[]): () => void {
  if (typeof window === 'undefined') return () => {};
  const wake = (ev?: Event) => {
    const forRecording = iosAudioCaptureDepth > 0 || isMicControlEventTarget(ev?.target ?? null);
    if (forRecording) {
      configureIosRecordAudioSession();
    } else {
      configureIosPlaybackAudioSession();
    }
    const list = getCtxList();
    for (const ctx of list) {
      if (!ctx) continue;
      const st = ctx.state as string;
      if (st === 'suspended' || st === 'interrupted') {
        void ensureAudioContextRunning(ctx, { forRecording });
      }
    }
  };
  window.addEventListener('pointerdown', wake, { passive: true });
  window.addEventListener('touchstart', wake, { passive: true });
  window.addEventListener('keydown', wake, { passive: true });
  return () => {
    window.removeEventListener('pointerdown', wake);
    window.removeEventListener('touchstart', wake);
    window.removeEventListener('keydown', wake);
  };
}
