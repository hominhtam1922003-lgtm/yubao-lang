/**
 * Hộp Thoại Chống Xoá Nhầm 2 Tầng (`DeleteAccountModal.ts` — SPEC-YL-096):
 * - Tách bạch hoàn toàn với "Xoá tiến độ học (giữ tài khoản)" (`resetAllProgressAndCloud`).
 * - Luồng chống xoá nhầm bắt buộc:
 *   1. Cổng phụ huynh tươi (`openParentGateModal({ requireFresh: true })`) qua `requestDeleteAccountFlow()`.
 *   2. Bước 1 trong modal: liệt kê rõ dữ liệu sẽ xoá vĩnh viễn + nút 1 chạm tải bản sao lưu JSON trước.
 *   3. Bước 2 trong modal: ô `[data-del-confirm-input]` yêu cầu gõ đúng `XOA` (hoặc `XOÁ`, không phân biệt hoa/thường)
 *      mới mở khoá nút đỏ `[data-del-confirm-submit]`.
 *   4. Nếu engine trả `requires-recent-login`: giữ modal mở, báo rõ lý do và hiển thị nút `[data-del-reauth]`
 *      mở `openAuthModal` xác thực lại rồi hoàn tất xoá.
 */

import {
  deleteAccountCompletely,
  exportFullBackup,
  getAuthState,
  type DeleteAccountResult,
} from '../services/authService';
import { signBackupEnvelope } from '../services/securityGuard';
import { escapeHtml } from '../utils/html';
import { openAuthModal } from './AuthModal';
import { openParentGateModal } from './ParentGateModal';

let activeDeleteModal: HTMLElement | null = null;

/** Kiểm tra chuỗi xác nhận xoá vĩnh viễn tài khoản (khớp `XOA` / `XOÁ`, không phân biệt hoa thường/dấu). */
export function isValidDeleteConfirmText(raw: string): boolean {
  const norm = String(raw ?? '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
  return norm === 'XOA';
}

export function closeDeleteAccountModal(): void {
  activeDeleteModal?.remove();
  activeDeleteModal = null;
}

export interface DeleteAccountModalOptions {
  accountLabel?: string;
  onDeleted?: (res: Extract<DeleteAccountResult, { ok: true }>) => void;
  onCancel?: () => void;
  /** Cho phép test tiêm executor giả lập để kiểm thử các nhánh `requires-recent-login` / `ok`. */
  executeDelete?: () => Promise<DeleteAccountResult>;
}

export function openDeleteAccountModal(opts?: DeleteAccountModalOptions): void {
  closeDeleteAccountModal();

  const auth = getAuthState();
  const label =
    opts?.accountLabel ??
    (auth.kind === 'signed-in' ? auth.user.email || auth.user.phoneNumber || auth.user.displayName : 'tài khoản này');

  let confirmInput = '';
  let busy = false;
  let exportDone = false;
  let statusMsg = '';
  let statusIsErr = false;
  let needsReauth = false;

  const modal = document.createElement('div');
  modal.className = 'yw-guidebook-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', 'Xoá vĩnh viễn tài khoản và toàn bộ dữ liệu');
  modal.dataset.deleteAccountModal = '1';

  const cancel = () => {
    if (busy) return;
    closeDeleteAccountModal();
    opts?.onCancel?.();
  };

  const runDelete = async () => {
    if (busy) return;
    busy = true;
    statusMsg = 'Đang xoá bản sao lưu đám mây, tài khoản đăng nhập và dữ liệu cục bộ…';
    statusIsErr = false;
    needsReauth = false;
    render();
    try {
      const res = await (opts?.executeDelete ? opts.executeDelete() : deleteAccountCompletely());
      busy = false;
      if (res.ok) {
        closeDeleteAccountModal();
        opts?.onDeleted?.(res);
        return;
      }
      statusIsErr = true;
      statusMsg = res.error;
      needsReauth = res.code === 'requires-recent-login';
      render();
    } catch {
      busy = false;
      statusIsErr = true;
      statusMsg = 'Không thể hoàn tất xoá tài khoản lúc này — vui lòng kiểm tra mạng và thử lại.';
      needsReauth = false;
      render();
    }
  };

  const render = () => {
    const canSubmit = !busy && isValidDeleteConfirmText(confirmInput);
    modal.innerHTML = `
      <div class="yw-guidebook-card" style="max-width:520px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:12px;">
          <div>
            <div style="font-size:11.5px;font-weight:800;color:var(--ac-err);text-transform:uppercase;letter-spacing:0.05em;">Thao tác không thể hoàn tác</div>
            <h2 style="margin:3px 0 0;font-size:20px;font-weight:800;color:var(--ac-ink);">Xoá vĩnh viễn tài khoản</h2>
          </div>
          <button type="button" class="btn btn-sm btn-soft" data-del-close ${busy ? 'disabled' : ''} aria-label="Đóng">Đóng</button>
        </div>

        <div style="padding:12px 14px;border-radius:13px;background:var(--ac-err-soft);border:1.5px solid rgba(239,68,68,0.35);margin-bottom:14px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.55;">
          <div style="font-weight:800;color:var(--ac-err-deep);margin-bottom:6px;">
            Tài khoản sắp bị xoá vĩnh viễn: ${escapeHtml(label)}
          </div>
          <ul style="margin:0;padding-left:18px;display:grid;gap:4px;">
            <li>Xoá vĩnh viễn tài khoản đăng nhập (Google / Email) khỏi ứng dụng.</li>
            <li>Xoá toàn bộ bản sao lưu tiến độ đang lưu trên đám mây của tài khoản này.</li>
            <li>Xoá sạch 100% bài đã học, danh sách từ ôn tập, điểm thưởng và cài đặt gắn với tài khoản này trên thiết bị.</li>
          </ul>
        </div>

        <div style="padding:12px 14px;border-radius:13px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <div style="font-size:13px;color:var(--ac-ink-2);flex:1;min-width:180px;">
            <strong style="color:var(--ac-ink);">Bước 1 (Khuyên dùng):</strong> Lưu sẵn một bản sao tiến độ về máy trước khi xoá.
          </div>
          <button type="button" class="btn btn-sm btn-soft" data-del-export-json ${busy ? 'disabled' : ''}>
            ${exportDone ? 'Đã tải bản sao lưu ✓' : 'Tải bản sao lưu về máy trước'}
          </button>
        </div>

        <div style="margin-bottom:14px;">
          <label for="yubao-del-confirm-input" style="display:block;font-size:13px;font-weight:800;color:var(--ac-ink);margin-bottom:6px;">
            Bước 2: Gõ chữ <code style="padding:2px 6px;border-radius:6px;background:var(--ac-err-soft);color:var(--ac-err-deep);">XOA</code> vào ô bên dưới để mở khoá nút xoá:
          </label>
          <input
            id="yubao-del-confirm-input"
            type="text"
            data-del-confirm-input
            value="${escapeHtml(confirmInput)}"
            placeholder="Nhập XOA để xác nhận"
            autocomplete="off"
            ${busy ? 'disabled' : ''}
            style="width:100%;box-sizing:border-box;padding:11px 14px;border-radius:12px;border:2px solid var(--ac-border-strong);background:var(--ac-surface);color:var(--ac-ink);font-size:15px;font-weight:800;letter-spacing:0.06em;"
          />
        </div>

        ${
          statusMsg
            ? `<div data-del-status role="alert" style="margin-bottom:14px;padding:11px 13px;border-radius:12px;font-size:13px;font-weight:700;background:${statusIsErr ? 'var(--ac-err-soft)' : 'var(--ac-brand-soft)'};color:${statusIsErr ? 'var(--ac-err-deep)' : 'var(--ac-brand-text)'};">${escapeHtml(statusMsg)}</div>`
            : ''
        }

        <div style="display:flex;flex-direction:column;gap:9px;">
          ${
            needsReauth
              ? `<button type="button" class="btn btn-comm" data-del-reauth style="width:100%;">
                  Đăng nhập lại để hoàn tất xoá tài khoản →
                </button>`
              : ''
          }
          <button
            type="button"
            class="btn btn-soft"
            data-del-confirm-submit
            ${canSubmit ? '' : 'disabled'}
            style="width:100%;background:${canSubmit ? '#DC2626' : 'var(--ac-bg-soft)'};color:${canSubmit ? '#FFFFFF' : 'var(--ac-muted)'};border-color:${canSubmit ? '#B91C1C' : 'var(--ac-border)'};font-weight:800;"
          >
            ${busy ? 'Đang xoá tài khoản…' : 'Xoá vĩnh viễn tài khoản'}
          </button>
          <button type="button" class="btn btn-soft" data-del-cancel ${busy ? 'disabled' : ''} style="width:100%;">
            Huỷ và giữ lại tài khoản
          </button>
        </div>
      </div>
    `;

    modal.querySelector('[data-del-close]')?.addEventListener('click', cancel);
    modal.querySelector('[data-del-cancel]')?.addEventListener('click', cancel);

    modal.querySelector('[data-del-export-json]')?.addEventListener('click', async () => {
      try {
        const data = signBackupEnvelope(await exportFullBackup());
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `yubao-lang-before-delete-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
        exportDone = true;
        statusIsErr = false;
        statusMsg = 'Đã tải xong bản sao lưu JSON về máy.';
      } catch {
        statusIsErr = true;
        statusMsg = 'Không xuất được tệp JSON lúc này — bạn vẫn có thể thử lại.';
      }
      render();
    });

    const inputEl = modal.querySelector<HTMLInputElement>('[data-del-confirm-input]');
    const submitBtn = modal.querySelector<HTMLButtonElement>('[data-del-confirm-submit]');
    inputEl?.addEventListener('input', () => {
      confirmInput = inputEl.value;
      const unlocked = !busy && isValidDeleteConfirmText(confirmInput);
      if (submitBtn) {
        submitBtn.disabled = !unlocked;
        submitBtn.style.background = unlocked ? '#DC2626' : 'var(--ac-bg-soft)';
        submitBtn.style.color = unlocked ? '#FFFFFF' : 'var(--ac-muted)';
        submitBtn.style.borderColor = unlocked ? '#B91C1C' : 'var(--ac-border)';
      }
    });

    submitBtn?.addEventListener('click', () => {
      if (!isValidDeleteConfirmText(confirmInput) || busy) return;
      void runDelete();
    });

    modal.querySelector('[data-del-reauth]')?.addEventListener('click', () => {
      openAuthModal({
        initialEmailMode: 'login',
        titleVi: 'Đăng nhập lại để xác nhận xoá tài khoản',
        subtitleVi: 'Sau khi xác thực lại thành công, hệ thống sẽ tiếp tục hoàn tất xoá vĩnh viễn tài khoản của bạn.',
        onSuccess: () => {
          void runDelete();
        },
      });
    });
  };

  modal.addEventListener('click', (e) => {
    if (e.target === modal) cancel();
  });

  render();
  document.body.appendChild(modal);
  activeDeleteModal = modal;
}

/**
 * Luồng đầy đủ xoá vĩnh viễn tài khoản: bắt buộc vượt qua Cổng phụ huynh tươi (`requireFresh: true`)
 * rồi mới mở `DeleteAccountModal` (SPEC-YL-096).
 */
export function requestDeleteAccountFlow(opts?: DeleteAccountModalOptions): void {
  openParentGateModal({
    actionLabelVi: 'xoá vĩnh viễn tài khoản và toàn bộ dữ liệu',
    requireFresh: true,
    onPass: () => {
      openDeleteAccountModal(opts);
    },
    onCancel: () => {
      opts?.onCancel?.();
    },
  });
}
