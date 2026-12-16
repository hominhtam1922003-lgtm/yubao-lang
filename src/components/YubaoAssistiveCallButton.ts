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
import { getStudyPrefs, onStudyPrefsChange } from '../services/studyPrefs';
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

export interface VisibleScreenContext {
  focusTarget: string;
  screenSummary: string;
  shortPreview: string;
}

function cleanScreenPiece(raw: string | null | undefined, maxLen: number): string {
  return String(raw ?? '')
    .replace(/[<>{}[\]|`\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function isInsideIgnoredUi(el: Element | null): boolean {
  if (!el) return true;
  return Boolean(
    el.closest(
      '.yb-assistive-root, .ac-sidebar, .yw-sidebar, .yw-topbar, .ac-mobile-header, .ac-mobile-tools-strip, .yw-bottom-nav, .yb-pwa-banner, nav, header, footer, [aria-hidden="true"]',
    ),
  );
}

function describeRouteFromHash(hash: string): string {
  const clean = String(hash ?? '').split('?')[0].toLowerCase();
  const fMatch = /^#\/(duo|en|ja)\/foundation\/(\d+)/.exec(clean);
  if (fMatch) {
    const langTag = fMatch[1] === 'en' ? 'Tiếng Anh' : fMatch[1] === 'ja' ? 'Tiếng Nhật' : 'Tiếng Trung';
    return `Chặng 0 ${langTag} · Bài 0.${fMatch[2]}`;
  }
  if (clean.startsWith('#/duo/')) return 'Bài học thực hành Tiếng Trung';
  if (clean.startsWith('#/en/lesson')) return 'Bài học thực hành Tiếng Anh';
  if (clean.startsWith('#/ja/lesson')) return 'Bài học thực hành Tiếng Nhật';
  if (clean.startsWith('#/songs')) return 'Phòng Học qua Nhạc (SingLab)';
  if (clean.startsWith('#/pinyin-lab')) return 'Phòng Pinyin & Thanh điệu Tiếng Trung';
  if (clean.startsWith('#/hanzi')) return 'Phòng Tập viết Hán tự & Bộ thủ';
  if (clean.startsWith('#/en/lab')) return 'Phòng 44 âm IPA Tiếng Anh';
  if (clean.startsWith('#/ja/lab')) return 'Phòng Kana & Kanji Tiếng Nhật';
  if (clean.startsWith('#/review') || clean.includes('/review')) return 'Phòng Ôn tập thông minh FSRS';
  if (clean.startsWith('#/mock-test') || clean.includes('/mock-test')) return 'Kiểm tra tổng hợp';
  if (clean.startsWith('#/stories') || clean.includes('/stories')) return 'Truyện tương tác';
  if (clean.startsWith('#/radio') || clean.includes('/radio')) return 'Radio & Nhập vai hội thoại';
  if (clean.startsWith('#/en/path')) return 'Lộ trình học Tiếng Anh';
  if (clean.startsWith('#/ja/path')) return 'Lộ trình học Tiếng Nhật';
  if (clean.startsWith('#/path')) return 'Lộ trình học Tiếng Trung';
  if (clean.startsWith('#/profile')) return 'Hồ sơ & Cài đặt';
  return '';
}

function collectCleanTextSnippet(container: HTMLElement, maxLen: number): string {
  const noiseBtnRe = /^(nghe mẫu|nghe chậm|xem lại lý thuyết|bỏ qua|tiếp tục|kiểm tra|cài ứng dụng|để sau|đăng nhập|đăng xuất|đồng bộ ngay|xóa ghép lại)$/i;
  const seen = new Set<string>();
  const chunks: string[] = [];
  let total = 0;
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  let node: Node | null;
  while ((node = walker.nextNode()) !== null) {
    const parent = node.parentElement;
    if (!parent || isInsideIgnoredUi(parent)) continue;
    if (parent.closest('script, style, svg, .yb-assistive-root')) continue;
    const txt = cleanScreenPiece(node.textContent, 160);
    if (!txt || txt.length < 2 || noiseBtnRe.test(txt)) continue;
    const low = txt.toLowerCase();
    if (seen.has(low)) continue;
    seen.add(low);
    chunks.push(txt);
    total += txt.length + 3;
    if (total >= maxLen) break;
  }
  return cleanScreenPiece(chunks.join(' · '), maxLen);
}

/** Đọc đầy đủ nội dung bài học/câu hỏi/slide thật sự đang hiển thị trên màn hình để Yubao AI luôn biết chính xác đang học bài gì. */
export function extractVisibleScreenContext(): VisibleScreenContext {
  if (typeof document === 'undefined') {
    return { focusTarget: '', screenSummary: '', shortPreview: '' };
  }

  const hash = typeof window !== 'undefined' ? window.location.hash || '#/' : '#/';
  const routeLabel = describeRouteFromHash(hash);

  const container =
    document.querySelector<HTMLElement>('.yw-study-card') ||
    document.querySelector<HTMLElement>('[data-focus-body]') ||
    document.querySelector<HTMLElement>('.focus-body') ||
    document.querySelector<HTMLElement>('#main-content') ||
    document.querySelector<HTMLElement>('.ac-main') ||
    document.querySelector<HTMLElement>('#app') ||
    document.body;

  const pickFirst = (selectors: string[], maxLen: number): string => {
    for (const sel of selectors) {
      const nodes = container.querySelectorAll<HTMLElement>(sel);
      for (const el of Array.from(nodes)) {
        if (isInsideIgnoredUi(el)) continue;
        const txt = cleanScreenPiece(el.dataset?.lessonTarget || el.textContent, maxLen);
        if (txt) return txt;
      }
    }
    return '';
  };

  const progressEl = document.querySelector<HTMLElement>('.focus-progress-label, [data-focus-progress-label]');
  const progressTxt = progressEl ? cleanScreenPiece(progressEl.textContent, 24) : '';
  const badge = pickFirst(['.yw-room-pill', '.duo-badge', '.ls-badge'], 50);
  const prompt = pickFirst(
    ['[data-screen-prompt]', '.duo-q-title', '.ls-question-title', 'h1', 'h2', 'h3'],
    160,
  );
  const hero = pickFirst(
    [
      '[data-lesson-target]',
      '.duo-prompt-word',
      '.duo-hanzi',
      '.ls-hero-word',
      '.found-hero-char',
      '.ipa-text',
      '.romaji-text',
    ],
    60,
  );
  const sub = pickFirst(['[data-screen-sub]', '.duo-pinyin', '.ls-sub'], 90);

  const optionEls = Array.from(
    container.querySelectorAll<HTMLElement>('.yw-match-card, .duo-opt, .ls-opt, [data-f0-opt]'),
  ).filter((el) => !isInsideIgnoredUi(el));
  const options: string[] = [];
  for (const el of optionEls) {
    const label = cleanScreenPiece(el.textContent, 80);
    if (label && !options.includes(label)) {
      options.push(label);
    }
    if (options.length >= 4) break;
  }

  const feedbackEl = document.querySelector<HTMLElement>('.feedback-bar-body');
  const feedbackTxt = feedbackEl && !isInsideIgnoredUi(feedbackEl) ? cleanScreenPiece(feedbackEl.textContent, 120) : '';

  const parts: string[] = [];
  if (routeLabel) parts.push(`Đang ở: ${routeLabel}${progressTxt ? ` (${progressTxt})` : ''}`);
  if (badge && badge !== prompt) parts.push(badge);
  if (prompt) parts.push(`Tiêu đề/Câu hỏi: ${prompt}`);
  if (hero && !prompt.includes(hero)) parts.push(`Trọng tâm: ${hero}`);
  if (sub && !prompt.includes(sub)) parts.push(sub);
  if (options.length > 0) parts.push(`Các lựa chọn: ${options.join('; ')}`);
  if (feedbackTxt) parts.push(`Phản hồi: ${feedbackTxt}`);

  let structured = cleanScreenPiece(parts.join(' · '), 950);
  // Bổ sung nội dung chữ đang hiển thị trên màn hình (slide lý thuyết, lời bài hát, bảng âm...) để không bao giờ bỏ sót bài đang học
  const bodySnippet = collectCleanTextSnippet(container, 550);
  if (bodySnippet && structured.length < 450) {
    structured = cleanScreenPiece(`${structured} · Nội dung hiển thị: ${bodySnippet}`, 1100);
  }

  const screenSummary = structured || bodySnippet;

  let focusTarget = '';
  if (hero && sub) {
    focusTarget = cleanScreenPiece(`${hero} (${sub.replace(/^Ví dụ:\s*/i, '')})`, 60);
  } else if (hero) {
    focusTarget = cleanScreenPiece(hero, 60);
  } else if (prompt) {
    focusTarget = cleanScreenPiece(prompt, 60);
  } else if (routeLabel) {
    focusTarget = cleanScreenPiece(routeLabel, 60);
  }

  const shortPreview = cleanScreenPiece(
    hero && prompt
      ? `${hero} — ${prompt}`
      : routeLabel && prompt
        ? `${routeLabel}: ${prompt}`
        : prompt || hero || routeLabel || badge || '',
    80,
  );

  return { focusTarget, screenSummary, shortPreview };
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
  return `<div class="yb-live-wave" style="display:flex;align-items:center;justify-content:center;gap:2.5px;height:24px;padding:3px 8px;border-radius:999px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);" aria-hidden="true">${safeBars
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
  screenSummary: string;
  screenPreview: string;
  screenObserver: MutationObserver | null;
  screenSyncTimer: ReturnType<typeof setTimeout> | null;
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

function stopScreenContextWatcher(rt: AssistiveRuntime): void {
  if (rt.screenSyncTimer !== null) {
    clearTimeout(rt.screenSyncTimer);
    rt.screenSyncTimer = null;
  }
  if (rt.screenObserver) {
    try {
      rt.screenObserver.disconnect();
    } catch {
      // ignore
    }
    rt.screenObserver = null;
  }
}

function syncCurrentScreenIntoLiveCall(rt: AssistiveRuntime): void {
  const ctx = extractVisibleScreenContext();
  rt.screenSummary = ctx.screenSummary;
  rt.screenPreview = ctx.shortPreview;
  if (!rt.userEditedFocus && ctx.focusTarget) {
    rt.focusTarget = ctx.focusTarget;
  }
  const previewEl = rt.sheetEl.querySelector<HTMLElement>('[data-assistive-screen-preview]');
  if (previewEl) {
    previewEl.textContent = ctx.shortPreview ? `Đang xem: ${ctx.shortPreview}` : 'Đang theo dõi màn hình học';
  }
  if (isRuntimeCallActive(rt) && rt.liveController && ctx.screenSummary) {
    rt.liveController.sendLiveScreenUpdate(ctx.screenSummary);
  }
}

function startScreenContextWatcher(rt: AssistiveRuntime): void {
  stopScreenContextWatcher(rt);
  if (typeof MutationObserver === 'undefined' || typeof document === 'undefined') return;
  const target = document.querySelector<HTMLElement>('#app') || document.body;
  if (!target) return;
  rt.screenObserver = new MutationObserver((mutations) => {
    const onlyAssistive = mutations.every((m) => {
      const n = m.target as Element | null;
      return Boolean(n && typeof n.closest === 'function' && n.closest('.yb-assistive-root'));
    });
    if (onlyAssistive) return;
    if (rt.screenSyncTimer !== null) clearTimeout(rt.screenSyncTimer);
    rt.screenSyncTimer = setTimeout(() => {
      rt.screenSyncTimer = null;
      if (activeRuntime === rt && isRuntimeCallActive(rt)) {
        syncCurrentScreenIntoLiveCall(rt);
      }
    }, 350);
  });
  rt.screenObserver.observe(target, { childList: true, subtree: true, characterData: true });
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
  } else if (rt.vipEntitlement.isSvip || rt.vipEntitlement.tier === 'svip') {
    rt.badgeEl.className = 'yb-assistive-badge is-svip';
    rt.badgeEl.textContent = 'SVIP';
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
  stopScreenContextWatcher(rt);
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

  const liveScreen = extractVisibleScreenContext();
  rt.screenSummary = liveScreen.screenSummary;
  rt.screenPreview = liveScreen.shortPreview;
  if (!presetTopics.some((t) => t.id === rt.selectedTopicId)) {
    rt.selectedTopicId = presetTopics[0]?.id ?? 'learned-vocab-review';
    if (!rt.userEditedFocus) {
      rt.focusTarget = liveScreen.focusTarget || presetTopics[0]?.defaultFocusTarget || '';
    }
  } else if (!rt.userEditedFocus) {
    if (liveScreen.focusTarget) {
      rt.focusTarget = liveScreen.focusTarget;
    } else if (!rt.focusTarget) {
      rt.focusTarget = presetTopics[0]?.defaultFocusTarget || '';
    }
  }
  const activeTopic = presetTopics.find((t) => t.id === rt.selectedTopicId) ?? presetTopics[0];
  const calling = isRuntimeCallActive(rt);
  const isSignedIn = getAuthState().kind === 'signed-in' || Boolean(rt.deps?.getIdToken);
  const isSvip = Boolean(rt.vipEntitlement.isSvip || rt.vipEntitlement.tier === 'svip');
  const isVip = rt.vipEntitlement.isVip || isSvip;
  const liveEnabled = isFeatureEnabled('aiTutor') && isFeatureEnabled('liveVoiceCall');

  const headerHtml = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">
      <div style="display:flex;align-items:center;gap:6px;min-width:0;">
        <strong style="font-size:13.5px;font-weight:800;color:var(--ac-ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Yubao AI · ${escapeHtml(langLabel)}</strong>
        ${
          isSvip
            ? `<span class="yw-room-pill" data-assistive-vip-badge style="font-size:10px;padding:1px 7px;background:linear-gradient(135deg,rgba(124,58,237,0.22),rgba(245,158,11,0.24));color:#7C3AED;border:1px solid rgba(124,58,237,0.38);font-weight:900;">SVIP</span>`
            : isVip
              ? `<span class="yw-room-pill" data-assistive-vip-badge style="font-size:10px;padding:1px 7px;background:rgba(245,158,11,0.16);color:#B45309;border:1px solid rgba(245,158,11,0.3);">VIP</span>`
              : `<span class="yw-room-pill" data-assistive-vip-badge style="font-size:10px;padding:1px 7px;background:rgba(15,23,42,0.06);color:var(--ac-muted);">VIP</span>`
        }
      </div>
      <button type="button" class="yb-assistive-round-btn" data-assistive-close aria-label="Thu gọn bảng gọi Yubao AI" style="width:28px;height:28px;font-size:12px;">✕</button>
    </div>
  `;

  let bodyHtml = '';
  if (calling) {
    const lastYubaoTurn = [...rt.liveTranscript].reverse().find((t) => t.speaker === 'yubao');
    bodyHtml = `
      <div data-assistive-call-active style="display:grid;gap:8px;text-align:center;">
        <div class="yb-assistive-voice-orb" aria-hidden="true">${ASSISTIVE_ORB_ICON_SVG}</div>
        <div style="display:flex;align-items:center;justify-content:center;gap:6px;">
          <span data-assistive-call-timer style="font-size:12px;font-weight:800;font-variant-numeric:tabular-nums;padding:2px 9px;border-radius:999px;background:rgba(14,165,233,0.12);color:#0369A1;">${formatTimerMMSS(rt.liveRemainingSec)}</span>
        </div>
        ${
          rt.screenPreview
            ? `<div data-assistive-screen-preview style="padding:5px 8px;border-radius:10px;background:rgba(14,165,233,0.08);border:1px solid rgba(14,165,233,0.2);color:#0369A1;font-size:11px;font-weight:700;line-height:1.3;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">Đang xem: ${escapeHtml(rt.screenPreview)}</div>`
            : `<div data-assistive-screen-preview style="display:none;"></div>`
        }
        <div data-assistive-call-status style="font-size:12px;font-weight:700;color:var(--ac-ink-2);line-height:1.35;min-height:16px;">${escapeHtml(rt.liveStatusText || 'Đang kết nối Yubao…')}</div>
        <div data-assistive-call-waveform>${renderBarsHtml(rt.liveBars)}</div>
        <div data-assistive-live-caption style="font-size:11.5px;color:var(--ac-muted);line-height:1.35;text-align:left;padding:6px 8px;border-radius:10px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);display:${lastYubaoTurn ? 'block' : 'none'};max-height:54px;overflow:hidden;">${lastYubaoTurn ? escapeHtml(lastYubaoTurn.text) : ''}</div>
        <button type="button" class="btn btn-sm btn-comm" data-assistive-ask-screen style="width:100%;justify-content:center;font-size:12px;padding:7px 10px;">
          Đọc mẫu &amp; giải thích câu này
        </button>
        ${
          rt.guardrailWarning
            ? `<div data-assistive-guardrail-warn style="padding:6px 9px;border-radius:10px;background:var(--ac-warn-soft);border:1px solid rgba(217,119,6,0.32);color:var(--ac-warn);font-size:11px;font-weight:700;line-height:1.35;text-align:left;">${escapeHtml(rt.guardrailWarning)}</div>`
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
      <div data-assistive-disabled style="padding:10px 12px;border-radius:14px;background:var(--ac-warn-soft);font-size:12px;font-weight:700;color:var(--ac-warn);">
        Tính năng gọi thoại Yubao AI đang tạm ngưng bảo trì.
      </div>
    `;
  } else if (!isVip) {
    bodyHtml = `
      <div data-assistive-vip-locked style="display:grid;gap:9px;">
        <div style="padding:10px 12px;border-radius:14px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);font-size:12px;line-height:1.45;color:var(--ac-muted);">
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
            ? `<div data-assistive-call-error style="padding:8px 10px;border-radius:12px;background:var(--ac-err-soft);color:var(--ac-err);font-size:11.5px;font-weight:700;">${escapeHtml(rt.liveErrorText)}</div>`
            : ''
        }
      </div>
    `;
  } else {
    bodyHtml = `
      <div data-assistive-call-panel style="display:grid;gap:8px;">
        <div data-assistive-tier-info style="font-size:11px;font-weight:700;color:var(--ac-muted);line-height:1.35;">
          ${
            isSvip
              ? 'Gói SVIP: Gọi &amp; hỏi đáp tự do không giới hạn chủ đề · tối đa 60 phút/ngày.'
              : 'Gói VIP: Tối đa 3 phút/lần · 20 cuộc/ngày.'
          }
        </div>
        ${
          rt.screenPreview
            ? `<div data-assistive-screen-preview style="padding:6px 9px;border-radius:10px;background:rgba(14,165,233,0.09);border:1px solid rgba(14,165,233,0.22);color:#0369A1;font-size:11px;font-weight:700;line-height:1.35;">Đang xem: ${escapeHtml(rt.screenPreview)}</div>`
            : ''
        }
        ${
          isSvip
            ? ''
            : `<div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;">
                ${presetTopics
                  .slice(0, 4)
                  .map((t) => {
                    const active = t.id === rt.selectedTopicId;
                    return `<button type="button" class="btn btn-sm ${active ? 'btn-comm' : 'btn-soft'}" data-assistive-topic-id="${escapeHtml(t.id)}" style="text-align:left;justify-content:flex-start;height:auto;padding:6px 8px;font-size:11.5px;line-height:1.25;">${escapeHtml(t.titleVi)}</button>`;
                  })
                  .join('')}
              </div>`
        }
        <input
          id="yb-assistive-focus-input"
          data-assistive-focus-input
          type="text"
          maxlength="80"
          aria-label="Từ hoặc câu muốn hỏi Yubao AI"
          value="${escapeHtml(rt.focusTarget)}"
          placeholder="${escapeHtml(isSvip ? 'Hỏi bất cứ điều gì hoặc bài đang mở…' : activeTopic?.defaultFocusTarget || 'Từ / câu đang học…')}"
          style="width:100%;box-sizing:border-box;padding:7px 10px;border-radius:12px;border:1px solid var(--ac-border-strong);background:var(--ac-surface-soft);color:var(--ac-ink);font-size:12.5px;font-weight:700;"
        />
        <button type="button" class="btn btn-comm" data-assistive-call-start style="width:100%;justify-content:center;">
          ${UI_STROKE_ICONS.mic} <span>${isSvip ? 'Gọi Yubao AI SVIP' : 'Gọi thoại Yubao AI'}</span>
        </button>
        ${
          rt.liveErrorText
            ? `<div data-assistive-call-error style="padding:8px 10px;border-radius:12px;background:var(--ac-err-soft);color:var(--ac-err);font-size:11.5px;font-weight:700;line-height:1.35;">
                 <div>${escapeHtml(rt.liveErrorText)}</div>
                 ${rt.liveRequiresSignIn ? `<button type="button" class="btn btn-sm btn-comm" data-assistive-open-signin style="margin-top:6px;">Đăng nhập ngay →</button>` : ''}
               </div>`
            : ''
        }
        ${
          rt.lastSummary
            ? `<div data-assistive-summary style="padding:8px 10px;border-radius:12px;background:var(--ac-surface-soft);border:1px solid rgba(16,185,129,0.35);font-size:11.5px;line-height:1.4;">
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

  rt.sheetEl.querySelector('[data-assistive-ask-screen]')?.addEventListener('click', () => {
    if (!rt.liveController) return;
    audioService.playSfx('tap');
    const latest = extractVisibleScreenContext();
    rt.screenSummary = latest.screenSummary;
    rt.screenPreview = latest.shortPreview;
    const previewEl = rt.sheetEl.querySelector<HTMLElement>('[data-assistive-screen-preview]');
    if (previewEl && latest.shortPreview) {
      previewEl.style.display = 'block';
      previewEl.textContent = `Đang xem: ${latest.shortPreview}`;
    }
    rt.liveController.askAboutCurrentScreen(latest.screenSummary);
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

  const liveScreen = extractVisibleScreenContext();
  rt.screenSummary = liveScreen.screenSummary;
  rt.screenPreview = liveScreen.shortPreview;
  const focusInput = rt.sheetEl.querySelector<HTMLInputElement>('[data-assistive-focus-input]');
  if (focusInput) rt.focusTarget = focusInput.value.trim();
  if (!rt.focusTarget && liveScreen.focusTarget) rt.focusTarget = liveScreen.focusTarget;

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
    screenContext: rt.screenSummary,
    focusTarget: rt.focusTarget,
    autoGreetOnConnect: true,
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
      const latestYubao = [...entries].reverse().find((t) => t.speaker === 'yubao');
      const capEl = rt.sheetEl.querySelector<HTMLElement>('[data-assistive-live-caption]');
      if (capEl && latestYubao) {
        capEl.style.display = 'block';
        capEl.textContent = latestYubao.text;
      }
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
      stopScreenContextWatcher(rt);
      rt.lastSummary = summary;
      rt.liveController = null;
      rt.liveState = 'ended';
      renderSheet(rt);
      armIdleFade(rt);
    },
  });

  startScreenContextWatcher(rt);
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
    screenSummary: '',
    screenPreview: '',
    screenObserver: null,
    screenSyncTimer: null,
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

  const unsubStudyPrefs = onStudyPrefsChange(() => {
    if (activeRuntime === rt) {
      void syncYubaoAssistiveCallButton();
    }
  });

  rt.teardownListeners = () => {
    unsubStudyPrefs();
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

  const callActive = isRuntimeCallActive(rt);
  const prefAllowOrb = getStudyPrefs().showFloatingAiOrb;
  const visible =
    (prefAllowOrb || callActive) &&
    shouldShowAssistiveCallButton({
      hash,
      settings,
      isCallActive: callActive,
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

  if (isRuntimeCallActive(rt)) {
    syncCurrentScreenIntoLiveCall(rt);
  }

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
  stopScreenContextWatcher(rt);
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
