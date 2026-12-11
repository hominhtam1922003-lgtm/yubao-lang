// @vitest-environment happy-dom
/**
 * Bộ test khoá hồi quy toàn diện Đợt 13 (Tab 1):
 * - Khoá 100% 14 lỗi sống đã kiểm chứng trên live (PHẦN 1 #1–#14).
 * - Khoá cổng hiệu năng phông chữ, bộ đệm & chuyển cảnh (PHẦN 3).
 * - Khoá dọn thuật ngữ kỹ thuật & đổi email về admin@yubao.online (PHẦN 4).
 * - Khoá gom Tài khoản thành một chỗ duy nhất ở Hồ sơ (PHẦN 5).
 * - Khoá cập nhật nóng Service Worker & cờ tính năng từ xa (PHẦN 6).
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderAppShell } from '../components/AppShell';
import {
  applyRemoteFeatureFlagsPayload,
  ENABLE_AUTO_F0_TONE_GRADING,
  isFeatureEnabled,
  loadRemoteFeatureFlags,
  resetRemoteFeatureFlagsForTests,
} from '../config/featureFlags';
import { renderDuoLessonScreen } from '../screens/DuoLessonScreen';
import { renderForParentsScreen } from '../screens/ForParentsScreen';
import { renderLangLabScreen } from '../screens/LangLabScreen';
import { renderLangLessonScreen } from '../screens/LangLessonScreen';
import { renderLangMatchMadnessScreen } from '../screens/LangMatchMadnessScreen';
import { renderLangRadioScreen } from '../screens/LangRadioScreen';
import { renderMatchMadnessScreen } from '../screens/MatchMadnessScreen';
import { renderPinyinLabScreen } from '../screens/PinyinLabScreen';
import { renderPrivacyScreen } from '../screens/PrivacyScreen';
import { renderProfileScreen } from '../screens/ProfileScreen';
import { renderRadioScreen } from '../screens/RadioScreen';
import { renderReviewScreen } from '../screens/ReviewScreen';
import { renderStoriesScreen } from '../screens/StoriesScreen';
import { renderJapaneseRubyHtml } from '../utils/japaneseFurigana';
import { audioService } from './audioPlayer';
import * as authService from './authService';
import { clearAllDbStores, resetDbHandle } from './db';
import { clearLangHintsPreferenceForTests } from './hintPreferenceStore';
import * as langSpeech from './langSpeech';
import { clearMistakeBankForTests } from './mistakeBank';
import { PRIVACY_CONTACT_EMAIL } from './privacyConsent';
import {
  currentWeekKey,
  earnGems,
  ensureProgress,
  ensureSettings,
  getWeeklyPracticePassStatus,
  saveSettings,
} from './srsEngine';
import { clearRamStorageKeys, resetStorageDiagnosticsForTests } from './storageGuard';
import { attachSwRegistrationUpdateHooks, resetSwUpdateBannerForTests } from './swUpdateBanner';
import { isValidPinyinSyllable, validatePinyinBreakdownInput } from './toneBreakdown';
import { shiftIsoDate } from './trustedClock';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

const REPO_ROOT = process.cwd();

function installMemoryStorage() {
  const map = new Map<string, string>();
  const store: Storage = {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    removeItem: (k: string) => {
      map.delete(k);
    },
    setItem: (k: string, v: string) => {
      map.set(k, String(v));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true, writable: true });
  Object.defineProperty(window, 'localStorage', { value: store, configurable: true, writable: true });
}

function installDiskFetch() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      const rel = decodeURIComponent(rawUrl.replace(/^https?:\/\/[^/]+/i, '').split('?')[0]).replace(/^\/+/, '');
      for (const abs of [path.join(REPO_ROOT, rel), path.join(REPO_ROOT, 'public', rel)]) {
        if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
          return new Response(fs.readFileSync(abs, 'utf8'), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
      }
      return new Response('Not Found', { status: 404 });
    }),
  );
}

describe('Đợt 13 — Khoá hồi quy 14 lỗi sống (PHẦN 1) & PHẦN 3–6', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    installMemoryStorage();
    installDiskFetch();
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    clearRamStorageKeys();
    clearMistakeBankForTests();
    clearLangHintsPreferenceForTests();
    resetSwUpdateBannerForTests();
    resetRemoteFeatureFlagsForTests();
    await clearAllDbStores();
    await saveSettings({
      activeLang: 'zh',
      ageBand: 'adult',
      startingLevel: 1,
      pinyinMode: 'all',
      onboardingDone: true,
    });
    document.body.innerHTML = '<div id="app"></div>';
    root = document.getElementById('app') as HTMLElement;
  });

  afterEach(() => {
    document.querySelectorAll('.feedback-bar, .yw-guidebook-modal, [data-sw-update-banner]').forEach((el) => el.remove());
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('Lỗi 1: Thoát Radio/Truyện giữa chừng huỷ sạch hàng đợi 350ms + dừng clip đang phát, 0 phát chồng clip sau', async () => {
    const playedClips: string[] = [];
    let activeOnEnd: (() => void) | undefined;
    vi.spyOn(audioService, 'playDetailed').mockImplementation(async (relPath, opts) => {
      playedClips.push(relPath);
      activeOnEnd = opts?.onEnd;
      return { ok: true, reason: 'none', retried: false };
    });
    const stopSpy = vi.spyOn(audioService, 'stop');
    const stopSpeechSpy = vi.spyOn(langSpeech, 'stopLangSpeech');

    window.location.hash = '#/radio/1';
    const cleanupRadio = await renderRadioScreen(root, 1);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    root.querySelector<HTMLButtonElement>('[data-rd-play-all]')?.click();
    expect(playedClips.length).toBe(1);

    // Clip 1 vừa kết thúc -> hẹn timer 350ms sang clip 2, nhưng người học rời màn ngay trước 350ms
    activeOnEnd?.();
    cleanupRadio();
    vi.advanceTimersByTime(1000);
    vi.useRealTimers();
    expect(playedClips.length).toBe(1);
    expect(stopSpy).toHaveBeenCalled();
    expect(stopSpeechSpy).toHaveBeenCalled();

    // Tương tự với LangRadioScreen (EN)
    const spokenLang: string[] = [];
    let langOnEnd: (() => void) | undefined;
    vi.spyOn(langSpeech, 'speakLangText').mockImplementation((_l, text, _r, onEnd) => {
      spokenLang.push(text);
      langOnEnd = onEnd;
    });
    window.location.hash = '#/en/radio/1';
    const cleanupLangRadio = await renderLangRadioScreen(root, 'en', 1);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    root.querySelector<HTMLButtonElement>('[data-lrd-play]')?.click();
    expect(spokenLang.length).toBe(1);
    langOnEnd?.();
    cleanupLangRadio();
    vi.advanceTimersByTime(1000);
    vi.useRealTimers();
    expect(spokenLang.length).toBe(1);
  });

  it('Lỗi 2: Nghe mù ẩn hoàn toàn chữ/pinyin/nghĩa; thẻ giới thiệu Từ mới không gắn nhãn "1. Nghe mù"; Huyền Thoại 0 rò Pinyin', async () => {
    // (a) Bài unit Cấp 1 Câu 0 (Từ mới): KHÔNG gắn stepper "1. Nghe mù" lên trên thẻ hiện chữ+pinyin
    window.location.hash = '#/duo/unit/1/1?autostart=1';
    const cUnit = await renderDuoLessonScreen(root, { mode: 'unit', topicId: 1, lessonIndex: 1 });
    try {
      expect(root.textContent).not.toContain('1. Nghe mù');
    } finally {
      cUnit();
    }

    // (b) Huyền Thoại (Ẩn Pinyin): thẻ ghi "Ẩn Pinyin · Huyền Thoại" và DOM có 0 `.pinyin` trước khi trả lời
    window.location.hash = '#/duo/legendary/1?autostart=1';
    const cLeg = await renderDuoLessonScreen(root, { mode: 'legendary', topicId: 1 });
    try {
      expect(root.textContent).toContain('Ẩn Pinyin · Huyền Thoại');
      expect(root.querySelectorAll('.pinyin').length).toBe(0);
    } finally {
      cLeg();
    }

    // (c) Mầm non 4-6 Nghe mù: hiện [data-blind-listen-notice], ẩn chữ & Pinyin hoàn toàn trước trả lời
    await saveSettings({ ageBand: '4-6', onboardingDone: true });
    window.location.hash = '#/duo/unit/1/1?autostart=1';
    const cKids = await renderDuoLessonScreen(root, { mode: 'unit', topicId: 1, lessonIndex: 1 });
    try {
      expect(root.querySelector('[data-blind-listen-notice]')).not.toBeNull();
      expect(root.querySelectorAll('.pinyin').length).toBe(0);
      expect(root.querySelector('[data-peek-hanzi]')).toBeNull();
    } finally {
      cKids();
    }
  });

  it('Lỗi 3 & 4: Nhóm mầm non 4–6 ẩn & khoá cả "44 Âm IPA & Thì" (#/en/phonics) lẫn Lab "Pinyin & Thanh điệu" (#/pinyin-lab)', async () => {
    await saveSettings({ ageBand: '4-6', onboardingDone: true });
    const [progress, settings] = await Promise.all([ensureProgress(), ensureSettings()]);

    // AppShell EN ẩn link #/en/phonics
    renderAppShell({ root, lang: 'en', progress, settings });
    expect(root.querySelector('a[href="#/en/phonics"]')).toBeNull();

    // AppShell ZH ẩn link #/pinyin-lab
    renderAppShell({ root, lang: 'zh', progress, settings });
    expect(root.querySelector('a[href="#/pinyin-lab"]')).toBeNull();

    // Truy cập trực tiếp #/en/phonics bị khoá thân thiện
    window.location.hash = '#/en/phonics';
    const cEnLab = await renderLangLabScreen(root, 'en-phonics');
    try {
      expect(root.querySelector('[data-preschool-lab-locked="en-phonics"]')).not.toBeNull();
      expect(root.querySelector('[data-ipa-accent]')).toBeNull();
    } finally {
      cEnLab();
    }

    // Truy cập trực tiếp #/pinyin-lab bị khoá thân thiện
    window.location.hash = '#/pinyin-lab';
    const cPyLab = await renderPinyinLabScreen(root);
    try {
      expect(root.querySelector('[data-preschool-lab-locked="pinyin-lab"]')).not.toBeNull();
      expect(root.querySelector('[data-py-tab="tones"]')).toBeNull();
    } finally {
      cPyLab();
    }
  });

  it('Lỗi 5 & 6: Font IPA chuẩn cho mọi chỗ hiện IPA (font-style:normal, text-transform:none) và âm cuối dùng ʃ/ʒ thường (0 Ʃ/Ʒ)', async () => {
    const appCss = fs.readFileSync(path.join(REPO_ROOT, 'src/styles/app.css'), 'utf8');
    const ipaRule = appCss.match(/\.ipa-text\s*\{[^}]+\}/)?.[0] ?? '';
    expect(ipaRule).toContain('var(--ac-font-ipa)');
    expect(ipaRule).toContain('font-style: normal');
    expect(ipaRule).toContain('text-transform: none');

    // Mở tab Giữ âm cuối trong LangLabScreen -> nhãn họ sibilants bọc .ipa-text (text-transform:none) và chứa ʃ/ʒ thường, 0 Ʃ/Ʒ
    window.location.hash = '#/en/phonics';
    const cleanup = await renderLangLabScreen(root, 'en-phonics');
    try {
      root.querySelector<HTMLButtonElement>('[data-ipa-tab="final-consonants"]')?.click();
      root.querySelector<HTMLButtonElement>('[data-en-fc-fam="sibilants"]')?.click();
      const famBtn = root.querySelector<HTMLButtonElement>('[data-en-fc-fam="sibilants"]');
      expect(famBtn?.classList.contains('ipa-text')).toBe(true);
      expect(famBtn?.textContent).toContain('-ʃ');
      expect(famBtn?.textContent).toContain('-ʒ');
      expect(root.textContent).not.toMatch(/[ƩƷ]/);
      const pillIpa = root.querySelector('[data-en-fc-family-pill] .ipa-text');
      expect(pillIpa).not.toBeNull();
      expect(pillIpa?.textContent).toContain('-ʃ');
      expect(pillIpa?.textContent).toContain('-ʒ');
    } finally {
      cleanup();
    }
  });

  it('Lỗi 7: Ghép cặp sai trên Truyện & Bài học có phản hồi thị giác (.is-wrong + [data-mp-wrong-feedback]) & âm thanh err', async () => {
    const sfxSpy = vi.spyOn(audioService, 'playSfx');
    window.location.hash = '#/stories/1';
    const cStory = await renderStoriesScreen(root, 1);
    try {
      // Tiến tới bước cuối (Chốt truyện · Ghép cặp từ mới)
      for (let i = 0; i < 20 && !root.querySelector('[data-st-mpl]'); i++) {
        // Trả lời nếu gặp câu hỏi giữa truyện
        const qBtn = root.querySelector<HTMLButtonElement>('[data-st-q]');
        if (qBtn && !qBtn.disabled) qBtn.click();
        const cont = root.querySelector<HTMLButtonElement>('[data-st-continue]');
        if (!cont || cont.disabled) break;
        cont.click();
      }
      const leftBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-st-mpl]'));
      const rightBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-st-mpr]'));
      if (leftBtns.length >= 2 && rightBtns.length >= 2) {
        const leftId = leftBtns[0].dataset.stMpl!;
        const wrongRight = rightBtns.find((b) => b.dataset.stMpr !== leftId)!;
        leftBtns[0].click();
        wrongRight.click();
        expect(sfxSpy).toHaveBeenCalledWith('err');
        expect(root.querySelector('[data-mp-wrong-feedback]')).not.toBeNull();
        expect(root.querySelectorAll('.yw-match-card.is-wrong').length).toBe(2);

        // Ghép cặp đúng -> khoá cặp (is-matched + disabled) và xoá cảnh báo sai
        const rightMatch = root.querySelector<HTMLButtonElement>(`[data-st-mpr="${leftId}"]`)!;
        root.querySelector<HTMLButtonElement>(`[data-st-mpl="${leftId}"]`)!.click();
        rightMatch.click();
        expect(root.querySelector<HTMLButtonElement>(`[data-st-mpl="${leftId}"]`)?.disabled).toBe(true);
        expect(root.querySelector('[data-mp-wrong-feedback]')).toBeNull();
      }
    } finally {
      cStory();
    }
  });

  it('Lỗi 8: Luyện nhanh & Ghép cặp 60s trên hồ sơ chưa học gì hiện trạng thái trống có hướng dẫn (0 kéo từ chưa học)', async () => {
    // 1. ZH recover-heart
    window.location.hash = '#/duo/recover-heart';
    const cZhHeal = await renderDuoLessonScreen(root, { mode: 'recover-heart' });
    try {
      expect(root.querySelector('[data-quick-practice-empty="1"]')).not.toBeNull();
      expect(root.querySelector('[data-duo-opt]')).toBeNull();
    } finally {
      cZhHeal();
    }

    // 2. EN recover-heart
    window.location.hash = '#/en/recover-heart';
    const cEnHeal = await renderLangLessonScreen(root, { lang: 'en', mode: 'recover-heart' });
    try {
      expect(root.querySelector('[data-quick-practice-empty="1"]')).not.toBeNull();
      expect(root.querySelector('[data-ls-opt]')).toBeNull();
    } finally {
      cEnHeal();
    }

    // 3. ZH MatchMadness
    window.location.hash = '#/match-madness';
    const cZhMm = await renderMatchMadnessScreen(root);
    try {
      expect(root.querySelector('[data-quick-practice-empty="1"]')).not.toBeNull();
      expect(root.querySelector('[data-mm-start]')).toBeNull();
    } finally {
      cZhMm();
    }

    // 4. JA MatchMadness
    window.location.hash = '#/ja/match-madness';
    const cJaMm = await renderLangMatchMadnessScreen(root, 'ja');
    try {
      expect(root.querySelector('[data-quick-practice-empty="1"]')).not.toBeNull();
      expect(root.querySelector('[data-lmm-start]')).toBeNull();
    } finally {
      cJaMm();
    }
  });

  it('Lỗi 9: Furigana gắn chuẩn trên từng Kanji (<ruby>注<rt>ちゅう</rt></ruby><ruby>文<rt>もん</rt></ruby>, <ruby>手<rt>て</rt></ruby><ruby>紙<rt>がみ</rt></ruby>) & bỏ dạng ngoặc', async () => {
    const chuumon = renderJapaneseRubyHtml('注文', 'ちゅうもん');
    expect(chuumon).toBe('<ruby class="yb-ruby">注<rt>ちゅう</rt></ruby><ruby class="yb-ruby">文<rt>もん</rt></ruby>');

    const tegami = renderJapaneseRubyHtml('手紙', 'てがみ');
    expect(tegami).toBe('<ruby class="yb-ruby">手<rt>て</rt></ruby><ruby class="yb-ruby">紙<rt>がみ</rt></ruby>');

    // Kiểm DOM LangLabScreen Kanji: từ ghép dùng <ruby>, 0 dạng ngoặc "（てがみ）" hay "(てがみ)"
    window.location.hash = '#/ja/kanji';
    const cKj = await renderLangLabScreen(root, 'ja-kanji');
    try {
      expect(root.querySelectorAll('ruby.yb-ruby rt').length).toBeGreaterThan(0);
      expect(root.textContent).not.toMatch(/[\u4E00-\u9FFF]\s*[（(][\u3040-\u309Fー]+[）)]/);
    } finally {
      cKj();
    }
  });

  it('Lỗi 10: Kiểm tra Kana ẩn/khoá nút "Nghe âm đọc" trước khi trả lời và chỉ mở sau khi đã trả lời', async () => {
    window.location.hash = '#/ja/kana';
    const cKana = await renderLangLabScreen(root, 'ja-kana');
    try {
      root.querySelector<HTMLButtonElement>('[data-k-tab="quiz"]')?.click();
      // Chưa trả lời: 0 nút [data-kana-speak] trong thẻ quiz, có thông báo khoá âm
      expect(root.querySelector('[data-kana-quiz-audio-locked]')).not.toBeNull();
      expect(root.querySelector('[data-kana-speak]')).toBeNull();

      // Trả lời câu hỏi (bấm tới khi qAns xuất hiện — tối đa 2 lần nếu gặp thử lại lần 1)
      for (let i = 0; i < 3 && !root.querySelector('[data-kana-qnext]'); i++) {
        const pick = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-kana-qpick]')).find((b) => !b.disabled);
        pick?.click();
      }
      expect(root.querySelector('[data-kana-qnext]')).not.toBeNull();
      expect(root.querySelector('[data-kana-speak]')).not.toBeNull();
    } finally {
      cKana();
    }
  });

  it('Lỗi 11: Bóc câu Pinyin chặn chuỗi rác "xyz123 rác", báo lỗi rõ và không chấm đạt', async () => {
    expect(isValidPinyinSyllable('xyz123')).toBe(false);
    expect(isValidPinyinSyllable('rác')).toBe(false);
    expect(isValidPinyinSyllable('nǐ')).toBe(true);
    expect(isValidPinyinSyllable('hǎo')).toBe(true);

    const bad = validatePinyinBreakdownInput('你好', 'xyz123 rác');
    expect(bad.ok).toBe(false);

    window.location.hash = '#/pinyin-lab';
    const cPy = await renderPinyinLabScreen(root);
    try {
      root.querySelector<HTMLButtonElement>('[data-py-tab="breakdown"]')?.click();
      const hIn = root.querySelector<HTMLInputElement>('[data-py-bd-hanzi]')!;
      const pIn = root.querySelector<HTMLInputElement>('[data-py-bd-pinyin]')!;
      hIn.value = '你好';
      pIn.value = 'xyz123 rác';
      root.querySelector<HTMLButtonElement>('[data-py-bd-apply]')!.click();

      const errEl = root.querySelector('[data-py-bd-error]');
      expect(errEl).not.toBeNull();
      expect(errEl?.textContent).toContain('xyz123');
      // Không dựng kết quả bóc câu rác
      expect(root.querySelector('[data-py-breakdown-host]')?.innerHTML.trim()).toBe('');
    } finally {
      cPy();
    }
  });

  it('Lỗi 12: Tắt Pinyin trong Truyện ẩn sạch Pinyin cả trong popup tra từ', async () => {
    window.location.hash = '#/stories/1';
    const cStory = await renderStoriesScreen(root, 1);
    try {
      // Tắt Pinyin
      const pyBtn = root.querySelector<HTMLButtonElement>('[data-st-py]')!;
      if (pyBtn.textContent?.includes('Bật')) pyBtn.click();
      expect(root.querySelector('[data-st-py]')?.textContent).toContain('Pinyin: Tắt');

      // Chạm 1 từ trong truyện để mở popup tra từ -> KHÔNG hiện .pinyin trong popup!
      const tok = root.querySelector<HTMLButtonElement>('[data-st-tok]');
      expect(tok).not.toBeNull();
      tok!.click();
      const pop = root.querySelector('.ac-peek-popover');
      expect(pop).not.toBeNull();
      expect(pop!.querySelector('.pinyin')).toBeNull();

      // Bật Pinyin lại -> popup hiện .pinyin tức thì
      root.querySelector<HTMLButtonElement>('[data-st-py]')!.click();
      expect(root.querySelector('.ac-peek-popover .pinyin')).not.toBeNull();
    } finally {
      cStory();
    }
  });

  it('Lỗi 13: Mở rương nhận Ngọc cập nhật số dư Ngọc tức thì ở cả cột phải và thanh di động không cần tải lại', async () => {
    const [progress, settings] = await Promise.all([ensureProgress(), ensureSettings()]);
    renderAppShell({ root, lang: 'zh', progress, settings });

    const beforeGems = progress.gems;
    expect(root.querySelector('[data-gem-shop-balance]')?.textContent).toContain(String(beforeGems));
    expect(root.querySelector('[data-shell-gem-count]')?.textContent).toBe(beforeGems.toLocaleString('en-US'));

    // Mô phỏng mở rương thưởng +25 Ngọc
    await earnGems(25);
    await new Promise((r) => setTimeout(r, 40));

    const expected = (beforeGems + 25).toLocaleString('en-US');
    expect(root.querySelector('[data-gem-shop-balance]')?.textContent).toBe(`${expected} Ngọc`);
    expect(root.querySelector('[data-shell-gem-count]')?.textContent).toBe(expected);
  });

  it('Lỗi 14: Gói Luyện Tuần quá hạn bị khoá đúng trạng thái hết hạn + đường gia hạn rõ ràng; gói đang mở hiện đúng Chủ nhật', async () => {
    const curWk = currentWeekKey();
    const expectedSunday = shiftIsoDate(curWk, 6);
    const pastWk = shiftIsoDate(curWk, -7);
    const pastSunday = shiftIsoDate(pastWk, 6);

    const [progress, settings] = await Promise.all([ensureProgress(), ensureSettings()]);

    // (a) Gói quá hạn tuần trước -> state === 'expired', AppShell khoá nút vào và hiện trạng thái hết hạn + nút gia hạn
    const expiredProg = { ...progress, purchasedPasses: [`weekly-drill:${pastWk}`] };
    expect(getWeeklyPracticePassStatus(expiredProg, curWk).state).toBe('expired');
    renderAppShell({ root, lang: 'zh', progress: expiredProg, settings });
    expect(root.querySelector('[data-practice-pass-active]')).toBeNull();
    expect(root.querySelector('[data-open-weekly-pass]')).toBeNull();
    const expBox = root.querySelector('[data-practice-pass-expired]');
    expect(expBox).not.toBeNull();
    expect(expBox?.textContent).toContain(pastSunday);
    expect(expBox?.querySelector('[data-buy-pass]')).not.toBeNull();

    // (b) Gói đang mở tuần này -> hiện đúng ngày Chủ nhật (không phải thứ Hai)
    const activeProg = { ...progress, purchasedPasses: [`weekly-drill:${curWk}`] };
    renderAppShell({ root, lang: 'zh', progress: activeProg, settings });
    const actBox = root.querySelector('[data-practice-pass-active]');
    expect(actBox?.textContent).toContain(expectedSunday);

    // (c) Vào thẳng #/review?pass=weekly khi gói đã hết hạn -> bị khoá & hiện nút gia hạn
    window.location.hash = '#/review?pass=weekly';
    const cRev = await renderReviewScreen(root);
    try {
      expect(root.querySelector('[data-rv-weekly-pass-locked]')).not.toBeNull();
      expect(root.querySelector('[data-rv-renew-pass]')).not.toBeNull();
    } finally {
      cRev();
    }
  });

  it('PHẦN 3 & 4: Phông tối ưu (unicode-range + swap), cache _headers dài hạn, dọn thuật ngữ thừa & email admin@yubao.online', async () => {
    // PHẦN 3: Kiểm cấu hình font & cache headers
    const cjkCss = fs.readFileSync(path.join(REPO_ROOT, 'src/styles/cjk-fonts.css'), 'utf8');
    expect(cjkCss.match(/unicode-range:/g)?.length ?? 0).toBeGreaterThanOrEqual(8);
    expect(cjkCss).toContain('font-display: swap');

    const headers = fs.readFileSync(path.join(REPO_ROOT, 'public/_headers'), 'utf8');
    expect(headers).toContain('/assets/*');
    expect(headers).toContain('max-age=31536000, immutable');
    expect(headers).toContain('/flags.json');

    // PHẦN 4: Email thật admin@yubao.online & 0 thuật ngữ kỹ thuật rò ra PrivacyScreen / ForParentsScreen / public/privacy
    expect(PRIVACY_CONTACT_EMAIL).toBe('admin@yubao.online');

    await renderPrivacyScreen(root);
    const privText = root.textContent ?? '';
    expect(privText).toContain('admin@yubao.online');
    expect(privText).not.toContain('privacy@yubao.online');
    for (const jargon of ['AES-256-GCM', 'ybsec1', 'IndexedDB', 'localStorage', 'Permissions-Policy', 'backup_v3', 'Data Minimization', 'Local-first']) {
      expect(privText, `PrivacyScreen không được chứa "${jargon}"`).not.toContain(jargon);
    }

    const cleanFp = await renderForParentsScreen(root);
    try {
      const fpText = root.textContent ?? '';
      for (const internalTerm of ['BCT thương mại', 'đối thủ giả', 'FSRS', 'lặp ngắt quãng', '2 cm', 'IndexedDB', 'localStorage']) {
        expect(fpText, `ForParentsScreen không được chứa "${internalTerm}"`).not.toContain(internalTerm);
      }
      expect(fpText).toContain('dữ liệu nằm trên máy của con'.replace(/^d/, 'D'));
    } finally {
      cleanFp();
    }
  });

  it('PHẦN 5: Gom Tài khoản thành một chỗ duy nhất ở Hồ sơ (chưa đăng nhập 1 nút; đã đăng nhập tên/email + Đăng xuất + Xoá tài khoản)', async () => {
    // (a) Chưa đăng nhập: ProfileScreen có đúng 1 nút "Đăng nhập / Tạo tài khoản", 0 banner "Chưa sao lưu đám mây" / "Bật sao lưu"
    vi.spyOn(authService, 'getAuthState').mockReturnValue({ kind: 'guest' });
    const cGuest = await renderProfileScreen(root);
    try {
      const signInBtns = root.querySelectorAll('[data-pr-auth]');
      expect(signInBtns.length).toBe(1);
      expect(signInBtns[0].textContent).toContain('Đăng nhập / Tạo tài khoản');
      expect(root.textContent).not.toContain('Chưa sao lưu đám mây');
      expect(root.textContent).not.toContain('Bật sao lưu');
      expect(root.textContent).not.toContain('Đăng nhập Google hoặc Email để lưu tiến độ đa thiết bị');
    } finally {
      cGuest();
    }

    // (b) Đã đăng nhập: hiện tên/email + Đăng xuất + duy nhất 1 nút Xoá tài khoản ngay trong khối Tài khoản
    vi.spyOn(authService, 'getAuthState').mockReturnValue({
      kind: 'signed-in',
      user: { uid: 'u-13', email: 'phuhuynh@yubao.online', displayName: 'Phụ huynh Minh', provider: 'google', phoneNumber: null, photoURL: null },
      syncStatus: 'ok',
      lastSyncAt: '2026-12-11T10:00:00.000Z',
      lastSyncError: null,
    });
    const cSigned = await renderProfileScreen(root);
    try {
      const accCard = root.querySelector('[data-pr-account-card]')!;
      expect(accCard.textContent).toContain('Phụ huynh Minh');
      expect(accCard.textContent).toContain('phuhuynh@yubao.online');
      expect(accCard.querySelector('[data-pr-logout]')).not.toBeNull();
      expect(root.querySelectorAll('[data-pr-delete-account]').length).toBe(1);
      expect(accCard.querySelector('[data-pr-delete-account]')).not.toBeNull();
    } finally {
      cSigned();
    }
  });

  it('PHẦN 6: Cập nhật nóng SW không ép tải lại khi đang học (chỉ tải lại khi bấm) & cờ tính năng từ xa tắt khẩn cấp được', async () => {
    // 1. SW Hot Update Banner
    const postMessage = vi.fn();
    const reloadSpy = vi.fn();
    let controllerChangeCb: (() => void) | null = null;
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: {
        controller: {},
        addEventListener: (ev: string, cb: () => void) => {
          if (ev === 'controllerchange') controllerChangeCb = cb;
        },
      },
    });
    const fakeReg = {
      waiting: { postMessage } as unknown as ServiceWorker,
      installing: null,
      addEventListener: vi.fn(),
    } as unknown as ServiceWorkerRegistration;

    attachSwRegistrationUpdateHooks(fakeReg, reloadSpy);
    const banner = document.querySelector('[data-sw-update-banner]');
    expect(banner).not.toBeNull();
    expect(banner?.textContent).toContain('Có bản cập nhật mới');
    // Chưa bấm -> tuyệt đối KHÔNG tự tải lại!
    expect(reloadSpy).not.toHaveBeenCalled();

    // Người dùng bấm áp dụng -> gửi YUBAO_SKIP_WAITING -> controllerchange -> tải lại
    banner!.querySelector<HTMLButtonElement>('[data-sw-update-apply]')!.click();
    expect(postMessage).toHaveBeenCalledWith({ type: 'YUBAO_SKIP_WAITING' });
    const triggerControllerChange = controllerChangeCb as (() => void) | null;
    triggerControllerChange?.();
    expect(reloadSpy).toHaveBeenCalledTimes(1);

    // 2. Remote Feature Flags
    expect(isFeatureEnabled('stories')).toBe(true);
    expect(isFeatureEnabled('radio')).toBe(true);
    await loadRemoteFeatureFlags({
      url: '/flags.json',
      fetchImpl: (async () =>
        new Response(JSON.stringify({ version: 1, flags: { radio: false, aiTutor: false } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })) as typeof fetch,
    });
    expect(isFeatureEnabled('radio')).toBe(false);
    expect(isFeatureEnabled('aiTutor')).toBe(false);
    expect(isFeatureEnabled('stories')).toBe(true);
    // Không bao giờ cho phép cờ từ xa bật ENABLE_AUTO_F0_TONE_GRADING (luật bất biến D-08)
    applyRemoteFeatureFlagsPayload({ flags: { ENABLE_AUTO_F0_TONE_GRADING: true } });
    expect(ENABLE_AUTO_F0_TONE_GRADING).toBe(false);
  });
});
