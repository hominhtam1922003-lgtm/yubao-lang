import { ownerStorageKey } from './storageOwner';
import { ALL_LANG_IDS, type LangId, type LockMode, type WorldRing } from './types';
import {readLastOpenLesson,rememberLastOpenLesson} from './resumeStore';
import { setActiveProgressProfileId } from './worldStore';

export type AuthMode = 'guest' | 'trial' | 'account';
export type AgeGroup = 'kid' | 'teen' | 'adult';
export type DeskAmbiance = 'evening' | 'morning';
export type PaperTone = 'warm' | 'sage' | 'night';

export interface FamilyProfileSlot {
  id: string; // 'default' for primary profile (preserves legacy localStorage keys)
  label: string;
  ageGroup: AgeGroup;
  createdAt: string;
  audioRate?: number;
}

export const PAPER_TONES: readonly { id: PaperTone; labelVi: string; hintVi: string; swatch: string }[] = [
  { id: 'warm', labelVi: 'Giấy Mộc', hintVi: 'Giấy cotton ấm dịu mắt', swatch: '#f2eadb' },
  { id: 'sage', labelVi: 'Dịu mắt', hintVi: 'Sắc xanh ngọc nhạt', swatch: '#dde8dc' },
  { id: 'night', labelVi: 'Đêm ấm', hintVi: 'Nền tối chữ ngà chống chói', swatch: '#28231e' },
];

export interface AgeGroupSpec {
  id: AgeGroup;
  labelVi: string;
  rangeVi: string;
  defaultRate: number;
  fontScale: number;
  hintVi: string;
}

export const AGE_GROUPS: readonly AgeGroupSpec[] = [
  {
    id: 'kid',
    labelVi: 'Thiếu nhi',
    rangeVi: '6–11 tuổi',
    defaultRate: 0.68,
    fontScale: 1.12,
    hintVi: 'Chữ lớn · đọc chậm 0.68x · luôn hiện phiên âm',
  },
  {
    id: 'teen',
    labelVi: 'Học sinh',
    rangeVi: '12–17 tuổi',
    defaultRate: 0.69,
    fontScale: 1.03,
    hintVi: 'Đọc rõ 0.69x · phân tích cấu tạo từ ghép',
  },
  {
    id: 'adult',
    labelVi: 'Người lớn',
    rangeVi: '18+ tuổi',
    defaultRate: 0.7,
    fontScale: 1.0,
    hintVi: 'Đọc chuẩn 0.70x · tròn âm đầu và cuối',
  },
];

export interface LearnerProfile {
  profileId: string;
  authMode: AuthMode;
  name: string;
  email: string;
  lang: LangId;
  ageGroup: AgeGroup;
  lockMode: LockMode;
  activeRing: WorldRing;
  audioRate: number;
  audioRateVersion?: number;
  lastLessonId: string | null;
  resumeOnReload?: boolean;
  bookOpened: boolean;
  foleyEnabled: boolean;
  portal3dEnabled: boolean;
  deskAmbiance: DeskAmbiance;
  paperTone: PaperTone;
  dailyGoalOverride?: number;
}

const PROFILE_KEY = 'linhthu-book-profile-v1';
const FAMILY_KEY = 'moc-thu-family-profiles-v1';
const AUDIO_RATE_SCHEMA_VERSION = 2;

export function getAgeGroupSpec(id: AgeGroup): AgeGroupSpec {
  return AGE_GROUPS.find((a) => a.id === id) ?? AGE_GROUPS[2];
}

export function loadFamilyProfiles(): FamilyProfileSlot[] {
  const defaultSlot: FamilyProfileSlot = {
    id: 'default',
    label: 'Hồ sơ chính',
    ageGroup: 'adult',
    createdAt: new Date().toISOString(),
  };
  try {
    const raw = localStorage.getItem(ownerStorageKey(FAMILY_KEY));
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        const valid = parsed.filter(
          (item): item is FamilyProfileSlot =>
            Boolean(item) &&
            typeof item === 'object' &&
            typeof (item as FamilyProfileSlot).id === 'string' &&
            (item as FamilyProfileSlot).id.trim().length > 0 &&
            typeof (item as FamilyProfileSlot).label === 'string' &&
            (item as FamilyProfileSlot).label.trim().length > 0 &&
            ((item as FamilyProfileSlot).ageGroup === 'kid' ||
              (item as FamilyProfileSlot).ageGroup === 'teen' ||
              (item as FamilyProfileSlot).ageGroup === 'adult'),
        );
        if (valid.length > 0) {
          return valid.some((s) => s.id === 'default') ? valid.slice(0, 6) : [defaultSlot, ...valid.slice(0, 5)];
        }
      }
    }
  } catch {
    // ignore
  }
  return [defaultSlot];
}

export function saveFamilyProfiles(slots: FamilyProfileSlot[]): void {
  try {
    localStorage.setItem(ownerStorageKey(FAMILY_KEY), JSON.stringify(slots));
  } catch {
    // ignore
  }
}

export function addFamilyProfile(label: string, ageGroup: AgeGroup): FamilyProfileSlot[] {
  const existing = loadFamilyProfiles();
  if (existing.length >= 6) return existing;
  const cleanLabel = label.trim().slice(0, 28) || (ageGroup === 'kid' ? 'Bé học ngoại ngữ' : 'Thành viên mới');
  const next: FamilyProfileSlot = {
    id: `m-${Date.now().toString(36)}`,
    label: cleanLabel,
    ageGroup,
    createdAt: new Date().toISOString(),
  };
  const updated = [...existing, next];
  saveFamilyProfiles(updated);
  return updated;
}

export function removeFamilyProfile(id: string): FamilyProfileSlot[] {
  if (id === 'default') return loadFamilyProfiles();
  const updated = loadFamilyProfiles().filter((s) => s.id !== id);
  saveFamilyProfiles(updated);
  return updated;
}

export function resetFamilyProfiles(): FamilyProfileSlot[] {
  try {
    localStorage.removeItem(ownerStorageKey(FAMILY_KEY));
  } catch {
    // ignore
  }
  return loadFamilyProfiles();
}

export function createDefaultProfile(): LearnerProfile {
  setActiveProgressProfileId('default');
  return {
    profileId: 'default',
    authMode: 'guest',
    name: '',
    email: '',
    lang: 'zh',
    ageGroup: 'adult',
    lockMode: 'ring-wave',
    activeRing: 1,
    audioRate: 0.7,
    audioRateVersion: AUDIO_RATE_SCHEMA_VERSION,
    lastLessonId: null,
    resumeOnReload: false,
    bookOpened: false,
    foleyEnabled: true,
    portal3dEnabled: true,
    deskAmbiance: 'evening',
    paperTone: 'warm',
  };
}

export function loadLearnerProfile(): LearnerProfile {
  const def = createDefaultProfile();
  try {
    const raw = localStorage.getItem(ownerStorageKey(PROFILE_KEY));
    if (!raw) return def;
    const p = JSON.parse(raw) as Partial<LearnerProfile>;
    const profileId = typeof p.profileId === 'string' && p.profileId ? p.profileId : 'default';
    setActiveProgressProfileId(profileId);
    const ageGroup: AgeGroup =
      p.ageGroup === 'kid' || p.ageGroup === 'teen' || p.ageGroup === 'adult' ? p.ageGroup : def.ageGroup;
    const lang: LangId =
      typeof p.lang === 'string' && (ALL_LANG_IDS as readonly string[]).includes(p.lang)
        ? (p.lang as LangId)
        : def.lang;
    const authMode: AuthMode =
      p.authMode === 'guest' || p.authMode === 'trial' || p.authMode === 'account' ? p.authMode : def.authMode;
    const lockMode: LockMode = p.lockMode === 'full-tree' ? 'full-tree' : 'ring-wave';
    const ringNum = Number(p.activeRing);
    const activeRing = (ringNum >= 1 && ringNum <= 7 ? ringNum : 1) as WorldRing;
    // Preserve a previously selected valid pace, including records without a version.
    const audioRate = validAudioRate(p.audioRate) ? p.audioRate : getAgeGroupSpec(ageGroup).defaultRate;

    const legacyLessonId=typeof p.lastLessonId==='string' ? p.lastLessonId : null;
    const savedLessonId=readLastOpenLesson(profileId,lang) ?? legacyLessonId;
    if(savedLessonId)rememberLastOpenLesson(profileId,lang,savedLessonId);
    const hydrated: LearnerProfile = {
      profileId,
      authMode,
      name: typeof p.name === 'string' ? p.name : '',
      email: typeof p.email === 'string' ? p.email : '',
      lang,
      ageGroup,
      lockMode,
      activeRing,
      audioRate,
      audioRateVersion: AUDIO_RATE_SCHEMA_VERSION,
      lastLessonId: savedLessonId,
      resumeOnReload: Boolean(p.bookOpened && savedLessonId && p.resumeOnReload!==false),
      bookOpened: Boolean(p.bookOpened),
      foleyEnabled: typeof p.foleyEnabled === 'boolean' ? p.foleyEnabled : true,
      portal3dEnabled: typeof p.portal3dEnabled === 'boolean' ? p.portal3dEnabled : true,
      deskAmbiance: p.deskAmbiance === 'morning' ? 'morning' : 'evening',
      paperTone: p.paperTone === 'sage' || p.paperTone === 'night' ? p.paperTone : 'warm',
      dailyGoalOverride:
        typeof p.dailyGoalOverride === 'number' && p.dailyGoalOverride >= 1 && p.dailyGoalOverride <= 10
          ? p.dailyGoalOverride
          : undefined,
    };
    saveLearnerProfile(hydrated);
    return hydrated;
  } catch {
    return def;
  }
}

function validAudioRate(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0.5 && value <= 1.25;
}

/** Use persisted slot preferences, not a possibly stale rendered family list. */
export function readFamilyReadingPreference(slot: FamilyProfileSlot): Pick<LearnerProfile,'ageGroup'|'audioRate'> {
  const saved = loadFamilyProfiles().find(s => s.id === slot.id) ?? slot;
  return { ageGroup: saved.ageGroup, audioRate: validAudioRate(saved.audioRate) ? saved.audioRate : getAgeGroupSpec(saved.ageGroup).defaultRate };
}

export function saveLearnerProfile(profile: LearnerProfile): void {
  setActiveProgressProfileId(profile.profileId || 'default');
  try {
    localStorage.setItem(ownerStorageKey(PROFILE_KEY), JSON.stringify(profile));
    // The legacy singleton keeps the current profile; remember its pace in its own family slot.
    const slots = loadFamilyProfiles();
    const slot = slots.find(s => s.id === profile.profileId);
    if (slot && (slot.ageGroup !== profile.ageGroup || slot.audioRate !== profile.audioRate)) {
      saveFamilyProfiles(slots.map(s => s.id === profile.profileId
        ? {...s, ageGroup: profile.ageGroup, audioRate: profile.audioRate} : s));
    }
  } catch {
    // ignore storage quota errors
  }
}
