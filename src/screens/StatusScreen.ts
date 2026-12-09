/**
 * Trang Trạng Thái & Giám Sát Phiên Bản Đang Chạy (`#/status`, YL-040):
 * Hiển thị minh bạch commit SHA đang phục vụ, SW cache version, Content Vault version,
 * trạng thái Service Worker và cảnh báo ngay khi client bị giữ bản cũ lệch server.
 */
import { checkLiveReleaseHealth, forceRefreshAppRelease } from '../services/releaseMonitor';
import { escapeHtml } from '../utils/html';

export async function renderStatusScreen(root: HTMLElement): Promise<() => void> {
  const report = await checkLiveReleaseHealth();
  let swState = 'Chưa đăng ký';
  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg?.active) swState = `Đang hoạt động (${reg.active.state})`;
      else if (reg?.installing) swState = 'Đang cài đặt bản mới';
      else if (reg?.waiting) swState = 'Có bản mới đang chờ kích hoạt';
    }
  } catch {
    swState = 'Không đọc được trạng thái SW';
  }

  const badgeBg =
    report.status === 'up-to-date'
      ? 'var(--ac-brand-soft)'
      : report.status === 'stale-client'
        ? 'var(--ac-err-soft)'
        : 'var(--ac-bg-soft)';
  const badgeColor =
    report.status === 'up-to-date'
      ? 'var(--ac-brand-text)'
      : report.status === 'stale-client'
        ? 'var(--ac-err-deep)'
        : 'var(--ac-muted)';
  const statusLabel =
    report.status === 'up-to-date'
      ? '✓ Khớp phiên bản mới nhất'
      : report.status === 'stale-client'
        ? '⚠ Phát hiện bản cũ trên trình duyệt'
        : 'ℹ Chế độ cục bộ / chưa có release-meta.json';

  root.innerHTML = `
    <div style="max-width:680px;margin:24px auto;padding:0 16px;">
      <section class="clay-card" style="padding:24px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px;">
          <div>
            <h1 style="margin:0 0 4px;font-size:21px;font-weight:800;color:var(--ac-ink);">Trạng thái Hệ thống & Phiên bản Yubao Lang</h1>
            <div style="font-size:13px;color:var(--ac-muted);">Cổng giám sát bản đang phục vụ (YL-040) · Kiểm lúc ${escapeHtml(new Date(report.checkedAt).toLocaleString('vi-VN'))}</div>
          </div>
          <span data-status-badge style="padding:6px 12px;border-radius:999px;background:${badgeBg};color:${badgeColor};font-size:12.5px;font-weight:800;">
            ${escapeHtml(statusLabel)}
          </span>
        </div>

        ${
          report.status === 'stale-client'
            ? `<div data-stale-release-warning role="alert" style="padding:12px 14px;border-radius:12px;background:var(--ac-err-soft);border:1.5px solid var(--ac-err);color:var(--ac-err-deep);margin-bottom:16px;font-size:13px;">
                <div style="font-weight:800;margin-bottom:6px;">Trình duyệt đang giữ bản cũ lệch với máy chủ:</div>
                ${report.driftReasons.map((r) => `<div>• ${escapeHtml(r)}</div>`).join('')}
              </div>`
            : report.error
              ? `<div style="padding:10px 12px;border-radius:12px;background:var(--ac-bg-soft);color:var(--ac-muted);margin-bottom:16px;font-size:13px;">
                  ${escapeHtml(report.error)}
                </div>`
              : ''
        }

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;margin-bottom:16px;">
          <div style="padding:14px;border-radius:14px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);">
            <div style="font-size:12px;font-weight:800;color:var(--ac-muted);text-transform:uppercase;margin-bottom:6px;">Bundle trên trình duyệt</div>
            <div style="font-size:13.5px;line-height:1.6;color:var(--ac-ink);">
              <div>Release: <strong>v${report.client.releaseNum}</strong></div>
              <div>SW Cache: <code>${escapeHtml(report.client.swCacheName)}</code></div>
              <div>Audio Cache: <code>${escapeHtml(report.client.audioCacheName)}</code></div>
              <div>Vault Ver: <code>${escapeHtml(report.client.contentVaultVer)}</code></div>
              <div>Service Worker: <strong>${escapeHtml(swState)}</strong></div>
            </div>
          </div>

          <div style="padding:14px;border-radius:14px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);">
            <div style="font-size:12px;font-weight:800;color:var(--ac-muted);text-transform:uppercase;margin-bottom:6px;">Bản mới nhất trên máy chủ</div>
            ${
              report.live
                ? `<div style="font-size:13.5px;line-height:1.6;color:var(--ac-ink);">
                    <div>Commit: <code data-live-commit>${escapeHtml(report.live.shortSha || report.live.commitSha.slice(0, 7))}</code></div>
                    <div>Build lúc: <strong>${escapeHtml(report.live.builtAt)}</strong></div>
                    <div>SW Cache: <code>${escapeHtml(report.live.swCacheName)}</code></div>
                    <div>Vault Ver: <code>${escapeHtml(report.live.contentVaultVer)}</code></div>
                    <div>Tài nguyên: ${report.live.contentYbcCount ?? 0} .ybc · ${report.live.strokeFilesCount ?? 0} nét · ${report.live.audioFilesCount ?? 0} audio</div>
                  </div>`
                : `<div style="font-size:13px;color:var(--ac-muted);">Chưa đọc được <code>/release-meta.json</code> (môi trường dev hoặc mạng offline).</div>`
            }
          </div>
        </div>

        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          <button type="button" class="btn btn-sm btn-comm" data-force-refresh>Xóa cache & Nạp bản mới nhất</button>
          <a href="#/path" class="btn btn-sm btn-soft">Về Lộ trình học</a>
        </div>
      </section>
    </div>
  `;

  root.querySelector('[data-force-refresh]')?.addEventListener('click', () => {
    void forceRefreshAppRelease();
  });

  return () => {};
}
