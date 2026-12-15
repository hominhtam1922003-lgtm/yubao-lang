// @vitest-environment happy-dom
/**
 * Cổng khoá Cụm L — Chống phá dữ liệu không xác nhận (71, 82, 101, 73):
 * - (71) "Đặt lại IRT" trên ProfileScreen bật hộp xác nhận `[data-confirm-modal="reset-irt"]` thay vì xoá ngay 3 ngôn ngữ.
 * - (82) Đang làm đề thi tổng hợp trên MockTestScreen, bấm nút X `[data-focus-exit]` bật hộp xác nhận `[data-exit-lesson-confirm]`.
 * - (101) "Bỏ qua Chặng 0" trên Path / Foundation bật hộp xác nhận `[data-confirm-modal="skip-f0"]`; sau khi bỏ qua nhãn hiện
 *         "ÔN TỰ DO" nhất quán với "Đã bỏ qua · Mở tự do để ôn lại".
 * - (73) Đổi Giản/Phồn ngay khi đang làm bài Luyện ghép bộ (`assemble`) trên HanziLabScreen re-render tại chỗ, KHÔNG văng khỏi bài hay mất tiến trình.
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../utils/safeConfetti', () => ({ safeConfetti: () => {} }));
import { renderFoundationLessonScreen } from '../screens/FoundationLessonScreen';
import { renderHanziLabScreen } from '../screens/HanziLabScreen';
import { renderLearningPathScreen } from '../screens/LearningPathScreen';
import { renderMockTestScreen } from '../screens/MockTestScreen';
import { renderProfileScreen } from '../screens/ProfileScreen';
import { getHanziScriptMode, setHanziScriptMode } from '../utils/hanziScript';
import { clearAllDbStores, resetDbHandle } from './db';
import { isFoundationSkipped } from './foundationProgress';
import { clearLangLocalData } from './langProgressStore';
import { saveSettings } from './srsEngine';
import { getLangBrainState, recordBrainAttempt, resetBrainStoreForTests } from './yubaoBrain';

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

describe('Surface Cluster L Gate — Destructive Action Confirmation & In-Place Script Toggle (71, 82, 101, 73)', () => {
  beforeEach(async () => {
    installDiskFetch();
    const ls = createMemoryStorage();
    vi.stubGlobal('localStorage', ls);
    Object.defineProperty(window, 'localStorage', { value: ls, configurable: true, writable: true });
    clearLangLocalData();
    resetBrainStoreForTests();
    setHanziScriptMode('simplified');
    resetDbHandle();
    await clearAllDbStores();
    document.body.innerHTML = '<div id="app"></div>';
    await saveSettings({
      learnerName: 'Minh',
      activeLang: 'zh',
      ageBand: 'adult',
      onboardingDone: true,
      onboardingVersion: 3,
      startingLevel: 1,
    });
  });

  afterEach(() => {
    document.querySelectorAll('[data-confirm-modal], [data-exit-lesson-confirm]').forEach((el) => el.remove());
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('(71) Reset IRT button requires confirmation before resetting all 3 languages', async () => {
    recordBrainAttempt({ lang: 'zh', questionKind: 'listen-meaning', ok: true, responseMs: 1800 });
    expect(getLangBrainState('zh').attempts).toBeGreaterThan(0);

    const root = document.getElementById('app')!;
    window.location.hash = '#/profile';
    const cleanup = await renderProfileScreen(root);
    try {
      const passParentGate = () => {
        const pgModal = document.querySelector<HTMLElement>('[data-parent-gate-modal]');
        expect(pgModal).not.toBeNull();
        const expected = pgModal!.querySelector<HTMLElement>('[data-pg-question]')!.dataset.pgExpected!;
        pgModal!.querySelector<HTMLInputElement>('[data-pg-input]')!.value = expected;
        pgModal!.querySelector<HTMLFormElement>('[data-pg-form]')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      };
      root.querySelector<HTMLButtonElement>('[data-pr-reset-brain]')!.click();
      // Wave 15 (#6): Must pass Parent Gate first, then show confirmation modal and NOT reset yet
      passParentGate();
      const modal = document.querySelector('[data-confirm-modal="reset-irt"]');
      expect(modal).not.toBeNull();
      expect(getLangBrainState('zh').attempts).toBeGreaterThan(0);

      // Cancel preserves IRT state
      modal!.querySelector<HTMLButtonElement>('[data-confirm-cancel]')!.click();
      expect(document.querySelector('[data-confirm-modal="reset-irt"]')).toBeNull();
      expect(getLangBrainState('zh').attempts).toBeGreaterThan(0);

      // Confirm resets IRT
      root.querySelector<HTMLButtonElement>('[data-pr-reset-brain]')!.click();
      passParentGate();
      document.querySelector<HTMLButtonElement>('[data-confirm-modal="reset-irt"] [data-confirm-ok]')!.click();
      expect(getLangBrainState('zh').attempts).toBe(0);
    } finally {
      cleanup();
    }
  });

  it('(82) Clicking X during active MockTestScreen exam asks for confirmation before exiting', async () => {
    const root = document.getElementById('app')!;
    window.location.hash = '#/en/mock-test';
    const cleanup = await renderMockTestScreen(root, 'en');
    try {
      root.querySelector<HTMLButtonElement>('[data-mt-start]')!.click();
      await vi.waitFor(() => expect(root.querySelector('[data-mt-next], [data-mt-submit]')).not.toBeNull(), {
        timeout: 2000,
      });

      const exitBtn = root.querySelector<HTMLAnchorElement>('[data-focus-exit]')!;
      exitBtn.click();
      const confirmModal = document.querySelector('[data-exit-lesson-confirm]');
      expect(confirmModal).not.toBeNull();
      // Staying keeps the exam intact
      confirmModal!.querySelector<HTMLButtonElement>('[data-exit-stay]')!.click();
      expect(root.querySelector('[data-mt-next], [data-mt-submit]')).not.toBeNull();
    } finally {
      cleanup();
    }
  });

  it('(101) Skip Stage 0 asks confirmation on Path & FoundationLesson, and displays consistent "ÔN TỰ DO" badge after skip', async () => {
    const root = document.getElementById('app')!;
    // 1. Inside FoundationLessonScreen
    const cF0 = await renderFoundationLessonScreen(root, 'zh', 1);
    try {
      root.querySelector<HTMLButtonElement>('[data-f0-skip]')!.click();
      expect(document.querySelector('[data-confirm-modal="skip-f0"]')).not.toBeNull();
      expect(isFoundationSkipped('zh')).toBe(false);
      document.querySelector<HTMLButtonElement>('[data-confirm-modal="skip-f0"] [data-confirm-cancel]')!.click();
      expect(isFoundationSkipped('zh')).toBe(false);
    } finally {
      cF0();
    }

    // 2. On LearningPathScreen
    window.location.hash = '#/path';
    const cPath = await renderLearningPathScreen(root);
    try {
      root.querySelector<HTMLButtonElement>('[data-zh-skip-f0]')!.click();
      const modal = document.querySelector('[data-confirm-modal="skip-f0"]');
      expect(modal).not.toBeNull();
      expect(isFoundationSkipped('zh')).toBe(false);
      modal!.querySelector<HTMLButtonElement>('[data-confirm-ok]')!.click();
      expect(isFoundationSkipped('zh')).toBe(true);
      expect(root.textContent).toContain('Mở tự do để ôn lại');
      expect(root.textContent).toContain('ÔN TỰ DO');
    } finally {
      cPath();
    }
  });

  it('(73) Toggling Simplified/Traditional mid-quiz in HanziLabScreen assemble tab preserves quiz progress in place', async () => {
    const root = document.getElementById('app')!;
    window.location.hash = '#/hanzi-lab';
    const cleanup = await renderHanziLabScreen(root);
    try {
      // Switch to Luyện ghép bộ (`assemble`) tab & start quiz
      root.querySelector<HTMLButtonElement>('[data-hl-tab="assemble"]')!.click();
      const startBtn = root.querySelector<HTMLButtonElement>('[data-hl-start-asm]');
      if (startBtn) startBtn.click();
      const beforeChoices = root.querySelectorAll('[data-hl-asm-pick]').length;
      expect(beforeChoices).toBeGreaterThan(0);

      // Toggle Giản/Phồn mid-quiz via script event -> must NOT kick out of assemble quiz!
      expect(getHanziScriptMode()).toBe('simplified');
      const { setHanziScriptMode } = await import('../utils/hanziScript');
      setHanziScriptMode('traditional');
      window.dispatchEvent(new CustomEvent('yubao-hanzi-script-changed', { cancelable: true, detail: { mode: 'traditional' } }));
      expect(getHanziScriptMode()).toBe('traditional');
      expect(root.querySelectorAll('[data-hl-asm-pick]').length).toBeGreaterThan(0);
    } finally {
      cleanup();
    }
  });
});
