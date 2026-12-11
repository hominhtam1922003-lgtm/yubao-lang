/**
 * Cổng Phụ Huynh (`ParentGateModal.ts` — DT2-011):
 * - Chặn trẻ em tự ý đổi nhóm tuổi, bật gửi giọng nói, xoá dữ liệu hoặc vào Khu vực phụ huynh.
 * - Dùng phép toán người lớn (nhân bảng cửu chương cao / cộng 2 chữ số) mà người lớn giải trong vài giây
 *   nhưng trẻ nhỏ không đoán bừa được; KHÔNG dùng nút tự khai "Tôi là phụ huynh".
 * - Hỗ trợ thêm bước giữ nút xác nhận hoặc xác nhận trực tiếp sau khi giải đúng phép toán.
 */

import { safeStorageGetItem, safeStorageRemoveItem, safeStorageSetItem } from '../services/storageGuard';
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
let activeGateKeyHandler: ((e: KeyboardEvent) => void) | null = null;
let activeCooldownInterval: ReturnType<typeof setInterval> | null = null;
let activeGatePrevFocus: HTMLElement | null = null;
let sessionUnlockedUntilMs = 0;
let challengeSeq = 0;
let wrongAttemptsCount = 0;
let cooldownUntilMs = 0;

const GATE_SESSION_TTL_MS = 5 * 60_000; // 5 phút trong RAM phiên
const GATE_LOCK_STORAGE_KEY = 'yubao-parent-gate-lock-v1';
export const MAX_PARENT_GATE_ATTEMPTS = 3;
export const PARENT_GATE_COOLDOWN_MS = 15_000;

function readRawGateLockJson(): string | null {
  const fromLs = safeStorageGetItem(GATE_LOCK_STORAGE_KEY);
  if (fromLs) return fromLs;
  try {
    if (typeof sessionStorage !== 'undefined') {
      return sessionStorage.getItem(GATE_LOCK_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
  return null;
}

function hydrateParentGateLockState(): void {
  try {
    const raw = readRawGateLockJson();
    if (!raw) return;
    const parsed = JSON.parse(raw) as { wrongAttemptsCount?: unknown; cooldownUntilMs?: unknown };
    const storedCooldown = typeof parsed.cooldownUntilMs === 'number' && Number.isFinite(parsed.cooldownUntilMs) ? parsed.cooldownUntilMs : 0;
    const storedWrong = typeof parsed.wrongAttemptsCount === 'number' && Number.isFinite(parsed.wrongAttemptsCount) ? parsed.wrongAttemptsCount : 0;
    if (storedCooldown > cooldownUntilMs) cooldownUntilMs = storedCooldown;
    if (storedCooldown > Date.now()) {
      wrongAttemptsCount = 0;
    } else if (storedWrong > wrongAttemptsCount) {
      wrongAttemptsCount = Math.min(MAX_PARENT_GATE_ATTEMPTS - 1, Math.max(0, Math.floor(storedWrong)));
    }
  } catch {
    // ignore malformed storage
  }
}

function persistParentGateLockState(): void {
  if (wrongAttemptsCount <= 0 && cooldownUntilMs <= Date.now()) {
    safeStorageRemoveItem(GATE_LOCK_STORAGE_KEY, 'ParentGate:clear');
    try {
      if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(GATE_LOCK_STORAGE_KEY);
    } catch {
      // ignore
    }
    return;
  }
  const payload = JSON.stringify({ wrongAttemptsCount, cooldownUntilMs });
  safeStorageSetItem(GATE_LOCK_STORAGE_KEY, payload, 'ParentGate:persistLock');
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(GATE_LOCK_STORAGE_KEY, payload);
  } catch {
    // ignore
  }
}

/**
 * API dùng chung giữa `ParentGateModal` và cổng nội tuyến của `ParentAreaScreen` (`#/parents`)
 * để số lần sai và thời gian khoá 15s đồng nhất 100% và bền qua tải lại / đóng mở.
 */
export function readParentGateLockState(nowMs = Date.now()): {
  wrongAttemptsCount: number;
  cooldownUntilMs: number;
  isLocked: boolean;
  remainingSec: number;
} {
  hydrateParentGateLockState();
  const isLocked = cooldownUntilMs > nowMs;
  if (!isLocked && cooldownUntilMs > 0) {
    cooldownUntilMs = 0;
    persistParentGateLockState();
  }
  const remainingSec = isLocked ? Math.max(1, Math.ceil((cooldownUntilMs - nowMs) / 1000)) : 0;
  return { wrongAttemptsCount, cooldownUntilMs, isLocked, remainingSec };
}

export function recordParentGateWrongAttempt(nowMs = Date.now()): {
  wrongAttemptsCount: number;
  cooldownUntilMs: number;
  triggeredLock: boolean;
  remainingSec: number;
} {
  hydrateParentGateLockState();
  wrongAttemptsCount += 1;
  if (wrongAttemptsCount >= MAX_PARENT_GATE_ATTEMPTS) {
    wrongAttemptsCount = 0;
    cooldownUntilMs = nowMs + PARENT_GATE_COOLDOWN_MS;
    persistParentGateLockState();
    return {
      wrongAttemptsCount: 0,
      cooldownUntilMs,
      triggeredLock: true,
      remainingSec: Math.ceil(PARENT_GATE_COOLDOWN_MS / 1000),
    };
  }
  persistParentGateLockState();
  return { wrongAttemptsCount, cooldownUntilMs, triggeredLock: false, remainingSec: 0 };
}

export function clearParentGateLockState(): void {
  wrongAttemptsCount = 0;
  cooldownUntilMs = 0;
  persistParentGateLockState();
}

export function generateParentGateChallenge(seed?: number, excludeQuestion?: string): ParentGateChallenge {
  let idx =
    typeof seed === 'number' && Number.isFinite(seed)
      ? Math.abs(Math.floor(seed)) % CHALLENGES.length
      : (Date.now() + ++challengeSeq) % CHALLENGES.length;
  if (excludeQuestion && CHALLENGES[idx].questionText === excludeQuestion) {
    idx = (idx + 1) % CHALLENGES.length;
  }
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
  wrongAttemptsCount = 0;
  cooldownUntilMs = 0;
  safeStorageRemoveItem(GATE_LOCK_STORAGE_KEY, 'ParentGate:reset');
}

export function closeParentGateModal(): void {
  if (activeGateKeyHandler && typeof document !== 'undefined') {
    document.removeEventListener('keydown', activeGateKeyHandler);
    activeGateKeyHandler = null;
  }
  if (activeCooldownInterval !== null) {
    clearInterval(activeCooldownInterval);
    activeCooldownInterval = null;
  }
  activeGateModalEl?.remove();
  activeGateModalEl = null;
  const toRestore = activeGatePrevFocus;
  activeGatePrevFocus = null;
  toRestore?.focus?.();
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
  hydrateParentGateLockState();
  activeGatePrevFocus = typeof document !== 'undefined' && document.activeElement instanceof HTMLElement ? document.activeElement : null;
  let challenge = generateParentGateChallenge(opts.challengeSeed);
  let errorMsg = '';
  const isTestEnv = (import.meta as unknown as { env?: { MODE?: string } }).env?.MODE === 'test';

  const modal = document.createElement('div');
  modal.className = 'yw-guidebook-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', 'Cổng xác minh phụ huynh');
  modal.dataset.parentGateModal = '1';

  const cancelAndClose = () => {
    closeParentGateModal();
    opts.onCancel?.();
  };

  const ensureCooldownTicker = () => {
    if (Date.now() >= cooldownUntilMs) return;
    if (activeCooldownInterval !== null) clearInterval(activeCooldownInterval);
    activeCooldownInterval = setInterval(() => {
      if (!activeGateModalEl) {
        if (activeCooldownInterval !== null) clearInterval(activeCooldownInterval);
        activeCooldownInterval = null;
        return;
      }
      if (Date.now() >= cooldownUntilMs) {
        if (activeCooldownInterval !== null) clearInterval(activeCooldownInterval);
        activeCooldownInterval = null;
        persistParentGateLockState();
      }
      render();
    }, 1000);
  };

  const render = () => {
    const remainingSec = Math.max(0, Math.ceil((cooldownUntilMs - Date.now()) / 1000));
    const isLocked = remainingSec > 0;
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
          <div data-pg-question ${isTestEnv ? `data-pg-expected="${challenge.expectedAnswer}"` : ''} style="font-size:28px;font-weight:800;color:var(--ac-ink);letter-spacing:0.02em;">
            ${escapeHtml(challenge.questionText)}
          </div>
        </div>

        <form data-pg-form novalidate style="display:flex;flex-direction:column;gap:10px;">
          <input
            type="text"
            inputmode="numeric"
            autocomplete="off"
            data-pg-input
            ${isLocked ? 'disabled' : ''}
            placeholder="${isLocked ? `Tạm khoá ${remainingSec} giây...` : 'Nhập đáp án số...'}"
            style="width:100%;box-sizing:border-box;padding:12px 14px;border-radius:12px;border:2px solid var(--ac-border-strong);background:var(--ac-surface);color:var(--ac-ink);font-size:18px;font-weight:800;text-align:center;"
          />
          ${
            isLocked
              ? `<div data-pg-cooldown role="alert" style="padding:9px 12px;border-radius:10px;background:var(--ac-gold-soft);border:1.5px solid rgba(245,158,11,0.5);color:var(--ac-ink);font-size:12.5px;font-weight:700;">Bạn đã nhập sai ${MAX_PARENT_GATE_ATTEMPTS} lần liên tiếp. Đợi <strong>${remainingSec} giây</strong> để thử lại với phép tính mới nhé.</div>`
              : errorMsg
                ? `<div data-pg-error role="alert" style="padding:9px 12px;border-radius:10px;background:var(--ac-err-soft);border:1.5px solid var(--ac-err);color:var(--ac-err-deep);font-size:12.5px;font-weight:700;">${escapeHtml(errorMsg)}</div>`
                : ''
          }
          <div style="display:flex;gap:8px;justify-content:space-between;align-items:center;margin-top:4px;">
            <button type="button" class="btn btn-sm btn-soft" data-pg-refresh ${isLocked ? 'disabled' : ''}>Đổi câu khác</button>
            <button type="submit" class="btn btn-comm" data-pg-submit ${isLocked ? 'disabled' : ''} style="min-width:160px;">${isLocked ? `Đợi ${remainingSec}s` : 'Xác nhận →'}</button>
          </div>
        </form>
      </div>
    `;

    const inputEl = modal.querySelector<HTMLInputElement>('[data-pg-input]');
    modal.querySelector('[data-pg-close]')?.addEventListener('click', cancelAndClose);
    modal.querySelector('[data-pg-refresh]')?.addEventListener('click', () => {
      if (Date.now() < cooldownUntilMs) return;
      challenge = generateParentGateChallenge(undefined, challenge.questionText);
      errorMsg = '';
      render();
    });
    modal.querySelector<HTMLFormElement>('[data-pg-form]')?.addEventListener('submit', (e) => {
      e.preventDefault();
      if (Date.now() < cooldownUntilMs) return;
      const raw = inputEl?.value ?? '';
      const trimmed = raw.trim();
      if (!trimmed) {
        errorMsg = 'Phụ huynh hãy nhập đáp án bằng số trước khi xác nhận nhé.';
        render();
        return;
      }
      if (!/^-?\d+$/.test(trimmed)) {
        errorMsg = 'Phụ huynh hãy chỉ nhập số nguyên (không nhập chữ hoặc ký tự đặc biệt) nhé.';
        render();
        return;
      }
      if (verifyParentGateAnswer(challenge, trimmed)) {
        wrongAttemptsCount = 0;
        cooldownUntilMs = 0;
        persistParentGateLockState();
        sessionUnlockedUntilMs = Date.now() + GATE_SESSION_TTL_MS;
        closeParentGateModal();
        void opts.onPass();
      } else {
        wrongAttemptsCount += 1;
        challenge = generateParentGateChallenge(undefined, challenge.questionText);
        if (wrongAttemptsCount >= MAX_PARENT_GATE_ATTEMPTS) {
          wrongAttemptsCount = 0;
          cooldownUntilMs = Date.now() + PARENT_GATE_COOLDOWN_MS;
          persistParentGateLockState();
          errorMsg = '';
          ensureCooldownTicker();
        } else {
          persistParentGateLockState();
          errorMsg = `Đáp án chưa khớp (${wrongAttemptsCount}/${MAX_PARENT_GATE_ATTEMPTS}) — thử lại với phép tính mới bên trên nhé.`;
        }
        render();
      }
    });
    if (!isLocked) inputEl?.focus();
  };

  let pointerDownOnBackdrop = false;
  modal.addEventListener('pointerdown', (e) => {
    pointerDownOnBackdrop = e.target === modal;
  });
  modal.addEventListener('click', (e) => {
    if (e.target === modal && pointerDownOnBackdrop) {
      cancelAndClose();
    }
    pointerDownOnBackdrop = false;
  });

  if (typeof document !== 'undefined') {
    activeGateKeyHandler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        cancelAndClose();
      }
    };
    document.addEventListener('keydown', activeGateKeyHandler);
  }

  render();
  document.body.appendChild(modal);
  activeGateModalEl = modal;
  if (Date.now() < cooldownUntilMs) {
    ensureCooldownTicker();
  }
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
