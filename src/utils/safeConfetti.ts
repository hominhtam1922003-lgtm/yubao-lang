/**
 * YL-113: Bọc `canvas-confetti` tôn trọng thiết lập hệ điều hành `prefers-reduced-motion: reduce`
 * để không gây giật trên máy CPU yếu hoặc làm rối mắt người nhạy cảm với chuyển động.
 */
import confetti from 'canvas-confetti';

export function isReducedMotionPreferred(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function safeConfetti(
  options?: confetti.Options,
  runner: (opts?: confetti.Options) => unknown = confetti,
): boolean {
  if (isReducedMotionPreferred()) return false;
  try {
    runner(options);
    return true;
  } catch {
    return false;
  }
}
