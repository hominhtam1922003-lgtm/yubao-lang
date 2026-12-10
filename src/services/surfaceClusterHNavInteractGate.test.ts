// @vitest-environment happy-dom
/**
 * Cổng khoá Cụm H — Điều hướng & Tương tác (Sổ lỗi live Gaia):
 * - (44) Chuyển màn hình reset vị trí cuộn về đầu trang (`scrollTo(0,0)` + `scrollTop = 0`).
 * - (45) Nhấn `Escape` đóng popup Sổ tay (`LearningPath` / `LangPath`) và `VoiceConsentModal`.
 * - (46) Tìm kiếm nghĩa Việt không dấu (`"ca phe"` ra `"coffee"` / `"cà phê"`), Kanji tìm không thấy hiện `[data-kj-empty-state]`.
 * - (47) Khoá/mở khoá nhất quán: Chặng 2–4 & đề thi Chặng 2–4 khoá khi Chặng 1 = 0%; xong Bài 0.1 CHỈ mở 0.2 (không mở 0.3/0.4);
 *        bấm bài khoá hiện thông báo `[data-locked-toast]` ngay trong tầm nhìn.
 * - (65) Bấm đúp "Tiếp tục hướng dẫn" không nhảy qua trang lý thuyết.
 * - (66) Xoá trống tên hiển thị rồi bấm Lưu báo lỗi rõ `[data-pr-name-msg]` và giữ nguyên tên cũ.
 */
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openVoiceConsentModal } from '../components/VoiceConsentModal';
import { startRouter } from '../router';
import { renderFoundationLessonScreen } from '../screens/FoundationLessonScreen';
import { renderLangLabScreen } from '../screens/LangLabScreen';
import { renderLangPathScreen } from '../screens/LangPathScreen';
import { renderMockTestScreen } from '../screens/MockTestScreen';
import { renderProfileScreen } from '../screens/ProfileScreen';
import { foldVietnameseForSearch, matchesAccentInsensitive } from '../utils/vietnameseSearch';
import { clearAllDbStores, resetDbHandle } from './db';
import { getFoundationGateState, markFoundationLessonDone } from './foundationProgress';
import { clearLangLocalData } from './langProgressStore';
import { ensureProgress, ensureSettings, recordStudyActivity, saveSettings } from './srsEngine';
import { getStageUnlockStatus } from './stageUnlockPolicy';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(k: string) {
      return store.has(k) ? store.get(k)! : null;
    },
    key(i: number) {
      return Array.from(store.keys())[i] ?? null;
    },
    removeItem(k: string) {
      store.delete(k);
    },
    setItem(k: string, v: string) {
      store.set(k, String(v));
    },
  };
}

describe('Surface Cluster H Gate — Navigation & Interaction (44, 45, 46, 47, 65, 66)', () => {
  beforeEach(async () => {
    const ls = createMemoryStorage();
    vi.stubGlobal('localStorage', ls);
    Object.defineProperty(window, 'localStorage', { value: ls, configurable: true, writable: true });
    clearLangLocalData();
    resetDbHandle();
    await clearAllDbStores();
    document.body.innerHTML = '<div id="app"></div>';
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('(44) router resets scroll position to top when navigating to a new route', async () => {
    await saveSettings({ onboardingDone: true, ageBand: 'adult', activeLang: 'zh' });
    const scrollSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    document.documentElement.scrollTop = 920;

    const root = document.getElementById('app')!;
    window.location.hash = '#/privacy';
    startRouter(root);
    await vi.waitFor(
      () => {
        expect(scrollSpy).toHaveBeenCalled();
        expect(document.documentElement.scrollTop).toBe(0);
      },
      { timeout: 2000 },
    );
  });

  it('(45) Escape closes both VoiceConsentModal and Guidebook modal', async () => {
    // 1. VoiceConsentModal
    let declined = false;
    openVoiceConsentModal({
      learnerName: 'Bé Bông',
      onAllow: () => {},
      onDecline: () => {
        declined = true;
      },
    });
    expect(document.querySelector('[data-voice-consent-modal]')).not.toBeNull();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(document.querySelector('[data-voice-consent-modal]')).toBeNull();
    expect(declined).toBe(true);

    // 2. Guidebook modal on LangPathScreen
    const root = document.getElementById('app')!;
    window.location.hash = '#/en/path';
    const cleanup = await renderLangPathScreen(root, 'en');
    try {
      const openGbBtn = root.querySelector<HTMLButtonElement>('[data-open-lang-gb]');
      expect(openGbBtn).not.toBeNull();
      openGbBtn!.click();
      expect(document.querySelector('.yw-guidebook-modal')).not.toBeNull();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      expect(document.querySelector('.yw-guidebook-modal')).toBeNull();
    } finally {
      cleanup();
    }
  });

  it('(46) accent-insensitive Vietnamese search matches "ca phe" -> coffee & Kanji empty search shows explicit empty state', async () => {
    expect(foldVietnameseForSearch('Cà phê đá')).toBe('ca phe da');
    expect(matchesAccentInsensitive('cà phê', 'ca phe')).toBe(true);
    expect(matchesAccentInsensitive('đồng hồ', 'dong ho')).toBe(true);

    // LangPathScreen EN search with unaccented Vietnamese
    const root = document.getElementById('app')!;
    window.location.hash = '#/en/path';
    const cleanPath = await renderLangPathScreen(root, 'en');
    try {
      const inp = root.querySelector<HTMLInputElement>('[data-lang-search]')!;
      inp.value = 'xin chao';
      inp.dispatchEvent(new Event('input'));
      expect(root.querySelectorAll('[data-search-speak]').length).toBeGreaterThanOrEqual(1);
    } finally {
      cleanPath();
    }

    // Kanji search with non-existent query shows explicit empty state
    window.location.hash = '#/ja/kanji';
    const cleanKanji = await renderLangLabScreen(root, 'ja-kanji');
    try {
      const kInp = root.querySelector<HTMLInputElement>('[data-kj-search]')!;
      kInp.value = 'khongtontai12345';
      kInp.dispatchEvent(new Event('input'));
      const emptyEl = root.querySelector('[data-kj-empty-state]');
      expect(emptyEl).not.toBeNull();
      expect(emptyEl!.textContent).toContain('Không tìm thấy chữ Kanji');
    } finally {
      cleanKanji();
    }
  });

  it('(47) unified unlock policy: finishing 0.1 unlocks ONLY 0.2; Stages 2-4 & MockTest 2-4 stay locked at 0%; locked toast stays in viewport', async () => {
    // Finish Bài 0.1 ZH -> recordStudyActivity('foundation:zh:1') + markFoundationLessonDone('zh', 1)
    markFoundationLessonDone('zh', 1);
    await recordStudyActivity({ xpEarned: 25, source: 'foundation', activityKey: 'foundation:zh:1' });
    const prog = await ensureProgress();
    const settings = await ensureSettings();

    // Filter foundation: out -> finishing 0.1 must unlock ONLY 0.2, NOT 0.3 or 0.4!
    const realZhMain = prog.completedLessons.filter((k) => !k.startsWith('foundation:')).length;
    const f0 = getFoundationGateState('zh', settings.startingLevel ?? 1, realZhMain);
    expect(f0.isLessonUnlocked(1)).toBe(true);
    expect(f0.isLessonUnlocked(2)).toBe(true);
    expect(f0.isLessonUnlocked(3)).toBe(false);
    expect(f0.isLessonUnlocked(4)).toBe(false);

    // Stage 2..4 locked at 0%
    const unlockEn = getStageUnlockStatus('en', settings, prog);
    expect(unlockEn.isStageUnlocked(1)).toBe(true);
    expect(unlockEn.isStageUnlocked(2)).toBe(false);
    expect(unlockEn.isStageUnlocked(4)).toBe(false);

    // LangPathScreen clicking locked Stage 4 shows viewport toast [data-locked-toast] and stays on Stage 1
    const root = document.getElementById('app')!;
    window.location.hash = '#/en/path';
    const cleanPath = await renderLangPathScreen(root, 'en');
    try {
      const stage4Btn = root.querySelector<HTMLButtonElement>('[data-lang-stage="4"]')!;
      expect(stage4Btn.dataset.stageLocked).toBe('1');
      stage4Btn.click();
      expect(document.querySelector('[data-locked-toast]')).not.toBeNull();
      expect(root.querySelector<HTMLButtonElement>('[data-lang-stage="1"]')?.getAttribute('aria-selected')).toBe('true');
    } finally {
      cleanPath();
    }

    // MockTestScreen Stage 4 is locked at 0% & clicking shows [data-mt-lock-notice]
    window.location.hash = '#/en/mock-test';
    const cleanMock = await renderMockTestScreen(root, 'en');
    try {
      const st4 = root.querySelector<HTMLButtonElement>('[data-mt-st="4"]')!;
      expect(st4.dataset.stageLocked).toBe('1');
      st4.click();
      expect(root.querySelector('[data-mt-lock-notice]')).not.toBeNull();
    } finally {
      cleanMock();
    }
  });

  it('(65) double-clicking "Tiếp tục" in FoundationLessonScreen advances only 1 theory slide', async () => {
    const root = document.getElementById('app')!;
    window.location.hash = '#/duo/foundation/1';
    const cleanup = await renderFoundationLessonScreen(root, 'zh', 1);
    try {
      const initialHeading = root.querySelector('h1, h2')?.textContent ?? '';
      // Rapid double-click on [data-f0-next-slide] within < 280ms
      root.querySelector<HTMLButtonElement>('[data-f0-next-slide]')!.click();
      const afterFirstHeading = root.querySelector('h1, h2')?.textContent ?? '';
      root.querySelector<HTMLButtonElement>('[data-f0-next-slide]')?.click();
      const afterSecondImmediateHeading = root.querySelector('h1, h2')?.textContent ?? '';
      // Second immediate click must be ignored -> stays on slide 2 (does not skip slide 2!)
      expect(afterFirstHeading).not.toBe('');
      expect(afterSecondImmediateHeading).toBe(afterFirstHeading);
      expect(afterFirstHeading).not.toBe(initialHeading);
    } finally {
      cleanup();
    }
  });

  it('(66) saving an empty learner name on ProfileScreen displays warning [data-pr-name-msg] and preserves old name', async () => {
    await saveSettings({ learnerName: 'Minh Khôi' });
    const root = document.getElementById('app')!;
    window.location.hash = '#/profile';
    const cleanup = await renderProfileScreen(root);
    try {
      const inp = root.querySelector<HTMLInputElement>('[data-pr-name]')!;
      inp.value = '   ';
      root.querySelector<HTMLButtonElement>('[data-pr-save-name]')!.click();
      await new Promise((r) => setTimeout(r, 20));

      const msgEl = root.querySelector('[data-pr-name-msg]');
      expect(msgEl).not.toBeNull();
      expect(msgEl!.textContent).toContain('không được để trống');
      expect((await ensureSettings()).learnerName).toBe('Minh Khôi');
    } finally {
      cleanup();
    }
  });
});
