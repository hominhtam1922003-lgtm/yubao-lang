/**
 * Cổng Phụ Huynh (`ParentGateModal.ts` — DT2-011):
 * - Chặn trẻ em tự ý đổi nhóm tuổi, bật gửi giọng nói, xoá dữ liệu hoặc vào Khu vực phụ huynh.
 * - Dùng phép toán người lớn (nhân bảng cửu chương cao / cộng 2 chữ số) mà người lớn giải trong vài giây
 *   nhưng trẻ nhỏ không đoán bừa được; KHÔNG dùng nút tự khai "Tôi là phụ huynh".
 * - Hỗ trợ thêm bước giữ nút xác nhận hoặc xác nhận trực tiếp sau khi giải đúng phép toán.
 */

import { escapeHtml } from '../utils/html';

export interface ParentGateChallenge {
  questionText: string;
  expectedAnswer: number;
}

const CHALLENGES: ParentGateChallenge[] = [
  { questionText: '7 × 8 = ?', expectedAnswer: 56 },
  { questionText: '6 × 9 = ?', expectedAnswer: 54 },
  { questionText: '8 × 9 = ?', expectedAnswer: 72 },
  { questionText: '14 + 29 = ?', expectedAnswer: 43 },
  { questionText: '17 + 26 = ?', expectedAnswer: 43 },
  { questionText: '9 × 7 = ?', expectedAnswer: 63 },
  { questionText: '18 + 27 = ?', expectedAnswer: 45 },
  { questionText: '6 × 8 = ?', expectedAnswer: 48 },
  { questionText: '15 + 38 = ?', expectedAnswer: 53 },
  { questionText: '7 × 9 = ?', expectedAnswer: 63 },
];

let activeGateModalEl: HTMLElement | null = null;
let sessionUnlockedUntilMs = 0;
let challengeSeq = 0;

const GATE_SESSION_TTL_MS = 5 * 60_000; // 5 phút trong RAM phiên

export function generateParentGateChallenge(seed?: number): ParentGateChallenge {
  const idx =
    typeof seed === 'number' && Number.isFinite(seed)
      ? Math.abs(Math.floor(seed)) % CHALLENGES.length
      : (Date.now() + ++challengeSeq) % CHALLENGES.length;
  return CHALLENGES[idx];
}

export function verifyParentGateAnswer(challenge: ParentGateChallenge, rawInput: string): boolean {
  const trimmed = String(rawInput ?? '').trim();
  if (!/^-?\d+$/.test(trimmed)) return false;
  return Number(trimmed) === challenge.expectedAnswer;
}

export function isParentGateSessionUnlocked(nowMs = Date.now()): boolean {
  return sessionUnlockedUntilMs > nowMs;
}

export function resetParentGateSession(): void {
  sessionUnlockedUntilMs = 0;
}

export function closeParentGateModal(): void {
  activeGateModalEl?.remove();
  activeGateModalEl = null;
}

export interface ParentGateOptions {
  /** Mô tả thao tác nhạy cảm đang được bảo vệ (vd: "Xoá toàn bộ tiến độ", "Mở Khu vực phụ huynh"). */
  actionLabelVi: string;
  /** Bắt buộc giải phép toán mới ngay cả khi vừa qua cổng (dùng cho thao tác xoá dữ liệu). */
  requireFresh?: boolean;
  /** Seed cố định phục vụ kiểm thử tự động nếu cần. */
  challengeSeed?: number;
  onPass: () => void | Promise<void>;
  onCancel?: () => void;
}

/**
 * Mở cổng xác minh phụ huynh trước cài đặt nhạy cảm hoặc Khu vực phụ huynh.
 * Nếu đã mở khoá trong phiên và `requireFresh` không bật thì cho qua ngay; ngược lại hiển thị modal phép toán.
 */
export function openParentGateModal(opts: ParentGateOptions): void {
  if (!opts.requireFresh && isParentGateSessionUnlocked()) {
    void opts.onPass();
    return;
  }

  closeParentGateModal();
  let challenge = generateParentGateChallenge(opts.challengeSeed);
  let errorMsg = '';

  const modal = document.createElement('div');
  modal.className = 'yw-guidebook-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', 'Cổng xác minh phụ huynh');
  modal.dataset.parentGateModal = '1';

  const render = () => {
    modal.innerHTML = `
      <div class="yw-guidebook-card" style="max-width:440px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:14px;">
          <div>
            <div style="font-size:11.5px;font-weight:800;color:var(--ac-brand-text);text-transform:uppercase;letter-spacing:0.05em;">Cổng xác minh phụ huynh</div>
            <h2 style="margin:3px 0 0;font-size:20px;font-weight:800;color:var(--ac-ink);">Dành cho người lớn</h2>
          </div>
          <button type="button" class="btn btn-sm btn-soft" data-pg-close aria-label="Đóng">Đóng</button>
        </div>

        <p style="margin:0 0 14px;font-size:13.5px;color:var(--ac-muted);line-height:1.5;">
          Để <strong>${escapeHtml(opts.actionLabelVi)}</strong>, phụ huynh giải giúp phép tính nhỏ bên dưới để bé không bấm nhầm nhé.
        </p>

        <div style="padding:16px;border-radius:14px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);text-align:center;margin-bottom:14px;">
          <div style="font-size:12px;font-weight:700;color:var(--ac-muted);margin-bottom:4px;">Tính nhanh kết quả:</div>
          <div data-pg-question data-pg-expected="${challenge.expectedAnswer}" style="font-size:28px;font-weight:800;color:var(--ac-ink);letter-spacing:0.02em;">
            ${escapeHtml(challenge.questionText)}
          </div>
        </div>

        <form data-pg-form style="display:flex;flex-direction:column;gap:10px;">
          <input
            type="text"
            inputmode="numeric"
            autocomplete="off"
            data-pg-input
            placeholder="Nhập đáp án số..."
            style="width:100%;box-sizing:border-box;padding:12px 14px;border-radius:12px;border:2px solid var(--ac-border-strong);background:var(--ac-surface);color:var(--ac-ink);font-size:18px;font-weight:800;text-align:center;"
          />
          ${
            errorMsg
              ? `<div data-pg-error role="alert" style="padding:9px 12px;border-radius:10px;background:var(--ac-err-soft);border:1.5px solid var(--ac-err);color:var(--ac-err-deep);font-size:12.5px;font-weight:700;">${escapeHtml(errorMsg)}</div>`
              : ''
          }
          <div style="display:flex;gap:8px;justify-content:space-between;align-items:center;margin-top:4px;">
            <button type="button" class="btn btn-sm btn-soft" data-pg-refresh>Đổi câu khác</button>
            <button type="submit" class="btn btn-comm" data-pg-submit style="min-width:160px;">Xác nhận →</button>
          </div>
        </form>
      </div>
    `;

    const inputEl = modal.querySelector<HTMLInputElement>('[data-pg-input]');
    modal.querySelector('[data-pg-close]')?.addEventListener('click', () => {
      closeParentGateModal();
      opts.onCancel?.();
    });
    modal.querySelector('[data-pg-refresh]')?.addEventListener('click', () => {
      challenge = generateParentGateChallenge();
      errorMsg = '';
      render();
    });
    modal.querySelector<HTMLFormElement>('[data-pg-form]')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const raw = inputEl?.value ?? '';
      if (verifyParentGateAnswer(challenge, raw)) {
        sessionUnlockedUntilMs = Date.now() + GATE_SESSION_TTL_MS;
        closeParentGateModal();
        void opts.onPass();
      } else {
        errorMsg = 'Đáp án chưa khớp rồi — mình thử tính lại với phép tính mới bên trên nhé.';
        challenge = generateParentGateChallenge();
        render();
      }
    });
    inputEl?.focus();
  };

  const openedAtMs = Date.now();
  modal.addEventListener('click', (e) => {
    // Chặn click lạc ngay lúc mở modal khiến cổng tự biến mất trước khi phụ huynh kịp đọc phép tính
    if (Date.now() - openedAtMs < 250) return;
    if (e.target === modal) {
      closeParentGateModal();
      opts.onCancel?.();
    }
  });

  render();
  document.body.appendChild(modal);
  activeGateModalEl = modal;
}

/**
 * Gọi hành động nhạy cảm qua Cổng Phụ Huynh (Promise trả true nếu đã xác minh, false nếu đóng/huỷ).
 */
export function guardSensitiveActionWithParentGate(opts: {
  actionLabelVi: string;
  requireFresh?: boolean;
  challengeSeed?: number;
}): Promise<boolean> {
  return new Promise((resolve) => {
    openParentGateModal({
      actionLabelVi: opts.actionLabelVi,
      requireFresh: opts.requireFresh,
      challengeSeed: opts.challengeSeed,
      onPass: () => resolve(true),
      onCancel: () => resolve(false),
    });
  });
}
