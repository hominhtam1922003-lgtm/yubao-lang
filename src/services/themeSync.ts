/**
 * Một nguồn sự thật duy nhất cho chế độ Sáng/Tối toàn web (`themeSync.ts`):
 * - Đồng bộ tức thì `document.documentElement.dataset.theme`, `localStorage['yubao-lang-theme']`,
 *   nút icon Sáng/Tối ở thanh bên (`[data-toggle-theme]`) và nút đổi giao diện ở Hồ sơ (`[data-pr-theme]`).
 * - TUYỆT ĐỐI không bao giờ ghi đè `textContent` phá mất icon SVG của nút thanh bên.
 */
import { safeStorageGetItem, safeStorageSetItem } from './storageGuard';

export type ThemeMode = 'light' | 'dark';

const THEME_KEY = 'yubao-lang-theme';
export const THEME_CHANGE_EVENT = 'yubao:theme-change';

export const THEME_SUN_SVG =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>';
export const THEME_MOON_SVG =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';

export function getActiveTheme(): ThemeMode {
  if (typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark') {
    return 'dark';
  }
  const stored = safeStorageGetItem(THEME_KEY);
  return stored === 'dark' ? 'dark' : 'light';
}

export function syncThemeControlsInDom(next: ThemeMode, root: ParentNode = document): void {
  if (typeof document === 'undefined') return;
  const isDark = next === 'dark';

  root.querySelectorAll<HTMLElement>('[data-toggle-theme]').forEach((btn) => {
    btn.innerHTML = isDark ? THEME_SUN_SVG : THEME_MOON_SVG;
    btn.setAttribute(
      'title',
      isDark ? 'Đang chế độ Tối · Bấm chuyển sang Sáng' : 'Đang chế độ Sáng · Bấm chuyển sang Tối',
    );
    btn.setAttribute(
      'aria-label',
      isDark ? 'Đang chế độ Tối · Chuyển sang giao diện Sáng' : 'Đang chế độ Sáng · Chuyển sang giao diện Tối',
    );
    btn.setAttribute('aria-pressed', isDark ? 'true' : 'false');
    btn.setAttribute('data-theme-state', next);
  });

  root.querySelectorAll<HTMLElement>('[data-pr-theme]').forEach((btn) => {
    btn.textContent = isDark ? 'Đổi sang Sáng' : 'Đổi sang Tối';
    btn.setAttribute('aria-pressed', isDark ? 'true' : 'false');
    btn.setAttribute('data-theme-state', next);
  });

  root.querySelectorAll<HTMLElement>('[data-pr-theme-label]').forEach((el) => {
    el.textContent = isDark ? 'Tối' : 'Sáng';
  });
}

export function applyThemeEverywhere(next: ThemeMode, source = 'themeSync'): void {
  if (typeof document !== 'undefined') {
    const html = document.documentElement;
    html.dataset.theme = next;
    html.classList.toggle('theme-dark', next === 'dark');
    html.style.colorScheme = next;
    if (document.body) {
      document.body.dataset.theme = next;
    }
    syncThemeControlsInDom(next, document);
    // Ép trình duyệt cập nhật đồng bộ CSS custom properties khi chuyển Sáng/Tối tại chỗ
    void html.offsetHeight;
  }
  safeStorageSetItem(THEME_KEY, next, source);
  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(new CustomEvent(THEME_CHANGE_EVENT, { detail: { theme: next } }));
    } catch {
      // ignore in older test shims
    }
  }
}
