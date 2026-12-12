/**
 * Phòng Gọi Thoại Thực Chiến (`AiTutorScreen.ts` — Sắp Ra Mắt):
 * - Bỏ hoàn toàn chatbot chữ; tập trung vào lộ trình **Gọi Thoại Trực Tiếp (Voice Call)**
 *   tự đọc hồ sơ từ vựng đã học của người dùng (từ FSRS + Yubao Brain) để đối thoại đúng trình độ.
 */
import { renderAppShell } from '../components/AppShell';
import { UI_STROKE_ICONS } from '../components/uiFlags';
import { requestVoiceCloudGate } from '../components/VoiceConsentModal';
import { isVoiceCloudAllowedForSettings } from '../services/ageBandPolicy';
import { renderWave24Html } from '../services/audioQualityAnalyzer';
import type { ActiveLanguage } from '../services/db';
import { loadLangProgress } from '../services/langProgressStore';
import { getEnglishAccent, stopLangSpeech } from '../services/langSpeech';
import { getDuoCompletedNodeKeys } from '../services/mistakeBank';
import { queryMicrophonePermissionState, renderMicPermissionRecoveryHtml } from '../services/recorder';
import {
  getSpeechRecognitionCtor,
  RecognizeError,
  recognizeErrorMessage,
  recognizeOnce,
} from '../services/speechScore';
import { ensureProgress, ensureSettings, getAllCards } from '../services/srsEngine';
import { getAdaptiveSessionPlan } from '../services/yubaoBrain';
import { escapeHtml } from '../utils/html';

export async function renderAiTutorScreen(root: HTMLElement, forcedLang?: ActiveLanguage): Promise<() => void> {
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

  let micNotice = '';
  let micNoticeIsErr = false;
  let micPermissionDenied = false;
  let testingMic = false;
  let micAbort: AbortController | null = null;
  let micStop: AbortController | null = null;
  const hasAsr = Boolean(getSpeechRecognitionCtor());

  const render = () => {
    body.innerHTML = `
      <section class="clay-card" style="padding:26px;max-width:680px;margin:0 auto;">
        <div style="margin-bottom:10px;">
          <span class="yw-room-pill">Gọi Thoại Trực Tiếp · Sắp Ra Mắt</span>
        </div>
        <h1 style="margin:0 0 8px;font-size:23px;font-weight:800;color:var(--ac-ink);">Gọi Thoại Thực Chiến · ${langLabel}</h1>
        <p style="margin:0 0 18px;font-size:14px;color:var(--ac-muted);line-height:1.55;">
          Yubao không dùng chatbot chữ đại trà. Tính năng <strong>Gọi Thoại Trực Tiếp</strong> sắp mở sẽ kết nối thẳng với hồ sơ <strong>Yubao Brain</strong> để chỉ dùng đúng vốn từ & cấu trúc bạn đã học — giúp bạn phản xạ nói tự nhiên mà không bị ngợp từ lạ.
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

        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
          <a href="${pathHref}" class="btn btn-comm">Học tiếp lộ trình ${langLabel} →</a>
          <a href="${radioHref}" class="btn btn-soft">Luyện Radio & Nhập vai</a>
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

  render();
  return () => {
    micStop = null;
    micAbort?.abort();
    stopLangSpeech();
  };
}
