/**
 * Trải nghiệm cài đặt ứng dụng PWA / Android TWA (SPEC-DONG-GOI-STORE.md — Tab B UI):
 * - Bắt sự kiện `beforeinstallprompt` (chặn mini-infobar mặc định), hiển thị lời mời cài đặt nhẹ không chặn học.
 * - Phát hiện chính xác trạng thái đã cài đặt (`installed-twa` từ Google Play / `installed-pwa` từ Màn hình chính)
 *   để ẩn lời mời thừa và hiển thị trạng thái rõ ràng trên Hồ sơ (`ProfileScreen`).
 * - Tôn trọng quy tắc trẻ em: không bật lời mời cài ở nhóm `4-6` tuổi; nhường banner cho cảnh báo In-App Browser (`YL-052`).
 */
import type { AgeBand } from '../services/ageBandPolicy';
import { getNativePlatform, isNativeAppRuntime } from '../services/nativeShell';
import { detectPlatformEnv, type PlatformEnvSnapshot } from '../services/platformEnv';
import {
  safeStorageGetItem,
  safeStorageRemoveItem,
  safeStorageSetItem,
} from '../services/storageGuard';
import { UI_STROKE_ICONS } from './uiFlags';
import { escapeHtml } from '../utils/html';

export interface BeforeInstallPromptEventLike extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform?: string }>;
}

export type AppInstallState =
  | 'installed-windows'
  | 'installed-android'
  | 'installed-twa'
  | 'installed-pwa'
  | 'installable'
  | 'ios-guide'
  | 'browser';

const INSTALL_DISMISS_STORAGE_KEY = 'yubao-app-install-dismissed-v1';
const INSTALL_DISMISS_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 ngày

let deferredInstallPrompt: BeforeInstallPromptEventLike | null = null;
let installedViaEvent = false;
let listenerBound = false;
const listeners = new Set<() => void>();

function notifyListeners(): void {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // bỏ qua listener lỗi
    }
  });
}

function handleBeforeInstallPrompt(e: Event): void {
  const promptEv = e as BeforeInstallPromptEventLike;
  if (typeof promptEv.prompt !== 'function') return;
  e.preventDefault();
  deferredInstallPrompt = promptEv;
  notifyListeners();
}

function handleAppInstalled(): void {
  installedViaEvent = true;
  deferredInstallPrompt = null;
  notifyListeners();
}

/**
 * Đăng ký bộ lắng nghe sự kiện cài đặt PWA một lần duy nhất trên `window`.
 */
export function initAppInstallListener(): void {
  if (listenerBound || typeof window === 'undefined') return;
  listenerBound = true;
  window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  window.addEventListener('appinstalled', handleAppInstalled);
}

/**
 * Theo dõi thay đổi trạng thái cài đặt để tự cập nhật UI khi `beforeinstallprompt` hoặc `appinstalled` bắn ra.
 */
export function subscribeAppInstallChange(fn: () => void): () => void {
  initAppInstallListener();
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/**
 * Xác định trạng thái cài đặt hiện tại của ứng dụng trên thiết bị.
 */
export function getAppInstallState(opts?: {
  env?: PlatformEnvSnapshot;
  referrer?: string;
}): AppInstallState {
  initAppInstallListener();
  const nativePlatform = getNativePlatform();
  if (nativePlatform === 'windows-tauri') return 'installed-windows';
  if (nativePlatform === 'android-capacitor') return 'installed-android';

  const env = opts?.env ?? detectPlatformEnv();
  const ref =
    typeof opts?.referrer === 'string'
      ? opts.referrer
      : typeof document !== 'undefined' && typeof document.referrer === 'string'
        ? document.referrer
        : '';

  if (ref.startsWith('android-app://')) {
    return 'installed-twa';
  }
  if (installedViaEvent || env.isStandalonePwa) {
    return 'installed-pwa';
  }
  if (deferredInstallPrompt) {
    return 'installable';
  }
  if (env.isIosSafariTab) {
    return 'ios-guide';
  }
  return 'browser';
}

export function isAppInstallDismissed(nowMs = Date.now()): boolean {
  const raw = safeStorageGetItem(INSTALL_DISMISS_STORAGE_KEY);
  if (!raw) return false;
  const ts = Number(raw);
  if (!Number.isFinite(ts)) return false;
  return nowMs - ts < INSTALL_DISMISS_TTL_MS;
}

export function dismissAppInstallPrompt(nowMs = Date.now()): void {
  safeStorageSetItem(INSTALL_DISMISS_STORAGE_KEY, String(nowMs), 'appInstall:dismiss');
  notifyListeners();
}

/**
 * Kích hoạt hộp thoại cài đặt gốc từ trình duyệt (Chrome/Edge/Android).
 */
export async function triggerNativeInstallPrompt(): Promise<{
  outcome: 'accepted' | 'dismissed' | 'unavailable';
}> {
  if (!deferredInstallPrompt) {
    return { outcome: 'unavailable' };
  }
  const activePrompt = deferredInstallPrompt;
  deferredInstallPrompt = null;
  try {
    await activePrompt.prompt();
    const choice = await activePrompt.userChoice;
    if (choice.outcome === 'accepted') {
      installedViaEvent = true;
    }
    notifyListeners();
    return { outcome: choice.outcome === 'accepted' ? 'accepted' : 'dismissed' };
  } catch {
    notifyListeners();
    return { outcome: 'dismissed' };
  }
}

/**
 * Đặt lại trạng thái trong test tự động.
 */
export function resetAppInstallStateForTests(): void {
  deferredInstallPrompt = null;
  installedViaEvent = false;
  safeStorageRemoveItem(INSTALL_DISMISS_STORAGE_KEY, 'appInstall:reset');
}

/**
 * Dựng thẻ lời mời cài đặt ứng dụng gọn nhẹ trong `AppShell` (chỉ hiện khi trình duyệt báo `installable`
 * và người học chưa ẩn; không làm phiền trẻ 4–6 tuổi và không chồng chéo banner In-App Browser).
 */
export function renderAppInstallBannerHtml(opts?: {
  ageBand?: AgeBand;
  env?: PlatformEnvSnapshot;
  referrer?: string;
}): string {
  if (isNativeAppRuntime()) return '';
  const env = opts?.env ?? detectPlatformEnv();
  if (env.isInAppBrowser) return '';
  if (opts?.ageBand === '4-6') return '';
  const state = getAppInstallState({ env, referrer: opts?.referrer });
  if (state !== 'installable') return '';
  if (isAppInstallDismissed()) return '';

  return `
    <div class="ac-rail-card" data-app-install-banner style="background:var(--ac-brand-soft);border-color:var(--ac-brand);padding:9px 12px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
        <div style="display:flex;align-items:center;gap:9px;min-width:0;flex:1 1 200px;">
          <img src="icons/icon-192.png" alt="Biểu tượng Yubao Lang" width="28" height="28" style="border-radius:8px;flex:none;" />
          <div style="min-width:0;">
            <div style="font-size:13px;font-weight:800;color:var(--ac-ink);line-height:1.25;">Cài ứng dụng Yubao Lang</div>
            <div style="font-size:11px;color:var(--ac-muted);font-weight:600;">Mở toàn màn hình, vào bài nhanh &amp; học mượt hơn</div>
          </div>
        </div>
        <div style="display:flex;gap:6px;align-items:center;flex:none;">
          <button type="button" class="btn btn-sm btn-comm" data-install-app-btn style="padding:6px 14px;font-size:12px;">Cài ứng dụng</button>
          <button type="button" class="btn btn-sm btn-soft" data-install-dismiss-btn style="padding:6px 10px;font-size:12px;">Để sau</button>
        </div>
      </div>
      <div data-install-feedback style="display:none;margin-top:6px;font-size:11.5px;font-weight:700;color:var(--ac-brand-text);"></div>
    </div>
  `;
}

/**
 * Dựng thẻ trạng thái cài đặt ứng dụng rõ ràng trên màn Hồ sơ & Cài đặt (`ProfileScreen`).
 */
export function renderAppInstallCardHtml(opts?: {
  env?: PlatformEnvSnapshot;
  referrer?: string;
}): string {
  const env = opts?.env ?? detectPlatformEnv();
  const state = getAppInstallState({ env, referrer: opts?.referrer });

  let badgeLabel = 'Đang dùng trên trình duyệt';
  let badgeBg = 'var(--ac-bg-soft)';
  let badgeColor = 'var(--ac-muted)';
  let descHtml =
    'Bạn có thể cài Yubao Lang lên màn hình chính từ trình đơn trình duyệt (⋮ → Cài đặt ứng dụng) để mở toàn màn hình không thanh địa chỉ.';
  let actionHtml = '';

  if (state === 'installed-windows') {
    badgeLabel = 'Đã cài đặt · Ứng dụng Windows (.exe)';
    badgeBg = 'var(--ac-brand-soft)';
    badgeColor = 'var(--ac-brand-text)';
    descHtml =
      'Bạn đang dùng ứng dụng Yubao Lang bản Windows (.exe). Dữ liệu học được lưu bền trên máy, tự kiểm tra cập nhật khi mở ngoài bài học.';
    actionHtml = `<a href="#/download" class="btn btn-sm btn-soft" data-open-download-page>Trang tải &amp; Ghi chú bản mới</a>`;
  } else if (state === 'installed-android') {
    badgeLabel = 'Đã cài đặt · Ứng dụng Android (.apk)';
    badgeBg = 'var(--ac-brand-soft)';
    badgeColor = 'var(--ac-brand-text)';
    descHtml =
      'Bạn đang dùng ứng dụng Yubao Lang bản Android (.apk) với lõi học offline sẵn trong máy; âm thanh và mô hình nói được tự tải lười khi dùng.';
    actionHtml = `<a href="#/download" class="btn btn-sm btn-soft" data-open-download-page>Kiểm tra bản cập nhật</a>`;
  } else if (state === 'installed-twa') {
    badgeLabel = 'Đã cài đặt · Ứng dụng Android (Google Play)';
    badgeBg = 'var(--ac-brand-soft)';
    badgeColor = 'var(--ac-brand-text)';
    descHtml =
      'Bạn đang học trong ứng dụng Yubao Lang đã cài từ cửa hàng (chế độ độc lập toàn màn hình). Bản học và âm thanh tự cập nhật tự động.';
  } else if (state === 'installed-pwa') {
    badgeLabel = 'Đã cài đặt · Chế độ ứng dụng độc lập';
    badgeBg = 'var(--ac-brand-soft)';
    badgeColor = 'var(--ac-brand-text)';
    descHtml =
      'Yubao Lang đã được cài ra Màn hình chính và đang chạy ở chế độ ứng dụng độc lập toàn màn hình.';
  } else if (state === 'installable') {
    badgeLabel = 'Sẵn sàng cài ứng dụng';
    badgeBg = 'var(--ac-sky-soft, #E0F2FE)';
    badgeColor = 'var(--ac-sky-deep, #0369A1)';
    descHtml =
      'Thiết bị hỗ trợ cài đặt trực tiếp. Chạm nút bên dưới để thêm biểu tượng Yubao Lang ra Màn hình chính và mở toàn màn hình.';
    actionHtml = `<button type="button" class="btn btn-sm btn-comm" data-install-app-btn>Cài ứng dụng Yubao Lang</button><a href="#/download" class="btn btn-sm btn-soft" data-open-download-page>Tải .EXE / .APK</a>`;
  } else if (state === 'ios-guide') {
    badgeLabel = 'Cài trên iPhone / iPad';
    badgeBg = 'var(--ac-sky-soft, #E0F2FE)';
    badgeColor = 'var(--ac-sky-deep, #0369A1)';
    descHtml =
      `Trên Safari iPhone/iPad: chạm nút <strong>Chia sẻ ${UI_STROKE_ICONS.share}</strong> ở thanh dưới rồi chọn <strong>"Thêm vào Màn hình chính"</strong> để dùng ở chế độ toàn màn hình.`;
  } else {
    actionHtml = `<a href="#/download" class="btn btn-sm btn-soft" data-open-download-page>Tải bản Windows (.exe) / Android (.apk)</a>`;
  }

  return `
    <div data-pr-install-card data-install-status="${escapeHtml(state)}" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;padding:12px 14px;border-radius:12px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);margin-bottom:14px;">
      <div style="display:flex;align-items:flex-start;gap:11px;flex:1 1 200px;min-width:0;">
        <img src="icons/icon-192.png" alt="Biểu tượng Yubao Lang" width="42" height="42" style="border-radius:11px;flex:none;border:1px solid var(--ac-border);" />
        <div style="min-width:0;flex:1;">
          <div style="display:flex;align-items:center;gap:6px 8px;flex-wrap:wrap;margin-bottom:4px;line-height:1.35;">
            <span style="font-size:13.5px;font-weight:800;color:var(--ac-ink);white-space:normal;">Ứng dụng trên thiết bị</span>
            <span data-install-status-badge style="padding:2px 8px;border-radius:999px;font-size:11px;font-weight:800;background:${badgeBg};color:${badgeColor};line-height:1.35;white-space:normal;max-width:100%;">${escapeHtml(badgeLabel)}</span>
          </div>
          <div style="font-size:12px;color:var(--ac-muted);line-height:1.45;overflow-wrap:anywhere;">${descHtml}</div>
          <div data-install-feedback style="display:none;margin-top:5px;font-size:12px;font-weight:700;color:var(--ac-brand-text);"></div>
        </div>
      </div>
      ${actionHtml ? `<div style="display:flex;align-items:center;gap:8px;flex:none;">${actionHtml}</div>` : ''}
    </div>
  `;
}

/**
 * Gắn sự kiện click cho nút Cài ứng dụng & Để sau trong container bất kỳ (`AppShell` hoặc `ProfileScreen`).
 */
export function bindAppInstallControls(root: ParentNode, onStateChange?: () => void): void {
  root.querySelectorAll<HTMLButtonElement>('[data-install-app-btn]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      const res = await triggerNativeInstallPrompt();
      const container = btn.closest('[data-app-install-banner], [data-pr-install-card]') ?? root;
      const feedbackEl = container.querySelector<HTMLElement>('[data-install-feedback]');
      if (res.outcome === 'accepted') {
        if (feedbackEl) {
          feedbackEl.style.display = 'block';
          feedbackEl.textContent = '✓ Đang cài đặt Yubao Lang lên màn hình chính của bạn!';
        }
        onStateChange?.();
      } else if (res.outcome === 'dismissed') {
        btn.disabled = false;
        if (feedbackEl) {
          feedbackEl.style.display = 'block';
          feedbackEl.textContent = 'Bạn có thể cài đặt Yubao Lang bất kỳ lúc nào trong mục Hồ sơ.';
        }
      } else {
        btn.disabled = false;
        onStateChange?.();
      }
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-install-dismiss-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      dismissAppInstallPrompt();
      btn.closest('[data-app-install-banner]')?.remove();
      onStateChange?.();
    });
  });
}

// Tự kích hoạt listener ngay khi module được nạp trong trình duyệt
initAppInstallListener();
