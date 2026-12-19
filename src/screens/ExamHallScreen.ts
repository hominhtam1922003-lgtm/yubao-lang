/**
 * Phòng Thi Thực Tế Yubao (`ExamHallScreen.ts` — Đợt 5):
 * - Mô phỏng điều kiện phòng thi thật 1:1 cho Bậc 1–10 (ZH/EN/JA):
 *   + Cổng chọn Bậc (1–10) & Chế độ (Thi Luyện Tập Tier 0 vs Thi Chính Thức Tier 1–4).
 *   + Kiểm tra 4 cổng đủ điều kiện + Thông báo đồng thuận pháp lý Luật GD 2019 & TT 21/2019.
 *   + Pre-flight Check-in: Khóa họ tên, Kiểm tra loa, Kiểm tra micro (Bậc 3+), Ghép đôi Camera 2 DET (#/cam/:token) + Visual Sync Nonce (Bậc 5–10).
 *   + Kiosk Lockdown: Chặn copy/paste/cut/chuột phải, theo dõi chuyển tab 3-Strikes, watermark chìm, đồng hồ khóa từng phần,
 *     Nghe khóa tua & giới hạn số lượt (1× từ Bậc 4+, 2× Bậc 1–3), Đọc tắt 100% Pinyin từ Bậc 3+,
 *     Viết Sandbox Pinyin IME + Khung vẽ chữ viết tay tự do không nét mờ + Ẩn đoạn văn Bậc 6,
 *     Nói Prep Timer → Auto-Record Timer (MediaRecorder audio/webm & iOS audio/mp4).
 *   + Kết quả 4 kỹ năng, Điểm liêm chính, Trạng thái Máy chấm trước · Người duyệt sau (Tier 3–4),
 *     Gói phục hồi 7 ngày cho điểm yếu & liên kết tới Hồ Sơ Xác Thực (#/verify/:certId).
 */
import { renderAppShell } from '../components/AppShell';
import { renderSandboxImeHtml } from '../components/SandboxPinyinIme';
import { TEN_BAND_SYLLABUS } from '../data/nStageSyllabus';
import { resolveEffectiveAgeBand } from '../services/ageBandPolicy';
import { getAuthState } from '../services/authService';
import type { ActiveLanguage } from '../services/db';
import {
  buildDynamicExamSectionsAsync,
  checkCompanionRoomScanAsync,
  createCompanionPairTokenAsync,
  evaluateFourGateEligibility,
  getBandSpec,
  gradeWritingWithWorkerOrRubric,
  isCompanionRoomScanComplete,
  issueCredentialRecord,
  listIssuedCredentials,
  recordExamRetakeCooldown,
  resolveProctoringTierForBand,
  type ExamLengthMode,
  type ExamMode,
  type ExamProctorLog,
  type ExamSectionSpec,
  type IssuedCredentialRecord,
} from '../services/examHallEngine';
import { resolveExamPhoneticSupport } from '../services/examPhoneticPolicy';
import { speakChineseTts, speakLangText, stopLangSpeech } from '../services/langSpeech';
import { ensureProgress, ensureSettings, getAllCards } from '../services/srsEngine';
import { escapeHtml } from '../utils/html';

type ExamPhase = 'lobby' | 'preflight' | 'room' | 'result';

function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export async function renderExamHallScreen(
  root: HTMLElement,
  initialLang: ActiveLanguage = 'zh',
  initialBand = 1,
): Promise<() => void> {
  const [progress, settings, allCards] = await Promise.all([
    ensureProgress(),
    ensureSettings(),
    getAllCards().catch(() => []),
  ]);
  const auth = getAuthState();
  const activeAgeBand = resolveEffectiveAgeBand(settings);
  const isChildUnder18 = activeAgeBand === '4-6' || activeAgeBand === '7-11' || activeAgeBand === '12+';

  const body = renderAppShell({ root, lang: initialLang, progress, settings });

  let lang: ActiveLanguage = initialLang;
  let selectedBand = Math.max(1, Math.min(10, Math.round(initialBand || 1)));
  let mode: ExamMode = 'official';
  let lengthMode: ExamLengthMode = 'full';
  let phase: ExamPhase = 'lobby';
  let writingFeedbackVi = '';

  // Pre-flight state
  let holderName = (auth.kind === 'signed-in' ? auth.user.displayName : '') || settings.learnerName || '';
  let legalConsent = false;
  let speakerPassed = false;
  let speakerCodeExpected = '48';
  let speakerCodeInput = '';
  let micPassed = false;
  let pairInfo: { token: string; nonce: string } | null = null;
  let preflightErr = '';

  // Active exam room state
  let sections: ExamSectionSpec[] = [];
  let sectionIdx = 0;
  let sectionRemainSec = 0;
  let roomTimerId: number | null = null;
  let strikes = 0;
  let downgradedToPractice = false;
  let proctorLogs: ExamProctorLog[] = [];
  let playsUsed: Record<string, number> = {};
  let mcqAnswers: Record<string, number> = {};
  let flaggedItems = new Set<string>();
  let phoneticShownItems = new Set<string>();
  let essayTexts: Record<string, string> = {};
  let imeBuffers: Record<string, string> = {};
  let keystrokeIntervals: number[] = [];
  let lastKeystrokeTs = 0;
  let handwritingStrokes: Record<string, number> = {};
  let summaryPassageHidden: Record<string, boolean> = {};
  let speakStates: Record<string, { stage: 'idle' | 'prep' | 'recording' | 'done'; remainSec: number; durationRecordedSec: number }> = {};
  let speakTimerId: number | null = null;
  let activeRecorder: MediaRecorder | null = null;
  let activeMicStream: MediaStream | null = null;

  // Result state
  let resultScores = { listening: 0, reading: 0, writing: 0, speaking: 0, totalPct: 0 };
  let resultIntegrity = 100;
  let resultPassed = false;
  let resultWeakTags: string[] = [];
  let issuedCert: IssuedCredentialRecord | null = null;
  let resultSummaryNote = '';

  const stopSpeakEngine = () => {
    if (speakTimerId !== null) {
      window.clearInterval(speakTimerId);
      speakTimerId = null;
    }
    if (activeRecorder && activeRecorder.state !== 'inactive') {
      try {
        activeRecorder.stop();
      } catch {
        // ignore
      }
    }
    activeRecorder = null;
    if (activeMicStream) {
      activeMicStream.getTracks().forEach((t) => t.stop());
      activeMicStream = null;
    }
  };

  const stopRoomTimer = () => {
    if (roomTimerId !== null) {
      window.clearInterval(roomTimerId);
      roomTimerId = null;
    }
  };

  const pushLog = (type: ExamProctorLog['type'], detail: string) => {
    proctorLogs.push({ ts: Date.now(), type, detail });
  };

  // Kiosk listeners active ONLY during `phase === 'room'`
  const onVisibilityOrBlur = () => {
    if (phase !== 'room') return;
    if (document.visibilityState === 'hidden' || !document.hasFocus()) {
      strikes += 1;
      pushLog('tab-blur', `Rời cửa sổ thi lần ${strikes}`);
      if (strikes >= 3 && mode === 'official' && !downgradedToPractice) {
        downgradedToPractice = true;
      }
      render();
    }
  };

  const onCopyPasteGuard = (ev: Event) => {
    if (phase !== 'room') return;
    ev.preventDefault();
    pushLog(ev.type === 'contextmenu' ? 'right-click-blocked' : 'paste-blocked', `Chặn thao tác ${ev.type}`);
  };

  document.addEventListener('visibilitychange', onVisibilityOrBlur);
  window.addEventListener('blur', onVisibilityOrBlur);
  document.addEventListener('copy', onCopyPasteGuard);
  document.addEventListener('cut', onCopyPasteGuard);
  document.addEventListener('paste', onCopyPasteGuard);
  document.addEventListener('contextmenu', onCopyPasteGuard);

  const playListeningPrompt = (text: string) => {
    stopLangSpeech();
    if (lang === 'zh') {
      void speakChineseTts(text, 0.96);
    } else {
      void speakLangText(lang, text, 0.96);
    }
  };

  const beginExamRoom = async () => {
    sections = await buildDynamicExamSectionsAsync(lang, selectedBand, lengthMode);
    sectionIdx = 0;
    sectionRemainSec = sections[0]?.durationSec ?? 300;
    strikes = 0;
    downgradedToPractice = false;
    proctorLogs = [];
    playsUsed = {};
    mcqAnswers = {};
    flaggedItems.clear();
    essayTexts = {};
    imeBuffers = {};
    keystrokeIntervals = [];
    lastKeystrokeTs = 0;
    handwritingStrokes = {};
    summaryPassageHidden = {};
    speakStates = {};
    phase = 'room';

    stopRoomTimer();
    roomTimerId = window.setInterval(() => {
      if (phase !== 'room') {
        stopRoomTimer();
        return;
      }
      sectionRemainSec -= 1;
      const clockEl = body.querySelector<HTMLElement>('[data-exam-clock]');
      if (clockEl) clockEl.textContent = formatClock(sectionRemainSec);
      if (sectionRemainSec <= 0) {
        advanceOrSubmitSection();
      }
    }, 1000);
    render();
  };

  const computeAndFinishExam = async () => {
    stopRoomTimer();
    stopSpeakEngine();
    stopLangSpeech();

    const weakSet = new Set<string>();
    writingFeedbackVi = '';
    const scoreOfSection = async (secId: ExamSectionSpec['id']): Promise<number> => {
      const sec = sections.find((s) => s.id === secId);
      if (!sec || sec.items.length === 0) return 100;
      let earned = 0;
      for (const item of sec.items) {
        if (item.kind === 'mcq') {
          if (mcqAnswers[item.id] === item.correctIndex) {
            earned += 100;
          } else if (item.grammarTag) {
            weakSet.add(item.grammarTag);
          }
        } else if (item.kind === 'handwriting') {
          const strokes = handwritingStrokes[item.id] ?? 0;
          const pts = strokes >= 4 ? 90 : strokes >= 2 ? 68 : 25;
          earned += pts;
          if (pts < 60 && item.grammarTag) weakSet.add(item.grammarTag);
        } else if (item.kind === 'essay' || item.kind === 'summary-10m') {
          const graded = await gradeWritingWithWorkerOrRubric({
            lang,
            band: selectedBand,
            promptVi: item.promptVi,
            text: essayTexts[item.id] ?? '',
            minChars: item.minChars ?? 20,
          });
          writingFeedbackVi = graded.feedbackVi;
          earned += graded.score;
          if (graded.injectionDetected) {
            strikes = Math.max(strikes, 3);
            downgradedToPractice = true;
          }
          if (graded.score < 60 && item.grammarTag) weakSet.add(item.grammarTag);
        } else if (item.kind === 'speak-prompt') {
          const st = speakStates[item.id];
          const dur = st?.durationRecordedSec ?? 0;
          const pts = dur >= 12 ? 90 : dur >= 5 ? 72 : st?.stage === 'done' ? 62 : 20;
          earned += pts;
          if (pts < 60 && item.grammarTag) weakSet.add(item.grammarTag);
        }
      }
      return Math.round(earned / sec.items.length);
    };

    const listening = await scoreOfSection('listening');
    const reading = await scoreOfSection('reading');
    const writing = sections.some((s) => s.id === 'writing') ? await scoreOfSection('writing') : reading;
    const speaking = sections.some((s) => s.id === 'speaking') ? await scoreOfSection('speaking') : listening;
    const activeSkills = [
      listening,
      reading,
      ...(sections.some((s) => s.id === 'writing') ? [writing] : []),
      ...(sections.some((s) => s.id === 'speaking') ? [speaking] : []),
    ];
    const totalPct = Math.round(activeSkills.reduce((a, b) => a + b, 0) / Math.max(1, activeSkills.length));

    // Keystroke cadence sanity
    let cadencePenalty = 0;
    if (keystrokeIntervals.length >= 12) {
      const avg = keystrokeIntervals.reduce((a, b) => a + b, 0) / keystrokeIntervals.length;
      if (avg < 25) {
        cadencePenalty = 20;
        pushLog('keystroke-anomaly', `Nhịp gõ bất thường (${Math.round(avg)}ms/phím)`);
      }
    }
    const integrity = Math.max(0, 100 - strikes * 18 - cadencePenalty);
    const minSkill = Math.min(...activeSkills);
    const passed = totalPct >= 60 && minSkill >= 50 && integrity >= 65 && !downgradedToPractice;

    resultScores = { listening, reading, writing, speaking, totalPct };
    resultIntegrity = integrity;
    resultPassed = passed;
    resultWeakTags = Array.from(weakSet);
    issuedCert = null;

    const proc = resolveProctoringTierForBand(selectedBand, mode);
    if (mode === 'official' && !downgradedToPractice) {
      if (passed) {
        issuedCert = await issueCredentialRecord({
          holderName: holderName.trim() || 'Học viên Yubao Lang',
          lang,
          band: selectedBand,
          proctoringTier: proc.tier === 0 ? 1 : proc.tier,
          scores: resultScores,
          integrityScore: integrity,
          weakTags: resultWeakTags,
        });
        resultSummaryNote =
          proc.requiresHumanReview
            ? 'Điểm tạm thời đã được AI chấm xong. Bài viết, bản ghi nói và phiên 2 Camera đã xếp hàng chờ Hội đồng Giám khảo duyệt trong 24–48 giờ làm việc.'
            : 'Hệ thống đã xác thực hoàn tất và cấp mã Hồ Sơ Năng Lực Số Open Badges 3.0 kèm chữ ký số.';
      } else {
        recordExamRetakeCooldown(lang, selectedBand, 7);
        resultSummaryNote =
          'Chưa đạt ngưỡng 60% tổng hoặc có kỹ năng dưới 50%. Hệ thống kích hoạt Gói Phục Hồi 7 Ngày cho các kỹ năng yếu trước lượt thi chính thức kế tiếp.';
      }
    } else {
      resultSummaryNote = downgradedToPractice
        ? 'Phiên thi đã tự chuyển sang chế độ Luyện tập do vượt quá 3 lần rời cửa sổ thi (3-Strikes). Điểm số chỉ dùng để tự đánh giá.'
        : 'Hoàn tất phiên Thi Luyện Tập (Tier 0). Dùng bảng phân tích bên dưới để ôn bù trước khi đăng ký phiên thi chính thức.';
    }

    phase = 'result';
    render();
  };

  const advanceOrSubmitSection = () => {
    stopSpeakEngine();
    stopLangSpeech();
    if (sectionIdx + 1 < sections.length) {
      sectionIdx += 1;
      sectionRemainSec = sections[sectionIdx].durationSec;
      render();
    } else {
      void computeAndFinishExam();
    }
  };

  const bindHandwritingCanvas = () => {
    body.querySelectorAll<HTMLCanvasElement>('canvas[data-hw-canvas]').forEach((canvas) => {
      const itemId = canvas.dataset.hwCanvas || '';
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#0F766E';
      let drawing = false;
      const getPos = (ev: PointerEvent) => {
        const rect = canvas.getBoundingClientRect();
        return {
          x: ((ev.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width,
          y: ((ev.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height,
        };
      };
      canvas.addEventListener('pointerdown', (ev) => {
        drawing = true;
        canvas.setPointerCapture(ev.pointerId);
        const p = getPos(ev);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
      });
      canvas.addEventListener('pointermove', (ev) => {
        if (!drawing) return;
        const p = getPos(ev);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      });
      const endDraw = () => {
        if (!drawing) return;
        drawing = false;
        handwritingStrokes[itemId] = (handwritingStrokes[itemId] ?? 0) + 1;
        const counter = body.querySelector<HTMLElement>(`[data-hw-strokes="${itemId}"]`);
        if (counter) counter.textContent = `${handwritingStrokes[itemId]} nét đã viết`;
      };
      canvas.addEventListener('pointerup', endDraw);
      canvas.addEventListener('pointercancel', endDraw);
    });
  };

  const renderLobby = () => {
    const spec = getBandSpec(selectedBand);
    const proc = resolveProctoringTierForBand(selectedBand, mode);
    const gates = evaluateFourGateEligibility({
      lang,
      band: selectedBand,
      mode,
      isSignedIn: auth.kind === 'signed-in',
      allCards,
      isChildUnder18,
    });
    const recentCerts = listIssuedCredentials().slice(0, 4);

    return `
      <section class="clay-card" style="padding:20px 22px;margin-bottom:16px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
          <div>
            <div style="font-size:11.5px;font-weight:800;color:var(--ac-brand-text);text-transform:uppercase;letter-spacing:0.04em;">Phòng Thi Thực Tế 1:1 · Kiosk Lockdown &amp; 2 Camera DET</div>
            <h1 style="margin:4px 0 6px;font-size:22px;font-weight:900;color:var(--ac-ink);">Phòng Thi Thực Tế Yubao (Bậc 1–10)</h1>
            <p style="margin:0;font-size:13.5px;color:var(--ac-muted);max-width:700px;line-height:1.5;">
              Đề thi 4 kỹ năng khóa đồng hồ từng phần, tắt Pinyin từ Bậc 3+, bộ gõ Sandbox IME chống dán văn bản, viết tay tự do không nét mờ và giám sát 2 Camera DET + Hội đồng người chấm từ Bậc 5+.
            </p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <a href="#/mastery-path" class="btn btn-sm btn-soft">← Lộ trình 10 Bậc</a>
            <a href="#/path" class="btn btn-sm btn-soft">Lộ trình học</a>
          </div>
        </div>
      </section>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:14px;margin-bottom:16px;">
        <section class="clay-card" style="padding:18px 20px;">
          <h2 style="margin:0 0 10px;font-size:16px;font-weight:800;color:var(--ac-ink);">1. Chọn ngôn ngữ, bậc thi &amp; chế độ</h2>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px;">
            ${(['zh', 'en', 'ja'] as const)
              .map(
                (l) => `
              <button type="button" class="btn btn-sm ${lang === l ? 'btn-comm' : 'btn-soft'}" data-exam-lang="${l}">
                ${l === 'zh' ? 'Tiếng Trung' : l === 'en' ? 'Tiếng Anh' : 'Tiếng Nhật'}
              </button>`,
              )
              .join('')}
          </div>

          <div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;margin-bottom:12px;">
            ${TEN_BAND_SYLLABUS.map(
              (b) => `
              <button type="button" class="btn btn-sm ${selectedBand === b.band ? 'btn-comm' : 'btn-soft'}" data-exam-band="${b.band}" style="min-height:36px;padding:6px 4px;font-size:12.5px;">
                Bậc ${b.band}
              </button>`,
            ).join('')}
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <button type="button" class="clay-card" data-exam-mode="practice" style="padding:11px 12px;text-align:left;cursor:pointer;border:1.5px solid ${mode === 'practice' ? 'var(--ac-brand)' : 'var(--ac-border)'};background:${mode === 'practice' ? 'var(--ac-brand-soft)' : 'var(--ac-surface)'};">
              <div style="font-size:13px;font-weight:800;color:var(--ac-ink);">Thi Luyện Tập (Tier 0)</div>
              <div style="font-size:11.5px;color:var(--ac-muted);margin-top:2px;">0 Camera · Không khóa lại · Chấm AI ngay · Bậc 1–2 có phiên âm bấm hiện</div>
            </button>
            <button type="button" class="clay-card" data-exam-mode="official" style="padding:11px 12px;text-align:left;cursor:pointer;border:1.5px solid ${mode === 'official' ? 'var(--ac-brand)' : 'var(--ac-border)'};background:${mode === 'official' ? 'var(--ac-brand-soft)' : 'var(--ac-surface)'};">
              <div style="font-size:13px;font-weight:800;color:var(--ac-ink);">Thi Chính Thức (Cấp Hồ Sơ)</div>
              <div style="font-size:11.5px;color:var(--ac-muted);margin-top:2px;">Tier ${spec.proctoringTier} · Open Badges 3.0 · Ký số · Tắt hẳn phiên âm như thi thật</div>
            </button>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;">
            <button type="button" class="btn btn-sm ${lengthMode === 'full' ? 'btn-comm' : 'btn-soft'}" data-exam-length="full">Đề Đầy Đủ 30+ câu (Từ kho 11.533 từ)</button>
            <button type="button" class="btn btn-sm ${lengthMode === 'quick' ? 'btn-comm' : 'btn-soft'}" data-exam-length="quick">Đề Nhanh (8–10 câu · 15p)</button>
          </div>
        </section>

        <section class="clay-card" style="padding:18px 20px;">
          <h2 style="margin:0 0 8px;font-size:16px;font-weight:800;color:var(--ac-ink);">2. Quy chế Bậc ${spec.band}/10 · ${escapeHtml(spec.titleVi)}</h2>
          <div style="padding:10px 12px;border-radius:11px;background:var(--ac-brand-soft);border:1px solid var(--ac-border);font-size:12.5px;color:var(--ac-ink);font-weight:700;margin-bottom:10px;">
            ${escapeHtml(proc.labelVi)}
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:12px;color:var(--ac-ink-2);margin-bottom:10px;">
            <div style="padding:7px 9px;border-radius:9px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);"><strong>Thời lượng chuẩn:</strong> ${spec.examDurationMin} phút</div>
            <div style="padding:7px 9px;border-radius:9px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);"><strong>Nghe:</strong> ${spec.listeningPlays} lượt · ${escapeHtml(spec.listeningCpm)}</div>
            <div style="padding:7px 9px;border-radius:9px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);"><strong>Viết tay:</strong> ${spec.handwritingQuota} chữ (0 nét mờ)</div>
            <div style="padding:7px 9px;border-radius:9px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);"><strong>Khẩu ngữ:</strong> ${spec.band >= 3 ? 'Bắt buộc ghi âm' : 'Chưa bắt buộc'}</div>
          </div>

          <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:12px;">
            ${gates.gates
              .map(
                (g) => `
              <div style="display:flex;align-items:flex-start;gap:8px;font-size:12px;padding:6px 9px;border-radius:9px;background:${g.ok ? 'var(--ac-surface-soft)' : 'var(--ac-err-soft)'};border:1px solid var(--ac-border);">
                <span style="font-weight:900;color:${g.ok ? 'var(--ac-brand-text)' : 'var(--ac-err)'};">${g.ok ? '✓' : '✕'}</span>
                <div>
                  <strong style="color:var(--ac-ink);">${escapeHtml(g.labelVi)}</strong>
                  <div style="color:var(--ac-muted);">${escapeHtml(g.detailVi)}</div>
                </div>
              </div>`,
              )
              .join('')}
          </div>

          <button type="button" class="btn btn-comm" data-exam-go-preflight ${!gates.eligible ? 'disabled' : ''} style="width:100%;">
            ${gates.eligible ? 'Vào bước Kiểm tra Thiết bị (Pre-flight) →' : 'Chưa đủ điều kiện mở ca thi chính thức'}
          </button>
        </section>
      </div>

      ${
        recentCerts.length > 0
          ? `<section class="clay-card" style="padding:16px 20px;">
              <h2 style="margin:0 0 10px;font-size:15px;font-weight:800;color:var(--ac-ink);">Hồ Sơ Xác Thực Đã Cấp Gần Đây</h2>
              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:10px;">
                ${recentCerts
                  .map(
                    (c) => `
                  <a href="#/verify/${encodeURIComponent(c.certId)}" class="clay-card" style="padding:12px 14px;text-decoration:none;display:block;border:1px solid var(--ac-border);">
                    <div style="font-size:11.5px;font-weight:800;color:var(--ac-brand-text);">${escapeHtml(c.certId)} · Tier ${c.proctoringTier}</div>
                    <div style="font-size:14px;font-weight:800;color:var(--ac-ink);margin:3px 0;">Bậc ${c.band}/10 (${escapeHtml(c.grade)}) · ${c.scores.totalPct}%</div>
                    <div style="font-size:11.5px;color:var(--ac-muted);">${escapeHtml(c.holderName)} · Mở Hồ Sơ Xác Thực →</div>
                  </a>`,
                  )
                  .join('')}
              </div>
            </section>`
          : ''
      }
    `;
  };

  const renderPreflight = () => {
    const proc = resolveProctoringTierForBand(selectedBand, mode);
    if (proc.requiresDualCamera && !pairInfo) {
      void createCompanionPairTokenAsync(selectedBand).then((res) => {
        pairInfo = res;
        if (phase === 'preflight') render();
      });
    }
    const cam2Done = pairInfo ? isCompanionRoomScanComplete(pairInfo.token) : false;
    const needsMic = selectedBand >= 3;

    return `
      <section class="clay-card" style="padding:20px 22px;max-width:760px;margin:0 auto;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
          <div>
            <div style="font-size:11.5px;font-weight:800;color:var(--ac-brand-text);text-transform:uppercase;">Bước Kiểm Tra Trước Khi Vào Phòng Thi</div>
            <h1 style="margin:3px 0 0;font-size:20px;font-weight:900;color:var(--ac-ink);">Pre-flight Check-in · Bậc ${selectedBand}/10 (${mode === 'official' ? `Tier ${proc.tier}` : 'Luyện tập'})</h1>
          </div>
          <button type="button" class="btn btn-sm btn-soft" data-preflight-back>← Chọn lại bậc</button>
        </div>

        <div style="display:flex;flex-direction:column;gap:12px;">
          <div style="padding:12px 14px;border-radius:12px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);">
            <label style="display:block;font-size:12.5px;font-weight:800;color:var(--ac-ink);margin-bottom:6px;">1. Họ và tên in trên Hồ Sơ Năng Lực Số (khóa vĩnh viễn sau khi cấp):</label>
            <input type="text" data-preflight-name value="${escapeHtml(holderName)}" placeholder="Nguyễn Văn A" style="width:100%;box-sizing:border-box;padding:9px 12px;border-radius:10px;border:1px solid var(--ac-border-strong);background:var(--ac-surface);color:var(--ac-ink);font-size:14px;font-weight:700;" />
          </div>

          <div style="padding:12px 14px;border-radius:12px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);">
            <div style="font-size:12.5px;font-weight:800;color:var(--ac-ink);margin-bottom:6px;">2. Kiểm tra Loa (Bắt buộc trước phần Nghe 1 lượt):</div>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm btn-soft" data-preflight-test-speaker>Phát mã 2 số kiểm tra loa</button>
              <input type="text" data-preflight-speaker-code value="${escapeHtml(speakerCodeInput)}" placeholder="Nhập 2 số nghe được (48)" style="width:185px;padding:7px 10px;border-radius:9px;border:1px solid var(--ac-border-strong);background:var(--ac-surface);color:var(--ac-ink);font-size:13px;" />
              <span style="font-size:12px;font-weight:800;color:${speakerPassed ? 'var(--ac-brand-text)' : 'var(--ac-muted)'};">${speakerPassed ? '✓ Loa đạt chuẩn' : 'Chưa xác nhận'}</span>
            </div>
          </div>

          ${
            needsMic
              ? `<div style="padding:12px 14px;border-radius:12px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);">
                  <div style="font-size:12.5px;font-weight:800;color:var(--ac-ink);margin-bottom:6px;">3. Kiểm tra Micro (Bắt buộc cho phần Nói Bậc ${selectedBand}):</div>
                  <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                    <button type="button" class="btn btn-sm btn-soft" data-preflight-test-mic>Thử cấp quyền Micro</button>
                    <span style="font-size:12px;font-weight:800;color:${micPassed ? 'var(--ac-brand-text)' : 'var(--ac-muted)'};">${micPassed ? '✓ Micro sẵn sàng' : 'Chưa kiểm tra (có thể xác nhận dự phòng nếu máy không có mic)'}</span>
                    ${!micPassed ? `<button type="button" class="btn btn-sm btn-soft" data-preflight-mic-fallback>Xác nhận micro thiết bị</button>` : ''}
                  </div>
                </div>`
              : ''
          }

          ${
            proc.requiresDualCamera && pairInfo
              ? `<div style="padding:14px 16px;border-radius:12px;background:var(--ac-warn-soft);border:1.5px solid var(--ac-border-strong);">
                  <div style="font-size:13px;font-weight:900;color:var(--ac-ink);margin-bottom:4px;">4. Giám sát 2 Camera DET &amp; Quét phòng 360° (Bắt buộc Bậc 5–10)</div>
                  <div style="font-size:12.5px;color:var(--ac-ink-2);line-height:1.5;margin-bottom:8px;">
                    Dùng điện thoại mở trang Camera 2 để quét 360° bàn thi + 2 tai và đặt nghiêng 45–60° góc chéo bên cạnh màn hình. Mã đồng bộ trực quan (Visual Sync Nonce):
                    <strong style="padding:2px 8px;border-radius:6px;background:var(--ac-surface);color:var(--ac-brand-text);letter-spacing:0.08em;">${escapeHtml(pairInfo.nonce)}</strong>
                  </div>
                  <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                    <a href="#/cam/${encodeURIComponent(pairInfo.token)}" target="_blank" rel="noopener" class="btn btn-sm btn-comm">Mở trang Camera 2 (#/cam/${escapeHtml(pairInfo.token)}) ↗</a>
                    <button type="button" class="btn btn-sm btn-soft" data-preflight-recheck-cam2>Kiểm tra lại trạng thái quét phòng</button>
                    <span style="font-size:12px;font-weight:800;color:${cam2Done ? 'var(--ac-brand-text)' : 'var(--ac-err)'};">${cam2Done ? '✓ Đã hoàn tất quét phòng 360°' : 'Chưa hoàn tất quét Camera 2'}</span>
                  </div>
                </div>`
              : ''
          }

          <label style="display:flex;gap:10px;align-items:flex-start;padding:12px 14px;border-radius:12px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);cursor:pointer;font-size:12.5px;color:var(--ac-ink-2);line-height:1.5;">
            <input type="checkbox" data-preflight-consent ${legalConsent ? 'checked' : ''} style="margin-top:3px;" />
            <span>
              Tôi xác nhận tuân thủ quy chế phòng thi Kiosk (không chuyển tab, không sao chép/dán, không dùng phần mềm hỗ trợ) và hiểu rõ Giấy Xác Thực Năng Lực do Yubao Lang cấp là xác nhận kết quả tự đánh giá độc lập, <strong>không thay thế văn bằng/chứng chỉ nhà nước</strong> theo Luật Giáo dục 2019 &amp; Thông tư 21/2019/TT-BGDĐT.
            </span>
          </label>

          ${
            preflightErr
              ? `<div style="padding:10px 12px;border-radius:10px;background:var(--ac-err-soft);color:var(--ac-err);font-size:12.5px;font-weight:700;">${escapeHtml(preflightErr)}</div>`
              : ''
          }

          <button type="button" class="btn btn-comm" data-preflight-start style="width:100%;min-height:44px;">
            Bắt đầu ca thi khóa đồng hồ →
          </button>
        </div>
      </section>
    `;
  };

  const renderExamRoom = () => {
    const sec = sections[sectionIdx];
    if (!sec) return '';
    const wmText = `${holderName || 'YUBAO'} · Bậc ${selectedBand} · ${new Date().toISOString().slice(0, 16)}`;

    return `
      <div class="yc-exam-kiosk" data-exam-kiosk="1" style="position:relative;max-width:100%;overflow-x:hidden;">
        <div aria-hidden="true" style="position:fixed;inset:0;pointer-events:none;opacity:0.04;display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:900;transform:rotate(-24deg);z-index:2;color:var(--ac-ink);user-select:none;">
          ${escapeHtml(wmText)}
        </div>

        <section class="clay-card" style="padding:14px 18px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;position:sticky;top:8px;z-index:5;">
          <div>
            <div style="font-size:11.5px;font-weight:800;color:var(--ac-brand-text);">Phần ${sectionIdx + 1}/${sections.length} · Bậc ${selectedBand}/10 · ${downgradedToPractice ? 'ĐÃ HẠ XUỐNG LUYỆN TẬP (3-STRIKES)' : mode === 'official' ? 'CA THI CHÍNH THỨC' : 'THI LUYỆN TẬP'}</div>
            <div style="font-size:16px;font-weight:900;color:var(--ac-ink);">${escapeHtml(sec.titleVi)}</div>
            <div data-exam-phonetic-note style="font-size:12px;font-weight:700;color:var(--ac-muted);margin-top:2px;">${escapeHtml(resolveExamPhoneticSupport({ lang, band: selectedBand, mode, downgradedToPractice }).modeNoteVi)}</div>
          </div>
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <span style="padding:5px 11px;border-radius:999px;background:${strikes > 0 ? 'var(--ac-err-soft)' : 'var(--ac-surface-soft)'};color:${strikes > 0 ? 'var(--ac-err)' : 'var(--ac-muted)'};font-size:12px;font-weight:800;">
              Cảnh báo tab: ${strikes}/3
            </span>
            <span data-exam-clock style="padding:6px 14px;border-radius:10px;background:var(--ac-brand-soft);color:var(--ac-brand-text);font-size:16px;font-weight:900;font-variant-numeric:tabular-nums;">
              ${formatClock(sectionRemainSec)}
            </span>
            <button type="button" class="btn btn-sm btn-comm" data-exam-next-section>
              ${sectionIdx + 1 < sections.length ? 'Nộp phần này & sang phần tiếp →' : 'Nộp bài & Chấm điểm →'}
            </button>
          </div>
        </section>

        <div style="display:flex;flex-direction:column;gap:14px;">
          ${sec.items
            .map((item, idx) => {
              const isFlagged = flaggedItems.has(item.id);
              if (item.kind === 'mcq') {
                const used = playsUsed[item.id] ?? 0;
                const maxP = sec.maxPlays ?? 2;
                const canPlay = used < maxP;
                return `
                  <article class="clay-card" style="padding:16px 18px;border:1px solid ${isFlagged ? 'var(--ac-warn)' : 'var(--ac-border)'};">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
                      <strong style="font-size:14px;color:var(--ac-ink);">Câu ${idx + 1}. ${escapeHtml(item.promptVi)}</strong>
                      <button type="button" class="btn btn-sm ${isFlagged ? 'btn-comm' : 'btn-soft'}" data-exam-flag="${escapeHtml(item.id)}" style="padding:3px 9px;min-height:28px;font-size:11.5px;">
                        ${isFlagged ? 'Đã cắm cờ' : 'Cắm cờ xem lại'}
                      </button>
                    </div>
                    ${
                      item.audioText
                        ? `<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 12px;border-radius:11px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);margin-bottom:10px;">
                            <button type="button" class="btn btn-sm btn-comm" data-exam-play-audio="${escapeHtml(item.id)}" ${!canPlay ? 'disabled' : ''}>
                              ${canPlay ? `Phát âm thanh (${used}/${maxP} lượt · Khóa tua)` : `Đã hết ${maxP}/${maxP} lượt nghe`}
                            </button>
                            <span style="font-size:12px;color:var(--ac-muted);">Không hỗ trợ tua ngược hay tạm dừng theo quy chế phòng thi.</span>
                          </div>`
                        : ''
                    }
                    ${
                      item.passageZh
                        ? (() => {
                            const phonetic = resolveExamPhoneticSupport({ lang, band: selectedBand, mode, downgradedToPractice });
                            const shown = phonetic.allowed && phoneticShownItems.has(item.id);
                            return `<div style="padding:12px 14px;border-radius:11px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);margin-bottom:10px;">
                            <div style="font-size:17px;line-height:1.7;color:var(--ac-ink);user-select:none;">${escapeHtml(item.passageZh)}</div>
                            ${
                              phonetic.allowed && item.passagePhonetic
                                ? `<button type="button" class="btn btn-sm ${shown ? 'btn-comm' : 'btn-soft'}" data-exam-toggle-phonetic="${escapeHtml(item.id)}" aria-pressed="${shown ? 'true' : 'false'}" style="margin-top:8px;padding:3px 10px;min-height:28px;font-size:12px;">${phonetic.labelVi}: ${shown ? 'Đang hiện — bấm để ẩn' : 'Bấm để hiện'}</button>
                                   ${shown ? `<div data-exam-passage-phonetic style="margin-top:8px;font-size:14.5px;line-height:1.65;color:var(--ac-brand-text);font-weight:600;">${escapeHtml(item.passagePhonetic)}</div>` : ''}`
                                : ''
                            }
                          </div>`;
                          })()
                        : ''
                    }
                    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:8px;">
                      ${(item.options ?? [])
                        .map((opt, oi) => {
                          const picked = mcqAnswers[item.id] === oi;
                          return `
                            <button type="button" class="clay-card" data-exam-mcq="${escapeHtml(item.id)}|${oi}" style="padding:11px 13px;text-align:left;cursor:pointer;border:1.5px solid ${picked ? 'var(--ac-brand)' : 'var(--ac-border)'};background:${picked ? 'var(--ac-brand-soft)' : 'var(--ac-surface)'};color:var(--ac-ink);font-size:13.5px;font-weight:${picked ? '800' : '600'};">
                              <strong>${String.fromCharCode(65 + oi)}.</strong> ${escapeHtml(opt)}
                            </button>`;
                        })
                        .join('')}
                    </div>
                  </article>
                `;
              }

              if (item.kind === 'handwriting') {
                const strokes = handwritingStrokes[item.id] ?? 0;
                return `
                  <article class="clay-card" style="padding:16px 18px;">
                    <div style="font-size:14px;font-weight:800;color:var(--ac-ink);margin-bottom:6px;">Câu ${idx + 1}. ${escapeHtml(item.promptVi)}</div>
                    <div style="display:flex;gap:16px;align-items:flex-start;flex-wrap:wrap;">
                      <div>
                        <canvas data-hw-canvas="${escapeHtml(item.id)}" width="240" height="240" style="width:220px;height:220px;border-radius:12px;border:1.5px dashed var(--ac-border-strong);background:var(--ac-surface-soft);touch-action:none;cursor:crosshair;"></canvas>
                        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px;">
                          <span data-hw-strokes="${escapeHtml(item.id)}" style="font-size:12px;font-weight:700;color:var(--ac-brand-text);">${strokes} nét đã viết</span>
                          <button type="button" class="btn btn-sm btn-soft" data-hw-clear="${escapeHtml(item.id)}">Xóa bảng</button>
                        </div>
                      </div>
                      <div style="flex:1;min-width:200px;font-size:13px;color:var(--ac-muted);line-height:1.55;">
                        <div>Yêu cầu viết tự do chữ mục tiêu: <strong style="font-size:24px;color:var(--ac-ink);">${escapeHtml(item.targetChar ?? '学')}</strong></div>
                        <p style="margin:6px 0 0;">Khung vẽ cố tình tắt hoàn toàn nét mờ dẫn đường (No-Outline Mode) để kiểm định khả năng viết tay thực thụ theo định mức chữ viết của Bậc ${selectedBand}.</p>
                      </div>
                    </div>
                  </article>
                `;
              }

              if (item.kind === 'essay' || item.kind === 'summary-10m') {
                const hidden = summaryPassageHidden[item.id] === true;
                return `
                  <article class="clay-card" style="padding:16px 18px;">
                    <div style="font-size:14px;font-weight:800;color:var(--ac-ink);margin-bottom:8px;">Câu ${idx + 1}. ${escapeHtml(item.promptVi)}</div>
                    ${
                      item.passageZh
                        ? `<div style="margin-bottom:10px;padding:12px 14px;border-radius:11px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);">
                            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                              <span style="font-size:12px;font-weight:800;color:var(--ac-brand-text);">${hidden ? 'Đã ẩn đoạn văn gốc — Bắt đầu tóm tắt từ trí nhớ' : 'Đoạn văn gốc (Đọc kỹ rồi bấm Ẩn để bắt đầu viết tóm tắt)'}</span>
                              <button type="button" class="btn btn-sm btn-soft" data-toggle-summary-hide="${escapeHtml(item.id)}">${hidden ? 'Mở lại (chỉ luyện tập)' : 'Ẩn đoạn gốc & Viết ngay'}</button>
                            </div>
                            ${!hidden ? `<div style="font-size:16px;line-height:1.7;color:var(--ac-ink);user-select:none;">${escapeHtml(item.passageZh)}</div>` : ''}
                          </div>`
                        : ''
                    }
                    ${renderSandboxImeHtml({
                      inputId: item.id,
                      value: essayTexts[item.id] ?? '',
                      pinyinBuffer: imeBuffers[item.id] ?? '',
                      minChars: item.minChars ?? 25,
                    })}
                  </article>
                `;
              }

              // Speaking prompt
              const st = speakStates[item.id] ?? { stage: 'idle', remainSec: item.prepSec ?? 20, durationRecordedSec: 0 };
              return `
                <article class="clay-card" style="padding:16px 18px;">
                  <div style="font-size:14px;font-weight:800;color:var(--ac-ink);margin-bottom:8px;">Câu ${idx + 1}. ${escapeHtml(item.promptVi)}</div>
                  <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:12px 14px;border-radius:11px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);">
                    <button type="button" class="btn btn-sm btn-comm" data-speak-start="${escapeHtml(item.id)}" ${st.stage === 'prep' || st.stage === 'recording' ? 'disabled' : ''}>
                      ${st.stage === 'idle' ? `Bắt đầu đếm chuẩn bị (${item.prepSec ?? 20}s) → Tự ghi âm` : st.stage === 'prep' ? `Đang chuẩn bị: ${st.remainSec}s` : st.stage === 'recording' ? `Đang ghi âm: ${st.remainSec}s` : `Đã ghi âm xong (${st.durationRecordedSec}s) · Thu lại`}
                    </button>
                    ${
                      st.stage === 'recording'
                        ? `<button type="button" class="btn btn-sm btn-soft" data-speak-stop="${escapeHtml(item.id)}">Dừng &amp; lưu câu trả lời</button>`
                        : ''
                    }
                    <span style="font-size:12px;color:var(--ac-muted);">Hỗ trợ cả Chrome/Android (audio/webm) &amp; iOS Safari (audio/mp4).</span>
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>
      </div>
    `;
  };

  const renderResult = () => {
    const weakLabelMap: Record<string, string> = {
      'hoi-duong': 'Nghe hiểu chỉ đường & phương hướng',
      'lien-tu-suiran-danshi': 'Cấu trúc liên từ nhượng bộ (虽然…但是…)',
      'erhua-yidianr': 'Âm cuốn lưỡi Erhua (一点儿)',
      'cau-truc-buguo': 'Ngữ điệu chuyển ý (不过)',
      'thoi-gian-dia-diem': 'Bắt mốc thời gian & địa điểm nhanh',
      'doc-hieu-y-chinh': 'Đọc lướt tìm ý chính không cần Pinyin',
      'sua-cau-benh-bingju': 'Phát hiện câu bệnh ngữ pháp (病句)',
      'dien-tu-ngu-canh': 'Chọn từ đúng ngữ cảnh',
      'handwriting-quota': 'Viết tay Hán tự không nét mờ',
      'writing-production': 'Viết đoạn bằng bộ gõ Sandbox IME',
      'speaking-fluency': 'Phản xạ nói đúng nhịp Prep/Record',
    };

    return `
      <section class="clay-card" style="padding:22px 24px;max-width:780px;margin:0 auto;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:14px;">
          <div>
            <div style="font-size:11.5px;font-weight:800;color:${resultPassed ? 'var(--ac-brand-text)' : 'var(--ac-err)'};text-transform:uppercase;">
              ${resultPassed ? 'Đạt chuẩn năng lực Bậc ' + selectedBand : 'Chưa đạt ngưỡng vượt bậc · Kích hoạt Gói Phục Hồi 7 Ngày'}
            </div>
            <h1 style="margin:4px 0 4px;font-size:23px;font-weight:900;color:var(--ac-ink);">Tổng điểm: ${resultScores.totalPct}% · Độ liêm chính: ${resultIntegrity}/100</h1>
            <p style="margin:0;font-size:13px;color:var(--ac-muted);line-height:1.5;">${escapeHtml(resultSummaryNote)}</p>
            ${writingFeedbackVi ? `<p style="margin:6px 0 0;font-size:12.5px;color:var(--ac-brand-text);font-weight:700;">Nhận xét phần Viết: ${escapeHtml(writingFeedbackVi)}</p>` : ''}
          </div>
          ${
            issuedCert
              ? `<a href="#/verify/${encodeURIComponent(issuedCert.certId)}" class="btn btn-comm">Mở Hồ Sơ Xác Thực →</a>`
              : `<button type="button" class="btn btn-soft" data-result-back-lobby>Quay về sảnh Phòng Thi</button>`
          }
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin-bottom:16px;">
          <div style="padding:12px;border-radius:12px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);text-align:center;">
            <div style="font-size:11.5px;color:var(--ac-muted);font-weight:700;">NGHE</div>
            <div style="font-size:22px;font-weight:900;color:var(--ac-ink);">${resultScores.listening}%</div>
          </div>
          <div style="padding:12px;border-radius:12px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);text-align:center;">
            <div style="font-size:11.5px;color:var(--ac-muted);font-weight:700;">ĐỌC</div>
            <div style="font-size:22px;font-weight:900;color:var(--ac-ink);">${resultScores.reading}%</div>
          </div>
          <div style="padding:12px;border-radius:12px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);text-align:center;">
            <div style="font-size:11.5px;color:var(--ac-muted);font-weight:700;">VIẾT</div>
            <div style="font-size:22px;font-weight:900;color:var(--ac-ink);">${resultScores.writing}%</div>
          </div>
          <div style="padding:12px;border-radius:12px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);text-align:center;">
            <div style="font-size:11.5px;color:var(--ac-muted);font-weight:700;">NÓI</div>
            <div style="font-size:22px;font-weight:900;color:var(--ac-ink);">${resultScores.speaking}%</div>
          </div>
        </div>

        ${
          resultWeakTags.length > 0
            ? `<div style="padding:14px 16px;border-radius:12px;background:var(--ac-warn-soft);border:1px solid var(--ac-border);margin-bottom:14px;">
                <div style="font-size:13px;font-weight:800;color:var(--ac-ink);margin-bottom:6px;">Gói Phục Hồi 7 Ngày (Nhắm trúng điểm yếu từ bài thi):</div>
                <ul style="margin:0;padding-left:18px;font-size:12.5px;color:var(--ac-ink-2);line-height:1.6;">
                  ${resultWeakTags.map((t) => `<li>${escapeHtml(weakLabelMap[t] ?? t)}</li>`).join('')}
                </ul>
              </div>`
            : ''
        }

        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          ${
            issuedCert
              ? `<a href="#/verify/${encodeURIComponent(issuedCert.certId)}" class="btn btn-comm">Mở Hồ Sơ Xác Thực (${escapeHtml(issuedCert.certId)})</a>`
              : ''
          }
          <a href="#/review" class="btn btn-soft">Ôn tập SRS ngay</a>
          <button type="button" class="btn btn-soft" data-result-back-lobby>Thi bậc khác</button>
        </div>
      </section>
    `;
  };

  const render = () => {
    body.innerHTML =
      phase === 'lobby'
        ? renderLobby()
        : phase === 'preflight'
          ? renderPreflight()
          : phase === 'room'
            ? renderExamRoom()
            : renderResult();

    // Lobby handlers
    body.querySelectorAll<HTMLButtonElement>('[data-exam-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextL = btn.dataset.examLang as ActiveLanguage;
        if (nextL === 'zh' || nextL === 'en' || nextL === 'ja') {
          lang = nextL;
          render();
        }
      });
    });

    body.querySelectorAll<HTMLButtonElement>('[data-exam-band]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedBand = Number(btn.dataset.examBand) || 1;
        pairInfo = null;
        render();
      });
    });

    body.querySelectorAll<HTMLElement>('[data-exam-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        mode = btn.dataset.examMode === 'practice' ? 'practice' : 'official';
        render();
      });
    });

    body.querySelectorAll<HTMLButtonElement>('[data-exam-length]').forEach((btn) => {
      btn.addEventListener('click', () => {
        lengthMode = btn.dataset.examLength === 'quick' ? 'quick' : 'full';
        render();
      });
    });

    body.querySelector<HTMLButtonElement>('[data-exam-go-preflight]')?.addEventListener('click', () => {
      preflightErr = '';
      phase = 'preflight';
      render();
    });

    // Preflight handlers
    body.querySelector<HTMLButtonElement>('[data-preflight-back]')?.addEventListener('click', () => {
      phase = 'lobby';
      render();
    });

    body.querySelector<HTMLInputElement>('[data-preflight-name]')?.addEventListener('input', (ev) => {
      holderName = (ev.target as HTMLInputElement).value;
    });

    body.querySelector<HTMLButtonElement>('[data-preflight-test-speaker]')?.addEventListener('click', () => {
      speakerCodeExpected = '48';
      playListeningPrompt(lang === 'zh' ? '四十八' : lang === 'en' ? 'forty eight' : 'よんじゅうはち');
    });

    body.querySelector<HTMLInputElement>('[data-preflight-speaker-code]')?.addEventListener('input', (ev) => {
      speakerCodeInput = (ev.target as HTMLInputElement).value.trim();
      speakerPassed = speakerCodeInput === speakerCodeExpected;
      if (speakerPassed) render();
    });

    body.querySelector<HTMLButtonElement>('[data-preflight-test-mic]')?.addEventListener('click', async () => {
      try {
        if (navigator.mediaDevices?.getUserMedia) {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          stream.getTracks().forEach((t) => t.stop());
          micPassed = true;
          render();
        }
      } catch {
        preflightErr = 'Trình duyệt chưa cấp quyền micro — bạn có thể bấm "Xác nhận micro thiết bị" để tiếp tục.';
        render();
      }
    });

    body.querySelector<HTMLButtonElement>('[data-preflight-mic-fallback]')?.addEventListener('click', () => {
      micPassed = true;
      preflightErr = '';
      render();
    });

    body.querySelector<HTMLButtonElement>('[data-preflight-recheck-cam2]')?.addEventListener('click', async () => {
      if (pairInfo) await checkCompanionRoomScanAsync(pairInfo.token);
      render();
    });

    body.querySelector<HTMLInputElement>('[data-preflight-consent]')?.addEventListener('change', (ev) => {
      legalConsent = (ev.target as HTMLInputElement).checked;
    });

    body.querySelector<HTMLButtonElement>('[data-preflight-start]')?.addEventListener('click', async () => {
      const proc = resolveProctoringTierForBand(selectedBand, mode);
      if (mode === 'official' && holderName.trim().length < 2) {
        preflightErr = 'Vui lòng nhập đầy đủ họ và tên để ghi trên Hồ Sơ Năng Lực Số.';
        render();
        return;
      }
      if (mode === 'official' && !speakerPassed) {
        preflightErr = 'Ca thi Chính thức yêu cầu kiểm tra loa và nhập đúng 2 số nghe được (48) trước khi vào phần Nghe 1 lượt.';
        render();
        return;
      }
      if (!legalConsent) {
        preflightErr = 'Bạn cần tích xác nhận quy chế phòng thi và điều khoản pháp lý trước khi vào thi.';
        render();
        return;
      }
      if (proc.requiresDualCamera && pairInfo && !(await checkCompanionRoomScanAsync(pairInfo.token))) {
        preflightErr = 'Bậc 5–10 chế độ Chính thức yêu cầu hoàn tất quét phòng 360° trên Camera 2 (#/cam/...) trước khi mở đề.';
        render();
        return;
      }
      preflightErr = '';
      void beginExamRoom();
    });

    // Exam Room handlers
    body.querySelector<HTMLButtonElement>('[data-exam-next-section]')?.addEventListener('click', () => {
      advanceOrSubmitSection();
    });

    body.querySelectorAll<HTMLButtonElement>('[data-exam-toggle-phonetic]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.examTogglePhonetic ?? '';
        if (!id) return;
        if (phoneticShownItems.has(id)) phoneticShownItems.delete(id);
        else phoneticShownItems.add(id);
        render();
      });
    });

    body.querySelectorAll<HTMLButtonElement>('[data-exam-flag]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.examFlag || '';
        if (flaggedItems.has(id)) flaggedItems.delete(id);
        else flaggedItems.add(id);
        render();
      });
    });

    body.querySelectorAll<HTMLButtonElement>('[data-exam-play-audio]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.examPlayAudio || '';
        const sec = sections[sectionIdx];
        const item = sec?.items.find((x) => x.id === id);
        if (!item?.audioText) return;
        const maxP = sec.maxPlays ?? 2;
        const used = playsUsed[id] ?? 0;
        if (used >= maxP) return;
        playsUsed[id] = used + 1;
        playListeningPrompt(item.audioText);
        render();
      });
    });

    body.querySelectorAll<HTMLElement>('[data-exam-mcq]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [id, idxStr] = (btn.dataset.examMcq || '').split('|');
        mcqAnswers[id] = Number(idxStr);
        render();
      });
    });

    body.querySelectorAll<HTMLButtonElement>('[data-hw-clear]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.hwClear || '';
        handwritingStrokes[id] = 0;
        render();
      });
    });

    body.querySelectorAll<HTMLButtonElement>('[data-toggle-summary-hide]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.toggleSummaryHide || '';
        summaryPassageHidden[id] = !summaryPassageHidden[id];
        render();
      });
    });

    body.querySelectorAll<HTMLInputElement>('[data-ime-py-input]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const id = inp.dataset.imePyInput || '';
        imeBuffers[id] = inp.value;
        render();
        const nextInp = body.querySelector<HTMLInputElement>(`[data-ime-py-input="${id}"]`);
        if (nextInp) {
          nextInp.focus();
          nextInp.setSelectionRange(nextInp.value.length, nextInp.value.length);
        }
      });
    });

    body.querySelectorAll<HTMLButtonElement>('[data-ime-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [id, ch] = (btn.dataset.imePick || '').split('|');
        essayTexts[id] = `${essayTexts[id] ?? ''}${ch}`;
        imeBuffers[id] = '';
        render();
      });
    });

    body.querySelectorAll<HTMLTextAreaElement>('[data-exam-essay-input]').forEach((ta) => {
      ta.addEventListener('keydown', () => {
        const now = Date.now();
        if (lastKeystrokeTs > 0) keystrokeIntervals.push(now - lastKeystrokeTs);
        lastKeystrokeTs = now;
      });
      ta.addEventListener('input', () => {
        const id = ta.dataset.examEssayInput || '';
        essayTexts[id] = ta.value;
      });
    });

    body.querySelectorAll<HTMLButtonElement>('[data-speak-start]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.speakStart || '';
        const item = sections[sectionIdx]?.items.find((x) => x.id === id);
        if (!item) return;
        stopSpeakEngine();
        const prep = item.prepSec ?? 20;
        const rec = item.recordSec ?? 45;
        speakStates[id] = { stage: 'prep', remainSec: Math.min(prep, 5), durationRecordedSec: 0 };
        render();

        const startRecordingNow = async () => {
          speakStates[id] = { stage: 'recording', remainSec: rec, durationRecordedSec: 0 };
          try {
            if (navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined') {
              activeMicStream = await navigator.mediaDevices.getUserMedia({ audio: true });
              const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
                ? 'audio/webm;codecs=opus'
                : MediaRecorder.isTypeSupported('audio/mp4')
                  ? 'audio/mp4'
                  : '';
              activeRecorder = mime ? new MediaRecorder(activeMicStream, { mimeType: mime }) : new MediaRecorder(activeMicStream);
              activeRecorder.start();
            }
          } catch {
            // fallback timer-only recording state
          }
          render();
        };

        speakTimerId = window.setInterval(() => {
          const cur = speakStates[id];
          if (!cur) return;
          if (cur.stage === 'prep') {
            cur.remainSec -= 1;
            if (cur.remainSec <= 0) {
              void startRecordingNow();
            } else {
              render();
            }
          } else if (cur.stage === 'recording') {
            cur.remainSec -= 1;
            cur.durationRecordedSec += 1;
            if (cur.remainSec <= 0) {
              cur.stage = 'done';
              stopSpeakEngine();
              render();
            } else {
              render();
            }
          }
        }, 1000);
      });
    });

    body.querySelectorAll<HTMLButtonElement>('[data-speak-stop]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.speakStop || '';
        const cur = speakStates[id];
        if (cur) {
          cur.stage = 'done';
          cur.durationRecordedSec = Math.max(cur.durationRecordedSec, 6);
        }
        stopSpeakEngine();
        render();
      });
    });

    // Result handlers
    body.querySelectorAll<HTMLButtonElement>('[data-result-back-lobby]').forEach((btn) => {
      btn.addEventListener('click', () => {
        phase = 'lobby';
        render();
      });
    });

    if (phase === 'room') {
      bindHandwritingCanvas();
    }
  };

  render();

  return () => {
    stopRoomTimer();
    stopSpeakEngine();
    stopLangSpeech();
    document.removeEventListener('visibilitychange', onVisibilityOrBlur);
    window.removeEventListener('blur', onVisibilityOrBlur);
    document.removeEventListener('copy', onCopyPasteGuard);
    document.removeEventListener('cut', onCopyPasteGuard);
    document.removeEventListener('paste', onCopyPasteGuard);
    document.removeEventListener('contextmenu', onCopyPasteGuard);
  };
}
