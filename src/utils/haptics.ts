/**
 * Phản hồi xúc giác nhẹ (Haptic Feedback) cho thiết bị di động / PWA.
 * Tự động bỏ qua an toàn trên máy tính hoặc trình duyệt không hỗ trợ.
 */
export type HapticKind = 'tap' | 'ok' | 'err' | 'combo' | 'milestone';

const PATTERNS: Record<HapticKind, number | number[]> = {
  tap: 10,
  ok: [14, 24, 18],
  err: [35, 30, 35],
  combo: [12, 20, 12, 20, 26],
  milestone: [18, 30, 18, 30, 48],
};

export function triggerHaptic(kind: HapticKind): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(PATTERNS[kind]);
    }
  } catch {
    // ignore
  }
}
