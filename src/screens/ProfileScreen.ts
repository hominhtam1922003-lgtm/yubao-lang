import { renderAppShell } from '../components/AppShell';
import { renderLangFlagSvg, UI_STROKE_ICONS } from '../components/uiFlags';
import {
  applyBackdropEverywhere,
  BACKDROP_CHANGE_EVENT,
  BACKDROP_OPTIONS,
  getActiveBackdrop,
  getBackdropMeta,
  type BackdropId,
} from '../services/themeSync';
import {
  buildReferralShareText,
  shareOrDownloadAchievementCard,
} from '../services/shareCardGenerator';
import { renderCloudSyncIndicatorHtml } from '../components/CloudSyncIndicator';
import {
  bindAppInstallControls,
  renderAppInstallCardHtml,
  subscribeAppInstallChange,
} from '../components/AppInstallPrompt';
import { openAuthModalWithComplianceGate } from '../services/childComplianceGuard';
import { flushCloudSyncQueueNow, getCloudSyncStatusSnapshot } from '../services/cloudSyncQueue';
import { compactOldAttemptLogs } from '../services/attemptLogCompactor';
import {
  loadStageWords,
  resolveStageForTopic,
  withContentFallback,
  type ContentLoadFailure,
} from '../services/contentLoader';
import type { WordItem } from '../types/curriculum';
import { loadLangCourse } from '../services/langCourseEngine';
import {
  build14DayRetentionCheckSession,
  computeDelayedRetentionStats,
  getDue14DayRetentionUnits,
  record14DayRetentionCheckResult,
  type Retention14DayAttemptOutcome,
  type Retention14DayQuestion,
} from '../services/retentionCheck14Day';
import { resolveAnonymousContentTelemetryOptIn } from '../services/weaknessProfile';
import { setLangHintsPreference } from '../services/hintPreferenceStore';
import { requestDeleteAccountFlow } from '../components/DeleteAccountModal';
import { openParentGateModal } from '../components/ParentGateModal';
import { openConfirmActionModal } from '../components/ConfirmActionModal';
import { mountWeaknessAdvisorCard } from '../components/WeaknessAdvisorCard';
import { openSignOutConfirmModal } from '../components/SignOutConfirmModal';
import { loadFamilyRoster, switchAgeBandSafely, syncActiveProfileMetaFromSettings } from '../services/parentProfileStore';
import { getStageUnlockStatus } from '../services/stageUnlockPolicy';
import {
  getAgeBandPolicy,
  getAllAgeBandPolicies,
  getEffectiveSessionLimitMinutes,
  isAgeBandExplicitlySet,
  isChildAgeBand,
  isVoiceCloudAllowedForSettings,
  normalizeAgeBand,
  resolveEffectiveAgeBand,
} from '../services/ageBandPolicy';
import {
  exportFullBackup,
  getAuthState,
  importBackupSafely,
  onAuthState,
  resetAllProgressAndCloud,
  setOrChangeAccountPassword,
  syncCloudProgress,
} from '../services/authService';
import { loadLangProgress } from '../services/langProgressStore';
import { audioService } from '../services/audioPlayer';
import {
  getActiveVoiceLabel,
  getAudioEnvironmentDiagnostics,
  getEnglishAccent,
  getJapaneseFuriganaEnabled,
  preloadLangAudioManifest,
  setEnglishAccent,
  setJapaneseFuriganaEnabled,
  speakChineseTts,
  speakLangText,
  stopLangSpeech,
} from '../services/langSpeech';
import {
  getAccessibilityPrefs,
  setDeafFriendlyMode,
  setFontScale,
} from '../services/accessibilityPrefs';
import type { FsrsTelemetrySummary } from '../services/fsrsOptimizer';
import { ensureProgress, ensureSettings, getAllCards, getLiveFsrsTelemetrySummary, saveSettings } from '../services/srsEngine';
import { getStoragePersistenceDiagnostics } from '../services/cacheBudgetManager';
import {
  getMicPermissionRecoveryGuide,
  queryMicrophonePermissionState,
  type MicPermissionState,
} from '../services/recorder';
import { evaluateSafariItpGuard } from '../services/safariItpGuard';
import { checkQuotaAndPurgeMediaCaches } from '../services/storageGuard';
import { MAX_BACKUP_BYTES, sanitizeLearnerName, signBackupEnvelope } from '../services/securityGuard';
import { resetAllBrainStates } from '../services/yubaoBrain';
import { getYubaoScore } from '../services/yubaoScore';
import { getHanziScriptMode, setHanziScriptMode } from '../utils/hanziScript';
import { escapeHtml } from '../utils/html';
import { checkLiveVipEntitlement, type LiveVipEntitlementStatus } from '../services/yubaoLiveCallService';
import {
  downloadDailyReminderIcs,
  getStudyPrefs,
  recordManualBackdropChoice,
  syncAutoNightBackdropIfEnabled,
  updateStudyPrefs,
  type DefaultAudioRate,
} from '../services/studyPrefs';

export async function renderProfileScreen(root: HTMLElement): Promise<() => void> {
  let [progress, settings, micPermState, allCardsInit] = await Promise.all([
    ensureProgress(),
    ensureSettings(),
    queryMicrophonePermissionState(),
    getAllCards().catch(() => []),
    preloadLangAudioManifest('en').catch(() => {}),
    preloadLangAudioManifest('ja').catch(() => {}),
    preloadLangAudioManifest('zh').catch(() => {}),
  ]);
  let totalSrsCardsCount = allCardsInit.length;
  let fsrsTelemetry: FsrsTelemetrySummary | null = null;
  let vipStatus: LiveVipEntitlementStatus = { isVip: false, source: 'none', checkedServer: false };
  try {
    fsrsTelemetry = await getLiveFsrsTelemetrySummary();
  } catch {
    fsrsTelemetry = null;
  }
  if (getAuthState().kind === 'signed-in') {
    vipStatus = await checkLiveVipEntitlement().catch(() => vipStatus);
  }
  const currentMicPerm: MicPermissionState = micPermState;
  let body = renderAppShell({ root, lang: settings.activeLang ?? 'zh', progress, settings });
  let syncNotice = '';
  try {
    const flash = window.sessionStorage?.getItem('yubao-profile-flash-v1');
    if (flash) {
      syncNotice = flash;
      window.sessionStorage.removeItem('yubao-profile-flash-v1');
    }
  } catch {
    // ignore storage errors
  }
  let nameNotice = '';
  let nameNoticeIsErr = false;
  let showPasswordPanel = false;
  let pwCurrent = '';
  let pwNew = '';
  let pwConfirm = '';
  let pwBusy = false;
  let pwNotice = '';
  let pwNoticeIsErr = false;
  let activeRetUnitKey: string | null = null;
  let activeRetQuestions: Retention14DayQuestion[] = [];
  let activeRetIdx = 0;
  let activeRetOutcomes: Retention14DayAttemptOutcome[] = [];
  let activeRetInput = '';
  let activeRetDoneMsg = '';
  let activeSettingsTab: 'all' | 'account' | 'progress' | 'study' | 'system' = 'all';
  let settingsSearchQuery = '';
  let cleanupAdvisorCard: (() => void) | null = null;

  const startDue14DayRetentionCheck = async (unitKey: string) => {
    activeRetDoneMsg = '';
    let qs: Retention14DayQuestion[] = [];
    if (unitKey.startsWith('zh:')) {
      const m = unitKey.match(/:t(\d+)$/);
      const tid = m ? Number(m[1]) : 1;
      const stage = resolveStageForTopic(tid);
      const loadErrors: ContentLoadFailure[] = [];
      const words = await withContentFallback(
        'ProfileScreen:retention14d',
        `stage-${stage}/words.json`,
        loadStageWords(stage),
        [] as WordItem[],
        loadErrors,
      );
      if (loadErrors.length > 0 && words.length === 0) {
        syncNotice = `Chưa tải được danh sách từ của chặng ${stage} lúc này. Bạn kiểm tra mạng rồi thử lại nhé.`;
        render();
        return;
      }
      const unitWords = words.filter((w) => w.topicId === tid);
      qs = build14DayRetentionCheckSession({
        unitKey,
        lang: 'zh',
        unitZhWords: unitWords.length > 0 ? unitWords : words.slice(0, 6),
        questionCount: 5,
      });
    } else if (unitKey.startsWith('en:') || unitKey.startsWith('ja:')) {
      const l = unitKey.startsWith('en:') ? 'en' : 'ja';
      const m = unitKey.match(/:u(\d+)$/);
      const uid = m ? Number(m[1]) : 1;
      const course = await loadLangCourse(l);
      const u = course.units.find((x) => x.id === uid) ?? course.units[0];
      qs = build14DayRetentionCheckSession({
        unitKey,
        lang: l,
        unitLangWords: u?.words ?? [],
        questionCount: 5,
      });
    }
    if (qs.length === 0) {
      syncNotice = 'Chưa tải được từ vựng của chủ đề này để mở bài kiểm tra 14 ngày — bạn thử bấm lại sau giây lát nhé.';
      render();
      return;
    }
    activeRetUnitKey = unitKey;
    activeRetQuestions = qs;
    activeRetIdx = 0;
    activeRetOutcomes = [];
    activeRetInput = '';
    render();
  };
  const readTelemetryOptIn = () =>
    resolveAnonymousContentTelemetryOptIn(
      settings,
      settings.anonymousContentTelemetryOptIn === true,
    );
  // YL-146 (D-05): Tự nén sự kiện thô quá 90 ngày lúc mở Hồ sơ (không chặn render)
  void compactOldAttemptLogs().catch(() => {});

  let expandedBadgeId: string | null = null;

  const refreshAllProfileData = async () => {
    const [freshP, freshS, freshCards, freshTelemetry, freshVip] = await Promise.all([
      ensureProgress(),
      ensureSettings(),
      getAllCards().catch(() => []),
      getLiveFsrsTelemetrySummary().catch(() => null),
      getAuthState().kind === 'signed-in'
        ? checkLiveVipEntitlement().catch((): LiveVipEntitlementStatus => ({ isVip: false, source: 'none', checkedServer: false }))
        : Promise.resolve<LiveVipEntitlementStatus>({ isVip: false, source: 'guest', checkedServer: false }),
    ]);
    if (disposed) return;
    progress = freshP;
    settings = freshS;
    allCardsInit = freshCards;
    totalSrsCardsCount = freshCards.length;
    fsrsTelemetry = freshTelemetry;
    vipStatus = freshVip;
    body = renderAppShell({ root, lang: settings.activeLang ?? 'zh', progress, settings });
    render();
  };

  const render = () => {
    const enP = loadLangProgress('en');
    const jaP = loadLangProgress('ja');
    const zhScore = getYubaoScore('zh');
    const enScore = getYubaoScore('en');
    const jaScore = getYubaoScore('ja');
    const zhDone = zhScore.coverage.completedSteps;
    const zhHanzi = zhScore.coverage.symbolsMastered;
    const zhLegs = zhScore.coverage.legendaries;
    const langsActive =
      (zhDone > 0 ? 1 : 0) + (enP.completedSteps.length > 0 ? 1 : 0) + (jaP.completedSteps.length > 0 ? 1 : 0);
    const totalSymbols = zhHanzi + enP.masteredSymbols.length + jaP.masteredSymbols.length;
    const totalLegendaries = zhLegs + enP.legendaryUnits.length + jaP.legendaryUnits.length;
    const bestMatch = Math.max(enP.matchBestScore ?? 0, jaP.matchBestScore ?? 0);
    const achievements = [
      {
        id: 'streak',
        title: 'Ngọn lửa kiên trì',
        desc: 'Đạt chuỗi 7 ngày học liên tiếp',
        cur: progress.bestStreak,
        target: 7,
        color: '#F59E0B',
        iconSvg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22c4.4 0 7-3.2 7-7.2 0-3.3-2-5.9-3.6-7.7-.4 1.6-1.4 2.5-2.6 2.8C13.6 7 12.8 4 10.6 2 10.2 5.4 7 7.6 5.8 11c-.5 1.3-.8 2.5-.8 3.8C5 18.8 7.6 22 12 22z"/></svg>',
      },
      {
        id: 'polyglot',
        title: 'Học giả Đa ngôn ngữ',
        desc: 'Hoàn thành bài học ở cả 3 ngôn ngữ Trung · Anh · Nhật',
        cur: langsActive,
        target: 3,
        color: '#10B981',
        iconSvg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8"/><path d="M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18"/></svg>',
      },
      {
        id: 'symbols',
        title: 'Bậc thầy Ký tự & Phát âm',
        desc: 'Luyện 30 Hán tự / Âm IPA / Kana & Kanji',
        cur: totalSymbols,
        target: 30,
        color: '#2563EB',
        iconSvg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h10M9 3v2M6 5c0 4.5 2.5 8 7 10M12 5c-1 4-4 7.5-8 10"/><path d="M14 19l3.5-9 3.5 9M15.2 16h4.6"/></svg>',
      },
      {
        id: 'xp',
        title: 'Cột mốc 1.000 XP',
        desc: 'Tích lũy 1.000 XP học tập trên toàn hệ thống',
        cur: progress.xp,
        target: 1000,
        color: '#0EA5E9',
        iconSvg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
      },
      {
        id: 'legendary',
        title: 'Huy chương Huyền Thoại',
        desc: 'Vượt qua 3 thử thách Huyền Thoại ẩn phiên âm',
        cur: totalLegendaries,
        target: 3,
        color: '#8B5CF6',
        iconSvg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 18h18l-2-10-4.5 4L12 5l-2.5 7L5 8l-2 10z"/></svg>',
      },
      {
        id: 'match',
        title: 'Xạ thủ Ghép cặp 60s',
        desc: 'Ghi từ 200 điểm trở lên ở Match Madness',
        cur: bestMatch,
        target: 200,
        color: '#E11D48',
        iconSvg: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>',
      },
    ];

    const curAuth = getAuthState();
    const isSignedIn = curAuth.kind === 'signed-in';
    const userLabel =
      curAuth.kind === 'signed-in'
        ? curAuth.user.displayName || curAuth.user.email || curAuth.user.phoneNumber || 'Tài khoản đã xác minh'
        : `${settings.learnerName} (Chế độ Khách)`;
    const enAccent = getEnglishAccent();
    const jaFuri = getJapaneseFuriganaEnabled();
    const zhScript = getHanziScriptMode();
    const activeBackdrop = getActiveBackdrop();
    const activeBackdropMeta = getBackdropMeta(activeBackdrop);
    const sfxOn = typeof audioService.isSfxEnabled === 'function' ? audioService.isSfxEnabled() : true;
    const studyPrefs = getStudyPrefs();
    settings.theme = 'light';
    const nameCharCount = (settings.learnerName ?? '').length;
    const envDiag = getAudioEnvironmentDiagnostics();
    const isZoneHidden = (zone: 'account' | 'progress' | 'study' | 'system') =>
      activeSettingsTab !== 'all' && activeSettingsTab !== zone;
    const vipTierKind = vipStatus.tier === 'svip' ? 'svip' : vipStatus.isVip ? 'vip' : 'free';
    const vipBadgeLabel = vipTierKind === 'svip' ? 'SVIP · Yubao AI' : 'VIP · Yubao AI';

    body.innerHTML = `
      <div style="margin-bottom:14px;">
        <h1 style="margin:0 0 4px;font-size:23px;font-weight:800;color:var(--ac-ink);">Hồ sơ &amp; Cài đặt</h1>
        <div style="font-size:14px;color:var(--ac-muted);">Gọn 4 phân khu: Tài khoản &amp; AI, Tiến độ, Học tập &amp; Giao diện, Phụ huynh &amp; Hệ thống.</div>
      </div>

      <!-- Thanh lọc nhanh 4 phân khu & tìm cài đặt (luôn giữ nguyên DOM để tương thích test & tìm nhanh) -->
      <section class="clay-card" data-pr-nav-bar style="padding:12px 14px;margin-bottom:16px;display:flex;flex-direction:column;gap:10px;">
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;" role="tablist" aria-label="Phân khu Hồ sơ & Cài đặt">
          ${(
            [
              ['all', 'Tất cả'],
              ['account', 'Tài khoản & AI'],
              ['progress', 'Tiến độ'],
              ['study', 'Học tập & Giao diện'],
              ['system', 'Phụ huynh & Hệ thống'],
            ] as const
          )
            .map(
              ([id, label]) => `
            <button type="button" role="tab" aria-selected="${activeSettingsTab === id ? 'true' : 'false'}" class="btn btn-sm ${activeSettingsTab === id ? 'btn-comm' : 'btn-soft'}" data-pr-zone-tab="${id}">${label}</button>
          `,
            )
            .join('')}
        </div>
        <input type="search" data-pr-settings-search value="${escapeHtml(settingsSearchQuery)}" placeholder="Tìm nhanh cài đặt (vd: mật khẩu, đêm dịu, tốc độ, nhắc học, sao lưu, xóa)..." style="width:100%;padding:8px 12px;border-radius:10px;border:1.5px solid var(--ac-border);background:var(--ac-surface);color:var(--ac-ink);font-size:13px;font-weight:600;" />
      </section>

      <!-- PHÂN KHU 1: Tài khoản & Gói AI VIP/SVIP -->
      <div data-pr-zone="account" ${isZoneHidden('account') ? 'hidden' : ''}>
      <section class="clay-card" data-pr-account-card style="padding:22px;margin-bottom:18px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;${isSignedIn ? 'margin-bottom:14px;' : ''}">
          <div style="display:flex;align-items:center;gap:14px;">
            <div style="width:56px;height:56px;border-radius:18px;background:var(--ac-brand);color:#FFF;display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:800;">
              ${escapeHtml((settings.learnerName || 'B')[0].toUpperCase())}
            </div>
            <div>
              <div data-pr-account-name style="font-size:18px;font-weight:800;color:var(--ac-ink);display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <span>${escapeHtml(userLabel)}</span>
                ${
                  isSignedIn && vipStatus.isVip
                    ? `<span data-pr-vip-badge style="display:inline-flex;align-items:center;padding:2px 9px;border-radius:999px;background:${vipTierKind === 'svip' ? 'linear-gradient(135deg,#7C3AED,#DB2777)' : 'linear-gradient(135deg,#F59E0B,#D97706)'};color:#FFFFFF;font-size:11px;font-weight:800;letter-spacing:0.03em;box-shadow:0 2px 6px rgba(217,119,6,0.28);">${vipBadgeLabel}</span>`
                    : ''
                }
              </div>
              <div data-pr-account-sub style="font-size:13px;color:var(--ac-muted);">
                ${
                  curAuth.kind === 'signed-in'
                    ? `${curAuth.user.email ? `${escapeHtml(curAuth.user.email)} · ` : ''}Đã kết nối qua ${curAuth.user.provider === 'google' ? 'Google' : 'Email'}${curAuth.user.email ? (curAuth.user.hasPasswordProvider ? ' · Đã có mật khẩu' : curAuth.user.provider === 'google' ? ' · Chưa đặt mật khẩu' : '') : ''}${curAuth.lastSyncAt ? ` · Đồng bộ gần nhất: ${new Date(curAuth.lastSyncAt).toLocaleString('vi-VN')}` : ''}`
                    : 'Chế độ Khách · Tiến độ lưu tạm trên trình duyệt này (có thể mất nếu xóa dữ liệu web hoặc đổi máy). Đăng nhập để đồng bộ & giữ toàn bộ bài đã học.'
                }
              </div>
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${
              isSignedIn
                ? `<button type="button" class="btn btn-sm btn-comm" data-pr-sync>Đồng bộ ngay</button>
                   ${
                     curAuth.kind === 'signed-in' && curAuth.user.email
                       ? `<button type="button" class="btn btn-sm btn-soft" data-pr-password-toggle>${curAuth.user.hasPasswordProvider ? 'Đổi mật khẩu' : 'Đặt mật khẩu'}</button>`
                       : ''
                   }
                   <button type="button" class="btn btn-sm btn-soft" data-pr-logout>Đăng xuất</button>
                   <button type="button" class="btn btn-sm btn-soft" style="color:#FFFFFF;background:#DC2626;border-color:#B91C1C;font-weight:800;" data-pr-delete-account>Xoá tài khoản</button>`
                : `<button type="button" class="btn btn-sm btn-comm" data-pr-auth="google" data-pr-account-signin>Đăng nhập / Tạo tài khoản</button>`
            }
          </div>
        </div>
        ${
          isSignedIn && curAuth.kind === 'signed-in' && curAuth.user.email && showPasswordPanel
            ? (() => {
                const hasPw = Boolean(curAuth.user.hasPasswordProvider);
                return `
                  <form data-pr-password-form style="margin:0 0 12px;padding:14px 16px;border-radius:14px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-brand);display:grid;gap:10px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                      <strong style="font-size:14px;color:var(--ac-ink);">${hasPw ? 'Đổi mật khẩu đăng nhập' : 'Đặt mật khẩu đăng nhập cho tài khoản Google'}</strong>
                      <button type="button" class="btn btn-sm btn-soft" data-pr-password-cancel style="padding:3px 9px;font-size:11.5px;">Đóng</button>
                    </div>
                    <div style="font-size:12.5px;color:var(--ac-muted);line-height:1.45;">
                      ${
                        hasPw
                          ? `Cập nhật mật khẩu mới cho tài khoản <strong>${escapeHtml(curAuth.user.email)}</strong> (tối thiểu 6 ký tự).`
                          : `Tài khoản Google <strong>${escapeHtml(curAuth.user.email)}</strong> hiện chưa có mật khẩu. Đặt mật khẩu để bạn có thể đăng nhập bằng Email + Mật khẩu ở mọi thiết bị (vẫn giữ nguyên đăng nhập Google).`
                      }
                    </div>
                    ${
                      hasPw
                        ? `<input type="password" autocomplete="current-password" data-pr-pw-current value="${escapeHtml(pwCurrent)}" placeholder="Mật khẩu hiện tại" style="padding:9px 12px;border-radius:10px;border:1.5px solid var(--ac-border-strong);background:var(--ac-surface);color:var(--ac-ink);font-size:13.5px;" />`
                        : ''
                    }
                    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px;">
                      <input type="password" autocomplete="new-password" required minlength="6" maxlength="128" data-pr-pw-new value="${escapeHtml(pwNew)}" placeholder="Mật khẩu mới (tối thiểu 6 ký tự)" style="padding:9px 12px;border-radius:10px;border:1.5px solid var(--ac-border-strong);background:var(--ac-surface);color:var(--ac-ink);font-size:13.5px;" />
                      <input type="password" autocomplete="new-password" required minlength="6" maxlength="128" data-pr-pw-confirm value="${escapeHtml(pwConfirm)}" placeholder="Nhập lại mật khẩu mới" style="padding:9px 12px;border-radius:10px;border:1.5px solid var(--ac-border-strong);background:var(--ac-surface);color:var(--ac-ink);font-size:13.5px;" />
                    </div>
                    ${
                      pwNotice
                        ? `<div data-pr-pw-msg role="status" style="font-size:12.5px;font-weight:700;color:${pwNoticeIsErr ? 'var(--ac-err-deep)' : 'var(--ac-brand-text)'};">${escapeHtml(pwNotice)}</div>`
                        : ''
                    }
                    <div style="display:flex;justify-content:flex-end;gap:8px;">
                      <button type="submit" class="btn btn-sm btn-comm" data-pr-pw-submit ${pwBusy ? 'disabled' : ''}>${pwBusy ? 'Đang lưu…' : hasPw ? 'Cập nhật mật khẩu' : 'Lưu mật khẩu đăng nhập'}</button>
                    </div>
                  </form>
                `;
              })()
            : ''
        }
        ${isSignedIn ? renderCloudSyncIndicatorHtml(getCloudSyncStatusSnapshot(), { variant: 'profile' }) : ''}
        ${
          curAuth.kind === 'signed-in' && curAuth.lastSyncError
            ? `<div data-pr-sync-error style="padding:10px 12px;margin-bottom:8px;border-radius:11px;background:var(--ac-err-soft);border:1.5px solid var(--ac-err);color:var(--ac-err-deep);font-size:13px;font-weight:700;">⚠ Chưa đồng bộ được lúc này: ${escapeHtml(curAuth.lastSyncError)} (bài học trên máy vẫn an toàn).</div>`
            : ''
        }
        ${syncNotice ? `<div style="padding:10px 12px;border-radius:11px;background:var(--ac-brand-soft);color:var(--ac-brand-text);font-size:13px;font-weight:700;">${escapeHtml(syncNotice)}</div>` : ''}
        <div data-pr-ai-plan-card style="margin-top:12px;padding:12px 14px;border-radius:12px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <div>
            <div style="font-size:13px;font-weight:800;color:var(--ac-ink);">
              Gói Trợ lý Gọi thoại Yubao AI:
              <strong style="color:var(--ac-brand-text);">${vipTierKind === 'svip' ? 'SVIP Vĩnh viễn' : vipTierKind === 'vip' ? 'VIP' : 'Miễn phí (chưa mở gọi thoại AI)'}</strong>
            </div>
            <div style="font-size:12px;color:var(--ac-muted);margin-top:2px;">
              ${
                vipTierKind === 'svip'
                  ? 'Không giới hạn số cuộc & chủ đề hỏi đáp trực tiếp · Tối đa 60 phút/ngày.'
                  : vipTierKind === 'vip'
                    ? 'Tối đa 3 phút/cuộc · 20 cuộc/ngày (60 phút/ngày) cùng gia sư Yubao AI.'
                    : 'Toàn bộ lộ trình, SingLab, Ôn tập & Viết nét đều miễn phí 100%. Gọi thoại trực tiếp AI dành cho tài khoản VIP/SVIP.'
              }
            </div>
          </div>
          <span class="yw-room-pill" style="font-size:11px;">${vipTierKind === 'svip' ? 'SVIP · 60p/ngày' : vipTierKind === 'vip' ? 'VIP · 20 cuộc/ngày' : 'Bản Miễn Phí'}</span>
        </div>
      </section>
      </div>

      <!-- PHÂN KHU 2: Tiến độ & Thành tích -->
      <div data-pr-zone="progress" ${isZoneHidden('progress') ? 'hidden' : ''}>
      <div data-pr-advisor-slot></div>
      <section class="clay-card" style="padding:20px;margin-bottom:18px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
          <h2 style="margin:0;font-size:16.5px;color:var(--ac-ink);">Tiến độ học tập</h2>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm btn-comm" data-pr-share-card>Tải ảnh khoe thành tích</button>
            <button type="button" class="btn btn-sm btn-soft" data-pr-copy-invite>Mời bạn học miễn phí</button>
            <button type="button" class="btn btn-sm btn-soft" data-pr-copy-cert>Sao chép Tóm tắt Tiến độ</button>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px;">
          ${([
            { langCode: 'zh' as const, label: 'TIẾNG TRUNG', color: 'var(--ac-brand-text)', bg: 'var(--ac-brand-soft)', border: 'var(--ac-brand)', symUnit: 'Hán tự', s: zhScore },
            { langCode: 'en' as const, label: 'TIẾNG ANH', color: 'var(--ac-brand-text)', bg: 'var(--ac-brand-soft)', border: 'var(--ac-brand)', symUnit: 'IPA', s: enScore },
            { langCode: 'ja' as const, label: 'TIẾNG NHẬT', color: 'var(--ac-brand-text)', bg: 'var(--ac-brand-soft)', border: 'var(--ac-brand)', symUnit: 'Kana/Kanji', s: jaScore },
          ] as const)
            .map((item) => {
              const unlockInfo = getStageUnlockStatus(item.langCode, settings, progress);
              const unifiedStage = Math.max(item.s.coverage.currentStage, unlockInfo.maxUnlockedStage);
              const cleanBand = item.s.levelBand
                .replace(/Kiểm tra nội bộ/gi, 'Kiểm tra')
                .replace(/Chặng\s*\d+/i, `Chặng ${unifiedStage}`);
              return `
            <div data-pr-lang-progress="${item.langCode}" data-pr-stage="${unifiedStage}" style="padding:14px;border-radius:14px;background:${item.bg};border:1.5px solid ${item.border};display:flex;flex-direction:column;gap:7px;">
              <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;font-weight:800;color:${item.color};">
                <span>${item.label}</span>
                <span style="opacity:0.85;">${escapeHtml(cleanBand)}</span>
              </div>
              <div data-progress-layer="coverage" style="padding:7px 9px;border-radius:10px;background:var(--ac-surface);border:1px solid var(--ac-border);font-size:12px;">
                <div style="font-weight:800;color:var(--ac-ink);">1. Đã học qua: ${item.s.coverage.coveragePct}%</div>
                <div style="color:var(--ac-muted);">${item.s.coverage.completedSteps}/${item.s.coverage.targetSteps} bài · ${item.s.coverage.symbolsMastered}/${item.s.coverage.targetSymbols} ${item.symUnit}</div>
              </div>
              <div data-progress-layer="verified" style="padding:7px 9px;border-radius:10px;background:var(--ac-surface);border:1px solid var(--ac-border);font-size:12px;">
                <div style="font-weight:800;color:var(--ac-ink);">2. Điểm bài kiểm tra: ${item.s.verified.hasVerifiedAttempt ? `${item.s.verified.mockBestPct}%${item.s.verified.verifiedStage ? ` (Chặng ${item.s.verified.verifiedStage}/4)` : ''}` : 'Chưa làm bài kiểm tra'}</div>
                <div style="color:${item.s.verified.passedInternalBenchmark ? 'var(--ac-brand-text)' : 'var(--ac-muted)'};">${escapeHtml(item.s.verified.statusLabelVi.replace(/nội bộ/gi, 'tự đánh giá'))}</div>
              </div>
              <div data-progress-layer="cando" style="padding:7px 9px;border-radius:10px;background:var(--ac-surface);border:1px solid var(--ac-border);font-size:12px;">
                <div style="font-weight:800;color:var(--ac-ink);">3. Mục tiêu giao tiếp: ${item.s.canDo.unlockedCount}/${item.s.canDo.totalCount} mốc</div>
                <div style="color:var(--ac-ink-2);line-height:1.4;">${escapeHtml(item.s.canDo.currentCanDoVi.replace(/Can-do/gi, 'giao tiếp'))}</div>
              </div>
            </div>
          `;
            })
            .join('')}
        </div>
        <div data-pr-internal-disclaimer style="margin-top:10px;font-size:12px;color:var(--ac-muted);font-weight:600;">
          Đây là thống kê tiến độ tự học trong ứng dụng Yubao Lang, không phải chứng chỉ khảo thí chính thức (HSK / CEFR / JLPT).
        </div>
        ${(() => {
          const delayedStats = computeDelayedRetentionStats(progress);
          const dueUnits = getDue14DayRetentionUnits(progress);
          const curRetQ = activeRetUnitKey ? activeRetQuestions[activeRetIdx] : null;
          return `
            <div data-pr-delayed-retention style="margin-top:12px;padding:12px 14px;border-radius:14px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                <div>
                  <div style="font-size:13px;font-weight:800;color:var(--ac-ink);">Kiểm tra trí nhớ trì hoãn sau 14 ngày (tách biệt bài mới)</div>
                  <div data-pr-delayed-retention-value style="font-size:12.5px;color:var(--ac-ink-2);margin-top:2px;">
                    ${
                      delayedStats.delayedRetentionPct !== null
                        ? `Tỉ lệ nhớ bền sau 14 ngày: <strong style="color:var(--ac-brand-text);">${delayedStats.delayedRetentionPct}%</strong> (${delayedStats.totalCorrect}/${delayedStats.totalQuestions} câu · ${delayedStats.completedChecks} chủ đề đã kiểm chứng)`
                        : 'Chưa có đợt kiểm tra trì hoãn nào — hệ thống tự nhắc sau ≥ 14 ngày kể từ khi hoàn thành mỗi chủ đề.'
                    }
                  </div>
                </div>
                ${
                  dueUnits.length > 0 && !activeRetUnitKey
                    ? `<button type="button" class="btn btn-sm btn-comm" data-pr-start-retention-check="${escapeHtml(dueUnits[0].unitKey)}">Làm bài ôn sau 14 ngày (${dueUnits[0].daysElapsed} ngày) →</button>`
                    : ''
                }
              </div>
              ${
                dueUnits.length > 0 && !activeRetUnitKey
                  ? `<div data-pr-due-retention-banner style="margin-top:6px;font-size:12px;color:var(--ac-gold-deep, #B45309);font-weight:700;">Có ${dueUnits.length} chủ đề đã đến mốc kiểm tra trí nhớ 14 ngày (5–6 câu, không bật gợi ý trước khi trả lời).</div>`
                  : ''
              }
              ${activeRetDoneMsg ? `<div data-pr-retention-done style="margin-top:8px;padding:8px 10px;border-radius:10px;background:var(--ac-brand-soft);color:var(--ac-brand-text);font-size:12.5px;font-weight:700;">${escapeHtml(activeRetDoneMsg)}</div>` : ''}
              ${
                curRetQ
                  ? `<div data-pr-retention-runner style="margin-top:10px;padding:12px 14px;border-radius:12px;background:var(--ac-surface);border:1.5px solid var(--ac-brand);">
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
                        <span class="yw-room-pill">Trì hoãn 14 ngày · Câu ${activeRetIdx + 1}/${activeRetQuestions.length} (Không gợi ý)</span>
                        <button type="button" class="btn btn-sm btn-soft" data-pr-ret-cancel style="padding:3px 9px;font-size:11.5px;">Đóng</button>
                      </div>
                      <div style="font-size:14px;font-weight:800;color:var(--ac-ink);margin-bottom:8px;">${escapeHtml(curRetQ.promptVi)}</div>
                      ${
                        curRetQ.kind === 'listen-recall' && curRetQ.options
                          ? `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px;">
                              <button type="button" class="btn btn-sm btn-listen" data-pr-ret-play="1">${UI_STROKE_ICONS.speaker}<span>Nghe mẫu</span></button>
                              <button type="button" class="btn btn-sm btn-soft" data-pr-ret-play="0.72">Nghe chậm</button>
                            </div>
                            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;">
                              ${curRetQ.options
                                .map(
                                  (opt) =>
                                    `<button type="button" class="yw-match-card" data-pr-ret-pick="${escapeHtml(opt)}" style="padding:9px 10px;">${escapeHtml(opt)}</button>`,
                                )
                                .join('')}
                            </div>`
                          : `<div style="display:flex;gap:8px;flex-wrap:wrap;">
                              <input type="text" data-pr-ret-input value="${escapeHtml(activeRetInput)}" placeholder="Nhập đáp án từ trí nhớ (không gợi ý)..." style="flex:1;min-width:180px;padding:8px 11px;border-radius:10px;border:1.5px solid var(--ac-border);background:var(--ac-surface);color:var(--ac-ink);font-size:14px;" />
                              <button type="button" class="btn btn-sm btn-comm" data-pr-ret-submit>Nộp câu</button>
                            </div>`
                      }
                    </div>`
                  : ''
              }
            </div>
          `;
        })()}
        ${
          fsrsTelemetry
            ? (() => {
                const isCalibrated = fsrsTelemetry.mode !== 'default';
                const corePct = Math.round(fsrsTelemetry.coreRequestRetention * 100);
                const suppPct = Math.round(fsrsTelemetry.supplementalRequestRetention * 100);
                const predPct =
                  fsrsTelemetry.predictedRetention !== null ? `${Math.round(fsrsTelemetry.predictedRetention * 100)}%` : '—';
                const obsPct =
                  fsrsTelemetry.observedRetention !== null ? `${Math.round(fsrsTelemetry.observedRetention * 100)}%` : '—';
                const gapText =
                  fsrsTelemetry.predictedVsObservedGap !== null
                    ? `${fsrsTelemetry.predictedVsObservedGap >= 0 ? '+' : ''}${(fsrsTelemetry.predictedVsObservedGap * 100).toFixed(1)}%`
                    : '—';
                return `
                  <div data-pr-fsrs-telemetry data-fsrs-mode="${escapeHtml(fsrsTelemetry.mode)}" style="margin-top:12px;padding:12px 14px;border-radius:14px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
                      <div style="font-size:13px;font-weight:800;color:var(--ac-ink);">Lịch ôn thông minh (Cá nhân hoá tốc độ nhớ)</div>
                      <span class="yw-room-pill" data-pr-fsrs-mode-badge>${isCalibrated ? 'Đã hiệu chỉnh theo nhịp nhớ' : 'Lịch ôn chuẩn'}</span>
                    </div>
                    <div data-pr-fsrs-status style="font-size:12.5px;color:var(--ac-ink-2);line-height:1.5;margin-bottom:8px;">
                      ${escapeHtml(fsrsTelemetry.statusTextVi.replace(/\bFSRS\b/g, 'Lịch ôn thông minh'))}
                    </div>
                    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:8px;font-size:12px;">
                      <div style="padding:8px 10px;border-radius:10px;background:var(--ac-surface);border:1px solid var(--ac-border);">
                        <div style="color:var(--ac-muted);font-weight:600;">Mẫu ôn sạch</div>
                        <strong data-pr-fsrs-samples style="color:var(--ac-ink);font-size:13.5px;">${fsrsTelemetry.cleanSampleCount} / ${fsrsTelemetry.minSamplesRequired}</strong>
                ${fsrsTelemetry.totalCleanReviews > fsrsTelemetry.cleanSampleCount ? `<div data-pr-fsrs-total-reviews style="font-size:11px;color:var(--ac-muted);margin-top:2px;">Tổng lượt ôn đã ghi: ${fsrsTelemetry.totalCleanReviews}</div>` : ''}
                      </div>
                      <div style="padding:8px 10px;border-radius:10px;background:var(--ac-surface);border:1px solid var(--ac-border);">
                        <div style="color:var(--ac-muted);font-weight:600;">Tổng thẻ ôn · Ngày ôn</div>
                        <strong data-pr-total-cards style="color:var(--ac-ink);font-size:13.5px;">${totalSrsCardsCount} thẻ · ${fsrsTelemetry.historyDays} ngày</strong>
                        ${fsrsTelemetry.distinctCards !== totalSrsCardsCount ? `<div style="font-size:11px;color:var(--ac-muted);margin-top:2px;">${fsrsTelemetry.distinctCards} thẻ đã có lịch sử ôn</div>` : ''}
                      </div>
                      <div style="padding:8px 10px;border-radius:10px;background:var(--ac-surface);border:1px solid var(--ac-border);">
                        <div style="color:var(--ac-muted);font-weight:600;">Mục tiêu nhớ (Lõi / Mở rộng)</div>
                        <strong data-pr-fsrs-target style="color:var(--ac-ink);font-size:13.5px;">${corePct}% / ${suppPct}%</strong>
                      </div>
                      <div style="padding:8px 10px;border-radius:10px;background:var(--ac-surface);border:1px solid var(--ac-border);">
                        <div style="color:var(--ac-muted);font-weight:600;">Dự báo vs Thực tế</div>
                        <strong data-pr-fsrs-calibration-value style="color:var(--ac-ink);font-size:13.5px;">${
                          fsrsTelemetry.cleanSampleCount < 10
                            ? `Chưa đủ mẫu (${fsrsTelemetry.cleanSampleCount}/10)`
                            : `${predPct} / ${obsPct} (${gapText})`
                        }</strong>
                        <div data-pr-fsrs-calibration-note style="font-size:11px;color:var(--ac-muted);margin-top:2px;line-height:1.35;">
                          ${
                            fsrsTelemetry.cleanSampleCount < 10
                              ? 'Cần ít nhất 10 lượt ôn thực tế để so xác suất nhớ dự báo với tỉ lệ bạn nhớ thật.'
                              : 'So sánh tỉ lệ nhớ ước tính với tỉ lệ trả lời đúng thực tế của bạn.'
                          }
                        </div>
                      </div>
                    </div>
                  </div>
                `;
              })()
            : ''
        }
      </section>

      <!-- Huy hiệu Thành tích (tương tác mở chi tiết + nhãn hồ sơ rõ ràng) -->
      <section class="clay-card" style="padding:20px;margin-bottom:18px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
          <div>
            <h2 style="margin:0;font-size:16.5px;color:var(--ac-ink);">Huy hiệu Thành tích</h2>
            <div style="font-size:12px;color:var(--ac-muted);margin-top:2px;">Hồ sơ: <strong>${escapeHtml(settings.learnerName)}</strong> · ${escapeHtml(getAgeBandPolicy(resolveEffectiveAgeBand(settings)).shortLabelVi)} · Chạm huy hiệu để xem cách mở khoá</div>
          </div>
          <span class="yw-room-pill">${achievements.filter((a) => a.cur >= a.target).length}/${achievements.length} đã mở</span>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;">
          ${achievements
            .map((a) => {
              const pct = Math.min(100, Math.round((a.cur / Math.max(1, a.target)) * 100));
              const unlocked = a.cur >= a.target;
              const isExpanded = expandedBadgeId === a.id;
              const remaining = Math.max(0, a.target - a.cur);
              return `
              <button type="button" class="yb-badge-card" data-pr-badge="${a.id}" aria-expanded="${isExpanded ? 'true' : 'false'}" style="padding:13px 14px;border-radius:14px;background:var(--ac-bg-soft);border:1.5px solid ${unlocked ? 'var(--ac-brand)' : 'var(--ac-border)'};font-family:inherit;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
                  <div style="display:flex;align-items:center;gap:9px;min-width:0;">
                    <span data-pr-badge-icon style="width:32px;height:32px;border-radius:10px;flex-shrink:0;display:inline-flex;align-items:center;justify-content:center;background:${unlocked ? 'var(--ac-brand)' : 'var(--ac-surface)'};color:${unlocked ? '#FFFFFF' : 'var(--ac-brand-text)'};border:1.5px solid var(--ac-brand);">${a.iconSvg}</span>
                    <strong style="font-size:14px;color:var(--ac-ink);">${escapeHtml(a.title)}</strong>
                  </div>
                  <span class="yb-nowrap" style="font-size:11.5px;font-weight:800;flex-shrink:0;color:${unlocked ? 'var(--ac-brand-text)' : 'var(--ac-muted)'};">${unlocked ? '✓ Đạt' : `${Math.min(a.cur, a.target)}/${a.target}`}</span>
                </div>
                <div style="font-size:12px;color:var(--ac-muted);margin-bottom:8px;">${escapeHtml(a.desc)}</div>
                <div class="progress-track" style="height:7px;">
                  <div class="progress-fill" style="--p:${pct / 100};background:var(--ac-brand);"></div>
                </div>
                ${
                  isExpanded
                    ? `<div data-pr-badge-detail="${a.id}" style="margin-top:9px;padding-top:8px;border-top:1px dashed var(--ac-border-strong);font-size:12px;color:var(--ac-ink-2);line-height:1.45;">
                         ${
                           unlocked
                             ? `<strong style="color:var(--ac-brand-text);">Đã hoàn thành trên hồ sơ ${escapeHtml(settings.learnerName)}!</strong> Bạn đã đạt ${a.cur}/${a.target}.`
                             : `Tiến độ hiện tại: <strong>${a.cur}/${a.target}</strong> (${pct}%). Còn thiếu <strong>${remaining}</strong> nữa để mở khoá huy hiệu này.`
                         }
                       </div>`
                    : ''
                }
              </button>
            `;
            })
            .join('')}
        </div>
      </section>
      </div>

      <!-- PHÂN KHU 3: Học tập, Trải nghiệm, Giọng đọc & Giao diện -->
      <div data-pr-zone="study" ${isZoneHidden('study') ? 'hidden' : ''}>
      <section class="clay-card" data-pr-study-prefs-card style="padding:20px;margin-bottom:18px;">
        <h2 style="margin:0 0 12px;font-size:16.5px;color:var(--ac-ink);">Trải nghiệm học tập &amp; Nhắc lịch mỗi ngày</h2>
        <div style="display:flex;flex-direction:column;gap:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:11px 13px;border-radius:12px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);">
            <div>
              <div style="font-size:13.5px;font-weight:800;color:var(--ac-ink);">Tốc độ đọc mẫu mặc định</div>
              <div style="font-size:12px;color:var(--ac-muted);">Áp dụng khi nghe câu mới &amp; ôn tập (giữ nguyên cao độ 4 thanh điệu).</div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${(
                [
                  [0.8, '0.8× Chậm'],
                  [0.92, '0.92× Vừa'],
                  [1, '1.0× Tự nhiên'],
                ] as const
              )
                .map(
                  ([rate, lbl]) => `
                <button type="button" class="btn btn-sm ${studyPrefs.defaultAudioRate === rate ? 'btn-comm' : 'btn-soft'}" data-pr-pref-rate="${rate}">${lbl}</button>
              `,
                )
                .join('')}
            </div>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:11px 13px;border-radius:12px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);">
              <div>
                <div style="font-size:13px;font-weight:800;color:var(--ac-ink);">Tự phát âm khi sang câu</div>
                <div style="font-size:11.5px;color:var(--ac-muted);">Tắt nếu học nơi yên tĩnh.</div>
              </div>
              <button type="button" class="btn btn-sm ${studyPrefs.autoPlayQuestionAudio ? 'btn-comm' : 'btn-soft'}" data-pr-pref-autoplay aria-pressed="${studyPrefs.autoPlayQuestionAudio ? 'true' : 'false'}">${studyPrefs.autoPlayQuestionAudio ? 'Bật' : 'Tắt'}</button>
            </div>

            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:11px 13px;border-radius:12px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);">
              <div>
                <div style="font-size:13px;font-weight:800;color:var(--ac-ink);">Rung phản hồi (Haptics)</div>
                <div style="font-size:11.5px;color:var(--ac-muted);">Rung nhẹ khi chạm/trả lời trên điện thoại.</div>
              </div>
              <button type="button" class="btn btn-sm ${studyPrefs.hapticsEnabled ? 'btn-comm' : 'btn-soft'}" data-pr-pref-haptics aria-pressed="${studyPrefs.hapticsEnabled ? 'true' : 'false'}">${studyPrefs.hapticsEnabled ? 'Bật' : 'Tắt'}</button>
            </div>

            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:11px 13px;border-radius:12px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);">
              <div>
                <div style="font-size:13px;font-weight:800;color:var(--ac-ink);">Nút nổi Trợ lý Yubao AI</div>
                <div style="font-size:11.5px;color:var(--ac-muted);">Ẩn để màn hình tối giản khi làm đề.</div>
              </div>
              <button type="button" class="btn btn-sm ${studyPrefs.showFloatingAiOrb ? 'btn-comm' : 'btn-soft'}" data-pr-pref-ai-orb aria-pressed="${studyPrefs.showFloatingAiOrb ? 'true' : 'false'}">${studyPrefs.showFloatingAiOrb ? 'Đang hiện' : 'Đang ẩn'}</button>
            </div>

            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:11px 13px;border-radius:12px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);">
              <div>
                <div style="font-size:13px;font-weight:800;color:var(--ac-ink);">Tự động Đêm dịu (20:00–06:00)</div>
                <div style="font-size:11.5px;color:var(--ac-muted);">Tôn trọng nền bạn chọn tay trong ngày.</div>
              </div>
              <button type="button" class="btn btn-sm ${studyPrefs.autoNightMode ? 'btn-comm' : 'btn-soft'}" data-pr-pref-auto-night aria-pressed="${studyPrefs.autoNightMode ? 'true' : 'false'}">${studyPrefs.autoNightMode ? 'Đang bật' : 'Đang tắt'}</button>
            </div>
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:11px 13px;border-radius:12px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);">
            <div style="flex:1;min-width:200px;">
              <div style="font-size:13.5px;font-weight:800;color:var(--ac-ink);">Lịch nhắc học mỗi ngày (Apple / Google Calendar)</div>
              <div style="font-size:12px;color:var(--ac-muted);">Tải tệp lịch <code>.ics</code> rồi mở ra để thêm vào ứng dụng Lịch trên iPhone/Android/PC (chạy bền không cần thông báo web).</div>
            </div>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <input type="time" data-pr-reminder-time value="${escapeHtml(studyPrefs.reminderTimeHHMM)}" aria-label="Giờ nhắc học mỗi ngày" style="padding:6px 10px;border-radius:10px;border:1.5px solid var(--ac-border-strong);background:var(--ac-surface);color:var(--ac-ink);font-size:13px;font-weight:700;" />
              <button type="button" class="btn btn-sm btn-comm" data-pr-download-ics>Tải lịch nhắc (.ics)</button>
            </div>
          </div>
        </div>
      </section>

      <!-- Phòng Giọng đọc Neural & Hiển thị -->
      <section class="clay-card" style="padding:20px;margin-bottom:18px;">
        <h2 style="margin:0 0 12px;font-size:16.5px;color:var(--ac-ink);">Âm thanh, Giọng đọc & Hiển thị</h2>
        <div style="display:flex;flex-direction:column;gap:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:11px 13px;border-radius:12px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);">
            <div>
              <div style="font-size:13.5px;font-weight:800;color:var(--ac-ink);display:flex;align-items:center;gap:7px;">${renderLangFlagSvg('en')}<span>Tiếng Anh · Giọng ${enAccent === 'en-GB' ? 'Anh–Anh (UK)' : 'Anh–Mỹ (US)'}</span></div>
              <div style="font-size:12px;color:var(--ac-muted);">Giọng đọc mẫu tự chọn: ${escapeHtml(getActiveVoiceLabel('en'))}</div>
            </div>
            <div style="display:flex;gap:6px;">
              <button type="button" class="btn btn-sm btn-listen" data-pr-test-en>${UI_STROKE_ICONS.speaker}<span>Nghe thử</span></button>
              <button type="button" class="btn btn-sm btn-soft" data-pr-en-accent>Đổi ${enAccent === 'en-GB' ? 'sang US' : 'sang UK'}</button>
            </div>
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:11px 13px;border-radius:12px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);">
            <div>
              <div style="font-size:13.5px;font-weight:800;color:var(--ac-ink);display:flex;align-items:center;gap:7px;">${renderLangFlagSvg('ja')}<span>Tiếng Nhật · Furigana: ${jaFuri ? 'Đang bật' : 'Đang ẩn'}</span></div>
              <div style="font-size:12px;color:var(--ac-muted);">Giọng đọc mẫu tự chọn: ${escapeHtml(getActiveVoiceLabel('ja'))}</div>
            </div>
            <div style="display:flex;gap:6px;">
              <button type="button" class="btn btn-sm btn-listen" data-pr-test-ja>${UI_STROKE_ICONS.speaker}<span>Nghe thử</span></button>
              <button type="button" class="btn btn-sm btn-soft" data-pr-ja-furi>${jaFuri ? 'Ẩn Furigana' : 'Bật Furigana'}</button>
            </div>
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:11px 13px;border-radius:12px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);">
            <div>
              <div style="font-size:13.5px;font-weight:800;color:var(--ac-ink);display:flex;align-items:center;gap:7px;">${renderLangFlagSvg('zh')}<span>Chữ Hán &amp; Âm thanh hiệu ứng</span></div>
              <div style="font-size:12px;color:var(--ac-muted);">Hán tự: ${zhScript === 'traditional' ? 'Phồn thể (繁體)' : 'Giản thể (简体)'} · Âm thanh SFX: <strong>${sfxOn ? 'Đang bật' : 'Đang tắt'}</strong></div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm btn-listen" data-pr-test-zh>${UI_STROKE_ICONS.speaker}<span>Nghe thử</span></button>
              <button type="button" class="btn btn-sm btn-soft" data-pr-zh-script>Đổi ${zhScript === 'traditional' ? 'Giản thể' : 'Phồn thể'}</button>
              <button type="button" class="btn btn-sm ${sfxOn ? 'btn-comm' : 'btn-soft'}" data-pr-sfx aria-pressed="${sfxOn ? 'true' : 'false'}">${sfxOn ? UI_STROKE_ICONS.soundOn : UI_STROKE_ICONS.soundOff}<span>${sfxOn ? 'SFX: Bật' : 'SFX: Tắt'}</span></button>
            </div>
          </div>

          <div style="padding:13px 14px;border-radius:14px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
              <div>
                <div style="font-size:13.5px;font-weight:800;color:var(--ac-ink);display:flex;align-items:center;gap:6px;">${UI_STROKE_ICONS.palette}<span>Nền không gian học dịu mắt</span></div>
                <div style="font-size:12px;color:var(--ac-muted);">Chọn nền sáng nhẹ hoặc <strong>Đêm dịu</strong> than chì êm mắt (<strong data-active-backdrop-label>${escapeHtml(activeBackdropMeta.labelVi)}</strong>) — chữ rõ, không chói.</div>
              </div>
            </div>
            <div class="ac-backdrop-grid" role="group" aria-label="Chọn nền giao diện">
              ${BACKDROP_OPTIONS.map(
                (bd) => `
                  <button type="button" class="ac-backdrop-swatch ${bd.id === activeBackdrop ? 'is-active' : ''}" data-backdrop-pick="${bd.id}" aria-pressed="${bd.id === activeBackdrop ? 'true' : 'false'}">
                    <span class="ac-backdrop-swatch-preview" style="background:${bd.swatchCss};"></span>
                    <span>${escapeHtml(bd.labelVi)}</span>
                  </button>
                `,
              ).join('')}
            </div>
          </div>

          ${(() => {
            const a11y = getAccessibilityPrefs();
            return `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:11px 13px;border-radius:12px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);">
              <div>
                <div style="font-size:13.5px;font-weight:800;color:var(--ac-ink);">Trợ năng: Cỡ chữ lớn &amp; Hỗ trợ nghe kém</div>
                <div style="font-size:12px;color:var(--ac-muted);">
                  Cỡ chữ: <strong data-pr-font-state>${a11y.fontScale === 'large' ? 'Lớn (+15%)' : 'Tiêu chuẩn'}</strong> ·
                  Chế độ không âm thanh: <strong data-pr-deaf-state>${a11y.deafFriendlyMode ? 'Đang bật (bỏ qua câu nghe thuần)' : 'Đang tắt'}</strong>
                </div>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" class="btn btn-sm ${a11y.fontScale === 'large' ? 'btn-comm' : 'btn-soft'}" data-pr-font-scale>${a11y.fontScale === 'large' ? 'Cỡ chữ lớn: Bật' : 'Bật cỡ chữ lớn (+15%)'}</button>
                <button type="button" class="btn btn-sm ${a11y.deafFriendlyMode ? 'btn-comm' : 'btn-soft'}" data-pr-deaf-mode>${a11y.deafFriendlyMode ? 'Không âm thanh: Bật' : 'Bật hỗ trợ nghe kém'}</button>
              </div>
            </div>`;
          })()}
        </div>
      </section>
      </div>

      <!-- PHÂN KHU 4: Phụ huynh, Hồ sơ, Sao lưu & Hệ thống -->
      <div data-pr-zone="system" ${isZoneHidden('system') ? 'hidden' : ''}>
      <section class="clay-card" style="padding:20px;margin-bottom:18px;">
        <h2 style="margin:0 0 12px;font-size:16.5px;color:var(--ac-ink);">Hồ sơ học tập, Phụ huynh &amp; Hệ thống</h2>
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:${nameNotice ? '6px' : '14px'};">
          <div style="flex:1;min-width:200px;position:relative;display:flex;align-items:center;">
            <input type="text" maxlength="40" data-pr-name value="${escapeHtml(settings.learnerName)}" placeholder="Tên hiển thị (tối đa 40 ký tự)" style="width:100%;padding:10px 54px 10px 14px;border-radius:12px;border:2px solid var(--ac-border-strong);background:var(--ac-surface);color:var(--ac-ink);font-size:14.5px;font-weight:700;" />
            <span data-pr-name-count style="position:absolute;right:12px;font-size:11.5px;font-weight:700;color:var(--ac-muted);pointer-events:none;">${nameCharCount}/40</span>
          </div>
          <button type="button" class="btn btn-sm btn-comm" data-pr-save-name>Lưu tên</button>
        </div>
        ${nameNotice ? `<div data-pr-name-msg role="status" style="margin-bottom:14px;font-size:12.5px;font-weight:700;color:${nameNoticeIsErr ? 'var(--ac-err-deep)' : 'var(--ac-brand-text)'};">${escapeHtml(nameNotice)}</div>` : ''}
        <div style="font-size:13px;font-weight:700;color:var(--ac-muted);margin-bottom:8px;">
          Nhóm tuổi hồ sơ (qua Cổng phụ huynh): <strong style="color:var(--ac-ink);">${escapeHtml(getAgeBandPolicy(resolveEffectiveAgeBand(settings)).labelVi)}</strong>
          ${!isAgeBandExplicitlySet(settings) ? ' <span style="color:var(--ac-warn);">(mặc định an toàn cho hồ sơ cũ)</span>' : ''}
          · Giới hạn phiên hiện tại: <strong>${getEffectiveSessionLimitMinutes(settings)} phút</strong>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;" data-pr-age-bands>
          ${getAllAgeBandPolicies()
            .map((p) => {
              const isCurBand = resolveEffectiveAgeBand(settings) === p.band;
              return `
            <button type="button" class="btn btn-sm ${isCurBand ? 'btn-comm' : 'btn-soft'}" data-pr-age-band="${p.band}" aria-pressed="${isCurBand ? 'true' : 'false'}">${escapeHtml(p.shortLabelVi)} (${p.defaultSessionLimitMinutes}p)</button>
          `;
            })
            .join('')}
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:11px 13px;border-radius:12px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);margin-bottom:12px;">
          <div>
            <div style="font-size:13px;font-weight:800;color:var(--ac-ink);">Chấm đọc tự động (Apple/Google)</div>
            <div style="font-size:12px;color:var(--ac-muted);">Trạng thái: <strong data-pr-voice-state>${isVoiceCloudAllowedForSettings(settings) ? 'Đang bật' : 'Đang tắt'}</strong> · Cần Cổng phụ huynh để thay đổi</div>
          </div>
          <button type="button" class="btn btn-sm btn-soft" data-pr-toggle-voice-cloud>${isVoiceCloudAllowedForSettings(settings) ? 'Tắt gửi giọng' : 'Bật gửi giọng'}</button>
        </div>
        ${(() => {
          const isExplicitAdult = settings.ageBand === 'adult';
          const telemetryOn = readTelemetryOptIn();
          return `
            <div data-pr-telemetry-card data-telemetry-locked="${isExplicitAdult ? '0' : '1'}" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:11px 13px;border-radius:12px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);margin-bottom:16px;">
              <div style="flex:1;min-width:220px;">
                <div style="font-size:13px;font-weight:800;color:var(--ac-ink);">Đóng góp thống kê ẩn danh phát hiện câu hỏi hỏng (tách biệt đồng bộ tài khoản)</div>
                <div style="font-size:12px;color:var(--ac-muted);line-height:1.45;">
                  Trạng thái: <strong data-pr-telemetry-state>${telemetryOn ? 'Đang bật (Người lớn tự chọn · lưu cục bộ)' : isExplicitAdult ? 'Đang tắt (mặc định)' : 'Khoá cứng tắt (bảo vệ trẻ em · chỉ mở cho hồ sơ Người lớn)'}</strong> · lưu nhãn cục bộ trên máy · 0 tên/email/đáp án gõ tự do · ngưỡng chống tái định danh ≥ 10 người học.
                </div>
              </div>
              <button type="button" class="btn btn-sm ${telemetryOn ? 'btn-comm' : 'btn-soft'}" data-pr-toggle-telemetry ${isExplicitAdult ? '' : 'disabled aria-disabled="true"'}>
                ${isExplicitAdult ? (telemetryOn ? 'Tắt đóng góp ẩn danh' : 'Bật đóng góp ẩn danh') : 'Đã khoá tắt'}
              </button>
            </div>
          `;
        })()}
        ${renderAppInstallCardHtml()}
        <div style="font-size:13px;font-weight:700;color:var(--ac-muted);margin-bottom:8px;">Mục tiêu mỗi ngày:</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;">
          ${([5, 10, 15, 20] as const)
            .map(
              (m) => `
            <button type="button" class="btn btn-sm ${settings.dailyGoalMinutes === m ? 'btn-comm' : 'btn-soft'}" data-pr-goal="${m}">${m} phút (${m * 5} XP)</button>
          `,
            )
            .join('')}
        </div>
        <div style="display:grid;gap:10px;padding-top:12px;border-top:1.5px solid var(--ac-border);">
          <details data-pr-details-diag style="padding:11px 13px;border-radius:12px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);">
            <summary style="cursor:pointer;font-size:13.5px;font-weight:800;color:var(--ac-ink);">Chẩn đoán Micro, Thiết bị &amp; Bộ nhớ đệm</summary>
            <div style="margin-top:10px;">
              ${(() => {
                const itp = evaluateSafariItpGuard({
                  isSignedIn: getAuthState().kind === 'signed-in',
                  progress,
                });
                const storageTierText =
                  itp.tier === 'cloud-protected'
                    ? '☁ Đã sao lưu đám mây'
                    : itp.tier === 'pwa-standalone'
                      ? '✓ Đã cài Màn hình chính (an toàn)'
                      : itp.tier === 'persisted-granted'
                        ? '✓ Lưu bền trình duyệt'
                        : itp.tier === 'at-risk-safari-tab'
                          ? '⚠ Tab Safari (dễ mất sau 7 ngày nghỉ)'
                          : 'Lưu cục bộ trên thiết bị';
                return `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:${envDiag.warningsVi.length ? '8px' : '0'};">
                  <span class="chip" data-pr-storage-tier="${itp.tier}">Lưu bền tiến độ: ${storageTierText}</span>
                  <span class="chip">Kết nối an toàn: ${envDiag.isSecureContext ? '✓' : '✕'}</span>
                  <span class="chip">Micro thu âm: ${envDiag.hasMicrophoneApi ? '✓' : '✕'}</span>
                  <span class="chip" data-pr-mic-perm="${currentMicPerm}">Quyền Micro: ${currentMicPerm === 'granted' ? 'Đã cấp ✓' : currentMicPerm === 'denied' ? 'Đang bị chặn ✕' : 'Sẽ hỏi khi học'}</span>
                  <span class="chip">Nhận dạng giọng nói: ${envDiag.hasSpeechRecognition ? '✓' : 'Thu âm tự nghe'}</span>
                  <span class="chip">Đọc mẫu giọng nói: ${envDiag.hasSpeechSynthesis ? '✓' : '✕'}</span>
                </div>
                ${(() => {
                  const persistDiag = getStoragePersistenceDiagnostics();
                  const quotaBytes = persistDiag.estimate?.quotaBytes ?? null;
                  const usageBytes = persistDiag.estimate?.usageBytes ?? 0;
                  const quotaText =
                    quotaBytes && quotaBytes > 0
                      ? `Bộ nhớ trình duyệt: ${(usageBytes / (1024 * 1024)).toFixed(1)} MB / ${(quotaBytes / (1024 * 1024)).toFixed(0)} MB (${Math.round((usageBytes / quotaBytes) * 100)}%)`
                      : 'Bộ nhớ đệm âm thanh & nét chữ có thể giải phóng bất cứ lúc nào mà không mất bài đã học.';
                  return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-top:8px;padding-top:8px;border-top:1px dashed var(--ac-border);">
                    <span data-pr-storage-quota style="font-size:12px;color:var(--ac-muted);font-weight:600;">${escapeHtml(quotaText)}</span>
                    <button type="button" class="btn btn-sm btn-soft" data-pr-purge-media-cache>Giải phóng đệm âm thanh &amp; nét chữ (giữ nguyên tiến độ)</button>
                  </div>`;
                })()}`;
              })()}
              ${
                currentMicPerm === 'denied'
                  ? (() => {
                      const guide = getMicPermissionRecoveryGuide();
                      return `<div data-pr-mic-guide style="margin-top:8px;padding:9px 11px;border-radius:10px;background:var(--ac-gold-soft);border:1px solid rgba(245,158,11,0.45);font-size:12px;color:var(--ac-ink-2);line-height:1.5;">
                        <strong style="color:var(--ac-ink);">${escapeHtml(guide.headlineVi)}</strong>
                        <div>${guide.stepsVi.slice(0, 2).map((s, idx) => `${idx + 1}. ${escapeHtml(s)}`).join(' · ')}</div>
                      </div>`;
                    })()
                  : ''
              }
              ${envDiag.warningsVi.map((w) => `<div style="font-size:12px;color:var(--ac-warn);font-weight:600;margin-top:3px;">• ${escapeHtml(w)}</div>`).join('')}
            </div>
          </details>

          <details data-pr-details-backup open style="padding:11px 13px;border-radius:12px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);">
            <summary style="cursor:pointer;font-size:13.5px;font-weight:800;color:var(--ac-ink);">Phụ huynh, Sao lưu JSON &amp; Chính sách</summary>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
              <a href="#/parents" class="btn btn-sm btn-comm" data-pr-parent-area>Khu vực phụ huynh</a>
              <a href="#/for-parents" class="btn btn-sm btn-soft" data-pr-for-parents>Dành cho phụ huynh</a>
              <button type="button" class="btn btn-sm btn-soft" data-pr-export>Tải bản sao lưu</button>
              <button type="button" class="btn btn-sm btn-soft" data-pr-import-btn>Nhập bản sao lưu</button>
              <input type="file" accept=".json" data-pr-import style="display:none;" />
              <a href="#/privacy" class="btn btn-sm btn-soft" data-pr-privacy-link>Chính sách bảo mật</a>
              <a href="#/terms" class="btn btn-sm btn-soft" data-pr-terms-link>Điều khoản &amp; Hoàn tiền</a>
            </div>
          </details>

          <details data-pr-details-danger style="padding:11px 13px;border-radius:12px;background:var(--ac-err-soft);border:1.5px solid var(--ac-err);">
            <summary style="cursor:pointer;font-size:13.5px;font-weight:800;color:var(--ac-err-deep);">Vùng nguy hiểm — Đặt lại &amp; Xóa dữ liệu</summary>
            <div style="font-size:12px;color:var(--ac-ink-2);margin-top:6px;line-height:1.45;">
              Tách riêng khỏi nút thông thường để tránh bấm nhầm. Các thao tác đặt lại/xóa đều yêu cầu xác nhận qua Cổng phụ huynh.
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
              <button type="button" class="btn btn-sm btn-soft" data-pr-re-onboard>Chạy lại chọn nhóm tuổi &amp; ngôn ngữ</button>
              <button type="button" class="btn btn-sm btn-soft" data-pr-reset-brain>Đặt lại độ khó bài học</button>
              <button type="button" class="btn btn-sm btn-soft" style="color:var(--ac-err-deep);border-color:var(--ac-err);font-weight:800;" data-pr-reset-all>Xóa toàn bộ tiến độ</button>
            </div>
          </details>
        </div>
      </section>
      </div>
    `;

    bindAppInstallControls(body, () => render());
    body.querySelectorAll<HTMLButtonElement>('[data-pr-zone-tab]').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        const nextTab = tabBtn.dataset.prZoneTab as typeof activeSettingsTab | undefined;
        if (!nextTab) return;
        activeSettingsTab = nextTab;
        audioService.playSfx('tap');
        body.querySelectorAll<HTMLButtonElement>('[data-pr-zone-tab]').forEach((b) => {
          const isAct = b.dataset.prZoneTab === activeSettingsTab;
          b.className = `btn btn-sm ${isAct ? 'btn-comm' : 'btn-soft'}`;
          b.setAttribute('aria-selected', isAct ? 'true' : 'false');
        });
        body.querySelectorAll<HTMLElement>('[data-pr-zone]').forEach((z) => {
          const zName = z.dataset.prZone;
          z.hidden = activeSettingsTab !== 'all' && zName !== activeSettingsTab;
        });
      });
    });
    const settingsSearchEl = body.querySelector<HTMLInputElement>('[data-pr-settings-search]');
    settingsSearchEl?.addEventListener('input', () => {
      settingsSearchQuery = settingsSearchEl.value;
      const q = settingsSearchQuery.trim().toLowerCase();
      body.querySelectorAll<HTMLElement>('[data-pr-zone]').forEach((z) => {
        if (!q) {
          const zName = z.dataset.prZone;
          z.hidden = activeSettingsTab !== 'all' && zName !== activeSettingsTab;
          return;
        }
        const matched = (z.textContent ?? '').toLowerCase().includes(q);
        z.hidden = !matched;
        if (matched) {
          z.querySelectorAll<HTMLDetailsElement>('details').forEach((d) => {
            if ((d.textContent ?? '').toLowerCase().includes(q)) d.open = true;
          });
        }
      });
    });
    body.querySelectorAll<HTMLButtonElement>('[data-pr-pref-rate]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const r = Number(btn.dataset.prPrefRate) as DefaultAudioRate;
        updateStudyPrefs({ defaultAudioRate: r });
        audioService.playSfx('toggle');
        render();
      });
    });
    body.querySelector('[data-pr-pref-autoplay]')?.addEventListener('click', () => {
      const cur = getStudyPrefs();
      updateStudyPrefs({ autoPlayQuestionAudio: !cur.autoPlayQuestionAudio });
      audioService.playSfx('toggle');
      render();
    });
    body.querySelector('[data-pr-pref-haptics]')?.addEventListener('click', () => {
      const cur = getStudyPrefs();
      updateStudyPrefs({ hapticsEnabled: !cur.hapticsEnabled });
      audioService.playSfx('toggle');
      render();
    });
    body.querySelector('[data-pr-pref-ai-orb]')?.addEventListener('click', () => {
      const cur = getStudyPrefs();
      updateStudyPrefs({ showFloatingAiOrb: !cur.showFloatingAiOrb });
      audioService.playSfx('toggle');
      render();
    });
    body.querySelector('[data-pr-pref-auto-night]')?.addEventListener('click', () => {
      const cur = getStudyPrefs();
      const nextOn = !cur.autoNightMode;
      updateStudyPrefs({ autoNightMode: nextOn, manualBackdropOverrideDate: '' });
      if (nextOn) syncAutoNightBackdropIfEnabled();
      audioService.playSfx('toggle');
      render();
    });
    body.querySelector<HTMLInputElement>('[data-pr-reminder-time]')?.addEventListener('change', (ev) => {
      const val = (ev.target as HTMLInputElement).value;
      if (val) updateStudyPrefs({ reminderTimeHHMM: val });
    });
    body.querySelector('[data-pr-download-ics]')?.addEventListener('click', () => {
      const hhmm =
        body.querySelector<HTMLInputElement>('[data-pr-reminder-time]')?.value || getStudyPrefs().reminderTimeHHMM;
      updateStudyPrefs({ reminderTimeHHMM: hhmm });
      const ok = downloadDailyReminderIcs(hhmm, settings.learnerName);
      syncNotice = ok
        ? `Đã tải tệp lịch nhắc học lúc ${hhmm} (.ics) — mở tệp vừa tải để thêm vào Apple Calendar / Google Calendar nhé!`
        : 'Trình duyệt hiện chưa hỗ trợ tải tệp lịch .ics trực tiếp.';
      audioService.playSfx('ok');
      render();
    });
    body.querySelectorAll<HTMLElement>('[data-pr-auth]').forEach((b) => {
      b.addEventListener('click', () => {
        openAuthModalWithComplianceGate(settings, {
          initialTab: b.dataset.prAuth as 'google' | 'email',
          onSuccess: () => render(),
        });
      });
    });
    body.querySelector('[data-sync-flush-now]')?.addEventListener('click', async () => {
      const res = await flushCloudSyncQueueNow();
      syncNotice = res.ok
        ? 'Đã lưu toàn bộ bài học mới nhất lên đám mây!'
        : (res.error ?? 'Chưa lưu lên mây được lúc này — bài học vẫn nằm an toàn trên máy và sẽ tự gửi lại khi có mạng.');
      render();
    });
    body.querySelector<HTMLButtonElement>('[data-pr-start-retention-check]')?.addEventListener('click', (e) => {
      const key = (e.currentTarget as HTMLElement).dataset.prStartRetentionCheck;
      if (key) void startDue14DayRetentionCheck(key);
    });
    body.querySelector('[data-pr-ret-cancel]')?.addEventListener('click', () => {
      activeRetUnitKey = null;
      activeRetQuestions = [];
      render();
    });
    const submitRetentionAnswer = async (userAnswer: string) => {
      const q = activeRetQuestions[activeRetIdx];
      if (!q || !activeRetUnitKey) return;
      const norm = (s: string) => s.trim().toLowerCase().replace(/[.,!?。，！？\s]+/g, '');
      const ok = norm(userAnswer) === norm(q.answer);
      activeRetOutcomes.push({
        itemId: q.itemId,
        lang: q.lang,
        targetText: q.targetText,
        phonetic: q.targetPhonetic,
        meaningVi: q.kind === 'listen-recall' ? q.answer : q.promptVi,
        ok,
      });
      activeRetInput = '';
      if (activeRetIdx + 1 >= activeRetQuestions.length) {
        const res = await record14DayRetentionCheckResult(activeRetUnitKey, activeRetOutcomes);
        const latest = await ensureProgress();
        progress.retentionCheckDone = latest.retentionCheckDone;
        activeRetDoneMsg = `Đã hoàn thành kiểm tra trì hoãn 14 ngày (${res.correct}/${res.total} đúng · ${res.fsrsLapsedCount} từ sai đã đẩy lên ôn ngay).`;
        activeRetUnitKey = null;
        activeRetQuestions = [];
        render();
        return;
      }
      activeRetIdx += 1;
      render();
    };
    body.querySelectorAll<HTMLButtonElement>('[data-pr-ret-play]').forEach((b) => {
      b.addEventListener('click', () => {
        const cur = activeRetQuestions[activeRetIdx];
        if (!cur) return;
        const rate = Number(b.dataset.prRetPlay) || 1;
        const speakFallback = () => {
          if (cur.lang === 'zh') speakChineseTts(cur.targetText, rate);
          else speakLangText(cur.lang, cur.targetText, rate);
        };
        if (cur.audio) {
          void audioService.play(cur.audio, rate).then((ok) => {
            if (!ok) speakFallback();
          });
          return;
        }
        speakFallback();
      });
    });
    body.querySelectorAll<HTMLButtonElement>('[data-pr-ret-pick]').forEach((b) => {
      b.addEventListener('click', () => {
        void submitRetentionAnswer(b.dataset.prRetPick ?? '');
      });
    });
    const retInputEl = body.querySelector<HTMLInputElement>('[data-pr-ret-input]');
    retInputEl?.addEventListener('input', () => {
      activeRetInput = retInputEl.value;
    });
    body.querySelector('[data-pr-ret-submit]')?.addEventListener('click', () => {
      void submitRetentionAnswer(retInputEl?.value ?? activeRetInput);
    });

    body.querySelector('[data-pr-share-card]')?.addEventListener('click', async () => {
      const auth = getAuthState();
      const refCode = auth.kind === 'signed-in' ? auth.user.uid.slice(0, 8) : undefined;
      const res = await shareOrDownloadAchievementCard({
        learnerName: settings.learnerName || 'Học viên Yubao',
        streakDays: progress.streak,
        totalXp: progress.xp,
        zhPct: zhScore.coverage.coveragePct,
        enPct: enScore.coverage.coveragePct,
        jaPct: jaScore.coverage.coveragePct,
        zhWords: zhScore.coverage.symbolsMastered,
        enSymbols: enScore.coverage.symbolsMastered,
        jaSymbols: jaScore.coverage.symbolsMastered,
        refCode,
      });
      syncNotice = res.messageVi;
      render();
    });
    body.querySelector('[data-pr-copy-invite]')?.addEventListener('click', async () => {
      const auth = getAuthState();
      const refCode = auth.kind === 'signed-in' ? auth.user.uid.slice(0, 8) : undefined;
      const invite = buildReferralShareText({
        learnerName: settings.learnerName || 'Mình',
        streakDays: progress.streak,
        refCode,
      });
      try {
        if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
          await navigator.share({
            title: 'Yubao Lang — Tự học Trung · Anh · Nhật miễn phí 100%',
            text: invite.text,
            url: invite.url,
          });
          syncNotice = 'Đã chia sẻ link học miễn phí Yubao Lang!';
          render();
          return;
        }
      } catch {
        // Fallback sang copy clipboard
      }
      try {
        await navigator.clipboard.writeText(invite.text);
        syncNotice = 'Đã sao chép lời mời & link yubao.online — dán vào Zalo / Messenger để rủ bạn cùng học nhé!';
      } catch {
        syncNotice = invite.url;
      }
      render();
    });
    body.querySelector('[data-pr-copy-cert]')?.addEventListener('click', async () => {
      const txt = `Yubao Lang — Tóm tắt tiến độ học của ${settings.learnerName}: Tiếng Trung (Đã học ${zhScore.coverage.coveragePct}% · Kiểm tra ${zhScore.verified.mockBestPct}% · Mục tiêu giao tiếp ${zhScore.canDo.unlockedCount}/4) · Tiếng Anh (Đã học ${enScore.coverage.coveragePct}% · Kiểm tra ${enScore.verified.mockBestPct}% · Mục tiêu giao tiếp ${enScore.canDo.unlockedCount}/4) · Tiếng Nhật (Đã học ${jaScore.coverage.coveragePct}% · Kiểm tra ${jaScore.verified.mockBestPct}% · Mục tiêu giao tiếp ${jaScore.canDo.unlockedCount}/4). (Thống kê tiến độ tự học trong ứng dụng Yubao Lang, không phải chứng chỉ khảo thí HSK/CEFR/JLPT.)`;
      try {
        await navigator.clipboard.writeText(txt);
        syncNotice = 'Đã sao chép tóm tắt tiến độ học vào bộ nhớ tạm!';
      } catch {
        syncNotice = txt;
      }
      render();
    });
    body.querySelector('[data-pr-purge-media-cache]')?.addEventListener('click', async () => {
      const res = await checkQuotaAndPurgeMediaCaches({ threshold: 0 });
      syncNotice =
        res.deletedCaches.length > 0
          ? `Đã giải phóng ${res.deletedCaches.length} kho đệm âm thanh & nét chữ (giữ nguyên 100% tiến độ học và thẻ ôn).`
          : 'Đã dọn kiểm tra bộ nhớ đệm âm thanh & nét chữ — toàn bộ tiến độ học vẫn được giữ nguyên.';
      render();
    });
    body.querySelector('[data-pr-reset-brain]')?.addEventListener('click', () => {
      // Wave 15 (#6): Đặt lại độ khó phải qua Cổng phụ huynh trước khi mở hộp xác nhận
      openParentGateModal({
        actionLabelVi: 'đặt lại độ khó bài học cho cả 3 ngôn ngữ',
        requireFresh: true,
        onPass: () => {
          openConfirmActionModal({
            modalKey: 'reset-irt',
            titleVi: 'Đặt lại độ khó bài học cho cả 3 ngôn ngữ?',
            bodyVi:
              'Thao tác này sẽ đưa mức độ khó gợi ý bài học của cả Tiếng Trung, Tiếng Anh và Tiếng Nhật về mặc định ban đầu. Tiến độ bài đã xong, điểm XP và thẻ ôn tập vẫn được giữ nguyên.',
            confirmLabelVi: 'Xác nhận đặt lại',
            cancelLabelVi: 'Giữ nguyên',
            danger: true,
            onConfirm: () => {
              resetAllBrainStates();
              syncNotice = 'Đã đặt lại độ khó gợi ý bài học về mức mặc định cho cả 3 ngôn ngữ.';
              render();
            },
          });
        },
      });
    });
    body.querySelector('[data-pr-reset-all]')?.addEventListener('click', () => {
      openParentGateModal({
        actionLabelVi: 'xóa toàn bộ tiến độ học (cục bộ và đám mây)',
        requireFresh: true,
        onPass: () => {
          openConfirmActionModal({
            modalKey: 'reset-all-progress',
            titleVi: 'Xác nhận xóa toàn bộ tiến độ học?',
            bodyVi:
              'Thao tác này sẽ xóa sạch toàn bộ bài đã hoàn thành, điểm XP, Ngọc, chuỗi ngày học và thẻ ôn trên thiết bị này (và bản sao lưu đám mây nếu đang đăng nhập). Không thể hoàn tác.',
            confirmLabelVi: 'Xóa toàn bộ tiến độ',
            cancelLabelVi: 'Giữ lại dữ liệu',
            danger: true,
            onConfirm: async () => {
              const res = await resetAllProgressAndCloud();
              const msg = res.ok
                ? 'Đã xóa sạch toàn bộ tiến độ học trên máy và trên tài khoản của bạn.'
                : (res.error ?? 'Bài học trên máy đã được dọn sạch, còn phần trên mây chưa xóa kịp vì mất kết nối — bạn thử lại khi có mạng nhé.');
              try {
                window.sessionStorage?.setItem('yubao-profile-flash-v1', msg);
              } catch {
                // ignore
              }
              syncNotice = msg;
              window.dispatchEvent(new HashChangeEvent('hashchange'));
            },
          });
        },
      });
    });
    body.querySelector('[data-pr-password-toggle]')?.addEventListener('click', () => {
      showPasswordPanel = !showPasswordPanel;
      pwNotice = '';
      pwNoticeIsErr = false;
      render();
    });
    body.querySelector('[data-pr-password-cancel]')?.addEventListener('click', () => {
      showPasswordPanel = false;
      pwCurrent = '';
      pwNew = '';
      pwConfirm = '';
      pwNotice = '';
      pwNoticeIsErr = false;
      render();
    });
    body.querySelector<HTMLInputElement>('[data-pr-pw-current]')?.addEventListener('input', (ev) => {
      pwCurrent = (ev.target as HTMLInputElement).value;
    });
    body.querySelector<HTMLInputElement>('[data-pr-pw-new]')?.addEventListener('input', (ev) => {
      pwNew = (ev.target as HTMLInputElement).value;
    });
    body.querySelector<HTMLInputElement>('[data-pr-pw-confirm]')?.addEventListener('input', (ev) => {
      pwConfirm = (ev.target as HTMLInputElement).value;
    });
    body.querySelector<HTMLFormElement>('[data-pr-password-form]')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (pwBusy) return;
      pwCurrent = body.querySelector<HTMLInputElement>('[data-pr-pw-current]')?.value ?? pwCurrent;
      pwNew = body.querySelector<HTMLInputElement>('[data-pr-pw-new]')?.value ?? pwNew;
      pwConfirm = body.querySelector<HTMLInputElement>('[data-pr-pw-confirm]')?.value ?? pwConfirm;
      if (pwNew.length < 6) {
        pwNotice = 'Mật khẩu mới cần tối thiểu 6 ký tự.';
        pwNoticeIsErr = true;
        render();
        return;
      }
      if (pwNew !== pwConfirm) {
        pwNotice = 'Hai lần nhập mật khẩu mới chưa khớp nhau.';
        pwNoticeIsErr = true;
        render();
        return;
      }
      pwBusy = true;
      pwNotice = '';
      pwNoticeIsErr = false;
      render();
      const res = await setOrChangeAccountPassword({
        newPassword: pwNew,
        currentPassword: pwCurrent || undefined,
      });
      pwBusy = false;
      if (res.ok) {
        pwCurrent = '';
        pwNew = '';
        pwConfirm = '';
        showPasswordPanel = false;
        syncNotice =
          res.mode === 'linked'
            ? 'Đã cài đặt mật khẩu thành công! Từ giờ bạn có thể đăng nhập bằng cả Google lẫn Email + Mật khẩu.'
            : 'Đã cập nhật mật khẩu đăng nhập mới thành công!';
      } else {
        pwNotice = res.error ?? 'Chưa cập nhật được mật khẩu lúc này — bạn thử lại nhé.';
        pwNoticeIsErr = true;
      }
      render();
    });
    body.querySelector('[data-pr-delete-account]')?.addEventListener('click', () => {
      requestDeleteAccountFlow({
        onDeleted: () => {
          const msg = 'Đã xoá vĩnh viễn tài khoản và toàn bộ dữ liệu. Ứng dụng đã chuyển về chế độ Khách sạch.';
          try {
            window.sessionStorage?.setItem('yubao-profile-flash-v1', msg);
          } catch {
            // ignore
          }
          window.dispatchEvent(new HashChangeEvent('hashchange'));
        },
      });
    });
    body.querySelector('[data-pr-re-onboard]')?.addEventListener('click', () => {
      openParentGateModal({
        actionLabelVi: 'chạy lại chọn nhóm tuổi & ngôn ngữ',
        requireFresh: true,
        onPass: () => {
          try {
            window.sessionStorage?.setItem('yubao-re-onboard-verified', '1');
            window.sessionStorage?.removeItem('yubao-onboarding-draft-v1');
          } catch {
            // ignore
          }
          window.location.hash = '#/welcome';
        },
      });
    });
    body.querySelector('[data-pr-sync]')?.addEventListener('click', async () => {
      const r = await syncCloudProgress();
      syncNotice = r.ok
        ? 'Đã đồng bộ xong tiến độ giữa máy này và đám mây!'
        : (r.error ?? 'Chưa đồng bộ được lúc này — bài học trên máy vẫn an toàn, bạn thử bấm lại khi mạng ổn định nhé.');
      await refreshAllProfileData();
    });
    body.querySelector('[data-pr-logout]')?.addEventListener('click', () => {
      const openConfirm = () => {
        openSignOutConfirmModal({
          onSignedOut: ({ forcedWithoutSync }) => {
            syncNotice = forcedWithoutSync
              ? 'Đã đăng xuất về chế độ Khách. Toàn bộ dữ liệu đã đồng bộ trước đó trên tài khoản của bạn vẫn còn nguyên trên đám mây — bấm Đăng nhập bất cứ lúc nào để quay lại!'
              : 'Đã đồng bộ và đăng xuất an toàn về chế độ Khách. Toàn bộ tiến độ tài khoản của bạn vẫn được giữ nguyên trên đám mây — bấm Đăng nhập bất cứ lúc nào để quay lại!';
            void refreshAllProfileData();
          },
        });
      };
      if (isChildAgeBand(resolveEffectiveAgeBand(settings))) {
        openParentGateModal({
          actionLabelVi: 'đăng xuất tài khoản khỏi thiết bị này',
          onPass: openConfirm,
        });
      } else {
        openConfirm();
      }
    });
    body.querySelectorAll<HTMLButtonElement>('[data-pr-badge]').forEach((badgeBtn) => {
      badgeBtn.addEventListener('click', () => {
        const id = badgeBtn.dataset.prBadge ?? null;
        expandedBadgeId = expandedBadgeId === id ? null : id;
        render();
      });
    });
    const nameInputEl = body.querySelector<HTMLInputElement>('[data-pr-name]');
    const nameCountEl = body.querySelector<HTMLElement>('[data-pr-name-count]');
    nameInputEl?.addEventListener('input', () => {
      if (nameCountEl) nameCountEl.textContent = `${nameInputEl.value.length}/40`;
      if (nameNoticeIsErr && nameInputEl.value.trim().length > 0) {
        nameNotice = '';
        nameNoticeIsErr = false;
        body.querySelector('[data-pr-name-msg]')?.remove();
      }
    });
    body.querySelector('[data-pr-test-en]')?.addEventListener('click', () => {
      speakLangText('en', 'Hello! Welcome to Yubao Language Academy.', 0.96, undefined, undefined, 'audio/en/c82bf3bf6d21.mp3');
    });
    const syncShellToggles = () => {
      const furiBtn = root.querySelector<HTMLElement>('[data-toggle-ja-furi] span');
      if (furiBtn) furiBtn.textContent = `Furigana: ${getJapaneseFuriganaEnabled() ? 'Bật' : 'Tắt'}`;
      const accBtn = root.querySelector<HTMLElement>('[data-toggle-en-accent] span');
      if (accBtn) accBtn.textContent = getEnglishAccent() === 'en-GB' ? 'Giọng UK' : 'Giọng US';
      const glyphSpan = root.querySelector<HTMLElement>('[data-toggle-script-glyph]');
      const labelSpan = root.querySelector<HTMLElement>('[data-toggle-script-label]');
      const isTrad = getHanziScriptMode() === 'traditional';
      if (glyphSpan) glyphSpan.textContent = isTrad ? '繁' : '简';
      if (labelSpan) labelSpan.textContent = isTrad ? 'Phồn thể' : 'Giản thể';
    };
    body.querySelector('[data-pr-en-accent]')?.addEventListener('click', () => {
      setEnglishAccent(getEnglishAccent() === 'en-GB' ? 'en-US' : 'en-GB');
      syncShellToggles();
      render();
    });
    body.querySelector('[data-pr-test-ja]')?.addEventListener('click', () => {
      // Truyền thẳng đường dẫn MP3 tiếng Nhật đóng gói ("こんにちは") để phát đồng bộ ngay trong user gesture, không bị chặn tự phát khi chờ tải manifest
      speakLangText('ja', 'こんにちは', 0.95, undefined, undefined, 'audio/ja/20427a708c3f.mp3');
    });
    body.querySelector('[data-pr-ja-furi]')?.addEventListener('click', () => {
      const nextFuri = !getJapaneseFuriganaEnabled();
      setJapaneseFuriganaEnabled(nextFuri);
      setLangHintsPreference('ja', nextFuri);
      syncShellToggles();
      render();
    });
    body.querySelector('[data-pr-test-zh]')?.addEventListener('click', () => {
      void audioService.playDetailed('audio/zh/35d8f5946cf0.mp3', { rate: 0.94, callOnEndOnFailure: false }).then((res) => {
        if (!res.ok && res.reason !== 'superseded' && res.reason !== 'autoplay-blocked') {
          speakChineseTts('你好！欢迎来到 Yubao。', 0.94);
        }
      });
    });
    body.querySelector('[data-pr-zh-script]')?.addEventListener('click', () => {
      audioService.playSfx('toggle');
      setHanziScriptMode(getHanziScriptMode() === 'traditional' ? 'simplified' : 'traditional');
      syncShellToggles();
      render();
    });
    body.querySelector('[data-pr-sfx]')?.addEventListener('click', () => {
      const cur = typeof audioService.isSfxEnabled === 'function' ? audioService.isSfxEnabled() : true;
      const next = !cur;
      audioService.setSfxEnabled?.(next);
      if (next) audioService.playSfx?.('toggle');
      render();
    });
    body.querySelectorAll<HTMLButtonElement>('[data-backdrop-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextBd = btn.dataset.backdropPick as BackdropId | undefined;
        if (!nextBd) return;
        applyBackdropEverywhere(nextBd, 'ProfileScreen:backdrop');
        recordManualBackdropChoice(nextBd);
        audioService.playSfx('toggle');
        render();
      });
    });
    body.querySelector('[data-pr-font-scale]')?.addEventListener('click', () => {
      const cur = getAccessibilityPrefs();
      setFontScale(cur.fontScale === 'large' ? 'normal' : 'large');
      render();
    });
    body.querySelector('[data-pr-deaf-mode]')?.addEventListener('click', () => {
      const cur = getAccessibilityPrefs();
      setDeafFriendlyMode(!cur.deafFriendlyMode);
      render();
    });
    body.querySelector('[data-pr-save-name]')?.addEventListener('click', async () => {
      const raw = (body.querySelector<HTMLInputElement>('[data-pr-name]')?.value ?? '').trim();
      if (!raw) {
        nameNoticeIsErr = true;
        nameNotice = `Tên hiển thị không được để trống — đã giữ nguyên tên cũ "${settings.learnerName}".`;
        syncNotice = nameNotice;
        render();
        return;
      }
      const val = sanitizeLearnerName(raw);
      // Wave 15 (#7): Chặn trùng tên với hồ sơ khác trên cùng thiết bị
      const roster = loadFamilyRoster();
      const lowerVal = val.toLowerCase();
      const dup = roster.profiles.find(
        (p) => p.id !== roster.activeProfileId && p.name.trim().toLowerCase() === lowerVal,
      );
      if (dup) {
        nameNoticeIsErr = true;
        nameNotice = `Tên "${val}" đã được dùng cho một hồ sơ khác trên máy — hãy chọn tên khác để tránh nhầm lẫn.`;
        syncNotice = nameNotice;
        render();
        return;
      }
      const saved = await saveSettings({ learnerName: val });
      settings.learnerName = val;
      syncActiveProfileMetaFromSettings(saved);
      // Cụm N (83): Nếu tên bị cắt gọn hoặc loại bỏ ký tự đặc biệt so với chuỗi người dùng gõ, thông báo rõ thay vì cắt im lặng
      const wasModified = val !== raw.replace(/\s+/g, ' ').trim();
      nameNoticeIsErr = false;
      nameNotice = wasModified
        ? `Tên hiển thị đã được chuẩn hoá thành "${val}" (tối đa 40 ký tự, không chứa ký tự đặc biệt).`
        : `Đã cập nhật tên hiển thị thành "${val}".`;
      syncNotice = nameNotice;
      render();
    });
    body.querySelectorAll<HTMLElement>('[data-pr-age-band]').forEach((b) => {
      b.addEventListener('click', () => {
        const nextBand = normalizeAgeBand(b.dataset.prAgeBand);
        if (!nextBand) return;
        // Audit P1: Bấm lại đúng nhóm tuổi đang chọn thì không mở Cổng phụ huynh / không báo đổi giả
        if (nextBand === resolveEffectiveAgeBand(settings)) return;
        openParentGateModal({
          actionLabelVi: `đổi nhóm tuổi hồ sơ sang "${getAgeBandPolicy(nextBand).labelVi}"`,
          requireFresh: true,
          onPass: async () => {
            await switchAgeBandSafely(nextBand);
            const saved = await ensureSettings();
            settings.ageBand = saved.ageBand;
            settings.track = saved.track;
            settings.sessionLimitMinutes = saved.sessionLimitMinutes;
            const msg = `Đã chuyển sang nhóm tuổi "${getAgeBandPolicy(nextBand).labelVi}" (giữ nguyên giới hạn phiên đã đặt).`;
            try {
              window.sessionStorage?.setItem('yubao-profile-flash-v1', msg);
            } catch {
              // ignore
            }
            window.dispatchEvent(new HashChangeEvent('hashchange'));
          },
        });
      });
    });
    body.querySelector('[data-pr-toggle-voice-cloud]')?.addEventListener('click', () => {
      const curAllowed = isVoiceCloudAllowedForSettings(settings);
      openParentGateModal({
        actionLabelVi: curAllowed ? 'tắt gửi giọng nói chấm phát âm' : 'bật gửi giọng nói chấm phát âm (Apple/Google)',
        requireFresh: true,
        onPass: async () => {
          const next = !curAllowed;
          const saved = await saveSettings({ voiceCloudAllowed: next });
          settings.voiceCloudAllowed = next;
          syncActiveProfileMetaFromSettings(saved);
          syncNotice = next
            ? 'Đã bật chấm phát âm bằng nhận dạng giọng nói cho hồ sơ hiện tại.'
            : 'Đã tắt gửi giọng nói chấm phát âm cho hồ sơ hiện tại.';
          render();
        },
      });
    });
    body.querySelector<HTMLButtonElement>('[data-pr-toggle-telemetry]')?.addEventListener('click', async () => {
      if (settings.ageBand !== 'adult') {
        settings.anonymousContentTelemetryOptIn = false;
        await saveSettings({ anonymousContentTelemetryOptIn: false }).catch(() => {});
        syncNotice = 'Hồ sơ trẻ em hoặc chưa chọn độ tuổi luôn tắt sẵn thống kê ẩn danh để bảo vệ an toàn cho bé.';
        render();
        return;
      }
      const next = !readTelemetryOptIn();
      // Wave 15 (#6): Công tắc thống kê ẩn danh qua Cổng phụ huynh ở mọi hồ sơ
      openParentGateModal({
        actionLabelVi: next ? 'bật đóng góp thống kê ẩn danh phát hiện câu hỏi hỏng' : 'tắt đóng góp thống kê ẩn danh',
        requireFresh: true,
        onPass: async () => {
          settings.anonymousContentTelemetryOptIn = next;
          syncNotice = next
            ? 'Đã bật đóng góp thống kê ẩn danh phát hiện câu hỏi hỏng (lưu nhãn cục bộ trên máy, 0 thông tin cá nhân, 0 đáp án gõ tự do).'
            : 'Đã tắt đóng góp thống kê ẩn danh và dọn sạch hàng đợi thống kê cục bộ.';
          render();
          const saved = await saveSettings({ anonymousContentTelemetryOptIn: next }).catch(() => null);
          if (saved) {
            settings.anonymousContentTelemetryOptIn = saved.anonymousContentTelemetryOptIn;
            render();
          }
        },
      });
    });
    body.querySelectorAll<HTMLElement>('[data-pr-goal]').forEach((b) => {
      b.addEventListener('click', async () => {
        const m = (Number(b.dataset.prGoal) || 10) as 5 | 10 | 15 | 20;
        const saved = await saveSettings({ dailyGoalMinutes: m });
        settings.dailyGoalMinutes = saved.dailyGoalMinutes;
        const msg = `Đã áp dụng mục tiêu mỗi ngày: ${m} phút (${m * 5} XP).`;
        syncNotice = msg;
        body = renderAppShell({ root, lang: settings.activeLang ?? 'zh', progress, settings });
        render();
      });
    });
    body.querySelector('[data-pr-export]')?.addEventListener('click', () => {
      openParentGateModal({
        actionLabelVi: 'tải file sao lưu dữ liệu JSON',
        requireFresh: true,
        onPass: async () => {
          const data = signBackupEnvelope(await exportFullBackup());
          const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `yubao-lang-backup-${new Date().toISOString().slice(0, 10)}.json`;
          a.click();
          URL.revokeObjectURL(url);
        },
      });
    });
    body.querySelector('[data-pr-import-btn]')?.addEventListener('click', () => {
      openParentGateModal({
        actionLabelVi: 'nhập file sao lưu JSON vào hồ sơ',
        requireFresh: true,
        onPass: () => {
          body.querySelector<HTMLInputElement>('[data-pr-import]')?.click();
        },
      });
    });
    body.querySelector<HTMLInputElement>('[data-pr-import]')?.addEventListener('change', async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      if (file.size > MAX_BACKUP_BYTES) {
        syncNotice = 'Tệp sao lưu lớn hơn mức cho phép (tối đa 512 KB) nên chưa mở được — bạn chọn đúng tệp sao lưu vừa tải từ Yubao Lang nhé.';
        render();
        return;
      }
      try {
        const res = await importBackupSafely(await file.text(), { mode: 'merge', requireIntegrityChecksum: true });
        if (res.ok) {
          syncNotice = res.isOlderThanLocal
            ? 'File sao lưu cũ hơn tiến độ hiện tại — đã GỘP an toàn để bảo toàn toàn bộ bài học và lịch ôn mới hơn!'
            : 'Đã kiểm tra xong tệp sao lưu và khôi phục an toàn toàn bộ tiến độ học của bạn!';
          await refreshAllProfileData();
          return;
        } else {
          syncNotice = res.error ?? 'Tệp sao lưu này chưa đúng định dạng hoặc bị thiếu dữ liệu — tiến độ hiện tại trên máy vẫn giữ nguyên, bạn chọn tệp khác nhé.';
        }
        render();
      } catch {
        syncNotice = 'Không đọc được tệp sao lưu này — tiến độ hiện tại trên máy vẫn an toàn, bạn thử chọn lại đúng tệp .json đã xuất từ ứng dụng nhé.';
        render();
      }
    });

    cleanupAdvisorCard?.();
    cleanupAdvisorCard = null;
    const prAdvSlot = body.querySelector<HTMLElement>('[data-pr-advisor-slot]');
    const prBand = resolveEffectiveAgeBand(settings);
    if (prAdvSlot && prBand !== '4-6') {
      const advisorLang = settings.activeLang ?? 'zh';
      const studiedForLang = allCardsInit.filter((c) => {
        if (advisorLang === 'en') return c.tags.some((t) => t.startsWith('en-'));
        if (advisorLang === 'ja') return c.tags.some((t) => t.startsWith('ja-'));
        return !c.tags.some((t) => t.startsWith('en-') || t.startsWith('ja-'));
      });
      cleanupAdvisorCard = mountWeaknessAdvisorCard(prAdvSlot, {
        lang: advisorLang,
        ageBand: prBand,
        variant: 'compact',
        taughtZhWords:
          advisorLang === 'zh'
            ? studiedForLang.map((c) => ({
                id: c.itemId,
                hanzi: c.hanzi,
                pinyin: c.pinyin,
                meaningVi: c.meaningVi,
                radical: '',
                level: 1,
                audio: c.audio,
                examples: c.example ? [c.example] : [],
              }))
            : [],
        taughtLangWords:
          advisorLang !== 'zh'
            ? studiedForLang.map((c) => ({
                id: c.itemId,
                unitId: 1,
                text: c.hanzi,
                phonetic: c.pinyin,
                meaningVi: c.meaningVi,
                example: c.example
                  ? { target: c.example.hanzi, reading: c.example.pinyin, vi: c.example.vi }
                  : { target: c.hanzi, vi: c.meaningVi },
              }))
            : [],
      });
    }
  };

  let disposed = false;
  let lastAuthSig = `${getAuthState().kind}:${(() => {
    const a = getAuthState();
    return a.kind === 'signed-in' ? `${a.user.uid}:${a.syncStatus ?? ''}:${a.lastSyncError ?? ''}` : '';
  })()}`;
  const unsubAuth = onAuthState((nextAuth) => {
    if (disposed) return;
    const nextSig = `${nextAuth.kind}:${nextAuth.kind === 'signed-in' ? `${nextAuth.user.uid}:${nextAuth.syncStatus ?? ''}:${nextAuth.lastSyncError ?? ''}` : ''}`;
    if (nextSig !== lastAuthSig) {
      lastAuthSig = nextSig;
      void refreshAllProfileData();
    }
  });
  const unsubInstall = subscribeAppInstallChange(() => {
    if (!disposed) render();
  });
  const onBackdropChanged = () => {
    if (disposed) return;
    render();
  };
  window.addEventListener(BACKDROP_CHANGE_EVENT, onBackdropChanged);
  render();
  return () => {
    disposed = true;
    cleanupAdvisorCard?.();
    unsubAuth();
    unsubInstall();
    window.removeEventListener(BACKDROP_CHANGE_EVENT, onBackdropChanged);
    stopLangSpeech();
  };
}
