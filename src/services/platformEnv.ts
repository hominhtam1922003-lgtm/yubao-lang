/**
 * YL-052: Nhận diện trình duyệt trong ứng dụng (In-App Browser / WebView) như Zalo,
 * Facebook, Messenger, Instagram, TikTok, Line, WeChat — nơi micro và IndexedDB hay bị chặn.
 */
import { escapeHtml } from '../utils/html';

export type InAppBrowserName =
  | 'Zalo'
  | 'Facebook'
  | 'Messenger'
  | 'Instagram'
  | 'TikTok'
  | 'Line'
  | 'WebView';

export interface InAppBrowserInfo {
  isInApp: boolean;
  appName: InAppBrowserName | null;
}

/**
 * Phát hiện In-App Browser từ chuỗi User-Agent (mặc định đọc `navigator.userAgent`).
 * Trả `{ isInApp: false, appName: null }` cho Safari chuẩn và Chrome chuẩn.
 */
export function detectInAppBrowser(ua?: string): InAppBrowserInfo {
  const raw =
    typeof ua === 'string'
      ? ua
      : typeof navigator !== 'undefined' && typeof navigator.userAgent === 'string'
        ? navigator.userAgent
        : '';
  if (!raw) return { isInApp: false, appName: null };

  if (/Zalo/i.test(raw)) return { isInApp: true, appName: 'Zalo' };
  if (/Messenger|FBAN\/Messenger|Orca-Android/i.test(raw)) {
    return { isInApp: true, appName: 'Messenger' };
  }
  if (/FBAN|FBAV|FB_IAB/i.test(raw)) return { isInApp: true, appName: 'Facebook' };
  if (/Instagram/i.test(raw)) return { isInApp: true, appName: 'Instagram' };
  if (/musical_ly|BytedanceWebview|TikTok/i.test(raw)) return { isInApp: true, appName: 'TikTok' };
  if (/Line\//i.test(raw)) return { isInApp: true, appName: 'Line' };
  if (/MicroMessenger|;\s*wv\)/i.test(raw)) return { isInApp: true, appName: 'WebView' };

  return { isInApp: false, appName: null };
}

/**
 * Dựng banner cảnh báo đầu trang khi người học mở Yubao Lang từ In-App Browser (YL-052).
 */
export function renderInAppBrowserBannerHtml(ua?: string): string {
  const info = detectInAppBrowser(ua);
  if (!info.isInApp) return '';
  const appLabel = info.appName ?? 'ứng dụng';
  return `
    <div data-inapp-banner role="alert" style="margin:0 0 12px;padding:12px 14px;border-radius:14px;background:var(--ac-gold-soft);border:1.5px solid rgba(245,158,11,0.55);color:var(--ac-ink);display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;font-size:13px;">
      <div style="flex:1;min-width:220px;line-height:1.45;">
        <strong>⚠ Bạn đang mở bằng trình duyệt trong ${escapeHtml(appLabel)}</strong> — trình duyệt này thường chặn Micro và có thể làm mất tiến độ học.
        Hãy bấm nút <strong>⋯</strong> hoặc <strong>⋮</strong> ở góc trên rồi chọn <strong>"Mở bằng Safari / Chrome"</strong>.
      </div>
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <button type="button" class="btn btn-sm btn-comm" data-inapp-copy-url>Sao chép đường dẫn để mở bằng Safari / Chrome</button>
        <span data-inapp-copy-status style="font-size:12px;font-weight:700;color:var(--ac-brand-text);display:none;"></span>
      </div>
    </div>
  `;
}

/**
 * Gắn sự kiện sao chép URL hiện tại cho banner In-App Browser.
 */
export function bindInAppBrowserBanner(root: ParentNode): void {
  const btn = root.querySelector<HTMLButtonElement>('[data-inapp-copy-url]');
  if (!btn) return;
  btn.addEventListener('click', async () => {
    const statusEl = root.querySelector<HTMLElement>('[data-inapp-copy-status]');
    const url = typeof window !== 'undefined' ? window.location.href : 'https://yubao.online';
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      }
      if (statusEl) {
        statusEl.style.display = 'inline';
        statusEl.textContent = '✓ Đã sao chép! Dán vào Safari hoặc Chrome để học mượt nhất.';
      }
    } catch {
      if (statusEl) {
        statusEl.style.display = 'inline';
        statusEl.textContent = `Hãy mở địa chỉ: ${url}`;
      }
    }
  });
}
