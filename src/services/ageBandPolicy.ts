import type { CurriculumTrack, SettingsRecord } from './db';

/**
 * Bốn nhóm tuổi chuẩn của Yubao Lang (DT2-001):
 * - '4-6': Mầm non (nghe + chạm hình, không bắt viết/gõ, phiên ngắn 8 phút, chỉ học track Cơ bản)
 * - '7-11': Tiểu học (vừa học vừa chơi, phiên 15 phút, ẩn Công sở BCT & Nâng cao)
 * - '12+': Thiếu niên (giao tiếp & đọc hiểu, phiên 25 phút, ẩn Công sở BCT mặc định)
 * - 'adult': Người lớn (đủ lộ trình giao tiếp, công sở & chứng chỉ, phiên mềm 30 phút)
 */
export type AgeBand = '4-6' | '7-11' | '12+' | 'adult';

export const AGE_BANDS: readonly AgeBand[] = ['4-6', '7-11', '12+', 'adult'] as const;

/**
 * Mặc định an toàn cho hồ sơ cũ đã tồn tại trước khi có trường `ageBand` (DT2-001):
 * - Không làm hỏng dữ liệu cũ, không tự khoá mất lộ trình của người học cũ.
 * - Vẫn không áp cơ chế phạt Tim và vẫn cho phép phụ huynh/người dùng chuyển band bất cứ lúc nào.
 */
export const DEFAULT_LEGACY_AGE_BAND: AgeBand = 'adult';

export interface AgeBandPolicy {
  band: AgeBand;
  labelVi: string;
  shortLabelVi: string;
  descVi: string;
  badgeColor: string;
  badgeBg: string;
  isChild: boolean;
  audioFirst: boolean;
  disableMandatoryWritingTyping: boolean;
  /** Kích thước chạm tối thiểu (px CSS ≈ 2 cm cho band 4–6 ở 96 DPI). */
  minTouchTargetPx: number;
  maxCoreWordsPerLesson: number;
  /** Giới hạn phiên học mềm mặc định theo nhóm tuổi (phút — DT2-003). */
  defaultSessionLimitMinutes: number;
  /** Các track được phép hiển thị mặc định theo nhóm tuổi. */
  allowedTracks: readonly CurriculumTrack[];
  /** Có hiển thị bảng xếp hạng giải đấu hay không (trẻ em luôn tắt). */
  allowLeaderboard: boolean;
  /** Cấm cơ chế phạt kiểu Hearts (luôn bật để bảo vệ trải nghiệm không phạt). */
  disableHeartsPenalty: boolean;
  /**
   * Miễn cơ chế chống bấm bừa / đẩy câu làm lại (YL-125) cho band 4–6 (DT2-002):
   * trẻ mầm non chỉ nghe + chạm hình lớn trong phiên ngắn 2–3 từ lõi, không bị chặn tốc độ chạm hay phạt làm lại.
   */
  exemptFromAntiGuessing: boolean;
  /** Cấm cứng gửi thống kê ẩn danh tập thể cho hồ sơ trẻ (COPPA YL-140 / D-02 / YL-146). */
  allowAnonymousTelemetry: boolean;
  /** Cấm cứng bật AI đối thoại trực tiếp cho tới khi hoàn tất bộ lọc an toàn trẻ em (YL-140 / DT2-012). */
  allowLiveAiConversation: boolean;
  /** Cho phép mở phòng lý thuyết chuyên sâu (44 Âm IPA & Thì, Pinyin & Thanh điệu) — luôn khoá với mầm non 4–6 tuổi. */
  allowTheoryLabs: boolean;
}

const POLICIES: Record<AgeBand, AgeBandPolicy> = {
  '4-6': {
    band: '4-6',
    labelVi: '4–6 tuổi (Mầm non)',
    shortLabelVi: '4–6 tuổi',
    descVi: 'Nghe tiếng & chạm hình lớn · Không bắt viết nét hay gõ chữ · Phiên ngắn 8 phút',
    badgeColor: '#059669',
    badgeBg: '#ECFDF5',
    isChild: true,
    audioFirst: true,
    disableMandatoryWritingTyping: true,
    minTouchTargetPx: 76,
    maxCoreWordsPerLesson: 3,
    defaultSessionLimitMinutes: 8,
    allowedTracks: ['co-ban'],
    allowLeaderboard: false,
    disableHeartsPenalty: true,
    exemptFromAntiGuessing: true,
    allowAnonymousTelemetry: false,
    allowLiveAiConversation: false,
    allowTheoryLabs: false,
  },
  '7-11': {
    band: '7-11',
    labelVi: '7–11 tuổi (Tiểu học)',
    shortLabelVi: '7–11 tuổi',
    descVi: 'Học sinh động, không nội dung công sở · Không bảng xếp hạng giả · Phiên 15 phút',
    badgeColor: '#0284C7',
    badgeBg: '#F0F9FF',
    isChild: true,
    audioFirst: false,
    disableMandatoryWritingTyping: false,
    minTouchTargetPx: 56,
    maxCoreWordsPerLesson: 5,
    defaultSessionLimitMinutes: 15,
    allowedTracks: ['co-ban'],
    allowLeaderboard: false,
    disableHeartsPenalty: true,
    exemptFromAntiGuessing: false,
    allowAnonymousTelemetry: false,
    allowLiveAiConversation: false,
    allowTheoryLabs: true,
  },
  '12+': {
    band: '12+',
    labelVi: '12+ tuổi (Thiếu niên)',
    shortLabelVi: '12+ tuổi',
    descVi: 'Giao tiếp & đọc hiểu tự tin · Ẩn nội dung công sở BCT · Nhắc nghỉ sau 25 phút',
    badgeColor: '#7C3AED',
    badgeBg: '#F5F3FF',
    isChild: true,
    audioFirst: false,
    disableMandatoryWritingTyping: false,
    minTouchTargetPx: 48,
    maxCoreWordsPerLesson: 6,
    defaultSessionLimitMinutes: 25,
    allowedTracks: ['co-ban', 'nang-cao'],
    allowLeaderboard: false,
    disableHeartsPenalty: true,
    exemptFromAntiGuessing: false,
    allowAnonymousTelemetry: false,
    allowLiveAiConversation: false,
    allowTheoryLabs: true,
  },
  adult: {
    band: 'adult',
    labelVi: 'Người lớn (18+)',
    shortLabelVi: 'Người lớn',
    descVi: 'Đầy đủ lộ trình Giao tiếp, Công sở BCT, Nâng cao & luyện thi chứng chỉ · Nhắc nghỉ sau 30 phút',
    badgeColor: '#0F766E',
    badgeBg: '#F0FDFA',
    isChild: false,
    audioFirst: false,
    disableMandatoryWritingTyping: false,
    minTouchTargetPx: 44,
    maxCoreWordsPerLesson: 6,
    defaultSessionLimitMinutes: 30,
    allowedTracks: ['co-ban', 'bct', 'nang-cao'],
    allowLeaderboard: true,
    disableHeartsPenalty: true,
    exemptFromAntiGuessing: false,
    allowAnonymousTelemetry: false,
    allowLiveAiConversation: false,
    allowTheoryLabs: true,
  },
};

/** Chuẩn hoá chuỗi/giá trị band tuổi (hỗ trợ cả alias cũ '7-9' / '10-12' nếu có). */
export function normalizeAgeBand(raw: unknown): AgeBand | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim().toLowerCase();
  if (trimmed === '4-6') return '4-6';
  if (trimmed === '7-11' || trimmed === '7-9') return '7-11';
  if (trimmed === '12+' || trimmed === '10-12') return '12+';
  if (trimmed === 'adult' || trimmed === 'nguoi-lon' || trimmed === '18+') return 'adult';
  return undefined;
}

export function resolveEffectiveAgeBand(
  settings?: Pick<Partial<SettingsRecord>, 'ageBand'> | null,
): AgeBand {
  return normalizeAgeBand(settings?.ageBand) ?? DEFAULT_LEGACY_AGE_BAND;
}

export function isAgeBandExplicitlySet(
  settings?: Pick<Partial<SettingsRecord>, 'ageBand'> | null,
): boolean {
  return normalizeAgeBand(settings?.ageBand) !== undefined;
}

export function isChildAgeBand(band: AgeBand): boolean {
  return POLICIES[band].isChild;
}

export function getAgeBandPolicy(band: AgeBand): AgeBandPolicy {
  return POLICIES[band];
}

export function getAllAgeBandPolicies(): AgeBandPolicy[] {
  return AGE_BANDS.map((b) => POLICIES[b]);
}

/** Trả danh sách track hợp lệ sau khi áp chính sách band tuổi + khoá bổ sung từ phụ huynh. */
export function getAllowedTracksForSettings(
  settings?: Pick<Partial<SettingsRecord>, 'ageBand' | 'lockedTracks'> | null,
): CurriculumTrack[] {
  const band = resolveEffectiveAgeBand(settings);
  const policyTracks = POLICIES[band].allowedTracks;
  const extraLocked = new Set<CurriculumTrack>(
    Array.isArray(settings?.lockedTracks) ? settings.lockedTracks : [],
  );
  const filtered = policyTracks.filter((tr) => tr === 'co-ban' || !extraLocked.has(tr));
  return filtered.length > 0 ? filtered : ['co-ban'];
}

export function isTrackAllowedForSettings(
  track: CurriculumTrack,
  settings?: Pick<Partial<SettingsRecord>, 'ageBand' | 'lockedTracks'> | null,
): boolean {
  return getAllowedTracksForSettings(settings).includes(track);
}

export function resolveSafeTrackForSettings(
  track: CurriculumTrack | undefined,
  settings?: Pick<Partial<SettingsRecord>, 'ageBand' | 'lockedTracks'> | null,
): CurriculumTrack {
  const candidate: CurriculumTrack = track === 'bct' || track === 'nang-cao' ? track : 'co-ban';
  return isTrackAllowedForSettings(candidate, settings) ? candidate : 'co-ban';
}

export const MIN_SESSION_LIMIT_MINUTES = 5;
export const MAX_SESSION_LIMIT_MINUTES = 60;

/**
 * Giới hạn thời gian phiên hiệu lực (phút):
 * - Ưu tiên mức mềm phụ huynh đặt riêng cho hồ sơ (`sessionLimitMinutes` trong biên 5..60 phút).
 * - Nếu chưa đặt riêng, dùng mốc chuẩn theo nhóm tuổi (4–6: 8p · 7–11: 15p · 12+: 25p · người lớn: 30p).
 */
export function getEffectiveSessionLimitMinutes(
  settings?: Pick<Partial<SettingsRecord>, 'ageBand' | 'sessionLimitMinutes'> | null,
): number {
  const band = resolveEffectiveAgeBand(settings);
  const custom = settings?.sessionLimitMinutes;
  if (typeof custom === 'number' && Number.isFinite(custom) && custom >= MIN_SESSION_LIMIT_MINUTES) {
    // GỐC 2: Không để nhóm mầm non 4–6 kế thừa mặc định 25p/30p người lớn nếu chưa có chủ đích hợp lý
    const capped = Math.min(MAX_SESSION_LIMIT_MINUTES, Math.round(custom));
    return band === '4-6' && capped >= 25 ? POLICIES['4-6'].defaultSessionLimitMinutes : capped;
  }
  return POLICIES[band].defaultSessionLimitMinutes;
}

/** GỐC 2 & 7: Kiểm tra có cho phép hiển thị Cửa hàng Ngọc / thống kê gamification trên hồ sơ trẻ nhỏ (4–6) không. */
export function allowShopAndStatsForAgeBand(band: AgeBand): boolean {
  return band !== '4-6';
}

/** GỐC 2: Chủ đề/bài học của mầm non 4–6 chỉ nằm trong Chặng 1 và loại trừ các chủ đề sinh hoạt/công sở người lớn. */
export function isTopicAllowedForPreschool(lang: 'zh' | 'en' | 'ja', unitOrTopicId: number, kind: 'lesson' | 'story' | 'radio'): boolean {
  if (lang === 'zh') {
    if (unitOrTopicId < 1 || unitOrTopicId > 8) return false;
    // Các chủ đề Chặng 1 có thoại mua sắm/địa chỉ/gọi món người lớn trên Radio/Truyện giữ an toàn ở mức cơ bản
    if (kind === 'radio' && (unitOrTopicId === 7 || unitOrTopicId === 8)) return false;
    return true;
  }
  if (lang === 'en') {
    if (unitOrTopicId < 1 || unitOrTopicId > 4) return false;
    // EN U1 Radio (quán café London người lớn) & U4 Story/Radio (mua sắm trả thẻ) không phù hợp 4–6
    if ((kind === 'radio' || kind === 'story') && (unitOrTopicId === 1 || unitOrTopicId === 4)) return false;
    return true;
  }
  // JA
  if (unitOrTopicId < 1 || unitOrTopicId > 4) return false;
  return true;
}

export function isVoiceCloudAllowedForSettings(
  settings?: Pick<Partial<SettingsRecord>, 'ageBand' | 'voiceCloudAllowed'> | null,
): boolean {
  if (typeof settings?.voiceCloudAllowed === 'boolean') {
    return settings.voiceCloudAllowed;
  }
  // Mặc định tắt gửi giọng qua Web Speech server ngoài đối với hồ sơ trẻ em
  const band = resolveEffectiveAgeBand(settings);
  return !POLICIES[band].isChild;
}
