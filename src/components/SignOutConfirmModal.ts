/**
 * Hộp Thoại Xác Nhận Đăng Xuất An Toàn (`SignOutConfirmModal.ts` — SPEC-YL-090):
 * - Cấm xoá IndexedDB trước khi đồng bộ đám mây thành công (trừ khi người dùng chủ động xác nhận bước 2).
 * - Giải thích rõ tâm lý: "Tiến độ tài khoản đã lưu an toàn trên đám mây — máy chỉ chuyển về chế độ Khách tạm thời,
 *   đăng nhập lại bất cứ lúc nào để lấy lại nguyên vẹn!"
 * - Khi mất mạng / đồng bộ lỗi / vượt timeout 4.000ms: giữ modal mở, hiện `[data-so-unsynced-warn]` kèm 3 lựa chọn:
 *   1) `[data-so-export-json]` Tải file sao lưu JSON trước
 *   2) `[data-so-retry]` Thử đồng bộ lại
 *   3) `[data-so-force]` Tôi hiểu rủi ro — Vẫn đăng xuất
 */

import { exportFullBackup, signOutAccount, syncCloudProgress } from '../services/authService';
import { purgeAllRecordedBuffers } from '../services/recorder';
import { signBackupEnvelope } from '../services/securityGuard';
import { escapeHtml } from '../utils/html';

let activeSignOutModal: HTMLElement | null = null;

export function closeSignOutConfirmModal(): void {
  activeSignOutModal?.remove();
  activeSignOutModal = null;
}

export interface SignOutConfirmModalOptions {
  syncTimeoutMs?: number;
  /** Cho phép test tiêm syncCloudProgress / signOutAccount giả lập. */
  syncBeforeSignOut?: () => Promise<{ ok: boolean; error?: string }>;
  performSignOut?: () => Promise<void>;
  onSignedOut?: (opts: { forcedWithoutSync: boolean }) => void;
  onCancel?: () => void;
}

export function openSignOutConfirmModal(opts?: SignOutConfirmModalOptions): void {
  closeSignOutConfirmModal();

  const syncTimeoutMs = opts?.syncTimeoutMs ?? 4_000;
  let busy = false;
  let unsyncedError = '';
  let exportDone = false;

  const modal = document.createElement('div');
  modal.className = 'yw-guidebook-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', 'Xác nhận đăng xuất an toàn');
  modal.dataset.signoutConfirmModal = '1';

  const cancel = () => {
    if (busy) return;
    closeSignOutConfirmModal();
    opts?.onCancel?.();
  };

  const runForceSignOut = async (forcedWithoutSync: boolean) => {
    busy = true;
    render();
    try {
      purgeAllRecordedBuffers();
      await (opts?.performSignOut ? opts.performSignOut() : signOutAccount());
      busy = false;
      closeSignOutConfirmModal();
      opts?.onSignedOut?.({ forcedWithoutSync });
    } catch {
      busy = false;
      unsyncedError = 'Chưa đăng xuất được lúc này — tài khoản và bài học trên máy vẫn an toàn, bạn thử bấm lại sau vài giây nhé.';
      render();
    }
  };

  const runSyncThenSignOut = async () => {
    if (busy) return;
    busy = true;
    unsyncedError = '';
    render();

    const syncFn = opts?.syncBeforeSignOut ?? syncCloudProgress;
    let syncRes: { ok: boolean; error?: string };
    try {
      const timeoutPromise = new Promise<{ ok: false; error: string }>((resolve) => {
        window.setTimeout(
          () => resolve({ ok: false, error: 'Mạng hơi chậm nên chưa kịp gửi bài mới lên mây — bạn có thể tải tệp sao lưu về máy hoặc thử đồng bộ lại nhé.' }),
          syncTimeoutMs,
        );
      });
      syncRes = await Promise.race([syncFn(), timeoutPromise]);
    } catch {
      syncRes = { ok: false, error: 'Chưa kết nối được để lưu bài lên mây — bài vừa học vẫn còn nguyên trên máy, bạn kiểm tra mạng rồi thử lại hoặc tải tệp sao lưu trước nhé.' };
    }

    if (!syncRes.ok) {
      // YL-090: Đồng bộ thất bại -> DỪNG LẠI, giữ nguyên phiên & IndexedDB để tránh mất bài vừa học offline!
      busy = false;
      unsyncedError =
        syncRes.error ||
        'Chưa gửi được bài học mới nhất lên mây lúc này — bài học trên máy vẫn an toàn, bạn thử lại hoặc tải tệp sao lưu trước khi thoát nhé.';
      render();
      return;
    }

    await runForceSignOut(false);
  };

  const render = () => {
    modal.innerHTML = `
      <div class="yw-guidebook-card" style="max-width:480px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:12px;">
          <div>
            <div style="font-size:11.5px;font-weight:800;color:var(--ac-brand-text);text-transform:uppercase;letter-spacing:0.05em;">An toàn dữ liệu</div>
            <h2 style="margin:3px 0 0;font-size:20px;font-weight:800;color:var(--ac-ink);">Xác nhận đăng xuất tài khoản</h2>
          </div>
          <button type="button" class="btn btn-sm btn-soft" data-so-close ${busy ? 'disabled' : ''} aria-label="Đóng">Đóng</button>
        </div>

        <div style="padding:12px 14px;border-radius:13px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);margin-bottom:14px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.55;">
          <p style="margin:0 0 8px;">
            1. Hệ thống sẽ <strong>tự động đồng bộ bài học mới nhất</strong> lên tài khoản đám mây trước khi đăng xuất.
          </p>
          <p style="margin:0;">
            2. Sau khi đăng xuất, máy sẽ chuyển về <strong>chế độ Khách trống tạm thời</strong> (để bảo vệ riêng tư tài khoản cũ). <strong>Tiến độ của bạn KHÔNG bị mất</strong> — đăng nhập lại bất cứ lúc nào để tiếp tục học nguyên vẹn!
          </p>
        </div>

        ${
          unsyncedError
            ? `<div data-so-unsynced-warn role="alert" style="margin-bottom:14px;padding:12px 14px;border-radius:13px;background:var(--ac-gold-soft);border:1.5px solid rgba(217,119,6,0.55);font-size:13px;color:var(--ac-ink);line-height:1.5;">
                <div style="font-weight:800;color:#92400E;margin-bottom:4px;">⚠ Chưa kịp lưu bài học mới nhất lên mây</div>
                <div>${escapeHtml(unsyncedError)} Nếu đăng xuất ngay, các bài bạn vừa học lúc mất mạng trên máy này có thể chưa được lưu trên mây.</div>
              </div>`
            : ''
        }

        <div style="display:flex;flex-direction:column;gap:8px;">
          ${
            unsyncedError
              ? `<button type="button" class="btn btn-comm" data-so-export-json ${busy ? 'disabled' : ''} style="width:100%;">
                   ${exportDone ? 'Đã tải file sao lưu JSON ✓' : 'Tải file sao lưu JSON trước (an toàn)'}
                 </button>
                 <button type="button" class="btn btn-listen" data-so-retry ${busy ? 'disabled' : ''} style="width:100%;">
                   ${busy ? 'Đang thử đồng bộ lại…' : 'Thử đồng bộ lại'}
                 </button>
                 <button type="button" class="btn btn-soft" data-so-force ${busy ? 'disabled' : ''} style="width:100%;color:var(--ac-err);">
                   Tôi hiểu rủi ro — Vẫn đăng xuất
                 </button>`
              : `<button type="button" class="btn btn-comm" data-so-confirm ${busy ? 'disabled' : ''} style="width:100%;">
                   ${busy ? 'Đang đồng bộ & đăng xuất…' : 'Đồng bộ & Đăng xuất'}
                 </button>`
          }
          <button type="button" class="btn btn-soft" data-so-cancel ${busy ? 'disabled' : ''} style="width:100%;">
            Hủy, giữ đăng nhập
          </button>
        </div>
      </div>
    `;

    modal.querySelector('[data-so-close]')?.addEventListener('click', cancel);
    modal.querySelector('[data-so-cancel]')?.addEventListener('click', cancel);
    modal.querySelector('[data-so-confirm]')?.addEventListener('click', () => void runSyncThenSignOut());
    modal.querySelector('[data-so-retry]')?.addEventListener('click', () => void runSyncThenSignOut());
    modal.querySelector('[data-so-force]')?.addEventListener('click', () => void runForceSignOut(true));
    modal.querySelector('[data-so-export-json]')?.addEventListener('click', async () => {
      try {
        const data = signBackupEnvelope(await exportFullBackup());
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `yubao-lang-before-signout-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
        exportDone = true;
        render();
      } catch {
        // ignore export failure in restricted environments
      }
    });
  };

  modal.addEventListener('click', (e) => {
    if (e.target === modal) cancel();
  });

  render();
  document.body.appendChild(modal);
  activeSignOutModal = modal;
}
