/**
 * Màn hình Thông Báo & Đồng Ý Luồng Giọng Nói Web Speech (`VoiceConsentModal.ts` — DT2-007):
 * - Công bố rõ trước khi mở Web Speech API ở hồ sơ trẻ: giọng nói của trẻ sẽ rời thiết bị tới máy chủ
 *   Apple (trên Safari/iOS) hoặc Google (trên Chrome) theo điều khoản của Apple/Google.
 * - Chỉ bật khi phụ huynh vượt qua Cổng phụ huynh (DT2-011) và chủ động đồng ý.
 * - Nếu từ chối hoặc chưa bật: 0 phiên Web Speech được mở; con vẫn có thể thu âm WAV tự nghe ngay trên máy.
 */

import { isVoiceCloudAllowedForSettings } from '../services/ageBandPolicy';
import type { SettingsRecord } from '../services/db';
import { saveSettings } from '../services/srsEngine';
import { escapeHtml } from '../utils/html';
import { openParentGateModal } from './ParentGateModal';

let activeVoiceConsentModal: HTMLElement | null = null;
let activeVoiceConsentEscHandler: ((e: KeyboardEvent) => void) | null = null;

export function closeVoiceConsentModal(): void {
  if (activeVoiceConsentEscHandler) {
    document.removeEventListener('keydown', activeVoiceConsentEscHandler);
    activeVoiceConsentEscHandler = null;
  }
  activeVoiceConsentModal?.remove();
  activeVoiceConsentModal = null;
}

export function openVoiceConsentModal(opts: {
  learnerName?: string;
  onAllow: () => void | Promise<void>;
  onDecline?: () => void;
}): void {
  closeVoiceConsentModal();
  const modal = document.createElement('div');
  modal.className = 'yw-guidebook-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', 'Thông báo quyền riêng tư giọng nói');
  modal.dataset.voiceConsentModal = '1';

  const childLabel = opts.learnerName ? `hồ sơ "${opts.learnerName}"` : 'hồ sơ trẻ em này';

  modal.innerHTML = `
    <div class="yw-guidebook-card" style="max-width:500px;">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:12px;">
        <div>
          <div style="font-size:11.5px;font-weight:800;color:#D97706;text-transform:uppercase;letter-spacing:0.05em;">Bảo vệ giọng nói trẻ em</div>
          <h2 style="margin:3px 0 0;font-size:20px;font-weight:800;color:var(--ac-ink);">Thông báo trước khi bật nhận dạng giọng nói</h2>
        </div>
        <button type="button" class="btn btn-sm btn-soft" data-vc-close aria-label="Đóng">Đóng</button>
      </div>

      <div style="padding:13px 15px;border-radius:13px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);margin-bottom:14px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.6;">
        <p style="margin:0 0 8px;">
          Tính năng chấm nói tự động dùng <strong>Web Speech API</strong> của trình duyệt: khi mở mic chấm nói, đoạn giọng nói của ${escapeHtml(childLabel)} sẽ <strong>rời thiết bị và được gửi tới máy chủ của Apple (trên Safari/iOS) hoặc Google (trên Chrome)</strong> để nhận dạng.
        </p>
        <p style="margin:0;">
          Mặc định tính năng này <strong>đang tắt</strong> ở hồ sơ trẻ em để đảm bảo an toàn. Con vẫn có thể dùng nút <strong>"Thu âm tự nghe"</strong> ngay trên máy (bản thu WAV chỉ giữ tạm trong RAM, không gửi đi đâu).
        </p>
      </div>

      <div style="display:flex;flex-direction:column;gap:9px;">
        <button type="button" class="btn btn-comm" data-vc-decline style="width:100%;">
          Giữ tắt an toàn · Chỉ dùng tự nghe trên máy
        </button>
        <button type="button" class="btn btn-soft" data-vc-allow style="width:100%;">
          Phụ huynh đồng ý bật Web Speech (Apple/Google) →
        </button>
        <div style="font-size:12px;color:var(--ac-muted);text-align:center;">
          Phụ huynh có thể tắt lại bất kỳ lúc nào trong <a href="#/parents" style="color:var(--ac-brand-text);font-weight:700;">Khu vực phụ huynh</a>.
        </div>
      </div>
    </div>
  `;

  const decline = () => {
    closeVoiceConsentModal();
    opts.onDecline?.();
  };

  modal.addEventListener('click', (e) => {
    if (e.target === modal) decline();
  });
  modal.querySelector('[data-vc-close]')?.addEventListener('click', decline);
  modal.querySelector('[data-vc-decline]')?.addEventListener('click', decline);
  modal.querySelector('[data-vc-allow]')?.addEventListener('click', () => {
    closeVoiceConsentModal();
    openParentGateModal({
      actionLabelVi: 'bật nhận dạng giọng nói qua trình duyệt (gửi giọng tới Apple/Google)',
      requireFresh: true,
      onPass: async () => {
        await saveSettings({ voiceCloudAllowed: true });
        await opts.onAllow();
      },
      onCancel: () => {
        opts.onDecline?.();
      },
    });
  });

  const onEsc = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      decline();
    }
  };
  activeVoiceConsentEscHandler = onEsc;
  document.addEventListener('keydown', onEsc);

  document.body.appendChild(modal);
  activeVoiceConsentModal = modal;
}

/**
 * Cổng duy nhất kiểm soát mọi đường mở Web Speech API (Apple/Google) trên toàn bộ màn hình (DT2-007):
 * - Nếu hồ sơ đã được phép gửi giọng (`isVoiceCloudAllowedForSettings(settings) === true`):
 *   gọi `onAllowed` ĐỒNG BỘ (giữ nguyên user gesture trên Safari/iOS) và trả `true`.
 * - Nếu chưa được phép (mọi band trẻ mặc định tắt, hoặc phụ huynh đã tắt công tắc):
 *   mở `openVoiceConsentModal`, trả `false` và bảo đảm 0 phiên `SpeechRecognition` nào được khởi động.
 */
export function requestVoiceCloudGate(opts: {
  settings: SettingsRecord;
  onAllowed: () => void | Promise<void>;
  onParentApproved?: () => void | Promise<void>;
  onDeclined?: () => void;
}): boolean {
  if (isVoiceCloudAllowedForSettings(opts.settings)) {
    void opts.onAllowed();
    return true;
  }
  openVoiceConsentModal({
    learnerName: opts.settings.learnerName,
    onAllow: async () => {
      opts.settings.voiceCloudAllowed = true;
      await opts.onParentApproved?.();
    },
    onDecline: () => {
      opts.onDeclined?.();
    },
  });
  return false;
}
