/**
 * Hệ thống 8 nền không khí dịu mắt cho Yubao Lang (`themeSync.ts`):
 * - Bỏ hoàn toàn chế độ Tối (Dark Mode); toàn bộ thẻ nội dung & nút điều khiển luôn giữ nền trắng sạch rõ nét.
 * - Chỉ đổi nền không khí (Ambient Canvas) & sắc kính mờ của Sidebar/Thanh điều hướng:
 *   `default` (Mặc định) · `mist` (Sương) · `forest` (Rừng) · `dusk` (Hoàng hôn) ·
 *   `sand` (Cát) · `sakura` (Anh đào) · `dawn` (Bình minh) · `jade` (Ngọc bích).
 * - Giữ tương thích ngược cho các caller/test cũ của `ThemeMode` / `applyThemeEverywhere`.
 */
import { safeStorageGetItem, safeStorageSetItem } from './storageGuard';

export type ThemeMode = 'light' | 'dark';

export type BackdropId =
  | 'default'
  | 'mist'
  | 'forest'
  | 'dusk'
  | 'sand'
  | 'sakura'
  | 'dawn'
  | 'jade'
  | 'night';

export interface BackdropOption {
  id: BackdropId;
  labelVi: string;
  descVi: string;
  swatchCss: string;
  dotCss: string;
}

export const BACKDROP_OPTIONS: readonly BackdropOption[] = [
  {
    id: 'default',
    labelVi: 'Mặc định',
    descVi: 'Sứ trắng tinh khiết',
    swatchCss: 'linear-gradient(135deg, #FFFFFF 0%, #F1F5F9 100%)',
    dotCss: '#FFFFFF',
  },
  {
    id: 'mist',
    labelVi: 'Sương',
    descVi: 'Xanh sương sớm mát mắt',
    swatchCss: 'linear-gradient(135deg, #BAE6FD 0%, #E0F2FE 52%, #C7D2FE 100%)',
    dotCss: 'linear-gradient(135deg, #93C5FD, #C7D2FE)',
  },
  {
    id: 'forest',
    labelVi: 'Rừng',
    descVi: 'Lá trúc xanh dịu',
    swatchCss: 'linear-gradient(135deg, #A7F3D0 0%, #DCFCE7 52%, #99F6E4 100%)',
    dotCss: 'linear-gradient(135deg, #6EE7B7, #A7F3D0)',
  },
  {
    id: 'dusk',
    labelVi: 'Hoàng hôn',
    descVi: 'Tím oải hương nhẹ',
    swatchCss: 'linear-gradient(135deg, #E9D5FF 0%, #F3E8FF 52%, #C7D2FE 100%)',
    dotCss: 'linear-gradient(135deg, #DDD6FE, #FBCFE8)',
  },
  {
    id: 'sand',
    labelVi: 'Cát',
    descVi: 'Cát ấm giấy sách',
    swatchCss: 'linear-gradient(135deg, #FDE68A 0%, #FEF3C7 52%, #FED7AA 100%)',
    dotCss: 'linear-gradient(135deg, #FDE68A, #FED7AA)',
  },
  {
    id: 'sakura',
    labelVi: 'Anh đào',
    descVi: 'Hồng phấn thanh thoát',
    swatchCss: 'linear-gradient(135deg, #FBCFE8 0%, #FFF4F7 54%, #E9D5FF 100%)',
    dotCss: 'linear-gradient(135deg, #F9A8D4, #E9D5FF)',
  },
  {
    id: 'dawn',
    labelVi: 'Bình minh',
    descVi: 'Đào nhạt pha trời sáng',
    swatchCss: 'linear-gradient(135deg, #FED7AA 0%, #FFF3EA 50%, #BAE6FD 100%)',
    dotCss: 'linear-gradient(135deg, #FDBA74, #BAE6FD)',
  },
  {
    id: 'jade',
    labelVi: 'Ngọc bích',
    descVi: 'Sắc ngọc thương hiệu Yubao',
    swatchCss: 'linear-gradient(135deg, #99F6E4 0%, #E8FAF6 52%, #BAE6FD 100%)',
    dotCss: 'linear-gradient(135deg, #5EEAD4, #93C5FD)',
  },
  {
    id: 'night',
    labelVi: 'Đêm dịu',
    descVi: 'Than chì êm mắt, dịu nhẹ không chói',
    swatchCss: 'linear-gradient(135deg, #191D24 0%, #232934 54%, #182028 100%)',
    dotCss: 'linear-gradient(135deg, #333C4B, #1A1E26)',
  },
] as const;

const VALID_BACKDROPS = new Set<string>(BACKDROP_OPTIONS.map((b) => b.id));
const BACKDROP_KEY = 'yubao-lang-backdrop';
const THEME_KEY = 'yubao-lang-theme';

export const THEME_CHANGE_EVENT = 'yubao:theme-change';
export const BACKDROP_CHANGE_EVENT = 'yubao:backdrop-change';

export const THEME_SUN_SVG =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>';
export const THEME_MOON_SVG =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>';

export function normalizeBackdropId(raw: string | null | undefined): BackdropId {
  if (raw && VALID_BACKDROPS.has(raw)) return raw as BackdropId;
  return 'default';
}

export function getActiveBackdrop(): BackdropId {
  if (typeof document !== 'undefined') {
    const domVal = document.documentElement.dataset.backdrop;
    if (domVal && VALID_BACKDROPS.has(domVal)) return domVal as BackdropId;
  }
  return normalizeBackdropId(safeStorageGetItem(BACKDROP_KEY));
}

export function getBackdropMeta(id: BackdropId): BackdropOption {
  return BACKDROP_OPTIONS.find((b) => b.id === id) ?? BACKDROP_OPTIONS[0];
}

export function syncBackdropControlsInDom(next: BackdropId, root: ParentNode = document): void {
  if (typeof document === 'undefined') return;
  const meta = getBackdropMeta(next);
  root.querySelectorAll<HTMLElement>('[data-backdrop-pick]').forEach((el) => {
    const active = el.dataset.backdropPick === next;
    el.classList.toggle('is-active', active);
    el.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  root.querySelectorAll<HTMLElement>('[data-active-backdrop-label]').forEach((el) => {
    el.textContent = meta.labelVi;
  });
  root.querySelectorAll<HTMLElement>('[data-backdrop-preview-box]').forEach((el) => {
    el.style.background = meta.swatchCss;
  });
}

export function applyBackdropEverywhere(next: BackdropId, source = 'themeSync'): void {
  const safeId = normalizeBackdropId(next);
  if (typeof document !== 'undefined') {
    const html = document.documentElement;
    html.dataset.backdrop = safeId;
    html.dataset.theme = 'light';
    html.classList.remove('theme-dark');
    html.style.colorScheme = safeId === 'night' ? 'dark' : 'light';
    if (document.body) {
      document.body.dataset.theme = 'light';
      document.body.dataset.backdrop = safeId;
    }
    syncBackdropControlsInDom(safeId, document);
  }
  safeStorageSetItem(BACKDROP_KEY, safeId, source);
  safeStorageSetItem(THEME_KEY, 'light', source);
  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(new CustomEvent(BACKDROP_CHANGE_EVENT, { detail: { backdrop: safeId } }));
      window.dispatchEvent(new CustomEvent(THEME_CHANGE_EVENT, { detail: { theme: 'light', backdrop: safeId } }));
    } catch {
      // ignore in older test shims
    }
  }
}

export function cycleNextBackdrop(source = 'themeSync:cycle'): BackdropId {
  const current = getActiveBackdrop();
  const idx = BACKDROP_OPTIONS.findIndex((b) => b.id === current);
  const next = BACKDROP_OPTIONS[(idx + 1) % BACKDROP_OPTIONS.length].id;
  applyBackdropEverywhere(next, source);
  return next;
}

/** Luôn trả về `'light'` vì toàn ứng dụng đã chuyển sang hệ 8 nền không khí dịu mắt sáng sạch. */
export function getActiveTheme(): ThemeMode {
  return 'light';
}

export function syncThemeControlsInDom(_next: ThemeMode = 'light', root: ParentNode = document): void {
  syncBackdropControlsInDom(getActiveBackdrop(), root);
}

export function applyThemeEverywhere(_next: ThemeMode = 'light', source = 'themeSync'): void {
  applyBackdropEverywhere(getActiveBackdrop(), source);
}
