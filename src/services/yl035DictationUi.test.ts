// @vitest-environment happy-dom
/**
 * Kiểm thử tự động cho YL-035 (28 bài tập `dictation` thật trong `content/stage-{1..4}/lessons.json` render & chấm qua Vòng nghe 4 bước):
 * 1. Đọc trực tiếp cả 4 tệp `content/stage-{1..4}/lessons.json` -> xác nhận trích đủ 28/28 bài `dictation` có `audio`, `audioText`, `answer`.
 * 2. Với 28/28 bài thật: gắn vào `mountListeningCycle4Step` -> Bước 1 (nghe mù) & Bước 2 (chép chính tả) có 0 ký tự transcript trong DOM; nộp đáp án Pinyin hoặc Hán tự đều chấm đúng ở Bước 3; chỉ mở nút hoàn thành sau khi nghe lại 1,0× ở Bước 4.
 * 3. Nhóm trẻ em (`ageBand: '7-11'`): Bước 2 hiện thẻ chạm `[data-lc-tile]` thay vì bắt gõ phím.
 * 4. `RadioScreen` với `#/radio/1?mode=dictation` render thẳng bài chép chính tả thật `ng1-6` từ đĩa.
 */

import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountListeningCycle4Step } from '../components/ListeningCycle4Step';
import { extractDictationExercisesFromLessons, renderRadioScreen } from '../screens/RadioScreen';
import type { LessonItem } from '../types/curriculum';
import { resetDbHandle } from './db';
import { saveSettings } from './srsEngine';

const REPO_ROOT = path.resolve(process.cwd());

function installMemoryStorage(): void {
  const store = new Map<string, string>();
  const mockStorage = {
    get length() {
      return store.size;
    },
    key(i: number) {
      return Array.from(store.keys())[i] ?? null;
    },
    getItem(k: string) {
      return store.has(k) ? store.get(k)! : null;
    },
    setItem(k: string, v: string) {
      store.set(String(k), String(v));
    },
    removeItem(k: string) {
      store.delete(String(k));
    },
    clear() {
      store.clear();
    },
  };
  Object.defineProperty(window, 'localStorage', { value: mockStorage, configurable: true });
  Object.defineProperty(globalThis, 'localStorage', { value: mockStorage, configurable: true });
}

function installDiskFetch(): void {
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

describe('YL-035: 28/28 bài dictation thật trong content/stage-{1..4}/lessons.json render & chấm 4 bước', () => {
  beforeEach(async () => {
    installMemoryStorage();
    await resetDbHandle();
    document.body.innerHTML = '<div id="app"></div>';
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('1. Trích đủ 28/28 bài dictation thật từ đĩa; tất cả đều qua trọn vòng nghe 4 bước (ẩn transcript ở B1–B2, chấm đúng Pinyin & Hán tự ở B3, khoá B4 tới khi nghe lại 1,0×)', async () => {
    const allDictations = [];
    for (let s = 1; s <= 4; s++) {
      const lessons = JSON.parse(
        fs.readFileSync(path.join(REPO_ROOT, 'content', `stage-${s}`, 'lessons.json'), 'utf8'),
      ) as LessonItem[];
      allDictations.push(...extractDictationExercisesFromLessons(lessons));
    }
    expect(allDictations.length).toBe(28);

    const host = document.getElementById('app')!;
    let completedCount = 0;

    for (let i = 0; i < allDictations.length; i++) {
      const ex = allDictations[i];
      const expected = ex.audioText ?? ex.tiles?.join('') ?? ex.answer;
      expect(ex.audio).toBeTruthy();
      expect(expected.length).toBeGreaterThan(0);

      let resultOk = false;
      const dispose = mountListeningCycle4Step(host, {
        lang: 'zh',
        audio: ex.audio,
        audioSlow: ex.audioSlow,
        expectedTarget: expected,
        acceptedPinyinAnswer: ex.answer,
        tiles: ex.tiles,
        promptVi: ex.promptVi,
        meaningVi: ex.explainVi,
        ageBand: 'adult',
        onPlayAudio: async () => true,
        onComplete: (summary) => {
          resultOk = summary.ok;
          completedCount += 1;
        },
      });

      // Bước 1 (blind): 0 transcript trong DOM
      expect(host.querySelector('[data-lc-transcript-panel]')).toBeNull();
      expect(host.textContent).not.toContain(expected);
      expect(host.querySelector<HTMLButtonElement>('[data-lc-goto-dictation]')!.disabled).toBe(true);

      // Nghe 1 lượt mù -> mở Bước 2
      host.querySelector<HTMLButtonElement>('[data-lc-play-1x]')!.click();
      await new Promise((r) => setTimeout(r, 0));
      host.querySelector<HTMLButtonElement>('[data-lc-goto-dictation]')!.click();

      // Bước 2 (dictation): vẫn 0 transcript trong DOM cho người lớn
      expect(host.querySelector('[data-lc-transcript-panel]')).toBeNull();
      expect(host.textContent).not.toContain(expected);

      // Luân phiên nộp bằng Pinyin (bài chẵn) và Hán tự (bài lẻ)
      const inp = host.querySelector<HTMLTextAreaElement>('[data-lc-dictation-input]')!;
      inp.value = i % 2 === 0 ? ex.answer : expected;
      inp.dispatchEvent(new Event('input'));
      host.querySelector<HTMLButtonElement>('[data-lc-submit-dictation]')!.click();

      // Bước 3/4: mở bản chép lời đối chiếu + khoá nút Hoàn thành tới khi nghe lại 1,0×
      expect(host.querySelector('[data-lc-transcript-panel]')).not.toBeNull();
      expect(host.querySelector('[data-lc-expected-text]')?.textContent).toContain(expected);
      expect(host.querySelector<HTMLButtonElement>('[data-lc-continue]')!.disabled).toBe(true);

      host.querySelector<HTMLButtonElement>('[data-lc-replay-1x]')!.click();
      await new Promise((r) => setTimeout(r, 0));
      const contBtn = host.querySelector<HTMLButtonElement>('[data-lc-continue]')!;
      expect(contBtn.disabled).toBe(false);
      contBtn.click();

      expect(resultOk).toBe(true);
      dispose();
    }

    expect(completedCount).toBe(28);
  });

  it('2. Nhóm trẻ em (7-11) dùng thẻ chạm [data-lc-tile] ở Bước 2 & RadioScreen mở thẳng #/radio/1?mode=dictation', async () => {
    installDiskFetch();
    await saveSettings({ onboardingDone: true, ageBand: '7-11', activeLang: 'zh' });
    window.location.hash = '#/radio/1?mode=dictation';

    const root = document.getElementById('app')!;
    const cleanup = await renderRadioScreen(root, 1);

    expect(root.querySelector('[data-rd-dictation-stage="ng1-6"]')).not.toBeNull();
    expect(root.querySelector('[data-listening-cycle-4step="blind"]')).not.toBeNull();
    expect(root.querySelector('[data-lc-transcript-panel]')).toBeNull();

    cleanup();

    // Kiểm tra trực tiếp chế độ chọn thẻ của nhóm trẻ 7-11 ở Bước 2
    const host = document.createElement('div');
    const dispose = mountListeningCycle4Step(host, {
      lang: 'zh',
      expectedTarget: '你好，早上好',
      acceptedPinyinAnswer: 'nihaozaoshanghao',
      tiles: ['你好', '早上好'],
      ageBand: '7-11',
      onPlayAudio: async () => true,
    });
    host.querySelector<HTMLButtonElement>('[data-lc-play-1x]')!.click();
    await new Promise((r) => setTimeout(r, 0));
    host.querySelector<HTMLButtonElement>('[data-lc-goto-dictation]')!.click();

    const tiles = host.querySelectorAll<HTMLButtonElement>('[data-lc-tile]');
    expect(tiles.length).toBe(2);
    expect(host.querySelector('[data-lc-dictation-input]')).toBeNull();
    tiles[0].click();
    host.querySelectorAll<HTMLButtonElement>('[data-lc-tile]')[1].click();
    expect(host.querySelector('[data-lc-tile-output]')?.textContent).toBe('你好早上好');
    dispose();
  });
});
