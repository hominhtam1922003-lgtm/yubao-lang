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

const MINIMIZE_MINI_SVG =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 14h6v6"/><path d="M20 10h-6V4"/><path d="M14 10l7-7"/><path d="M3 21l7-7"/></svg>';

const MIC_OFF_MINI_SVG =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="2" y1="2" x2="22" y2="22"/><path d="M18.89 13.23A7.12 7.12 0 0 0 19 12v-2"/><path d="M5 10v2a7 7 0 0 0 12 5"/><path d="M15 9.34V5a3 3 0 0 0-5.68-1.33"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12"/><line x1="12" y1="19" x2="12" y2="22"/></svg>';

const SHEET_DEFAULT_WIDTH = 296;
const SHEET_ESTIMATED_HEIGHT = 310;

function clampNumber(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

function getBounds(viewportW: number, viewportH: number, orbSize = ORB_SIZE) {
  const safeW = Math.max(orbSize + 24, Number.isFinite(viewportW) ? viewportW : 390);
  const safeH = Math.max(orbSize + 120, Number.isFinite(viewportH) ? viewportH : 844);
  const edgeMargin = 12;
  const topMin = 16;
  const bottomClearance = safeW <= 780 ? 88 : 20;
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

/**
 * Tính toạ độ neo popup cuộc gọi sao cho luôn bám sát vị trí kéo thả hiện tại của nút AssistiveTouch
 * (tự mở sang phải khi nút ở mép trái, mở sang trái khi nút ở mép phải; trên màn điện thoại hẹp thì
 * mở ngay phía trên hoặc phía dưới nút, không bao giờ đứng chết ở góc dưới cố định).
 */
export function computeAssistiveSheetPosition(
  orbX: number,
  orbY: number,
  edge: 'left' | 'right',
  viewportW: number,
  viewportH: number,
  sheetW = SHEET_DEFAULT_WIDTH,
  sheetH = SHEET_ESTIMATED_HEIGHT,
  orbSize = ORB_SIZE,
): { left: number; top: number } {
  const safeW = Math.max(260, Number.isFinite(viewportW) ? viewportW : 390);
  const safeH = Math.max(320, Number.isFinite(viewportH) ? viewportH : 844);
  const margin = 12;
  const gap = 10;
  const effectiveW = Math.min(sheetW, safeW - margin * 2);
  const bottomSafe = safeW <= 780 ? 84 : 16;
  const maxTop = Math.max(margin, safeH - sheetH - bottomSafe);
  const maxLeft = Math.max(margin, safeW - effectiveW - margin);

  // Màn hình đủ rộng (Laptop / iPad / ngang): neo ngay bên cạnh nút theo đúng mép đang đứng
  if (safeW >= effectiveW + orbSize + margin * 2 + gap) {
    const preferredLeft = edge === 'left' ? orbX + orbSize + gap : orbX - effectiveW - gap;
    const preferredTop = orbY + orbSize / 2 - sheetH / 2;
    return {
      left: Math.round(clampNumber(preferredLeft, margin, maxLeft)),
      top: Math.round(clampNumber(preferredTop, margin, maxTop)),
    };
  }

  // Điện thoại hẹp: ưu tiên phía có đủ chỗ cho chiều cao sheet (tránh đè lên nút tròn)
  const preferredLeft = edge === 'left' ? margin : maxLeft;
  const spaceAbove = orbY - margin - gap;
  const spaceBelow = safeH - bottomSafe - (orbY + orbSize + gap);
  const openAbove = spaceAbove >= sheetH || (spaceBelow < sheetH && spaceAbove >= spaceBelow);
  const preferredTop = openAbove ? orbY - sheetH - gap : orbY + orbSize + gap;

  return {
    left: Math.round(clampNumber(preferredLeft, margin, maxLeft)),
    top: Math.round(clampNumber(preferredTop, margin, maxTop)),
  };
}

function detectActiveLessonTargetFromDom(): string {
  if (typeof document === 'undefined') return '';
  const selectors = [
    '[data-lesson-target]',
    '.duo-prompt-word',
    '.duo-hanzi',
    '.ls-hero-word',
    '.found-hero-char',
  ];
  for (const sel of selectors) {
    const el = document.querySelector<HTMLElement>(sel);
    const txt = (el?.dataset?.lessonTarget || el?.textContent || '').replace(/\s+/g, ' ').trim();
    if (txt && txt.length <= 42) return txt;
  }
  return '';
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
  return `<div class="yb-live-wave" style="display:flex;align-items:center;justify-content:center;gap:2.5px;height:24px;padding:3px 8px;border-radius:999px;background:rgba(255,255,255,0.52);border:1px solid rgba(15,23,42,0.08);" aria-hidden="true">${safeBars
    .map((pct) => {
      const h = Math.max(14, Math.min(100, Math.round(pct)));
      return `<span style="width:2.5px;height:${h}%;border-radius:999px;background:linear-gradient(180deg,#0EA5E9,#10B981);transition:height 90ms ease;"></span>`;
    })
    .join('')}</div>`;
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
  vipRechecking: boolean;
  selectedTopicId: string;
  focusTarget: string;
  liveState: LiveCallState;
  liveStatusText: string;
  liveErrorText: string;
  liveRequiresSignIn: boolean;
  liveRemainingSec: number;
  liveBars: number[];
  liveTranscript: LiveTranscriptEntry[];
  guardrailWarning: string;
  lastSummary: LiveCallSummary | null;
  liveController: YubaoLiveCallController | null;
  isLiveMuted: boolean;
  userEditedFocus: boolean;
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

  // Luôn neo popup theo đúng toạ độ (x, y) hiện tại của nút AssistiveTouch
  const vp = getViewportSize();
  const measuredW = rt.sheetEl.offsetWidth > 0 ? rt.sheetEl.offsetWidth : SHEET_DEFAULT_WIDTH;
  const measuredH = rt.sheetEl.offsetHeight > 0 ? rt.sheetEl.offsetHeight : SHEET_ESTIMATED_HEIGHT;
  const liveEdge: 'left' | 'right' = rt.coords.x + ORB_SIZE / 2 < vp.w / 2 ? 'left' : 'right';
  const sheetPos = computeAssistiveSheetPosition(
    rt.coords.x,
    rt.coords.y,
    rt.isDragging ? liveEdge : rt.posState.edge,
    vp.w,
    vp.h,
    measuredW,
    measuredH,
  );
  rt.sheetEl.style.left = `${sheetPos.left}px`;
  rt.sheetEl.style.top = `${sheetPos.top}px`;
  rt.sheetEl.style.right = 'auto';
  rt.sheetEl.style.bottom = 'auto';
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
    // Chỉ cache kết quả VIP khi đã xác minh thật với máy chủ (hoặc đang là VIP); mất mạng tạm thời sẽ cho phép thử lại khi chạm lần sau
    if (rt.vipEntitlement.checkedServer || rt.vipEntitlement.isVip || authKey === 'guest') {
      rt.vipLoadedForAuthKey = authKey;
    }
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
  const effectiveBand = settings ? resolveEffectiveAgeBand(settings) : 'adult';
  const safeBand = effectiveBand === '4-6' ? '7-11' : effectiveBand;
  const presetTopics = getPresetLiveTopics(lang, safeBand, rt.allCards);

  if (!presetTopics.some((t) => t.id === rt.selectedTopicId)) {
    rt.selectedTopicId = presetTopics[0]?.id ?? 'learned-vocab-review';
    if (!rt.userEditedFocus) {
      rt.focusTarget = detectActiveLessonTargetFromDom() || presetTopics[0]?.defaultFocusTarget || '';
    }
  } else if (!rt.userEditedFocus) {
    const detected = detectActiveLessonTargetFromDom();
    if (detected) rt.focusTarget = detected;
  }
  const activeTopic = presetTopics.find((t) => t.id === rt.selectedTopicId) ?? presetTopics[0];
  const calling = isRuntimeCallActive(rt);
  const isSignedIn = getAuthState().kind === 'signed-in' || Boolean(rt.deps?.getIdToken);
  const isVip = rt.vipEntitlement.isVip;
  const liveEnabled = isFeatureEnabled('aiTutor') && isFeatureEnabled('liveVoiceCall');

  const headerHtml = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">
      <div style="display:flex;align-items:center;gap:6px;min-width:0;">
        <strong style="font-size:13.5px;font-weight:800;color:var(--ac-ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Yubao AI · ${escapeHtml(langLabel)}</strong>
        ${
          isVip
            ? `<span class="yw-room-pill" data-assistive-vip-badge style="font-size:10px;padding:1px 7px;background:rgba(245,158,11,0.16);color:#B45309;border:1px solid rgba(245,158,11,0.3);">VIP</span>`
            : `<span class="yw-room-pill" data-assistive-vip-badge style="font-size:10px;padding:1px 7px;background:rgba(15,23,42,0.06);color:var(--ac-muted);">VIP</span>`
        }
      </div>
      <button type="button" class="yb-assistive-round-btn" data-assistive-close aria-label="Thu gọn bảng gọi Yubao AI" style="width:28px;height:28px;font-size:12px;">✕</button>
    </div>
  `;

  let bodyHtml = '';
  if (calling) {
    bodyHtml = `
      <div data-assistive-call-active style="display:grid;gap:8px;text-align:center;">
        <div class="yb-assistive-voice-orb" aria-hidden="true">${ASSISTIVE_ORB_ICON_SVG}</div>
        <div style="display:flex;align-items:center;justify-content:center;gap:6px;">
          <span data-assistive-call-timer style="font-size:12px;font-weight:800;font-variant-numeric:tabular-nums;padding:2px 9px;border-radius:999px;background:rgba(14,165,233,0.12);color:#0369A1;">${formatTimerMMSS(rt.liveRemainingSec)}</span>
        </div>
        <div data-assistive-call-status style="font-size:12px;font-weight:700;color:var(--ac-ink-2);line-height:1.35;min-height:16px;">${escapeHtml(rt.liveStatusText || 'Đang kết nối Yubao…')}</div>
        <div data-assistive-call-waveform>${renderBarsHtml(rt.liveBars)}</div>
        ${
          rt.guardrailWarning
            ? `<div data-assistive-guardrail-warn style="padding:6px 9px;border-radius:10px;background:rgba(254,243,199,0.85);border:1px solid rgba(217,119,6,0.28);color:#92400E;font-size:11px;font-weight:700;line-height:1.35;text-align:left;">${escapeHtml(rt.guardrailWarning)}</div>`
            : ''
        }
        <div class="yb-assistive-call-controls">
          <button type="button" class="yb-assistive-round-btn ${rt.isLiveMuted ? 'is-muted' : ''}" data-assistive-call-mute aria-label="${rt.isLiveMuted ? 'Bật micro' : 'Tắt tiếng micro'}" title="${rt.isLiveMuted ? 'Bật Micro' : 'Tắt tiếng'}">
            ${rt.isLiveMuted ? MIC_OFF_MINI_SVG : UI_STROKE_ICONS.mic}
          </button>
          <button type="button" class="yb-assistive-round-btn" data-assistive-minimize aria-label="Thu gọn về nút nổi" title="Thu gọn về nút nổi">
            ${MINIMIZE_MINI_SVG}
          </button>
          <button type="button" class="yb-assistive-round-btn is-end" data-assistive-call-end aria-label="Kết thúc cuộc gọi" title="Kết thúc cuộc gọi">
            ${UI_STROKE_ICONS.phoneOff}
          </button>
        </div>
      </div>
    `;
  } else if (!liveEnabled) {
    bodyHtml = `
      <div data-assistive-disabled style="padding:10px 12px;border-radius:14px;background:rgba(254,243,199,0.75);font-size:12px;font-weight:700;color:#92400E;">
        Tính năng gọi thoại Yubao AI đang tạm ngưng bảo trì.
      </div>
    `;
  } else if (!isVip) {
    bodyHtml = `
      <div data-assistive-vip-locked style="display:grid;gap:9px;">
        <div style="padding:10px 12px;border-radius:14px;background:rgba(255,255,255,0.62);border:1px solid rgba(15,23,42,0.08);font-size:12px;line-height:1.45;color:var(--ac-muted);">
          <div style="font-weight:800;color:var(--ac-ink);margin-bottom:3px;">Trợ năng gọi thoại VIP</div>
          ${
            isSignedIn
              ? 'Nâng cấp VIP để gọi thoại trực tiếp sửa phát âm và giải thích bài học ngay trên màn hình đang học.'
              : 'Đăng nhập tài khoản VIP để gọi thoại trực tiếp cùng gia sư Yubao mọi lúc.'
          }
        </div>
        ${
          !isSignedIn
            ? `<button type="button" class="btn btn-sm btn-comm" data-assistive-open-signin style="width:100%;justify-content:center;">Đăng nhập tài khoản VIP</button>`
            : `<button type="button" class="btn btn-sm btn-soft" data-assistive-recheck-vip ${rt.vipRechecking ? 'disabled' : ''} style="width:100%;justify-content:center;">${rt.vipRechecking ? 'Đang kiểm tra quyền VIP…' : 'Kiểm tra lại quyền VIP'}</button>`
        }
        ${
          rt.liveErrorText
            ? `<div data-assistive-call-error style="padding:8px 10px;border-radius:12px;background:rgba(254,226,226,0.85);color:#B91C1C;font-size:11.5px;font-weight:700;">${escapeHtml(rt.liveErrorText)}</div>`
            : ''
        }
      </div>
    `;
  } else {
    bodyHtml = `
      <div data-assistive-call-panel style="display:grid;gap:8px;">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;">
          ${presetTopics
            .slice(0, 4)
            .map((t) => {
              const active = t.id === rt.selectedTopicId;
              return `<button type="button" class="btn btn-sm ${active ? 'btn-comm' : 'btn-soft'}" data-assistive-topic-id="${escapeHtml(t.id)}" style="text-align:left;justify-content:flex-start;height:auto;padding:6px 8px;font-size:11.5px;line-height:1.25;">${escapeHtml(t.titleVi)}</button>`;
            })
            .join('')}
        </div>
        <input
          id="yb-assistive-focus-input"
          data-assistive-focus-input
          type="text"
          maxlength="60"
          aria-label="Từ hoặc câu muốn hỏi Yubao AI"
          value="${escapeHtml(rt.focusTarget)}"
          placeholder="${escapeHtml(activeTopic?.defaultFocusTarget || 'Từ / câu đang học…')}"
          style="width:100%;box-sizing:border-box;padding:7px 10px;border-radius:12px;border:1px solid rgba(15,23,42,0.12);background:rgba(255,255,255,0.78);color:var(--ac-ink);font-size:12.5px;font-weight:700;"
        />
        <button type="button" class="btn btn-comm" data-assistive-call-start style="width:100%;justify-content:center;">
          ${UI_STROKE_ICONS.mic} <span>Gọi thoại Yubao AI</span>
        </button>
        ${
          rt.liveErrorText
            ? `<div data-assistive-call-error style="padding:8px 10px;border-radius:12px;background:rgba(254,226,226,0.85);color:#B91C1C;font-size:11.5px;font-weight:700;line-height:1.35;">
                 <div>${escapeHtml(rt.liveErrorText)}</div>
                 ${rt.liveRequiresSignIn ? `<button type="button" class="btn btn-sm btn-comm" data-assistive-open-signin style="margin-top:6px;">Đăng nhập ngay →</button>` : ''}
               </div>`
            : ''
        }
        ${
          rt.lastSummary
            ? `<div data-assistive-summary style="padding:8px 10px;border-radius:12px;background:rgba(255,255,255,0.72);border:1px solid rgba(16,185,129,0.35);font-size:11.5px;line-height:1.4;">
                 <div style="font-weight:800;color:var(--ac-brand-text);">Đã gọi ${formatTimerMMSS(rt.lastSummary.durationSec)} · Sửa ${rt.lastSummary.corrections.length} · Từ mới ${rt.lastSummary.newWords.length}</div>
                 <a href="#/review" data-assistive-go-review style="display:inline-block;margin-top:3px;font-weight:800;color:var(--ac-brand-text);">Vào Ôn tập →</a>
               </div>`
            : ''
        }
      </div>
    `;
  }

  rt.sheetEl.innerHTML = `${headerHtml}${bodyHtml}`;
  applyOrbVisualState(rt);

  rt.sheetEl.querySelector('[data-assistive-close]')?.addEventListener('click', () => {
    audioService.playSfx('tap');
    rt.isOpen = false;
    renderSheet(rt);
    armIdleFade(rt);
  });

  rt.sheetEl.querySelector('[data-assistive-minimize]')?.addEventListener('click', () => {
    audioService.playSfx('tap');
    rt.isOpen = false;
    renderSheet(rt);
    armIdleFade(rt);
  });

  rt.sheetEl.querySelector('[data-assistive-go-review]')?.addEventListener('click', () => {
    rt.isOpen = false;
    renderSheet(rt);
  });

  rt.sheetEl.querySelector('[data-assistive-open-signin]')?.addEventListener('click', async () => {
    audioService.playSfx('tap');
    const s = rt.currentSettings ?? (await ensureSettings());
    // Đóng sheet trước khi mở AuthModal/ParentGateModal để không bao giờ chắn tương tác modal
    rt.isOpen = false;
    renderSheet(rt);
    openAuthModalWithComplianceGate(s, {
      titleVi: 'Đăng nhập để gọi trực tiếp Yubao AI',
      subtitleVi: 'Đăng nhập tài khoản VIP giúp bảo vệ hạn mức và đồng bộ từ vựng ôn tập.',
    });
  });

  rt.sheetEl.querySelector('[data-assistive-recheck-vip]')?.addEventListener('click', async () => {
    if (rt.vipRechecking) return;
    audioService.playSfx('tap');
    rt.vipRechecking = true;
    rt.liveErrorText = '';
    rt.vipLoadedForAuthKey = null;
    renderSheet(rt);
    try {
      await refreshEntitlementAndCards(rt);
      if (!rt.vipEntitlement.isVip) {
        rt.liveErrorText = rt.vipEntitlement.checkedServer
          ? 'Tài khoản này chưa có quyền VIP trên máy chủ.'
          : 'Không kết nối được máy chủ kiểm tra VIP — kiểm tra mạng rồi thử lại nhé.';
      }
    } finally {
      rt.vipRechecking = false;
      if (activeRuntime === rt && rt.isOpen) renderSheet(rt);
    }
  });

  rt.sheetEl.querySelectorAll<HTMLButtonElement>('[data-assistive-topic-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (isRuntimeCallActive(rt)) return;
      audioService.playSfx('select');
      const id = btn.dataset.assistiveTopicId || '';
      const found = presetTopics.find((t) => t.id === id);
      if (!found) return;
      rt.selectedTopicId = found.id;
      rt.userEditedFocus = false;
      rt.focusTarget = found.defaultFocusTarget;
      renderSheet(rt);
    });
  });

  rt.sheetEl.querySelector<HTMLInputElement>('[data-assistive-focus-input]')?.addEventListener('input', (ev) => {
    rt.userEditedFocus = true;
    rt.focusTarget = (ev.target as HTMLInputElement).value;
  });

  rt.sheetEl.querySelector('[data-assistive-call-mute]')?.addEventListener('click', () => {
    if (!rt.liveController) return;
    audioService.playSfx('toggle');
    rt.isLiveMuted = rt.liveController.toggleMute();
    const btn = rt.sheetEl.querySelector<HTMLButtonElement>('[data-assistive-call-mute]');
    if (btn) {
      btn.classList.toggle('is-muted', rt.isLiveMuted);
      btn.setAttribute('aria-label', rt.isLiveMuted ? 'Bật micro' : 'Tắt tiếng micro');
      btn.title = rt.isLiveMuted ? 'Bật Micro' : 'Tắt tiếng';
      btn.innerHTML = rt.isLiveMuted ? MIC_OFF_MINI_SVG : UI_STROKE_ICONS.mic;
    }
  });

  rt.sheetEl.querySelector('[data-assistive-call-end]')?.addEventListener('click', () => {
    audioService.playSfx('micStop');
    void rt.liveController?.end();
  });

  rt.sheetEl.querySelector('[data-assistive-call-start]')?.addEventListener('click', async () => {
    if (isRuntimeCallActive(rt)) return;
    audioService.playSfx('micStart');
    const s = rt.currentSettings ?? (await ensureSettings());
    requestVoiceCloudGate({
      settings: s,
      onParentApproved: () => {
        rt.liveErrorText = '';
        rt.liveStatusText = 'Phụ huynh đã mở quyền gọi giọng — bấm "Gọi thoại Yubao AI" lần nữa để kết nối.';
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
  rt.guardrailWarning = '';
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
    },
    onGuardrailWarning: (info) => {
      rt.guardrailWarning = info.messageVi;
      if (rt.isOpen) renderSheet(rt);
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
    vipRechecking: false,
    selectedTopicId: 'pronunciation-tones',
    focusTarget: '',
    liveState: 'idle',
    liveStatusText: '',
    liveErrorText: '',
    liveRequiresSignIn: false,
    liveRemainingSec: 180,
    liveBars: new Array(24).fill(14),
    liveTranscript: [],
    guardrailWarning: '',
    lastSummary: null,
    liveController: null,
    isLiveMuted: false,
    userEditedFocus: false,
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
    audioService.playSfx('tap');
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
      if (isRuntimeCallActive(rt)) {
        void rt.liveController?.end();
      }
    }
    if (rt.isVisible) {
      const signedInOrMock = getCurrentAuthKey() !== 'guest' || Boolean(rt.deps?.getIdToken);
      if (rt.isOpen || signedInOrMock) {
        void refreshEntitlementAndCards(rt).then(() => {
          if (activeRuntime === rt && rt.isOpen) renderSheet(rt);
        });
      } else {
        applyOrbVisualState(rt);
      }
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
    if (isRuntimeCallActive(rt)) {
      void rt.liveController?.end();
    }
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
  const authKey = getCurrentAuthKey();
  const signedInOrMock = authKey !== 'guest' || Boolean(rt.deps?.getIdToken);
  if (!signedInOrMock) {
    rt.vipEntitlement = { isVip: false, source: 'none', checkedServer: false };
  }
  applyOrbVisualState(rt);
  armIdleFade(rt);

  if (rt.isOpen) {
    if (rt.vipLoadedForAuthKey !== authKey) {
      await refreshEntitlementAndCards(rt);
    }
    if (activeRuntime === rt && rt.isOpen) {
      renderSheet(rt);
    }
  } else if (signedInOrMock && rt.vipLoadedForAuthKey !== authKey) {
    // Tự động kiểm tra ngầm quyền VIP ngay khi người dùng đăng nhập để nút nổi bật huy hiệu VIP thay vì ổ khóa
    void refreshEntitlementAndCards(rt);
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
