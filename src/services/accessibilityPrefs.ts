/**
 * YL-130 + Đợt 1.4: Tùy chọn trợ năng (Accessibility) cho người lớn tuổi 55+, người nghe kém & Chế độ Im lặng 30 phút:
 * - `fontScale: 'normal' | 'large'` — bật class `.ac-font-large` tăng cỡ chữ + vùng chạm tối thiểu 48px cho 55+.
 * - `deafFriendlyMode: boolean` — chế độ không âm thanh / hỗ trợ nghe kém vĩnh viễn.
 * - `silentModeUntilMs: number` — Chế độ Im lặng tạm thời 30 phút (văn phòng / xe buýt / đêm khuya), tự tắt sau 30p theo `trustedClock`.
 */
import { safeScopedGetItem, safeScopedRemoveItem, safeScopedSetItem } from './storageGuard';
import { getTrustedNowMs } from './trustedClock';

export type FontScaleMode = 'normal' | 'large';

export interface AccessibilityPrefs {
  fontScale: FontScaleMode;
  deafFriendlyMode: boolean;
}

const FONT_SCALE_KEY = 'yubao-a11y-font-scale-v1';
const DEAF_MODE_KEY = 'yubao-a11y-deaf-mode-v1';
const SILENT_UNTIL_KEY = 'yubao-a11y-silent-until-v1';
export const DEFAULT_SILENT_MODE_MINUTES = 30;

/** Các dạng câu hỏi nghe thuần mù chữ — loại bỏ khi bật Chế độ không âm thanh / hỗ trợ nghe kém / Im lặng 30p. */
export const BLIND_LISTENING_QUESTION_KINDS: ReadonlySet<string> = new Set([
  'listen-hanzi',
  'listen-target',
  'listen-tap',
  'tone-identify',
  'tone-pair',
]);

/** Các dạng câu hỏi yêu cầu nói micro — tự bỏ qua khi đang bật Chế độ Im lặng 30p. */
export const SPEAKING_QUESTION_KINDS: ReadonlySet<string> = new Set([
  'speak-word',
  'speak-sentence',
  'speak-target',
  'speak-read',
  'shadow-speak',
]);

function readSilentUntilMs(): number {
  const raw = safeScopedGetItem(SILENT_UNTIL_KEY);
  if (!raw) return 0;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}

export function isSilentModeActive(nowMs = getTrustedNowMs()): boolean {
  const until = readSilentUntilMs();
  if (until <= 0) return false;
  if (nowMs >= until) {
    safeScopedRemoveItem(SILENT_UNTIL_KEY, 'accessibilityPrefs:silentExpired');
    return false;
  }
  return true;
}

export function getSilentModeRemainingMin(nowMs = getTrustedNowMs()): number {
  const until = readSilentUntilMs();
  if (until <= nowMs) return 0;
  return Math.max(1, Math.ceil((until - nowMs) / 60_000));
}

export function getAccessibilityPrefs(): AccessibilityPrefs {
  const rawScale = safeScopedGetItem(FONT_SCALE_KEY);
  const rawDeaf = safeScopedGetItem(DEAF_MODE_KEY);
  return {
    fontScale: rawScale === 'large' ? 'large' : 'normal',
    deafFriendlyMode: rawDeaf === '1',
  };
}

export function isSilentOrDeafMode(prefs = getAccessibilityPrefs()): boolean {
  return prefs.deafFriendlyMode || isSilentModeActive();
}

export function applyAccessibilityDocumentClasses(prefs = getAccessibilityPrefs()): void {
  if (typeof document === 'undefined' || !document.documentElement) return;
  document.documentElement.classList.toggle('ac-font-large', prefs.fontScale === 'large');
  document.documentElement.classList.toggle('ac-deaf-friendly', prefs.deafFriendlyMode);
  document.documentElement.classList.toggle('ac-silent-mode', isSilentModeActive());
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

export function enableSilentMode30Min(durationMin = DEFAULT_SILENT_MODE_MINUTES): AccessibilityPrefs {
  const safeMin = Math.max(5, Math.min(180, Math.round(durationMin)));
  const untilMs = getTrustedNowMs() + safeMin * 60_000;
  safeScopedSetItem(SILENT_UNTIL_KEY, String(untilMs), 'accessibilityPrefs:enableSilent30m');
  const next = getAccessibilityPrefs();
  applyAccessibilityDocumentClasses(next);
  return next;
}

export function disableSilentMode(): AccessibilityPrefs {
  safeScopedRemoveItem(SILENT_UNTIL_KEY, 'accessibilityPrefs:disableSilent');
  const next = getAccessibilityPrefs();
  applyAccessibilityDocumentClasses(next);
  return next;
}

export function toggleSilentMode30Min(): AccessibilityPrefs {
  return isSilentModeActive() ? disableSilentMode() : enableSilentMode30Min(DEFAULT_SILENT_MODE_MINUTES);
}

/**
 * Lọc bỏ câu hỏi nghe thuần (và câu bắt nói micro khi đang bật Chế độ Im lặng 30p) khỏi hàng đợi bài học.
 */
export function filterBlindListeningQuestions<T extends { kind: string }>(
  questions: T[],
  deafFriendly?: boolean,
): T[] {
  const prefs = getAccessibilityPrefs();
  const effectiveDeaf = typeof deafFriendly === 'boolean' ? deafFriendly : prefs.deafFriendlyMode;
  const silentActive = typeof deafFriendly === 'boolean' ? false : isSilentModeActive();
  if (!effectiveDeaf && !silentActive) return questions;
  return questions.filter((q) => {
    if (BLIND_LISTENING_QUESTION_KINDS.has(q.kind)) return false;
    if (silentActive && SPEAKING_QUESTION_KINDS.has(q.kind)) return false;
    return true;
  });
}
