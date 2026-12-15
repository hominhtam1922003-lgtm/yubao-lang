/**
 * Trang Tải Ứng Dụng Windows (.exe) & Android (.apk) Chính Thức (`DownloadAppScreen.ts` — route `#/download`).
 *
 * - Cung cấp link tải trực tiếp installer Windows (NSIS ~10–30 MB) & Android APK (lõi offline ~15–40 MB)
 *   kèm liên kết SHA256SUMS.txt để người dùng tự đối chiếu toàn vẹn.
 * - Ghi rõ hướng dẫn xử lý cảnh báo Windows SmartScreen ("More info → Run anyway") do file `.exe` miễn phí
 *   chưa ký chứng thư số thương mại EV/OV.
 * - Không dùng emoji làm icon UI, không chứa từ kỹ thuật khó hiểu, 100% sáng/tối & di động responsive.
 */

import { UI_STROKE_ICONS } from '../components/uiFlags';
import {
  ANDROID_APK_DOWNLOAD_URL,
  RELEASES_LATEST_PAGE_URL,
  SHA256SUMS_DOWNLOAD_URL,
  WINDOWS_EXE_DOWNLOAD_URL,
  getAppVersion,
  getNativePlatform,
  openSystemBrowser,
} from '../services/nativeShell';
import { ensureSettings } from '../services/srsEngine';
import { escapeHtml } from '../utils/html';

const DESKTOP_SVG =
  '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>';
const MOBILE_SVG =
  '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>';
const DOWNLOAD_SVG =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-2px;flex:none;"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>';
const SHIELD_SVG =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-2px;flex:none;"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>';

export async function renderDownloadAppScreen(root: HTMLElement): Promise<() => void> {
  const settings = await ensureSettings().catch(() => null);
  const activeLang = settings?.activeLang ?? 'zh';
  const backPathHref = activeLang === 'zh' ? '#/path' : `#/${activeLang}/path`;
  const appVer = getAppVersion();
  const platform = getNativePlatform();

  root.innerHTML = `
    <div class="yw-study-stage" data-download-app-screen style="min-height:100vh;padding:24px 18px 56px;background:var(--ac-bg);">
      <div style="max-width:860px;margin:0 auto;display:flex;flex-direction:column;gap:16px;">
        <header style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;">
          <div>
            <span class="yw-room-pill" style="margin-bottom:8px;">Ứng dụng cài đặt miễn phí · v${escapeHtml(appVer)}</span>
            <h1 style="margin:6px 0 4px;font-size:25px;font-weight:800;color:var(--ac-ink);">Tải Yubao Lang cho Windows &amp; Android</h1>
            <div style="font-size:13.5px;color:var(--ac-muted);font-weight:600;">
              Đóng gói trực tiếp từ hệ thống học chính thức của Yubao Lang · Tự tải lười âm thanh &amp; mô hình nói offline, không tốn dung lượng thừa.
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <a href="#/profile" class="btn btn-sm btn-soft">Về Hồ sơ</a>
            <a href="${escapeHtml(backPathHref)}" class="btn btn-sm btn-comm">Về Lộ trình</a>
          </div>
        </header>

        ${
          platform !== 'web'
            ? `<div data-download-native-badge class="clay-card" style="padding:12px 16px;background:var(--ac-brand-soft);border-color:var(--ac-brand);font-size:13.5px;font-weight:700;color:var(--ac-brand-text);">
                 ${UI_STROKE_ICONS.check} Bạn đang mở trực tiếp trong ứng dụng ${platform === 'windows-tauri' ? 'Windows (.exe)' : 'Android (.apk)'} phiên bản v${escapeHtml(appVer)}.
               </div>`
            : ''
        }

        <div data-dl-release-status class="clay-card" style="padding:13px 16px;background:var(--ac-sky-soft, #E0F2FE);border-color:rgba(2,132,199,0.35);font-size:13px;color:var(--ac-ink);line-height:1.55;">
          <strong>Lưu ý phát hành thực tế:</strong> Bản <strong>Web / PWA</strong> đang hoạt động đầy đủ 100% trên Điện thoại, iPad và Máy tính (có thể cài ngay từ trình duyệt để học toàn màn hình). Bộ cài gói <code>.exe</code> và <code>.apk</code> chỉ tải được khi bản phát hành trên GitHub Releases đã hoàn tất đính kèm tệp — nếu bấm gặp trang trống/404, hãy bấm <strong>Mở trang Releases</strong> bên dưới để xem trạng thái bản dựng mới nhất hoặc dùng trực tiếp bản Web/PWA.
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:16px;">
          <section class="clay-card" data-download-card-windows style="padding:22px 20px;display:flex;flex-direction:column;gap:12px;">
            <div style="display:flex;align-items:center;gap:10px;">
              <div style="width:40px;height:40px;border-radius:12px;background:var(--ac-brand-soft);color:var(--ac-brand-text);display:flex;align-items:center;justify-content:center;">${DESKTOP_SVG}</div>
              <div>
                <h2 style="margin:0;font-size:18px;font-weight:800;color:var(--ac-ink);">Windows Desktop (.exe)</h2>
                <div style="font-size:12.5px;color:var(--ac-muted);font-weight:600;">Windows 10 / 11 (64-bit) · Bộ cài ~10–30 MB</div>
              </div>
            </div>
            <ul style="margin:0;padding-left:18px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.6;">
              <li>Dùng thành phần trình duyệt hệ thống gọn nhẹ, giữ nguyên 3 lộ trình Hoa – Anh – Nhật &amp; bộ chấm phát âm trên máy.</li>
              <li>Đăng nhập Google mở trình duyệt hệ thống an toàn và tự quay về ứng dụng; Email/mã OTP chạy trực tiếp bên trong.</li>
              <li>Tự kiểm tra bản cập nhật mới và chỉ nhắc nhẹ ngoài bài học (không bao giờ cắt ngang lúc đang học).</li>
            </ul>
            <div data-smartscreen-notice style="padding:11px 13px;border-radius:12px;background:var(--ac-gold-soft);border:1.5px solid rgba(217,119,6,0.45);color:var(--ac-ink);font-size:12.5px;line-height:1.5;">
              <div style="font-weight:800;margin-bottom:4px;">${UI_STROKE_ICONS.warn} Lưu ý khi mở file cài đặt trên Windows</div>
              Bộ cài miễn phí (0 đồng) <strong>chưa ký chứng thư số thương mại</strong>, nên Windows Defender SmartScreen có thể hiện màn hình cảnh báo xanh
              ("Windows protected your PC"). Hãy bấm <strong>More info</strong> (Thông tin thêm) → <strong>Run anyway</strong> (Vẫn chạy) để cài đặt bình thường.
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:auto;padding-top:4px;">
              <a href="${escapeHtml(WINDOWS_EXE_DOWNLOAD_URL)}" data-dl-exe-btn class="btn btn-comm" style="flex:1;justify-content:center;" target="_blank" rel="noopener noreferrer">${DOWNLOAD_SVG} Tải bản Windows (.exe)</a>
            </div>
          </section>

          <section class="clay-card" data-download-card-android style="padding:22px 20px;display:flex;flex-direction:column;gap:12px;">
            <div style="display:flex;align-items:center;gap:10px;">
              <div style="width:40px;height:40px;border-radius:12px;background:var(--ac-sky-soft, #E0F2FE);color:var(--ac-sky-deep, #0369A1);display:flex;align-items:center;justify-content:center;">${MOBILE_SVG}</div>
              <div>
                <h2 style="margin:0;font-size:18px;font-weight:800;color:var(--ac-ink);">Android (.apk)</h2>
                <div style="font-size:12.5px;color:var(--ac-muted);font-weight:600;">Android 7.0+ · Gói lõi ~15–40 MB (offline-ready)</div>
              </div>
            </div>
            <ul style="margin:0;padding-left:18px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.6;">
              <li>Đóng gói trọn bộ từ vựng, nét chữ Hán và giao diện học vào máy (~15–40 MB) — mở bài không cần mạng sau khi vào học.</li>
              <li>Âm thanh MP3 và mô hình chấm nói được tải lười theo từng ngôn ngữ khi cần dùng, tự lưu cache để nghe lại offline.</li>
              <li>Chỉ xin quyền micro đúng lúc bạn bấm nút ghi âm, và cài đè bản mới luôn giữ nguyên toàn bộ tiến độ cũ.</li>
            </ul>
            <div style="padding:11px 13px;border-radius:12px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);color:var(--ac-ink-2);font-size:12.5px;line-height:1.5;">
              <div style="font-weight:800;color:var(--ac-ink);margin-bottom:4px;">${SHIELD_SVG} Hướng dẫn cài APK an toàn trên điện thoại</div>
              Tải xong file <strong>Yubao-Lang.apk</strong>, chạm mở file và cho phép trình duyệt/Quản lý tệp quyền <strong>"Cài đặt ứng dụng từ nguồn này"</strong> trong bước cài đầu tiên.
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:auto;padding-top:4px;">
              <a href="${escapeHtml(ANDROID_APK_DOWNLOAD_URL)}" data-dl-apk-btn class="btn btn-comm" style="flex:1;justify-content:center;" target="_blank" rel="noopener noreferrer">${DOWNLOAD_SVG} Tải bản Android (.apk)</a>
            </div>
          </section>
        </div>

        <section class="clay-card" data-download-verify-box style="padding:16px 20px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
          <div style="flex:1;min-width:240px;">
            <div style="font-size:14px;font-weight:800;color:var(--ac-ink);margin-bottom:3px;">${SHIELD_SVG} Kiểm tra mã băm SHA-256 &amp; Ghi chú phát hành</div>
            <div style="font-size:12.5px;color:var(--ac-muted);line-height:1.5;">
              Mọi bản dựng đều được biên dịch tự động trên GitHub Actions kèm tệp <code>SHA256SUMS.txt</code> để bạn kiểm tra file nguyên vẹn 100%.
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <a href="${escapeHtml(SHA256SUMS_DOWNLOAD_URL)}" data-dl-sha256-btn class="btn btn-sm btn-soft" target="_blank" rel="noopener noreferrer">Tải SHA256SUMS.txt</a>
            <a href="${escapeHtml(RELEASES_LATEST_PAGE_URL)}" data-dl-releases-btn class="btn btn-sm btn-soft" target="_blank" rel="noopener noreferrer">Mở trang Releases</a>
          </div>
        </section>

        <details class="clay-card" data-screen-protection-disclosure style="padding:14px 20px;">
          <summary style="cursor:pointer;font-size:13.5px;font-weight:800;color:var(--ac-ink);">${SHIELD_SVG} Chi tiết kỹ thuật: Bảo vệ chống chụp / quay màn hình theo từng nền tảng</summary>
          <ul style="margin:10px 0 0;padding-left:18px;font-size:12.5px;color:var(--ac-ink-2);line-height:1.6;">
            <li><strong>Android (.apk):</strong> Bật cờ bảo mật hệ điều hành (<code>FLAG_SECURE</code>) chặn chụp ảnh màn hình và quay màn hình ứng dụng.</li>
            <li><strong>Windows (.exe):</strong> Bật khóa bảo vệ cửa sổ hệ điều hành (<code>SetWindowDisplayAffinity</code>) để công cụ chụp/quay màn hình chỉ thấy khung đen.</li>
            <li><strong>Trình duyệt Web / PWA:</strong> Áp dụng lớp hạn chế tối đa trong phạm vi trình duyệt (che màn khi nhấn PrintScreen, chặn in/lưu nhanh và kéo thả ảnh). Do giới hạn kiến trúc trình duyệt, Web <strong>không thể ngăn hoàn toàn</strong> phần mềm quay màn hình cấp hệ điều hành hoặc chụp bằng thiết bị ngoài — nên dùng bản <strong>.apk</strong> / <strong>.exe</strong> khi cần bảo vệ chặt hơn.</li>
          </ul>
        </details>
      </div>
    </div>
  `;

  if (platform === 'windows-tauri') {
    root.querySelectorAll<HTMLAnchorElement>('[data-dl-exe-btn], [data-dl-apk-btn], [data-dl-sha256-btn], [data-dl-releases-btn]').forEach((a) => {
      a.addEventListener('click', (ev) => {
        const href = a.getAttribute('href');
        if (!href) return;
        ev.preventDefault();
        void openSystemBrowser(href);
      });
    });
  }

  return () => {};
}
