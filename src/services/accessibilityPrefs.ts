/**
 * YL-130: Tùy chọn trợ năng (Accessibility) cho người lớn tuổi & người nghe kém:
 * - `fontScale: 'normal' | 'large'` — bật class `.ac-font-large` tăng 15% cỡ chữ toàn trang.
 * - `deafFriendlyMode: boolean` — chế độ không âm thanh / hỗ trợ nghe kém, bỏ qua các câu nghe thuần
 *   không có chữ trong hàng đợi bài học (`listen-hanzi`, `listen-target`, `listen-tap`, `tone-identify`, `tone-pair`).
 */
import { safeScopedGetItem, safeScopedSetItem } from './storageGuard';

export type FontScaleMode = 'normal' | 'large';

export interface AccessibilityPrefs {
  fontScale: FontScaleMode;
  deafFriendlyMode: boolean;
}

const FONT_SCALE_KEY = 'yubao-a11y-font-scale-v1';
const DEAF_MODE_KEY = 'yubao-a11y-deaf-mode-v1';

/** Các dạng câu hỏi nghe thuần mù chữ — cần loại bỏ khi bật Chế độ không âm thanh / hỗ trợ nghe kém. */
export const BLIND_LISTENING_QUESTION_KINDS: ReadonlySet<string> = new Set([
  'listen-hanzi',
  'listen-target',
  'listen-tap',
  'tone-identify',
  'tone-pair',
]);

export function getAccessibilityPrefs(): AccessibilityPrefs {
  const rawScale = safeScopedGetItem(FONT_SCALE_KEY);
  const rawDeaf = safeScopedGetItem(DEAF_MODE_KEY);
  return {
    fontScale: rawScale === 'large' ? 'large' : 'normal',
    deafFriendlyMode: rawDeaf === '1',
  };
}

export function applyAccessibilityDocumentClasses(prefs = getAccessibilityPrefs()): void {
  if (typeof document === 'undefined' || !document.documentElement) return;
  document.documentElement.classList.toggle('ac-font-large', prefs.fontScale === 'large');
  document.documentElement.classList.toggle('ac-deaf-friendly', prefs.deafFriendlyMode);
}

export function setFontScale(scale: FontScaleMode): AccessibilityPrefs {
  safeScopedSetItem(FONT_SCALE_KEY, scale, 'accessibilityPrefs:setFontScale');
  const next = getAccessibilityPrefs();
  applyAccessibilityDocumentClasses(next);
  return next;
}

export function setDeafFriendlyMode(enabled: boolean): AccessibilityPrefs {
  safeScopedSetItem(DEAF_MODE_KEY, enabled ? '1' : '0', 'accessibilityPrefs:setDeafFriendlyMode');
  const next = getAccessibilityPrefs();
  applyAccessibilityDocumentClasses(next);
  return next;
}

/**
 * Lọc bỏ câu hỏi nghe thuần không có chữ khỏi hàng đợi bài học khi bật chế độ hỗ trợ nghe kém (YL-130).
 */
export function filterBlindListeningQuestions<T extends { kind: string }>(
  questions: T[],
  deafFriendly = getAccessibilityPrefs().deafFriendlyMode,
): T[] {
  if (!deafFriendly) return questions;
  return questions.filter((q) => !BLIND_LISTENING_QUESTION_KINDS.has(q.kind));
}
