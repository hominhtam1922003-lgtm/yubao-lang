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
import { startStudyWellnessMonitor } from './WellnessBreakModal';
import { getAuthState, triggerBackgroundSync } from '../services/authService';
import { getContentVaultDiagnostics } from '../services/contentVault';
import {
  checkQuotaAndPurgeMediaCaches,
  getStorageDiagnostics,
  onProgressMutated,
  safeSessionSetItem,
} from '../services/storageGuard';
import { loadLangProgress } from '../services/langProgressStore';
import { getMistakeCount } from '../services/mistakeBank';
import {
  ECONOMY_CONFIG,
  ensureProgress,
  ensureSettings,
  saveSettings,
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
import { getFocusBackHref } from '../router';
import { escapeHtml, safeHref } from '../utils/html';
import { getTrustedNowMs } from '../services/trustedClock';
import { getCdnStatus } from '../services/cdnResilience';
import { resolveDomLangForActiveLanguage } from '../services/cjkFontPolicy';
import { openAuthModalWithComplianceGate } from '../services/childComplianceGuard';
import { flushCloudSyncQueueNow, getCloudSyncStatusSnapshot } from '../services/cloudSyncQueue';
import { renderCloudSyncIndicatorHtml } from './CloudSyncIndicator';
import {
  bindAppInstallControls,
  renderAppInstallBannerHtml,
  subscribeAppInstallChange,
} from './AppInstallPrompt';
import { renderSchoolSwitcherHtml } from './SchoolSwitcher';
import { applyBackdropEverywhere, getActiveBackdrop } from '../services/themeSync';
import { syncAutoNightBackdropIfEnabled } from '../services/studyPrefs';
import { audioService } from '../services/audioPlayer';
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
  const streakPreview = previewStreakFreezeOnOpen(opts.progress);
  const effectiveStreak = streakPreview.effectiveStreak;
  const speakingMuted = isSpeakingMuted();
  syncAutoNightBackdropIfEnabled();
  const activeBackdrop = getActiveBackdrop();
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = 'light';
    document.documentElement.classList.remove('theme-dark');
    document.documentElement.dataset.backdrop = activeBackdrop;
  }

  const zhMistakes = getMistakeCount();
  const langProg = lang === 'zh' ? null : loadLangProgress(lang);
  const mistakeCount = lang === 'zh' ? zhMistakes : (langProg?.mistakes.length ?? 0);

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
    badge?: string;
  }
  const isDictOrPhoneticsZh =
    hash.startsWith('#/dictionary') || hash.startsWith('#/pinyin-lab') || hash.startsWith('#/hanzi-lab');
  const isReviewOrTest =
    hash.startsWith('#/review') ||
    hash.startsWith('#/mock-test') ||
    hash.startsWith('#/en/mock-test') ||
    hash.startsWith('#/ja/mock-test') ||
    hash.startsWith('#/match-madness') ||
    hash.startsWith('#/en/match-madness') ||
    hash.startsWith('#/ja/match-madness') ||
    hash.startsWith('#/duo/mistakes') ||
    hash.startsWith('#/en/mistakes') ||
    hash.startsWith('#/ja/mistakes');
  const isMediaZh =
    hash.startsWith('#/stories') || hash.startsWith('#/radio') || hash.startsWith('#/songs');
  const isMediaEn =
    hash.startsWith('#/en/stories') || hash.startsWith('#/en/radio') || hash.startsWith('#/en/songs');
  const isMediaJa =
    hash.startsWith('#/ja/stories') || hash.startsWith('#/ja/radio') || hash.startsWith('#/ja/songs');

  // Kiến trúc điều hướng tối giản v21 (đúng 4 mục chính + Hồ sơ ở đáy = 5 tab chuẩn điện thoại & iPad)
  const allNavItems: ShellNavItem[] =
    lang === 'zh'
      ? [
          { href: '#/path', label: 'Lộ trình học', short: 'Học', icon: NAV_ICONS.path, active: hash.startsWith('#/path'), mobileCore: true, group: 'core' },
          { href: '#/dictionary', label: 'Từ điển', short: 'Từ điển', icon: NAV_ICONS.dictionary, active: isDictOrPhoneticsZh, mobileCore: true, group: 'core', badge: '11.533' },
          { href: '#/review', label: 'Ôn tập & Kiểm tra', short: 'Ôn tập', icon: NAV_ICONS.review, active: isReviewOrTest, mobileCore: true, group: 'core' },
          { href: '#/stories', label: 'Nghe & Đọc', short: 'Nghe', icon: NAV_ICONS.stories, active: isMediaZh, mobileCore: true, group: 'core' },
          { href: '#/profile', label: 'Hồ sơ', short: 'Hồ sơ', icon: NAV_ICONS.user, active: hash.startsWith('#/profile') || hash.startsWith('#/leaderboard'), mobileCore: true, group: 'personal' },
        ]
      : lang === 'en'
        ? [
            { href: '#/en/path', label: 'Lộ trình học', short: 'Học', icon: NAV_ICONS.path, active: hash.startsWith('#/en/path'), mobileCore: true, group: 'core' },
            { href: '#/en/phonics', label: '44 Âm IPA & Thì', short: 'IPA', icon: NAV_ICONS.sound, active: hash.startsWith('#/en/phonics'), mobileCore: true, group: 'core' },
            { href: '#/review', label: 'Ôn tập & Kiểm tra', short: 'Ôn tập', icon: NAV_ICONS.review, active: isReviewOrTest, mobileCore: true, group: 'core' },
            { href: '#/en/stories', label: 'Nghe & Đọc', short: 'Nghe', icon: NAV_ICONS.stories, active: isMediaEn, mobileCore: true, group: 'core' },
            { href: '#/profile', label: 'Hồ sơ', short: 'Hồ sơ', icon: NAV_ICONS.user, active: hash.startsWith('#/profile') || hash.startsWith('#/leaderboard'), mobileCore: true, group: 'personal' },
          ]
        : [
            { href: '#/ja/path', label: 'Lộ trình học', short: 'Học', icon: NAV_ICONS.path, active: hash.startsWith('#/ja/path'), mobileCore: true, group: 'core' },
            { href: '#/ja/kana', label: 'Kana & Kanji', short: 'Kana', icon: NAV_ICONS.sound, active: hash.startsWith('#/ja/kana') || hash.startsWith('#/ja/kanji'), mobileCore: true, group: 'core' },
            { href: '#/review', label: 'Ôn tập & Kiểm tra', short: 'Ôn tập', icon: NAV_ICONS.review, active: isReviewOrTest, mobileCore: true, group: 'core' },
            { href: '#/ja/stories', label: 'Nghe & Đọc', short: 'Nghe', icon: NAV_ICONS.stories, active: isMediaJa, mobileCore: true, group: 'core' },
            { href: '#/profile', label: 'Hồ sơ', short: 'Hồ sơ', icon: NAV_ICONS.user, active: hash.startsWith('#/profile') || hash.startsWith('#/leaderboard'), mobileCore: true, group: 'personal' },
          ];
  const showShopAndStats = allowShopAndStatsForAgeBand(activeAgeBand);
  const navItems = allNavItems.filter((n) => {
    if (
      !agePolicy.allowTheoryLabs &&
      (n.href === '#/en/phonics' || n.href === '#/ja/kana')
    ) {
      return false;
    }
    return true;
  });

  const primaryNavItems = navItems.filter((n) => n.group === 'core');
  const profileNavItem = navItems.find((n) => n.href === '#/profile');

  const accentStyle = `--ac-brand:${theme.brand};--ac-brand-deep:${theme.deep};--ac-brand-soft:${theme.soft};--ac-brand-text:${theme.text};`;
  const mistakesHref = lang === 'zh' ? '#/duo/mistakes' : `#/${lang}/mistakes`;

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
              ? `<span class="yc-pill-streak" data-streak-chip="mobile" title="Chuỗi ngày · ${escapeHtml(profileContextLabel)}">${NAV_ICONS.flame}<span data-streak-value="mobile">${effectiveStreak}</span></span>`
              : `<span class="ac-stat-chip" style="padding:4px 8px;font-size:12px;">Mầm non</span>`
          }
          ${
            mistakeCount > 0
              ? `<a href="${safeHref(mistakesHref)}" class="yc-pill-mistake" title="${mistakeCount} lỗi cần ôn">${mistakeCount} lỗi</a>`
              : ''
          }
          <button type="button" class="yc-icon-btn" data-toggle-night-backdrop title="${activeBackdrop === 'night' ? 'Chuyển sang nền Sáng' : 'Chuyển sang nền Tối dịu mắt'}" aria-label="Đổi giao diện Sáng / Tối">
            <span style="font-size:12px;font-weight:800;">${activeBackdrop === 'night' ? 'Sáng' : 'Tối'}</span>
          </button>
          <button type="button" class="yc-icon-btn" data-open-quick-search title="Tìm nhanh toàn app (Ctrl+K)" aria-label="Tìm nhanh bài học, từ vựng, cài đặt">
            ${UI_STROKE_ICONS.search}
          </button>
        </div>
      </header>
      <div class="ac-layout">
        <aside class="ac-sidebar" aria-label="Điều hướng chính">
          <a href="${lang === 'zh' ? '#/path' : `#/${lang}/path`}" class="ac-brand" style="flex-shrink:0;padding:4px 8px 14px;margin-bottom:2px;">
            <span class="ac-brand-mark" lang="${targetDomLang}">${BRAND_MARK_SVG}</span>
            <div class="ac-brand-copy">
              <div class="ac-brand-title">Yubao Lang</div>
            </div>
          </a>

          ${renderSchoolSwitcherHtml(lang)}

          <nav class="ac-nav-scroll" aria-label="Danh mục học">
            ${primaryNavItems
              .map(
                (n) => `
                <a href="${safeHref(n.href)}" class="ac-nav-item ${n.active ? 'is-active' : ''} ${n.mobileCore ? 'is-mobile-core' : ''}" ${n.active ? 'aria-current="page"' : ''}>
                  <span class="ac-nav-item-lead">
                    ${n.icon}
                    <span class="ac-nav-label-full">${escapeHtml(n.label)}</span>
                    <span class="ac-nav-label-short">${escapeHtml(n.short)}</span>
                  </span>
                  ${n.badge ? `<span class="yc-nav-count">${escapeHtml(n.badge)}</span>` : ''}
                </a>
              `,
              )
              .join('')}
            ${
              profileNavItem
                ? `<a href="#/profile" class="ac-nav-item yc-nav-profile-mobile-only ${profileNavItem.active ? 'is-active' : ''} is-mobile-core" ${profileNavItem.active ? 'aria-current="page"' : ''}>
                    <span class="ac-nav-item-lead">
                      ${profileNavItem.icon}
                      <span class="ac-nav-label-full">Hồ sơ</span>
                      <span class="ac-nav-label-short">Hồ sơ</span>
                    </span>
                  </a>`
                : ''
            }
          </nav>

          ${
            !isChildProfile
              ? `<div class="yc-sidebar-pro-group" aria-label="Tính năng nâng cao và Phòng thi">
                  <div class="yc-sidebar-pro-heading">Mở rộng &amp; Phòng thi</div>
                  ${
                    lang === 'zh'
                      ? `<a href="#/mastery-path" class="yc-sidebar-pro-link ${hash.startsWith('#/mastery-path') ? 'is-active' : ''}">
                          <span>Trọn bộ 10 Bậc</span>
                          <span class="yc-pro-badge">10 Bậc</span>
                        </a>
                        <a href="#/genz-lab" class="yc-sidebar-pro-link ${hash.startsWith('#/genz-lab') ? 'is-active' : ''}">
                          <span>Gen Z · Hot Mạng</span>
                          <span class="yc-pro-badge">60 từ</span>
                        </a>`
                      : ''
                  }
                  <a href="${lang === 'zh' ? '#/exam-hall' : `#/exam-hall/${lang}/1`}" class="yc-sidebar-pro-link ${hash.startsWith('#/exam-hall') || hash.startsWith('#/verify') || hash.startsWith('#/cam') ? 'is-active' : ''}">
                    <span>Phòng Thi Thực Tế</span>
                    <span class="yc-pro-badge is-accent">2 Cam</span>
                  </a>
                  <a href="${lang === 'zh' ? '#/songs' : `#/${lang}/songs`}" class="yc-sidebar-pro-link ${hash.startsWith('#/songs') || hash.startsWith(`#/${lang}/songs`) ? 'is-active' : ''}">
                    <span>SingLab 60fps</span>
                    <span class="yc-pro-badge">Nhạc</span>
                  </a>
                </div>`
              : ''
          }

          <div class="ac-sidebar-foot">
            <a href="#/profile" class="yc-sidebar-user ${profileNavItem?.active ? 'is-active' : ''}" data-shell-age-badge title="Hồ sơ &amp; Cài đặt · ${escapeHtml(profileContextLabel)}">
              <span class="yc-sidebar-avatar" aria-hidden="true">${escapeHtml((activeProfileDisplayName || 'H')[0].toUpperCase())}</span>
              <span class="yc-sidebar-user-meta" data-rail-profile-pill>
                <span class="yc-sidebar-user-name" data-rail-profile-name>${escapeHtml(activeProfileDisplayName)}</span>
                <span class="yc-sidebar-user-sub">${escapeHtml(agePolicy.shortLabelVi)}${isChildProfile ? ` · ${sessionLimitMin}p` : ''}</span>
              </span>
            </a>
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
              ? `<div class="yc-status-strip" data-rail-block="progress">
                  <div class="yc-status-strip-left">
                    ${
                      auth.kind === 'signed-in'
                        ? renderCloudSyncIndicatorHtml(syncSnap, { variant: 'shell' })
                        : ''
                    }
                    ${
                      auth.kind === 'signed-in' && auth.lastSyncError
                        ? `<a href="#/profile" data-shell-sync-error style="font-size:12px;font-weight:700;color:var(--ac-err-deep);text-decoration:none;">⚠ Lỗi đồng bộ · Thử lại</a>`
                        : ''
                    }
                  </div>
                  <div class="yc-status-strip-right">
                    <button type="button" class="yc-icon-btn" data-toggle-night-backdrop title="${activeBackdrop === 'night' ? 'Chuyển sang nền Sáng' : 'Chuyển sang nền Tối dịu mắt'}" aria-label="Đổi giao diện Sáng / Tối" style="width:auto;padding:0 10px;gap:5px;font-size:12px;font-weight:800;">
                      <span>${activeBackdrop === 'night' ? 'Nền sáng' : 'Nền tối'}</span>
                    </button>
                    <button type="button" class="yc-icon-btn" data-open-quick-search title="Tìm nhanh bài học, từ vựng (Ctrl+K)" aria-label="Tìm nhanh (Ctrl+K)">
                      ${UI_STROKE_ICONS.search}
                    </button>
                    <span class="yc-pill-streak" data-streak-chip="rail" title="Chuỗi ngày học liên tiếp · ${escapeHtml(streakPreview.freezeTooltipVi)}">
                      ${NAV_ICONS.flame}
                      <span data-streak-value="rail">${effectiveStreak}</span><span> ngày</span>
                    </span>
                    ${
                      mistakeCount > 0
                        ? `<a href="${safeHref(mistakesHref)}" class="yc-pill-mistake" data-rail-mistakes-pill>${mistakeCount} lỗi cần ôn</a>`
                        : ''
                    }
                  </div>
                </div>`
              : `<div class="yc-status-strip" data-rail-block="preschool-calm">
                  <span style="font-size:13px;font-weight:800;color:var(--ac-brand-text);">Góc học Mầm non 4–6 · tối đa ${sessionLimitMin}p/phiên</span>
                </div>`
          }
        </aside>
      </div>
    </div>
  `;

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
  opts.root.querySelectorAll<HTMLButtonElement>('[data-toggle-night-backdrop]').forEach((btn) => {
    btn.addEventListener('click', () => {
      audioService.playSfx('tap');
      const next = getActiveBackdrop() === 'night' ? 'default' : 'night';
      applyBackdropEverywhere(next, 'appShell:toggleNight');
      opts.root.querySelectorAll<HTMLButtonElement>('[data-toggle-night-backdrop]').forEach((b) => {
        const span = b.querySelector('span');
        if (span) span.textContent = next === 'night' ? (b.closest('.ac-mobile-topbar') ? 'Sáng' : 'Nền sáng') : (b.closest('.ac-mobile-topbar') ? 'Tối' : 'Nền tối');
      });
    });
  });
  opts.root.querySelectorAll<HTMLButtonElement>('[data-open-quick-search]').forEach((btn) => {
    btn.addEventListener('click', () => {
      audioService.playSfx('tap');
      void import('./QuickJumpModal').then((m) => m.openQuickJumpModal(lang));
    });
  });
  const boundStageEl = opts.root.querySelector<HTMLElement>('.yw-study-stage');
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

  // Cập nhật tại chỗ chuỗi ngày & thẻ hồ sơ khi có biến động tiến độ
  const railProgressEl = opts.root.querySelector<HTMLElement>('[data-rail-block="progress"]');
  if (railProgressEl) {
    const refreshRailInPlace = async () => {
      if (!railProgressEl.isConnected) {
        unsubRailProgress();
        return;
      }
      try {
        const [freshProg, freshSett] = await Promise.all([ensureProgress(), ensureSettings()]);
        if (!railProgressEl.isConnected) return;
        const fBand = resolveEffectiveAgeBand(freshSett);
        const fAgePolicy = getAgeBandPolicy(fBand);
        const fLimitMin = getEffectiveSessionLimitMinutes(freshSett);
        const fIsChild = isChildAgeBand(fBand);
        const fName =
          (freshSett.learnerName && freshSett.learnerName.trim()) ||
          activeRosterProfile?.name ||
          'Khách';
        opts.root.querySelectorAll<HTMLElement>('[data-rail-profile-name]').forEach((el) => {
          el.textContent = fName;
        });
        opts.root.querySelectorAll<HTMLElement>('.yc-sidebar-user-sub').forEach((el) => {
          el.textContent = `${fAgePolicy.shortLabelVi}${fIsChild ? ` · ${fLimitMin}p` : ''}`;
        });
        const fStreakPreview = previewStreakFreezeOnOpen(freshProg);
        const fEffectiveStreak = fStreakPreview.effectiveStreak;
        opts.root.querySelectorAll<HTMLElement>('[data-streak-value="mobile"], [data-streak-value="rail"]').forEach((el) => {
          el.textContent = String(fEffectiveStreak);
        });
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
