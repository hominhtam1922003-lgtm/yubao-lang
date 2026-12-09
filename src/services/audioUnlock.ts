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

/**
 * Thiết lập kênh AudioSession kiểu `'playback'` khi iOS 17+ hỗ trợ (vượt nút gạt im lặng — YL-063).
 * An toàn tuyệt đối trên trình duyệt không hỗ trợ (không bao giờ ném lỗi).
 */
export function configureIosPlaybackAudioSession(): boolean {
  if (typeof navigator === 'undefined') return false;
  try {
    const nav = navigator as Navigator & { audioSession?: { type?: string } };
    if (nav.audioSession && 'type' in nav.audioSession) {
      if (nav.audioSession.type !== 'playback') {
        nav.audioSession.type = 'playback';
      }
      return true;
    }
  } catch {
    // Trình duyệt không cho gán audioSession.type -> bỏ qua an toàn
  }
  return false;
}

/**
 * Đảm bảo AudioContext đang chạy trên cả Desktop lẫn iOS Safari:
 * - Xử lý CẢ `'suspended'` VÀ `'interrupted'` (trạng thái đặc thù WebKit sau cuộc gọi/Siri/background).
 */
export async function ensureAudioContextRunning(ctx: AudioContext | null): Promise<boolean> {
  configureIosPlaybackAudioSession();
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

/**
 * Gắn bộ mở khóa cử chỉ người dùng toàn cục (pointerdown / touchstart / keydown)
 * để tự động đánh thức các AudioContext đang bị `'suspended'` hoặc `'interrupted'`.
 */
export function installGlobalAudioUnlockHook(getCtxList: () => (AudioContext | null)[]): () => void {
  if (typeof window === 'undefined') return () => {};
  const wake = () => {
    configureIosPlaybackAudioSession();
    const list = getCtxList();
    for (const ctx of list) {
      if (!ctx) continue;
      const st = ctx.state as string;
      if (st === 'suspended' || st === 'interrupted') {
        void ensureAudioContextRunning(ctx);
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
