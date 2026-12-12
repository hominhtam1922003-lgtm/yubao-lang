/**
 * Kho Hồ Sơ Con Độc Lập & Tổng Kết Tuần Cho Phụ Huynh (`parentProfileStore.ts` — DT2-006):
 * - Một tài khoản phụ huynh tạo được nhiều hồ sơ con độc lập (tối đa 6 hồ sơ), mỗi hồ sơ có tên, màu đại diện,
 *   nhóm tuổi (`4-6` / `7-11` / `12+` / `adult`), giới hạn phiên mềm và khoá nội dung riêng.
 * - Khi chuyển hồ sơ con, toàn bộ dữ kiện học (IndexedDB cards/progress/settings + ZH/EN/JA + Brain + Daily Quests)
 *   được chụp và hoán đổi trọn gói — 0 nhiễu chéo tiến độ hay lịch ôn FSRS giữa các con!
 * - Tổng kết tuần cho phụ huynh đọc 100% từ dữ kiện học có thật:
 *   + Đơn vị tuần (7 ngày gần nhất); < 2 buổi/tuần hiển thị rõ "Chưa đủ dữ kiện để kết luận".
 *   + Mở đầu bằng tiến bộ thật · dịch mã lỗi thành lời đời thường (tối đa 1 ví dụ) · kèm mục "Ba mẹ giúp con ôn ở nhà".
 *   + TUYỆT ĐỐI không điểm số so sánh, không θ (theta), không XP xếp hạng, không đối thủ giả, không danh sách từng câu sai.
 */

import {
  getAgeBandPolicy,
  getAllowedTracksForSettings,
  getEffectiveSessionLimitMinutes,
  isChildAgeBand,
  isVoiceCloudAllowedForSettings,
  MAX_SESSION_LIMIT_MINUTES,
  MIN_SESSION_LIMIT_MINUTES,
  normalizeAgeBand,
  resolveEffectiveAgeBand,
  resolveSafeTrackForSettings,
  type AgeBand,
} from './ageBandPolicy';
import {
  applyBackupLocally,
  clearAllLocalLearningData,
  exportFullBackup,
  type LangCloudBackup,
} from './authService';
import { CURRENT_ONBOARDING_VERSION, type CurriculumTrack } from './db';
import { purgeAllRecordedBuffers } from './recorder';
import { sanitizeLearnerName } from './securityGuard';
import { ensureSettings, saveSettings } from './srsEngine';
import { applyThemeEverywhere, getActiveTheme } from './themeSync';
import { emitProgressMutated } from './storageGuard';
import { safeScopedGetItem, safeScopedRemoveItem, safeScopedSetItem } from './storageGuard';
import { getTrustedIsoDate, getTrustedNowIso, shiftIsoDate } from './trustedClock';

export const MAX_CHILD_PROFILES = 6;
const FAMILY_ROSTER_BASE_KEY = 'yubao-family-roster-v1';
const FAMILY_SNAP_PREFIX = 'yubao-family-snap-v1:';

export interface ChildProfileMeta {
  id: string;
  name: string;
  avatarColor: string;
  ageBand: AgeBand;
  sessionLimitMinutes?: number;
  /** True nếu phụ huynh đã tự chọn mức phút phiên riêng (giữ lại khi đổi nhóm tuổi — Cụm I #58). */
  sessionLimitCustom?: boolean;
  lockedTracks: CurriculumTrack[];
  voiceCloudAllowed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FamilyRosterState {
  activeProfileId: string | null;
  profiles: ChildProfileMeta[];
}

export interface ParentWeeklySupportNote {
  summaryVi: string;
  exampleVi?: string;
}

export interface ParentWeeklyReport {
  profileId: string;
  profileName: string;
  ageBand: AgeBand;
  weekWindowLabelVi: string;
  sessionsThisWeek: number;
  insufficientData: boolean;
  insufficientReasonVi?: string;
  /** Mở đầu bằng tiến bộ có thật (không XP xếp hạng, không θ, không so sánh trẻ khác). */
  progressHighlightsVi: string[];
  /** Tối đa 2 điểm cần đồng hành dịch từ mã lỗi thật, mỗi điểm tối đa 1 ví dụ. */
  supportNotes: ParentWeeklySupportNote[];
  /** 1–2 hoạt động ôn ở nhà không màn hình gắn với từ con vừa học/hay nhầm. */
  homeActivitiesVi: string[];
  learnedWordsCount: number;
  completedLessonsCount: number;
}

const AVATAR_PALETTE = ['#059669', '#0284C7', '#7C3AED', '#D97706', '#E11D48', '#0F766E'];

function snapStorageKey(profileId: string): string {
  return `${FAMILY_SNAP_PREFIX}${profileId}`;
}

export function loadFamilyRoster(): FamilyRosterState {
  try {
    const raw = safeScopedGetItem(FAMILY_ROSTER_BASE_KEY);
    if (!raw) return { activeProfileId: null, profiles: [] };
    const parsed = JSON.parse(raw) as Partial<FamilyRosterState>;
    const profiles = Array.isArray(parsed.profiles)
      ? parsed.profiles
          .filter((p): p is ChildProfileMeta => Boolean(p && typeof p.id === 'string' && typeof p.name === 'string'))
          .slice(0, MAX_CHILD_PROFILES)
          .map((p, idx) => ({
            ...p,
            name: sanitizeLearnerName(p.name),
            avatarColor: typeof p.avatarColor === 'string' && p.avatarColor ? p.avatarColor : AVATAR_PALETTE[idx % AVATAR_PALETTE.length],
            ageBand: normalizeAgeBand(p.ageBand) ?? '7-11',
            lockedTracks: Array.isArray(p.lockedTracks)
              ? p.lockedTracks.filter((t): t is CurriculumTrack => t === 'bct' || t === 'nang-cao')
              : [],
            voiceCloudAllowed: typeof p.voiceCloudAllowed === 'boolean' ? p.voiceCloudAllowed : !isChildAgeBand(normalizeAgeBand(p.ageBand) ?? '7-11'),
          }))
      : [];
    const activeId =
      typeof parsed.activeProfileId === 'string' && profiles.some((p) => p.id === parsed.activeProfileId)
        ? parsed.activeProfileId
        : profiles[0]?.id ?? null;
    return { activeProfileId: activeId, profiles };
  } catch {
    return { activeProfileId: null, profiles: [] };
  }
}

function saveFamilyRoster(state: FamilyRosterState): boolean {
  return safeScopedSetItem(FAMILY_ROSTER_BASE_KEY, JSON.stringify(state), 'parentProfileStore:saveRoster');
}

export function loadProfileSnapshot(profileId: string): LangCloudBackup | null {
  try {
    const raw = safeScopedGetItem(snapStorageKey(profileId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LangCloudBackup;
    if (!parsed || parsed.version !== 2 || !parsed.progress || !parsed.settings) return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveProfileSnapshot(profileId: string, snapshot: LangCloudBackup): boolean {
  return safeScopedSetItem(snapStorageKey(profileId), JSON.stringify(snapshot), `parentProfileStore:saveSnap:${profileId}`);
}

export function clearFamilyRosterForTests(): void {
  const roster = loadFamilyRoster();
  for (const p of roster.profiles) {
    safeScopedRemoveItem(snapStorageKey(p.id), 'parentProfileStore:clearSnap');
  }
  safeScopedRemoveItem(FAMILY_ROSTER_BASE_KEY, 'parentProfileStore:clearRoster');
}

/**
 * Đảm bảo hồ sơ đang chạy hiện tại đã có mặt trong danh sách hồ sơ gia đình (tương thích 100% người dùng cũ).
 */
export async function ensureFamilyRosterInitialized(): Promise<FamilyRosterState> {
  const roster = loadFamilyRoster();
  const liveSettings = await ensureSettings();
  const band = resolveEffectiveAgeBand(liveSettings);
  const liveVoiceAllowed = isChildAgeBand(band)
    ? liveSettings.voiceCloudAllowed === true
    : isVoiceCloudAllowedForSettings(liveSettings);
  if (roster.profiles.length > 0) {
    // Cụm I (58): Luôn đồng bộ hồ sơ đang hoạt động với liveSettings để không lệch tuổi / phút / Web Speech với sidebar
    const activeIdx = roster.profiles.findIndex((p) => p.id === roster.activeProfileId);
    if (activeIdx >= 0) {
      const cur = roster.profiles[activeIdx];
      // GỐC 1 + Cụm K (86): Nếu tuổi hồ sơ đổi mà phụ huynh chưa đặt tay riêng -> lấy mặc định của nhóm tuổi mới (tránh 4–6 kế thừa 30p người lớn)
      const nextLimit =
        typeof liveSettings.sessionLimitMinutes === 'number'
          ? liveSettings.sessionLimitMinutes
          : cur.ageBand !== band && !cur.sessionLimitCustom
            ? getAgeBandPolicy(band).defaultSessionLimitMinutes
            : cur.sessionLimitMinutes;
      const changed =
        cur.ageBand !== band ||
        cur.sessionLimitMinutes !== nextLimit ||
        cur.voiceCloudAllowed !== liveVoiceAllowed ||
        cur.name !== sanitizeLearnerName(liveSettings.learnerName || cur.name);
      if (changed) {
        const synced: ChildProfileMeta = {
          ...cur,
          name: sanitizeLearnerName(liveSettings.learnerName || cur.name),
          ageBand: band,
          sessionLimitMinutes: nextLimit,
          sessionLimitCustom: cur.sessionLimitCustom,
          voiceCloudAllowed: liveVoiceAllowed,
          lockedTracks: Array.isArray(liveSettings.lockedTracks) ? [...liveSettings.lockedTracks] : cur.lockedTracks,
          updatedAt: getTrustedNowIso(),
        };
        const profiles = [...roster.profiles];
        profiles[activeIdx] = synced;
        const nextRoster: FamilyRosterState = { ...roster, profiles };
        saveFamilyRoster(nextRoster);
        return nextRoster;
      }
    }
    return roster;
  }
  const nowIso = getTrustedNowIso();
  const first: ChildProfileMeta = {
    id: `prof-${Date.now().toString(36)}-1`,
    name: sanitizeLearnerName(liveSettings.learnerName || 'Bé 1'),
    avatarColor: AVATAR_PALETTE[0],
    ageBand: band,
    sessionLimitMinutes: liveSettings.sessionLimitMinutes,
    lockedTracks: Array.isArray(liveSettings.lockedTracks) ? [...liveSettings.lockedTracks] : [],
    voiceCloudAllowed: liveVoiceAllowed,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  const liveSnap = await exportFullBackup();
  saveProfileSnapshot(first.id, liveSnap);
  const next: FamilyRosterState = { activeProfileId: first.id, profiles: [first] };
  saveFamilyRoster(next);
  return next;
}

/** Đồng bộ trạng thái live hiện tại ngược lại vào snapshot của hồ sơ đang hoạt động. */
export async function syncActiveProfileSnapshot(): Promise<void> {
  const roster = loadFamilyRoster();
  if (!roster.activeProfileId) return;
  const snap = await exportFullBackup();
  saveProfileSnapshot(roster.activeProfileId, snap);
}

/**
 * Tạo hồ sơ con mới hoàn toàn độc lập (không kế thừa thẻ FSRS / lỗi / XP của hồ sơ cũ).
 */
export async function createChildProfile(input: {
  name: string;
  ageBand: AgeBand;
  sessionLimitMinutes?: number;
  lockedTracks?: CurriculumTrack[];
  voiceCloudAllowed?: boolean;
  activateNow?: boolean;
}): Promise<{ ok: boolean; error?: string; profile?: ChildProfileMeta }> {
  const roster = await ensureFamilyRosterInitialized();
  if (roster.profiles.length >= MAX_CHILD_PROFILES) {
    return { ok: false, error: `Mỗi tài khoản hỗ trợ tối đa ${MAX_CHILD_PROFILES} hồ sơ con.` };
  }
  const rawNameTrimmed = String(input.name ?? '').trim();
  if (!rawNameTrimmed) {
    return { ok: false, error: 'Vui lòng nhập tên cho hồ sơ (không để trống hoặc chỉ gồm khoảng trắng).' };
  }
  const cleanName = sanitizeLearnerName(rawNameTrimmed);
  if (!cleanName) {
    return { ok: false, error: 'Vui lòng nhập tên cho hồ sơ.' };
  }
  // Lỗi 134: Cảnh báo rõ và chặn tạo hồ sơ con trùng tên để phụ huynh không nhầm lẫn
  const dup = roster.profiles.find((p) => p.name.trim().toLowerCase() === cleanName.toLowerCase());
  if (dup) {
    return {
      ok: false,
      error: `Đã có hồ sơ tên "${dup.name}" (${getAgeBandPolicy(dup.ageBand).shortLabelVi}) — vui lòng đặt tên khác để tránh nhầm lẫn.`,
    };
  }

  // Lưu snapshot tươi của hồ sơ hiện đang mở trước khi tạo hồ sơ mới
  if (roster.activeProfileId) {
    saveProfileSnapshot(roster.activeProfileId, await exportFullBackup());
  }

  const nowIso = getTrustedNowIso();
  const id = `prof-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const band = input.ageBand;
  const defaultLimit = getAgeBandPolicy(band).defaultSessionLimitMinutes;
  const safeLimit =
    typeof input.sessionLimitMinutes === 'number' && Number.isFinite(input.sessionLimitMinutes)
      ? Math.max(MIN_SESSION_LIMIT_MINUTES, Math.min(MAX_SESSION_LIMIT_MINUTES, Math.round(input.sessionLimitMinutes)))
      : defaultLimit;
  const lockedTracks = Array.isArray(input.lockedTracks)
    ? Array.from(new Set(input.lockedTracks.filter((t): t is CurriculumTrack => t === 'bct' || t === 'nang-cao')))
    : [];
  const voiceCloudAllowed =
    typeof input.voiceCloudAllowed === 'boolean' ? input.voiceCloudAllowed : !isChildAgeBand(band);

  const meta: ChildProfileMeta = {
    id,
    name: cleanName,
    avatarColor: AVATAR_PALETTE[roster.profiles.length % AVATAR_PALETTE.length],
    ageBand: band,
    sessionLimitMinutes: safeLimit,
    lockedTracks,
    voiceCloudAllowed,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const liveSettingsNow = await ensureSettings();
  const initialLang = liveSettingsNow.activeLang ?? 'zh';
  // Dựng snapshot sạch tuyệt đối cho hồ sơ mới (0 thẻ ôn tập, 0 bài học, 0 lỗi)
  const freshSnap: LangCloudBackup = {
    version: 2,
    exportedAt: nowIso,
    progress: {
      id: 'main',
      xp: 0,
      weeklyXp: 0,
      weeklyResetKey: '',
      // Lỗi 142: Hồ sơ con mới khởi đầu sạch tuyệt đối (0 bài, 0 XP, 0 Ngọc, 0 nhiệm vụ/từ yếu kế thừa)
      gems: 0,
      streak: 0,
      bestStreak: 0,
      freezesLeft: 1,
      dailyXp: 0,
      dailyXpDate: getTrustedIsoDate(),
      activeDates: [],
      frozenDates: [],
      completedLessons: [],
      totalReviews: 0,
      updatedAt: nowIso,
    },
    settings: {
      id: 'user',
      learnerName: cleanName,
      activeLang: initialLang,
      track: resolveSafeTrackForSettings('co-ban', { ageBand: band, lockedTracks }),
      ageBand: band,
      sessionLimitMinutes: safeLimit,
      lockedTracks,
      voiceCloudAllowed,
      onboardingDone: true,
      onboardingVersion: CURRENT_ONBOARDING_VERSION,
      startingLevel: 1,
      dailyGoalMinutes: band === '4-6' ? 5 : 10,
      pinyinMode: 'all',
      theme: 'light',
      updatedAt: nowIso,
      fieldUpdatedAt: {
        learnerName: nowIso,
        ageBand: nowIso,
        sessionLimitMinutes: nowIso,
        lockedTracks: nowIso,
        voiceCloudAllowed: nowIso,
      },
    },
    cards: [],
    duoState: {
      mistakes: [],
      matchBest: { bestScore: 0, bestPairs: 0, totalRuns: 0, updatedAt: '' },
      completedUnitIds: [],
      completedNodeKeys: [],
      legendaryUnitKeys: [],
      masteredHanzi: [],
      completedRadicals: [],
      claimedChests: [],
    },
    langState: {
      en: { completedSteps: [], legendaryUnits: [], claimedChests: [], masteredSymbols: [], mistakes: [], matchBestScore: 0 },
      ja: { completedSteps: [], legendaryUnits: [], claimedChests: [], masteredSymbols: [], mistakes: [], matchBestScore: 0 },
    },
  };

  saveProfileSnapshot(id, freshSnap);
  const nextRoster: FamilyRosterState = {
    activeProfileId: input.activateNow ? id : roster.activeProfileId,
    profiles: [...roster.profiles, meta],
  };
  saveFamilyRoster(nextRoster);

  if (input.activateNow) {
    await applyBackupLocally(freshSnap, { replace: true });
  }
  return { ok: true, profile: meta };
}

/**
 * Chuyển sang hồ sơ con khác: chụp trọn kho live của hồ sơ cũ, nạp trọn kho cô lập của hồ sơ đích (0 nhiễu chéo FSRS/tiến độ!).
 */
function clearCachedStageViews(): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    for (const k of [
      'yubao-zh-active-stage-v1:co-ban',
      'yubao-zh-active-stage-v1:bct',
      'yubao-zh-active-stage-v1:nang-cao',
      'yubao-lang-active-stage-v1:en',
      'yubao-lang-active-stage-v1:ja',
      'yubao-lib-stage-zh-stories',
      'yubao-lib-stage-zh-radio',
      'yubao-lib-stage-en-stories',
      'yubao-lib-stage-en-radio',
      'yubao-lib-stage-ja-stories',
      'yubao-lib-stage-ja-radio',
    ]) {
      sessionStorage.removeItem(k);
    }
  } catch {
    // ignore storage errors
  }
}

export async function switchActiveChildProfile(
  profileId: string,
  opts?: { preserveStageView?: boolean },
): Promise<{ ok: boolean; error?: string }> {
  const roster = await ensureFamilyRosterInitialized();
  const target = roster.profiles.find((p) => p.id === profileId);
  if (!target) {
    return { ok: false, error: 'Không tìm thấy hồ sơ cần chuyển.' };
  }
  if (roster.activeProfileId === profileId) {
    return { ok: true };
  }

  // Wave 19: Bảo toàn giao diện Sáng/Tối hiện tại của thiết bị — đổi hồ sơ/nhóm tuổi không bao giờ tự lật Sáng↔Tối
  const preservedTheme = getActiveTheme();

  // SPEC-YL-135: Tự huỷ sạch mọi bản thu giọng nói trong RAM trước khi chuyển sang hồ sơ con khác
  purgeAllRecordedBuffers();

  // 1. Lưu snapshot hồ sơ hiện tại
  if (roster.activeProfileId) {
    saveProfileSnapshot(roster.activeProfileId, await exportFullBackup());
  }

  // 2. Nạp snapshot cô lập của hồ sơ đích (nếu chưa có thì dọn sạch và áp cài đặt đích)
  const targetSnap = loadProfileSnapshot(profileId);
  if (targetSnap) {
    const syncedSettings = {
      ...targetSnap.settings,
      theme: preservedTheme,
      learnerName: target.name,
      ageBand: target.ageBand,
      sessionLimitMinutes: target.sessionLimitMinutes,
      lockedTracks: target.lockedTracks,
      voiceCloudAllowed: target.voiceCloudAllowed,
      onboardingDone: true,
      onboardingVersion: Math.max(targetSnap.settings.onboardingVersion ?? 0, CURRENT_ONBOARDING_VERSION),
      track: resolveSafeTrackForSettings(targetSnap.settings.track, {
        ageBand: target.ageBand,
        lockedTracks: target.lockedTracks,
      }),
    };
    await applyBackupLocally({ ...targetSnap, settings: syncedSettings }, { replace: true });
  } else {
    await clearAllLocalLearningData();
    await saveSettings({
      theme: preservedTheme,
      learnerName: target.name,
      ageBand: target.ageBand,
      sessionLimitMinutes: target.sessionLimitMinutes,
      lockedTracks: target.lockedTracks,
      voiceCloudAllowed: target.voiceCloudAllowed,
      track: 'co-ban',
      onboardingDone: true,
      onboardingVersion: CURRENT_ONBOARDING_VERSION,
    });
  }

  applyThemeEverywhere(preservedTheme);
  saveFamilyRoster({ ...roster, activeProfileId: profileId });
  if (!opts?.preserveStageView) {
    clearCachedStageViews();
  }
  emitProgressMutated('profile:switch');
  return { ok: true };
}

/**
 * Cụm K (85 + 86): Đổi tab nhóm tuổi an toàn trên Lộ trình / Hồ sơ:
 * - Nếu đã có một hồ sơ khác trùng nhóm tuổi đích (vd "Bé Bông 4–6 tuổi"), CHUYỂN HẲN sang hồ sơ đó
 *   thay vì ghi đè tuổi hồ sơ Người lớn (để XP ghi đúng vào hồ sơ con và giữ nguyên giới hạn phiên từng hồ sơ!).
 * - Nếu chưa có hồ sơ trùng nhóm tuổi, cập nhật hồ sơ hiện tại qua `updateChildProfileControls` để BẢO TOÀN
 *   giới hạn phiên phụ huynh đã tự đặt (`sessionLimitCustom`) thay vì xoá trắng thành `undefined`.
 */
/**
 * Wave 15 (Mục 1): Đồng bộ một nguồn sự thật từ `SettingsRecord` hiện tại sang hồ sơ đang active trong `family-roster`,
 * để đổi nhóm tuổi/tên qua Onboarding hay Hồ sơ không bao giờ bị lệch với danh sách hồ sơ phụ huynh.
 */
export function syncActiveProfileMetaFromSettings(settings: {
  learnerName?: string;
  ageBand?: AgeBand;
  sessionLimitMinutes?: number;
  lockedTracks?: CurriculumTrack[];
  voiceCloudAllowed?: boolean;
}): void {
  const roster = loadFamilyRoster();
  if (!roster.activeProfileId || roster.profiles.length === 0) return;
  const idx = roster.profiles.findIndex((p) => p.id === roster.activeProfileId);
  if (idx < 0) return;
  const prev = roster.profiles[idx];
  const nextBand = normalizeAgeBand(settings.ageBand) ?? prev.ageBand;
  const nextName = settings.learnerName ? sanitizeLearnerName(settings.learnerName) : prev.name;
  const nextLimit =
    typeof settings.sessionLimitMinutes === 'number'
      ? getEffectiveSessionLimitMinutes({ ageBand: nextBand, sessionLimitMinutes: settings.sessionLimitMinutes })
      : nextBand !== prev.ageBand
        ? getAgeBandPolicy(nextBand).defaultSessionLimitMinutes
        : prev.sessionLimitMinutes;
  const nextLocked = Array.isArray(settings.lockedTracks) ? settings.lockedTracks : prev.lockedTracks;
  const nextVoice =
    typeof settings.voiceCloudAllowed === 'boolean' ? settings.voiceCloudAllowed : prev.voiceCloudAllowed;

  if (
    prev.ageBand === nextBand &&
    prev.name === nextName &&
    prev.sessionLimitMinutes === nextLimit &&
    prev.voiceCloudAllowed === nextVoice &&
    JSON.stringify(prev.lockedTracks) === JSON.stringify(nextLocked)
  ) {
    return;
  }
  const updated: ChildProfileMeta = {
    ...prev,
    name: nextName,
    ageBand: nextBand,
    sessionLimitMinutes: nextLimit,
    lockedTracks: nextLocked,
    voiceCloudAllowed: nextVoice,
    updatedAt: getTrustedNowIso(),
  };
  const nextProfiles = [...roster.profiles];
  nextProfiles[idx] = updated;
  saveFamilyRoster({ ...roster, profiles: nextProfiles });
}

export async function switchAgeBandSafely(
  nextBand: AgeBand,
): Promise<{ ok: boolean; switchedToProfile?: ChildProfileMeta; updatedProfile?: ChildProfileMeta }> {
  const curSettings = await ensureSettings().catch(() => null);
  const preservedLang = curSettings?.activeLang;
  const preservedTheme = getActiveTheme();
  const prevBand = curSettings ? resolveEffectiveAgeBand(curSettings) : 'adult';
  // Wave 19: Chỉ xoá cache chặng khi chuyển vào/ra nhóm Mầm non 4–6; đổi 12+ ↔ 7–11 ↔ Người lớn giữ nguyên chặng đang xem!
  const shouldClearStageViews = prevBand === '4-6' || nextBand === '4-6';
  const roster = await ensureFamilyRosterInitialized();
  const matchingOther = roster.profiles.find((p) => p.id !== roster.activeProfileId && p.ageBand === nextBand);
  if (matchingOther) {
    const sw = await switchActiveChildProfile(matchingOther.id, { preserveStageView: !shouldClearStageViews });
    if (sw.ok) {
      await saveSettings(
        {
          ...(preservedLang ? { activeLang: preservedLang } : {}),
          theme: preservedTheme,
        },
        { isNavigation: true },
      ).catch(() => {});
      applyThemeEverywhere(preservedTheme);
    }
    if (shouldClearStageViews) clearCachedStageViews();
    return { ok: sw.ok, switchedToProfile: matchingOther };
  }
  if (roster.activeProfileId) {
    const upd = await updateChildProfileControls(roster.activeProfileId, { ageBand: nextBand });
    if (upd.ok) {
      await saveSettings(
        {
          ...(preservedLang ? { activeLang: preservedLang } : {}),
          theme: preservedTheme,
        },
        { isNavigation: true },
      ).catch(() => {});
      applyThemeEverywhere(preservedTheme);
    }
    if (shouldClearStageViews) clearCachedStageViews();
    return { ok: upd.ok, updatedProfile: upd.profile };
  }
  await saveSettings({ ageBand: nextBand, theme: preservedTheme });
  applyThemeEverywhere(preservedTheme);
  if (shouldClearStageViews) clearCachedStageViews();
  return { ok: true };
}

/** Cập nhật nhóm tuổi / giới hạn phiên mềm / khoá nội dung / công tắc giọng nói cho 1 hồ sơ con. */
export async function updateChildProfileControls(
  profileId: string,
  patch: {
    name?: string;
    ageBand?: AgeBand;
    sessionLimitMinutes?: number;
    lockedTracks?: CurriculumTrack[];
    voiceCloudAllowed?: boolean;
  },
): Promise<{ ok: boolean; error?: string; profile?: ChildProfileMeta }> {
  const roster = await ensureFamilyRosterInitialized();
  const idx = roster.profiles.findIndex((p) => p.id === profileId);
  if (idx < 0) return { ok: false, error: 'Không tìm thấy hồ sơ.' };

  const prev = roster.profiles[idx];
  const nextBand = patch.ageBand ?? prev.ageBand;
  const hasExplicitCustomLimit = Boolean(prev.sessionLimitCustom && typeof prev.sessionLimitMinutes === 'number');
  const bandDefaultLimit = getAgeBandPolicy(nextBand).defaultSessionLimitMinutes;
  const nextLimit =
    patch.sessionLimitMinutes !== undefined
      ? Math.max(MIN_SESSION_LIMIT_MINUTES, Math.min(MAX_SESSION_LIMIT_MINUTES, Math.round(patch.sessionLimitMinutes)))
      : patch.ageBand && patch.ageBand !== prev.ageBand
        ? hasExplicitCustomLimit && !(nextBand === '4-6' && (prev.sessionLimitMinutes ?? 0) > 15)
          ? prev.sessionLimitMinutes
          : bandDefaultLimit
        : prev.sessionLimitMinutes;
  const nextLimitCustom = patch.sessionLimitMinutes !== undefined ? true : prev.sessionLimitCustom;
  const nextLocked =
    patch.lockedTracks !== undefined
      ? Array.from(new Set(patch.lockedTracks.filter((t): t is CurriculumTrack => t === 'bct' || t === 'nang-cao')))
      : prev.lockedTracks;
  // Cụm I (58): Khi chuyển sang nhóm tuổi trẻ em mà phụ huynh chưa đồng ý tường minh, Web Speech mặc định TẮT an toàn
  const nextVoice =
    patch.voiceCloudAllowed !== undefined
      ? patch.voiceCloudAllowed
      : patch.ageBand && isChildAgeBand(nextBand) && !isChildAgeBand(prev.ageBand)
        ? false
        : prev.voiceCloudAllowed;

  const updated: ChildProfileMeta = {
    ...prev,
    name: patch.name !== undefined ? sanitizeLearnerName(patch.name) : prev.name,
    ageBand: nextBand,
    sessionLimitMinutes: nextLimit,
    sessionLimitCustom: nextLimitCustom,
    lockedTracks: nextLocked,
    voiceCloudAllowed: nextVoice,
    updatedAt: getTrustedNowIso(),
  };

  const nextProfiles = [...roster.profiles];
  nextProfiles[idx] = updated;
  saveFamilyRoster({ ...roster, profiles: nextProfiles });

  // Nếu là hồ sơ đang mở -> áp ngay xuống live settings để phiên kế tiếp ăn mốc mới tức thì!
  if (roster.activeProfileId === profileId) {
    await saveSettings({
      learnerName: updated.name,
      ageBand: updated.ageBand,
      sessionLimitMinutes: updated.sessionLimitMinutes,
      lockedTracks: updated.lockedTracks,
      voiceCloudAllowed: updated.voiceCloudAllowed,
      track: resolveSafeTrackForSettings((await ensureSettings()).track, {
        ageBand: updated.ageBand,
        lockedTracks: updated.lockedTracks,
      }),
    });
    saveProfileSnapshot(profileId, await exportFullBackup());
  } else {
    const snap = loadProfileSnapshot(profileId);
    if (snap) {
      saveProfileSnapshot(profileId, {
        ...snap,
        settings: {
          ...snap.settings,
          learnerName: updated.name,
          ageBand: updated.ageBand,
          sessionLimitMinutes: updated.sessionLimitMinutes,
          lockedTracks: updated.lockedTracks,
          voiceCloudAllowed: updated.voiceCloudAllowed,
          track: resolveSafeTrackForSettings(snap.settings.track, {
            ageBand: updated.ageBand,
            lockedTracks: updated.lockedTracks,
          }),
        },
      });
    }
  }

  return { ok: true, profile: updated };
}

export async function deleteChildProfile(profileId: string): Promise<{ ok: boolean; error?: string }> {
  const roster = await ensureFamilyRosterInitialized();
  if (roster.profiles.length <= 1) {
    return { ok: false, error: 'Cần giữ lại ít nhất 1 hồ sơ trên máy.' };
  }
  const remaining = roster.profiles.filter((p) => p.id !== profileId);
  if (remaining.length === roster.profiles.length) {
    return { ok: false, error: 'Không tìm thấy hồ sơ cần xoá.' };
  }
  safeScopedRemoveItem(snapStorageKey(profileId), 'parentProfileStore:deleteSnap');
  const wasActive = roster.activeProfileId === profileId;
  saveFamilyRoster({
    activeProfileId: wasActive ? remaining[0].id : roster.activeProfileId,
    profiles: remaining,
  });
  if (wasActive) {
    const nextSnap = loadProfileSnapshot(remaining[0].id);
    if (nextSnap) {
      await applyBackupLocally(nextSnap, { replace: true });
    }
  }
  return { ok: true };
}

function translateDiagTagToParentWords(tag?: string, isIndependentLearner = false): string {
  if (!tag) return 'một vài từ mới cần nghe lặp lại thêm vài lần cho quen tai';
  if (/tone/i.test(tag)) return 'phân biệt thanh điệu khi nghe (nghe mẫu chậm thêm vài lượt sẽ rõ ngay)';
  if (/homophone|phonetic|confusable/i.test(tag)) return 'phân biệt các từ có âm đọc gần giống nhau';
  if (/visual|radical|lookalike/i.test(tag)) return 'nhận diện các mặt chữ nhìn gần giống nhau';
  if (/meaning|semantic/i.test(tag)) return 'nhớ nghĩa tiếng Việt của vài từ mới học gần đây';
  return isIndependentLearner
    ? 'một vài từ mới cần ôn lại nhẹ nhàng vài lượt'
    : 'một vài từ mới cần ôn lại nhẹ nhàng cùng ba mẹ';
}

/**
 * Xây dựng Tổng kết tuần dành riêng cho phụ huynh từ dữ kiện học CÓ THẬT của hồ sơ (DT2-006):
 * - KHÔNG điểm số so sánh, KHÔNG θ (theta), KHÔNG XP xếp hạng, KHÔNG đối thủ giả, KHÔNG liệt kê danh sách từng câu sai.
 * - Tuần có < 2 buổi học -> ghi rõ "chưa đủ dữ kiện để kết luận".
 * - Luôn có mục "Ba mẹ giúp con ôn ở nhà" gắn với từ thật con đang học.
 */
export async function buildParentWeeklyReport(profileId: string): Promise<ParentWeeklyReport | null> {
  const roster = await ensureFamilyRosterInitialized();
  const meta = roster.profiles.find((p) => p.id === profileId);
  if (!meta) return null;

  const snap =
    roster.activeProfileId === profileId
      ? await exportFullBackup()
      : loadProfileSnapshot(profileId);

  const today = getTrustedIsoDate();
  const weekStart = shiftIsoDate(today, -6);
  const weekWindowLabelVi = `7 ngày gần nhất (${weekStart} → ${today})`;

  const activeDates = snap?.progress.activeDates ?? [];
  const sessionsThisWeek = Array.from(
    new Set(activeDates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= weekStart && d <= today)),
  ).length;

  const zhLessons = (snap?.duoState.completedNodeKeys?.length ?? 0) + (snap?.progress.completedLessons?.length ?? 0);
  const enLessons = snap?.langState.en?.completedSteps?.length ?? 0;
  const jaLessons = snap?.langState.ja?.completedSteps?.length ?? 0;
  const completedLessonsCount = zhLessons + enLessons + jaLessons;
  const learnedWordsCount = snap?.cards.length ?? 0;

  const recentWords: Array<{ word: string; meaningVi: string; tag?: string }> = [];
  for (const m of snap?.duoState.mistakes ?? []) {
    recentWords.push({ word: m.hanzi, meaningVi: m.meaningVi, tag: m.lastDiagTag ?? m.lastDiagCode });
  }
  for (const m of snap?.langState.en?.mistakes ?? []) {
    recentWords.push({ word: m.text, meaningVi: m.meaningVi, tag: m.lastDiagTag ?? m.lastDiagCode });
  }
  for (const m of snap?.langState.ja?.mistakes ?? []) {
    recentWords.push({ word: m.text, meaningVi: m.meaningVi, tag: m.lastDiagTag ?? m.lastDiagCode });
  }
  const practicedWordSample = snap?.cards[0]
    ? { word: snap.cards[0].hanzi, meaningVi: snap.cards[0].meaningVi }
    : recentWords[0];

  const isAdultProfile = meta.ageBand === 'adult';
  const subjCap = isAdultProfile ? 'Bạn' : 'Con';
  const subjLow = isAdultProfile ? 'bạn' : 'con';
  const effLimitMin = getEffectiveSessionLimitMinutes({
    ageBand: meta.ageBand,
    sessionLimitMinutes: meta.sessionLimitMinutes,
  });

  if (sessionsThisWeek < 2) {
    return {
      profileId: meta.id,
      profileName: meta.name,
      ageBand: meta.ageBand,
      weekWindowLabelVi,
      sessionsThisWeek,
      insufficientData: true,
      insufficientReasonVi:
        sessionsThisWeek === 0
          ? 'Tuần này chưa có buổi học nào — chưa đủ dữ kiện để kết luận.'
          : `${subjCap} mới học 1 buổi trong tuần này — chưa đủ dữ kiện để kết luận. Khi ${subjLow} học từ 2 buổi/tuần trở lên, báo cáo sẽ tổng hợp rõ tiến bộ và điểm cần ôn thêm.`,
      progressHighlightsVi:
        sessionsThisWeek === 1
          ? [`${subjCap} đã khởi động 1 buổi học trong tuần — bước bắt đầu rất tốt!`]
          : ['Hồ sơ đã sẵn sàng cho phiên học ngắn đầu tiên trong tuần này.'],
      supportNotes: [],
      homeActivitiesVi: [
        isAdultProfile
          ? practicedWordSample
            ? `Gợi ý tự ôn 2 phút ngoài màn hình: thử đặt 1 câu giao tiếp thật với "${practicedWordSample.word}" (${practicedWordSample.meaningVi}) trong ngày hôm nay.`
            : `Duy trì nhịp tự học ${effLimitMin} phút mỗi buổi để ghi nhớ tự nhiên và đều đặn.`
          : practicedWordSample
            ? `Trong bữa ăn hoặc lúc chơi cùng con, ba mẹ thử hỏi vui từ "${practicedWordSample.word}" (${practicedWordSample.meaningVi}) và khen con ngay khi con nhớ ra.`
            : `Cuối ngày, ba mẹ cùng con nghe thử 1–2 từ chào hỏi đầu tiên trong ${effLimitMin} phút rồi nghỉ sớm.`,
      ],
      learnedWordsCount,
      completedLessonsCount,
    };
  }

  // Đủ dữ kiện (>= 2 buổi/tuần): mở đầu bằng tiến bộ có thật
  const langsTouched: string[] = [];
  if (zhLessons > 0 || (snap?.duoState.mistakes?.length ?? 0) > 0) langsTouched.push('Tiếng Trung');
  if (enLessons > 0 || (snap?.langState.en?.mistakes?.length ?? 0) > 0) langsTouched.push('Tiếng Anh');
  if (jaLessons > 0 || (snap?.langState.ja?.mistakes?.length ?? 0) > 0) langsTouched.push('Tiếng Nhật');

  const progressHighlightsVi: string[] = [
    `${subjCap} đã duy trì đều đặn ${sessionsThisWeek} buổi học trong tuần vừa qua.`,
    learnedWordsCount > 0
      ? `${subjCap} đã làm quen và đưa ${learnedWordsCount} từ vựng vào lịch ôn tự nhiên.`
      : `${subjCap} đã hoàn thành ${Math.max(1, completedLessonsCount)} chặng luyện tập ngắn.`,
  ];
  if (langsTouched.length > 0) {
    progressHighlightsVi.push(`Ngôn ngữ ${subjLow} đang thực hành: ${langsTouched.join(' · ')}.`);
  }

  // Dịch mã lỗi thật thành nhận xét đời thường (tối đa 2 ý, mỗi ý tối đa 1 ví dụ — KHÔNG liệt kê từng câu sai)
  const supportNotes: ParentWeeklySupportNote[] = [];
  const seenThemes = new Set<string>();
  for (const item of recentWords) {
    const theme = translateDiagTagToParentWords(item.tag, isAdultProfile);
    if (seenThemes.has(theme)) continue;
    seenThemes.add(theme);
    supportNotes.push({
      summaryVi: `${subjCap} đang luyện thêm phần ${theme}.`,
      exampleVi: `Ví dụ: "${item.word}" (${item.meaningVi})`,
    });
    if (supportNotes.length >= 2) break;
  }
  if (supportNotes.length === 0) {
    supportNotes.push({
      summaryVi: `Tuần này ${subjLow} làm bài rất ổn định, chưa ghi nhận nhóm lỗi lặp lại nổi bật.`,
    });
  }

  // Gợi ý 1–2 hoạt động ôn ngoài màn hình từ dữ kiện thật
  const homeActivitiesVi: string[] = [];
  if (isAdultProfile) {
    if (recentWords[0]) {
      homeActivitiesVi.push(
        `Ôn nhanh 2 phút ngoài màn hình: nhẩm lại nghĩa "${recentWords[0].meaningVi}" → đọc to "${recentWords[0].word}" và đặt 1 câu thực tế trong công việc/đời sống.`,
      );
    } else if (practicedWordSample) {
      homeActivitiesVi.push(
        `Thử dùng lại từ "${practicedWordSample.word}" (${practicedWordSample.meaningVi}) trong 1 câu ngắn để củng cố phản xạ.`,
      );
    } else {
      homeActivitiesVi.push('Ôn lại 3 từ mới nhất vừa học bằng cách đọc to thành tiếng.');
    }
    homeActivitiesVi.push(`Giữ nhịp phiên học ${effLimitMin} phút đều đặn mỗi ngày để duy trì tiến độ.`);
  } else {
    if (recentWords[0]) {
      homeActivitiesVi.push(
        `Trò chơi 2 phút ngoài màn hình: lúc ăn sáng hoặc đi dạo, ba mẹ nhắc vui nghĩa "${recentWords[0].meaningVi}" để con đọc lại "${recentWords[0].word}" rồi cùng vỗ tay khen con.`,
      );
    } else if (practicedWordSample) {
      homeActivitiesVi.push(
        `Khi trò chuyện ở nhà, ba mẹ thử dùng lại từ "${practicedWordSample.word}" (${practicedWordSample.meaningVi}) trong tình huống thật để con nhớ tự nhiên.`,
      );
    } else {
      homeActivitiesVi.push('Ba mẹ hỏi con hôm nay con thích từ nào nhất trong bài và để con dạy lại cho ba mẹ nghe.');
    }
    homeActivitiesVi.push(
      `Giữ nhịp nghỉ nhẹ nhàng đúng mốc ${effLimitMin} phút/phiên để con luôn thấy vui khi quay lại học.`,
    );
  }

  return {
    profileId: meta.id,
    profileName: meta.name,
    ageBand: meta.ageBand,
    weekWindowLabelVi,
    sessionsThisWeek,
    insufficientData: false,
    progressHighlightsVi,
    supportNotes,
    homeActivitiesVi,
    learnedWordsCount,
    completedLessonsCount,
  };
}

/** Helper tóm tắt danh sách nội dung bị khoá theo band + khoá bổ sung cho UI Khu phụ huynh. */
export function describeLockedContentForProfile(meta: ChildProfileMeta): {
  allowedTracks: CurriculumTrack[];
  bctLockedByBand: boolean;
  advancedLockedByBand: boolean;
  leaderboardDisabled: boolean;
} {
  const policy = getAgeBandPolicy(meta.ageBand);
  return {
    allowedTracks: getAllowedTracksForSettings({ ageBand: meta.ageBand, lockedTracks: meta.lockedTracks }),
    bctLockedByBand: !policy.allowedTracks.includes('bct'),
    advancedLockedByBand: !policy.allowedTracks.includes('nang-cao'),
    leaderboardDisabled: !policy.allowLeaderboard,
  };
}
