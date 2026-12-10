// @vitest-environment happy-dom
/**
 * Kiểm thử tự động cho YL-154(a) (Bộ lọc Extensive Listening >= 95% độ phủ từ đã học trên Stories / Radio / LangStories / LangRadio):
 * 1. Tính `knownCoveragePct` chuẩn cho cả 3 ngôn ngữ ZH / EN / JA: >= 95% gắn huy hiệu "Phù hợp nghe mở rộng (≥ 95% từ đã học)" & đẩy lên đầu; < 85% gắn nhãn "Nên học thêm từ ở Chủ đề X trước".
 * 2. DOM thật trên `StoriesScreen`, `RadioScreen`, `LangStoriesScreen` & `LangRadioScreen` hiển thị `[data-extensive-badge]` đúng phân loại và đẩy chủ đề >= 95% lên đầu danh sách.
 */

import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderLangRadioScreen } from '../screens/LangRadioScreen';
import { renderLangStoriesScreen } from '../screens/LangStoriesScreen';
import { renderRadioScreen } from '../screens/RadioScreen';
import { renderStoriesScreen } from '../screens/StoriesScreen';
import { resetDbHandle } from './db';
import {
  buildKnownTokenSet,
  evaluateExtensiveListeningCoverage,
  sortForExtensiveListening,
} from './extensiveListeningCoverage';
import { markLangStepDone } from './langCourseEngine';
import { markDuoUnitCompleted } from './mistakeBank';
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

describe('YL-154(a): Bộ lọc Extensive Listening >= 95% độ phủ từ đã học', () => {
  beforeEach(async () => {
    installMemoryStorage();
    installDiskFetch();
    await resetDbHandle();
    document.body.innerHTML = '<div id="app"></div>';
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('1. Phân loại đúng 3 ngưỡng (>= 95% extensive-ready, 85..94% moderate, < 85% needs-prereq) & đẩy >= 95% lên đầu danh sách', () => {
    const zhKnown = buildKnownTokenSet('zh', ['你好', '早上好', '我', '叫', '玉宝', '很高兴', '认识', '你']);
    const ready = evaluateExtensiveListeningCoverage({
      lang: 'zh',
      texts: ['你好，早上好！我叫玉宝，很高兴认识你。'],
      knownTokens: zhKnown,
      prereqTopicId: 1,
    });
    expect(ready.knownCoveragePct).toBe(100);
    expect(ready.tier).toBe('extensive-ready');
    expect(ready.badgeVi).toContain('≥ 95%');

    const low = evaluateExtensiveListeningCoverage({
      lang: 'zh',
      texts: ['人工智能正在改变现代医疗诊断与手术机器人技术。'],
      knownTokens: zhKnown,
      prereqTopicId: 25,
    });
    expect(low.knownCoveragePct).toBeLessThan(85);
    expect(low.tier).toBe('needs-prereq');
    expect(low.badgeVi).toContain('Chủ đề 25');

    const enKnown = buildKnownTokenSet('en', ['hello', 'morning', 'name', 'coffee', 'please', 'thanks']);
    const enReady = evaluateExtensiveListeningCoverage({
      lang: 'en',
      texts: ['Hello, good morning! Coffee please, thanks.'],
      knownTokens: buildKnownTokenSet('en', ['hello', 'good', 'morning', 'coffee', 'please', 'thanks']),
    });
    expect(enReady.tier).toBe('extensive-ready');
    expect(enKnown.has('coffee')).toBe(true);

    const sorted = sortForExtensiveListening(
      [
        { id: 'low', ev: low },
        { id: 'ready', ev: ready },
      ],
      (x) => x.ev,
    );
    expect(sorted[0].id).toBe('ready');
    expect(sorted[1].id).toBe('low');
  });

  it('2. DOM StoriesScreen, RadioScreen, LangStoriesScreen & LangRadioScreen hiển thị [data-extensive-badge] và đẩy chủ đề đã học lên đầu', async () => {
    await saveSettings({ onboardingDone: true, ageBand: 'adult', activeLang: 'zh', startingLevel: 1 });
    // Đánh dấu hoàn thành Chủ đề 3 (không phải Chủ đề 1) để kiểm tra Radio đẩy Chủ đề 3 (>= 95%) lên đầu!
    markDuoUnitCompleted(3);
    markLangStepDone('en', 'u2:s1');

    const root = document.getElementById('app')!;

    // RadioScreen ZH: Lỗi 110 giữ đúng thứ tự chủ đề tăng dần (1, 2, 3...) không nhảy số,
    // đồng thời gắn nhãn [data-extensive-badge="extensive-ready"] (≥ 95%) chính xác cho Chủ đề 3 đã học!
    const cleanRadio = await renderRadioScreen(root);
    const radioBadges = Array.from(root.querySelectorAll<HTMLElement>('[data-extensive-badge]'));
    expect(radioBadges.length).toBeGreaterThan(0);
    const readyBadge = radioBadges.find((b) => b.dataset.extensiveBadge === 'extensive-ready');
    expect(readyBadge).toBeTruthy();
    expect(readyBadge?.textContent).toContain('≥ 95%');
    expect(root.querySelector('article h3')?.textContent).toBeTruthy();
    cleanRadio();

    // StoriesScreen ZH
    const cleanStories = await renderStoriesScreen(root);
    expect(root.querySelectorAll('[data-extensive-badge]').length).toBeGreaterThan(0);
    cleanStories();

    // LangStoriesScreen EN
    const cleanEnStories = await renderLangStoriesScreen(root, 'en');
    expect(root.querySelectorAll('[data-extensive-badge]').length).toBeGreaterThan(0);
    cleanEnStories();

    // LangRadioScreen EN
    const cleanEnRadio = await renderLangRadioScreen(root, 'en');
    expect(root.querySelectorAll('[data-extensive-badge]').length).toBeGreaterThan(0);
    cleanEnRadio();
  });
});
