/**
 * Phản hồi xúc giác tinh tế (Haptic Feedback) cho thiết bị di động / PWA.
 * Tự động bỏ qua an toàn trên máy tính hoặc trình duyệt không hỗ trợ.
 */
export type HapticKind = 'tap' | 'toggle' | 'select' | 'ok' | 'err' | 'combo' | 'milestone';

const PATTERNS: Record<HapticKind, number | number[]> = {
  tap: 6,
  toggle: 8,
  select: 9,
  ok: [12, 22, 16],
  err: [28, 26, 28],
  combo: [10, 18, 10, 18, 22],
  milestone: [16, 26, 16, 26, 42],
};

import { getStudyPrefs } from '../services/studyPrefs';

export function triggerHaptic(kind: HapticKind): void {
  try {
    if (!getStudyPrefs().hapticsEnabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(PATTERNS[kind]);
    }
  } catch {
    // ignore
  }
}
