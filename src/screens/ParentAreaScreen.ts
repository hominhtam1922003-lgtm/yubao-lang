/**
 * Khu Vực Phụ Huynh (`ParentAreaScreen.ts` — DT2-006):
 * - Luôn nằm sau Cổng phụ huynh (DT2-011): chưa vượt phép toán người lớn thì không hiển thị bảng điều khiển.
 * - Quản lý nhiều hồ sơ con độc lập (thêm / chuyển / sửa nhóm tuổi / xoá hồ sơ, 0 nhiễu chéo FSRS/tiến độ).
 * - Tổng kết tuần bản phụ huynh từ dữ kiện học có thật (0 điểm số/θ/XP xếp hạng, 0 đối thủ giả, rõ trạng thái "chưa đủ dữ kiện" khi < 2 buổi/tuần, kèm mục "Ba mẹ giúp con ôn ở nhà").
 * - Đặt giới hạn thời gian mềm theo từng hồ sơ (nối thẳng DT2-003) & khoá nội dung/track + công tắc giọng nói theo band.
 */

import { renderAppShell } from '../components/AppShell';
import { renderLangFlagSvg } from '../components/uiFlags';
import {
  clearParentGateLockState,
  generateParentGateChallenge,
  MAX_PARENT_GATE_ATTEMPTS,
  openParentGateModal,
  readParentGateLockState,
  recordParentGateWrongAttempt,
  verifyParentGateAnswer,
} from '../components/ParentGateModal';
import {
  AGE_BANDS,
  getAgeBandPolicy,
  getAllAgeBandPolicies,
  getEffectiveSessionLimitMinutes,
  isChildAgeBand,
  type AgeBand,
} from '../services/ageBandPolicy';
import type { ActiveLanguage, CurriculumTrack } from '../services/db';
import {
  buildParentHomeWorksheet,
  openPrintableWorksheetWindow,
  type ParentHomeWorksheet,
} from '../services/parentHomeWorksheet';
import {
  buildParentWeeklyReport,
  createChildProfile,
  deleteChildProfile,
  describeLockedContentForProfile,
  ensureFamilyRosterInitialized,
  MAX_CHILD_PROFILES,
  switchActiveChildProfile,
  updateChildProfileControls,
  type ParentWeeklyReport,
} from '../services/parentProfileStore';
import { ensureProgress, ensureSettings } from '../services/srsEngine';
import { escapeHtml } from '../utils/html';

const SESSION_LIMIT_PRESETS = [5, 8, 10, 15, 20, 25, 30] as const;

export async function renderParentAreaScreen(root: HTMLElement): Promise<() => void> {
  const [progress, settings] = await Promise.all([ensureProgress(), ensureSettings()]);
  const activeLang = settings.activeLang ?? 'zh';
  let body = renderAppShell({ root, lang: activeLang, progress, settings });

  // Cụm B (P0) + Wave 14/18: Luôn yêu cầu giải phép toán khi vào #/parents; dùng chung kho khoá bền qua reload của ParentGateModal
  let unlocked = false;
  let inlineChallenge = generateParentGateChallenge();
  let gateErr = '';
  let gateCooldownTimer: number | null = null;
  let selectedReportProfileId: string | null = null;
  // Cụm F: Mặc định phiếu ôn lọc theo 1 ngôn ngữ (ngôn ngữ đang học của hồ sơ) thay vì trộn cả 3 ngôn ngữ vào 1 phiếu!
  let selectedWorksheetLang: ActiveLanguage | 'all' = settings.activeLang ?? 'zh';
  let userPickedWorksheetLang = false;
  let worksheetBannerDismissed = false;
  let noticeMsg = '';
  let noticeIsErr = false;

  const isTestEnv = typeof import.meta !== 'undefined' && import.meta.env?.MODE === 'test';
  const clearGateCooldownTimer = () => {
    if (gateCooldownTimer !== null) {
      window.clearInterval(gateCooldownTimer);
      gateCooldownTimer = null;
    }
  };
  const ensureInlineCooldownTimer = () => {
    if (!readParentGateLockState().isLocked) return;
    if (gateCooldownTimer !== null) return;
    gateCooldownTimer = window.setInterval(() => {
      const st = readParentGateLockState();
      if (!st.isLocked) {
        clearGateCooldownTimer();
        gateErr = '';
      }
      if (!unlocked) renderLockedGate();
    }, 1000);
  };
  const renderLockedGate = () => {
    const lockState = readParentGateLockState();
    const isLocked = lockState.isLocked;
    const remSec = lockState.remainingSec;
    if (isLocked) ensureInlineCooldownTimer();
    body.innerHTML = `
      <section class="clay-card" data-parent-area-locked style="max-width:480px;margin:20px auto 0;padding:28px 24px;">
        <div style="font-size:12px;font-weight:800;color:var(--ac-brand-text);text-transform:uppercase;letter-spacing:0.05em;margin-bottom:4px;">Khu vực phụ huynh · Đang khoá</div>
        <h1 style="margin:0 0 8px;font-size:23px;font-weight:800;color:var(--ac-ink);">Xác minh người lớn trước khi vào</h1>
        <p style="margin:0 0 16px;font-size:14px;color:var(--ac-muted);line-height:1.55;">
          Khu vực phụ huynh chứa hồ sơ học tập, báo cáo tiến bộ tuần, giới hạn thời gian và khoá nội dung. Phụ huynh giải nhanh phép toán dưới đây để mở khoá nhé.
        </p>

        <div style="padding:16px;border-radius:14px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);text-align:center;margin-bottom:14px;">
          <div style="font-size:12px;font-weight:700;color:var(--ac-muted);margin-bottom:4px;">Tính nhanh kết quả:</div>
          <div data-pa-gate-question ${isTestEnv ? `data-pa-gate-expected="${inlineChallenge.expectedAnswer}"` : ''} style="font-size:28px;font-weight:800;color:var(--ac-ink);">
            ${escapeHtml(inlineChallenge.questionText)}
          </div>
        </div>

        <form data-pa-gate-form novalidate style="display:flex;flex-direction:column;gap:10px;">
          <input
            type="text"
            inputmode="numeric"
            autocomplete="off"
            data-pa-gate-input
            ${isLocked ? 'disabled' : ''}
            placeholder="${isLocked ? `Tạm khoá ${remSec} giây...` : 'Nhập kết quả số...'}"
            style="width:100%;box-sizing:border-box;padding:12px 14px;border-radius:12px;border:2px solid var(--ac-border-strong);background:var(--ac-surface);color:var(--ac-ink);font-size:18px;font-weight:800;text-align:center;"
          />
          ${
            isLocked
              ? `<div data-pa-gate-cooldown role="status" style="padding:9px 12px;border-radius:10px;background:var(--ac-gold-soft);border:1.5px solid var(--ac-gold);color:var(--ac-ink);font-size:12.5px;font-weight:700;">Bạn đã nhập sai ${MAX_PARENT_GATE_ATTEMPTS} lần liên tiếp — đợi <strong>${remSec} giây</strong> trước khi thử phép toán mới nhé.</div>`
              : gateErr
                ? `<div data-pa-gate-error role="alert" style="padding:9px 12px;border-radius:10px;background:var(--ac-err-soft);border:1.5px solid var(--ac-err);color:var(--ac-err-deep);font-size:12.5px;font-weight:700;">${escapeHtml(gateErr)}</div>`
                : ''
          }
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:4px;flex-wrap:wrap;">
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <a href="${activeLang === 'zh' ? '#/path' : `#/${activeLang}/path`}" class="btn btn-sm btn-soft" data-pa-locked-back-path>← Về Lộ trình</a>
              <a href="#/for-parents" class="btn btn-sm btn-soft">Dành cho phụ huynh</a>
              <a href="#/privacy" class="btn btn-sm btn-soft" data-pa-privacy-link>Chính sách riêng tư</a>
            </div>
            <button type="submit" class="btn btn-comm" data-pa-gate-submit ${isLocked ? 'disabled' : ''} style="min-width:160px;">${isLocked ? `Đợi ${remSec}s` : 'Mở Khu phụ huynh →'}</button>
          </div>
        </form>
      </section>
    `;

    body.querySelector<HTMLFormElement>('[data-pa-gate-form]')?.addEventListener('submit', (e) => {
      e.preventDefault();
      if (readParentGateLockState().isLocked) return;
      const raw = body.querySelector<HTMLInputElement>('[data-pa-gate-input]')?.value ?? '';
      const trimmed = raw.trim();
      if (!trimmed) {
        gateErr = 'Phụ huynh hãy nhập đáp án bằng số trước khi xác nhận nhé.';
        renderLockedGate();
        return;
      }
      if (!/^-?\d+$/.test(trimmed)) {
        gateErr = 'Phụ huynh hãy chỉ nhập số nguyên (không nhập chữ hoặc ký tự đặc biệt) nhé.';
        renderLockedGate();
        return;
      }
      if (verifyParentGateAnswer(inlineChallenge, trimmed)) {
        clearGateCooldownTimer();
        clearParentGateLockState();
        unlocked = true;
        gateErr = '';
        void renderDashboard();
      } else {
        let nextChallenge = generateParentGateChallenge(undefined, inlineChallenge.questionText);
        for (let tries = 0; tries < 5 && nextChallenge.questionText === inlineChallenge.questionText; tries += 1) {
          nextChallenge = generateParentGateChallenge(undefined, inlineChallenge.questionText);
        }
        inlineChallenge = nextChallenge;
        const res = recordParentGateWrongAttempt();
        if (res.triggeredLock) {
          gateErr = '';
          ensureInlineCooldownTimer();
        } else {
          gateErr = `Kết quả chưa đúng (sai ${res.wrongAttemptsCount}/${MAX_PARENT_GATE_ATTEMPTS} lần) — thử lại với phép toán mới nhé.`;
        }
        renderLockedGate();
      }
    });
  };

  const renderReportCardHtml = (report: ParentWeeklyReport, worksheet: ParentHomeWorksheet | null): string => {
    const policy = getAgeBandPolicy(report.ageBand);
    const isAdultReport = report.ageBand === 'adult';
    const wsBoxHtml = worksheet
      ? worksheetBannerDismissed
        ? `
          <div data-pa-worksheet-collapsed style="margin-top:12px;display:flex;justify-content:flex-end;">
            <button type="button" class="btn btn-sm btn-soft" data-pa-ws-reopen>Hiện lại khung Phiếu ôn in được</button>
          </div>
        `
        : `
        <div data-pa-worksheet-box data-worksheet-profile="${escapeHtml(report.profileId)}" data-worksheet-count="${worksheet.items.length}" data-worksheet-lang="${selectedWorksheetLang}" style="margin-top:12px;padding:12px 14px;border-radius:12px;background:var(--ac-surface);border:1.5px solid var(--ac-border-strong);display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
          <div style="min-width:220px;flex:1;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:5px;">
              <div style="font-size:13px;font-weight:800;color:var(--ac-ink);">Phiếu ôn ở nhà in được</div>
              <button type="button" class="btn btn-sm btn-soft" data-pa-ws-dismiss aria-label="Ẩn khung phiếu ôn" style="padding:2px 8px;font-size:11px;">✕ Ẩn</button>
            </div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:6px;" role="tablist" aria-label="Chọn ngôn ngữ cho phiếu ôn">
              ${(
                [
                  ['zh', `${renderLangFlagSvg('zh')}<span>Hoa</span>`],
                  ['en', `${renderLangFlagSvg('en')}<span>Anh</span>`],
                  ['ja', `${renderLangFlagSvg('ja')}<span>Nhật</span>`],
                  ['all', '<span>Tất cả (tách mục)</span>'],
                ] as const
              )
                .map(
                  ([lId, lLabel]) =>
                    `<button type="button" class="btn btn-sm ${selectedWorksheetLang === lId ? 'btn-comm' : 'btn-soft'}" data-pa-ws-lang="${lId}" style="padding:2px 8px;font-size:11px;">${lLabel}</button>`,
                )
                .join('')}
            </div>
            ${
              worksheet.isEmpty
                ? `<div data-pa-worksheet-empty style="font-size:12.5px;color:var(--ac-muted);">${escapeHtml(worksheet.emptyMessageVi ?? 'Chưa có từ cần ôn cho hồ sơ này.')}</div>`
                : `<div style="font-size:12.5px;color:var(--ac-ink-2);">Gồm <strong>${worksheet.items.length} từ yếu / đến hạn ôn</strong> từ bài ${isAdultReport ? 'bạn' : 'con'} đã học (Trang 1 bài luyện · Trang 2 đáp án đối chiếu).</div>
                   <div data-pa-worksheet-preview style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">
                     ${worksheet.items
                       .map(
                         (it) =>
                           `<span class="yw-room-pill" style="padding:2px 8px;font-size:11.5px;">${escapeHtml(it.term)}</span>`,
                       )
                       .join('')}
                   </div>`
            }
          </div>
          <button
            type="button"
            class="btn btn-sm ${worksheet.isEmpty ? 'btn-soft' : 'btn-comm'}"
            data-pa-print-worksheet="${escapeHtml(report.profileId)}"
            style="flex:none;"
          >
            ${worksheet.isEmpty ? 'Xem phiếu ôn (Chưa có từ cần ôn)' : `In phiếu ôn ở nhà (${worksheet.items.length} từ)`}
          </button>
        </div>
      `
      : '';
    return `
      <div data-pa-weekly-report data-report-profile="${escapeHtml(report.profileId)}" style="padding:18px;border-radius:16px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
          <div>
            <div style="font-size:12px;font-weight:800;color:${policy.badgeColor};text-transform:uppercase;">Tổng kết tuần · ${escapeHtml(report.weekWindowLabelVi)}</div>
            <h3 style="margin:2px 0 0;font-size:18px;font-weight:800;color:var(--ac-ink);">${escapeHtml(report.profileName)} (${escapeHtml(policy.shortLabelVi)})</h3>
          </div>
          <span class="yw-room-pill">${report.sessionsThisWeek} buổi trong tuần</span>
        </div>

        ${
          report.insufficientData
            ? `<div data-pa-insufficient-data style="padding:12px 14px;border-radius:12px;background:var(--ac-surface);border:1.5px solid var(--ac-border-strong);font-size:13.5px;font-weight:700;color:var(--ac-ink-2);margin-bottom:12px;">
                ${escapeHtml(report.insufficientReasonVi ?? 'Chưa đủ dữ kiện để kết luận trong tuần này.')}
              </div>`
            : ''
        }

        <div style="margin-bottom:12px;">
          <div style="font-size:13px;font-weight:800;color:var(--ac-brand-text);margin-bottom:6px;">Tiến bộ nổi bật</div>
          <ul style="margin:0;padding-left:18px;display:grid;gap:5px;font-size:13.5px;color:var(--ac-ink-2);">
            ${report.progressHighlightsVi.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}
          </ul>
        </div>

        ${
          report.supportNotes.length > 0
            ? `<div style="margin-bottom:12px;">
                <div style="font-size:13px;font-weight:800;color:var(--ac-ink);margin-bottom:6px;">${isAdultReport ? 'Điểm bạn nên chú ý ôn thêm' : 'Điểm ba mẹ có thể đồng hành thêm'}</div>
                <div style="display:grid;gap:8px;">
                  ${report.supportNotes
                    .map(
                      (n) => `
                    <div style="padding:10px 12px;border-radius:11px;background:var(--ac-surface);border:1px solid var(--ac-border);font-size:13px;color:var(--ac-ink-2);">
                      <div>${escapeHtml(n.summaryVi)}</div>
                      ${n.exampleVi ? `<div style="font-size:12.5px;font-weight:700;color:var(--ac-brand-text);margin-top:3px;">${escapeHtml(n.exampleVi)}</div>` : ''}
                    </div>
                  `,
                    )
                    .join('')}
                </div>
              </div>`
            : ''
        }

        <div data-pa-home-activities style="padding:12px 14px;border-radius:12px;background:var(--ac-brand-soft);border:1.5px solid var(--ac-brand);">
          <div style="font-size:13px;font-weight:800;color:var(--ac-brand-text);margin-bottom:6px;">${isAdultReport ? 'Gợi ý tự luyện không màn hình trong ngày' : 'Ba mẹ giúp con ôn ở nhà (không màn hình)'}</div>
          <ul style="margin:0;padding-left:18px;display:grid;gap:5px;font-size:13px;color:var(--ac-ink-2);">
            ${report.homeActivitiesVi.map((a) => `<li>${escapeHtml(a)}</li>`).join('')}
          </ul>
        </div>
        <div data-pa-three-layer-note style="margin-top:10px;padding:10px 12px;border-radius:11px;background:var(--ac-surface);border:1px solid var(--ac-border);font-size:12px;color:var(--ac-muted);line-height:1.5;">
          <strong>Lưu ý:</strong> Số bài ${isAdultReport ? 'bạn' : 'con'} hoàn thành là khối lượng đã luyện qua trong ứng dụng (tách biệt với bài kiểm tra độc lập), <strong>không phải chứng chỉ khảo thí HSK / CEFR / JLPT</strong>.
        </div>
        ${wsBoxHtml}
      </div>
    `;
  };

  const renderDashboard = async () => {
    const [freshProgress, freshSettings, roster] = await Promise.all([
      ensureProgress(),
      ensureSettings(),
      ensureFamilyRosterInitialized(),
    ]);
    const activeProfile = roster.profiles.find((p) => p.id === roster.activeProfileId);
    const preferredChildProfile =
      activeProfile && !isChildAgeBand(activeProfile.ageBand)
        ? roster.profiles.find((p) => isChildAgeBand(p.ageBand))
        : undefined;
    // Cụm K (85): Nếu tài khoản đã có hồ sơ con mà đang đứng ở hồ sơ Người lớn, Khu vực phụ huynh mặc định chọn hồ sơ con để tránh sửa nhầm hồ sơ người lớn
    const targetReportId =
      selectedReportProfileId && roster.profiles.some((p) => p.id === selectedReportProfileId)
        ? selectedReportProfileId
        : preferredChildProfile?.id ?? roster.activeProfileId ?? roster.profiles[0]?.id ?? null;
    selectedReportProfileId = targetReportId;
    const report = targetReportId ? await buildParentWeeklyReport(targetReportId) : null;
    const selectedProfile = roster.profiles.find((p) => p.id === targetReportId) ?? roster.profiles[0];
    let worksheet: ParentHomeWorksheet | null = null;
    if (selectedProfile) {
      worksheet = await buildParentHomeWorksheet({
        profileId: selectedProfile.id,
        lang: selectedWorksheetLang,
      });
      // Nếu phụ huynh chưa chủ động chọn ngôn ngữ và ngôn ngữ đang chọn trống -> tự ưu tiên ngôn ngữ đầu tiên có từ yếu (vẫn tách 1 ngôn ngữ gọn gàng)
      if (!userPickedWorksheetLang && worksheet.isEmpty && selectedWorksheetLang !== 'all') {
        for (const fallbackLang of ['zh', 'en', 'ja'] as const) {
          if (fallbackLang === selectedWorksheetLang) continue;
          const candidate = await buildParentHomeWorksheet({ profileId: selectedProfile.id, lang: fallbackLang });
          if (!candidate.isEmpty) {
            selectedWorksheetLang = fallbackLang;
            worksheet = candidate;
            break;
          }
        }
      }
    }

    const isSelectedAdult = selectedProfile?.ageBand === 'adult';
    const profileNounVi = isSelectedAdult ? 'hồ sơ học tập' : 'hồ sơ con';
    const currentLang = freshSettings.activeLang ?? 'zh';
    const currentPathHref = currentLang === 'zh' ? '#/path' : `#/${currentLang}/path`;
    // Cụm I (58) + Wave 15 (#10): Giữ nguyên ngôn ngữ trường học đang chọn trên thanh bên
    body = renderAppShell({ root, lang: currentLang, progress: freshProgress, settings: freshSettings });
    body.innerHTML = `
      <div data-parent-area-dashboard style="max-width:820px;margin:0 auto;">
        <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-bottom:18px;">
          <div>
            <span class="yw-room-pill" style="margin-bottom:6px;">Khu vực phụ huynh · Đã xác minh</span>
            <h1 style="margin:4px 0 4px;font-size:24px;font-weight:800;color:var(--ac-ink);">Hồ sơ học tập, Báo cáo tuần &amp; Kiểm soát độ tuổi</h1>
            <div style="font-size:13.5px;color:var(--ac-muted);">Mỗi hồ sơ có lịch ôn tập, từ vựng và tiến độ tách biệt hoàn toàn — không nhiễu chéo.</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <a href="#/for-parents" class="btn btn-sm btn-soft">Minh bạch & Xoá dữ liệu</a>
            <a href="#/privacy" class="btn btn-sm btn-soft" data-pa-privacy-link>Chính sách riêng tư</a>
            <a href="${currentPathHref}" class="btn btn-sm btn-comm">Về Lộ trình học</a>
          </div>
        </div>

        ${
          noticeMsg
            ? `<div data-pa-notice role="status" style="padding:11px 14px;border-radius:13px;margin-bottom:14px;font-size:13px;font-weight:700;background:${noticeIsErr ? 'var(--ac-err-soft)' : 'var(--ac-brand-soft)'};border:1.5px solid ${noticeIsErr ? 'var(--ac-err)' : 'var(--ac-brand)'};color:${noticeIsErr ? 'var(--ac-err-deep)' : 'var(--ac-brand-text)'};">${escapeHtml(noticeMsg)}</div>`
            : ''
        }

        <!-- 1. QUẢN LÝ HỒ SƠ HỌC TẬP -->
        <section class="clay-card" style="padding:20px;margin-bottom:18px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
            <h2 style="margin:0;font-size:17px;font-weight:800;color:var(--ac-ink);">1. Danh sách ${escapeHtml(profileNounVi)} trên máy (${roster.profiles.length}/${MAX_CHILD_PROFILES})</h2>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px;margin-bottom:16px;" data-pa-profiles-grid>
            ${roster.profiles
              .map((p) => {
                const isActive = roster.activeProfileId === p.id;
                const isSelected = selectedProfile?.id === p.id;
                const pol = getAgeBandPolicy(p.ageBand);
                const effLimit = getEffectiveSessionLimitMinutes({
                  ageBand: p.ageBand,
                  sessionLimitMinutes: p.sessionLimitMinutes,
                });
                return `
                  <div data-pa-profile-card="${escapeHtml(p.id)}" style="padding:14px;border-radius:14px;background:${isSelected ? 'var(--ac-brand-soft)' : 'var(--ac-bg-soft)'};border:2px solid ${isActive ? 'var(--ac-brand)' : isSelected ? 'var(--ac-border-strong)' : 'var(--ac-border)'};display:flex;flex-direction:column;gap:8px;">
                    <div style="display:flex;align-items:center;gap:10px;">
                      <span style="width:40px;height:40px;border-radius:12px;background:${p.avatarColor};color:#FFF;display:inline-flex;align-items:center;justify-content:center;font-weight:800;font-size:17px;flex:none;">${escapeHtml(p.name[0]?.toUpperCase() || 'B')}</span>
                      <div style="min-width:0;flex:1;">
                        <div style="font-size:15px;font-weight:800;color:var(--ac-ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(p.name)}</div>
                        <div style="font-size:12px;color:var(--ac-muted);font-weight:600;">${escapeHtml(pol.shortLabelVi)} · Phiên ${effLimit}p</div>
                      </div>
                    </div>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;">
                      ${
                        isActive
                          ? `<span class="yw-room-pill" style="padding:2px 8px;font-size:10.5px;">Đang học</span>`
                          : `<button type="button" class="btn btn-sm btn-comm" data-pa-switch="${escapeHtml(p.id)}" style="padding:4px 10px;font-size:11.5px;">Chuyển sang hồ sơ này</button>`
                      }
                      <button type="button" class="btn btn-sm btn-soft" data-pa-select="${escapeHtml(p.id)}" style="padding:4px 10px;font-size:11.5px;">${isSelected ? 'Đang xem' : 'Báo cáo & Cài đặt'}</button>
                      ${
                        roster.profiles.length > 1
                          ? `<button type="button" class="btn btn-sm btn-soft" data-pa-delete="${escapeHtml(p.id)}" style="padding:4px 8px;font-size:11.5px;color:var(--ac-err);">Xoá</button>`
                          : ''
                      }
                    </div>
                  </div>
                `;
              })
              .join('')}
          </div>

          ${
            roster.profiles.length < MAX_CHILD_PROFILES
              ? `<form data-pa-create-form novalidate style="padding:14px;border-radius:14px;background:var(--ac-bg-soft);border:1.5px dashed var(--ac-border-strong);display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
                  <div style="flex:1;min-width:190px;position:relative;display:flex;align-items:center;">
                    <input type="text" maxlength="40" data-pa-new-name placeholder="Tên hồ sơ mới (vd: Bé Bông)" style="width:100%;padding:9px 50px 9px 12px;border-radius:10px;border:1.5px solid var(--ac-border-strong);background:var(--ac-surface);color:var(--ac-ink);font-size:13.5px;font-weight:700;" />
                    <span data-pa-new-name-count style="position:absolute;right:10px;font-size:11px;font-weight:700;color:var(--ac-muted);pointer-events:none;">0/40</span>
                  </div>
                  <select data-pa-new-band aria-label="Nhóm tuổi hồ sơ mới" style="padding:9px 12px;border-radius:10px;border:1.5px solid var(--ac-border-strong);background:var(--ac-surface);color:var(--ac-ink);font-size:13.5px;font-weight:700;">
                    ${getAllAgeBandPolicies()
                      .map((pol) => `<option value="${pol.band}">${escapeHtml(pol.labelVi)}</option>`)
                      .join('')}
                  </select>
                  <button type="submit" class="btn btn-sm btn-comm" data-pa-create-btn>+ Thêm hồ sơ</button>
                </form>`
              : ''
          }
        </section>

        <!-- 2. BÁO CÁO TIẾN BỘ TUẦN (TỪ DỮ KIỆN HỌC THẬT) -->
        <section class="clay-card" style="padding:20px;margin-bottom:18px;">
          <h2 style="margin:0 0 12px;font-size:17px;font-weight:800;color:var(--ac-ink);">${selectedProfile?.ageBand === 'adult' ? '2. Tổng kết học tập tuần' : '2. Tổng kết tuần dành cho phụ huynh'}</h2>
          ${report ? renderReportCardHtml(report, worksheet) : `<div style="color:var(--ac-muted);font-size:13.5px;">${selectedProfile?.ageBand === 'adult' ? 'Chọn một hồ sơ để xem báo cáo tuần.' : 'Chọn một hồ sơ con để xem báo cáo tuần.'}</div>`}
        </section>

        <!-- 3. GIỚI HẠN THỜI GIAN MỀM & KHOÁ NỘI DUNG THEO BAND -->
        ${
          selectedProfile
            ? (() => {
                const effLimit = getEffectiveSessionLimitMinutes({
                  ageBand: selectedProfile.ageBand,
                  sessionLimitMinutes: selectedProfile.sessionLimitMinutes,
                });
                const lockSummary = describeLockedContentForProfile(selectedProfile);
                const bctChecked = lockSummary.bctLockedByBand || selectedProfile.lockedTracks.includes('bct');
                const advChecked = lockSummary.advancedLockedByBand || selectedProfile.lockedTracks.includes('nang-cao');
                return `
                  <section class="clay-card" data-pa-controls-section style="padding:20px;margin-bottom:18px;">
                    <h2 style="margin:0 0 4px;font-size:17px;font-weight:800;color:var(--ac-ink);">3. Giới hạn phiên & Khoá nội dung cho ${escapeHtml(selectedProfile.name)}</h2>
                    <div style="font-size:13px;color:var(--ac-muted);margin-bottom:14px;">Thay đổi sẽ áp dụng ngay cho phiên học kế tiếp của hồ sơ này.</div>

                    <div style="margin-bottom:14px;">
                      <div style="font-size:13px;font-weight:800;color:var(--ac-ink);margin-bottom:7px;">Nhóm tuổi của hồ sơ:</div>
                      <div style="display:flex;gap:7px;flex-wrap:wrap;">
                        ${AGE_BANDS.map((b) => {
                          const pol = getAgeBandPolicy(b);
                          return `<button type="button" class="btn btn-sm ${selectedProfile.ageBand === b ? 'btn-comm' : 'btn-soft'}" data-pa-set-band="${b}">${escapeHtml(pol.shortLabelVi)}</button>`;
                        }).join('')}
                      </div>
                    </div>

                    <div style="margin-bottom:16px;">
                      <div style="font-size:13px;font-weight:800;color:var(--ac-ink);margin-bottom:7px;">Giới hạn thời gian phiên mềm (hiện tại: <strong>${effLimit} phút</strong>):</div>
                      <div style="display:flex;gap:7px;flex-wrap:wrap;">
                        ${SESSION_LIMIT_PRESETS.map(
                          (m) => `
                          <button type="button" class="btn btn-sm ${effLimit === m ? 'btn-comm' : 'btn-soft'}" data-pa-set-limit="${m}">${m} phút</button>
                        `,
                        ).join('')}
                      </div>
                    </div>

                    <div style="display:grid;gap:10px;padding-top:12px;border-top:1.5px solid var(--ac-border);">
                      <div style="font-size:13px;font-weight:800;color:var(--ac-ink);">Khoá nội dung theo nhóm tuổi & phụ huynh:</div>
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 12px;border-radius:11px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);">
                        <div>
                          <div style="font-size:13.5px;font-weight:700;color:var(--ac-ink);">Khoá lộ trình Công sở BCT (thương mại, hợp đồng)</div>
                          <div style="font-size:12px;color:var(--ac-muted);">${lockSummary.bctLockedByBand ? 'Đã khoá tự động theo nhóm tuổi' : bctChecked ? 'Phụ huynh đang khoá bổ sung' : 'Đang mở cho hồ sơ người lớn'}</div>
                        </div>
                        <button type="button" class="btn btn-sm ${bctChecked ? 'btn-comm' : 'btn-soft'}" data-pa-toggle-lock="bct" ${lockSummary.bctLockedByBand ? 'disabled' : ''}>
                          ${bctChecked ? 'Đang khoá' : 'Đang mở · Bấm khoá'}
                        </button>
                      </div>

                      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 12px;border-radius:11px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);">
                        <div>
                          <div style="font-size:13.5px;font-weight:700;color:var(--ac-ink);">Khoá lộ trình Nâng cao</div>
                          <div style="font-size:12px;color:var(--ac-muted);">${lockSummary.advancedLockedByBand ? 'Đã khoá tự động theo nhóm tuổi' : advChecked ? 'Phụ huynh đang khoá bổ sung' : 'Đang mở'}</div>
                        </div>
                        <button type="button" class="btn btn-sm ${advChecked ? 'btn-comm' : 'btn-soft'}" data-pa-toggle-lock="nang-cao" ${lockSummary.advancedLockedByBand ? 'disabled' : ''}>
                          ${advChecked ? 'Đang khoá' : 'Đang mở · Bấm khoá'}
                        </button>
                      </div>

                      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 12px;border-radius:11px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);">
                        <div>
                          <div style="font-size:13.5px;font-weight:700;color:var(--ac-ink);">Chấm đọc tự động (gửi giọng tới Apple/Google)</div>
                          <div style="font-size:12px;color:var(--ac-muted);" data-pa-voice-desc>
                            ${selectedProfile.voiceCloudAllowed ? 'Đang bật — giọng đọc khi chấm nói được gửi tới Apple (Safari/iOS) hoặc Google (Chrome)' : 'Đang tắt an toàn (mặc định cho trẻ) — không gửi giọng nói ra máy chủ ngoài'}
                          </div>
                        </div>
                        <button type="button" class="btn btn-sm ${selectedProfile.voiceCloudAllowed ? 'btn-soft' : 'btn-comm'}" data-pa-toggle-voice>
                          ${selectedProfile.voiceCloudAllowed ? 'Đang bật · Bấm tắt' : 'Đang tắt · Bấm bật'}
                        </button>
                      </div>

                      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 12px;border-radius:11px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);">
                        <div>
                          <div style="font-size:13.5px;font-weight:700;color:var(--ac-ink);">Bảng xếp hạng so sánh</div>
                          <div style="font-size:12px;color:var(--ac-muted);">${lockSummary.leaderboardDisabled ? 'Đã tắt hẳn cho hồ sơ trẻ em (0 đối thủ giả)' : 'Chỉ mở ở hồ sơ Người lớn'}</div>
                        </div>
                        <span class="yw-room-pill">${lockSummary.leaderboardDisabled ? 'Đã tắt an toàn' : 'Người lớn'}</span>
                      </div>
                    </div>
                  </section>
                `;
              })()
            : ''
        }
      </div>
    `;

    // Bindings
    body.querySelector<HTMLFormElement>('[data-pa-create-form]')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const rawVal = (body.querySelector<HTMLInputElement>('[data-pa-new-name]')?.value ?? '').trim();
      if (!rawVal) {
        noticeIsErr = true;
        noticeMsg = 'Vui lòng nhập tên hồ sơ trước khi thêm mới.';
        await renderDashboard();
        return;
      }
      if (rawVal.length > 40) {
        noticeIsErr = true;
        noticeMsg = `Tên hồ sơ tối đa 40 ký tự (bạn vừa nhập ${rawVal.length} ký tự) — hãy rút gọn tên rồi thử lại.`;
        await renderDashboard();
        return;
      }
      const nameVal = rawVal.slice(0, 40);
      const bandVal = (body.querySelector<HTMLSelectElement>('[data-pa-new-band]')?.value ?? '7-11') as AgeBand;
      const res = await createChildProfile({ name: nameVal, ageBand: bandVal, activateNow: false });
      noticeIsErr = !res.ok;
      noticeMsg = res.ok
        ? `Đã tạo hồ sơ "${res.profile?.name}" độc lập hoàn toàn!`
        : (res.error ?? 'Không thể tạo hồ sơ mới.');
      if (res.ok && res.profile) {
        selectedReportProfileId = res.profile.id;
      }
      await renderDashboard();
    });

    const paNewNameInput = body.querySelector<HTMLInputElement>('[data-pa-new-name]');
    const paNewNameCount = body.querySelector<HTMLElement>('[data-pa-new-name-count]');
    paNewNameInput?.addEventListener('input', () => {
      if (paNewNameCount) paNewNameCount.textContent = `${paNewNameInput.value.length}/40`;
      if (noticeIsErr && paNewNameInput.value.trim().length > 0) {
        noticeMsg = '';
        noticeIsErr = false;
        body.querySelector('[data-pa-notice]')?.remove();
      }
    });
    body.querySelectorAll<HTMLElement>('[data-pa-select]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        selectedReportProfileId = btn.dataset.paSelect ?? null;
        await renderDashboard();
      });
    });

    body.querySelectorAll<HTMLElement>('[data-pa-switch]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.paSwitch ?? '';
        const res = await switchActiveChildProfile(id);
        noticeIsErr = !res.ok;
        noticeMsg = res.ok
          ? 'Đã chuyển sang hồ sơ mới — toàn bộ tiến độ & lịch ôn tập đã tách biệt hoàn toàn!'
          : (res.error ?? 'Không chuyển được hồ sơ.');
        selectedReportProfileId = id;
        await renderDashboard();
      });
    });

    body.querySelectorAll<HTMLElement>('[data-pa-delete]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.paDelete ?? '';
        // Lỗi 134: Hộp xác nhận xoá hồ sơ PHẢI nêu rõ tên và nhóm tuổi của hồ sơ sắp bị xoá
        const targetProfile = roster.profiles.find((p) => p.id === id);
        const targetDesc = targetProfile
          ? `xoá hồ sơ "${targetProfile.name}" (${getAgeBandPolicy(targetProfile.ageBand).shortLabelVi}) khỏi thiết bị`
          : 'xoá hồ sơ con này khỏi thiết bị';
        openParentGateModal({
          actionLabelVi: targetDesc,
          requireFresh: true,
          onPass: async () => {
            const res = await deleteChildProfile(id);
            noticeIsErr = !res.ok;
            noticeMsg = res.ok
              ? targetProfile
                ? `Đã xoá hồ sơ "${targetProfile.name}".`
                : 'Đã xoá hồ sơ con đã chọn.'
              : (res.error ?? 'Không thể xoá hồ sơ.');
            await renderDashboard();
          },
        });
      });
    });

    if (selectedProfile) {
      body.querySelector<HTMLButtonElement>('[data-pa-ws-dismiss]')?.addEventListener('click', async () => {
        worksheetBannerDismissed = true;
        await renderDashboard();
      });
      body.querySelector<HTMLButtonElement>('[data-pa-ws-reopen]')?.addEventListener('click', async () => {
        worksheetBannerDismissed = false;
        await renderDashboard();
      });
      body.querySelectorAll<HTMLButtonElement>('[data-pa-ws-lang]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const nextLang = btn.dataset.paWsLang as ActiveLanguage | 'all' | undefined;
          if (!nextLang) return;
          selectedWorksheetLang = nextLang;
          userPickedWorksheetLang = true;
          await renderDashboard();
        });
      });

      body.querySelector<HTMLButtonElement>('[data-pa-print-worksheet]')?.addEventListener('click', async () => {
        const freshWs = await buildParentHomeWorksheet({
          profileId: selectedProfile.id,
          lang: selectedWorksheetLang,
        });
        const opened = openPrintableWorksheetWindow(freshWs);
        noticeIsErr = !opened;
        if (!opened) {
          noticeMsg = 'Trình duyệt đang chặn cửa sổ in mới — vui lòng cho phép mở cửa sổ bật lên rồi bấm lại nhé.';
        } else if (freshWs.isEmpty) {
          noticeMsg = `Đã mở bản xem phiếu ôn cho ${selectedProfile.name} (hiện chưa có từ cần ôn).`;
        } else {
          noticeMsg = `Đã mở phiếu ôn in được gồm ${freshWs.items.length} từ yếu của ${selectedProfile.name} (kèm trang đáp án riêng cho phụ huynh).`;
        }
        await renderDashboard();
      });

      body.querySelectorAll<HTMLElement>('[data-pa-set-band]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const band = btn.dataset.paSetBand as AgeBand;
          const res = await updateChildProfileControls(selectedProfile.id, { ageBand: band });
          noticeIsErr = !res.ok;
          noticeMsg = res.ok
            ? `Đã đổi nhóm tuổi của ${selectedProfile.name} sang ${getAgeBandPolicy(band).labelVi}.`
            : (res.error ?? 'Không cập nhật được.');
          await renderDashboard();
        });
      });

      body.querySelectorAll<HTMLElement>('[data-pa-set-limit]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const minutes = Number(btn.dataset.paSetLimit) || 15;
          const res = await updateChildProfileControls(selectedProfile.id, { sessionLimitMinutes: minutes });
          noticeIsErr = !res.ok;
          noticeMsg = res.ok
            ? `Đã đặt giới hạn phiên mềm ${minutes} phút cho ${selectedProfile.name} (áp dụng ngay cho phiên kế tiếp).`
            : (res.error ?? 'Không cập nhật được.');
          await renderDashboard();
        });
      });

      body.querySelector('[data-pa-toggle-voice]')?.addEventListener('click', async () => {
        const nextAllowed = !selectedProfile.voiceCloudAllowed;
        const res = await updateChildProfileControls(selectedProfile.id, {
          voiceCloudAllowed: nextAllowed,
        });
        noticeIsErr = !res.ok;
        noticeMsg = res.ok
          ? nextAllowed
            ? `Đã bật nhận dạng giọng nói Web Speech (Apple/Google) cho ${selectedProfile.name}.`
            : `Đã tắt gửi giọng nói Web Speech cho ${selectedProfile.name} — giọng nói không rời thiết bị.`
          : (res.error ?? 'Không cập nhật được công tắc giọng nói.');
        await renderDashboard();
      });

      body.querySelectorAll<HTMLElement>('[data-pa-toggle-lock]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const trackId = btn.dataset.paToggleLock as CurriculumTrack;
          const curSet = new Set<CurriculumTrack>(selectedProfile.lockedTracks);
          if (curSet.has(trackId)) curSet.delete(trackId);
          else curSet.add(trackId);
          const res = await updateChildProfileControls(selectedProfile.id, {
            lockedTracks: Array.from(curSet),
          });
          noticeIsErr = !res.ok;
          noticeMsg = res.ok
            ? `Đã cập nhật khoá nội dung cho ${selectedProfile.name}.`
            : (res.error ?? 'Không cập nhật được.');
          await renderDashboard();
        });
      });
    }
  };

  if (unlocked) {
    await renderDashboard();
  } else {
    renderLockedGate();
  }

  return () => {
    clearGateCooldownTimer();
  };
}
