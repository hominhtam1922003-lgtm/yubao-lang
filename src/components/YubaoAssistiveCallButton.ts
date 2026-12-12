/**
 * Nút Gọi Yubao AI Nổi Kiểu AssistiveTouch iPhone (`YubaoAssistiveCallButton.ts`):
 * - Luôn đi theo người học xuyên suốt lộ trình Tiếng Trung · Tiếng Anh · Tiếng Nhật, bài học và Ôn tập.
 * - Kéo thả tự do bằng chuột hoặc chạm tay, thả ra tự hút dính mép trái/phải với khoảng hở an toàn
 *   cho thanh điều hướng đáy trên mobile, tự mờ nhẹ sau 3,5 giây đứng yên.
 * - Mở bảng gọi nhanh Yubao AI ngay trên màn hình hiện tại (giữ nguyên kiểm định VIP phía server,
 *   ẩn an toàn ở chế độ Mầm non 4–6 tuổi, và luôn đi qua Cổng phụ huynh / đồng ý giọng nói).
 */
import { isFeatureEnabled } from '../config/featureFlags';
import { isChildAgeBand, isVoiceCloudAllowedForSettings, resolveEffectiveAgeBand } from '../services/ageBandPolicy';
import { audioService } from '../services/audioPlayer';
import { getAuthState, onAuthState } from '../services/authService';
import { openAuthModalWithComplianceGate } from '../services/childComplianceGuard';
import type { ActiveLanguage, SettingsRecord, SrsCardRecord } from '../services/db';
import { loadLangProgress } from '../services/langProgressStore';
import { stopLangSpeech } from '../services/langSpeech';
import { getDuoCompletedNodeKeys } from '../services/mistakeBank';
import { ensureSettings, getAllCards } from '../services/srsEngine';
import { safeStorageGetItem, safeStorageSetItem } from '../services/storageGuard';
import { getAdaptiveSessionPlan } from '../services/yubaoBrain';
import {
  checkLiveVipEntitlement,
  getLiveVoiceTokenEndpoint,
  getPresetLiveTopics,
  type LiveCallState,
  type LiveCallSummary,
  type LiveTranscriptEntry,
  YubaoLiveCallController,
  type YubaoLiveControllerDeps,
} from '../services/yubaoLiveCallService';

type LiveVipEntitlement = Awaited<ReturnType<typeof checkLiveVipEntitlement>>;
import { escapeHtml } from '../utils/html';
import { UI_STROKE_ICONS } from './uiFlags';
import { requestVoiceCloudGate } from './VoiceConsentModal';

export interface AssistivePosState {
  edge: 'left' | 'right';
  yRatio: number;
}

export const ASSISTIVE_POS_STORAGE_KEY = 'yubao-assistive-call-pos-v1';

const DEFAULT_POS_STATE: AssistivePosState = { edge: 'right', yRatio: 0.72 };
const ORB_SIZE = 56;
const DRAG_THRESHOLD_PX = 6;
const IDLE_FADE_MS = 3500;

const LOCK_MINI_SVG =
  '<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>';

const ASSISTIVE_ORB_ICON_SVG =
  '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>';

function clampNumber(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

function getBounds(viewportW: number, viewportH: number, orbSize = ORB_SIZE) {
  const safeW = Math.max(orbSize + 24, Number.isFinite(viewportW) ? viewportW : 390);
  const safeH = Math.max(orbSize + 120, Number.isFinite(viewportH) ? viewportH : 844);
  const edgeMargin = 12;
  const topMin = 16;
  const bottomClearance = safeW <= 768 ? 88 : 20;
  const bottomMax = Math.max(topMin, safeH - orbSize - bottomClearance);
  const leftX = edgeMargin;
  const rightX = Math.max(edgeMargin, safeW - orbSize - edgeMargin);
  return { safeW, safeH, leftX, rightX, topMin, bottomMax };
}

/** Tính vị trí hút dính mép trái/phải kèm tỷ lệ tung độ an toàn sau khi kéo thả nút trợ năng. */
export function computeAssistiveSnapPosition(
  x: number,
  y: number,
  viewportW: number,
  viewportH: number,
  orbSize = ORB_SIZE,
): { x: number; y: number; edge: 'left' | 'right'; yRatio: number } {
  const b = getBounds(viewportW, viewportH, orbSize);
  const clampedY = clampNumber(y, b.topMin, b.bottomMax);
  const span = Math.max(1, b.bottomMax - b.topMin);
  const yRatio = Number(((clampedY - b.topMin) / span).toFixed(4));
  const edge: 'left' | 'right' = x + orbSize / 2 < b.safeW / 2 ? 'left' : 'right';
  return {
    x: edge === 'left' ? b.leftX : b.rightX,
    y: Math.round(clampedY),
    edge,
    yRatio,
  };
}

/** Quy đổi trạng thái lưu (`edge`, `yRatio`) sang toạ độ pixel hợp lệ theo kích thước màn hình hiện tại. */
export function resolveAssistiveCoordsFromState(
  state: AssistivePosState,
  viewportW: number,
  viewportH: number,
  orbSize = ORB_SIZE,
): { x: number; y: number } {
  const b = getBounds(viewportW, viewportH, orbSize);
  const ratio = clampNumber(state.yRatio, 0, 1);
  const y = Math.round(b.topMin + ratio * (b.bottomMax - b.topMin));
  return {
    x: state.edge === 'left' ? b.leftX : b.rightX,
    y: clampNumber(y, b.topMin, b.bottomMax),
  };
}

function loadSavedPosState(): AssistivePosState {
  try {
    const raw = safeStorageGetItem(ASSISTIVE_POS_STORAGE_KEY);
    if (!raw) return DEFAULT_POS_STATE;
    const parsed = JSON.parse(raw) as Partial<AssistivePosState>;
    const edge = parsed.edge === 'left' ? 'left' : 'right';
    const yRatio = typeof parsed.yRatio === 'number' && Number.isFinite(parsed.yRatio)
      ? clampNumber(parsed.yRatio, 0, 1)
      : DEFAULT_POS_STATE.yRatio;
    return { edge, yRatio };
  } catch {
    return DEFAULT_POS_STATE;
  }
}

function savePosState(state: AssistivePosState): void {
  safeStorageSetItem(ASSISTIVE_POS_STORAGE_KEY, JSON.stringify(state), 'assistiveCall:savePos');
}

export function resolveAssistiveLang(hash: string, settings?: Pick<SettingsRecord, 'activeLang'> | null): ActiveLanguage {
  const clean = String(hash ?? '').toLowerCase();
  if (clean.startsWith('#/en/') || clean === '#/en') return 'en';
  if (clean.startsWith('#/ja/') || clean === '#/ja') return 'ja';
  const sLang = settings?.activeLang;
  if (sLang === 'en' || sLang === 'ja' || sLang === 'zh') return sLang;
  return 'zh';
}

/** Quyết định hiển thị nút Gọi Yubao nổi theo cờ tính năng, độ tuổi Mầm non 4–6, onboarding và màn hiện tại. */
export function shouldShowAssistiveCallButton(opts: {
  hash: string;
  settings: SettingsRecord;
  isCallActive: boolean;
}): boolean {
  if (!isFeatureEnabled('aiTutor') || !isFeatureEnabled('liveVoiceCall')) return false;
  if (resolveEffectiveAgeBand(opts.settings) === '4-6') return false;
  if (!opts.settings.onboardingDone) return false;

  const normalized = String(opts.hash ?? '')
    .split('?')[0]
    .replace(/\/+$/, '')
    .toLowerCase();
  if (
    normalized.startsWith('#/welcome') ||
    normalized.startsWith('#/onboarding') ||
    normalized.startsWith('#/native-auth')
  ) {
    return false;
  }
  if (
    !opts.isCallActive &&
    (normalized === '#/ai-tutor' || normalized === '#/en/ai-tutor' || normalized === '#/ja/ai-tutor')
  ) {
    return false;
  }
  return true;
}

function formatTimerMMSS(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function renderBarsHtml(bars: number[]): string {
  const safeBars = bars.length === 24 ? bars : new Array(24).fill(14);
  return `<div class="yb-live-wave" style="display:flex;align-items:center;justify-content:center;gap:3px;height:30px;padding:3px 6px;border-radius:10px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);" aria-hidden="true">${safeBars
    .map((pct) => {
      const h = Math.max(12, Math.min(100, Math.round(pct)));
      return `<span style="width:3px;height:${h}%;border-radius:999px;background:var(--ac-brand);transition:height 90ms ease;"></span>`;
    })
    .join('')}</div>`;
}

function renderTranscriptHtml(entries: LiveTranscriptEntry[]): string {
  if (entries.length === 0) {
    return `<div style="font-size:12.5px;color:var(--ac-muted);font-style:italic;">Cuộc gọi đã nối máy — hãy nói câu đầu tiên với Yubao!</div>`;
  }
  return entries
    .map((e) => {
      const isUser = e.speaker === 'user';
      const label = isUser ? 'Bạn' : 'Yubao AI';
      const bg = isUser ? 'var(--ac-sky-soft, #E0F2FE)' : 'var(--ac-brand-soft)';
      return `<div data-assistive-turn="${escapeHtml(e.speaker)}" style="padding:7px 10px;border-radius:10px;background:${bg};font-size:12.5px;line-height:1.45;"><strong>${label}:</strong> ${escapeHtml(e.text)}</div>`;
    })
    .join('');
}

interface AssistiveRuntime {
  deps?: YubaoLiveControllerDeps;
  rootEl: HTMLElement;
  orbBtn: HTMLButtonElement;
  badgeEl: HTMLSpanElement;
  backdropEl: HTMLElement;
  sheetEl: HTMLElement;
  posState: AssistivePosState;
  coords: { x: number; y: number };
  idleTimer: ReturnType<typeof setTimeout> | null;
  isOpen: boolean;
  isVisible: boolean;
  isDragging: boolean;
  suppressNextClick: boolean;
  dragStartPointerX: number;
  dragStartPointerY: number;
  dragStartOrbX: number;
  dragStartOrbY: number;
  currentSettings: SettingsRecord | null;
  currentHash: string;
  currentLang: ActiveLanguage;
  allCards: SrsCardRecord[];
  vipEntitlement: LiveVipEntitlement;
  vipLoadedForAuthKey: string | null;
  selectedTopicId: string;
  focusTarget: string;
  liveState: LiveCallState;
  liveStatusText: string;
  liveErrorText: string;
  liveRequiresSignIn: boolean;
  liveRemainingSec: number;
  liveBars: number[];
  liveTranscript: LiveTranscriptEntry[];
  lastSummary: LiveCallSummary | null;
  liveController: YubaoLiveCallController | null;
  isLiveMuted: boolean;
  unsubAuth: (() => void) | null;
  teardownListeners: () => void;
}

let activeRuntime: AssistiveRuntime | null = null;

function isRuntimeCallActive(rt: AssistiveRuntime): boolean {
  return (
    rt.liveState === 'requesting-mic' ||
    rt.liveState === 'connecting' ||
    rt.liveState === 'connected' ||
    rt.liveState === 'speaking' ||
    rt.liveState === 'listening' ||
    rt.liveState === 'ending'
  );
}

function getViewportSize(): { w: number; h: number } {
  if (typeof window === 'undefined') return { w: 390, h: 844 };
  return {
    w: window.innerWidth || document.documentElement?.clientWidth || 390,
    h: window.innerHeight || document.documentElement?.clientHeight || 844,
  };
}

function applyOrbVisualState(rt: AssistiveRuntime): void {
  const calling = isRuntimeCallActive(rt);
  rt.orbBtn.style.transform = `translate3d(${rt.coords.x}px, ${rt.coords.y}px, 0)`;
  rt.orbBtn.classList.toggle('is-dragging', rt.isDragging);
  rt.orbBtn.classList.toggle('is-open', rt.isOpen);
  rt.orbBtn.classList.toggle('is-calling', calling);
  rt.orbBtn.setAttribute('aria-expanded', rt.isOpen ? 'true' : 'false');

  if (calling || rt.isOpen || rt.isDragging) {
    rt.orbBtn.classList.remove('is-idle');
  }

  if (calling) {
    rt.badgeEl.className = 'yb-assistive-badge is-timer';
    rt.badgeEl.textContent = formatTimerMMSS(rt.liveRemainingSec);
  } else if (rt.vipEntitlement.isVip) {
    rt.badgeEl.className = 'yb-assistive-badge is-vip';
    rt.badgeEl.textContent = 'VIP';
  } else {
    rt.badgeEl.className = 'yb-assistive-badge is-lock';
    rt.badgeEl.innerHTML = LOCK_MINI_SVG;
  }

  rt.sheetEl.classList.toggle('edge-left', rt.posState.edge === 'left');
  rt.sheetEl.classList.toggle('edge-right', rt.posState.edge !== 'left');
}

function armIdleFade(rt: AssistiveRuntime): void {
  if (rt.idleTimer !== null) {
    clearTimeout(rt.idleTimer);
    rt.idleTimer = null;
  }
  rt.orbBtn.classList.remove('is-idle');
  if (rt.isOpen || rt.isDragging || isRuntimeCallActive(rt)) return;
  rt.idleTimer = setTimeout(() => {
    if (!rt.isOpen && !rt.isDragging && !isRuntimeCallActive(rt)) {
      rt.orbBtn.classList.add('is-idle');
    }
  }, IDLE_FADE_MS);
}

async function refreshEntitlementAndCards(rt: AssistiveRuntime): Promise<void> {
  const auth = getAuthState();
  const authKey = auth.kind === 'signed-in' ? auth.user.uid : 'guest';
  try {
    rt.allCards = await getAllCards();
  } catch {
    rt.allCards = [];
  }
  if (rt.vipLoadedForAuthKey !== authKey) {
    try {
      rt.vipEntitlement = await checkLiveVipEntitlement(rt.deps);
    } catch {
      rt.vipEntitlement = { isVip: false, source: 'none', checkedServer: false };
    }
    rt.vipLoadedForAuthKey = authKey;
  }
  applyOrbVisualState(rt);
}

function getCurrentAuthKey(): string {
  const auth = getAuthState();
  return auth.kind === 'signed-in' ? auth.user.uid : 'guest';
}

function renderSheet(rt: AssistiveRuntime): void {
  if (!rt.isOpen || !rt.isVisible) {
    rt.backdropEl.hidden = true;
    rt.sheetEl.hidden = true;
    rt.sheetEl.replaceChildren();
    applyOrbVisualState(rt);
    return;
  }

  rt.backdropEl.hidden = false;
  rt.sheetEl.hidden = false;
  applyOrbVisualState(rt);

  const settings = rt.currentSettings;
  const lang = rt.currentLang;
  const langLabel = lang === 'zh' ? 'Tiếng Trung' : lang === 'en' ? 'Tiếng Anh' : 'Tiếng Nhật';
  const tutorHref = lang === 'zh' ? '#/ai-tutor' : `#/${lang}/ai-tutor`;
  const effectiveBand = settings ? resolveEffectiveAgeBand(settings) : 'adult';
  const safeBand = effectiveBand === '4-6' ? '7-11' : effectiveBand;
  const presetTopics = getPresetLiveTopics(lang, safeBand, rt.allCards);

  if (!presetTopics.some((t) => t.id === rt.selectedTopicId)) {
    rt.selectedTopicId = presetTopics[0]?.id ?? 'learned-vocab-review';
    rt.focusTarget = presetTopics[0]?.defaultFocusTarget ?? '';
  }
  const activeTopic = presetTopics.find((t) => t.id === rt.selectedTopicId) ?? presetTopics[0];
  const calling = isRuntimeCallActive(rt);
  const isSignedIn = getAuthState().kind === 'signed-in' || Boolean(rt.deps?.getIdToken);
  const isVip = rt.vipEntitlement.isVip;
  const liveEnabled = isFeatureEnabled('aiTutor') && isFeatureEnabled('liveVoiceCall');

  const headerHtml = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
        <strong style="font-size:15px;font-weight:800;color:var(--ac-ink);">Gọi Yubao AI · ${escapeHtml(langLabel)}</strong>
        ${
          isVip
            ? `<span class="yw-room-pill" data-assistive-vip-badge style="font-size:11px;padding:2px 8px;background:var(--ac-gold-soft);color:var(--ac-gold-deep);">VIP</span>`
            : `<span class="yw-room-pill" data-assistive-vip-badge style="font-size:11px;padding:2px 8px;background:var(--ac-bg-soft);color:var(--ac-muted);">VIP Khoá</span>`
        }
      </div>
      <div style="display:flex;align-items:center;gap:6px;">
        <a href="${escapeHtml(tutorHref)}" class="btn btn-sm btn-soft" data-assistive-fullroom style="padding:4px 8px;font-size:11.5px;">Phòng lớn</a>
        <button type="button" class="btn btn-sm btn-soft" data-assistive-close aria-label="Thu gọn bảng gọi Yubao AI" style="padding:4px 9px;font-size:12px;">✕</button>
      </div>
    </div>
  `;

  let bodyHtml = '';
  if (!liveEnabled) {
    bodyHtml = `
      <div data-assistive-disabled style="padding:11px 12px;border-radius:12px;background:var(--ac-warn-soft);font-size:12.5px;font-weight:700;">
        Tính năng Gọi trực tiếp Yubao AI đang tạm ngưng bảo trì.
      </div>
    `;
  } else if (!isVip) {
    bodyHtml = `
      <div data-assistive-vip-locked style="display:grid;gap:10px;">
        <div style="padding:12px;border-radius:14px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);font-size:12.5px;line-height:1.5;color:var(--ac-muted);">
          <div style="font-weight:800;color:var(--ac-ink);margin-bottom:4px;">Chỉ dành cho tài khoản VIP</div>
          ${
            isSignedIn
              ? 'Tài khoản hiện tại đang ở gói thường. Quyền VIP được kiểm định trực tiếp phía máy chủ Cloudflare khi mở cuộc gọi thoại 2 chiều.'
              : 'Đăng nhập bằng tài khoản VIP để gọi thoại 2 chiều thời gian thực cùng gia sư Yubao ngay trên màn hình đang học.'
          }
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${
            !isSignedIn
              ? `<button type="button" class="btn btn-sm btn-comm" data-assistive-open-signin>Đăng nhập tài khoản VIP</button>`
              : ''
          }
          <a href="${escapeHtml(tutorHref)}" class="btn btn-sm btn-soft" data-assistive-fullroom-link>Mở phòng Yubao AI →</a>
        </div>
        ${
          rt.liveErrorText
            ? `<div data-assistive-call-error style="padding:9px 10px;border-radius:10px;background:var(--ac-err-soft);color:var(--ac-err-deep);font-size:12px;font-weight:700;">${escapeHtml(rt.liveErrorText)}</div>`
            : ''
        }
      </div>
    `;
  } else if (calling) {
    bodyHtml = `
      <div data-assistive-call-active style="display:grid;gap:9px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <span data-assistive-call-status style="font-size:12.5px;font-weight:800;color:var(--ac-brand-text);">${escapeHtml(rt.liveStatusText || 'Đang kết nối Yubao…')}</span>
          <span data-assistive-call-timer style="font-size:12px;font-weight:800;padding:2px 8px;border-radius:999px;background:var(--ac-bg-soft);">${formatTimerMMSS(rt.liveRemainingSec)}</span>
        </div>
        <div data-assistive-call-waveform>${renderBarsHtml(rt.liveBars)}</div>
        <div data-assistive-call-transcript style="display:grid;gap:6px;max-height:170px;overflow-y:auto;padding:7px;border-radius:12px;background:var(--ac-bg);border:1px solid var(--ac-border);">
          ${renderTranscriptHtml(rt.liveTranscript)}
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn btn-sm btn-soft" data-assistive-call-mute>${rt.isLiveMuted ? 'Bật Micro' : 'Tắt tiếng'}</button>
          <button type="button" class="btn btn-sm btn-soft" data-assistive-minimize>Thu gọn nút nổi</button>
          <button type="button" class="btn btn-sm btn-write" data-assistive-call-end style="background:#DC2626;color:#FFFFFF;border-color:#B91C1C;">
            ${UI_STROKE_ICONS.stop} <span>Kết thúc</span>
          </button>
        </div>
      </div>
    `;
  } else {
    bodyHtml = `
      <div data-assistive-call-panel style="display:grid;gap:10px;">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
          ${presetTopics
            .slice(0, 4)
            .map((t) => {
              const active = t.id === rt.selectedTopicId;
              return `<button type="button" class="btn btn-sm ${active ? 'btn-comm' : 'btn-soft'}" data-assistive-topic-id="${escapeHtml(t.id)}" style="text-align:left;justify-content:flex-start;height:auto;padding:7px 9px;font-size:12px;line-height:1.3;">${escapeHtml(t.titleVi)}</button>`;
            })
            .join('')}
        </div>
        <div>
          <label for="yb-assistive-focus-input" style="display:block;font-size:11.5px;font-weight:800;color:var(--ac-muted);margin-bottom:4px;">Từ / câu trọng tâm:</label>
          <input
            id="yb-assistive-focus-input"
            data-assistive-focus-input
            type="text"
            maxlength="60"
            value="${escapeHtml(rt.focusTarget)}"
            placeholder="${escapeHtml(activeTopic?.defaultFocusTarget || '')}"
            style="width:100%;box-sizing:border-box;padding:7px 10px;border-radius:10px;border:1.5px solid var(--ac-border);background:var(--ac-surface-soft);color:var(--ac-ink);font-size:13px;font-weight:700;"
          />
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <button type="button" class="btn btn-comm" data-assistive-call-start style="flex:1;justify-content:center;">
            ${UI_STROKE_ICONS.mic} <span>Gọi trực tiếp Yubao AI</span>
          </button>
        </div>
        ${
          rt.liveErrorText
            ? `<div data-assistive-call-error style="padding:9px 10px;border-radius:10px;background:var(--ac-err-soft);color:var(--ac-err-deep);font-size:12px;font-weight:700;">
                 <div>${escapeHtml(rt.liveErrorText)}</div>
                 ${rt.liveRequiresSignIn ? `<button type="button" class="btn btn-sm btn-comm" data-assistive-open-signin style="margin-top:6px;">Đăng nhập ngay →</button>` : ''}
               </div>`
            : ''
        }
        ${
          rt.lastSummary
            ? `<div data-assistive-summary style="padding:10px;border-radius:12px;background:var(--ac-bg-soft);border:1px solid var(--ac-brand);font-size:12px;line-height:1.45;">
                 <div style="font-weight:800;color:var(--ac-brand-text);margin-bottom:3px;">Cuộc gọi vừa xong (${formatTimerMMSS(rt.lastSummary.durationSec)})</div>
                 <div>Lỗi đã lưu: ${rt.lastSummary.corrections.length} · Từ mới ôn tập: ${rt.lastSummary.newWords.length}</div>
                 <a href="#/review" data-assistive-go-review style="display:inline-block;margin-top:5px;font-weight:800;color:var(--ac-brand-text);">Vào Ôn tập ngay →</a>
               </div>`
            : ''
        }
      </div>
    `;
  }

  rt.sheetEl.innerHTML = `${headerHtml}${bodyHtml}`;

  rt.sheetEl.querySelector('[data-assistive-close]')?.addEventListener('click', () => {
    rt.isOpen = false;
    renderSheet(rt);
    armIdleFade(rt);
  });

  rt.sheetEl.querySelector('[data-assistive-minimize]')?.addEventListener('click', () => {
    rt.isOpen = false;
    renderSheet(rt);
    armIdleFade(rt);
  });

  rt.sheetEl.querySelector('[data-assistive-fullroom]')?.addEventListener('click', () => {
    rt.isOpen = false;
    renderSheet(rt);
  });

  rt.sheetEl.querySelector('[data-assistive-fullroom-link]')?.addEventListener('click', () => {
    rt.isOpen = false;
    renderSheet(rt);
  });

  rt.sheetEl.querySelector('[data-assistive-go-review]')?.addEventListener('click', () => {
    rt.isOpen = false;
    renderSheet(rt);
  });

  rt.sheetEl.querySelector('[data-assistive-open-signin]')?.addEventListener('click', async () => {
    const s = rt.currentSettings ?? (await ensureSettings());
    openAuthModalWithComplianceGate(s, {
      titleVi: 'Đăng nhập để gọi trực tiếp Yubao AI',
      subtitleVi: 'Đăng nhập tài khoản VIP giúp bảo vệ hạn mức và đồng bộ từ vựng ôn tập.',
    });
  });

  rt.sheetEl.querySelectorAll<HTMLButtonElement>('[data-assistive-topic-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (isRuntimeCallActive(rt)) return;
      const id = btn.dataset.assistiveTopicId || '';
      const found = presetTopics.find((t) => t.id === id);
      if (!found) return;
      rt.selectedTopicId = found.id;
      rt.focusTarget = found.defaultFocusTarget;
      renderSheet(rt);
    });
  });

  rt.sheetEl.querySelector<HTMLInputElement>('[data-assistive-focus-input]')?.addEventListener('input', (ev) => {
    rt.focusTarget = (ev.target as HTMLInputElement).value;
  });

  rt.sheetEl.querySelector('[data-assistive-call-mute]')?.addEventListener('click', () => {
    if (!rt.liveController) return;
    rt.isLiveMuted = rt.liveController.toggleMute();
    const btn = rt.sheetEl.querySelector<HTMLButtonElement>('[data-assistive-call-mute]');
    if (btn) btn.textContent = rt.isLiveMuted ? 'Bật Micro' : 'Tắt tiếng';
  });

  rt.sheetEl.querySelector('[data-assistive-call-end]')?.addEventListener('click', () => {
    void rt.liveController?.end();
  });

  rt.sheetEl.querySelector('[data-assistive-call-start]')?.addEventListener('click', async () => {
    if (isRuntimeCallActive(rt)) return;
    const s = rt.currentSettings ?? (await ensureSettings());
    requestVoiceCloudGate({
      settings: s,
      onParentApproved: () => {
        rt.liveErrorText = '';
        rt.liveStatusText = 'Phụ huynh đã mở quyền gọi giọng — bấm "Gọi trực tiếp Yubao AI" lần nữa để kết nối.';
        renderSheet(rt);
      },
      onDeclined: () => {
        rt.liveErrorText = 'Đang giữ tắt gửi giọng tới máy chủ ngoài cho hồ sơ trẻ em.';
        renderSheet(rt);
      },
      onAllowed: async () => {
        await startQuickCallFromAssistive(rt, s);
      },
    });
  });
}

async function startQuickCallFromAssistive(rt: AssistiveRuntime, settings: SettingsRecord): Promise<void> {
  if (isRuntimeCallActive(rt)) return;
  rt.liveErrorText = '';
  rt.liveRequiresSignIn = false;

  const authState = getAuthState();
  if (authState.kind !== 'signed-in' && !rt.deps?.getIdToken) {
    rt.liveState = 'error';
    rt.liveRequiresSignIn = true;
    rt.liveErrorText = 'Bạn cần đăng nhập tài khoản trước khi gọi trực tiếp Yubao AI.';
    renderSheet(rt);
    return;
  }

  const proxyEndpoint = rt.deps?.proxyBaseUrl ?? getLiveVoiceTokenEndpoint();
  if (!proxyEndpoint) {
    rt.liveState = 'error';
    rt.liveErrorText = 'Máy chủ gọi thoại Yubao chưa được cấu hình (thiếu VITE_GEMINI_PROXY_URL).';
    renderSheet(rt);
    return;
  }

  try {
    audioService.stop();
  } catch {
    // ignore audio stop
  }
  try {
    stopLangSpeech();
  } catch {
    // ignore speech stop
  }

  const lang = rt.currentLang;
  const effectiveBand = resolveEffectiveAgeBand(settings);
  const safeBand = effectiveBand === '4-6' ? '7-11' : effectiveBand;
  const langLabel = lang === 'zh' ? 'Tiếng Trung' : lang === 'en' ? 'Tiếng Anh' : 'Tiếng Nhật';
  const completedSteps =
    lang === 'zh' ? getDuoCompletedNodeKeys().length : loadLangProgress(lang).completedSteps.length;
  const langCardCount = rt.allCards.filter((c) =>
    lang === 'en'
      ? c.itemId.startsWith('en-')
      : lang === 'ja'
        ? c.itemId.startsWith('ja-')
        : !c.itemId.startsWith('en-') && !c.itemId.startsWith('ja-'),
  ).length;
  const brain = getAdaptiveSessionPlan(lang);
  const skillLabel: Record<string, string> = { listen: 'Nghe', read: 'Đọc', write: 'Viết', speak: 'Nói' };
  const curriculumContext = `${langLabel} · ${completedSteps} chặng/bài đã xong · ${langCardCount} từ đang ôn · cần bù kỹ năng ${skillLabel[brain.weakestSkill] ?? 'Nghe'}`;

  const focusInput = rt.sheetEl.querySelector<HTMLInputElement>('[data-assistive-focus-input]');
  if (focusInput) rt.focusTarget = focusInput.value.trim();

  const ctrl = new YubaoLiveCallController(rt.deps);
  rt.liveController = ctrl;
  rt.liveTranscript = [];
  rt.isLiveMuted = false;

  const startPromise = ctrl.start({
    lang,
    ageBand: safeBand,
    topicId: rt.selectedTopicId,
    curriculumContext,
    focusTarget: rt.focusTarget,
    parentalGatePassed: isChildAgeBand(effectiveBand) ? isVoiceCloudAllowedForSettings(settings) : true,
    voiceCloudAllowed: isVoiceCloudAllowedForSettings(settings),
    onStateChange: (nextState, textVi) => {
      rt.liveState = nextState;
      rt.liveStatusText = textVi;
      const statusEl = rt.sheetEl.querySelector<HTMLElement>('[data-assistive-call-status]');
      if (statusEl) {
        statusEl.textContent = textVi;
        applyOrbVisualState(rt);
      } else {
        renderSheet(rt);
      }
    },
    onWaveform: (bars) => {
      rt.liveBars = bars;
      const waveEl = rt.sheetEl.querySelector<HTMLElement>('[data-assistive-call-waveform]');
      if (waveEl) waveEl.innerHTML = renderBarsHtml(bars);
    },
    onTranscript: (entries) => {
      rt.liveTranscript = entries;
      const trEl = rt.sheetEl.querySelector<HTMLElement>('[data-assistive-call-transcript]');
      if (trEl) {
        trEl.innerHTML = renderTranscriptHtml(entries);
        trEl.scrollTop = trEl.scrollHeight;
      }
    },
    onTimerTick: (remSec) => {
      rt.liveRemainingSec = remSec;
      const tEl = rt.sheetEl.querySelector<HTMLElement>('[data-assistive-call-timer]');
      if (tEl) tEl.textContent = formatTimerMMSS(remSec);
      if (isRuntimeCallActive(rt)) {
        rt.badgeEl.className = 'yb-assistive-badge is-timer';
        rt.badgeEl.textContent = formatTimerMMSS(remSec);
      }
    },
    onError: (code, msgVi) => {
      rt.liveErrorText = msgVi;
      if (code === 'auth-required') rt.liveRequiresSignIn = true;
      if (code === 'vip-required') {
        rt.vipEntitlement = { isVip: false, source: 'none', checkedServer: true };
        rt.liveState = 'idle';
      }
      renderSheet(rt);
    },
    onEnded: (summary) => {
      rt.lastSummary = summary;
      rt.liveController = null;
      rt.liveState = 'ended';
      renderSheet(rt);
      armIdleFade(rt);
    },
  });

  renderSheet(rt);
  await startPromise;
}

/** Gắn nút Gọi Yubao nổi toàn cục vào `document.body` và trả về hàm gỡ bỏ sạch. */
export function installYubaoAssistiveCallButton(deps?: YubaoLiveControllerDeps): () => void {
  if (typeof document === 'undefined' || !document.body) return () => {};
  resetYubaoAssistiveCallButtonForTests();

  const rootEl = document.createElement('div');
  rootEl.className = 'yb-assistive-root';
  rootEl.setAttribute('data-yubao-assistive-root', '1');
  rootEl.hidden = true;

  const orbBtn = document.createElement('button');
  orbBtn.type = 'button';
  orbBtn.className = 'yb-assistive-orb';
  orbBtn.setAttribute('data-yubao-assistive-orb', '1');
  orbBtn.setAttribute('aria-label', 'Gọi trực tiếp Yubao AI');
  orbBtn.setAttribute('aria-expanded', 'false');
  orbBtn.innerHTML = `<span class="yb-assistive-core">${ASSISTIVE_ORB_ICON_SVG}</span>`;

  const badgeEl = document.createElement('span');
  badgeEl.className = 'yb-assistive-badge is-lock';
  badgeEl.innerHTML = LOCK_MINI_SVG;
  orbBtn.appendChild(badgeEl);

  const backdropEl = document.createElement('div');
  backdropEl.className = 'yb-assistive-backdrop';
  backdropEl.setAttribute('data-yubao-assistive-backdrop', '1');
  backdropEl.hidden = true;

  const sheetEl = document.createElement('div');
  sheetEl.className = 'yb-assistive-sheet edge-right';
  sheetEl.setAttribute('data-yubao-assistive-sheet', '1');
  sheetEl.setAttribute('role', 'dialog');
  sheetEl.setAttribute('aria-label', 'Gọi trực tiếp Yubao AI');
  sheetEl.hidden = true;

  rootEl.appendChild(backdropEl);
  rootEl.appendChild(sheetEl);
  rootEl.appendChild(orbBtn);
  document.body.appendChild(rootEl);

  const posState = loadSavedPosState();
  const vp = getViewportSize();
  const initialCoords = resolveAssistiveCoordsFromState(posState, vp.w, vp.h);

  const rt: AssistiveRuntime = {
    deps,
    rootEl,
    orbBtn,
    badgeEl,
    backdropEl,
    sheetEl,
    posState,
    coords: initialCoords,
    idleTimer: null,
    isOpen: false,
    isVisible: false,
    isDragging: false,
    suppressNextClick: false,
    dragStartPointerX: 0,
    dragStartPointerY: 0,
    dragStartOrbX: initialCoords.x,
    dragStartOrbY: initialCoords.y,
    currentSettings: null,
    currentHash: typeof window !== 'undefined' ? window.location.hash || '#/' : '#/',
    currentLang: 'zh',
    allCards: [],
    vipEntitlement: { isVip: false, source: 'none', checkedServer: false },
    vipLoadedForAuthKey: null,
    selectedTopicId: 'pronunciation-tones',
    focusTarget: '',
    liveState: 'idle',
    liveStatusText: '',
    liveErrorText: '',
    liveRequiresSignIn: false,
    liveRemainingSec: 180,
    liveBars: new Array(24).fill(14),
    liveTranscript: [],
    lastSummary: null,
    liveController: null,
    isLiveMuted: false,
    unsubAuth: null,
    teardownListeners: () => {},
  };

  let activePointerId: number | null = null;

  const onPointerDown = (ev: PointerEvent) => {
    if (ev.button !== undefined && ev.button !== 0) return;
    activePointerId = ev.pointerId;
    rt.dragStartPointerX = ev.clientX;
    rt.dragStartPointerY = ev.clientY;
    rt.dragStartOrbX = rt.coords.x;
    rt.dragStartOrbY = rt.coords.y;
    rt.isDragging = false;
    rt.suppressNextClick = false;
    rt.orbBtn.classList.remove('is-idle');
    try {
      rt.orbBtn.setPointerCapture?.(ev.pointerId);
    } catch {
      // ignore synthetic events in test DOM
    }
  };

  const onPointerMove = (ev: PointerEvent) => {
    if (activePointerId === null || (ev.pointerId !== undefined && ev.pointerId !== activePointerId)) return;
    const dx = ev.clientX - rt.dragStartPointerX;
    const dy = ev.clientY - rt.dragStartPointerY;
    if (!rt.isDragging && Math.hypot(dx, dy) > DRAG_THRESHOLD_PX) {
      rt.isDragging = true;
      rt.suppressNextClick = true;
    }
    if (!rt.isDragging) return;
    const curVp = getViewportSize();
    const maxX = Math.max(8, curVp.w - ORB_SIZE - 8);
    const maxY = Math.max(8, curVp.h - ORB_SIZE - 8);
    rt.coords = {
      x: clampNumber(rt.dragStartOrbX + dx, 8, maxX),
      y: clampNumber(rt.dragStartOrbY + dy, 8, maxY),
    };
    applyOrbVisualState(rt);
  };

  const finishDrag = (ev: PointerEvent) => {
    if (activePointerId === null || (ev.pointerId !== undefined && ev.pointerId !== activePointerId)) return;
    activePointerId = null;
    try {
      rt.orbBtn.releasePointerCapture?.(ev.pointerId);
    } catch {
      // ignore
    }
    if (!rt.isDragging) {
      armIdleFade(rt);
      return;
    }
    rt.isDragging = false;
    const curVp = getViewportSize();
    const snapped = computeAssistiveSnapPosition(rt.coords.x, rt.coords.y, curVp.w, curVp.h);
    rt.posState = { edge: snapped.edge, yRatio: snapped.yRatio };
    rt.coords = { x: snapped.x, y: snapped.y };
    savePosState(rt.posState);
    applyOrbVisualState(rt);
    armIdleFade(rt);
  };

  const onOrbClick = async (ev: MouseEvent) => {
    if (rt.suppressNextClick) {
      ev.preventDefault();
      ev.stopPropagation();
      rt.suppressNextClick = false;
      return;
    }
    rt.isOpen = !rt.isOpen;
    if (rt.isOpen) {
      await refreshEntitlementAndCards(rt);
    }
    renderSheet(rt);
    armIdleFade(rt);
  };

  const onBackdropClick = () => {
    if (!rt.isOpen) return;
    rt.isOpen = false;
    renderSheet(rt);
    armIdleFade(rt);
  };

  const onKeyDown = (ev: KeyboardEvent) => {
    if (ev.key === 'Escape' && rt.isOpen) {
      rt.isOpen = false;
      renderSheet(rt);
      armIdleFade(rt);
    }
  };

  const onViewportResize = () => {
    const curVp = getViewportSize();
    rt.coords = resolveAssistiveCoordsFromState(rt.posState, curVp.w, curVp.h);
    applyOrbVisualState(rt);
  };

  orbBtn.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', finishDrag);
  window.addEventListener('pointercancel', finishDrag);
  orbBtn.addEventListener('click', onOrbClick);
  backdropEl.addEventListener('click', onBackdropClick);
  document.addEventListener('keydown', onKeyDown);
  window.addEventListener('resize', onViewportResize);
  window.addEventListener('orientationchange', onViewportResize);

  rt.unsubAuth = onAuthState(() => {
    if (activeRuntime !== rt) return;
    rt.vipLoadedForAuthKey = null;
    if (getAuthState().kind !== 'signed-in' && !rt.deps?.getIdToken) {
      rt.vipEntitlement = { isVip: false, source: 'none', checkedServer: false };
    }
    if (rt.isVisible && rt.isOpen) {
      void refreshEntitlementAndCards(rt).then(() => {
        if (activeRuntime === rt && rt.isOpen) renderSheet(rt);
      });
    } else if (rt.isVisible) {
      applyOrbVisualState(rt);
    }
  });

  rt.teardownListeners = () => {
    orbBtn.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', finishDrag);
    window.removeEventListener('pointercancel', finishDrag);
    orbBtn.removeEventListener('click', onOrbClick);
    backdropEl.removeEventListener('click', onBackdropClick);
    document.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('resize', onViewportResize);
    window.removeEventListener('orientationchange', onViewportResize);
  };

  activeRuntime = rt;
  applyOrbVisualState(rt);

  return () => {
    if (activeRuntime === rt) {
      resetYubaoAssistiveCallButtonForTests();
    }
  };
}

/** Đồng bộ trạng thái ẩn/hiện, ngôn ngữ và quyền VIP của nút Gọi Yubao nổi khi đổi route hoặc cài đặt. */
export async function syncYubaoAssistiveCallButton(opts?: {
  hash?: string;
  settings?: SettingsRecord;
}): Promise<void> {
  const rt = activeRuntime;
  if (!rt) return;

  let settings: SettingsRecord;
  try {
    settings = opts?.settings ?? (await ensureSettings());
  } catch {
    return;
  }
  if (activeRuntime !== rt) return;

  const hash = opts?.hash ?? (typeof window !== 'undefined' ? window.location.hash || '#/' : '#/');
  rt.currentSettings = settings;
  rt.currentHash = hash;
  rt.currentLang = resolveAssistiveLang(hash, settings);

  const visible = shouldShowAssistiveCallButton({
    hash,
    settings,
    isCallActive: isRuntimeCallActive(rt),
  });
  rt.isVisible = visible;
  rt.rootEl.hidden = !visible;

  if (!visible) {
    rt.isOpen = false;
    rt.backdropEl.hidden = true;
    rt.sheetEl.hidden = true;
    if (rt.idleTimer !== null) {
      clearTimeout(rt.idleTimer);
      rt.idleTimer = null;
    }
    return;
  }

  const vp = getViewportSize();
  rt.coords = resolveAssistiveCoordsFromState(rt.posState, vp.w, vp.h);
  if (getCurrentAuthKey() === 'guest' && !rt.deps?.getIdToken) {
    rt.vipEntitlement = { isVip: false, source: 'none', checkedServer: false };
  }
  applyOrbVisualState(rt);
  armIdleFade(rt);

  if (rt.isOpen) {
    if (rt.vipLoadedForAuthKey !== getCurrentAuthKey()) {
      await refreshEntitlementAndCards(rt);
    }
    if (activeRuntime === rt && rt.isOpen) {
      renderSheet(rt);
    }
  }
}

/** Dọn sạch runtime & DOM nút Gọi Yubao nổi (dùng khi stopRouter hoặc reset giữa các test). */
export function resetYubaoAssistiveCallButtonForTests(): void {
  const rt = activeRuntime;
  activeRuntime = null;
  if (!rt) return;
  if (rt.idleTimer !== null) {
    clearTimeout(rt.idleTimer);
    rt.idleTimer = null;
  }
  try {
    rt.unsubAuth?.();
  } catch {
    // ignore
  }
  try {
    rt.teardownListeners();
  } catch {
    // ignore
  }
  try {
    void rt.liveController?.end();
  } catch {
    // ignore
  }
  rt.rootEl.remove();
}
