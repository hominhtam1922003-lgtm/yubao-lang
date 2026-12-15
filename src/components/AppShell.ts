import {
  allowShopAndStatsForAgeBand,
  getAgeBandPolicy,
  getEffectiveSessionLimitMinutes,
  isChildAgeBand,
  resolveEffectiveAgeBand,
} from '../services/ageBandPolicy';
import {
  CURRENT_ONBOARDING_VERSION,
  getMemoryFallbackReason,
  isUsingMemoryFallbackDb,
  type ActiveLanguage,
  type ProgressRecord,
  type SettingsRecord,
} from '../services/db';
import { isFeatureEnabled } from '../config/featureFlags';
import { startStudyWellnessMonitor } from './WellnessBreakModal';
import { getAuthState, triggerBackgroundSync } from '../services/authService';
import { getContentVaultDiagnostics } from '../services/contentVault';
import { setLangHintsPreference } from '../services/hintPreferenceStore';
import {
  checkQuotaAndPurgeMediaCaches,
  getStorageDiagnostics,
  onProgressMutated,
  safeSessionSetItem,
} from '../services/storageGuard';
import {
  buildSevenDayStreakCalendar,
  DAILY_QUEST_REWARDS,
  getDailyAcademyQuests,
  loadLangProgress,
  markDailyQuestClaimed,
} from '../services/langProgressStore';
import {
  getEnglishAccent,
  getJapaneseFuriganaEnabled,
  setEnglishAccent,
  setJapaneseFuriganaEnabled,
} from '../services/langSpeech';
import {
  activateXpBoost,
  getMistakeCount,
  getXpBoostRemainingSec,
} from '../services/mistakeBank';
import {
  buyPracticePassWithGems,
  buyXpBoostWithGems,
  currentWeekKey,
  ECONOMY_CONFIG,
  earnGems,
  ensureProgress,
  ensureSettings,
  getGems,
  getTodayXp,
  getWeeklyPracticePassStatus,
  hasActiveWeeklyPracticePass,
  MAX_STREAK_FREEZES,
  PRACTICE_PASS_GEM_PRICE,
  saveSettings,
  todayIsoDate,
  XP_BOOST_GEM_PRICE,
} from '../services/srsEngine';
import { applyAccessibilityDocumentClasses } from '../services/accessibilityPrefs';
import {
  bindInAppBrowserBanner,
  detectInAppBrowser,
  detectPlatformEnv,
  renderInAppBrowserBannerHtml,
} from '../services/platformEnv';
import {
  dismissPwaFirstOpenRecoveryCard,
  dismissSafariItpWarningFor7Days,
  evaluateSafariItpGuard,
} from '../services/safariItpGuard';
import { clearSpeakingMute, getSpeakingMuteRemainingSec, isSpeakingMuted } from '../services/recorder';
import {
  previewStreakFreezeOnOpen,
  reconcileStreakFreezeOnOpen,
} from '../services/streakDisplayService';
import { getHanziScriptMode, setHanziScriptMode } from '../utils/hanziScript';
import { getFocusBackHref } from '../router';
import { escapeHtml, safeHref } from '../utils/html';
import { getYubaoScore } from '../services/yubaoScore';
import { getStageUnlockStatus } from '../services/stageUnlockPolicy';
import { getTrustedNowMs } from '../services/trustedClock';
import { getCdnStatus } from '../services/cdnResilience';
import { resolveDomLangForActiveLanguage } from '../services/cjkFontPolicy';
import { openAuthModalWithComplianceGate } from '../services/childComplianceGuard';
import { resolvePracticeSessionMode } from '../services/learningPenaltyPolicy';
import { flushCloudSyncQueueNow, getCloudSyncStatusSnapshot } from '../services/cloudSyncQueue';
import { renderCloudSyncIndicatorHtml } from './CloudSyncIndicator';
import {
  bindAppInstallControls,
  renderAppInstallBannerHtml,
  subscribeAppInstallChange,
} from './AppInstallPrompt';
import { renderSchoolSwitcherHtml } from './SchoolSwitcher';
import {
  applyBackdropEverywhere,
  BACKDROP_OPTIONS,
  cycleNextBackdrop,
  getActiveBackdrop,
  getBackdropMeta,
  syncBackdropControlsInDom,
} from '../services/themeSync';
import { recordManualBackdropChoice, syncAutoNightBackdropIfEnabled } from '../services/studyPrefs';
import { audioService } from '../services/audioPlayer';

const SHELL_SFX_CHANGE_EVENT = 'yubao:sfx-change';
import { BRAND_MARK_SVG, renderLangFlagSvg, UI_STROKE_ICONS } from './uiFlags';
import { loadFamilyRoster } from '../services/parentProfileStore';

export function formatDailyGoalXpLabel(todayXp: number, dailyGoal: number): string {
  const cap = ECONOMY_CONFIG.dailyActivityXpCap;
  if (todayXp >= cap) {
    return `Đã đạt giới hạn hôm nay (${todayXp} XP)`;
  }
  if (todayXp >= dailyGoal) {
    return `Đạt mục tiêu (${dailyGoal} XP) · ${todayXp}/${cap} XP`;
  }
  return `${todayXp}/${dailyGoal} XP`;
}

export type NavTab = 'path' | 'dictionary' | 'lab' | 'stories' | 'radio' | 'review' | 'leaderboard' | 'profile';

const NAV_ICONS = {
  path: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/></svg>',
  dictionary: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><circle cx="12" cy="10" r="2.5"/><path d="m14 12 2 2"/></svg>',
  hanzi: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16"/><path d="M12 4v3"/><path d="M7 11c0 4.5 2.5 8 9 9"/><path d="M17 11c-1 4-4 7.5-10 9"/></svg>',
  sound: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>',
  stories: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>',
  radio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9"/><path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5"/><circle cx="12" cy="12" r="2"/><path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5"/><path d="M19.1 4.9C23 8.8 23 15.1 19.1 19"/></svg>',
  songs: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
  review: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  trophy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>',
  ai: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M9 10h.01M15 10h.01M9.5 14a3.5 3.5 0 0 0 5 0"/></svg>',
  exam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="m9 15 2 2 4-4"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
  flame: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#F59E0B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>',
  gem: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#0EA5E9" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="6 3 18 3 22 9 12 22 2 9 6 3"/><path d="M2 9h20"/><path d="M12 22 8.5 9 12 3l3.5 6Z"/></svg>',
  freeze: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0EA5E9" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="2" x2="12" y2="22"/><line x1="3.34" y1="7" x2="20.66" y2="17"/><line x1="20.66" y1="7" x2="3.34" y2="17"/></svg>',
  sun: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/></svg>',
  moon: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
};

const LANG_THEME: Record<
  ActiveLanguage,
  {
    name: string;
    sub: string;
    mark: string;
    brand: string;
    deep: string;
    soft: string;
    text: string;
    darkBrand: string;
    darkDeep: string;
    darkSoft: string;
    darkText: string;
  }
> = {
  zh: {
    name: 'Yubao Hoa Ngữ',
    sub: 'Hoa · 4 chặng',
    mark: '中',
    brand: '#0E7C66',
    deep: '#095C4C',
    soft: '#E9F5F2',
    text: '#0A6351',
    darkBrand: '#1FA88A',
    darkDeep: '#0E7C66',
    darkSoft: 'rgba(14, 124, 102, 0.22)',
    darkText: '#5EEAD4',
  },
  en: {
    name: 'Yubao Anh Ngữ',
    sub: 'Anh · 44 IPA',
    mark: 'EN',
    brand: '#0E7C66',
    deep: '#095C4C',
    soft: '#E9F5F2',
    text: '#0A6351',
    darkBrand: '#1FA88A',
    darkDeep: '#0E7C66',
    darkSoft: 'rgba(14, 124, 102, 0.22)',
    darkText: '#5EEAD4',
  },
  ja: {
    name: 'Yubao Nhật Ngữ',
    sub: 'Nhật · Kana/Kanji',
    mark: '日',
    brand: '#0E7C66',
    deep: '#095C4C',
    soft: '#E9F5F2',
    text: '#0A6351',
    darkBrand: '#1FA88A',
    darkDeep: '#0E7C66',
    darkSoft: 'rgba(14, 124, 102, 0.22)',
    darkText: '#5EEAD4',
  },
};

export function renderAppShell(opts: {
  root: HTMLElement;
  lang?: ActiveLanguage;
  progress: ProgressRecord;
  settings: SettingsRecord;
}): HTMLElement {
  startStudyWellnessMonitor();
  const hash = (typeof window !== 'undefined' ? window.location.hash : '#/path') || '#/path';
  const isZhRoute =
    hash.startsWith('#/path') ||
    hash.startsWith('#/dictionary') ||
    hash.startsWith('#/hanzi-lab') ||
    hash.startsWith('#/pinyin-lab') ||
    hash.startsWith('#/stories') ||
    hash.startsWith('#/radio') ||
    hash.startsWith('#/songs') ||
    hash.startsWith('#/match-madness') ||
    hash.startsWith('#/duo') ||
    hash.startsWith('#/mock-test') ||
    hash.startsWith('#/ai-tutor');
  const lang: ActiveLanguage =
    opts.lang ??
    (hash.startsWith('#/en')
      ? 'en'
      : hash.startsWith('#/ja')
        ? 'ja'
        : isZhRoute
          ? 'zh'
          : opts.settings.activeLang ?? 'zh');
  const theme = LANG_THEME[lang];
  const auth = getAuthState();
  const syncSnap = getCloudSyncStatusSnapshot();
  const vaultDiag = getContentVaultDiagnostics();
  const storageDiag = getStorageDiagnostics();
  const cdnStatus = getCdnStatus();
  const gems = getGems(opts.progress);
  const todayXp = getTodayXp(opts.progress);
  const dailyGoal = Math.max(25, (opts.settings.dailyGoalMinutes ?? 10) * 5);
  const goalPct = Math.min(100, Math.round((todayXp / Math.max(1, dailyGoal)) * 100));
  const boostSec = getXpBoostRemainingSec();
  const streakPreview = previewStreakFreezeOnOpen(opts.progress);
  const effectiveStreak = streakPreview.effectiveStreak;
  const effectiveFreezesLeft = streakPreview.effectiveFreezesLeft;
  const weekCal = buildSevenDayStreakCalendar(opts.progress.activeDates ?? [], streakPreview.effectiveFrozenDates);
  const speakingMuted = isSpeakingMuted();
  const dailyQuests = getDailyAcademyQuests(todayXp, dailyGoal);
  syncAutoNightBackdropIfEnabled();
  const activeBackdrop = getActiveBackdrop();
  const activeBackdropMeta = getBackdropMeta(activeBackdrop);
  const sfxEnabled = typeof audioService.isSfxEnabled === 'function' ? audioService.isSfxEnabled() : true;
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = 'light';
    document.documentElement.classList.remove('theme-dark');
    document.documentElement.dataset.backdrop = activeBackdrop;
  }

  const zhMistakes = getMistakeCount();
  const langProg = lang === 'zh' ? null : loadLangProgress(lang);
  const langScore = getYubaoScore(lang);
  const mistakeCount = lang === 'zh' ? zhMistakes : (langProg?.mistakes.length ?? 0);
  const completedCount = langScore.coverage.completedSteps;
  const masteredCount = langScore.coverage.symbolsMastered;

  const activeAgeBand = resolveEffectiveAgeBand(opts.settings);
  applyAccessibilityDocumentClasses();
  const inAppBannerHtml = renderInAppBrowserBannerHtml();
  const agePolicy = getAgeBandPolicy(activeAgeBand);
  const isChildProfile = isChildAgeBand(activeAgeBand);
  const sessionLimitMin = getEffectiveSessionLimitMinutes(opts.settings);
  type NavGroupKey = 'core' | 'practice' | 'personal';
  interface ShellNavItem {
    href: string;
    label: string;
    short: string;
    icon: string;
    active: boolean;
    mobileCore: boolean;
    group: NavGroupKey;
  }
  const allNavItems: ShellNavItem[] =
    lang === 'zh'
      ? [
          { href: '#/path', label: 'Lộ trình học', short: 'Học', icon: NAV_ICONS.path, active: hash.startsWith('#/path'), mobileCore: true, group: 'core' },
          { href: '#/dictionary', label: 'Từ điển Trung–Việt', short: 'Từ điển', icon: NAV_ICONS.dictionary, active: hash.startsWith('#/dictionary'), mobileCore: true, group: 'core' },
          { href: '#/hanzi-lab', label: 'Hán tự & Bộ thủ', short: 'Hán tự', icon: NAV_ICONS.hanzi, active: hash.startsWith('#/hanzi-lab'), mobileCore: false, group: 'core' },
          { href: '#/pinyin-lab', label: 'Pinyin & Thanh điệu', short: 'Pinyin', icon: NAV_ICONS.sound, active: hash.startsWith('#/pinyin-lab'), mobileCore: false, group: 'core' },
          { href: '#/review', label: 'Ôn tập thông minh', short: 'Ôn tập', icon: NAV_ICONS.review, active: hash.startsWith('#/review'), mobileCore: true, group: 'core' },
          { href: '#/mock-test', label: 'Kiểm tra tổng hợp', short: 'Kiểm tra', icon: NAV_ICONS.exam, active: hash.startsWith('#/mock-test'), mobileCore: true, group: 'core' },
          { href: '#/stories', label: 'Truyện tương tác', short: 'Truyện', icon: NAV_ICONS.stories, active: hash.startsWith('#/stories'), mobileCore: false, group: 'practice' },
          { href: '#/radio', label: 'Radio & Nhập vai', short: 'Radio', icon: NAV_ICONS.radio, active: hash.startsWith('#/radio'), mobileCore: false, group: 'practice' },
          { href: '#/songs', label: 'Học qua Nhạc', short: 'Nhạc', icon: NAV_ICONS.songs, active: hash.startsWith('#/songs'), mobileCore: false, group: 'practice' },
          { href: '#/leaderboard', label: 'Tiến độ tuần', short: 'Tiến độ', icon: NAV_ICONS.trophy, active: hash.startsWith('#/leaderboard'), mobileCore: true, group: 'personal' },
          { href: '#/profile', label: 'Hồ sơ', short: 'Hồ sơ', icon: NAV_ICONS.user, active: hash.startsWith('#/profile'), mobileCore: true, group: 'personal' },
        ]
      : lang === 'en'
        ? [
            { href: '#/en/path', label: 'Lộ trình học', short: 'Học', icon: NAV_ICONS.path, active: hash.startsWith('#/en/path'), mobileCore: true, group: 'core' },
            { href: '#/en/phonics', label: '44 Âm IPA & Thì', short: 'IPA', icon: NAV_ICONS.sound, active: hash.startsWith('#/en/phonics'), mobileCore: false, group: 'core' },
            { href: '#/review', label: 'Ôn tập thông minh', short: 'Ôn tập', icon: NAV_ICONS.review, active: hash.startsWith('#/review'), mobileCore: true, group: 'core' },
            { href: '#/en/mock-test', label: 'Kiểm tra tổng hợp', short: 'Kiểm tra', icon: NAV_ICONS.exam, active: hash.startsWith('#/en/mock-test'), mobileCore: true, group: 'core' },
            { href: '#/en/stories', label: 'Truyện tương tác', short: 'Truyện', icon: NAV_ICONS.stories, active: hash.startsWith('#/en/stories'), mobileCore: false, group: 'practice' },
            { href: '#/en/radio', label: 'Radio & Nhập vai', short: 'Radio', icon: NAV_ICONS.radio, active: hash.startsWith('#/en/radio'), mobileCore: false, group: 'practice' },
            { href: '#/en/songs', label: 'Học qua Nhạc', short: 'Nhạc', icon: NAV_ICONS.songs, active: hash.startsWith('#/en/songs'), mobileCore: false, group: 'practice' },
            { href: '#/leaderboard', label: 'Tiến độ tuần', short: 'Tiến độ', icon: NAV_ICONS.trophy, active: hash.startsWith('#/leaderboard'), mobileCore: true, group: 'personal' },
            { href: '#/profile', label: 'Hồ sơ', short: 'Hồ sơ', icon: NAV_ICONS.user, active: hash.startsWith('#/profile'), mobileCore: true, group: 'personal' },
          ]
        : [
            { href: '#/ja/path', label: 'Lộ trình học', short: 'Học', icon: NAV_ICONS.path, active: hash.startsWith('#/ja/path'), mobileCore: true, group: 'core' },
            { href: '#/ja/kana', label: 'Kana & Chia thể', short: 'Kana', icon: NAV_ICONS.sound, active: hash.startsWith('#/ja/kana'), mobileCore: false, group: 'core' },
            { href: '#/ja/kanji', label: '100 Kanji Hán–Việt', short: 'Kanji', icon: NAV_ICONS.hanzi, active: hash.startsWith('#/ja/kanji'), mobileCore: false, group: 'core' },
            { href: '#/review', label: 'Ôn tập thông minh', short: 'Ôn tập', icon: NAV_ICONS.review, active: hash.startsWith('#/review'), mobileCore: true, group: 'core' },
            { href: '#/ja/mock-test', label: 'Kiểm tra tổng hợp', short: 'Kiểm tra', icon: NAV_ICONS.exam, active: hash.startsWith('#/ja/mock-test'), mobileCore: true, group: 'core' },
            { href: '#/ja/stories', label: 'Truyện tương tác', short: 'Truyện', icon: NAV_ICONS.stories, active: hash.startsWith('#/ja/stories'), mobileCore: false, group: 'practice' },
            { href: '#/ja/radio', label: 'Radio & Nhập vai', short: 'Radio', icon: NAV_ICONS.radio, active: hash.startsWith('#/ja/radio'), mobileCore: false, group: 'practice' },
            { href: '#/ja/songs', label: 'Học qua Nhạc', short: 'Nhạc', icon: NAV_ICONS.songs, active: hash.startsWith('#/ja/songs'), mobileCore: false, group: 'practice' },
            { href: '#/leaderboard', label: 'Tiến độ tuần', short: 'Tiến độ', icon: NAV_ICONS.trophy, active: hash.startsWith('#/leaderboard'), mobileCore: true, group: 'personal' },
            { href: '#/profile', label: 'Hồ sơ', short: 'Hồ sơ', icon: NAV_ICONS.user, active: hash.startsWith('#/profile'), mobileCore: true, group: 'personal' },
          ];
  const showShopAndStats = allowShopAndStatsForAgeBand(activeAgeBand);
  const navItems = allNavItems.filter((n) => {
    if (!agePolicy.allowLeaderboard && n.href === '#/leaderboard') return false;
    // Lỗi 3 & 4 + GỐC 2: Khoá/ẩn phòng lý thuyết & nội dung nâng cao khỏi mầm non 4–6
    if (
      !agePolicy.allowTheoryLabs &&
      (n.href === '#/en/phonics' ||
        n.href === '#/pinyin-lab' ||
        n.href === '#/hanzi-lab' ||
        n.href === '#/ja/kana' ||
        n.href === '#/ja/kanji')
    ) {
      return false;
    }
    if (
      activeAgeBand === '4-6' &&
      (n.href === '#/mock-test' ||
        n.href === '#/en/mock-test' ||
        n.href === '#/ja/mock-test' ||
        n.href === '#/songs' ||
        n.href === '#/en/songs' ||
        n.href === '#/ja/songs')
    ) {
      return false;
    }
    if (
      (n.href === '#/ai-tutor' || n.href === '#/en/ai-tutor' || n.href === '#/ja/ai-tutor') &&
      (activeAgeBand === '4-6' || !isFeatureEnabled('aiTutor') || !isFeatureEnabled('liveVoiceCall'))
    ) {
      return false;
    }
    return true;
  });

  const navGroups: Array<{ key: NavGroupKey; title: string; items: ShellNavItem[] }> = (
    [
      { key: 'core', title: 'Học chính' },
      { key: 'practice', title: 'Phòng luyện' },
      { key: 'personal', title: 'Cá nhân' },
    ] as const
  )
    .map((g) => ({
      key: g.key,
      title: g.title,
      items: navItems.filter((n) => n.group === g.key),
    }))
    .filter((g) => g.items.length > 0);
  const mobileToolItems = navItems.filter((n) => !n.mobileCore);

  const yScore = langScore;

  const accentStyle = `--ac-brand:${theme.brand};--ac-brand-deep:${theme.deep};--ac-brand-soft:${theme.soft};--ac-brand-text:${theme.text};`;
  const scriptMode = getHanziScriptMode();
  const enAccent = getEnglishAccent();
  const jaFuri = getJapaneseFuriganaEnabled();

  const mistakesHref = lang === 'zh' ? '#/duo/mistakes' : `#/${lang}/mistakes`;
  const matchHref = lang === 'zh' ? '#/match-madness' : `#/${lang}/match-madness`;
  const placementHref = lang === 'zh' ? '#/duo/placement' : `#/${lang}/placement`;
  const healHref = lang === 'zh' ? '#/duo/recover-heart' : `#/${lang}/recover-heart`;

  const targetDomLang = resolveDomLangForActiveLanguage(lang);
  const rosterSnap = loadFamilyRoster();
  const activeRosterProfile = rosterSnap.profiles.find((p) => p.id === rosterSnap.activeProfileId);
  const activeProfileDisplayName =
    (opts.settings.learnerName && opts.settings.learnerName.trim()) ||
    activeRosterProfile?.name ||
    'Khách';
  const profileContextLabel = `${activeProfileDisplayName} · ${agePolicy.shortLabelVi}`;

  opts.root.innerHTML = `
    <div class="yw-study-stage" data-active-lang="${lang}" data-target-dom-lang="${targetDomLang}" style="${accentStyle}">
      <a href="#main-content" class="yb-skip-link">Bỏ qua thanh điều hướng, vào nội dung chính</a>
      ${inAppBannerHtml}
      <header class="ac-mobile-header" aria-label="Thanh trạng thái di động">
        <div class="ac-mobile-langs" role="navigation" aria-label="Đổi ngôn ngữ">
          <a href="#/path" data-school-lang="zh" lang="zh-Hans" aria-label="Tiếng Trung" class="ac-mobile-lang ${lang === 'zh' ? 'is-active' : ''}">${renderLangFlagSvg('zh')}<span>Hoa</span></a>
          <a href="#/en/path" data-school-lang="en" lang="en" aria-label="Tiếng Anh" class="ac-mobile-lang ${lang === 'en' ? 'is-active' : ''}">${renderLangFlagSvg('en')}<span>Anh</span></a>
          <a href="#/ja/path" data-school-lang="ja" lang="ja" aria-label="Tiếng Nhật" class="ac-mobile-lang ${lang === 'ja' ? 'is-active' : ''}">${renderLangFlagSvg('ja')}<span>Nhật</span></a>
        </div>
        <div class="ac-mobile-stats">
          ${
            showShopAndStats
              ? `<span class="ac-stat-chip" data-streak-chip="mobile" style="padding:4px 6px;font-size:12.5px;" title="Chuỗi ngày · ${escapeHtml(profileContextLabel)}">${NAV_ICONS.flame}<span data-streak-value="mobile">${effectiveStreak}</span></span>
                 <span class="ac-stat-chip" style="padding:4px 6px;font-size:12.5px;" title="Ngọc · ${escapeHtml(profileContextLabel)}">${NAV_ICONS.gem}<span data-shell-gem-count>${gems.toLocaleString('en-US')}</span></span>`
              : `<span class="ac-stat-chip" style="padding:4px 6px;font-size:12px;">Mầm non</span>`
          }
          <button type="button" class="ac-stat-chip" data-open-quick-search title="Tìm nhanh toàn app (Ctrl+K)" aria-label="Tìm nhanh bài học, bài hát, cài đặt" style="background:var(--ac-surface);color:var(--ac-ink);border:1px solid var(--ac-border);cursor:pointer;padding:5px 7px;font-weight:800;">
            ⌕
          </button>
          <button type="button" class="ac-stat-chip" data-cycle-backdrop title="Nền hiện tại: ${escapeHtml(activeBackdropMeta.labelVi)} · Chạm để đổi nền" aria-label="Đổi màu nền giao diện" style="background:var(--ac-surface);color:var(--ac-ink);border:1px solid var(--ac-border);cursor:pointer;padding:5px 7px;">
            ${UI_STROKE_ICONS.palette}
          </button>
          <button type="button" class="ac-stat-chip" data-toggle-sfx aria-pressed="${sfxEnabled}" title="${sfxEnabled ? 'Âm thanh hiệu ứng: Đang bật' : 'Âm thanh hiệu ứng: Đang tắt'}" aria-label="Bật hoặc tắt âm thanh hiệu ứng" style="background:var(--ac-surface);color:var(--ac-ink);border:1px solid var(--ac-border);cursor:pointer;padding:5px 7px;">
            ${sfxEnabled ? UI_STROKE_ICONS.soundOn : UI_STROKE_ICONS.soundOff}
          </button>
        </div>
      </header>
      ${
        mobileToolItems.length > 0
          ? `<nav class="ac-mobile-tools-strip" data-mobile-tools-strip aria-label="Công cụ học nhanh">
              ${mobileToolItems
                .map(
                  (n) => `
                  <a href="${safeHref(n.href)}" class="ac-mobile-tool-pill ${n.active ? 'is-active' : ''}" ${n.active ? 'aria-current="page"' : ''}>
                    ${n.icon}
                    <span>${escapeHtml(n.short)}</span>
                  </a>
                `,
                )
                .join('')}
            </nav>`
          : ''
      }
      <div class="ac-layout">
        <aside class="ac-sidebar" aria-label="Điều hướng chính">
          <a href="${lang === 'zh' ? '#/path' : `#/${lang}/path`}" class="ac-brand" style="flex-shrink:0;padding:4px 8px 12px;margin-bottom:2px;">
            <span class="ac-brand-mark" lang="${targetDomLang}">${BRAND_MARK_SVG}</span>
            <div>
              <div class="ac-brand-title">${escapeHtml(theme.name)}</div>
              <div class="ac-brand-sub">${escapeHtml(theme.sub)}</div>
            </div>
          </a>

          ${renderSchoolSwitcherHtml(lang)}

          <button type="button" class="ac-back-city" data-open-quick-search style="margin:0 4px 8px;justify-content:space-between;padding:7px 11px;font-size:12.5px;color:var(--ac-muted);" title="Tìm nhanh bài học, bài hát Douyin, cài đặt (Ctrl+K)">
            <span>⌕ Tìm nhanh…</span>
            <kbd style="font-size:10.5px;font-weight:800;padding:1px 5px;border-radius:5px;border:1px solid var(--ac-border);background:var(--ac-bg-soft);color:var(--ac-muted);">Ctrl K</kbd>
          </button>

          <nav class="ac-nav-scroll" aria-label="Danh mục học">
            ${navGroups
              .map(
                (group) => `
                <div class="ac-nav-group" data-nav-group="${group.key}">
                  <div class="ac-nav-group-label" aria-hidden="true">${escapeHtml(group.title)}</div>
                  ${group.items
                    .map(
                      (n) => `
                      <a href="${safeHref(n.href)}" class="ac-nav-item ${n.active ? 'is-active' : ''} ${n.mobileCore ? 'is-mobile-core' : ''}" ${n.active ? 'aria-current="page"' : ''}>
                        ${n.icon}
                        <span class="ac-nav-label-full">${escapeHtml(n.label)}</span>
                        <span class="ac-nav-label-short">${escapeHtml(n.short)}</span>
                      </a>
                    `,
                    )
                    .join('')}
                </div>
              `,
              )
              .join('')}
          </nav>

          <div class="ac-sidebar-foot">
            <div data-shell-age-badge style="font-size:11.5px;font-weight:700;color:var(--ac-brand-text);background:var(--ac-brand-soft);border:1px solid var(--ac-brand);border-radius:10px;padding:6px 10px;display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
              <span data-rail-profile-pill style="white-space:nowrap;">${escapeHtml(agePolicy.shortLabelVi)}${isChildProfile ? ` · ${sessionLimitMin}p` : ''}</span>
              <a href="#/parents" style="color:var(--ac-brand-text);font-weight:800;text-decoration:none;font-size:11px;white-space:nowrap;">Phụ huynh&nbsp;→</a>
            </div>
            <div class="ac-backdrop-dots-row" aria-label="Chọn nền giao diện dịu mắt">
              <span style="font-size:11px;font-weight:800;color:var(--ac-muted);" data-active-backdrop-label>${escapeHtml(activeBackdropMeta.labelVi)}</span>
              <div class="ac-backdrop-dots">
                ${BACKDROP_OPTIONS.map(
                  (bd) =>
                    `<button type="button" class="ac-backdrop-dot ${bd.id === activeBackdrop ? 'is-active' : ''}" data-backdrop-pick="${bd.id}" title="${escapeHtml(bd.labelVi)} · ${escapeHtml(bd.descVi)}" aria-label="Chọn nền ${escapeHtml(bd.labelVi)}" aria-pressed="${bd.id === activeBackdrop}" style="background:${bd.dotCss};"></button>`,
                ).join('')}
              </div>
            </div>
            <div style="display:flex;gap:6px;align-items:center;">
              ${
                lang === 'zh'
                  ? `<button type="button" class="ac-back-city" data-toggle-script>
                      <span class="hanzi" data-toggle-script-glyph style="font-size:15px;">${scriptMode === 'traditional' ? '繁' : '简'}</span>
                      <span data-toggle-script-label>${scriptMode === 'traditional' ? 'Phồn thể' : 'Giản thể'}</span>
                    </button>`
                  : lang === 'en'
                    ? `<button type="button" class="ac-back-city" data-toggle-en-accent>
                        <span>${enAccent === 'en-GB' ? 'Giọng UK' : 'Giọng US'}</span>
                      </button>`
                    : `<button type="button" class="ac-back-city" data-toggle-ja-furi>
                        <span>Furigana: ${jaFuri ? 'Bật' : 'Tắt'}</span>
                      </button>`
              }
              <button type="button" class="ac-back-city" data-toggle-sfx aria-pressed="${sfxEnabled}" title="${sfxEnabled ? 'Âm thanh hiệu ứng: Đang bật' : 'Âm thanh hiệu ứng: Đang tắt'}" aria-label="Bật hoặc tắt âm thanh hiệu ứng" style="flex:none;width:40px;padding:6px 0;">
                ${sfxEnabled ? UI_STROKE_ICONS.soundOn : UI_STROKE_ICONS.soundOff}
              </button>
            </div>
          </div>
        </aside>

        <main class="ac-main" id="main-content" tabindex="-1" data-shell-body></main>

        <aside class="ac-rail" aria-label="Tiến độ & Nhiệm vụ">
          <div data-shell-install-slot>${renderAppInstallBannerHtml({ ageBand: opts.settings.ageBand })}</div>
          ${
            speakingMuted
              ? (() => {
                  const muteRemSec = getSpeakingMuteRemainingSec();
                  const muteRemMin = Math.max(1, Math.ceil(muteRemSec / 60));
                  const reopenTime = new Date(getTrustedNowMs() + muteRemSec * 1000).toLocaleTimeString('vi-VN', {
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  return `<div class="ac-rail-card" data-speaking-muted-banner style="padding:10px 12px;background:var(--ac-gold-soft);border-color:rgba(245,158,11,0.45);display:flex;flex-direction:column;gap:6px;">
                    <div style="font-size:12px;font-weight:800;color:var(--ac-ink);display:flex;align-items:center;gap:6px;">${UI_STROKE_ICONS.mute}<span>Tạm bỏ qua bài nói theo lựa chọn của bạn</span></div>
                    <div style="font-size:11.5px;color:var(--ac-ink-2);line-height:1.4;">Tự mở lại sau <strong>${muteRemMin} phút</strong> (lúc ${escapeHtml(reopenTime)}).</div>
                    <button type="button" class="btn btn-sm btn-soft" data-unmute-speaking style="padding:4px 9px;font-size:11.5px;align-self:flex-start;">Bật lại ngay</button>
                  </div>`;
                })()
              : ''
          }

          ${(() => {
            const platformEnv = detectPlatformEnv();
            const inAppInfo = detectInAppBrowser();
            const itpGuard = evaluateSafariItpGuard({
              env: platformEnv,
              isSignedIn: auth.kind === 'signed-in',
              progress: opts.progress,
            });
            if (itpGuard.showPwaFirstOpenRecoveryCard) {
              return `<div class="ac-rail-card" data-shell-pwa-first-open style="background:var(--ac-sky-soft, #E0F2FE);border-color:var(--ac-sky, #0284C7);">
                <div style="font-size:13.5px;font-weight:800;color:var(--ac-ink);margin-bottom:4px;">Vừa cài Yubao ra Màn hình chính?</div>
                <div style="font-size:12px;color:var(--ac-ink-2);line-height:1.5;margin-bottom:9px;">
                  Bản ngoài Màn hình chính dùng kho riêng với tab Safari. Nếu trước đó bạn đã học trên Safari, hãy <strong>Đăng nhập</strong> hoặc <strong>Nhập tệp sao lưu</strong> để mang toàn bộ tiến độ sang đây.
                </div>
                <div style="display:flex;flex-direction:column;gap:6px;">
                  <button type="button" class="btn btn-sm btn-comm" data-open-auth style="width:100%;">Đăng nhập lấy lại tiến độ</button>
                  <div style="display:flex;gap:6px;">
                    <a href="#/profile" class="btn btn-sm btn-soft" style="flex:1;text-align:center;">Nhập tệp sao lưu</a>
                    <button type="button" class="btn btn-sm btn-soft" data-pwa-first-open-dismiss style="flex:1;">Tôi mới bắt đầu</button>
                  </div>
                </div>
              </div>`;
            }
            if (itpGuard.showItpWarningCard && !inAppInfo.isInApp) {
              const isCriOs = typeof navigator !== 'undefined' && /CriOS/i.test(navigator.userAgent ?? '');
              return `<div class="ac-rail-card" data-shell-ios-itp-card data-itp-urgency="${itpGuard.urgency}" style="background:${itpGuard.urgency === 'elevated' ? 'var(--ac-gold-soft)' : 'var(--ac-sky-soft, #E0F2FE)'};border-color:${itpGuard.urgency === 'elevated' ? 'rgba(217,119,6,0.55)' : 'var(--ac-sky, #0284C7)'};">
                <div style="font-size:13.5px;font-weight:800;color:var(--ac-ink);margin-bottom:4px;">Giữ an toàn tiến độ trên iPhone/iPad</div>
                <div style="font-size:12px;color:var(--ac-ink-2);line-height:1.5;margin-bottom:9px;">
                  ${
                    itpGuard.urgency === 'elevated'
                      ? `Bạn đã tích luỹ ${opts.progress.xp} XP. Safari có thể tự dọn dữ liệu trang web nếu bạn nghỉ học trên 7 ngày — hãy chọn 1 trong 2 cách miễn phí để không mất bài:`
                      : 'Safari có thể tự dọn dữ liệu trang web nếu bạn nghỉ học trên 7 ngày. Hãy chọn 1 trong 2 cách miễn phí để không mất bài:'
                  }
                </div>
                <div style="display:flex;flex-direction:column;gap:6px;">
                  <button type="button" class="btn btn-sm btn-comm" data-itp-open-auth style="width:100%;">Đăng nhập lưu đám mây</button>
                  <button type="button" class="btn btn-sm btn-soft" data-itp-show-a2hs style="width:100%;">Thêm vào Màn hình chính</button>
                  <div data-itp-a2hs-steps style="display:none;padding:9px 10px;border-radius:10px;background:var(--ac-surface);border:1px solid var(--ac-border);font-size:11.5px;color:var(--ac-ink-2);line-height:1.5;text-align:left;">
                    <div><strong>Bước 1:</strong> ${isCriOs ? `Mở đường dẫn này bằng Safari, sau đó chạm nút <strong>Chia sẻ ${UI_STROKE_ICONS.share}</strong> ở thanh dưới.` : `Chạm nút <strong>Chia sẻ ${UI_STROKE_ICONS.share}</strong> ở thanh dưới Safari.`}</div>
                    <div><strong>Bước 2:</strong> Chọn <strong>"Thêm vào MH chính" (Add to Home Screen)</strong>.</div>
                    <div style="margin-top:6px;padding-top:6px;border-top:1px dashed var(--ac-border);color:var(--ac-warn-deep, #92400E);font-weight:700;">
                      Lưu ý: bản ngoài Màn hình chính dùng kho riêng với tab Safari — hãy đăng nhập hoặc <a href="#/profile" style="color:var(--ac-brand-text);font-weight:800;">Tải tệp sao lưu</a> trước khi cài để mang theo toàn bộ bài đã học.
                    </div>
                  </div>
                  <button type="button" class="btn btn-sm btn-soft" data-itp-dismiss style="width:100%;font-size:11.5px;color:var(--ac-muted);">Nhắc lại sau 7 ngày</button>
                </div>
              </div>`;
            }
            return '';
          })()}

          ${
            cdnStatus.mode !== 'online'
              ? `<div class="ac-rail-card" data-shell-cdn-outage style="background:var(--ac-warn-soft, #FFFBEB);border-color:var(--ac-warn, #D97706);">
                  <div style="font-size:13px;font-weight:800;color:var(--ac-warn-deep, #92400E);margin-bottom:4px;display:flex;align-items:center;gap:6px;">${cdnStatus.mode === 'offline' ? `${UI_STROKE_ICONS.offline}<span>Đang học ngoại tuyến</span>` : `${UI_STROKE_ICONS.warn}<span>Máy chủ nội dung tạm gián đoạn</span>`}</div>
                  <div style="font-size:12px;color:var(--ac-ink-2);margin-bottom:8px;">${escapeHtml(cdnStatus.message)}</div>
                  <div style="display:flex;gap:6px;">
                    <button type="button" class="btn btn-sm btn-soft" onclick="window.location.reload()" style="flex:1;">Thử kết nối lại</button>
                    <a href="#/status" class="btn btn-sm btn-soft" style="text-align:center;">Trạng thái</a>
                  </div>
                </div>`
              : ''
          }
          ${
            vaultDiag.fallbackCount > 0 && vaultDiag.lastError
              ? `<div class="ac-rail-card" data-shell-content-error style="background:var(--ac-err-soft);border-color:var(--ac-err);">
                  <div style="font-size:13px;font-weight:800;color:var(--ac-err-deep);margin-bottom:4px;display:flex;align-items:center;gap:6px;">${UI_STROKE_ICONS.warn}<span>Lỗi tải nội dung (${vaultDiag.fallbackCount} lượt)</span></div>
                  <div style="font-size:12px;color:var(--ac-ink-2);margin-bottom:8px;">${escapeHtml(vaultDiag.lastError.message)}</div>
                  <button type="button" class="btn btn-sm btn-soft" onclick="window.location.reload()" style="width:100%;">Tải lại nội dung</button>
                </div>`
              : ''
          }
          ${(() => {
            const ramFallback = isUsingMemoryFallbackDb();
            const showWarn =
              storageDiag.degraded ||
              ramFallback ||
              storageDiag.suspectedPrivateMode ||
              storageDiag.quotaPressureHigh;
            if (!showWarn) return '';
            const kind =
              storageDiag.degraded || ramFallback
                ? 'ram-fallback'
                : storageDiag.suspectedPrivateMode
                  ? 'private-mode'
                  : 'quota-high';
            const title =
              kind === 'ram-fallback'
                ? `Bộ nhớ trình duyệt đang bị chặn (${storageDiag.writeFailureCount + storageDiag.idbWriteFailureCount} lượt)`
                : kind === 'private-mode'
                  ? 'Đang mở bằng chế độ Duyệt riêng tư?'
                  : 'Bộ nhớ trình duyệt sắp đầy';
            const detail =
              kind === 'ram-fallback'
                ? `Bộ nhớ trình duyệt đang bị chặn hoặc rơi sang RAM tạm${getMemoryFallbackReason() ? ` (${getMemoryFallbackReason()})` : ''} — tiến độ Khách sẽ mất khi tải lại trang. Hãy tắt chế độ Duyệt riêng tư, bật Cookie hoặc Đăng nhập để lưu đám mây.`
                : kind === 'private-mode'
                  ? 'Bạn có thể đang dùng chế độ Duyệt riêng tư — tiến độ Khách sẽ tự xoá khi đóng tab.'
                  : 'Bộ nhớ trình duyệt sắp đầy — hãy giải phóng bộ nhớ đệm âm thanh/nét chữ (không mất tiến độ).';
            return `<div class="ac-rail-card" data-shell-storage-warning="${kind}" style="background:var(--ac-err-soft);border-color:var(--ac-err);">
                <div style="font-size:13px;font-weight:800;color:var(--ac-err-deep);margin-bottom:4px;display:flex;align-items:center;gap:6px;">${UI_STROKE_ICONS.warn}<span>${title}</span></div>
                <div style="font-size:12px;color:var(--ac-ink-2);margin-bottom:8px;line-height:1.45;">${detail}</div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-sm btn-soft" data-shell-purge-cache style="flex:1;font-size:11.5px;">Dọn đệm âm thanh</button>
                  <button type="button" class="btn btn-sm btn-comm" data-open-auth style="flex:1;font-size:11.5px;">Đăng nhập / Lưu</button>
                </div>
                <div data-shell-purge-status style="display:none;margin-top:6px;font-size:11.5px;font-weight:700;color:var(--ac-brand-text);"></div>
              </div>`;
          })()}

          ${
            showShopAndStats
              ? `<div class="ac-rail-card ac-rail-collapsible-card" data-rail-block="progress">
            <div class="ac-rail-bar-head">
              <div class="ac-rail-profile-row">
                <div data-rail-active-profile-label class="ac-rail-profile-chip">
                  <span style="display:inline-flex;align-items:center;gap:5px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${UI_STROKE_ICONS.userBadge}<span data-rail-profile-name>${escapeHtml(profileContextLabel)}</span></span>
                  <a href="#/profile" style="color:var(--ac-brand-text);font-weight:800;text-decoration:none;white-space:nowrap;flex:none;">Đổi</a>
                </div>
                <button type="button" class="ac-rail-toggle-btn" data-rail-toggle="progress" aria-expanded="false">
                  <span>Nhiệm vụ &amp; Ngọc</span>
                  <span class="ac-rail-chevron">${UI_STROKE_ICONS.chevronDown}</span>
                </button>
              </div>
              <div class="ac-rail-metrics-row">
                <div class="ac-stats-bar ac-rail-compact-stats">
                  <span class="ac-stat-chip ac-rail-stat-flame" data-streak-chip="rail" title="Chuỗi ngày học liên tiếp">${NAV_ICONS.flame}<span data-streak-value="rail">${effectiveStreak}</span></span>
                  <span class="ac-stat-chip ac-rail-stat-freeze" data-freeze-chip title="${escapeHtml(streakPreview.freezeTooltipVi)}">${NAV_ICONS.freeze}<span data-freeze-count>${effectiveFreezesLeft}</span></span>
                  <span class="ac-stat-chip ac-rail-stat-gem" title="Ngọc học tập · ${escapeHtml(profileContextLabel)}">${NAV_ICONS.gem}<span data-gem-shop-balance>${gems.toLocaleString('en-US')} Ngọc</span></span>
                </div>
                <div class="ac-rail-goal-pill">
                  <span data-rail-today-xp style="font-size:12px;font-weight:800;color:var(--ac-brand-text);white-space:nowrap;">${escapeHtml(formatDailyGoalXpLabel(todayXp, dailyGoal))}</span>
                  <div class="progress-track" style="height:6px;width:36px;min-width:36px;">
                    <div data-rail-goal-fill class="progress-fill" style="--p:${goalPct / 100};background:var(--ac-brand);"></div>
                  </div>
                </div>
              </div>
            </div>

            <div class="ac-rail-drawer-body is-collapsed" data-rail-drawer-body="progress">
              <div class="ac-rail-drawer-grid">
                <div>
                  <div style="font-size:12px;color:var(--ac-muted);display:flex;justify-content:space-between;gap:8px;margin-bottom:10px;">
                    <span data-rail-stage-summary>Chặng ${Math.max(yScore.coverage.currentStage, getStageUnlockStatus(lang, opts.settings, opts.progress).maxUnlockedStage)} · ${yScore.coverage.coveragePct}%</span>
                    <span data-rail-boost-slot>${boostSec > 0 ? `<strong style="color:var(--ac-gold-deep);">XP ×2 · ${Math.ceil(boostSec / 60)}p</strong>` : `<span data-streak-value="goal">${effectiveStreak} ngày liên tiếp</span>`}</span>
                  </div>

                  <div class="ac-week-cal">
                    ${weekCal
                      .map(
                        (d) => `
                      <div style="text-align:center;" title="${escapeHtml(d.dateKey)}">
                        <div style="font-size:10px;font-weight:700;color:var(--ac-muted);margin-bottom:3px;">${d.dayLabel}</div>
                        <div class="ac-week-dot ${
                          d.status === 'active'
                            ? 'is-active'
                            : d.status === 'frozen'
                              ? 'is-frozen'
                              : d.status === 'today'
                                ? 'is-today'
                                : ''
                        }">${d.status === 'active' ? UI_STROKE_ICONS.check : d.status === 'frozen' ? `${UI_STROKE_ICONS.snowflake}<span class="yb-sr-only">❄</span>` : '·'}</div>
                      </div>
                    `,
                      )
                      .join('')}
                  </div>

                  <div class="ac-rail-kpi-grid">
                    <div class="ac-rail-kpi-box">
                      <div class="ac-rail-kpi-label">Bài đã xong</div>
                      <div data-rail-completed-count class="ac-rail-kpi-val">${completedCount}</div>
                    </div>
                    <div class="ac-rail-kpi-box">
                      <div class="ac-rail-kpi-label">${lang === 'zh' ? 'Chữ Hán viết' : lang === 'en' ? 'Âm IPA' : 'Kana/Kanji'}</div>
                      <div data-rail-mastered-count class="ac-rail-kpi-val">${masteredCount}</div>
                    </div>
                  </div>

                  <div data-rail-quests-section style="padding-top:11px;border-top:1.5px solid var(--ac-border);">
                    <div style="display:flex;justify-content:space-between;align-items:center;font-size:12.5px;font-weight:800;color:var(--ac-ink);margin-bottom:8px;">
                      <span>Nhiệm vụ hôm nay</span>
                      <span data-rail-quests-count style="font-size:11.5px;color:var(--ac-muted);">${dailyQuests.filter((q) => q.completed).length}/3</span>
                    </div>
                    <div data-rail-quests-list style="display:flex;flex-direction:column;gap:8px;">
                      ${dailyQuests
                        .map((q) => {
                          const p = Math.min(100, Math.round((q.current / Math.max(1, q.target)) * 100));
                          return `
                          <div style="font-size:12px;">
                            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:3px;">
                              <span style="font-weight:700;color:var(--ac-ink-2);">${escapeHtml(q.titleVi)}</span>
                              ${
                                q.claimed
                                  ? `<span class="yb-nowrap" style="font-size:11px;font-weight:800;color:var(--ac-brand-text);">Đã&nbsp;nhận</span>`
                                  : q.completed
                                    ? `<button type="button" class="btn btn-sm btn-comm yb-nowrap" data-claim-dq="${q.id}" data-dq-gem="${q.rewardXu}" style="padding:4px 10px;font-size:11px;min-height:30px;">+${q.rewardXu}&nbsp;Ngọc</button>`
                                    : `<span class="yb-nowrap" style="font-size:11px;font-weight:700;color:var(--ac-muted);">${q.current}/${q.target}</span>`
                              }
                            </div>
                            <div class="progress-track" style="height:6px;">
                              <div class="progress-fill" style="--p:${p / 100};background:${q.completed ? 'var(--ac-gold)' : 'var(--ac-brand)'};"></div>
                            </div>
                          </div>
                        `;
                        })
                        .join('')}
                    </div>
                  </div>
                </div>

                <div data-gem-shop>
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px;">
                    <span style="font-size:12.5px;font-weight:800;color:var(--ac-ink);">Cửa hàng Ngọc</span>
                    <span class="yb-nowrap" style="font-size:11px;font-weight:700;color:var(--ac-muted);">${escapeHtml(activeProfileDisplayName)}</span>
                  </div>
                  <div data-free-streak-cushion style="font-size:11.5px;color:var(--ac-ink-2);font-weight:600;padding:7px 9px;border-radius:10px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);line-height:1.4;">
                    Bảo vệ chuỗi miễn&nbsp;phí: <strong>${effectiveFreezesLeft}/${MAX_STREAK_FREEZES}</strong> lượt (0 Ngọc).
                  </div>
                  <div class="yb-shop-grid">
                    <div class="yb-shop-item" data-shop-item="xp-boost">
                      <div class="yb-shop-item-head">
                        <span style="font-size:12px;font-weight:800;color:var(--ac-ink);">XP Boost ×2 · 15p</span>
                        <span class="yb-shop-price-pill">${XP_BOOST_GEM_PRICE}&nbsp;Ngọc</span>
                      </div>
                      <div style="font-size:11px;color:var(--ac-muted);line-height:1.35;">Nhân đôi XP trong 15 phút (1 lượt/ngày).</div>
                      ${
                        boostSec > 0
                          ? `<div data-xp-boost-active style="font-size:11px;color:var(--ac-brand-text);font-weight:800;display:inline-flex;align-items:center;gap:5px;">${UI_STROKE_ICONS.check}<span>Đang bật · còn ${Math.ceil(boostSec / 60)}p</span></div>`
                          : opts.progress.lastBoostShopDate !== todayIsoDate()
                            ? `<button type="button" class="btn btn-sm ${gems >= XP_BOOST_GEM_PRICE ? 'btn-comm' : 'btn-soft'}" data-buy-boost style="width:100%;">Mua (${XP_BOOST_GEM_PRICE})</button>`
                            : `<div data-xp-boost-expired style="font-size:11px;color:var(--ac-muted);font-weight:700;">Hôm nay đã dùng</div>`
                      }
                    </div>
                    ${(() => {
                      const passStatus = getWeeklyPracticePassStatus(opts.progress);
                      if (passStatus.state === 'active') {
                        return `<div class="yb-shop-item" data-practice-pass-active style="background:var(--ac-brand-soft);border-color:var(--ac-brand);color:var(--ac-ink);">
                             <div class="yb-shop-item-head">
                               <span style="font-size:12px;font-weight:800;color:var(--ac-brand-text);">Gói Tuần đang mở</span>
                               <span class="yb-shop-price-pill">+50%&nbsp;XP</span>
                             </div>
                             <div style="font-size:11px;color:var(--ac-ink-2);line-height:1.35;">+50% XP ôn tập · Hạn: ${escapeHtml(passStatus.expiryDateIso)}.</div>
                             <a href="#/review?pass=weekly" class="btn btn-sm btn-comm yb-nowrap" data-open-weekly-pass style="width:100%;box-sizing:border-box;text-align:center;">Vào ôn&nbsp;→</a>
                           </div>`;
                      }
                      if (passStatus.state === 'expired') {
                        return `<div class="yb-shop-item" data-practice-pass-expired style="background:var(--ac-err-soft);border-color:var(--ac-err);color:var(--ac-ink);">
                             <div class="yb-shop-item-head">
                               <span style="font-size:12px;font-weight:800;color:var(--ac-err-deep);">Gói Tuần hết hạn</span>
                               <span class="yb-shop-price-pill">${PRACTICE_PASS_GEM_PRICE}&nbsp;Ngọc</span>
                             </div>
                             <div style="font-size:11px;color:var(--ac-ink-2);line-height:1.35;">Hết hạn ${escapeHtml(passStatus.lastExpiredDateIso ?? '')}. Gia hạn đến ${escapeHtml(passStatus.expiryDateIso)}.</div>
                             <button type="button" class="btn btn-sm btn-comm" data-buy-pass style="width:100%;">Gia hạn (${PRACTICE_PASS_GEM_PRICE})</button>
                           </div>`;
                      }
                      return `<div class="yb-shop-item" data-shop-item="weekly-pass">
                        <div class="yb-shop-item-head">
                          <span style="font-size:12px;font-weight:800;color:var(--ac-ink);">Gói Luyện Tuần</span>
                          <span class="yb-shop-price-pill">${PRACTICE_PASS_GEM_PRICE}&nbsp;Ngọc</span>
                        </div>
                        <div style="font-size:11px;color:var(--ac-muted);line-height:1.35;">+50% XP ôn tập đến CN (${escapeHtml(passStatus.expiryDateIso)}).</div>
                        <button type="button" class="btn btn-sm ${gems >= PRACTICE_PASS_GEM_PRICE ? 'btn-comm' : 'btn-soft'}" data-buy-pass style="width:100%;">Mở (${PRACTICE_PASS_GEM_PRICE})</button>
                      </div>`;
                    })()}
                  </div>
                  <div data-freeze-msg data-gem-shop-msg role="status" aria-live="polite" style="font-size:12px;font-weight:700;display:none;margin-top:8px;padding:7px 9px;border-radius:9px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);"></div>
                  <div style="margin-top:8px;font-size:11px;color:var(--ac-muted);line-height:1.4;">
                    Ngọc thưởng miễn&nbsp;phí 0 đồng · <a href="#/terms" data-shop-terms-link style="color:var(--ac-brand-text);font-weight:700;text-decoration:underline;">Điều khoản &amp; Hoàn tiền</a>
                  </div>
                </div>
              </div>
            </div>
          </div>`
              : `<div class="ac-rail-card ac-rail-collapsible-card" data-rail-block="preschool-calm">
                   <div class="ac-rail-bar-head">
                     <span style="font-size:13px;font-weight:800;color:var(--ac-brand-text);">Góc học Mầm non 4–6 · tối đa ${sessionLimitMin}p/phiên</span>
                   </div>
                 </div>`
          }

          <!-- Khối 2/2 cột phải: Luyện tập nhanh (thu gọn) -->
          <div class="ac-rail-card ac-rail-collapsible-card ac-rail-practice-pill" data-rail-block="practice-and-account">
            <div class="ac-rail-bar-head">
              <button type="button" class="ac-rail-toggle-btn ac-rail-toggle-full" data-rail-toggle="practice" aria-expanded="false">
                <span style="display:inline-flex;align-items:center;gap:6px;">${UI_STROKE_ICONS.zap}<span>Luyện nhanh</span></span>
                ${mistakeCount > 0 ? `<span class="ac-rail-badge">${mistakeCount} lỗi</span>` : ''}
                <span class="ac-rail-chevron">${UI_STROKE_ICONS.chevronDown}</span>
              </button>
            </div>
            <div class="ac-rail-drawer-body is-collapsed" data-rail-drawer-body="practice">
              <div class="ac-rail-quick-grid">
                <a href="${safeHref(mistakesHref)}" class="ac-rail-link">
                  <span>Sửa lỗi sai</span>
                  <span class="ac-rail-sub" style="${mistakeCount > 0 ? 'color:var(--ac-err);' : ''}">${mistakeCount > 0 ? `${mistakeCount} từ` : 'Trống'}</span>
                </a>
                ${
                  activeAgeBand !== '4-6'
                    ? `<a href="${safeHref(matchHref)}" class="ac-rail-link">
                         <span>Ghép cặp 60 giây</span>
                         <span class="ac-rail-sub">Phản xạ</span>
                       </a>
                       <a href="${safeHref(placementHref)}" class="ac-rail-link">
                         <span>Kiểm tra xếp cấp</span>
                         <span class="ac-rail-sub">Nhảy cấp</span>
                       </a>`
                    : ''
                }
                <a href="${safeHref(healHref)}" class="ac-rail-link" data-free-review-link>
                  <span>${escapeHtml(resolvePracticeSessionMode('recover-heart').labelVi)}</span>
                  <span class="ac-rail-sub yb-nowrap" style="color:var(--ac-brand-text);">Miễn&nbsp;phí</span>
                </a>
              </div>
              ${
                auth.kind === 'signed-in'
                  ? `<div style="margin-top:12px;padding-top:12px;border-top:1.5px solid var(--ac-border);">
                       ${renderCloudSyncIndicatorHtml(syncSnap, { variant: 'shell' })}
                       ${
                         auth.lastSyncError
                           ? `<div data-shell-sync-error style="margin-top:8px;padding:8px 10px;border-radius:10px;background:var(--ac-err-soft);border:1px solid var(--ac-err);font-size:11.5px;color:var(--ac-err-deep);">
                                <div style="display:flex;align-items:center;gap:5px;font-weight:800;">${UI_STROKE_ICONS.warn}<span>Đồng bộ gặp lỗi:</span></div> ${escapeHtml(auth.lastSyncError)}
                                <div style="margin-top:6px;"><a href="#/profile" class="btn btn-sm btn-soft" style="width:100%;text-align:center;">Kiểm tra &amp; Thử lại</a></div>
                              </div>`
                           : ''
                       }
                     </div>`
                  : ''
              }
            </div>
          </div>
        </aside>
      </div>
    </div>
  `;

  opts.root.querySelectorAll<HTMLButtonElement>('[data-rail-toggle]').forEach((toggleBtn) => {
    toggleBtn.addEventListener('click', () => {
      audioService.playSfx('tap');
      const targetKey = toggleBtn.dataset.railToggle;
      if (!targetKey) return;
      const bodyEl = opts.root.querySelector<HTMLElement>(`[data-rail-drawer-body="${targetKey}"]`);
      const cardEl = toggleBtn.closest<HTMLElement>('.ac-rail-collapsible-card');
      if (!bodyEl) return;
      const willExpand = bodyEl.classList.contains('is-collapsed');
      bodyEl.classList.toggle('is-collapsed', !willExpand);
      bodyEl.classList.remove('is-desktop-collapsed');
      cardEl?.classList.toggle('is-expanded', willExpand);
      toggleBtn.setAttribute('aria-expanded', willExpand ? 'true' : 'false');
    });
  });

  opts.root.querySelectorAll<HTMLAnchorElement>('.ac-nav-item, .ac-mobile-tool-pill').forEach((navLink) => {
    navLink.addEventListener('click', () => {
      audioService.playSfx('tap');
    });
  });

  opts.root.querySelectorAll('[data-open-auth]').forEach((el) => {
    el.addEventListener('click', () => openAuthModalWithComplianceGate(opts.settings));
  });
  const resolveSchoolSwitchTargetHref = (curHash: string, nextLang: ActiveLanguage): string => {
    const clean = (curHash || '#/path').split('?')[0];
    const prefix = nextLang === 'zh' ? '#' : `#/${nextLang}`;
    if (/^#\/(?:(?:en|ja)\/)?songs(\/|$)/.test(clean)) return `${prefix}/songs`;
    if (/^#\/(?:(?:en|ja)\/)?stories(\/|$)/.test(clean)) return `${prefix}/stories`;
    if (/^#\/(?:(?:en|ja)\/)?radio(\/|$)/.test(clean)) return `${prefix}/radio`;
    if (/^#\/(?:(?:en|ja)\/)?mock-test(\/|$)/.test(clean)) return `${prefix}/mock-test`;
    if (/^#\/(?:(?:en|ja)\/)?ai-tutor(\/|$)/.test(clean)) return `${prefix}/ai-tutor`;
    if (/^#\/(review|leaderboard|profile)(\/|$)/.test(clean)) return clean;
    return `${prefix}/path`;
  };
  opts.root.querySelectorAll<HTMLAnchorElement>('[data-school-lang]').forEach((link) => {
    link.addEventListener('click', async (e) => {
      const nextLang = link.dataset.schoolLang as ActiveLanguage | undefined;
      if (!nextLang) return;
      const targetHref = resolveSchoolSwitchTargetHref(window.location.hash, nextLang);
      if (nextLang === lang && window.location.hash === targetHref) return;
      e.preventDefault();
      safeSessionSetItem('yubao-explicit-school-switch', '1');
      const liveSettings = await ensureSettings().catch(() => opts.settings);
      const patch: Partial<SettingsRecord> = { activeLang: nextLang };
      if (!liveSettings.onboardingDone || (liveSettings.onboardingVersion ?? 0) < CURRENT_ONBOARDING_VERSION) {
        patch.onboardingDone = true;
        patch.onboardingVersion = CURRENT_ONBOARDING_VERSION;
      }
      await saveSettings(patch, { isNavigation: true }).catch(() => {});
      void triggerBackgroundSync(`SchoolSwitcher:${nextLang}`);
      if (window.location.hash !== targetHref) {
        window.location.hash = targetHref;
      } else {
        window.dispatchEvent(new HashChangeEvent('hashchange'));
      }
    });
  });
  opts.root.querySelectorAll<HTMLButtonElement>('[data-open-quick-search]').forEach((btn) => {
    btn.addEventListener('click', () => {
      audioService.playSfx('tap');
      void import('./QuickJumpModal').then((m) => m.openQuickJumpModal(lang));
    });
  });
  opts.root.querySelectorAll<HTMLButtonElement>('[data-backdrop-pick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextBd = btn.dataset.backdropPick;
      if (!nextBd) return;
      applyBackdropEverywhere(nextBd as Parameters<typeof applyBackdropEverywhere>[0], 'AppShell:backdrop');
      recordManualBackdropChoice(getActiveBackdrop());
      syncBackdropControlsInDom(getActiveBackdrop(), opts.root);
      audioService.playSfx('toggle');
    });
  });
  opts.root.querySelectorAll<HTMLButtonElement>('[data-cycle-backdrop]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextBd = cycleNextBackdrop('AppShell:cycleBackdrop');
      recordManualBackdropChoice(nextBd);
      btn.setAttribute('title', `Nền hiện tại: ${getBackdropMeta(nextBd).labelVi} · Chạm để đổi nền`);
      audioService.playSfx('toggle');
    });
  });
  const syncSfxButtons = () => {
    const on = typeof audioService.isSfxEnabled === 'function' ? audioService.isSfxEnabled() : true;
    opts.root.querySelectorAll<HTMLButtonElement>('[data-toggle-sfx]').forEach((b) => {
      b.innerHTML = on ? UI_STROKE_ICONS.soundOn : UI_STROKE_ICONS.soundOff;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.setAttribute('title', on ? 'Âm thanh hiệu ứng: Đang bật' : 'Âm thanh hiệu ứng: Đang tắt');
    });
  };
  const boundStageEl = opts.root.querySelector<HTMLElement>('.yw-study-stage');
  const onExternalSfxChange = () => {
    if (!boundStageEl || !boundStageEl.isConnected) {
      window.removeEventListener(SHELL_SFX_CHANGE_EVENT, onExternalSfxChange);
      return;
    }
    syncSfxButtons();
  };
  const onQuickJumpKey = (ev: KeyboardEvent) => {
    if (!boundStageEl || !boundStageEl.isConnected) {
      window.removeEventListener('keydown', onQuickJumpKey);
      return;
    }
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
      ev.preventDefault();
      void import('./QuickJumpModal').then((m) => m.openQuickJumpModal(lang));
    }
  };
  window.addEventListener('keydown', onQuickJumpKey);
  window.addEventListener(SHELL_SFX_CHANGE_EVENT, onExternalSfxChange);
  opts.root.querySelectorAll<HTMLButtonElement>('[data-toggle-sfx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cur = typeof audioService.isSfxEnabled === 'function' ? audioService.isSfxEnabled() : true;
      const next = !cur;
      audioService.setSfxEnabled?.(next);
      syncSfxButtons();
      if (next) audioService.playSfx?.('toggle');
    });
  });
  opts.root.querySelector('[data-toggle-script]')?.addEventListener('click', () => {
    audioService.playSfx('toggle');
    const nextMode = getHanziScriptMode() === 'traditional' ? 'simplified' : 'traditional';
    setHanziScriptMode(nextMode);
    // Cụm L (73): Cho phép màn hình đang làm bài (vd HanziLab Luyện ghép bộ) tự render tại chỗ giữ nguyên tiến trình thay vì reload route
    const ev = new CustomEvent('yubao-hanzi-script-changed', { cancelable: true, detail: { mode: nextMode } });
    window.dispatchEvent(ev);
    const glyphSpan = opts.root.querySelector<HTMLElement>('[data-toggle-script-glyph]');
    const labelSpan = opts.root.querySelector<HTMLElement>('[data-toggle-script-label]');
    if (glyphSpan) glyphSpan.textContent = nextMode === 'traditional' ? '繁' : '简';
    if (labelSpan) labelSpan.textContent = nextMode === 'traditional' ? 'Phồn thể' : 'Giản thể';
    if (!ev.defaultPrevented) {
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    }
  });
  opts.root.querySelector('[data-toggle-en-accent]')?.addEventListener('click', () => {
    audioService.playSfx('toggle');
    setEnglishAccent(getEnglishAccent() === 'en-GB' ? 'en-US' : 'en-GB');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
  opts.root.querySelector('[data-toggle-ja-furi]')?.addEventListener('click', () => {
    audioService.playSfx('toggle');
    const nextFuri = !getJapaneseFuriganaEnabled();
    setJapaneseFuriganaEnabled(nextFuri);
    setLangHintsPreference('ja', nextFuri);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
  const syncShopBalanceUi = (gemsVal?: number) => {
    if (typeof gemsVal !== 'number') return;
    const formatted = gemsVal.toLocaleString('en-US');
    opts.root.querySelectorAll<HTMLElement>('[data-gem-shop-balance]').forEach((balEl) => {
      balEl.textContent = `${formatted} Ngọc`;
    });
    opts.root.querySelectorAll<HTMLElement>('[data-shell-gem-count]').forEach((cntEl) => {
      cntEl.textContent = formatted;
    });
  };
  // Lỗi 14 + GỐC 1: Kiểm tra hạn Gói Luyện Tuần từ dữ liệu mới nhất tại thời điểm bấm nút
  opts.root.querySelector<HTMLAnchorElement>('[data-open-weekly-pass]')?.addEventListener('click', (ev) => {
    const activeCard = opts.root.querySelector<HTMLElement>('[data-practice-pass-active]');
    if (!hasActiveWeeklyPracticePass(opts.progress)) {
      ev.preventDefault();
      if (activeCard) {
        const st = getWeeklyPracticePassStatus(opts.progress);
        activeCard.outerHTML = `<div data-practice-pass-expired style="margin-top:6px;padding:9px 10px;border-radius:11px;background:var(--ac-err-soft);border:1.5px solid var(--ac-err);font-size:11.5px;color:var(--ac-ink);line-height:1.45;">
          <div style="font-weight:800;color:var(--ac-err-deep);">Gói Luyện Tuần đã hết hạn (${escapeHtml(st.lastExpiredDateIso ?? '')})</div>
          <div style="color:var(--ac-ink-2);margin-top:2px;">Hãy tải lại hoặc bấm Gia hạn trong Cửa hàng Ngọc để mở tuần mới.</div>
        </div>`;
      }
      return;
    }
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem('yubao-review-focus', 'weekly-pass');
      }
    } catch {
      // ignore private mode
    }
    if (window.location.hash === '#/review' || window.location.hash.startsWith('#/review?')) {
      ev.preventDefault();
      const targetSec = document.getElementById('weekly-pass-section') ?? document.querySelector<HTMLElement>('[data-shell-body]');
      const shopMsg = opts.root.querySelector<HTMLElement>('[data-freeze-msg]');
      if (shopMsg) {
        shopMsg.style.display = 'block';
        shopMsg.style.color = 'var(--ac-brand-text)';
        shopMsg.textContent = 'Bạn đang ở khu vực Ôn tập Gói Luyện Tuần (+50% XP ôn tập đang áp dụng).';
      }
      if (targetSec) {
        targetSec.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
        targetSec.style.outline = '2.5px solid var(--ac-brand)';
        targetSec.style.outlineOffset = '4px';
        window.setTimeout(() => {
          targetSec.style.outline = '';
          targetSec.style.outlineOffset = '';
        }, 2200);
      }
      return;
    }
    void ensureProgress().then((liveP) => {
      if (!hasActiveWeeklyPracticePass(liveP)) {
        window.location.hash = '#/review?pass=weekly';
      }
    });
  });
  const openGemShopConfirmModal = (cfg: {
    itemKey: 'xp-boost' | 'weekly-pass';
    titleVi: string;
    price: number;
    currentGems: number;
    benefitVi: string;
    onConfirm: () => Promise<void>;
  }) => {
    document.querySelector('[data-gem-shop-confirm-modal]')?.remove();
    const afterGems = Math.max(0, cfg.currentGems - cfg.price);
    const modal = document.createElement('div');
    modal.className = 'yw-guidebook-modal';
    modal.setAttribute('data-gem-shop-confirm-modal', cfg.itemKey);
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.innerHTML = `
      <div class="yw-guidebook-dialog" style="max-width:440px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px;">
          <h3 style="margin:0;font-size:17px;font-weight:800;color:var(--ac-ink);">${escapeHtml(cfg.titleVi)}</h3>
          <button type="button" class="btn btn-sm btn-soft" data-gem-confirm-cancel aria-label="Đóng">✕</button>
        </div>
        <div style="padding:11px 13px;border-radius:12px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);margin-bottom:12px;font-size:13.5px;line-height:1.55;color:var(--ac-ink);">
          <div style="font-weight:800;margin-bottom:4px;">Bạn nhận được gì:</div>
          <div>${escapeHtml(cfg.benefitVi)}</div>
        </div>
        <div data-gem-confirm-price style="display:flex;justify-content:space-between;align-items:center;font-size:13.5px;font-weight:800;color:var(--ac-ink);padding:8px 12px;border-radius:10px;background:var(--ac-gold-soft);margin-bottom:14px;">
          <span>Giá: ${cfg.price} Ngọc</span>
          <span>Số dư: ${cfg.currentGems} → ${afterGems} Ngọc</span>
        </div>
        <div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;">
          <button type="button" class="btn btn-sm btn-soft" data-gem-confirm-cancel>Huỷ</button>
          <button type="button" class="btn btn-sm btn-comm" data-gem-confirm-ok>Xác nhận mua (-${cfg.price} Ngọc)</button>
        </div>
      </div>
    `;
    const prevFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const close = () => {
      document.removeEventListener('keydown', onEsc);
      modal.remove();
      prevFocus?.focus?.();
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('keydown', onEsc);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) close();
    });
    modal.querySelectorAll('[data-gem-confirm-cancel]').forEach((el) => el.addEventListener('click', close));
    modal.querySelector<HTMLButtonElement>('[data-gem-confirm-ok]')?.addEventListener('click', async (ev) => {
      const okBtn = ev.currentTarget as HTMLButtonElement | null;
      if (okBtn) okBtn.disabled = true;
      close();
      await cfg.onConfirm();
    });
    document.body.appendChild(modal);
  };
  opts.root.querySelector<HTMLButtonElement>('[data-buy-boost]')?.addEventListener('click', async (ev) => {
    const btn = ev.currentTarget as HTMLButtonElement | null;
    const latest = await ensureProgress();
    const curGems = getGems(latest);
    const el = opts.root.querySelector<HTMLElement>('[data-freeze-msg]');
    if (curGems < XP_BOOST_GEM_PRICE) {
      if (el) {
        el.style.display = 'block';
        el.style.color = 'var(--ac-err)';
        el.textContent = `Cần ${XP_BOOST_GEM_PRICE} Ngọc để mua XP Boost ×2 (bạn hiện có ${curGems} Ngọc).`;
      }
      return;
    }
    openGemShopConfirmModal({
      itemKey: 'xp-boost',
      titleVi: 'Xác nhận mua XP Boost ×2 · 15 phút',
      price: XP_BOOST_GEM_PRICE,
      currentGems: curGems,
      benefitVi: 'Nhân đôi (×2) toàn bộ XP bạn kiếm được trong 15 phút tới ở bài học, luyện nghe, đọc truyện và ôn tập (tối đa 1 lượt mỗi ngày).',
      onConfirm: async () => {
        const res = await buyXpBoostWithGems(15);
        if (el) {
          el.style.display = 'block';
          el.style.color = res.ok ? 'var(--ac-brand-text)' : 'var(--ac-err)';
          el.textContent = res.ok ? 'Đã kích hoạt XP Boost ×2 trong 15 phút!' : (res.error ?? '');
        }
        if (res.ok) {
          audioService.playSfx('coin');
          syncShopBalanceUi(res.progress?.gems);
          if (btn) {
            btn.disabled = true;
            btn.dataset.xpBoostActive = '1';
            btn.textContent = '✓ Đã kích hoạt XP Boost ×2 · 15p';
          }
          void triggerBackgroundSync('Shop:buyXpBoost');
          window.setTimeout(() => {
            if (typeof window !== 'undefined') window.dispatchEvent(new HashChangeEvent('hashchange'));
          }, 500);
        }
      },
    });
  });
  opts.root.querySelector<HTMLButtonElement>('[data-buy-pass]')?.addEventListener('click', async (ev) => {
    const btn = ev.currentTarget as HTMLButtonElement | null;
    const latest = await ensureProgress();
    const curGems = getGems(latest);
    const el = opts.root.querySelector<HTMLElement>('[data-freeze-msg]');
    if (curGems < PRACTICE_PASS_GEM_PRICE) {
      if (el) {
        el.style.display = 'block';
        el.style.color = 'var(--ac-err)';
        el.textContent = `Cần ${PRACTICE_PASS_GEM_PRICE} Ngọc để mở Gói Luyện Tuần (bạn hiện có ${curGems} Ngọc).`;
      }
      return;
    }
    const passPreview = getWeeklyPracticePassStatus(latest);
    openGemShopConfirmModal({
      itemKey: 'weekly-pass',
      titleVi: 'Xác nhận mở Gói Luyện Tuần',
      price: PRACTICE_PASS_GEM_PRICE,
      currentGems: curGems,
      benefitVi: `Cộng thêm +50% XP (+3 XP/thẻ, từ 6 lên 9 XP) cho mọi thẻ ôn tập đến hạn ở cả 3 ngôn ngữ Hoa–Anh–Nhật. Hạn dùng: hết Chủ nhật (${passPreview.expiryDateIso}).`,
      onConfirm: async () => {
        const passId = `weekly-drill:${currentWeekKey()}`;
        const res = await buyPracticePassWithGems(passId, PRACTICE_PASS_GEM_PRICE);
        if (el) {
          el.style.display = 'block';
          el.style.color = res.ok ? 'var(--ac-brand-text)' : 'var(--ac-err)';
          el.textContent = res.ok ? 'Đã mở Gói Luyện Tuần (+50% XP ôn tập tuần này)!' : (res.error ?? '');
        }
        if (res.ok) {
          audioService.playSfx('coin');
          syncShopBalanceUi(res.progress?.gems);
          if (btn) {
            btn.disabled = true;
            btn.dataset.practicePassActive = '1';
            btn.textContent = '✓ Gói Luyện Tuần đang bật (+50% XP ôn tập tuần này)';
          }
          void triggerBackgroundSync('Shop:buyPracticePass');
          window.setTimeout(() => {
            if (typeof window !== 'undefined') window.dispatchEvent(new HashChangeEvent('hashchange'));
          }, 500);
        }
      },
    });
  });
  opts.root.querySelectorAll<HTMLElement>('[data-claim-dq]').forEach((b) => {
    b.addEventListener('click', async () => {
      const id = b.dataset.claimDq as 'xp' | 'lesson' | 'mastery';
      if (id !== 'xp' && id !== 'lesson' && id !== 'mastery') return;
      const [latestProgress, latestSettings] = await Promise.all([ensureProgress(), ensureSettings()]);
      const liveTodayXp = getTodayXp(latestProgress);
      const liveGoal = Math.max(25, (latestSettings.dailyGoalMinutes ?? 10) * 5);
      const liveQuest = getDailyAcademyQuests(liveTodayXp, liveGoal).find((q) => q.id === id);
      if (!liveQuest || !liveQuest.completed || liveQuest.claimed) return;
      if (markDailyQuestClaimed(id, { todayXp: liveTodayXp, dailyGoalXp: liveGoal })) {
        audioService.playSfx('coin');
        await earnGems(DAILY_QUEST_REWARDS[id]);
        if (id === 'mastery') activateXpBoost(15, { source: 'legendary' });
        void triggerBackgroundSync('DailyQuest:claim');
        window.dispatchEvent(new HashChangeEvent('hashchange'));
      }
    });
  });

  bindInAppBrowserBanner(opts.root);
  opts.root.querySelector('[data-itp-open-auth]')?.addEventListener('click', () => {
    openAuthModalWithComplianceGate(opts.settings, {
      onSuccess: () => window.dispatchEvent(new HashChangeEvent('hashchange')),
    });
  });
  opts.root.querySelector('[data-itp-show-a2hs]')?.addEventListener('click', () => {
    const stepsEl = opts.root.querySelector<HTMLElement>('[data-itp-a2hs-steps]');
    if (stepsEl) {
      stepsEl.style.display = stepsEl.style.display === 'none' ? 'block' : 'none';
    }
  });
  opts.root.querySelector('[data-itp-dismiss]')?.addEventListener('click', () => {
    dismissSafariItpWarningFor7Days();
    opts.root.querySelector('[data-shell-ios-itp-card]')?.remove();
  });
  opts.root.querySelector('[data-pwa-first-open-dismiss]')?.addEventListener('click', () => {
    dismissPwaFirstOpenRecoveryCard();
    opts.root.querySelector('[data-shell-pwa-first-open]')?.remove();
  });
  opts.root.querySelector('[data-shell-purge-cache]')?.addEventListener('click', async () => {
    const res = await checkQuotaAndPurgeMediaCaches({ threshold: 0 });
    const st = opts.root.querySelector<HTMLElement>('[data-shell-purge-status]');
    if (st) {
      st.style.display = 'block';
      st.textContent =
        res.deletedCaches.length > 0
          ? `Đã giải phóng ${res.deletedCaches.length} kho đệm media (giữ nguyên toàn bộ tiến độ học).`
          : 'Đã kiểm tra kho đệm media (tiến độ học được giữ nguyên).';
    }
  });
  opts.root.querySelector('[data-sync-flush-now]')?.addEventListener('click', async () => {
    const res = await flushCloudSyncQueueNow();
    const lbl = opts.root.querySelector<HTMLElement>('[data-shell-sync-indicator] [data-sync-indicator-label]');
    if (lbl && !res.ok && res.error) {
      lbl.textContent = res.error;
    } else if (res.ok) {
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    }
  });
  opts.root.querySelector('[data-unmute-speaking]')?.addEventListener('click', () => {
    clearSpeakingMute();
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
  const installSlot = opts.root.querySelector<HTMLElement>('[data-shell-install-slot]');
  if (installSlot) {
    const syncInstallSlot = () => {
      if (!installSlot.isConnected) {
        unsubInstall();
        return;
      }
      installSlot.innerHTML = renderAppInstallBannerHtml({ ageBand: opts.settings.ageBand });
      bindAppInstallControls(installSlot, syncInstallSlot);
    };
    const unsubInstall = subscribeAppInstallChange(syncInstallSlot);
    bindAppInstallControls(installSlot, syncInstallSlot);
  }
  if (streakPreview.willConsumeFreeze || opts.progress.streak !== effectiveStreak) {
    void reconcileStreakFreezeOnOpen();
  }

  // Cụm I (50): Cập nhật tại chỗ XP / Mục tiêu / Ngọc / Nhiệm vụ cột phải ngay khi có biến động mà không cần chuyển màn
  const railProgressEl = opts.root.querySelector<HTMLElement>('[data-rail-block="progress"]');
  if (railProgressEl) {
    const bindClaimButtons = (container: ParentNode) => {
      container.querySelectorAll<HTMLElement>('[data-claim-dq]').forEach((b) => {
        b.addEventListener('click', async () => {
          const id = b.dataset.claimDq as 'xp' | 'lesson' | 'mastery';
          if (id !== 'xp' && id !== 'lesson' && id !== 'mastery') return;
          const [latestProgress, latestSettings] = await Promise.all([ensureProgress(), ensureSettings()]);
          const liveTodayXp = getTodayXp(latestProgress);
          const liveGoal = Math.max(25, (latestSettings.dailyGoalMinutes ?? 10) * 5);
          const liveQuest = getDailyAcademyQuests(liveTodayXp, liveGoal).find((q) => q.id === id);
          if (!liveQuest || !liveQuest.completed || liveQuest.claimed) return;
          if (markDailyQuestClaimed(id, { todayXp: liveTodayXp, dailyGoalXp: liveGoal })) {
            await earnGems(DAILY_QUEST_REWARDS[id]);
            if (id === 'mastery') activateXpBoost(15, { source: 'legendary' });
            void triggerBackgroundSync('DailyQuest:claim');
            void refreshRailInPlace();
          }
        });
      });
    };
    const refreshRailInPlace = async () => {
      if (!railProgressEl.isConnected) {
        unsubRailProgress();
        return;
      }
      try {
        const [freshProg, freshSett] = await Promise.all([ensureProgress(), ensureSettings()]);
        if (!railProgressEl.isConnected) return;
        const fGems = getGems(freshProg);
        const fBand = resolveEffectiveAgeBand(freshSett);
        const fAgePolicy = getAgeBandPolicy(fBand);
        const fLimitMin = getEffectiveSessionLimitMinutes(freshSett);
        const fIsChild = isChildAgeBand(fBand);
        opts.root.querySelectorAll<HTMLElement>('[data-rail-profile-pill]').forEach((el) => {
          el.textContent = `${fAgePolicy.shortLabelVi}${fIsChild ? ` · ${fLimitMin}p` : ''}`;
        });
        const fTodayXp = getTodayXp(freshProg);
        const fGoal = Math.max(25, (freshSett.dailyGoalMinutes ?? 10) * 5);
        const fGoalPct = Math.min(100, Math.round((fTodayXp / Math.max(1, fGoal)) * 100));
        const fScore = getYubaoScore(lang);
        const fQuests = getDailyAcademyQuests(fTodayXp, fGoal);
        syncShopBalanceUi(fGems);
        const fStreakPreview = previewStreakFreezeOnOpen(freshProg);
        const fEffectiveStreak = fStreakPreview.effectiveStreak;
        opts.root.querySelectorAll<HTMLElement>('[data-streak-value="mobile"], [data-streak-value="rail"]').forEach((el) => {
          el.textContent = String(fEffectiveStreak);
        });
        opts.root.querySelectorAll<HTMLElement>('[data-freeze-count]').forEach((el) => {
          el.textContent = String(fStreakPreview.effectiveFreezesLeft);
        });
        const fBoostSec = getXpBoostRemainingSec();
        const boostSlot = railProgressEl.querySelector<HTMLElement>('[data-rail-boost-slot]');
        if (boostSlot) {
          boostSlot.innerHTML =
            fBoostSec > 0
              ? `<strong style="color:var(--ac-gold-deep);">XP ×2 · ${Math.ceil(fBoostSec / 60)}p</strong>`
              : `<span data-streak-value="goal">${fEffectiveStreak} ngày liên tiếp</span>`;
        }
        opts.root.querySelectorAll<HTMLElement>('[data-rail-today-xp]').forEach((el) => {
          el.textContent = formatDailyGoalXpLabel(fTodayXp, fGoal);
        });
        opts.root.querySelectorAll<HTMLElement>('[data-rail-goal-fill]').forEach((el) => {
          el.style.setProperty('--p', String(fGoalPct / 100));
        });
        const compEl = railProgressEl.querySelector<HTMLElement>('[data-rail-completed-count]');
        if (compEl) compEl.textContent = String(fScore.coverage.completedSteps);
        const mastEl = railProgressEl.querySelector<HTMLElement>('[data-rail-mastered-count]');
        if (mastEl) mastEl.textContent = String(fScore.coverage.symbolsMastered);
        const qCountEl = railProgressEl.querySelector<HTMLElement>('[data-rail-quests-count]');
        if (qCountEl) qCountEl.textContent = `${fQuests.filter((q) => q.completed).length}/3`;
        const qListEl = railProgressEl.querySelector<HTMLElement>('[data-rail-quests-list]');
        if (qListEl) {
          qListEl.innerHTML = fQuests
            .map((q) => {
              const p = Math.min(100, Math.round((q.current / Math.max(1, q.target)) * 100));
              return `
                <div style="font-size:12px;">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:3px;">
                    <span style="font-weight:700;color:var(--ac-ink-2);">${escapeHtml(q.titleVi)}</span>
                    ${
                      q.claimed
                        ? `<span style="font-size:11px;font-weight:800;color:var(--ac-brand-text);">Đã nhận</span>`
                        : q.completed
                          ? `<button type="button" class="btn btn-sm btn-comm" data-claim-dq="${q.id}" data-dq-gem="${q.rewardXu}" style="padding:3px 9px;font-size:11px;">+${q.rewardXu} Ngọc</button>`
                          : `<span style="font-size:11px;font-weight:700;color:var(--ac-muted);">${q.current}/${q.target}</span>`
                    }
                  </div>
                  <div class="progress-track" style="height:6px;">
                    <div class="progress-fill" style="--p:${p / 100};background:${q.completed ? 'var(--ac-gold)' : 'var(--ac-brand)'};"></div>
                  </div>
                </div>
              `;
            })
            .join('');
          bindClaimButtons(qListEl);
        }
      } catch {
        // ignore transient refresh error
      }
    };
    let railRefreshScheduled = false;
    const unsubRailProgress = onProgressMutated(() => {
      if (railRefreshScheduled) return;
      railRefreshScheduled = true;
      queueMicrotask(() => {
        railRefreshScheduled = false;
        void refreshRailInPlace();
      });
    });
  }

  return opts.root.querySelector('[data-shell-body]') as HTMLElement;
}

/**
 * Banner cảnh báo rõ ngay khi khởi động hoặc đang học nếu IndexedDB mở lỗi và rơi sang DB trong RAM (DT2-049).
 * Trả về chuỗi rỗng khi IndexedDB hoạt động bình thường.
 */
export function renderMemoryFallbackBannerHtml(): string {
  if (!isUsingMemoryFallbackDb()) return '';
  const reason = getMemoryFallbackReason();
  const diag = getStorageDiagnostics();
  const count = Math.max(1, diag.idbWriteFailureCount + diag.writeFailureCount);
  return `
    <div data-ram-fallback-banner role="alert" style="margin:0 0 14px;padding:12px 15px;border-radius:14px;background:var(--ac-err-soft);border:1.5px solid var(--ac-err);color:var(--ac-ink);font-size:13px;line-height:1.5;">
      <div style="font-weight:800;color:var(--ac-err-deep);margin-bottom:3px;display:flex;align-items:center;gap:6px;">
        ${UI_STROKE_ICONS.warn}<span>Đang chạy trên bộ nhớ tạm RAM (${count} lỗi lưu trữ${reason ? ` · ${escapeHtml(reason)}` : ''})</span>
      </div>
      <div style="color:var(--ac-ink-2);">
        Trình duyệt đang chặn IndexedDB (ví dụ: chế độ Duyệt riêng tư, tắt Cookie hoặc trình duyệt nhúng). <strong>Tiến độ học sẽ mất khi tải lại trang</strong> nếu chưa đăng nhập đồng bộ đám mây hoặc mở lại bằng Safari / Chrome thường.
      </div>
    </div>
  `;
}

export function renderFocusShell(opts: {
  root: HTMLElement;
  progressPct: number;
  accentVar: string;
  wide?: boolean;
  backHref?: string;
  /** Khi true (vd bài học lộ trình chính), luôn quay về `backHref` thay vì trang trước đó như `#/profile`. */
  preferExplicitBackHref?: boolean;
  labelRight?: string;
  lang?: ActiveLanguage;
  /** Cụm E: Khi đang làm dở bài học, hỏi xác nhận trước khi thoát để tránh mất XP ngoài ý muốn. */
  confirmExitIf?: () => boolean;
  confirmExitMessageVi?: string;
}): { body: HTMLElement; setProgress: (pct: number, labelRight?: string) => void } {
  startStudyWellnessMonitor();
  const fallbackBackHref = opts.backHref ?? '#/path';
  // Cụm E + Cổng nối dây: bài học lộ trình chính (`preferExplicitBackHref: true`) luôn về Lộ trình thay vì lạc sang `#/profile`,
  // còn chế độ luyện nhanh (`mistakes`, `recover-heart`, `placement`) trả về đúng màn trước đó qua `getFocusBackHref`.
  const backHref = opts.preferExplicitBackHref && opts.backHref ? opts.backHref : getFocusBackHref(fallbackBackHref);
  const resolvedLang: ActiveLanguage =
    opts.lang ??
    (fallbackBackHref.startsWith('#/ja') ? 'ja' : fallbackBackHref.startsWith('#/en') ? 'en' : 'zh');
  if (typeof document !== 'undefined') {
    applyAccessibilityDocumentClasses();
    document.documentElement.dataset.theme = 'light';
    document.documentElement.classList.remove('theme-dark');
    document.documentElement.dataset.backdrop = getActiveBackdrop();
  }
  const targetDomLang = resolveDomLangForActiveLanguage(resolvedLang);
  const ramBannerHtml = renderMemoryFallbackBannerHtml();
  opts.root.innerHTML = `
    <div class="yw-study-stage is-focus-bg" data-active-lang="${resolvedLang}" data-target-dom-lang="${targetDomLang}">
      <div class="focus-shell ${opts.wide ? 'is-wide' : ''}">
        <div class="focus-topbar">
          <a href="${escapeHtml(backHref)}" class="ac-exit-btn" data-focus-exit aria-label="Quay lại">${UI_STROKE_ICONS.close}</a>
          <div class="progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(opts.progressPct)}">
            <div class="progress-fill" data-focus-fill style="--p:${opts.progressPct / 100};background:${opts.accentVar};"></div>
          </div>
          <span data-focus-label style="font-size:13.5px;font-weight:800;color:var(--ac-ink-2);min-width:44px;text-align:right;white-space:nowrap;">
            ${escapeHtml(opts.labelRight ?? `${Math.round(opts.progressPct)}%`)}
          </span>
        </div>
        ${ramBannerHtml}
        <div class="focus-body" data-focus-body></div>
      </div>
    </div>
  `;
  const exitBtn = opts.root.querySelector<HTMLAnchorElement>('[data-focus-exit]');
  if (exitBtn && opts.confirmExitIf) {
    exitBtn.addEventListener('click', (e) => {
      if (!opts.confirmExitIf?.()) return;
      e.preventDefault();
      if (document.querySelector('[data-exit-lesson-confirm]')) return;
      const modal = document.createElement('div');
      modal.className = 'yw-guidebook-modal';
      modal.setAttribute('data-exit-lesson-confirm', '1');
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      const warnMsg =
        opts.confirmExitMessageVi ??
        'Bạn đang làm dở bài học — nếu thoát lúc này, điểm XP của bài chưa hoàn thành sẽ chưa được cộng.';
      const isPreschoolStage = Boolean(opts.root.querySelector('.yw-study-stage.is-age-4-6'));
      // Cụm N (95): Nút trong popup thoát bài của mầm non (4–6 tuổi) phải đủ lớn (>= 76px) dễ chạm
      const btnSizeStyle = isPreschoolStage
        ? 'min-height:76px;min-width:150px;font-size:17px;padding:14px 20px;flex:1;'
        : '';
      modal.innerHTML = `
        <div class="yw-guidebook-dialog" style="max-width:440px;">
          <h3 style="margin:0 0 8px;font-size:18px;font-weight:800;color:var(--ac-ink);">Thoát bài học đang làm dở?</h3>
          <p style="margin:0 0 18px;font-size:14px;color:var(--ac-muted);line-height:1.55;">${escapeHtml(warnMsg)}</p>
          <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;">
            <button type="button" class="btn ${isPreschoolStage ? '' : 'btn-sm'} btn-comm" data-exit-stay style="${btnSizeStyle}">Ở lại học tiếp</button>
            <button type="button" class="btn ${isPreschoolStage ? '' : 'btn-sm'} btn-soft" data-exit-leave style="color:var(--ac-err);${btnSizeStyle}">Thoát về Lộ trình</button>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
      modal.querySelector('[data-exit-stay]')?.addEventListener('click', () => modal.remove());
      modal.querySelector('[data-exit-leave]')?.addEventListener('click', () => {
        modal.remove();
        window.location.hash = backHref;
      });
      modal.addEventListener('click', (ev) => {
        if (ev.target === modal) modal.remove();
      });
    });
  }
  const fill = opts.root.querySelector('[data-focus-fill]') as HTMLElement;
  const label = opts.root.querySelector('[data-focus-label]') as HTMLElement;
  const track = opts.root.querySelector('.progress-track') as HTMLElement;
  const body = opts.root.querySelector('[data-focus-body]') as HTMLElement;
  return {
    body,
    setProgress(pct: number, labelRight?: string) {
      const c = Math.max(0, Math.min(100, Math.round(pct)));
      fill.style.setProperty('--p', String(c / 100));
      track.setAttribute('aria-valuenow', String(c));
      label.textContent = labelRight ?? `${c}%`;
    },
  };
}
