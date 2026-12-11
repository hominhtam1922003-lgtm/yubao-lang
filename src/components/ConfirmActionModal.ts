/**
 * Hộp thoại xác nhận hành động quan trọng có thể làm mất/thay đổi dữ liệu học (`ConfirmActionModal.ts` — Cụm L #71, #101):
 * - Thay thế thao tác phá dữ liệu 1 chạm không hỏi (Đặt lại IRT 3 ngôn ngữ, Bỏ qua Chặng 0...).
 * - Hỗ trợ đóng bằng phím Escape, chạm nền mờ hoặc nút Huỷ.
 */
import { escapeHtml } from '../utils/html';

export interface ConfirmActionModalOptions {
  modalKey: string;
  titleVi: string;
  bodyVi: string;
  confirmLabelVi: string;
  cancelLabelVi?: string;
  danger?: boolean;
  onConfirm: () => void | Promise<void>;
}

export function openConfirmActionModal(opts: ConfirmActionModalOptions): void {
  if (typeof document === 'undefined') return;
  document.querySelector(`[data-confirm-modal="${opts.modalKey}"]`)?.remove();
  const prevFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;

  const modal = document.createElement('div');
  modal.className = 'yw-guidebook-modal';
  modal.setAttribute('data-confirm-modal', opts.modalKey);
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.innerHTML = `
    <div class="yw-guidebook-dialog" style="max-width:450px;">
      <h3 style="margin:0 0 8px;font-size:18px;font-weight:800;color:var(--ac-ink);">${escapeHtml(opts.titleVi)}</h3>
      <p style="margin:0 0 18px;font-size:14px;color:var(--ac-muted);line-height:1.55;">${escapeHtml(opts.bodyVi)}</p>
      <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;">
        <button type="button" class="btn btn-sm btn-soft" data-confirm-cancel>${escapeHtml(opts.cancelLabelVi ?? 'Huỷ')}</button>
        <button type="button" class="btn btn-sm ${opts.danger ? 'btn-danger' : 'btn-comm'}" data-confirm-ok>${escapeHtml(opts.confirmLabelVi)}</button>
      </div>
    </div>
  `;

  const onEsc = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  };
  const close = () => {
    document.removeEventListener('keydown', onEsc);
    modal.remove();
    prevFocus?.focus?.();
  };

  document.addEventListener('keydown', onEsc);
  modal.addEventListener('click', (ev) => {
    if (ev.target === modal) close();
  });
  modal.querySelector('[data-confirm-cancel]')?.addEventListener('click', close);
  modal.querySelector('[data-confirm-ok]')?.addEventListener('click', async () => {
    close();
    await opts.onConfirm();
  });
  document.body.appendChild(modal);
  modal.querySelector<HTMLButtonElement>('[data-confirm-ok]')?.focus?.();
}
