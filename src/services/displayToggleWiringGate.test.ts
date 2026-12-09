// @vitest-environment happy-dom
/**
 * CỔNG NỐI DÂY HIỂN THỊ 3 NGÔN NGỮ (Tab K — chặn deploy CI nếu đỏ):
 * Khẳng định mọi dạng bài phản ứng tức thì & đúng với nút gạt hiển thị (nút bấm + phím tắt P),
 * dùng 100% DỮ KIỆN THẬT của từng ngôn ngữ:
 *  1. Tiếng Trung (ZH · DuoLessonScreen): Pinyin thật từ `content/stage-1/words.json` & `lessons.json`
 *     trên các dạng bài học thường + Nghe thuần (`hidePinyinBeforeAnswer`), khóa cứng `tone-identify`/`tone-pair` (D-07).
 *  2. Tiếng Anh (EN · LangLessonScreen): IPA thật (`/.../`) từ `ENGLISH_COURSE` + `content/en/stage-1/words.json`
 *     trên nhiều dạng bài (`listen-meaning`, `meaning-to-target`, `listen-target`, `match-pairs`, `quick-speak`, `mistakes`).
 *  3. Tiếng Nhật (JA · LangLessonScreen): Romaji & Furigana thật từ `JAPANESE_COURSE` + `content/ja/stage-1/words.json`
 *     trên nhiều dạng bài (`listen-meaning`, `meaning-to-target`, `listen-target`, `match-pairs`, `translate-to-vi`, `quick-speak`, `mistakes`).
 *  4. Kiểm toán cấu trúc toàn bộ nhánh `q.kind` trên `DuoLessonScreen.ts` & `LangLessonScreen.ts` + ca gieo lỗi thử răng cổng.
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ENGLISH_COURSE } from '../data/lang/englishCourse';
import { JAPANESE_COURSE } from '../data/lang/japaneseCourse';
import { startRouter, stopRouter, waitForRouterIdle } from '../router';
import { renderDuoLessonScreen } from '../screens/DuoLessonScreen';
import { renderLangLessonScreen } from '../screens/LangLessonScreen';
import { clearAllDbStores, resetDbHandle } from './db';
import { clearLangHintsPreferenceForTests } from './hintPreferenceStore';
import { saveLangProgress } from './langProgressStore';
import { setJapaneseFuriganaEnabled } from './langSpeech';
import { clearMistakes, recordMistake } from './mistakeBank';
import { saveSettings } from './srsEngine';
import { resetStorageDiagnosticsForTests } from './storageGuard';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

const REPO_ROOT = process.cwd();

interface WiringAuditResult {
  ok: boolean;
  missingBranches: string[];
}

/**
 * Kiểm tĩnh mọi nhánh render `q.kind` của DuoLessonScreen (ZH) và LangLessonScreen (EN/JA):
 * bất kỳ dạng bài nào hiển thị Pinyin/IPA/Romaji mà rớt nối dây `effectiveShowPy` / `effHints` sẽ làm cổng ĐỎ.
 */
export function auditDisplayToggleWiringSource(duoSource: string, langSource: string): WiringAuditResult {
  const missingBranches: string[] = [];

  const duoRenderIdx = duoSource.indexOf("let bodyHtml = '';");
  const duoRender = duoRenderIdx >= 0 ? duoSource.slice(duoRenderIdx) : duoSource;
  const langRenderIdx = langSource.indexOf("let bodyHtml = '';");
  const langRender = langRenderIdx >= 0 ? langSource.slice(langRenderIdx) : langSource;

  const duoRequiredKinds: Array<{ kind: string; viaHelper?: string }> = [
    { kind: 'listen-meaning' },
    { kind: 'meaning-to-hanzi' },
    { kind: 'listen-hanzi' },
    { kind: 'listen-tap', viaHelper: 'renderWordBankBlock(true)' },
    { kind: 'translate-zh-vi' },
    { kind: 'word-bank', viaHelper: 'renderWordBankBlock(true)' },
    { kind: 'match-pairs' },
    { kind: 'radical-build' },
    { kind: 'cloze-blank' },
    { kind: 'stroke-mini' },
    { kind: 'quick-speak' },
  ];

  // Đảm bảo helper renderWordBankBlock nối cứng `effectiveShowPy`
  const wbMatch = duoRender.match(/function renderWordBankBlock\([\s\S]*?\n\s{4}\}/);
  if (!wbMatch || !wbMatch[0].includes('effectiveShowPy')) {
    missingBranches.push('DuoLessonScreen:renderWordBankBlock(effectiveShowPy)');
  }

  for (const { kind, viaHelper } of duoRequiredKinds) {
    const branchRegex = new RegExp(`q\\.kind\\s*===\\s*'${kind}'[\\s\\S]*?(?=\\}\\s*else\\s+if\\s*\\(q\\.kind|function renderWordBankBlock)`);
    const m = duoRender.match(branchRegex);
    if (!m) {
      missingBranches.push(`DuoLessonScreen:${kind}(branch-not-found)`);
      continue;
    }
    const snippet = m[0];
    const hasWiring = viaHelper ? snippet.includes(viaHelper) : snippet.includes('effectiveShowPy');
    if (!hasWiring) {
      missingBranches.push(`DuoLessonScreen:${kind}(missing-effectiveShowPy)`);
    }
  }

  // Đảm bảo tone-identify / tone-pair bị khóa Pinyin trước khi trả lời (D-07)
  if (!duoSource.includes("const isToneQuiz = q.kind === 'tone-identify' || q.kind === 'tone-pair'")) {
    missingBranches.push('DuoLessonScreen:tone-quiz-lock-missing');
  }

  // LangLessonScreen (EN IPA + JA Romaji/Furigana)
  const langRequiredKinds = [
    'listen-meaning',
    'meaning-to-target',
    'listen-target',
    'pattern-cloze',
    'match-pairs',
    'translate-to-vi',
    'quick-speak',
  ];

  for (const kind of langRequiredKinds) {
    const branchRegex = new RegExp(
      `q\\.kind\\s*===\\s*'${kind}'[\\s\\S]*?(?=\\}\\s*else\\s+if\\s*\\(q\\.kind|const boostSec\\s*=)`,
    );
    const m = langRender.match(branchRegex);
    if (!m) {
      missingBranches.push(`LangLessonScreen:${kind}(branch-not-found)`);
      continue;
    }
    if (!m[0].includes('effHints')) {
      missingBranches.push(`LangLessonScreen:${kind}(missing-effHints)`);
    }
  }

  // Kiểm bắt buộc nút gạt hiển thị & phím tắt P cho cả 2 màn hình
  if (!duoSource.includes('data-duo-toggle-py')) {
    missingBranches.push('DuoLessonScreen:missing-toggle-button');
  }
  if (!langSource.includes('data-ls-hints')) {
    missingBranches.push('LangLessonScreen:missing-toggle-button');
  }

  return { ok: missingBranches.length === 0, missingBranches };
}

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

const flush = (ms = 20) => new Promise((r) => setTimeout(r, ms));

function classifyDuoExercise(root: HTMLElement): string {
  if (root.querySelector('[data-tone-py-locked]')) return 'tone-quiz';
  if (root.querySelector('[data-mp-left]')) return 'match-pairs';
  if (root.querySelector('[data-wb-pick], [data-duo-typed]')) {
    return root.textContent?.includes('Dịch sang tiếng Trung')
      ? 'word-bank'
      : root.textContent?.includes('Nghe cả câu')
        ? 'listen-tap'
        : 'translate-zh-vi';
  }
  if (root.querySelector('[data-duo-hw-target]')) return 'stroke-mini';
  if (root.querySelector('[data-duo-speak-done], [data-duo-speak-skip]')) return 'quick-speak';
  if (root.querySelector('[data-duo-opt] .hanzi') && root.querySelector('[data-duo-play]')) return 'listen-hanzi';
  if (root.querySelector('[data-duo-opt] .hanzi')) return 'meaning-to-hanzi-or-cloze';
  if (root.querySelector('[data-duo-opt]') && root.querySelector('[data-duo-play]')) return 'listen-meaning';
  return 'other';
}

function classifyLangExercise(root: HTMLElement): string {
  if (root.querySelector('[data-lmp-l]')) return 'match-pairs';
  if (root.querySelector('[data-lwb-add], [data-ls-typed]')) {
    return root.textContent?.includes('Nghe cả câu')
      ? 'listen-tap'
      : root.textContent?.includes('Dịch sang')
        ? 'translate-to-target'
        : 'translate-to-vi';
  }
  if (root.querySelector('[data-ls-spdone], [data-ls-spskip]')) return 'quick-speak';
  if (root.querySelector('[data-ls-opt]') && root.textContent?.includes('Nghĩa tiếng Việt')) return 'meaning-to-target';
  if (root.querySelector('[data-ls-opt]') && root.textContent?.includes('Nghe kỹ âm thanh mẫu')) return 'listen-target';
  if (root.querySelector('[data-ls-opt]') && root.querySelector('[data-ls-play]')) return 'listen-meaning';
  if (root.querySelector('[data-ls-opt]')) return 'pattern-cloze';
  return 'other';
}

async function advanceDuoQuestion(root: HTMLElement, bumpTime: () => void): Promise<boolean> {
  bumpTime();
  // Match pairs: match sequentially by clicking pairs
  const leftCards = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-mp-left]')).filter((b) => !b.disabled);
  if (leftCards.length > 0) {
    for (const l of leftCards) {
      const id = l.dataset.mpLeft;
      const r = root.querySelector<HTMLButtonElement>(`[data-mp-right="${id}"]`);
      l.click();
      await flush(10);
      r?.click();
      await flush(15);
    }
  } else if (root.querySelector('[data-duo-stroke-skip]')) {
    root.querySelector<HTMLButtonElement>('[data-duo-stroke-skip]')?.click();
    await flush(20);
  } else if (root.querySelector('[data-duo-speak-skip]')) {
    root.querySelector<HTMLButtonElement>('[data-duo-speak-skip]')?.click();
    await flush(20);
  } else if (root.querySelector('[data-wb-pick]')) {
    for (let attempt = 0; attempt < 3 && !document.querySelector('[data-duo-next]'); attempt++) {
      bumpTime();
      const firstTile = root.querySelector<HTMLButtonElement>('[data-wb-pick]');
      firstTile?.click();
      await flush(10);
      root.querySelector<HTMLButtonElement>('[data-wb-check]')?.click();
      await flush(20);
    }
  } else {
    // Prompt-first (YL-124) cho thử lại lần 1 khi chọn sai -> bấm tối đa 4 lượt tới khi feedback-bar hiện [data-duo-next]
    for (let attempt = 0; attempt < 4 && !document.querySelector('[data-duo-next]'); attempt++) {
      bumpTime();
      const opt = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-duo-opt]')).find((b) => !b.disabled);
      if (!opt) break;
      opt.click();
      await flush(20);
    }
  }
  const nextBtn = document.querySelector<HTMLButtonElement>('[data-duo-next]');
  if (nextBtn) {
    nextBtn.click();
    await flush(25);
    return true;
  }
  return false;
}

async function advanceLangQuestion(root: HTMLElement, bumpTime: () => void): Promise<boolean> {
  bumpTime();
  const leftCards = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-lmp-l]')).filter((b) => !b.disabled);
  if (leftCards.length > 0) {
    for (const l of leftCards) {
      const id = l.dataset.lmpL;
      const r = root.querySelector<HTMLButtonElement>(`[data-lmp-r="${id}"]`);
      l.click();
      await flush(10);
      r?.click();
      await flush(15);
    }
  } else if (root.querySelector('[data-ls-spskip]')) {
    root.querySelector<HTMLButtonElement>('[data-ls-spskip]')?.click();
    await flush(20);
  } else if (root.querySelector('[data-lwb-add]')) {
    for (let attempt = 0; attempt < 3 && !document.querySelector('[data-ls-next]'); attempt++) {
      bumpTime();
      root.querySelector<HTMLButtonElement>('[data-lwb-add]')?.click();
      await flush(10);
      root.querySelector<HTMLButtonElement>('[data-lwb-check]')?.click();
      await flush(20);
    }
  } else {
    for (let attempt = 0; attempt < 4 && !document.querySelector('[data-ls-next]'); attempt++) {
      bumpTime();
      const opt = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-ls-opt]')).find((b) => !b.disabled);
      if (!opt) break;
      opt.click();
      await flush(20);
    }
  }
  const nextBtn = document.querySelector<HTMLButtonElement>('[data-ls-next]');
  if (nextBtn) {
    nextBtn.click();
    await flush(25);
    return true;
  }
  return false;
}

describe('Cổng nối dây nút gạt hiển thị 3 ngôn ngữ (ZH Pinyin · EN IPA · JA Romaji/Furigana — Tab K CI Gate)', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    installCleanStorage();
    installDiskFetch();
    clearLangHintsPreferenceForTests();
    clearMistakes();
    setJapaneseFuriganaEnabled(true);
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
    stopRouter();
    document.querySelectorAll('.feedback-bar, .yw-guidebook-modal').forEach((e) => e.remove());
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('1. Tiếng Trung (ZH): nút [data-duo-toggle-py] & phím P bật/tắt Pinyin thật tức thì trên >= 4 dạng bài (kể cả Nghe thuần)', async () => {
    const stage1Words = JSON.parse(
      fs.readFileSync(path.resolve(REPO_ROOT, 'content/stage-1/words.json'), 'utf8'),
    ) as Array<{ id: string; topicId: number; hanzi: string; pinyin: string; meaningVi: string; audio?: string }>;
    const realPinyinSet = new Set(stage1Words.map((w) => w.pinyin.trim().toLowerCase()).filter(Boolean));
    expect(realPinyinSet.size).toBeGreaterThan(100);

    const realNow = Date.now.bind(Date);
    let offset = 0;
    vi.spyOn(Date, 'now').mockImplementation(() => realNow() + offset);
    const bump = () => {
      offset += 2500;
    };

    const verifiedKinds = new Set<string>();

    // Quét 2 bài học thật (topic 1 lesson 1 & lesson 2)
    for (const lessonIndex of [1, 2]) {
      window.location.hash = `#/duo/unit/1/${lessonIndex}?autostart=1`;
      const cleanup = await renderDuoLessonScreen(root, { mode: 'unit', topicId: 1, lessonIndex });
      try {
        for (let step = 0; step < 10; step++) {
          const kind = classifyDuoExercise(root);
          const toggleBtn = root.querySelector<HTMLButtonElement>('[data-duo-toggle-py]');
          if (kind === 'tone-quiz') {
            expect(toggleBtn).toBeNull();
            expect(root.querySelectorAll('.pinyin').length).toBe(0);
          } else if (toggleBtn) {
            // Đảm bảo đang ở trạng thái Bật để đọc Pinyin thật
            if (toggleBtn.textContent?.includes('Tắt')) {
              toggleBtn.click();
            }
            const pyNodesOn = Array.from(root.querySelectorAll<HTMLElement>('.pinyin')).map((el) => el.textContent?.trim() ?? '').filter(Boolean);
            if (pyNodesOn.length > 0) {
              // Tắt bằng nút -> 0 .pinyin ngay tức thì
              root.querySelector<HTMLButtonElement>('[data-duo-toggle-py]')?.click();
              expect(root.querySelector('[data-duo-toggle-py]')?.textContent).toContain('Pinyin: Tắt');
              expect(root.querySelectorAll('.pinyin').length).toBe(0);

              // Bật lại bằng phím tắt P -> .pinyin phục hồi đúng y số lượng & nội dung thật
              document.dispatchEvent(new KeyboardEvent('keydown', { key: 'p', bubbles: true }));
              expect(root.querySelector('[data-duo-toggle-py]')?.textContent).toContain('Pinyin: Bật');
              const pyNodesRestored = Array.from(root.querySelectorAll<HTMLElement>('.pinyin')).map((el) => el.textContent?.trim() ?? '').filter(Boolean);
              expect(pyNodesRestored.length).toBe(pyNodesOn.length);
              expect(pyNodesRestored[0]).toBe(pyNodesOn[0]);
              verifiedKinds.add(kind);
            }
          }
          const moved = await advanceDuoQuestion(root, bump);
          if (!moved || !root.querySelector('.ac-question-stage')) break;
        }
      } finally {
        cleanup();
        document.querySelectorAll('.feedback-bar').forEach((e) => e.remove());
      }
    }

    // Quét thêm chế độ Sửa lỗi sai · Nghe thuần (`hidePinyinBeforeAnswer: true`)
    const withAudio = stage1Words.filter((w) => Boolean(w.audio)).slice(0, 3);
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
    window.location.hash = '#/duo/mistakes';
    const cMist = await renderDuoLessonScreen(root, { mode: 'mistakes' });
    try {
      for (let guard = 0; guard < 6 && !root.textContent?.includes('Nghe thuần'); guard++) {
        await advanceDuoQuestion(root, bump);
      }
      expect(root.textContent).toContain('Nghe thuần');
      expect(root.querySelector('[data-duo-toggle-py]')?.textContent).toContain('Pinyin: Tắt');
      expect(root.querySelectorAll('[data-duo-opt] .pinyin').length).toBe(0);
      root.querySelector<HTMLButtonElement>('[data-duo-toggle-py]')?.click();
      expect(root.querySelector('[data-duo-toggle-py]')?.textContent).toContain('Pinyin: Bật');
      expect(root.querySelectorAll('[data-duo-opt] .pinyin').length).toBeGreaterThanOrEqual(2);
      root.querySelector<HTMLButtonElement>('[data-duo-toggle-py]')?.click();
      expect(root.querySelectorAll('[data-duo-opt] .pinyin').length).toBe(0);
      verifiedKinds.add('listen-hanzi:blind');
    } finally {
      cMist();
    }

    expect(verifiedKinds.size).toBeGreaterThanOrEqual(4);
    expect(verifiedKinds.has('listen-hanzi:blind')).toBe(true);
  }, 20000);

  it('2. Tiếng Anh (EN): nút [data-ls-hints] (IPA) & phím P bật/tắt IPA thật (/.../) tức thì trên >= 3 dạng bài', async () => {
    const enStage1 = JSON.parse(
      fs.readFileSync(path.resolve(REPO_ROOT, 'content/en/stage-1/words.json'), 'utf8'),
    ) as Array<{ phonetic?: string }> | { words?: Array<{ phonetic?: string }> };
    const enExtraWords = Array.isArray(enStage1) ? enStage1 : (enStage1.words ?? []);
    const allRealIpa = new Set<string>([
      ...ENGLISH_COURSE.units.flatMap((u) => u.words.map((w) => w.phonetic?.trim() ?? '')),
      ...enExtraWords.map((w) => w.phonetic?.trim() ?? ''),
    ].filter((p) => p.startsWith('/') && p.endsWith('/') && p.length >= 3));
    expect(allRealIpa.size).toBeGreaterThan(50);

    const realNow = Date.now.bind(Date);
    let offset = 0;
    vi.spyOn(Date, 'now').mockImplementation(() => realNow() + offset);
    const bump = () => {
      offset += 2500;
    };

    const verifiedKinds = new Set<string>();
    const extractRealIpaInStage = (stageText: string): string[] =>
      Array.from(allRealIpa).filter((ipa) => stageText.includes(ipa));

    for (const stepIndex of [1, 2]) {
      window.location.hash = `#/en/lesson/1/${stepIndex}?autostart=1`;
      const cleanup = await renderLangLessonScreen(root, { lang: 'en', mode: 'unit', unitId: 1, stepIndex });
      try {
        for (let step = 0; step < 10; step++) {
          const kind = classifyLangExercise(root);
          const btn = root.querySelector<HTMLButtonElement>('[data-ls-hints]');
          if (btn) {
            expect(btn.textContent).toContain('IPA:');
            if (btn.textContent?.includes('Tắt')) btn.click();

            const stageTextOn = root.querySelector('.ac-question-stage')?.textContent ?? '';
            const realIpasOn = extractRealIpaInStage(stageTextOn);
            if (realIpasOn.length > 0) {
              // Tắt bằng nút -> 100% chuỗi IPA thật biến mất khỏi DOM câu hỏi
              root.querySelector<HTMLButtonElement>('[data-ls-hints]')?.click();
              expect(root.querySelector('[data-ls-hints]')?.textContent).toContain('IPA: Tắt');
              const stageTextOff = root.querySelector('.ac-question-stage')?.textContent ?? '';
              expect(extractRealIpaInStage(stageTextOff)).toEqual([]);

              // Bật lại bằng phím P -> IPA thật hiện lại ngay tức thì
              document.dispatchEvent(new KeyboardEvent('keydown', { key: 'p', bubbles: true }));
              expect(root.querySelector('[data-ls-hints]')?.textContent).toContain('IPA: Bật');
              const stageTextRestored = root.querySelector('.ac-question-stage')?.textContent ?? '';
              expect(extractRealIpaInStage(stageTextRestored)).toEqual(realIpasOn);
              verifiedKinds.add(kind);
            }
          }
          const moved = await advanceLangQuestion(root, bump);
          if (!moved || !root.querySelector('.ac-question-stage')) break;
        }
      } finally {
        cleanup();
        document.querySelectorAll('.feedback-bar').forEach((e) => e.remove());
      }
    }

    // Chế độ Sửa lỗi sai EN dùng từ thật có IPA từ ENGLISH_COURSE Unit 1
    const enSample = ENGLISH_COURSE.units[0].words.filter((w) => w.phonetic?.startsWith('/')).slice(0, 2);
    saveLangProgress('en', {
      completedSteps: ['1-1'],
      legendaryUnits: [],
      claimedChests: [],
      masteredSymbols: [],
      mistakes: enSample.map((w) => ({
        id: w.id,
        unitId: w.unitId,
        text: w.text,
        reading: w.reading ?? w.text,
        phonetic: w.phonetic ?? '',
        meaningVi: w.meaningVi,
        misses: 1,
        lastMissedAt: Date.now(),
      })),
      matchBestScore: 0,
    });
    window.location.hash = '#/en/mistakes';
    const cEnMist = await renderLangLessonScreen(root, { lang: 'en', mode: 'mistakes' });
    try {
      const stageOn = root.querySelector('.ac-question-stage')?.textContent ?? '';
      const ipasOn = extractRealIpaInStage(stageOn);
      expect(ipasOn.length).toBeGreaterThan(0);
      root.querySelector<HTMLButtonElement>('[data-ls-hints]')?.click();
      expect(extractRealIpaInStage(root.querySelector('.ac-question-stage')?.textContent ?? '')).toEqual([]);
      root.querySelector<HTMLButtonElement>('[data-ls-hints]')?.click();
      expect(extractRealIpaInStage(root.querySelector('.ac-question-stage')?.textContent ?? '')).toEqual(ipasOn);
      verifiedKinds.add('mistakes:listen-meaning');
    } finally {
      cEnMist();
    }

    expect(verifiedKinds.size).toBeGreaterThanOrEqual(3);
  }, 20000);

  it('3. Tiếng Nhật (JA): nút [data-ls-hints] (Phiên âm) & phím P bật/tắt Romaji/Furigana thật tức thì trên >= 3 dạng bài', async () => {
    const jaStage1 = JSON.parse(
      fs.readFileSync(path.resolve(REPO_ROOT, 'content/ja/stage-1/words.json'), 'utf8'),
    ) as Array<{ phonetic?: string; reading?: string; text?: string }> | { words?: Array<{ phonetic?: string; reading?: string; text?: string }> };
    const jaExtraWords = Array.isArray(jaStage1) ? jaStage1 : (jaStage1.words ?? []);
    const allRealRomaji = new Set<string>([
      ...JAPANESE_COURSE.units.flatMap((u) => u.words.map((w) => w.phonetic?.trim() ?? '')),
      ...jaExtraWords.map((w) => w.phonetic?.trim() ?? ''),
    ].filter((p) => p.length >= 2 && /[a-z]/i.test(p)));
    expect(allRealRomaji.size).toBeGreaterThan(50);

    const realNow = Date.now.bind(Date);
    let offset = 0;
    vi.spyOn(Date, 'now').mockImplementation(() => realNow() + offset);
    const bump = () => {
      offset += 2500;
    };

    const verifiedKinds = new Set<string>();
    const extractRealRomajiInStage = (stageEl: Element | null): string[] => {
      if (!stageEl) return [];
      // Đọc đúng từng nút lá hiển thị gợi ý trong vùng bài (không khớp chuỗi con trên nhãn tiếng Việt như "Phiên âm")
      const leafTexts = Array.from(stageEl.querySelectorAll<HTMLElement>('.yw-transcript-box div, [data-ls-opt] span, [data-lmp-l] span'))
        .map((el) => el.textContent?.trim() ?? '')
        .filter(Boolean);
      const found: string[] = [];
      for (const leaf of leafTexts) {
        const primary = leaf.split('·')[0]?.trim() ?? '';
        if (allRealRomaji.has(leaf) || allRealRomaji.has(primary)) {
          found.push(primary || leaf);
        }
      }
      return Array.from(new Set(found)).sort();
    };

    for (const stepIndex of [1, 2]) {
      window.location.hash = `#/ja/lesson/1/${stepIndex}?autostart=1`;
      const cleanup = await renderLangLessonScreen(root, { lang: 'ja', mode: 'unit', unitId: 1, stepIndex });
      try {
        for (let step = 0; step < 10; step++) {
          const kind = classifyLangExercise(root);
          const btn = root.querySelector<HTMLButtonElement>('[data-ls-hints]');
          if (btn) {
            expect(btn.textContent).toContain('Phiên âm:');
            if (btn.textContent?.includes('Tắt')) btn.click();

            const stageEl = root.querySelector('.ac-question-stage');
            const romajiOn = extractRealRomajiInStage(stageEl);
            if (romajiOn.length > 0) {
              // Tắt bằng nút -> Romaji thật biến mất khỏi DOM câu hỏi ngay tức thì
              root.querySelector<HTMLButtonElement>('[data-ls-hints]')?.click();
              expect(root.querySelector('[data-ls-hints]')?.textContent).toContain('Phiên âm: Tắt');
              const romajiOff = extractRealRomajiInStage(root.querySelector('.ac-question-stage'));
              expect(romajiOff.length).toBeLessThan(romajiOn.length);
              expect(romajiOff).toEqual([]);

              // Bật lại bằng phím P -> Romaji thật hiện lại y nguyên
              document.dispatchEvent(new KeyboardEvent('keydown', { key: 'p', bubbles: true }));
              expect(root.querySelector('[data-ls-hints]')?.textContent).toContain('Phiên âm: Bật');
              const romajiRestored = extractRealRomajiInStage(root.querySelector('.ac-question-stage'));
              expect(romajiRestored).toEqual(romajiOn);
              verifiedKinds.add(kind);
            }
          }
          const moved = await advanceLangQuestion(root, bump);
          if (!moved || !root.querySelector('.ac-question-stage')) break;
        }
      } finally {
        cleanup();
        document.querySelectorAll('.feedback-bar').forEach((e) => e.remove());
      }
    }

    // Chế độ Sửa lỗi sai JA dùng từ thật có Romaji từ JAPANESE_COURSE Unit 1
    const jaSample = JAPANESE_COURSE.units[0].words.filter((w) => w.phonetic && /[a-z]/i.test(w.phonetic)).slice(0, 2);
    saveLangProgress('ja', {
      completedSteps: ['1-1'],
      legendaryUnits: [],
      claimedChests: [],
      masteredSymbols: [],
      mistakes: jaSample.map((w) => ({
        id: w.id,
        unitId: w.unitId,
        text: w.text,
        reading: w.reading ?? w.text,
        phonetic: w.phonetic ?? '',
        meaningVi: w.meaningVi,
        misses: 1,
        lastMissedAt: Date.now(),
      })),
      matchBestScore: 0,
    });
    window.location.hash = '#/ja/mistakes';
    const cJaMist = await renderLangLessonScreen(root, { lang: 'ja', mode: 'mistakes' });
    try {
      const romOn = extractRealRomajiInStage(root.querySelector('.ac-question-stage'));
      expect(romOn.length).toBeGreaterThan(0);
      root.querySelector<HTMLButtonElement>('[data-ls-hints]')?.click();
      expect(extractRealRomajiInStage(root.querySelector('.ac-question-stage'))).toEqual([]);
      root.querySelector<HTMLButtonElement>('[data-ls-hints]')?.click();
      expect(extractRealRomajiInStage(root.querySelector('.ac-question-stage'))).toEqual(romOn);
      verifiedKinds.add('mistakes:listen-meaning');
    } finally {
      cJaMist();
    }

    expect(verifiedKinds.size).toBeGreaterThanOrEqual(3);
  }, 20000);

  it('4. Kiểm toán cấu trúc 100% nhánh q.kind (ZH + EN + JA) & ca gieo lỗi bắt đứt dây nối ngay lập tức', () => {
    const duoSrc = fs.readFileSync(path.resolve(REPO_ROOT, 'src/screens/DuoLessonScreen.ts'), 'utf8');
    const langSrc = fs.readFileSync(path.resolve(REPO_ROOT, 'src/screens/LangLessonScreen.ts'), 'utf8');

    // Bản production hiện hành phải đạt 100% mọi nhánh
    const liveAudit = auditDisplayToggleWiringSource(duoSrc, langSrc);
    expect(liveAudit).toEqual({ ok: true, missingBranches: [] });

    // Gieo lỗi thử răng: tháo toàn bộ `effectiveShowPy` khỏi nhánh `listen-hanzi` và `effHints` khỏi nhánh `listen-target` trong khối render bodyHtml
    const duoRenderStart = duoSrc.indexOf("let bodyHtml = '';");
    const langRenderStart = langSrc.indexOf("let bodyHtml = '';");
    const brokenDuo =
      duoSrc.slice(0, duoRenderStart) +
      duoSrc.slice(duoRenderStart).replace(
        /(q\.kind === 'listen-hanzi'[\s\S]*?)(?=\}\s*else\s+if\s*\(q\.kind)/,
        (block) => block.replace(/effectiveShowPy/g, 'false /* seeded-unwired */'),
      );
    const brokenLang =
      langSrc.slice(0, langRenderStart) +
      langSrc.slice(langRenderStart).replace(
        /(q\.kind === 'listen-target'[\s\S]*?)(?=\}\s*else\s+if\s*\(q\.kind)/,
        (block) => block.replace(/effHints/g, 'false /* seeded-unwired */'),
      );
    const brokenAudit = auditDisplayToggleWiringSource(brokenDuo, brokenLang);
    expect(brokenAudit.ok).toBe(false);
    expect(brokenAudit.missingBranches).toContain('DuoLessonScreen:listen-hanzi(missing-effectiveShowPy)');
    expect(brokenAudit.missingBranches).toContain('LangLessonScreen:listen-target(missing-effHints)');
  });

  it('5. Lớp lỗi (a): giữ đúng trạng thái nút gạt Tắt ngay cả trong khung PHẢN HỒI sau khi trả lời (ZH Pinyin · EN IPA · JA Romaji)', async () => {
    const realNow = Date.now.bind(Date);
    let offset = 0;
    vi.spyOn(Date, 'now').mockImplementation(() => realNow() + offset);
    const bump = () => {
      offset += 2500;
    };

    const enStage1 = JSON.parse(
      fs.readFileSync(path.resolve(REPO_ROOT, 'content/en/stage-1/words.json'), 'utf8'),
    ) as Array<{ phonetic?: string }> | { words?: Array<{ phonetic?: string }> };
    const enExtraWords = Array.isArray(enStage1) ? enStage1 : (enStage1.words ?? []);
    const allRealIpa = new Set<string>(
      [
        ...ENGLISH_COURSE.units.flatMap((u) => u.words.map((w) => w.phonetic?.trim() ?? '')),
        ...enExtraWords.map((w) => w.phonetic?.trim() ?? ''),
      ].filter((p) => p.startsWith('/') && p.endsWith('/') && p.length >= 3),
    );

    const jaStage1 = JSON.parse(
      fs.readFileSync(path.resolve(REPO_ROOT, 'content/ja/stage-1/words.json'), 'utf8'),
    ) as Array<{ phonetic?: string }> | { words?: Array<{ phonetic?: string }> };
    const jaExtraWords = Array.isArray(jaStage1) ? jaStage1 : (jaStage1.words ?? []);
    const allRealRomaji = new Set<string>(
      [
        ...JAPANESE_COURSE.units.flatMap((u) => u.words.map((w) => w.phonetic?.trim() ?? '')),
        ...jaExtraWords.map((w) => w.phonetic?.trim() ?? ''),
      ].filter((p) => p.length >= 3 && /^[a-z][a-z\s'-]+$/i.test(p)),
    );

    // (a1) ZH: gạt Pinyin Tắt -> trả lời -> .feedback-bar xuất hiện nhưng Pinyin KHÔNG được tự bật lại!
    window.location.hash = '#/duo/unit/1/1?autostart=1';
    const cZh = await renderDuoLessonScreen(root, { mode: 'unit', topicId: 1, lessonIndex: 1 });
    try {
      const pyBtn = root.querySelector<HTMLButtonElement>('[data-duo-toggle-py]');
      expect(pyBtn).not.toBeNull();
      if (pyBtn?.textContent?.includes('Bật')) pyBtn.click();
      expect(root.querySelector('[data-duo-toggle-py]')?.textContent).toContain('Pinyin: Tắt');
      expect(root.querySelectorAll('.pinyin').length).toBe(0);

      for (let attempt = 0; attempt < 4 && !document.querySelector('.feedback-bar'); attempt++) {
        bump();
        const opt = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-duo-opt]')).find((b) => !b.disabled);
        opt?.click();
        await flush(20);
      }
      const fbBar = document.querySelector<HTMLElement>('.feedback-bar');
      expect(fbBar).not.toBeNull();
      expect(root.querySelector('[data-duo-toggle-py]')?.textContent).toContain('Pinyin: Tắt');
      // Nút đang Tắt => Pinyin trên thẻ câu hỏi & khung phản hồi KHÔNG được tự hiện lại
      expect(root.querySelectorAll('.pinyin').length).toBe(0);
      expect(fbBar?.querySelectorAll('.pinyin').length ?? 0).toBe(0);
    } finally {
      cZh();
      document.querySelectorAll('.feedback-bar').forEach((e) => e.remove());
    }

    // (a2) EN: gạt IPA Tắt -> trả lời -> khung phản hồi & câu hỏi KHÔNG được tự bật lại IPA /.../
    window.location.hash = '#/en/lesson/1/1?autostart=1';
    const cEn = await renderLangLessonScreen(root, { lang: 'en', mode: 'unit', unitId: 1, stepIndex: 1 });
    try {
      const ipaBtn = root.querySelector<HTMLButtonElement>('[data-ls-hints]');
      expect(ipaBtn).not.toBeNull();
      if (ipaBtn?.textContent?.includes('Bật')) ipaBtn.click();
      expect(root.querySelector('[data-ls-hints]')?.textContent).toContain('IPA: Tắt');

      for (let attempt = 0; attempt < 4 && !document.querySelector('.feedback-bar'); attempt++) {
        bump();
        const opt = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-ls-opt]')).find((b) => !b.disabled);
        opt?.click();
        await flush(20);
      }
      const fbBar = document.querySelector<HTMLElement>('.feedback-bar');
      expect(fbBar).not.toBeNull();
      expect(root.querySelector('[data-ls-hints]')?.textContent).toContain('IPA: Tắt');
      const stageTxt = root.querySelector('.ac-question-stage')?.textContent ?? '';
      const fbTxt = fbBar?.textContent ?? '';
      expect(Array.from(allRealIpa).filter((ipa) => stageTxt.includes(ipa))).toEqual([]);
      expect(Array.from(allRealIpa).filter((ipa) => fbTxt.includes(ipa))).toEqual([]);
    } finally {
      cEn();
      document.querySelectorAll('.feedback-bar').forEach((e) => e.remove());
    }

    // (a3) JA: gạt Phiên âm Tắt -> trả lời -> khung phản hồi & câu hỏi KHÔNG được tự bật lại Romaji
    window.location.hash = '#/ja/lesson/1/1?autostart=1';
    const cJa = await renderLangLessonScreen(root, { lang: 'ja', mode: 'unit', unitId: 1, stepIndex: 1 });
    try {
      const jaBtn = root.querySelector<HTMLButtonElement>('[data-ls-hints]');
      expect(jaBtn).not.toBeNull();
      if (jaBtn?.textContent?.includes('Bật')) jaBtn.click();
      expect(root.querySelector('[data-ls-hints]')?.textContent).toContain('Phiên âm: Tắt');

      for (let attempt = 0; attempt < 4 && !document.querySelector('.feedback-bar'); attempt++) {
        bump();
        const opt = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-ls-opt]')).find((b) => !b.disabled);
        opt?.click();
        await flush(20);
      }
      const fbBar = document.querySelector<HTMLElement>('.feedback-bar');
      expect(fbBar).not.toBeNull();
      expect(root.querySelector('[data-ls-hints]')?.textContent).toContain('Phiên âm: Tắt');
      const leafTexts = Array.from(
        root.querySelectorAll<HTMLElement>('.ac-question-stage .yw-transcript-box div, .ac-question-stage [data-ls-opt] span'),
      )
        .map((el) => el.textContent?.trim() ?? '')
        .filter(Boolean);
      const leakedRomaji = leafTexts.filter((t) => allRealRomaji.has(t.split('·')[0]?.trim() ?? ''));
      expect(leakedRomaji).toEqual([]);
    } finally {
      cJa();
      document.querySelectorAll('.feedback-bar').forEach((e) => e.remove());
    }
  }, 20000);

  it('6. Lớp lỗi (b): nút khôi phục trên màn hình lỗi ("Về Lộ trình học") bấm được thật và thoát hẳn trạng thái lỗi', async () => {
    // Gieo lỗi tải nội dung thật ở lượt vào bài 1 -> màn hình báo lỗi "Lỗi tải nội dung bài học" kèm nút "Về Lộ trình học"
    let failContentOnce = true;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const rawUrl = typeof input === 'string' ? input : input.toString();
        const urlPath = decodeURIComponent(rawUrl.replace(/^https?:\/\/[^/]+/, '').split('?')[0]).replace(/^\/+/, '');
        if (failContentOnce && urlPath.startsWith('content/')) {
          return new Response('Injected 500 error', { status: 500 });
        }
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

    // Dùng Chủ đề 2 (`#/duo/unit/2/1`) để buộc tải qua mạng `content/stage-1/*.json` (không đi đường chunk Topic 1 đóng sẵn)
    window.location.hash = '#/duo/unit/2/1?autostart=1';
    await startRouter(root);
    await waitForRouterIdle();

    expect(root.textContent).toMatch(/Lỗi tải nội dung|Không tải được màn hình/);
    const recoveryEl = Array.from(root.querySelectorAll<HTMLElement>('a, button')).find((el) =>
      /Về Lộ trình học|Thử tải lại/i.test(el.textContent ?? ''),
    );
    expect(recoveryEl).toBeTruthy();

    // Khôi phục mạng rồi bấm thật vào nút "Về Lộ trình học"
    failContentOnce = false;
    const prevHash = window.location.hash;
    recoveryEl!.click();
    // Trong happy-dom, click <a href="#/..."> không tự đổi location.hash nếu không bị preventDefault -> đồng bộ hash như trình duyệt thật nếu href hợp lệ
    const hrefAttr = recoveryEl!.getAttribute('href');
    if (hrefAttr && hrefAttr.startsWith('#/') && window.location.hash === prevHash && hrefAttr !== prevHash) {
      window.location.hash = hrefAttr;
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    }
    await waitForRouterIdle();

    expect(window.location.hash).toMatch(/^#\/(path|(en|ja)\/path)$/);
    expect(root.textContent).not.toContain('Lỗi tải nội dung bài học');
    expect(root.textContent).not.toContain('Không tải được màn hình');

    // Kiểm thêm ca lỗi ngay khi ĐANG ở đúng `#/path` (bấm lại "Về Lộ trình học" cùng hash không được chết!)
    root.innerHTML = `
      <div class="clay-card">
        <h2>Không tải được màn hình</h2>
        <p>Lỗi giả lập tại #/path</p>
        <a href="#/path" class="btn btn-comm">Về Lộ trình học</a>
      </div>
    `;
    const sameHashBtn = root.querySelector<HTMLAnchorElement>('a[href="#/path"]');
    expect(sameHashBtn).not.toBeNull();
    sameHashBtn!.click();
    await waitForRouterIdle();
    expect(root.textContent).not.toContain('Không tải được màn hình');
    expect(root.textContent).not.toContain('Lỗi giả lập tại #/path');
  }, 20000);

  it('7. Lớp lỗi (c): nút quay lại (✕) phải quay về đúng mục vừa ở, không mặc định cứng về #/path', async () => {
    // Luồng 1 (ZH): đang ở #/review -> mở #/duo/mistakes -> bấm nút quay lại (✕) phải về đúng #/review
    window.location.hash = '#/review';
    await startRouter(root);
    await waitForRouterIdle();
    expect(root.dataset.route).toBe('#/review');

    window.location.hash = '#/duo/mistakes';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await waitForRouterIdle();
    expect(root.dataset.route).toBe('#/duo/mistakes');

    const backBtnZh = root.querySelector<HTMLElement>('a.ac-exit-btn, button.ac-exit-btn, [aria-label="Quay lại"]');
    expect(backBtnZh).not.toBeNull();
    const backHrefZh = backBtnZh!.getAttribute('href');
    if (backHrefZh && backHrefZh.startsWith('#/')) {
      expect(backHrefZh).toBe('#/review');
      window.location.hash = backHrefZh;
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    } else {
      backBtnZh!.click();
    }
    await waitForRouterIdle();
    expect(window.location.hash).toBe('#/review');

    // Luồng 2 (EN): đang ở #/profile -> mở #/en/mistakes -> bấm nút quay lại (✕) phải về đúng #/profile
    window.location.hash = '#/profile';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await waitForRouterIdle();
    expect(root.dataset.route).toBe('#/profile');

    window.location.hash = '#/en/mistakes';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await waitForRouterIdle();
    expect(root.dataset.route).toBe('#/en/mistakes');

    const backBtnEn = root.querySelector<HTMLElement>('a.ac-exit-btn, button.ac-exit-btn, [aria-label="Quay lại"]');
    expect(backBtnEn).not.toBeNull();
    const backHrefEn = backBtnEn!.getAttribute('href');
    if (backHrefEn && backHrefEn.startsWith('#/')) {
      expect(backHrefEn).toBe('#/profile');
      window.location.hash = backHrefEn;
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    } else {
      backBtnEn!.click();
    }
    await waitForRouterIdle();
    expect(window.location.hash).toBe('#/profile');
  }, 20000);
});
