// @vitest-environment happy-dom
/**
 * Test DOM thật cho D10 (Gaia Recheck):
 * Dòng "Nghĩa:" ở bước đối chiếu Chép chính tả (`RadioScreen` + `ListeningCycle4Step`) PHẢI hiển thị nghĩa tiếng Việt thật,
 * tuyệt đối không lặp chuỗi tiếng Trung + Pinyin từ `explainVi` trên toàn bộ 28 bài chép chính tả Stage 1–4.
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  extractDictationExercisesFromLessons,
  renderRadioScreen,
  resolveDictationMeaningAndPinyin,
} from '../screens/RadioScreen';
import type { LessonItem, WordItem } from '../types/curriculum';
import { audioService } from './audioPlayer';
import { clearAllDbStores, resetDbHandle } from './db';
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

describe('D10: Dòng "Nghĩa:" chép chính tả hiển thị nghĩa tiếng Việt thật, không lặp Hán tự (Tab B)', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    installCleanStorage();
    installDiskFetch();
    await clearAllDbStores();
    await saveSettings({
      activeLang: 'zh',
      ageBand: 'adult',
      startingLevel: 1,
      onboardingDone: true,
    });
    document.body.innerHTML = '<div id="app"></div>';
    root = document.getElementById('app') as HTMLElement;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('1. Quét 100% bài chép chính tả Stage 1–4: meaningVi có nghĩa Việt thật và 0 Hán tự lặp', () => {
    let checked = 0;
    const cumulativeMap = new Map<string, WordItem>();
    for (const stage of [1, 2, 3, 4]) {
      const lessons = JSON.parse(
        fs.readFileSync(path.resolve(REPO_ROOT, `content/stage-${stage}/lessons.json`), 'utf8'),
      ) as LessonItem[];
      const words = JSON.parse(
        fs.readFileSync(path.resolve(REPO_ROOT, `content/stage-${stage}/words.json`), 'utf8'),
      ) as WordItem[];
      for (const w of words) {
        if (!cumulativeMap.has(w.hanzi)) cumulativeMap.set(w.hanzi, w);
      }
      for (const ex of extractDictationExercisesFromLessons(lessons)) {
        const meta = resolveDictationMeaningAndPinyin(ex, cumulativeMap);
        expect(meta.meaningVi, `stage ${stage} ${ex.id} missing Vietnamese meaning`).toBeTruthy();
        expect(meta.meaningVi, `stage ${stage} ${ex.id} meaningVi leaked Hanzi`).not.toMatch(/[\u4e00-\u9fff]/);
        expect(meta.readingOrPinyin, `stage ${stage} ${ex.id} missing Pinyin`).toBeTruthy();
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThanOrEqual(28);
  });

  it('2. DOM thật (#/radio/1?mode=dictation): mở Bước 3 đối chiếu -> dòng "Nghĩa:" hiện tiếng Việt, tách riêng dòng Pinyin', async () => {
    vi.spyOn(audioService, 'playDetailed').mockResolvedValue({ ok: true, reason: 'none', retried: false });

    window.location.hash = '#/radio/1?mode=dictation';
    const cleanup = await renderRadioScreen(root, 1);
    try {
      // Bước 1: bấm Nghe chuẩn -> mở Bước 2
      root.querySelector<HTMLButtonElement>('[data-lc-play-1x]')?.click();
      await new Promise((r) => setTimeout(r, 30));
      root.querySelector<HTMLButtonElement>('[data-lc-goto-dictation]')?.click();

      // Bước 2: gõ đáp án và nộp -> mở Bước 3 đối chiếu
      const input = root.querySelector<HTMLTextAreaElement>('[data-lc-dictation-input]');
      expect(input).not.toBeNull();
      input!.value = 'nihaozaoshanghao';
      input!.dispatchEvent(new Event('input', { bubbles: true }));
      root.querySelector<HTMLButtonElement>('[data-lc-submit-dictation]')?.click();

      // Bước 3: dòng "Nghĩa:" chỉ chứa tiếng Việt, 0 Hán tự lặp; Pinyin nằm riêng tại [data-lc-reading]
      const meaningEl = root.querySelector<HTMLElement>('[data-lc-meaning-vi]');
      const readingEl = root.querySelector<HTMLElement>('[data-lc-reading]');
      expect(meaningEl).not.toBeNull();
      expect(meaningEl?.textContent).toContain('Nghĩa:');
      expect(meaningEl?.textContent).not.toMatch(/[\u4e00-\u9fff]/);
      expect(meaningEl?.textContent?.toLowerCase()).toContain('chào');
      expect(readingEl?.textContent).toContain('nǐ');
    } finally {
      cleanup();
    }
  }, 20000);
});
