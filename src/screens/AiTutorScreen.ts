/**
 * Phòng Gọi Thoại Trực Tiếp Yubao AI (`AiTutorScreen.ts`):
 * - Gọi giọng 2 chiều thời gian thực qua Gemini Live (Ephemeral Token 1 lần từ Cloudflare Worker,
 *   model & system prompt "Yubao" khóa cứng phía server, giới hạn phút/lượt/tài khoản/IP, cờ tắt khẩn).
 * - Chủ đề cài sẵn theo ngôn ngữ (`zh` / `en` / `ja`), độ tuổi và từ vựng đã học + từ hay sai.
 * - Bắt buộc đăng nhập mới gọi; hồ sơ trẻ em (7–11 / 12+) đi qua Cổng phụ huynh (`requestVoiceCloudGate`);
 *   mầm non 4–6 bị chặn an toàn.
 * - Sau khi kết thúc cuộc gọi: hiển thị transcript đầy đủ, lỗi đã sửa và từ mới đã đẩy vào Ôn tập FSRS & Ngân hàng lỗi.
 */
import { renderAppShell } from '../components/AppShell';
import { UI_STROKE_ICONS } from '../components/uiFlags';
import { requestVoiceCloudGate } from '../components/VoiceConsentModal';
import { isFeatureEnabled } from '../config/featureFlags';
import { isChildAgeBand, isVoiceCloudAllowedForSettings, resolveEffectiveAgeBand } from '../services/ageBandPolicy';
import { audioService } from '../services/audioPlayer';
import { renderWave24Html } from '../services/audioQualityAnalyzer';
import { getAuthState, onAuthState } from '../services/authService';
import { openAuthModalWithComplianceGate } from '../services/childComplianceGuard';
import type { ActiveLanguage } from '../services/db';
import { loadLangProgress } from '../services/langProgressStore';
import { getEnglishAccent, stopLangSpeech } from '../services/langSpeech';
import { getDuoCompletedNodeKeys } from '../services/mistakeBank';
import { PRIVACY_CONTACT_EMAIL } from '../services/privacyConsent';
import { queryMicrophonePermissionState, renderMicPermissionRecoveryHtml } from '../services/recorder';
import {
  getSpeechRecognitionCtor,
  RecognizeError,
  recognizeErrorMessage,
  recognizeOnce,
} from '../services/speechScore';
import { ensureProgress, ensureSettings, getAllCards } from '../services/srsEngine';
import { getAdaptiveSessionPlan } from '../services/yubaoBrain';
import {
  checkLiveVipEntitlement,
  getLiveVoiceTokenEndpoint,
  getPresetLiveTopics,
  loadLastLiveCallSummary,
  type LiveCallState,
  type LiveCallSummary,
  type LiveTranscriptEntry,
  YubaoLiveCallController,
  type YubaoLiveControllerDeps,
} from '../services/yubaoLiveCallService';
import { escapeHtml } from '../utils/html';

const LOCK_SVG =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-2px;flex:none;"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>';

function formatTimerMMSS(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function renderDynamicBarsHtml(bars: number[]): string {
  const safeBars = bars.length === 24 ? bars : new Array(24).fill(14);
  return `<div class="yb-live-wave" style="display:flex;align-items:center;justify-content:center;gap:3px;height:36px;padding:4px 8px;border-radius:10px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);" aria-hidden="true">${safeBars
    .map((pct) => {
      const h = Math.max(10, Math.min(100, Math.round(pct)));
      return `<span style="width:4px;height:${h}%;border-radius:999px;background:var(--ac-brand);transition:height 90ms ease;"></span>`;
    })
    .join('')}</div>`;
}

function renderTranscriptListHtml(entries: LiveTranscriptEntry[]): string {
  if (entries.length === 0) {
    return `<div style="font-size:13px;color:var(--ac-muted);font-style:italic;">Cuộc gọi đã nối máy — hãy nói câu đầu tiên hoặc chào "Yubao"!</div>`;
  }
  return entries
    .map((e) => {
      const isUser = e.speaker === 'user';
      const label = isUser ? 'Bạn' : 'Yubao AI';
      const bg = isUser ? 'var(--ac-sky-soft, #E0F2FE)' : 'var(--ac-brand-soft)';
      const border = isUser ? 'rgba(2,132,199,0.28)' : 'rgba(14,124,102,0.28)';
      return `
        <div data-live-turn="${escapeHtml(e.speaker)}" style="padding:9px 12px;border-radius:12px;background:${bg};border:1px solid ${border};">
          <div style="font-size:11px;font-weight:800;color:var(--ac-muted);margin-bottom:2px;">${label}</div>
          <div style="font-size:13.5px;color:var(--ac-ink);line-height:1.5;">${escapeHtml(e.text)}</div>
        </div>
      `;
    })
    .join('');
}

function renderSummaryHtml(summary: LiveCallSummary): string {
  const corrHtml =
    summary.corrections.length > 0
      ? `<ul style="margin:6px 0 0;padding-left:18px;display:grid;gap:6px;font-size:13px;color:var(--ac-ink-2);">
          ${summary.corrections
            .map(
              (c) =>
                `<li><strong>${escapeHtml(c.term)}</strong>${c.reading ? ` <span>(${escapeHtml(c.reading)})</span>` : ''}: ${escapeHtml(c.noteVi)}</li>`,
            )
            .join('')}
        </ul>`
      : `<div style="font-size:13px;color:var(--ac-muted);">Không ghi nhận lỗi cần sửa thêm trong lượt gọi vừa rồi.</div>`;

  const wordsHtml =
    summary.newWords.length > 0
      ? `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;">
          ${summary.newWords
            .map(
              (w) =>
                `<span class="yw-room-pill" style="font-size:12px;">${escapeHtml(w.term)}${w.reading ? ` (${escapeHtml(w.reading)})` : ''} — ${escapeHtml(w.meaningVi)}</span>`,
            )
            .join('')}
        </div>`
      : `<div style="font-size:13px;color:var(--ac-muted);">Các từ đã luyện tiếp tục được theo dõi trong lịch Ôn tập thông minh.</div>`;

  return `
    <div data-live-call-summary style="margin-top:16px;padding:16px;border-radius:16px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-brand);">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
        <div style="font-size:15px;font-weight:800;color:var(--ac-brand-text);">Tổng kết cuộc gọi với Yubao · ${escapeHtml(summary.topicLabelVi)}</div>
        <span style="font-size:12px;font-weight:700;color:var(--ac-muted);">Thời lượng: ${formatTimerMMSS(summary.durationSec)}</span>
      </div>
      <div style="margin-bottom:12px;">
        <div style="font-size:12px;font-weight:800;color:var(--ac-ink);margin-bottom:4px;">Lỗi đã sửa (đã lưu vào Ngân hàng lỗi)</div>
        ${corrHtml}
      </div>
      <div style="margin-bottom:12px;">
        <div style="font-size:12px;font-weight:800;color:var(--ac-ink);margin-bottom:4px;">Từ mới / Từ luyện (đã thêm vào Ôn tập thông minh)</div>
        ${wordsHtml}
      </div>
      <div style="margin-bottom:12px;">
        <div style="font-size:12px;font-weight:800;color:var(--ac-ink);margin-bottom:4px;">Bản ghi hội thoại (Transcript)</div>
        <div style="display:grid;gap:6px;max-height:220px;overflow-y:auto;">
          ${renderTranscriptListHtml(summary.transcript)}
        </div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <a href="#/review" class="btn btn-sm btn-comm" data-live-go-review>Vào Ôn tập ngay →</a>
      </div>
    </div>
  `;
}

export async function renderAiTutorScreen(
  root: HTMLElement,
  forcedLang?: ActiveLanguage,
  controllerDeps?: YubaoLiveControllerDeps,
): Promise<() => void> {
  const [progress, settings, allCards] = await Promise.all([ensureProgress(), ensureSettings(), getAllCards()]);
  const lang: ActiveLanguage = forcedLang ?? settings.activeLang ?? 'zh';
  const body = renderAppShell({ root, lang, progress, settings });

  const langLabel = lang === 'zh' ? 'Tiếng Trung' : lang === 'en' ? 'Tiếng Anh' : 'Tiếng Nhật';
  const pathHref = lang === 'zh' ? '#/path' : `#/${lang}/path`;
  const radioHref = lang === 'zh' ? '#/radio' : `#/${lang}/radio`;
  const completedSteps = lang === 'zh' ? getDuoCompletedNodeKeys().length : loadLangProgress(lang).completedSteps.length;
  const langCardCount = allCards.filter((c) =>
    lang === 'en' ? c.itemId.startsWith('en-') : lang === 'ja' ? c.itemId.startsWith('ja-') : !c.itemId.startsWith('en-') && !c.itemId.startsWith('ja-'),
  ).length;
  const brain = getAdaptiveSessionPlan(lang);
  const skillLabel: Record<string, string> = { listen: 'Nghe', read: 'Đọc', write: 'Viết', speak: 'Nói' };
  const curriculumContext = `${langLabel} · ${completedSteps} chặng/bài đã xong · ${langCardCount} từ đang ôn · cần bù kỹ năng ${skillLabel[brain.weakestSkill] ?? 'Nghe'}`;

  const effectiveAgeBand = resolveEffectiveAgeBand(settings);
  const safeBand = effectiveAgeBand === '4-6' ? '7-11' : effectiveAgeBand;
  const presetTopics = getPresetLiveTopics(lang, safeBand, allCards);
  let selectedTopicId = presetTopics[0]?.id ?? 'learned-vocab-review';
  let focusTarget = presetTopics[0]?.defaultFocusTarget ?? '';

  // Kiểm quyền VIP ngay từ claims + server /live/entitlement
  let vipEntitlement = await checkLiveVipEntitlement(controllerDeps);
  let upgradePanelOpen = false;

  // Trạng thái gọi trực tiếp Yubao AI
  const liveEnabled = isFeatureEnabled('aiTutor') && isFeatureEnabled('liveVoiceCall');
  const proxyEndpoint = controllerDeps?.proxyBaseUrl ?? getLiveVoiceTokenEndpoint();
  let liveState: LiveCallState = 'idle';
  let liveStatusText = '';
  let liveErrorText = '';
  let liveRequiresSignIn = false;
  let liveRemainingSec = 180;
  let liveBars: number[] = new Array(24).fill(14);
  let liveTranscript: LiveTranscriptEntry[] = [];
  let lastSummary: LiveCallSummary | null = loadLastLiveCallSummary();
  if (lastSummary && lastSummary.lang !== lang) lastSummary = null;
  let liveController: YubaoLiveCallController | null = null;
  let isLiveMuted = false;

  // Trạng thái kiểm tra Micro Web Speech (giữ 100% cổng đồng ý DT2-007 / YL-135)
  let micNotice = '';
  let micNoticeIsErr = false;
  let micPermissionDenied = false;
  let testingMic = false;
  let micAbort: AbortController | null = null;
  let micStop: AbortController | null = null;
  const hasAsr = Boolean(getSpeechRecognitionCtor());

  const isCallActive = () =>
    liveState === 'requesting-mic' ||
    liveState === 'connecting' ||
    liveState === 'connected' ||
    liveState === 'speaking' ||
    liveState === 'listening' ||
    liveState === 'ending';

  const startYubaoLiveCall = async () => {
    if (isCallActive()) return;
    liveErrorText = '';
    liveRequiresSignIn = false;

    if (!liveEnabled) {
      liveState = 'error';
      liveErrorText = 'Tính năng gọi trực tiếp Yubao AI đang tạm bảo trì.';
      render();
      return;
    }

    const authState = getAuthState();
    if (authState.kind !== 'signed-in' && !controllerDeps?.getIdToken) {
      liveState = 'error';
      liveRequiresSignIn = true;
      liveErrorText = 'Bạn cần đăng nhập tài khoản trước khi gọi trực tiếp Yubao AI (để bảo vệ hạn mức miễn phí hàng ngày).';
      render();
      return;
    }

    if (!proxyEndpoint) {
      liveState = 'error';
      liveErrorText = 'Máy chủ gọi thoại Yubao chưa được cấu hình (thiếu VITE_GEMINI_PROXY_URL).';
      render();
      return;
    }

    stopLangSpeech();
    micAbort?.abort();
    const ctrl = new YubaoLiveCallController(controllerDeps);
    liveController = ctrl;
    liveTranscript = [];
    isLiveMuted = false;

    const focusInput = body.querySelector<HTMLInputElement>('[data-live-focus-input]');
    if (focusInput) focusTarget = focusInput.value.trim();

    const startPromise = ctrl.start({
      lang,
      ageBand: safeBand,
      topicId: selectedTopicId,
      curriculumContext,
      focusTarget,
      parentalGatePassed: isChildAgeBand(effectiveAgeBand) ? isVoiceCloudAllowedForSettings(settings) : true,
      voiceCloudAllowed: isVoiceCloudAllowedForSettings(settings),
      onStateChange: (nextState, textVi) => {
        liveState = nextState;
        liveStatusText = textVi;
        const statusEl = body.querySelector<HTMLElement>('[data-live-call-status]');
        if (statusEl) {
          statusEl.textContent = textVi;
        } else {
          render();
        }
      },
      onWaveform: (bars) => {
        liveBars = bars;
        const waveEl = body.querySelector<HTMLElement>('[data-live-call-waveform]');
        if (waveEl) {
          waveEl.innerHTML = renderDynamicBarsHtml(bars);
        }
      },
      onTranscript: (entries) => {
        liveTranscript = entries;
        const trEl = body.querySelector<HTMLElement>('[data-live-call-transcript]');
        if (trEl) {
          trEl.innerHTML = renderTranscriptListHtml(entries);
          trEl.scrollTop = trEl.scrollHeight;
        }
      },
      onTimerTick: (remSec) => {
        liveRemainingSec = remSec;
        const tEl = body.querySelector<HTMLElement>('[data-live-call-timer]');
        if (tEl) tEl.textContent = formatTimerMMSS(remSec);
      },
      onError: (code, msgVi) => {
        liveErrorText = msgVi;
        if (code === 'auth-required') liveRequiresSignIn = true;
        if (code === 'vip-required') {
          vipEntitlement = { isVip: false, source: 'none', checkedServer: true };
          liveState = 'idle';
        }
        render();
      },
      onEnded: (summary) => {
        lastSummary = summary;
        liveController = null;
        render();
      },
    });

    // Đồng bộ UI ngay lập tức ở pha requesting-mic
    render();
    await startPromise;
  };

  const render = () => {
    const activeTopic = presetTopics.find((t) => t.id === selectedTopicId) ?? presetTopics[0];
    const callActive = isCallActive();
    const isSignedIn = getAuthState().kind === 'signed-in' || Boolean(controllerDeps?.getIdToken);
    const isVip = vipEntitlement.isVip;

    body.innerHTML = `
      <section class="clay-card" style="padding:26px;max-width:720px;margin:0 auto;">
        <div style="margin-bottom:10px;display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <span class="yw-room-pill">Gọi trực tiếp Yubao AI · ${escapeHtml(langLabel)}</span>
          ${
            isVip
              ? `<span class="yw-room-pill" data-live-vip-badge style="background:var(--ac-gold-soft);color:var(--ac-gold-deep);border:1px solid rgba(217,119,6,0.35);">VIP Đã Mở Khoá</span>`
              : `<span class="yw-room-pill" data-live-vip-badge style="background:var(--ac-bg-soft);color:var(--ac-muted);border:1px solid var(--ac-border);">${LOCK_SVG} Chỉ dành cho VIP</span>`
          }
          <span style="font-size:12px;font-weight:700;color:var(--ac-muted);">Khoá cứng ${escapeHtml(langLabel)} · Nạp bài đã học</span>
        </div>
        <h1 style="margin:0 0 8px;font-size:23px;font-weight:800;color:var(--ac-ink);">Gọi Thoại Thực Chiến · ${escapeHtml(langLabel)}</h1>
        <p style="margin:0 0 18px;font-size:14px;color:var(--ac-muted);line-height:1.55;">
          Nói chuyện 2 chiều trực tiếp cùng gia sư <strong>Yubao</strong>. Chủ đề được cài sẵn theo ngôn ngữ <strong>${escapeHtml(langLabel)}</strong>, độ tuổi và vốn từ trong <strong>Yubao Brain</strong>; Yubao đọc mẫu chậm + chuẩn, chỉ rõ thanh điệu &amp; khẩu hình, sửa ngay khi bạn đọc lại và tự lưu lỗi vào Ôn tập.
        </p>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-bottom:18px;">
          <div style="padding:13px;border-radius:14px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);">
            <div style="font-size:11.5px;font-weight:800;color:var(--ac-muted);">CHẶNG ĐÃ HOÀN THÀNH</div>
            <div style="font-size:22px;font-weight:800;color:var(--ac-ink);margin-top:3px;">${completedSteps}</div>
          </div>
          <div style="padding:13px;border-radius:14px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);">
            <div style="font-size:11.5px;font-weight:800;color:var(--ac-muted);">TỪ ĐÃ LƯU ÔN TẬP</div>
            <div style="font-size:22px;font-weight:800;color:var(--ac-ink);margin-top:3px;">${langCardCount}</div>
          </div>
          <div style="padding:13px;border-radius:14px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);">
            <div style="font-size:11.5px;font-weight:800;color:var(--ac-muted);">KỸ NĂNG CẦN BÙ</div>
            <div style="font-size:20px;font-weight:800;color:var(--ac-brand-text);margin-top:3px;">${escapeHtml(skillLabel[brain.weakestSkill] ?? 'Nghe')}</div>
          </div>
        </div>

        ${
          !liveEnabled
            ? `<div data-live-disabled-banner style="padding:12px 14px;border-radius:12px;background:var(--ac-warn-soft);border:1.5px solid rgba(217,119,6,0.4);color:var(--ac-ink);font-size:13px;font-weight:700;margin-bottom:14px;">
                 Tính năng gọi trực tiếp Yubao AI đang tạm ngưng bảo trì để bảo vệ hệ thống. Các bài học chính và kiểm tra micro vẫn hoạt động bình thường.
               </div>`
            : !isVip
              ? `
          <div data-live-vip-locked style="padding:18px;border-radius:16px;background:var(--ac-surface-soft);border:1.5px solid var(--ac-border);margin-bottom:16px;">
            <div style="display:flex;align-items:center;gap:8px;font-size:15px;font-weight:800;color:var(--ac-ink);margin-bottom:6px;">
              <span style="width:28px;height:28px;border-radius:9px;background:var(--ac-gold-soft);color:var(--ac-gold-deep);display:inline-flex;align-items:center;justify-content:center;">${LOCK_SVG}</span>
              <span>Khoá · Tính năng Gọi trực tiếp Yubao AI chỉ dành cho tài khoản VIP</span>
            </div>
            <p style="margin:0 0 12px;font-size:13.5px;color:var(--ac-muted);line-height:1.55;">
              ${
                isSignedIn
                  ? 'Tài khoản hiện tại của bạn đang học miễn phí trọn bộ Lộ trình, Từ điển, Ôn tập thông minh & Radio (0 đồng). Phòng Gọi thoại AI trực tiếp 2 chiều hiện mở theo diện cấp quyền thử nghiệm miễn phí (VIP nội bộ theo hạn mức máy chủ, không bán gói thu phí).'
                  : 'Toàn bộ Lộ trình học, Từ điển, Nghe mẫu và Ôn tập thông minh đều miễn phí 0 đồng. Phòng Gọi thoại AI trực tiếp 2 chiều chỉ mở cho tài khoản được cấp quyền thử nghiệm nội bộ (miễn phí theo hạn mức máy chủ).'
              }
            </p>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
              <button type="button" class="btn btn-comm" data-live-upgrade-vip>
                Nâng cấp VIP để mở khoá
              </button>
              ${
                !isSignedIn
                  ? `<button type="button" class="btn btn-soft" data-live-open-signin>Đăng nhập tài khoản VIP →</button>`
                  : ''
              }
            </div>
            <div
              data-live-vip-upgrade-panel
              style="display:${upgradePanelOpen ? 'block' : 'none'};margin-top:12px;padding:13px 14px;border-radius:12px;background:var(--ac-surface);border:1.5px solid rgba(217,119,6,0.45);font-size:13px;color:var(--ac-ink-2);line-height:1.55;"
            >
              <div style="font-weight:800;color:var(--ac-ink);margin-bottom:4px;">Quyền lợi Gọi trực tiếp Yubao AI (Cấp thử nghiệm nội bộ · 0 đồng)</div>
              <ul style="margin:0 0 8px;padding-left:18px;">
                <li>Đối thoại giọng nói 2 chiều thời gian thực bằng đúng ngôn ngữ <strong>${escapeHtml(langLabel)}</strong> và từ đã học của bạn.</li>
                <li>Đọc mẫu chậm + chuẩn, phân tích thanh điệu &amp; khẩu hình, sửa ngay và tự đưa lỗi + từ mới vào Ôn tập.</li>
              </ul>
              <div>
                Để kích hoạt VIP cho tài khoản (tối đa theo hạn mức ngày &amp; kiểm tra phụ huynh đối với trẻ em), vui lòng liên hệ quản trị qua <a href="mailto:${escapeHtml(PRIVACY_CONTACT_EMAIL)}" style="font-weight:800;color:var(--ac-brand-text);text-decoration:underline;">${escapeHtml(PRIVACY_CONTACT_EMAIL)}</a> kèm email tài khoản đã đăng nhập.
              </div>
            </div>
            ${
              liveErrorText
                ? `<div data-live-call-error style="margin-top:10px;padding:10px 12px;border-radius:10px;background:var(--ac-err-soft);border:1px solid rgba(220,38,38,0.3);color:var(--ac-err-deep);font-size:13px;font-weight:700;">${escapeHtml(liveErrorText)}</div>`
                : ''
            }
          </div>
        `
              : `
          <div data-live-call-panel style="padding:16px;border-radius:16px;background:var(--ac-surface-soft);border:1.5px solid var(--ac-border);margin-bottom:16px;">
            <div style="font-size:12px;font-weight:700;color:var(--ac-brand-text);margin-bottom:8px;" data-live-curriculum-badge>
              Ngữ cảnh nạp cho Yubao: ${escapeHtml(curriculumContext)}
            </div>
            <div style="font-size:13px;font-weight:800;color:var(--ac-ink);margin-bottom:8px;">1. Chọn chủ đề luyện nói cùng Yubao</div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px;margin-bottom:12px;">
              ${presetTopics
                .map((t) => {
                  const active = t.id === selectedTopicId;
                  return `
                    <button
                      type="button"
                      data-live-topic-id="${escapeHtml(t.id)}"
                      class="btn ${active ? 'btn-comm' : 'btn-soft'}"
                      style="text-align:left;justify-content:flex-start;flex-direction:column;align-items:flex-start;padding:10px 12px;height:auto;"
                      ${callActive ? 'disabled' : ''}
                    >
                      <span style="font-size:13px;font-weight:800;">${escapeHtml(t.titleVi)}</span>
                      <span style="font-size:11.5px;font-weight:600;opacity:0.86;margin-top:2px;">${escapeHtml(t.subtitleVi)}</span>
                    </button>
                  `;
                })
                .join('')}
            </div>

            <div style="margin-bottom:12px;">
              <label for="yb-live-focus-input" style="display:block;font-size:12px;font-weight:800;color:var(--ac-muted);margin-bottom:5px;">
                Từ / câu muốn Yubao đọc mẫu &amp; sửa kỹ (từ bài đã học):
              </label>
              <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
                <input
                  id="yb-live-focus-input"
                  data-live-focus-input
                  type="text"
                  maxlength="60"
                  value="${escapeHtml(focusTarget)}"
                  placeholder="${escapeHtml(activeTopic?.defaultFocusTarget || '')}"
                  ${callActive ? 'disabled' : ''}
                  style="flex:1;min-width:180px;padding:8px 11px;border-radius:10px;border:1.5px solid var(--ac-border);background:var(--ac-surface);color:var(--ac-ink);font-size:13.5px;font-weight:700;"
                />
                ${(activeTopic?.suggestedWords ?? [])
                  .map(
                    (sw) =>
                      `<button type="button" class="btn btn-sm btn-soft" data-live-chip="${escapeHtml(sw)}" ${callActive ? 'disabled' : ''}>${escapeHtml(sw)}</button>`,
                  )
                  .join('')}
              </div>
            </div>

            ${
              callActive
                ? `
              <div data-live-call-active style="padding:14px;border-radius:14px;background:var(--ac-surface);border:1.5px solid var(--ac-brand);display:grid;gap:10px;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                  <div style="display:flex;align-items:center;gap:8px;">
                    <span style="width:10px;height:10px;border-radius:999px;background:#10B981;display:inline-block;"></span>
                    <span data-live-call-status style="font-size:13.5px;font-weight:800;color:var(--ac-brand-text);">${escapeHtml(liveStatusText || 'Đang kết nối Yubao…')}</span>
                  </div>
                  <span data-live-call-timer style="font-size:13px;font-weight:800;color:var(--ac-ink);padding:3px 9px;border-radius:999px;background:var(--ac-bg-soft);">${formatTimerMMSS(liveRemainingSec)}</span>
                </div>

                <div data-live-call-waveform>${renderDynamicBarsHtml(liveBars)}</div>

                <div
                  data-live-call-transcript
                  style="display:grid;gap:7px;max-height:220px;overflow-y:auto;padding:8px;border-radius:12px;background:var(--ac-bg);border:1px solid var(--ac-border);"
                >
                  ${renderTranscriptListHtml(liveTranscript)}
                </div>

                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-sm btn-soft" data-live-call-mute>
                    ${isLiveMuted ? 'Bật lại Micro' : 'Tắt tiếng Micro'}
                  </button>
                  <button type="button" class="btn btn-sm btn-write" data-live-call-end style="background:#DC2626;color:#FFFFFF;border-color:#B91C1C;">
                    ${UI_STROKE_ICONS.stop} <span>Kết thúc cuộc gọi</span>
                  </button>
                </div>
              </div>
            `
                : `
              <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
                <button type="button" class="btn btn-comm" data-live-call-start>
                  ${UI_STROKE_ICONS.mic} <span>Gọi trực tiếp Yubao AI</span>
                </button>
                <span style="font-size:12px;color:var(--ac-muted);font-weight:600;">
                  Chỉ trả lời trong phạm vi phát âm, từ vựng &amp; bài học Yubao Lang.
                </span>
              </div>
            `
            }

            ${
              liveErrorText
                ? `<div data-live-call-error style="margin-top:10px;padding:10px 12px;border-radius:10px;background:var(--ac-err-soft);border:1px solid rgba(220,38,38,0.3);color:var(--ac-err-deep);font-size:13px;font-weight:700;">
                     <div>${escapeHtml(liveErrorText)}</div>
                     ${liveRequiresSignIn ? `<button type="button" class="btn btn-sm btn-comm" data-live-open-signin style="margin-top:8px;">Đăng nhập để gọi Yubao AI →</button>` : ''}
                   </div>`
                : ''
            }
          </div>
        `
        }

        ${lastSummary && !callActive ? renderSummaryHtml(lastSummary) : ''}

        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:14px;">
          <a href="${pathHref}" class="btn btn-comm">Học tiếp lộ trình ${escapeHtml(langLabel)} →</a>
          <a href="${radioHref}" class="btn btn-soft">Luyện Radio &amp; Nhập vai</a>
          ${
            hasAsr
              ? testingMic
                ? `<button type="button" class="btn btn-write" data-ai-mic-stop>${UI_STROKE_ICONS.stop} <span>Đang nghe… (Bấm để dừng)</span></button>`
                : `<button type="button" class="btn btn-listen" data-ai-mic>${UI_STROKE_ICONS.mic} <span>Kiểm tra Micro sẵn sàng</span></button>`
              : ''
          }
        </div>
        ${testingMic ? `<div style="margin-top:10px;">${renderWave24Html()}</div>` : ''}
        ${micNotice ? `<div data-ai-mic-notice style="margin-top:12px;font-size:13px;font-weight:700;color:${micNoticeIsErr ? 'var(--ac-err-deep)' : 'var(--ac-brand-text)'};">${escapeHtml(micNotice)}</div>` : ''}
        ${micPermissionDenied ? renderMicPermissionRecoveryHtml() : ''}
      </section>
    `;

    body.querySelector('[data-live-upgrade-vip]')?.addEventListener('click', () => {
      upgradePanelOpen = !upgradePanelOpen;
      const panel = body.querySelector<HTMLElement>('[data-live-vip-upgrade-panel]');
      if (panel) panel.style.display = upgradePanelOpen ? 'block' : 'none';
    });

    body.querySelectorAll<HTMLButtonElement>('[data-live-topic-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (isCallActive()) return;
        const id = btn.dataset.liveTopicId || '';
        const found = presetTopics.find((t) => t.id === id);
        if (!found) return;
        selectedTopicId = found.id;
        focusTarget = found.defaultFocusTarget;
        body.querySelectorAll<HTMLButtonElement>('[data-live-topic-id]').forEach((other) => {
          const isSel = other.dataset.liveTopicId === selectedTopicId;
          other.classList.toggle('btn-comm', isSel);
          other.classList.toggle('btn-soft', !isSel);
        });
        const input = body.querySelector<HTMLInputElement>('[data-live-focus-input]');
        if (input) input.value = focusTarget;
      });
    });

    body.querySelectorAll<HTMLButtonElement>('[data-live-chip]').forEach((chipBtn) => {
      chipBtn.addEventListener('click', () => {
        if (isCallActive()) return;
        const val = chipBtn.dataset.liveChip || '';
        focusTarget = val;
        const input = body.querySelector<HTMLInputElement>('[data-live-focus-input]');
        if (input) input.value = val;
      });
    });

    body.querySelector('[data-live-call-start]')?.addEventListener('click', () => {
      if (isCallActive()) return;
      requestVoiceCloudGate({
        settings,
        onParentApproved: () => {
          liveErrorText = '';
          liveStatusText = 'Phụ huynh đã mở quyền gọi giọng — bấm "Gọi trực tiếp Yubao AI" lần nữa để kết nối.';
          render();
        },
        onDeclined: () => {
          liveErrorText = 'Đang giữ tắt gửi giọng tới máy chủ ngoài cho hồ sơ trẻ em.';
          render();
        },
        onAllowed: async () => {
          await startYubaoLiveCall();
        },
      });
    });

    body.querySelector('[data-live-call-mute]')?.addEventListener('click', () => {
      if (!liveController) return;
      isLiveMuted = liveController.toggleMute();
      const btn = body.querySelector<HTMLButtonElement>('[data-live-call-mute]');
      if (btn) btn.textContent = isLiveMuted ? 'Bật lại Micro' : 'Tắt tiếng Micro';
    });

    body.querySelector('[data-live-call-end]')?.addEventListener('click', () => {
      void liveController?.end();
    });

    body.querySelector('[data-live-open-signin]')?.addEventListener('click', () => {
      openAuthModalWithComplianceGate(settings, {
        titleVi: 'Đăng nhập để gọi trực tiếp Yubao AI',
        subtitleVi: 'Đăng nhập giúp bảo vệ hạn mức gọi miễn phí hàng ngày và đồng bộ từ vựng ôn tập.',
      });
    });

    body.querySelector('[data-ai-mic-stop]')?.addEventListener('click', () => {
      micStop?.abort();
      micStop = null;
    });

    body.querySelector('[data-ai-mic]')?.addEventListener('click', () => {
      if (testingMic) return;
      // DT2-007: Mọi đường mở Web Speech mic bắt buộc đi qua cổng đồng ý duy nhất!
      requestVoiceCloudGate({
        settings,
        onParentApproved: () => {
          micNoticeIsErr = false;
          micNotice = 'Phụ huynh đã bật nhận dạng giọng nói Web Speech — bấm "Kiểm tra Micro sẵn sàng" lần nữa để bắt đầu.';
          render();
        },
        onDeclined: () => {
          micNoticeIsErr = false;
          micNotice = 'Đang giữ tắt gửi giọng tới Apple/Google cho hồ sơ trẻ em — không mở phiên Web Speech.';
          render();
        },
        onAllowed: async () => {
          audioService.stop();
          stopLangSpeech();
          micAbort?.abort();
          const abortCtrl = new AbortController();
          const stopCtrl = new AbortController();
          micAbort = abortCtrl;
          micStop = stopCtrl;
          testingMic = true;
          micNotice = 'Đang nghe… hãy nói một câu ngắn rồi bấm dừng.';
          micNoticeIsErr = false;
          const bcp = lang === 'en' ? getEnglishAccent() : lang === 'ja' ? 'ja-JP' : 'zh-CN';
          const recPromise = recognizeOnce({
            lang: bcp,
            timeoutMs: 10000,
            signal: abortCtrl.signal,
            stopSignal: stopCtrl.signal,
            voiceCloudPolicy: { allowed: isVoiceCloudAllowedForSettings(settings) },
            onInterim: (live) => {
              if (!testingMic) return;
              micNotice = `Đang nghe: “${live}”…`;
              const el = body.querySelector<HTMLElement>('[data-ai-mic-notice]');
              if (el) el.textContent = micNotice;
            },
          });
          render();
          try {
            const res = await recPromise;
            if (micAbort === abortCtrl) micAbort = null;
            if (micStop === stopCtrl) micStop = null;
            testingMic = false;
            micPermissionDenied = false;
            micNoticeIsErr = !res.transcript.trim();
            micNotice = res.transcript.trim()
              ? `Micro hoạt động tốt! Hệ thống nghe được: "${res.transcript.trim()}".`
              : 'Chưa nghe rõ tiếng — hãy nói gần micro hơn nhé.';
            render();
          } catch (err) {
            if (micAbort === abortCtrl) micAbort = null;
            if (micStop === stopCtrl) micStop = null;
            testingMic = false;
            const kind = err instanceof RecognizeError ? err.kind : 'unknown';
            if (kind === 'aborted') return;
            micNoticeIsErr = true;
            if (kind === 'not-allowed') micPermissionDenied = true;
            micNotice =
              err instanceof RecognizeError
                ? recognizeErrorMessage(err.kind)
                : 'Không mở được micro trên thiết bị này.';
            render();
          }
        },
      });
    });

    body.querySelector('[data-mic-retry]')?.addEventListener('click', () => {
      void queryMicrophonePermissionState().then((st) => {
        if (st !== 'denied') {
          micPermissionDenied = false;
          micNotice = '';
          render();
          body.querySelector<HTMLButtonElement>('[data-ai-mic]')?.click();
        }
      });
    });
  };

  let initialAuthEmit = true;
  const unsubAuth = onAuthState((st) => {
    if (initialAuthEmit) {
      initialAuthEmit = false;
      return;
    }
    if (st.kind === 'signed-in') {
      liveRequiresSignIn = false;
      liveErrorText = '';
      if (liveState === 'error') liveState = 'idle';
      void checkLiveVipEntitlement(controllerDeps).then((ent) => {
        vipEntitlement = ent;
        render();
      });
    } else if (st.kind === 'guest') {
      vipEntitlement = { isVip: false, source: 'guest', checkedServer: false };
      render();
    }
  });

  render();
  return () => {
    unsubAuth();
    void liveController?.end();
    liveController = null;
    micStop = null;
    micAbort?.abort();
    stopLangSpeech();
  };
}
