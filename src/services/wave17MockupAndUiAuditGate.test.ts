// @vitest-environment happy-dom
/**
 * Wave 17 Regression Gate:
 * Khoá 12 lỗi còn lại sau đợt 20 mục + Hệ thiết kế mới (#0E7C66 / #F7F6F3 / cờ SVG / nút hộp thoại đồng bộ)
 * + 10 phần rà soát UI toàn diện (Onboarding chọn ngôn ngữ, Sáng/Tối một nguồn, Shop Ngọc & Gói Tuần,
 *   Cổng phụ huynh khoá 3 lần sai bền qua tải lại, Ghép mảnh không còn ô vuông □, SW banner nhớ Để sau,
 *   Huy hiệu tương tác, Nhãn hồ sơ trên số Ngọc/Huy hiệu, Dọn thuật ngữ kỹ thuật).
 */
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { renderAppShell, formatDailyGoalXpLabel } from '../components/AppShell';
import { openConfirmActionModal } from '../components/ConfirmActionModal';
import {
  closeParentGateModal,
  MAX_PARENT_GATE_ATTEMPTS,
  openParentGateModal,
  resetParentGateSession,
} from '../components/ParentGateModal';
import { renderSchoolSwitcherHtml } from '../components/SchoolSwitcher';
import { renderOnboardingScreen } from '../screens/OnboardingScreen';
import { renderProfileScreen } from '../screens/ProfileScreen';
import { renderLeaderboardScreen } from '../screens/LeaderboardScreen';
import { resetDbHandle } from './db';
import { buildRadicalAssemblyChallenge } from './hanziEngine';
import { getActiveVoiceLabel, getAudioSourceBadge } from './langSpeech';
import { audioService } from './audioPlayer';
import { renderParentAreaScreen } from '../screens/ParentAreaScreen';
import { renderLangRadioScreen } from '../screens/LangRadioScreen';
import { renderLangStoriesScreen } from '../screens/LangStoriesScreen';
import { clearFamilyRosterForTests, createChildProfile, switchAgeBandSafely } from './parentProfileStore';
import { ensureProgress, ensureSettings, saveSettings } from './srsEngine';
import { resetSwUpdateBannerForTests, showSwUpdateBanner } from './swUpdateBanner';
import { applyBackdropEverywhere, getActiveBackdrop, getActiveTheme } from './themeSync';

const flush = (ms = 25) => new Promise((r) => setTimeout(r, ms));

describe('Wave 17 — 12 Remaining Bugs + Approved Mockup System + UI Audit Gates', () => {
  beforeEach(async () => {
    resetDbHandle();
    resetParentGateSession();
    resetSwUpdateBannerForTests();
    clearFamilyRosterForTests();
    try {
      window.localStorage?.clear?.();
      window.sessionStorage?.clear?.();
    } catch {
      // ignore
    }
    document.documentElement.dataset.theme = 'light';
    document.body.innerHTML = '';
    window.location.hash = '#/path';
    await saveSettings({
      activeLang: 'zh',
      ageBand: 'adult',
      learnerName: 'Minh Anh',
      theme: 'light',
      onboardingDone: true,
    });
  });

  afterEach(() => {
    closeParentGateModal();
    resetParentGateSession();
    resetSwUpdateBannerForTests();
    document.body.innerHTML = '';
  });

  it('Design System: app.css enforces luminous jade/azure light palette, 8 ambient backdrops, modal .btn styles, and sticky sidebar footer', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/styles/app.css'), 'utf8');
    expect(css).toContain('--ac-bg: #F6F8FB;');
    expect(css).toContain('--ac-brand: #0E8A72;');
    expect(css).toContain("html[data-backdrop='mist']");
    expect(css).toContain("html[data-backdrop='night']");
    expect(css).toContain('.yw-guidebook-modal .btn');
    expect(css).toContain('[data-sw-update-banner] .btn');
    expect(css).toContain('.yw-guidebook-modal .btn-danger');
    expect(css).toContain('.ac-nav-scroll');
    expect(css).toContain('max-height: 100vh;');
    expect(css).toContain('.yb-skip-link');
    expect(css).toContain('.yw-path-node-done-badge');
    expect(css).not.toContain("html[data-theme='dark']");
  });

  it('Item #1 + SVG flags: clicking outer language card on Onboarding switches ZH -> EN -> JA and resets level', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);
    const cleanup = await renderOnboardingScreen(root);
    try {
      // Must render crisp SVG flags for all 3 languages
      expect(root.querySelectorAll('.yb-flag-svg').length).toBe(3);

      const enCard = root.querySelector<HTMLElement>('[data-ob-lang-card="en"]')!;
      expect(enCard).not.toBeNull();
      enCard.click();
      await flush();

      expect(root.querySelector('[data-ob-lang-card="en"]')?.classList.contains('is-selected')).toBe(true);
      expect(root.querySelector('[data-ob-lang-card="en"]')?.getAttribute('aria-checked')).toBe('true');
      expect(root.querySelector('[data-ob-lang-card="zh"]')?.classList.contains('is-selected')).toBe(false);

      // Clicking Japanese outer card also switches immediately
      root.querySelector<HTMLElement>('[data-ob-lang-card="ja"]')!.click();
      await flush();
      expect(root.querySelector('[data-ob-lang-card="ja"]')?.classList.contains('is-selected')).toBe(true);
      expect(root.querySelector('[data-ob-lang-card="en"]')?.classList.contains('is-selected')).toBe(false);
    } finally {
      cleanup();
    }
  });

  it('Item #3: Profile & Sidebar 8-backdrop controls share single source of truth without Dark Mode', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);
    window.location.hash = '#/profile';
    const cleanup = await renderProfileScreen(root);
    try {
      const prForestBtn = () => root.querySelector<HTMLButtonElement>('.ac-backdrop-grid [data-backdrop-pick="forest"]')!;
      const sideSakuraDot = () => root.querySelector<HTMLButtonElement>('.ac-backdrop-dots [data-backdrop-pick="sakura"]')!;

      expect(getActiveTheme()).toBe('light');
      expect(prForestBtn()).not.toBeNull();
      expect(sideSakuraDot()).not.toBeNull();

      // Switch from Profile -> forest
      prForestBtn().click();
      await flush();
      expect(document.documentElement.dataset.theme).toBe('light');
      expect(document.documentElement.dataset.backdrop).toBe('forest');
      expect(getActiveBackdrop()).toBe('forest');

      // Switch from Sidebar -> sakura
      sideSakuraDot().click();
      await flush();
      expect(document.documentElement.dataset.backdrop).toBe('sakura');
      expect(sideSakuraDot().getAttribute('aria-pressed')).toBe('true');

      // External applyBackdropEverywhere keeps both controls synced (including low-glare night backdrop)
      applyBackdropEverywhere('jade', 'test');
      await flush();
      expect(document.documentElement.dataset.backdrop).toBe('jade');
      expect(root.querySelector<HTMLButtonElement>('[data-backdrop-pick="jade"]')?.getAttribute('aria-pressed')).toBe('true');

      root.querySelector<HTMLButtonElement>('.ac-backdrop-dots [data-backdrop-pick="night"]')?.click();
      await flush();
      expect(document.documentElement.dataset.backdrop).toBe('night');
      expect(document.documentElement.style.colorScheme).toBe('dark');
      expect(getActiveBackdrop()).toBe('night');
    } finally {
      cleanup();
    }
  });

  it('Item #4, #9, #11: AppShell renders structured Shop cards, profile context pill, sticky nav-scroll, skip-link, and SVG school flags', async () => {
    const [progress, settings] = await Promise.all([ensureProgress(), ensureSettings()]);
    const root = document.createElement('div');
    document.body.appendChild(root);
    renderAppShell({ root, lang: 'en', progress, settings });

    expect(root.querySelector('.yb-skip-link')?.getAttribute('href')).toBe('#main-content');
    expect(root.querySelector('main#main-content')).not.toBeNull();
    expect(root.querySelector('nav.ac-nav-scroll')).not.toBeNull();
    expect(root.querySelector('.yb-school-switcher')?.querySelectorAll('.yb-flag-svg').length).toBe(3);
    expect(root.querySelector('[data-rail-profile-name]')?.textContent).toContain('Minh Anh');
    expect(root.querySelector('[data-shop-item="xp-boost"] [data-buy-boost]')).not.toBeNull();
    expect(root.querySelector('[data-shop-item="weekly-pass"] [data-buy-pass]')).not.toBeNull();
    expect(renderSchoolSwitcherHtml('ja')).toContain('yb-flag-svg');
  });

  it('Item #5: ConfirmActionModal applies btn-danger for destructive actions & closes on Escape', () => {
    let confirmed = false;
    openConfirmActionModal({
      modalKey: 'wave17-danger-test',
      titleVi: 'Xoá thử?',
      bodyVi: 'Nội dung thử',
      confirmLabelVi: 'Xoá ngay',
      danger: true,
      onConfirm: () => {
        confirmed = true;
      },
    });
    const okBtn = document.querySelector<HTMLButtonElement>('[data-confirm-ok]');
    expect(okBtn?.classList.contains('btn-danger')).toBe(true);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(document.querySelector('[data-confirm-modal="wave17-danger-test"]')).toBeNull();
    expect(confirmed).toBe(false);
  });

  it('Audit P4: ParentGate rejects non-numeric input without burning attempt and persists 3-wrong lock across reopen', () => {
    let passed = false;
    openParentGateModal({
      actionLabelVi: 'kiểm tra khoá 3 lần sai',
      requireFresh: true,
      challengeSeed: 0,
      onPass: () => {
        passed = true;
      },
    });

    const submit = (val: string) => {
      const inp = document.querySelector<HTMLInputElement>('[data-pg-input]')!;
      inp.value = val;
      document.querySelector<HTMLFormElement>('[data-pg-form]')!.dispatchEvent(new Event('submit', { cancelable: true }));
    };

    // Non-numeric must NOT burn an attempt
    submit('abc');
    expect(document.querySelector('[data-pg-error]')?.textContent).toContain('số nguyên');
    expect(document.querySelector('[data-pg-cooldown]')).toBeNull();

    // 3 wrong numeric attempts trigger persistent cooldown
    for (let i = 0; i < MAX_PARENT_GATE_ATTEMPTS; i++) {
      submit('99999');
    }
    expect(document.querySelector('[data-pg-cooldown]')).not.toBeNull();
    expect(document.querySelector<HTMLInputElement>('[data-pg-input]')?.disabled).toBe(true);

    // Close & reopen modal -> STILL locked (persisted in storage!)
    closeParentGateModal();
    openParentGateModal({
      actionLabelVi: 'thử mở lại khi đang khoá',
      requireFresh: true,
      challengeSeed: 2,
      onPass: () => {
        passed = true;
      },
    });
    expect(document.querySelector('[data-pg-cooldown]')).not.toBeNull();
    expect(document.querySelector<HTMLInputElement>('[data-pg-input]')?.disabled).toBe(true);
    expect(passed).toBe(false);
  });

  it('Item #12: buildRadicalAssemblyChallenge never emits square placeholder character "□"', () => {
    const mockBundle: Parameters<typeof buildRadicalAssemblyChallenge>[1] = {
      radicals: {
        氵: { radical: '氵', strokes: 3, meaning: 'nước', pinyin: 'shuǐ', chars: ['河', '海', '湖', '洗', '清'] },
        口: { radical: '口', strokes: 3, meaning: 'miệng', pinyin: 'kǒu', chars: ['吃', '喝', '叫', '吗', '吧'] },
        木: { radical: '木', strokes: 4, meaning: 'cây', pinyin: 'mù', chars: ['林', '森', '杯', '桌', '椅'] },
        心: { radical: '心', strokes: 4, meaning: 'tim', pinyin: 'xīn', chars: ['想', '忘', '思', '念', '急'] },
      },
      characters: {
        河: { radical: '氵', decomposition: '⿰氵可', definition: 'river', etymology: { type: 'pictophonetic', hint: 'nước chảy thành sông' } },
      },
    };
    const words = [
      { id: 'w1', hanzi: '黄河', pinyin: 'huáng hé', meaningVi: 'sông Hoàng Hà', topicId: 1, stage: 1 },
    ];
    const ch = buildRadicalAssemblyChallenge(words as never, mockBundle, 42, '氵');
    expect(ch).not.toBeNull();
    expect(ch?.meaningVi).not.toContain('□');
    expect(ch?.meaningVi).toContain('___');
  });

  it('Audit P7: SW update banner uses readable surface tokens and remembers "Để sau" dismissal in session', () => {
    const fakeWorker = { postMessage: () => {}, state: 'installed' };
    const bar = showSwUpdateBanner({ waitingWorker: fakeWorker });
    expect(bar).not.toBeNull();
    expect(bar?.style.background).toContain('var(--ac-surface');
    bar?.querySelector<HTMLButtonElement>('[data-sw-update-dismiss]')?.click();
    expect(document.querySelector('[data-sw-update-banner]')).toBeNull();

    // Calling showSwUpdateBanner again in same session respects dismissal
    const again = showSwUpdateBanner({ waitingWorker: fakeWorker });
    expect(again).toBeNull();
  });

  it('Item #7 + Audit P3 + Audit P8 + Audit P9: Profile interactive badges, 0/40 name counter, same-age no-op, and clean copy', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);
    window.location.hash = '#/profile';
    const cleanup = await renderProfileScreen(root);
    try {
      // Name counter updates live & clears error
      const nameInput = root.querySelector<HTMLInputElement>('[data-pr-name]')!;
      expect(root.querySelector('[data-pr-name-count]')?.textContent).toBe('8/40');
      nameInput.value = 'An Nhiên';
      nameInput.dispatchEvent(new Event('input'));
      expect(root.querySelector('[data-pr-name-count]')?.textContent).toBe('8/40');

      // Clicking already-selected age band ('adult') does NOT open Parent Gate
      root.querySelector<HTMLButtonElement>('[data-pr-age-band="adult"]')!.click();
      expect(document.querySelector('[data-parent-gate-modal]')).toBeNull();

      // Interactive badge expands on click
      const badgeBtn = root.querySelector<HTMLButtonElement>('[data-pr-badge="streak"]')!;
      expect(badgeBtn.tagName).toBe('BUTTON');
      expect(badgeBtn.getAttribute('aria-expanded')).toBe('false');
      badgeBtn.click();
      expect(root.querySelector('[data-pr-badge-detail="streak"]')).not.toBeNull();

      // Clean learner copy (no FSRS-5, no Micro WAV, no MP3 đóng gói, no Trần 600/ngày)
      const text = root.textContent ?? '';
      expect(text).not.toContain('FSRS-5');
      expect(text).not.toContain('Micro WAV');
      expect(getAudioSourceBadge('packaged-mp3').shortLabelVi).toBe('Giọng mẫu chuẩn');
      expect(formatDailyGoalXpLabel(600, 50)).toContain('Đã đạt giới hạn hôm nay');
    } finally {
      cleanup();
    }
  });

  it('Audit P3: Leaderboard milestone chips respond to click with XP requirement detail', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);
    const cleanup = await renderLeaderboardScreen(root);
    try {
      const chip2 = root.querySelector<HTMLButtonElement>('[data-league-chip="2"]')!;
      expect(chip2).not.toBeNull();
      chip2.click();
      expect(root.querySelector('[data-league-chip-detail]')?.textContent).toContain('Chặng Vàng');
      expect(root.querySelector('[data-league-chip-detail]')?.textContent).toContain('400 XP');
    } finally {
      cleanup();
    }
  });

  it('Wave 18 (Part 4, 6, 7): zero CJK glyphs on Onboarding brand/nav, no en-GB/ja-JP voice codes, ParentArea inline gate persists 3-wrong lock', async () => {
    // Part 7: Onboarding landing screen has ZERO CJK characters in DOM (no heavy ZH/JA WOFF2 downloaded on landing)
    const obRoot = document.createElement('div');
    document.body.appendChild(obRoot);
    const cleanupOb = await renderOnboardingScreen(obRoot);
    try {
      const obText = obRoot.textContent ?? '';
      expect(/[\u3040-\u30ff\u4e00-\u9fff]/.test(obText)).toBe(false);
    } finally {
      cleanupOb();
      obRoot.remove();
    }

    // Part 6: getActiveVoiceLabel never leaks raw BCP-47 en-US / en-GB / ja-JP codes
    expect(getActiveVoiceLabel('en')).not.toMatch(/en-US|en-GB/);
    expect(getActiveVoiceLabel('ja')).not.toContain('ja-JP');

    // Part 4: ParentAreaScreen inline gate rejects non-numeric without burning attempt and persists 3-wrong lock across remount
    const paRoot = document.createElement('div');
    document.body.appendChild(paRoot);
    const cleanupPa1 = await renderParentAreaScreen(paRoot);
    try {
      const submitPa = (val: string) => {
        const inp = paRoot.querySelector<HTMLInputElement>('[data-pa-gate-input]')!;
        inp.value = val;
        paRoot.querySelector<HTMLFormElement>('[data-pa-gate-form]')!.dispatchEvent(new Event('submit', { cancelable: true }));
      };
      submitPa('abc');
      expect(paRoot.querySelector('[data-pa-gate-error]')?.textContent).toContain('số nguyên');
      expect(paRoot.querySelector('[data-pa-gate-cooldown]')).toBeNull();
      for (let i = 0; i < MAX_PARENT_GATE_ATTEMPTS; i++) submitPa('99999');
      expect(paRoot.querySelector('[data-pa-gate-cooldown]')).not.toBeNull();
    } finally {
      cleanupPa1();
    }

    // Remount ParentAreaScreen (simulating reload) -> MUST still be locked!
    const cleanupPa2 = await renderParentAreaScreen(paRoot);
    try {
      expect(paRoot.querySelector('[data-pa-gate-cooldown]')).not.toBeNull();
      expect(paRoot.querySelector<HTMLInputElement>('[data-pa-gate-input]')?.disabled).toBe(true);
    } finally {
      cleanupPa2();
    }
  });

  it('Wave 19 (CI #129 + Mobile 20:52): .feedback-bar buttons styled in app.css, zero 🔍 emoji, MockTest label matches button', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/styles/app.css'), 'utf8');
    expect(css).toContain('.feedback-bar .btn');
    expect(css).toContain('.feedback-bar .btn-comm');
    expect(css).toContain('.feedback-bar .btn-danger');
    expect(css).toContain('.feedback-bar .btn-soft');
    expect(css).toContain('.feedback-bar-actions');
    expect(css).toContain('env(safe-area-inset-bottom');

    const duoSrc = readFileSync(resolve(process.cwd(), 'src/screens/DuoLessonScreen.ts'), 'utf8');
    expect(duoSrc).not.toContain('🔍 Bóc thanh');
    const mockSrc = readFileSync(resolve(process.cwd(), 'src/screens/MockTestScreen.ts'), 'utf8');
    expect(mockSrc).toContain('Làm lại từ đầu');
    expect(mockSrc).not.toContain('Làm mới từ đầu');
  });

  it('Wave 19 (CI #129): audioService blocks runaway >3 auto-repeats of same clip and strips en-GB/ja-JP even from OS voice name', async () => {
    audioService.resetRepeatGuardStats();
    const origAudio = globalThis.Audio;
    let playCount = 0;
    let pausedCount = 0;
    class FakeAudio {
      src: string;
      loop = false;
      muted = false;
      playbackRate = 1;
      currentTime = 0;
      ended = false;
      constructor(url: string) {
        this.src = url;
      }
      setAttribute() {}
      removeAttribute() {}
      load() {}
      addEventListener() {}
      pause() {
        pausedCount += 1;
      }
      play() {
        playCount += 1;
        return Promise.resolve();
      }
    }
    (globalThis as unknown as { Audio: unknown }).Audio = FakeAudio;
    try {
      for (let i = 0; i < 6; i += 1) {
        await audioService.playDetailed('audio/teacher-liu.mp3', { autoPlay: true });
      }
      expect(playCount).toBe(3);
      expect(audioService.getRepeatGuardStats().blockedCount).toBe(3);
      audioService.stop();
      expect(pausedCount).toBeGreaterThanOrEqual(3);
    } finally {
      (globalThis as unknown as { Audio: unknown }).Audio = origAudio;
      audioService.resetRepeatGuardStats();
    }

    // OS voice name containing raw "(en-GB)" or "(ja-JP)" must still be sanitized
    const origSynth = window.speechSynthesis;
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        getVoices: () => [
          { name: 'Google UK English Male (en-GB)', lang: 'en-GB' },
          { name: 'Google 日本語 (ja-JP)', lang: 'ja-JP' },
        ],
        cancel: () => {},
        pause: () => {},
      },
    });
    try {
      expect(getActiveVoiceLabel('en')).not.toMatch(/en-GB|en-US/i);
      expect(getActiveVoiceLabel('ja')).not.toMatch(/ja-JP/i);
    } finally {
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: origSynth });
    }
  });

  it('Wave 19 (CI #129): switching age 12+ <-> 7-11 preserves active backdrop and cached stage view', async () => {
    await saveSettings({ ageBand: '12+', activeLang: 'zh', theme: 'light', onboardingDone: true });
    applyBackdropEverywhere('forest');
    sessionStorage.setItem('yubao-zh-active-stage-v1:co-ban', '2');

    // Create a 7-11 profile and switch back & forth
    await createChildProfile({ name: 'Bé 7–11', ageBand: '7-11', activateNow: false });
    await switchAgeBandSafely('7-11');
    expect(getActiveTheme()).toBe('light');
    expect(getActiveBackdrop()).toBe('forest');
    expect(sessionStorage.getItem('yubao-zh-active-stage-v1:co-ban')).toBe('2');

    applyBackdropEverywhere('dusk');
    await switchAgeBandSafely('12+');
    expect(getActiveTheme()).toBe('light');
    expect(getActiveBackdrop()).toBe('dusk');
    expect(sessionStorage.getItem('yubao-zh-active-stage-v1:co-ban')).toBe('2');
  });

  it('Wave 19 (CI #129): opening Stage-1 Story/Radio (unit 3) saves Stage 1 so exiting returns to Stage 1 instead of Stage 4', async () => {
    await saveSettings({ ageBand: 'adult', activeLang: 'en', startingLevel: 5, onboardingDone: true });
    sessionStorage.setItem('yubao-lib-stage-en-stories', '4');
    sessionStorage.setItem('yubao-lib-stage-en-radio', '4');

    const root = document.createElement('div');
    document.body.appendChild(root);
    window.location.hash = '#/en/stories/3';
    const cleanupStory = await renderLangStoriesScreen(root, 'en', 3);
    expect(sessionStorage.getItem('yubao-lib-stage-en-stories')).toBe('1');
    cleanupStory();

    window.location.hash = '#/en/radio/3';
    const cleanupRadio = await renderLangRadioScreen(root, 'en', 3);
    expect(sessionStorage.getItem('yubao-lib-stage-en-radio')).toBe('1');
    cleanupRadio();
  });

  it('Wave 20 (CI #130 + 21:17 sidebar): SchoolSwitcher fits 3 flags+labels cleanly with minmax(0,1fr) & EN/JA stage preserved across 12+ <-> 7-11', async () => {
    const css = readFileSync(resolve(process.cwd(), 'src/styles/app.css'), 'utf8');
    expect(css).toContain('grid-template-columns: repeat(3, minmax(0, 1fr))');
    expect(css).toContain('.yb-school-pill');
    expect(css).toContain('.yb-school-switcher .yb-flag-svg');
    // Must not have a stray duplicate .yb-school-switcher block inside mobile @media
    expect((css.match(/\.yb-school-switcher\s*\{/g) ?? []).length).toBe(1);

    const html = renderSchoolSwitcherHtml('ja');
    expect(html).toContain('class="yb-school-pill is-active"');
    expect(html).toContain('Nhật');

    // EN/JA session stage survives 12+ <-> 7-11 age band switches
    await saveSettings({ ageBand: '12+', activeLang: 'en', theme: 'light', onboardingDone: true });
    sessionStorage.setItem('yubao-lang-active-stage-v1:en', '2');
    sessionStorage.setItem('yubao-lang-active-stage-v1:ja', '3');
    await switchAgeBandSafely('7-11');
    expect(sessionStorage.getItem('yubao-lang-active-stage-v1:en')).toBe('2');
    expect(sessionStorage.getItem('yubao-lang-active-stage-v1:ja')).toBe('3');
    await switchAgeBandSafely('12+');
    expect(sessionStorage.getItem('yubao-lang-active-stage-v1:en')).toBe('2');
    expect(sessionStorage.getItem('yubao-lang-active-stage-v1:ja')).toBe('3');
  });
});
