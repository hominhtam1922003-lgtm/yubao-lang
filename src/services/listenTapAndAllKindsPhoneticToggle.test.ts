// @vitest-environment happy-dom
/**
 * Bộ test DOM thật cho lỗi UAT `listen-tap` (Nghe câu · Xếp thẻ) và rà toàn bộ mọi dạng bài
 * trên CẢ 3 NGÔN NGỮ (ZH Pinyin · EN IPA · JA Kana/Romaji) — Tab B:
 * 1. `langPhoneticLookup.ts`: chuyển đổi IPA EN (chuẩn Anh-Mỹ, 0 ký tự ɒ theo DT2-018) & Kana/Romaji JA.
 * 2. EN & JA (`LangLessonScreen`): đi thật qua các câu `listen-tap`, `translate-to-target`, `translate-to-vi`,
 *    `pattern-cloze`, `listen-meaning`, `meaning-to-target`, `listen-target`, `match-pairs`, `quick-speak`
 *    -> tại mỗi dạng bài, gạt `[data-ls-hints]` Bật/Tắt qua lại giữa chừng câu hỏi PHẢI đổi tức thì trên DOM!
 * 3. ZH (`DuoLessonScreen`): đi thật qua các câu `listen-tap`, `word-bank`, `translate-zh-vi`, `listen-hanzi`,
 *    `meaning-to-hanzi`, `listen-meaning`, `match-pairs`, `cloze-blank` -> gạt `[data-duo-toggle-py]` Bật/Tắt
 *    giữa chừng câu hỏi PHẢI đổi tức thì (và `tone-identify`/`tone-pair` khoá trung thực `[data-tone-py-locked]`).
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ENGLISH_COURSE } from '../data/lang/englishCourse';
import { JAPANESE_COURSE } from '../data/lang/japaneseCourse';
import type { LangVocabItem } from '../data/lang/langTypes';
import { renderDuoLessonScreen } from '../screens/DuoLessonScreen';
import { renderLangLessonScreen } from '../screens/LangLessonScreen';
import {
  kanaToRomaji,
  resolveLangSentencePhonetic,
  resolveLangTokenPhonetic,
} from '../utils/langPhoneticLookup';
import { clearAllDbStores, resetDbHandle } from './db';
import { clearLangHintsPreferenceForTests } from './hintPreferenceStore';
import { saveSettings } from './srsEngine';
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

const flush = (ms = 20) => new Promise((r) => setTimeout(r, ms));

describe('UAT listen-tap & Toàn bộ dạng bài × 3 ngôn ngữ (ZH / EN / JA) — hiệu lực nút hiển thị tức thì', () => {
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

  it('1. langPhoneticLookup: EN dùng IPA chuẩn Anh-Mỹ (0 ký tự ɒ theo DT2-018) & JA chuyển Kana/Kanji -> Kana·Romaji', () => {
    const src = fs.readFileSync(path.resolve(REPO_ROOT, 'src/utils/langPhoneticLookup.ts'), 'utf8');
    expect(src).not.toContain('ɒ');

    const enIdx = new Map<string, LangVocabItem>();
    expect(resolveLangTokenPhonetic('en', 'I', enIdx)).toBe('/aɪ/');
    expect(resolveLangTokenPhonetic('en', 'on', enIdx)).toBe('/ɑːn/');
    expect(resolveLangSentencePhonetic('en', 'I am a student.', enIdx)).toContain('/ˈstuːdənt/');

    expect(kanaToRomaji('は')).toBe('wa');
    expect(kanaToRomaji('です')).toBe('desu');
    expect(kanaToRomaji('がっこう')).toBe('gakkou');
    expect(kanaToRomaji('コーヒー')).toBe('koohii');

    const jaIdx = new Map<string, LangVocabItem>([
      [
        '学生',
        {
          id: 'ja-stu',
          unitId: 1,
          text: '学生',
          reading: 'がくせい',
          phonetic: 'gakusei',
          meaningVi: 'học sinh',
          example: { target: 'わたしは学生です。', reading: 'わたしはがくせいです。', vi: 'Tôi là học sinh.' },
        },
      ],
    ]);
    expect(resolveLangTokenPhonetic('ja', '学生', jaIdx)).toBe('がくせい · gakusei');
    expect(resolveLangTokenPhonetic('ja', 'です', jaIdx)).toBe('desu');

    // Kiểm 100% câu đề pattern-cloze của cả ENGLISH_COURSE và JAPANESE_COURSE đều dựng ra cách đọc có bảo toàn ô trống ___
    const allEnIdx = new Map<string, LangVocabItem>();
    for (const u of ENGLISH_COURSE.units) {
      for (const w of u.words) allEnIdx.set(w.text.toLowerCase(), w);
    }
    for (const u of ENGLISH_COURSE.units) {
      for (const p of u.patterns) {
        const frame = p.frame.replace(/_{2,}/g, '＿＿');
        const ph = resolveLangSentencePhonetic('en', frame, allEnIdx);
        expect(ph, `EN pattern-cloze frame "${frame}" missing prompt IPA`).toContain('___');
        expect(ph, `EN pattern-cloze frame "${frame}" missing IPA slashes`).toMatch(/\/[^/]+\//);
      }
    }

    const allJaIdx = new Map<string, LangVocabItem>();
    for (const u of JAPANESE_COURSE.units) {
      for (const w of u.words) allJaIdx.set(w.text, w);
    }
    for (const u of JAPANESE_COURSE.units) {
      for (const p of u.patterns) {
        const frame = p.frame.replace(/_{2,}/g, '＿＿');
        const ph = resolveLangSentencePhonetic('ja', frame, allJaIdx);
        expect(ph, `JA pattern-cloze frame "${frame}" missing prompt reading`).toContain('___');
        expect(ph, `JA pattern-cloze frame "${frame}" missing romaji/kana`).toMatch(/[a-z]{2,}/i);
      }
    }
  });

  it('2. EN & JA (LangLessonScreen): listen-tap & mọi dạng bài gạt [data-ls-hints] Bật/Tắt đều đổi DOM TỨC THÌ', async () => {
    const realNow = Date.now.bind(Date);
    let clockOffset = 0;
    vi.spyOn(Date, 'now').mockImplementation(() => realNow() + clockOffset);

    for (const lang of ['en', 'ja'] as const) {
      const testedKinds = new Set<string>();
      let testedListenTap = false;
      let testedTranslateToTarget = false;
      let testedTranslateToVi = false;
      let testedPatternCloze = false;
      let totalToggledKinds = 0;

      // Chạy qua unit 1 bước 1 (isGentleBeginner -> meaning-to-target) và unit 1 bước 4 (NON-beginner -> listen-tap, pattern-cloze, translate-to-vi, translate-to-target, match-pairs, listen-meaning, listen-target, quick-speak)
      for (const target of [
        { unitId: 1, stepIndex: 1 },
        { unitId: 1, stepIndex: 4 },
      ]) {
        localStorage.removeItem('yubao-speaking-snooze-until');
        window.location.hash = `#/${lang}/lesson/${target.unitId}/${target.stepIndex}?autostart=1`;
        const cleanup = await renderLangLessonScreen(root, {
          lang,
          mode: 'unit',
          unitId: target.unitId,
          stepIndex: target.stepIndex,
        });
        try {
          for (let qGuard = 0; qGuard < 22; qGuard++) {
            const toggleBtn = root.querySelector<HTMLButtonElement>('[data-ls-hints]');
            if (!toggleBtn) break; // đã vào màn tổng kết

            const badge = root.querySelector('.yw-room-pill')?.textContent ?? '';
            const hasWordTiles = root.querySelectorAll('[data-lwb-add]').length > 0;
            const isToVi = Boolean(root.querySelector('[data-lpeek]'));
            const isListenTap = hasWordTiles && !isToVi && Boolean(root.textContent?.includes('Nghe cả câu'));
            const isTranslateToTarget = hasWordTiles && !isToVi && !isListenTap;
            const isMatchPairs = Boolean(root.querySelector('[data-lmp-l]'));
            const isQuickSpeak = Boolean(root.querySelector('[data-ls-spskip], [data-ls-spdone]'));
            const isMeaningToTarget = Boolean(root.querySelector('[data-ls-opt]') && root.textContent?.includes('Nghĩa tiếng Việt'));
            const isListenTarget = Boolean(root.querySelector('[data-ls-opt]') && root.textContent?.includes('Nghe kỹ âm thanh mẫu'));
            const isListenMeaning = Boolean(root.querySelector('[data-ls-opt]') && root.querySelector('[data-ls-play]') && !isListenTarget);
            const isPatternCloze = Boolean(root.querySelector('[data-ls-opt]') && !isMeaningToTarget && !isListenTarget && !isListenMeaning);

            const kindName = isListenTap
              ? 'listen-tap'
              : isTranslateToTarget
                ? 'translate-to-target'
                : isToVi
                  ? 'translate-to-vi'
                  : isMatchPairs
                    ? 'match-pairs'
                    : isQuickSpeak
                      ? 'quick-speak'
                      : isMeaningToTarget
                        ? 'meaning-to-target'
                        : isListenTarget
                          ? 'listen-target'
                          : isListenMeaning
                            ? 'listen-meaning'
                            : isPatternCloze
                              ? 'pattern-cloze'
                              : `other:${badge}`;

            // Đảm bảo bật trước để đo trạng thái Bật
            if (toggleBtn.textContent?.includes('Tắt')) {
              toggleBtn.click();
            }

            // Nếu là câu xếp thẻ EN/JA (listen-tap hoặc translate-to-target): chạm 1 thẻ lên khay để kiểm tra cả khay chọn lẫn khay pool!
            if (hasWordTiles && !isToVi) {
              root.querySelector<HTMLButtonElement>('[data-lwb-add]')?.click();
            }

            const countPhoneticsOn = () =>
              root.querySelectorAll('[data-tile-phonetic], [data-sentence-phonetic]').length +
              (root.querySelector('.yw-transcript-box')?.textContent?.length ?? 0);

            const onTileCount = root.querySelectorAll('[data-tile-phonetic]').length;
            const onSentCount = root.querySelectorAll('[data-sentence-phonetic]').length;

            if (isListenTap) {
              testedListenTap = true;
              expect(onTileCount).toBeGreaterThan(0);
              expect(root.querySelectorAll('[data-lwb-rm] [data-tile-phonetic]').length).toBeGreaterThan(0);
              expect(root.querySelectorAll('[data-lwb-add] [data-tile-phonetic]').length).toBeGreaterThan(0);
            }
            if (isTranslateToTarget) {
              testedTranslateToTarget = true;
              expect(onTileCount).toBeGreaterThan(0);
            }
            if (isToVi) {
              testedTranslateToVi = true;
              expect(onSentCount).toBeGreaterThan(0);
            }
            if (isPatternCloze) {
              testedPatternCloze = true;
              expect(onSentCount, `${lang} pattern-cloze must render prompt reading [data-sentence-phonetic]`).toBeGreaterThan(0);
              expect(onTileCount).toBeGreaterThan(0);
            }

            // Gạt Tắt -> mọi thẻ phiên âm / câu phiên âm phải ẨN NGAY tức thì!
            const onSignature = countPhoneticsOn();
            root.querySelector<HTMLButtonElement>('[data-ls-hints]')!.click();
            expect(root.querySelector('[data-ls-hints]')?.textContent).toContain('Tắt');
            expect(root.querySelectorAll('[data-tile-phonetic]').length).toBe(0);
            expect(root.querySelectorAll('[data-sentence-phonetic]').length).toBe(0);
            const offSignature = countPhoneticsOn();
            expect(offSignature, `${lang} kind=${kindName} (badge=${badge}) toggle had no effect`).toBeLessThan(onSignature);

            // Gạt Bật lại -> hiện lại tức thì!
            root.querySelector<HTMLButtonElement>('[data-ls-hints]')!.click();
            expect(root.querySelector('[data-ls-hints]')?.textContent).toContain('Bật');
            expect(countPhoneticsOn()).toBe(onSignature);
            testedKinds.add(kindName);
            totalToggledKinds += 1;

            // Hoàn thành câu hiện tại để đi sang câu kế
            clockOffset += 2500;
            if (root.querySelectorAll('[data-ls-opt]').length > 0) {
              for (let t = 0; t < 4 && !document.querySelector('.feedback-bar'); t++) {
                clockOffset += 1800;
                const open = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-ls-opt]')).filter((b) => !b.disabled);
                open[0]?.click();
                await flush(10);
              }
            } else if (root.querySelector('[data-lmp-l]')) {
              for (let g = 0; g < 20 && !document.querySelector('.feedback-bar'); g++) {
                const ls = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-lmp-l]')).filter((b) => !b.disabled);
                const rs = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-lmp-r]')).filter((b) => !b.disabled);
                if (!ls.length || !rs.length) break;
                ls[0].click();
                (rs.find((r) => r.dataset.lmpR === ls[0].dataset.lmpL) ?? rs[0]).click();
                await flush(10);
              }
            } else if (root.querySelector('[data-lwb-check]')) {
              for (let t = 0; t < 3 && !document.querySelector('.feedback-bar'); t++) {
                if (root.querySelectorAll('[data-lwb-rm]').length === 0) {
                  root.querySelector<HTMLButtonElement>('[data-lwb-add]')?.click();
                }
                clockOffset += 1800;
                root.querySelector<HTMLButtonElement>('[data-lwb-check]')?.click();
                await flush(10);
              }
            } else if (root.querySelector('[data-ls-spskip], [data-ls-spdone]')) {
              root.querySelector<HTMLButtonElement>('[data-ls-spskip], [data-ls-spdone]')?.click();
              await flush(10);
            } else {
              // Không kẹt ở dạng lạ nào
              throw new Error(`Unhandled question UI for ${lang} badge=${badge}`);
            }

            const nextBtn = document.querySelector<HTMLButtonElement>('[data-ls-next]');
            if (!nextBtn) break;
            nextBtn.click();
            await flush(15);
          }
        } finally {
          cleanup();
        }
      }

      expect(totalToggledKinds).toBeGreaterThanOrEqual(8);
      expect(testedKinds.size, `${lang} covered kinds: ${Array.from(testedKinds).join(', ')}`).toBeGreaterThanOrEqual(7);
      expect(testedListenTap).toBe(true);
      expect(testedPatternCloze).toBe(true);
      expect(testedTranslateToTarget).toBe(true);
      expect(testedTranslateToVi).toBe(true);
    }
  }, 45000);

  it('3. ZH (DuoLessonScreen): listen-tap, word-bank & mọi dạng câu đều đổi Pinyin TỨC THÌ dưới thẻ', async () => {
    const realNow = Date.now.bind(Date);
    let clockOffset = 0;
    vi.spyOn(Date, 'now').mockImplementation(() => realNow() + clockOffset);

    let testedZhListenTap = false;
    let testedZhWordBank = false;
    let totalZhToggled = 0;

    // Chủ đề 1 phần 4 + Chủ đề 4 phần 1 (vượt qua isPhraseStepBeginner -> sinh trọn listen-tap, word-bank, translate-zh-vi, match-pairs, cloze-blank, stroke-mini, quick-speak)
    for (const target of [
      { topicId: 1, lessonIndex: 4 },
      { topicId: 4, lessonIndex: 1 },
    ]) {
      localStorage.removeItem('yubao-speaking-snooze-until');
      window.location.hash = `#/duo/unit/${target.topicId}/${target.lessonIndex}?autostart=1`;
      const cleanup = await renderDuoLessonScreen(root, {
        mode: 'unit',
        topicId: target.topicId,
        lessonIndex: target.lessonIndex,
      });
      try {
        for (let qGuard = 0; qGuard < 20; qGuard++) {
          const lockedTone = root.querySelector('[data-tone-py-locked]');
          const toggleBtn = root.querySelector<HTMLButtonElement>('[data-duo-toggle-py]');
          if (!toggleBtn && !lockedTone) break; // đã tới tổng kết

          if (toggleBtn) {
            if (toggleBtn.textContent?.includes('Tắt')) {
              toggleBtn.click();
            }
            const hasZhWordTiles = root.querySelectorAll('[data-wb-pick]').length > 0 && !root.querySelector('[data-peek-hanzi]');
            if (hasZhWordTiles) {
              if (root.textContent?.includes('Nghe cả câu')) {
                testedZhListenTap = true;
              } else {
                testedZhWordBank = true;
              }
              root.querySelector<HTMLButtonElement>('[data-wb-pick]')?.click();
              expect(root.querySelectorAll('[data-wb-remove] [data-tile-phonetic]').length).toBeGreaterThan(0);
              expect(root.querySelectorAll('[data-wb-pick] [data-tile-phonetic]').length).toBeGreaterThan(0);
            }

            const onPyCount = root.querySelectorAll('.pinyin').length;
            expect(onPyCount).toBeGreaterThan(0);

            // Gạt Tắt -> ẩn sạch tức thì
            root.querySelector<HTMLButtonElement>('[data-duo-toggle-py]')!.click();
            expect(root.querySelector('[data-duo-toggle-py]')?.textContent).toContain('Pinyin: Tắt');
            expect(root.querySelectorAll('.pinyin').length).toBe(0);

            // Gạt Bật -> hiện lại đầy đủ tức thì
            root.querySelector<HTMLButtonElement>('[data-duo-toggle-py]')!.click();
            expect(root.querySelector('[data-duo-toggle-py]')?.textContent).toContain('Pinyin: Bật');
            expect(root.querySelectorAll('.pinyin').length).toBe(onPyCount);
            totalZhToggled += 1;
          }

          // Đi tiếp sang câu sau
          clockOffset += 2500;
          if (root.querySelectorAll('[data-duo-opt]').length > 0) {
            for (let t = 0; t < 4 && !document.querySelector('.feedback-bar'); t++) {
              clockOffset += 1800;
              const open = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-duo-opt]')).filter((b) => !b.disabled);
              open[0]?.click();
              await flush(10);
            }
          } else if (root.querySelector('[data-mp-left]')) {
            for (let g = 0; g < 20 && !document.querySelector('.feedback-bar'); g++) {
              const ls = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-mp-left]')).filter((b) => !b.disabled);
              const rs = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-mp-right]')).filter((b) => !b.disabled);
              if (!ls.length || !rs.length) break;
              ls[0].click();
              (rs.find((r) => r.dataset.mpRight === ls[0].dataset.mpLeft) ?? rs[0]).click();
              await flush(10);
            }
          } else if (root.querySelector('[data-wb-check]')) {
            for (let t = 0; t < 3 && !document.querySelector('.feedback-bar'); t++) {
              if (root.querySelectorAll('[data-wb-remove]').length === 0) {
                root.querySelector<HTMLButtonElement>('[data-wb-pick]')?.click();
              }
              clockOffset += 1800;
              root.querySelector<HTMLButtonElement>('[data-wb-check]')?.click();
              await flush(10);
            }
          } else if (root.querySelector('[data-duo-speak-skip], [data-duo-stroke-skip], [data-duo-speak-done]')) {
            root.querySelector<HTMLButtonElement>('[data-duo-speak-skip], [data-duo-stroke-skip], [data-duo-speak-done]')?.click();
            await flush(10);
          }

          const nextBtn = document.querySelector<HTMLButtonElement>('[data-duo-next]');
          if (!nextBtn) break;
          nextBtn.click();
          await flush(15);
        }
      } finally {
        cleanup();
      }
    }

    expect(totalZhToggled).toBeGreaterThanOrEqual(8);
    expect(testedZhListenTap).toBe(true);
    expect(testedZhWordBank).toBe(true);
  }, 45000);
});
