// @vitest-environment happy-dom
/**
 * Bộ test DOM thật cho lỗi UAT "Nút gạt Pinyin không có tác dụng trong lúc làm bài nghe thuần"
 * và rà nhất quán trên toàn bộ màn hình hiển thị Pinyin/gợi ý (Tab B):
 * 1. DuoLessonScreen (`mode: 'mistakes'` -> câu "Sửa lỗi sai · Nghe thuần", `listen-hanzi` có `hidePinyinBeforeAnswer: true`):
 *    - Mặc định Tắt khi vừa vào câu nghe thuần (0 `.pinyin` trên các thẻ `[data-duo-opt]`).
 *    - Bấm `[data-duo-toggle-py]` giữa chừng câu hỏi -> Bật = HIỆN NGAY trên 100% thẻ; bấm lại -> Tắt = ẨN NGAY (`0` thẻ).
 *    - Nhấn phím tắt `P` giữa chừng câu hỏi -> Bật/Tắt có hiệu lực TỨC THÌ giống nút bấm.
 *    - Không làm hỏng `settings.pinyinMode` chung của các bài thường.
 * 2. DuoLessonScreen bài `unit` thường: nút `[data-duo-toggle-py]` bật/tắt tức thì ngay trên câu đang làm.
 * 3. LangLessonScreen (EN): nút `[data-ls-hints]` & phím `P` bật/tắt gợi ý IPA tức thì giữa chừng câu hỏi.
 * 4. RadioScreen (Nhập vai) & StoriesScreen: nút `[data-rd-toggle-py]` & `[data-st-py]` bật/tắt Pinyin tức thì.
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderDuoLessonScreen } from '../screens/DuoLessonScreen';
import { renderLangLessonScreen } from '../screens/LangLessonScreen';
import { renderLangRadioScreen } from '../screens/LangRadioScreen';
import { renderLangStoriesScreen } from '../screens/LangStoriesScreen';
import { renderProfileScreen } from '../screens/ProfileScreen';
import { renderRadioScreen } from '../screens/RadioScreen';
import { renderStoriesScreen } from '../screens/StoriesScreen';
import { clearAllDbStores, resetDbHandle } from './db';
import { setDeafFriendlyMode } from './accessibilityPrefs';
import { clearLangHintsPreferenceForTests, getLangHintsPreference } from './hintPreferenceStore';
import { getEnglishAccent, getJapaneseFuriganaEnabled } from './langSpeech';
import { getHanziScriptMode } from '../utils/hanziScript';
import { recordMistake } from './mistakeBank';
import { ensureSettings, saveSettings } from './srsEngine';
import { resetStorageDiagnosticsForTests } from './storageGuard';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

const REPO_ROOT = process.cwd();

function installDiskFetch() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const rawUrl = typeof input === 'string' ? input : input.toString();
      const urlPath = decodeURIComponent(rawUrl.replace(/^https?:\/\/[^/]+/, '').split('?')[0]).replace(/^\/+/, '');
      for (const abs of [path.resolve(REPO_ROOT, urlPath), path.resolve(REPO_ROOT, 'public', urlPath)]) {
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

function installCleanStorage() {
  const map = new Map<string, string>();
  const store: Storage = {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(k: string) {
      return map.has(k) ? map.get(k)! : null;
    },
    key(i: number) {
      return Array.from(map.keys())[i] ?? null;
    },
    removeItem(k: string) {
      map.delete(k);
    },
    setItem(k: string, v: string) {
      map.set(k, String(v));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true, writable: true });
  Object.defineProperty(window, 'localStorage', { value: store, configurable: true, writable: true });
}

const flush = (ms = 25) => new Promise((r) => setTimeout(r, ms));

describe('UAT Pinyin Toggle Instant Effect across Listening & All Screens (Tab B)', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    installCleanStorage();
    installDiskFetch();
    clearLangHintsPreferenceForTests();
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
    document.querySelectorAll('.feedback-bar, .yw-guidebook-modal').forEach((e) => e.remove());
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('1. Sửa lỗi sai · Nghe thuần (DuoLessonScreen mistakes): mặc định Tắt, gạt nút & phím P bật/tắt TỨC THÌ trước khi chọn đáp án', async () => {
    // Gieo 3 lỗi sai thật từ stage-1/words.json có audio -> câu chỉ số lẻ (i = 1) chắc chắn là "Sửa lỗi sai · Nghe thuần" (listen-hanzi, hidePinyinBeforeAnswer = true)
    const stage1Words = JSON.parse(
      fs.readFileSync(path.resolve(REPO_ROOT, 'content/stage-1/words.json'), 'utf8'),
    ) as Array<{ id: string; topicId: number; hanzi: string; pinyin: string; meaningVi: string; audio?: string }>;
    const withAudio = stage1Words.filter((w) => Boolean(w.audio)).slice(0, 3);
    expect(withAudio.length).toBe(3);
    for (const w of withAudio) {
      recordMistake({
        id: w.id,
        hanzi: w.hanzi,
        pinyin: w.pinyin,
        meaningVi: w.meaningVi,
        audio: w.audio,
        topicId: w.topicId,
        stage: 1,
      });
    }

    const realNow = Date.now.bind(Date);
    let offset = 0;
    vi.spyOn(Date, 'now').mockImplementation(() => realNow() + offset);

    window.location.hash = '#/duo/mistakes';
    const cleanup = await renderDuoLessonScreen(root, { mode: 'mistakes' });
    try {
      // Câu 0 là listen-meaning -> trả lời để sang Câu 1 ("Sửa lỗi sai · Nghe thuần")
      for (let guard = 0; guard < 6 && !root.textContent?.includes('Nghe thuần'); guard++) {
        offset += 2500;
        const opts = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-duo-opt]')).filter((b) => !b.disabled);
        opts[0]?.click();
        await flush(20);
        const nextBtn = document.querySelector<HTMLButtonElement>('[data-duo-next]');
        if (nextBtn) {
          nextBtn.click();
          await flush(25);
        }
      }

      // Đã đứng đúng tại câu "Sửa lỗi sai · Nghe thuần" (chưa chọn đáp án, không có feedback-bar)
      expect(root.textContent).toContain('Nghe thuần');
      expect(document.querySelector('.feedback-bar')).toBeNull();
      const optsBefore = root.querySelectorAll('[data-duo-opt]');
      expect(optsBefore.length).toBeGreaterThanOrEqual(2);

      // (a) Mặc định Tắt ở chế độ nghe thuần dù cài đặt chung đang pinyinMode = 'all'
      expect(root.querySelector('[data-duo-toggle-py]')?.textContent).toContain('Pinyin: Tắt');
      expect(root.querySelectorAll('[data-duo-opt] .pinyin').length).toBe(0);

      // (b) Bấm gạt Bật giữa chừng câu hỏi -> HIỆN NGAY tức thì trên toàn bộ các thẻ đáp án!
      root.querySelector<HTMLButtonElement>('[data-duo-toggle-py]')?.click();
      expect(root.querySelector('[data-duo-toggle-py]')?.textContent).toContain('Pinyin: Bật');
      expect(root.querySelectorAll('[data-duo-opt] .pinyin').length).toBe(optsBefore.length);
      expect(document.querySelector('.feedback-bar')).toBeNull();

      // (c) Bấm gạt Tắt giữa chừng câu hỏi -> ẨN NGAY tức thì!
      root.querySelector<HTMLButtonElement>('[data-duo-toggle-py]')?.click();
      expect(root.querySelector('[data-duo-toggle-py]')?.textContent).toContain('Pinyin: Tắt');
      expect(root.querySelectorAll('[data-duo-opt] .pinyin').length).toBe(0);

      // (d) Phím tắt P giữa chừng câu hỏi Nghe thuần -> Bật rồi Tắt tức thì!
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'p', bubbles: true }));
      expect(root.querySelector('[data-duo-toggle-py]')?.textContent).toContain('Pinyin: Bật');
      expect(root.querySelectorAll('[data-duo-opt] .pinyin').length).toBe(optsBefore.length);

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'P', bubbles: true }));
      expect(root.querySelector('[data-duo-toggle-py]')?.textContent).toContain('Pinyin: Tắt');
      expect(root.querySelectorAll('[data-duo-opt] .pinyin').length).toBe(0);

      // Không ghi đè làm mất cài đặt pinyinMode chung của người mới
      expect((await ensureSettings()).pinyinMode).toBe('all');
    } finally {
      cleanup();
    }
  }, 15000);

  it('2. DuoLessonScreen bài học thường & LangLessonScreen (EN): gạt nút & phím P bật/tắt tức thì giữa chừng câu hỏi', async () => {
    window.location.hash = '#/duo/unit/1/1?autostart=1';
    const cDuo = await renderDuoLessonScreen(root, { mode: 'unit', topicId: 1, lessonIndex: 1 });
    try {
      expect(root.querySelector('[data-duo-toggle-py]')?.textContent).toContain('Pinyin: Bật');
      expect(root.querySelectorAll('.pinyin').length).toBeGreaterThan(0);

      // Gạt Tắt -> ẩn tức thì
      root.querySelector<HTMLButtonElement>('[data-duo-toggle-py]')?.click();
      expect(root.querySelector('[data-duo-toggle-py]')?.textContent).toContain('Pinyin: Tắt');
      expect(root.querySelectorAll('.pinyin').length).toBe(0);

      // Gạt Bật -> hiện tức thì
      root.querySelector<HTMLButtonElement>('[data-duo-toggle-py]')?.click();
      expect(root.querySelector('[data-duo-toggle-py]')?.textContent).toContain('Pinyin: Bật');
      expect(root.querySelectorAll('.pinyin').length).toBeGreaterThan(0);
    } finally {
      cDuo();
    }

    // LangLessonScreen (EN): nút [data-ls-hints] & phím P bật/tắt gợi ý tức thì
    window.location.hash = '#/en/lesson/1/1?autostart=1';
    const cLang = await renderLangLessonScreen(root, { lang: 'en', mode: 'unit', unitId: 1, stepIndex: 1 });
    try {
      const btn = root.querySelector<HTMLButtonElement>('[data-ls-hints]');
      expect(btn).not.toBeNull();
      expect(btn?.textContent).toContain('Bật');
      btn?.click();
      expect(root.querySelector('[data-ls-hints]')?.textContent).toContain('Tắt');
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'p', bubbles: true }));
      expect(root.querySelector('[data-ls-hints]')?.textContent).toContain('Bật');
    } finally {
      cLang();
    }
  }, 15000);

  it('3. RadioScreen (Nhập vai) & StoriesScreen: nút gạt Pinyin bật/tắt tức thì', async () => {
    // StoriesScreen
    window.location.hash = '#/stories/1';
    const cStories = await renderStoriesScreen(root, 1);
    try {
      const stBtn = root.querySelector<HTMLButtonElement>('[data-st-py]');
      expect(stBtn).not.toBeNull();
      expect(stBtn?.textContent).toContain('Pinyin: Bật');
      expect(root.querySelectorAll('.pinyin').length).toBeGreaterThan(0);
      stBtn?.click();
      expect(root.querySelector('[data-st-py]')?.textContent).toContain('Pinyin: Tắt');
      expect(root.querySelectorAll('.pinyin').length).toBe(0);
      root.querySelector<HTMLButtonElement>('[data-st-py]')?.click();
      expect(root.querySelectorAll('.pinyin').length).toBeGreaterThan(0);
    } finally {
      cStories();
    }

    // RadioScreen: kiểm tra nút [data-rd-toggle-py] khi vào thẳng chế độ Roleplay (hoặc mở bản chép lời)
    const stage1Lessons = JSON.parse(
      fs.readFileSync(path.resolve(REPO_ROOT, 'content/stage-1/lessons.json'), 'utf8'),
    ) as Array<{ topicId: number; roleplay?: unknown[]; listeningTracks?: unknown[] }>;
    const rpOnly = stage1Lessons.find((l) => (l.roleplay?.length ?? 0) > 0 && !(l.listeningTracks?.length ?? 0));
    if (rpOnly) {
      window.location.hash = `#/radio/${rpOnly.topicId}`;
      const cRadio = await renderRadioScreen(root, rpOnly.topicId);
      try {
        const rdPyBtn = root.querySelector<HTMLButtonElement>('[data-rd-toggle-py]');
        if (rdPyBtn) {
          expect(rdPyBtn.textContent).toContain('Pinyin: Bật');
          expect(root.querySelectorAll('.pinyin').length).toBeGreaterThan(0);
          rdPyBtn.click();
          expect(root.querySelector('[data-rd-toggle-py]')?.textContent).toContain('Pinyin: Tắt');
          expect(root.querySelectorAll('.pinyin').length).toBe(0);
        }
      } finally {
        cRadio();
      }
    }
  }, 15000);

  it('4. Rà toàn bộ nút gạt hiển thị trên ProfileScreen, LangStoriesScreen & LangRadioScreen: đều có hiệu lực TỨC THÌ', async () => {
    // (a) ProfileScreen: 8 Nền không khí + SFX, Cỡ chữ lớn, Không âm thanh, Furigana JA (đồng bộ LangHints), Giọng EN, Chữ Giản/Phồn
    const cProfile = await renderProfileScreen(root);
    try {
      expect(document.documentElement.dataset.theme).toBe('light');
      root.querySelector<HTMLButtonElement>('.ac-backdrop-grid [data-backdrop-pick="forest"]')?.click();
      expect(document.documentElement.dataset.backdrop).toBe('forest');
      root.querySelector<HTMLButtonElement>('.ac-backdrop-grid [data-backdrop-pick="mist"]')?.click();
      expect(document.documentElement.dataset.backdrop).toBe('mist');

      root.querySelector<HTMLButtonElement>('[data-pr-font-scale]')?.click();
      expect(document.documentElement.classList.contains('ac-font-large')).toBe(true);
      root.querySelector<HTMLButtonElement>('[data-pr-font-scale]')?.click();
      expect(document.documentElement.classList.contains('ac-font-large')).toBe(false);

      root.querySelector<HTMLButtonElement>('[data-pr-deaf-mode]')?.click();
      expect(document.documentElement.classList.contains('ac-deaf-friendly')).toBe(true);
      root.querySelector<HTMLButtonElement>('[data-pr-deaf-mode]')?.click();
      expect(document.documentElement.classList.contains('ac-deaf-friendly')).toBe(false);

      const furiBefore = getJapaneseFuriganaEnabled();
      root.querySelector<HTMLButtonElement>('[data-pr-ja-furi]')?.click();
      expect(getJapaneseFuriganaEnabled()).toBe(!furiBefore);
      expect(getLangHintsPreference('ja')).toBe(!furiBefore);

      const accentBefore = getEnglishAccent();
      root.querySelector<HTMLButtonElement>('[data-pr-en-accent]')?.click();
      expect(getEnglishAccent()).not.toBe(accentBefore);

      const scriptBefore = getHanziScriptMode();
      root.querySelector<HTMLButtonElement>('[data-pr-zh-script]')?.click();
      expect(getHanziScriptMode()).not.toBe(scriptBefore);
    } finally {
      cProfile();
    }

    // (b) LangStoriesScreen (JA): Dịch Việt & Furigana bật/tắt tức thì
    window.location.hash = '#/ja/stories/1';
    const cLangStories = await renderLangStoriesScreen(root, 'ja', 1);
    try {
      const viBtn = root.querySelector<HTMLButtonElement>('[data-lst-vi]');
      expect(viBtn).not.toBeNull();
      const beforeTxt = root.textContent ?? '';
      viBtn?.click();
      expect(root.querySelector('[data-lst-vi]')?.textContent).not.toBe(viBtn?.textContent);
      expect(root.textContent).not.toBe(beforeTxt);

      const furiBtn = root.querySelector<HTMLButtonElement>('[data-lst-furi]');
      expect(furiBtn).not.toBeNull();
      const furiLabel0 = furiBtn?.textContent;
      furiBtn?.click();
      expect(root.querySelector('[data-lst-furi]')?.textContent).not.toBe(furiLabel0);
    } finally {
      cLangStories();
    }

    // (c) LangRadioScreen (JA): tốc độ nghe & Dịch Việt / Furigana trong Nhập vai đổi tức thì
    // Cụm J (51): Nút "Vào Nhập vai" khoá trước khi nghe mù trừ khi bật ngoại lệ trợ năng nghe kém (YL-130)
    setDeafFriendlyMode(true);
    window.location.hash = '#/ja/radio/1';
    const cLangRadio = await renderLangRadioScreen(root, 'ja', 1);
    try {
      expect(root.textContent).toContain('0,85×');
      root.querySelector<HTMLButtonElement>('[data-lrd-spd]')?.click();
      expect(root.textContent).toContain('0,7×');

      // Sang Nhập vai thực chiến -> kiểm nút Dịch Việt & Furigana tức thì
      root.querySelector<HTMLButtonElement>('[data-lrd-rp]')?.click();
      expect(root.querySelectorAll('[data-lrd-vi-line]').length).toBeGreaterThan(0);
      root.querySelector<HTMLButtonElement>('[data-lrd-vi]')?.click();
      expect(root.querySelectorAll('[data-lrd-vi-line]').length).toBe(0);
      root.querySelector<HTMLButtonElement>('[data-lrd-vi]')?.click();
      expect(root.querySelectorAll('[data-lrd-vi-line]').length).toBeGreaterThan(0);
    } finally {
      cLangRadio();
      setDeafFriendlyMode(false);
    }
  }, 15000);
});
