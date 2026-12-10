// @vitest-environment happy-dom
/**
 * Cổng kiểm chứng DOM + Runtime thật cho toàn bộ 14 nhóm bề mặt `CHƯA TỪNG KIỂM` (32 mục chi tiết)
 * trong `docs/audit/ban-ke-be-mat-giao-dien.md`:
 * - Nhóm 1 & 2: `#/hanzi-lab` (4 tab + tìm kiếm + bộ thủ + ghép bộ + dễ nhầm + tập viết),
 *   `#/en/mistakes`, `#/ja/mistakes`, `#/ja/kanji`, `#/en/ai-tutor`, `#/ja/ai-tutor`.
 * - Nhóm 3: 4 hiệu ứng SFX Web Audio (`pop`, `err`, `coin`, `cheer`).
 * - Nhóm 4: 3 luồng chuyển đổi (`Giản ↔ Phồn`, `EN US ↔ UK`, `Sáng ↔ Tối`).
 */
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderAppShell } from '../components/AppShell';
import { renderAiTutorScreen } from '../screens/AiTutorScreen';
import { renderHanziLabScreen } from '../screens/HanziLabScreen';
import { renderLangLabScreen } from '../screens/LangLabScreen';
import { renderLangLessonScreen } from '../screens/LangLessonScreen';
import { renderProfileScreen } from '../screens/ProfileScreen';
import { formatHanziForDisplay, getHanziScriptMode, setHanziScriptMode } from '../utils/hanziScript';
import { audioService } from './audioPlayer';
import { clearAllDbStores, resetDbHandle } from './db';
import { recordLangMistake } from './langProgressStore';
import { loadLangCourse } from './langCourseEngine';
import {
  getEnglishAccent,
  setEnglishAccent,
  setLangAudioManifestForTest,
  speakLangText,
} from './langSpeech';
import { ensureProgress, ensureSettings, saveSettings } from './srsEngine';

const ROOT_DIR = resolve(__dirname, '../..');

function readJson(relPath: string): unknown {
  return JSON.parse(readFileSync(resolve(ROOT_DIR, relPath), 'utf8'));
}

function stubLocalContentFetch() {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const mRad = url.match(/content\/radicals\.json(?:\?|$)/);
    if (mRad) {
      return new Response(JSON.stringify(readJson('content/radicals.json')), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    const mZh = url.match(/content\/stage-([1-4])\/words\.json(?:\?|$)/);
    if (mZh) {
      return new Response(JSON.stringify(readJson(`content/stage-${mZh[1]}/words.json`)), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    const mLang = url.match(/content\/(en|ja)\/stage-([1-4])\/words\.json(?:\?|$)/);
    if (mLang) {
      return new Response(JSON.stringify(readJson(`content/${mLang[1]}/stage-${mLang[2]}/words.json`)), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    const mAudio = url.match(/audio\/(en|ja|zh)\/(manifest\.json|peaks-s[1-4]\.json)(?:\?|$)/);
    if (mAudio) {
      return new Response(JSON.stringify(readJson(`public/audio/${mAudio[1]}/${mAudio[2]}`)), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response('Not found', { status: 404 });
  });
}

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

describe('Inventory Untested Surface Gate — 14 rows / 32 items live DOM & audio verification', () => {
  beforeEach(async () => {
    const ls = createMemoryStorage();
    const ss = createMemoryStorage();
    vi.stubGlobal('localStorage', ls);
    vi.stubGlobal('sessionStorage', ss);
    Object.defineProperty(window, 'localStorage', { value: ls, configurable: true, writable: true });
    Object.defineProperty(window, 'sessionStorage', { value: ss, configurable: true, writable: true });
    document.documentElement.removeAttribute('data-theme');
    setHanziScriptMode('simplified');
    setEnglishAccent('en-US');
    setLangAudioManifestForTest('en', undefined);
    setLangAudioManifestForTest('ja', undefined);
    audioService.setAudioContextForTests(null);
    resetDbHandle();
    await clearAllDbStores();
    document.body.innerHTML = '<div id="app"></div>';
  });

  afterEach(() => {
    audioService.setAudioContextForTests(null);
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('Nhóm 1 #18 & Nhóm 2 #8: #/hanzi-lab renders all 4 tabs (radicals, write, assemble, lookalikes) with search, filters & quizzes', async () => {
    stubLocalContentFetch();
    const root = document.getElementById('app')!;
    window.location.hash = '#/hanzi-lab';
    const cleanup = await renderHanziLabScreen(root);
    try {
      // Tab 1: Bộ thủ (Radicals)
      expect(root.querySelectorAll('[data-hl-tab]').length).toBe(4);
      const grpBtns = root.querySelectorAll<HTMLButtonElement>('[data-hl-grp]');
      expect(grpBtns.length).toBeGreaterThanOrEqual(2);
      grpBtns[1].click();
      const radBtns = root.querySelectorAll<HTMLButtonElement>('[data-hl-rad]');
      expect(radBtns.length).toBeGreaterThan(0);
      radBtns[0].click();

      const pickChar = root.querySelector<HTMLButtonElement>('[data-hl-pick-char]');
      if (pickChar) pickChar.click();

      // Tab 2: Tập viết (Write) + tìm kiếm + chuyển mức + chuyển chặng
      root.querySelector<HTMLButtonElement>('[data-hl-tab="write"]')!.click();
      expect(root.querySelector('[data-hl-hw]')).not.toBeNull();
      expect(root.querySelector('[data-hl-hw-anim]')).not.toBeNull();
      expect(root.querySelector('[data-hl-hw-reset]')).not.toBeNull();

      const searchInp = root.querySelector<HTMLInputElement>('[data-hl-search]');
      expect(searchInp).not.toBeNull();
      searchInp!.value = '好';
      searchInp!.dispatchEvent(new Event('input'));
      expect(root.querySelector<HTMLInputElement>('[data-hl-search]')?.value).toBe('好');

      root.querySelector<HTMLButtonElement>('[data-hl-wlv="2"]')?.click();
      expect(root.querySelector('[data-hl-write-status]')?.textContent).toContain('Mức 2');

      // Tab 3: Ghép bộ 8 câu (Assemble)
      root.querySelector<HTMLButtonElement>('[data-hl-tab="assemble"]')!.click();
      const asmPick = root.querySelector<HTMLButtonElement>('[data-hl-asm-pick]');
      expect(asmPick).not.toBeNull();
      asmPick!.click();
      expect(root.querySelector('[data-hl-asm-next]')).not.toBeNull();
      root.querySelector<HTMLButtonElement>('[data-hl-asm-next]')!.click();

      // Tab 4: Chữ dễ nhầm (Lookalikes)
      root.querySelector<HTMLButtonElement>('[data-hl-tab="lookalikes"]')!.click();
      root.querySelector<HTMLButtonElement>('[data-hl-start-lk]')?.click();
      const lkPick = root.querySelector<HTMLButtonElement>('[data-hl-lk-pick]');
      expect(lkPick).not.toBeNull();
      lkPick!.click();
      expect(root.querySelector('[data-hl-lk-next]')).not.toBeNull();
      root.querySelector<HTMLButtonElement>('[data-hl-lk-next]')!.click();
    } finally {
      cleanup();
    }
  });

  it('Nhóm 1 #30 & #43: #/en/mistakes and #/ja/mistakes render interactive review for seeded mistakes & safe empty state', async () => {
    stubLocalContentFetch();
    const root = document.getElementById('app')!;

    // Empty state first -> must render safely without crashing
    window.location.hash = '#/en/mistakes';
    const cleanEnEmpty = await renderLangLessonScreen(root, { lang: 'en', mode: 'mistakes' });
    expect(root.textContent).toContain('Kho lỗi sai đang trống sạch');
    cleanEnEmpty();

    // Seed real mistakes from actual EN & JA course words and verify active exercise renders & accepts interaction
    const [enCourse, jaCourse] = await Promise.all([loadLangCourse('en'), loadLangCourse('ja')]);
    for (const w of enCourse.units[0].words.slice(0, 3)) {
      recordLangMistake('en', w);
    }
    window.location.hash = '#/en/mistakes';
    const cleanEn = await renderLangLessonScreen(root, { lang: 'en', mode: 'mistakes' });
    try {
      expect(root.querySelector('[data-focus-body]')).not.toBeNull();
      expect(root.querySelector('[data-ls-play="1"]')).not.toBeNull();
      const enOpts = root.querySelectorAll<HTMLButtonElement>('[data-ls-opt]');
      expect(enOpts.length).toBeGreaterThanOrEqual(2);
      enOpts[0].click();
      // Either retry prompt (if wrong) or feedback banner (if right) appears cleanly
      expect(
        root.querySelector('[data-ls-next], [data-prompt-first-hint], .is-correct, .is-wrong'),
      ).not.toBeNull();
    } finally {
      cleanEn();
    }

    for (const w of jaCourse.units[0].words.slice(0, 3)) {
      recordLangMistake('ja', w);
    }
    window.location.hash = '#/ja/mistakes';
    const cleanJa = await renderLangLessonScreen(root, { lang: 'ja', mode: 'mistakes' });
    try {
      expect(root.querySelector('[data-focus-body]')).not.toBeNull();
      expect(root.querySelector('[data-ls-play="1"]')).not.toBeNull();
      const jaOpts = root.querySelectorAll<HTMLButtonElement>('[data-ls-opt]');
      expect(jaOpts.length).toBeGreaterThanOrEqual(2);
      jaOpts[0].click();
      expect(
        root.querySelector('[data-ls-next], [data-prompt-first-hint], .is-correct, .is-wrong'),
      ).not.toBeNull();
    } finally {
      cleanJa();
    }
  });

  it('Nhóm 1 #47: #/ja/kanji renders 100 Kanji library, N5/N4 filters, search, audio & Kanji quiz', async () => {
    stubLocalContentFetch();
    const root = document.getElementById('app')!;
    window.location.hash = '#/ja/kanji';
    const cleanup = await renderLangLabScreen(root, 'ja-kanji');
    try {
      expect(root.textContent).toContain('Kho Kanji cốt lõi');
      expect(root.querySelector('[data-ja-hw]')).not.toBeNull();
      expect(root.querySelector('[data-kj-speak]')).not.toBeNull();

      // Filter N5
      const n5Btn = root.querySelector<HTMLButtonElement>('[data-kj-filter="N5"]');
      expect(n5Btn).not.toBeNull();
      n5Btn!.click();
      expect(root.querySelectorAll('[data-pick-kj]').length).toBeGreaterThan(10);

      // Search by Han-Viet or meaning
      const searchEl = root.querySelector<HTMLInputElement>('[data-kj-search]');
      expect(searchEl).not.toBeNull();
      searchEl!.value = '日';
      searchEl!.dispatchEvent(new Event('input'));
      expect(root.querySelectorAll('[data-pick-kj]').length).toBeGreaterThanOrEqual(1);
      root.querySelector<HTMLButtonElement>('[data-pick-kj]')!.click();

      // Switch to Quiz mode and answer 1 question
      root.querySelector<HTMLButtonElement>('[data-kj-mode="quiz"]')!.click();
      const qPick = root.querySelector<HTMLButtonElement>('[data-kj-qpick]');
      expect(qPick).not.toBeNull();
      qPick!.click();
      expect(root.querySelector('[data-kj-qnext]')).not.toBeNull();
      root.querySelector<HTMLButtonElement>('[data-kj-qnext]')!.click();
    } finally {
      cleanup();
    }
  });

  it('Nhóm 1 #38 & #52: #/en/ai-tutor and #/ja/ai-tutor render lang-specific routes & enforce child voice consent gate', async () => {
    const root = document.getElementById('app')!;
    await saveSettings({ ageBand: '7-11', voiceCloudAllowed: false });
    // Provide mock SpeechRecognition ctor so [data-ai-mic] renders
    vi.stubGlobal('SpeechRecognition', class FakeRec {});

    window.location.hash = '#/en/ai-tutor';
    const cleanEn = await renderAiTutorScreen(root, 'en');
    try {
      expect(root.textContent).toContain('Tiếng Anh');
      expect(root.querySelector('a[href="#/en/path"]')).not.toBeNull();
      expect(root.querySelector('a[href="#/en/radio"]')).not.toBeNull();
      const micBtn = root.querySelector<HTMLButtonElement>('[data-ai-mic]');
      expect(micBtn).not.toBeNull();
      micBtn!.click();
      // Child band must trigger VoiceConsentModal instead of opening Web Speech directly
      expect(document.querySelector('[data-voice-consent-modal]')).not.toBeNull();
      document.querySelector('[data-voice-consent-modal]')?.remove();
    } finally {
      cleanEn();
    }

    window.location.hash = '#/ja/ai-tutor';
    const cleanJa = await renderAiTutorScreen(root, 'ja');
    try {
      expect(root.textContent).toContain('Tiếng Nhật');
      expect(root.querySelector('a[href="#/ja/path"]')).not.toBeNull();
      expect(root.querySelector('a[href="#/ja/radio"]')).not.toBeNull();
      expect(root.querySelector('[data-ai-mic]')).not.toBeNull();
    } finally {
      cleanJa();
    }
  });

  it('Nhóm 3 #41, #43, #44, #45: playSfx synthesizes valid Web Audio envelopes for pop, err, coin, cheer & wakes suspended AudioContext', () => {
    const oscillators: Array<{
      type: string;
      freqs: Array<[number, number]>;
      ramps: Array<[number, number]>;
      started: number[];
      stopped: number[];
    }> = [];
    const resumeSpy = vi.fn(async () => {});

    const fakeCtx = {
      state: 'suspended',
      currentTime: 1.0,
      destination: {},
      resume: resumeSpy,
      createOscillator: () => {
        const rec = { type: 'sine', freqs: [] as Array<[number, number]>, ramps: [] as Array<[number, number]>, started: [] as number[], stopped: [] as number[] };
        oscillators.push(rec);
        return {
          get type() {
            return rec.type;
          },
          set type(v: string) {
            rec.type = v;
          },
          frequency: {
            setValueAtTime: (val: number, t: number) => rec.freqs.push([val, t]),
            exponentialRampToValueAtTime: (val: number, t: number) => rec.ramps.push([val, t]),
          },
          connect: vi.fn(),
          start: (t: number) => rec.started.push(t),
          stop: (t: number) => rec.stopped.push(t),
        };
      },
      createGain: () => ({
        gain: {
          setValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
        connect: vi.fn(),
      }),
    } as unknown as AudioContext;

    audioService.setAudioContextForTests(fakeCtx);

    // 1. pop -> 1 oscillator (520 -> 740 Hz)
    audioService.playSfx('pop');
    expect(oscillators).toHaveLength(1);
    expect(oscillators[0].freqs[0][0]).toBe(520);
    expect(oscillators[0].ramps[0][0]).toBe(740);
    expect(resumeSpy).toHaveBeenCalled();

    // 2. err -> 1 oscillator (220 -> 160 Hz)
    audioService.playSfx('err');
    expect(oscillators).toHaveLength(2);
    expect(oscillators[1].freqs[0][0]).toBe(220);
    expect(oscillators[1].ramps[0][0]).toBe(160);

    // 3. coin -> 2 sine oscillators (987.77, 1318.51 Hz)
    audioService.playSfx('coin');
    expect(oscillators).toHaveLength(4);
    expect(oscillators[2].freqs[0][0]).toBeCloseTo(987.77, 1);
    expect(oscillators[3].freqs[0][0]).toBeCloseTo(1318.51, 1);

    // 4. cheer -> 4 triangle oscillators (523.25 -> 1046.5 Hz)
    audioService.playSfx('cheer');
    expect(oscillators).toHaveLength(8);
    expect(oscillators.slice(4).every((o) => o.type === 'triangle')).toBe(true);
    expect(oscillators[4].freqs[0][0]).toBeCloseTo(523.25, 1);
    expect(oscillators[7].freqs[0][0]).toBeCloseTo(1046.5, 1);
  });

  it('Nhóm 4 #9, #10, #11: Simplified↔Traditional, EN US↔UK accent, and Light↔Dark theme toggle & persist cleanly', async () => {
    const root = document.getElementById('app')!;
    const progress = await ensureProgress();
    const settings = await ensureSettings();

    // --- Flow #9: Simplified ↔ Traditional ---
    window.location.hash = '#/path';
    renderAppShell({ root, lang: 'zh', progress, settings });
    expect(getHanziScriptMode()).toBe('simplified');
    expect(formatHanziForDisplay('学习')).toBe('学习');

    const scriptBtn = root.querySelector<HTMLButtonElement>('[data-toggle-script]');
    expect(scriptBtn).not.toBeNull();
    scriptBtn!.click();
    expect(getHanziScriptMode()).toBe('traditional');
    expect(formatHanziForDisplay('学习')).toBe('學習');

    // Toggle back to simplified
    scriptBtn!.click();
    expect(getHanziScriptMode()).toBe('simplified');
    expect(formatHanziForDisplay('学习')).toBe('学习');

    // --- Flow #10: EN Accent US ↔ UK ---
    window.location.hash = '#/en/path';
    renderAppShell({ root, lang: 'en', progress, settings });
    expect(getEnglishAccent()).toBe('en-US');
    const accentBtn = root.querySelector<HTMLButtonElement>('[data-toggle-en-accent]');
    expect(accentBtn).not.toBeNull();
    accentBtn!.click();
    expect(getEnglishAccent()).toBe('en-GB');

    // Verify Web Speech routes to en-GB when falling back from empty manifest / dev TTS unavailable
    setLangAudioManifestForTest('en', {});
    vi.spyOn(audioService, 'playDetailed').mockResolvedValue({ ok: false, reason: 'network-or-decode', retried: false });
    const spokenLangs: string[] = [];
    vi.stubGlobal(
      'SpeechSynthesisUtterance',
      class FakeUtt {
        text: string;
        lang = '';
        rate = 1;
        pitch = 1;
        voice: unknown = null;
        onend: (() => void) | null = null;
        onerror: (() => void) | null = null;
        constructor(text: string) {
          this.text = text;
        }
      },
    );
    const fakeSynth = {
      speaking: false,
      pending: false,
      paused: false,
      getVoices: () => [],
      cancel: vi.fn(),
      resume: vi.fn(),
      speak: vi.fn((u: { lang: string }) => spokenLangs.push(u.lang)),
    };
    vi.stubGlobal('speechSynthesis', fakeSynth);
    Object.defineProperty(window, 'speechSynthesis', { value: fakeSynth, configurable: true, writable: true });
    speakLangText('en', 'water', 1);
    await new Promise((r) => setTimeout(r, 30));
    expect(spokenLangs[0]).toBe('en-GB');

    // --- Flow #11: Light ↔ Dark theme ---
    window.location.hash = '#/path';
    renderAppShell({ root, lang: 'zh', progress, settings });
    const themeBtn = root.querySelector<HTMLButtonElement>('[data-toggle-theme]');
    expect(themeBtn).not.toBeNull();
    themeBtn!.click();
    await new Promise((r) => setTimeout(r, 30));

    expect(document.documentElement.dataset.theme).toBe('dark');
    const persistedDark = await ensureSettings();
    expect(persistedDark.theme).toBe('dark');

    // Also verify ProfileScreen theme toggle switches back to light and persists
    window.location.hash = '#/profile';
    const cleanProfile = await renderProfileScreen(root);
    try {
      const prThemeBtn = root.querySelector<HTMLButtonElement>('[data-pr-theme]');
      expect(prThemeBtn).not.toBeNull();
      prThemeBtn!.click();
      await new Promise((r) => setTimeout(r, 30));
      expect(document.documentElement.dataset.theme).toBe('light');
      const persistedLight = await ensureSettings();
      expect(persistedLight.theme).toBe('light');
    } finally {
      cleanProfile();
    }
  });
});
