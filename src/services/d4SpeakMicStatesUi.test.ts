// @vitest-environment happy-dom
/**
 * Test DOM thật cho D4 (Gaia Recheck — nút micro bài Đọc to trên cả ZH & EN):
 * Kiểm đủ 3 trạng thái bắt buộc, không bao giờ bấm mà im lặng:
 * 1. Không hỗ trợ (`unsupported`): không có SpeechRecognition & không có mediaDevices -> hiện ngay
 *    `[data-mic-unsupported-notice]` + nút `[data-duo-mic-unavailable]`/`[data-ls-mic-unavailable]` bấm vào báo lý do rõ.
 * 2. Bị từ chối quyền micro (`denied`): `getUserMedia` trả `NotAllowedError` / ASR trả `not-allowed` ->
 *    hiện lý do rõ ràng trong `[data-duo-speak-status]`/`[data-ls-speak-status]` + khung hướng dẫn mở quyền;
 *    bấm Thử lại khi vẫn đang chặn cũng hiện nhắc rõ, không im lặng.
 * 3. Được cấp quyền (`granted`): bấm "Thu âm tự nghe" -> chuyển `[data-mic-state="granted"]`, hiện trạng thái
 *    "Đang thu âm…"; bấm dừng -> hiện "Đã thu xong" + nút "Nghe lại giọng mình".
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderDuoLessonScreen } from '../screens/DuoLessonScreen';
import { renderLangLessonScreen } from '../screens/LangLessonScreen';
import { clearAllDbStores, resetDbHandle } from './db';
import * as recorderMod from './recorder';
import { saveSettings } from './srsEngine';
import { resetStorageDiagnosticsForTests } from './storageGuard';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

const REPO_ROOT = process.cwd();
const flush = (ms = 25) => new Promise((r) => setTimeout(r, ms));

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

async function advanceToQuickSpeakZh(root: HTMLElement, bumpTime: () => void): Promise<void> {
  for (let guard = 0; guard < 18; guard++) {
    if (root.querySelector('[data-mic-state]')) return;
    bumpTime();
    if (root.querySelector('[data-mp-left]')) {
      const ls = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-mp-left]')).filter((b) => !b.disabled);
      for (const l of ls) {
        l.click();
        root.querySelector<HTMLButtonElement>(`[data-mp-right="${l.dataset.mpLeft}"]`)?.click();
        await flush(10);
      }
    } else if (root.querySelector('[data-duo-stroke-skip]')) {
      root.querySelector<HTMLButtonElement>('[data-duo-stroke-skip]')?.click();
      await flush(15);
    } else if (root.querySelector('[data-wb-pick]')) {
      for (let t = 0; t < 3 && !document.querySelector('[data-duo-next]'); t++) {
        bumpTime();
        root.querySelector<HTMLButtonElement>('[data-wb-pick]')?.click();
        root.querySelector<HTMLButtonElement>('[data-wb-check]')?.click();
        await flush(15);
      }
    } else {
      for (let t = 0; t < 4 && !document.querySelector('[data-duo-next]'); t++) {
        bumpTime();
        const opt = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-duo-opt]')).find((b) => !b.disabled);
        opt?.click();
        await flush(15);
      }
    }
    const next = document.querySelector<HTMLButtonElement>('[data-duo-next]');
    if (!next) break;
    next.click();
    await flush(20);
  }
}

async function advanceToQuickSpeakEn(root: HTMLElement, bumpTime: () => void): Promise<void> {
  for (let guard = 0; guard < 18; guard++) {
    if (root.querySelector('[data-mic-state]')) return;
    bumpTime();
    if (root.querySelector('[data-lmp-l]')) {
      const ls = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-lmp-l]')).filter((b) => !b.disabled);
      for (const l of ls) {
        l.click();
        root.querySelector<HTMLButtonElement>(`[data-lmp-r="${l.dataset.lmpL}"]`)?.click();
        await flush(10);
      }
    } else if (root.querySelector('[data-lwb-add]')) {
      for (let t = 0; t < 3 && !document.querySelector('[data-ls-next]'); t++) {
        bumpTime();
        root.querySelector<HTMLButtonElement>('[data-lwb-add]')?.click();
        root.querySelector<HTMLButtonElement>('[data-lwb-check]')?.click();
        await flush(15);
      }
    } else {
      for (let t = 0; t < 4 && !document.querySelector('[data-ls-next]'); t++) {
        bumpTime();
        const opt = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-ls-opt]')).find((b) => !b.disabled);
        opt?.click();
        await flush(15);
      }
    }
    const next = document.querySelector<HTMLButtonElement>('[data-ls-next]');
    if (!next) break;
    next.click();
    await flush(20);
  }
}

describe('D4: Nút micro bài Đọc to — đủ 3 trạng thái không hỗ trợ / bị từ chối / được cấp quyền (Tab B)', () => {
  let root: HTMLElement;
  const origSpeechRec = (window as unknown as Record<string, unknown>).SpeechRecognition;
  const origWebkitSpeechRec = (window as unknown as Record<string, unknown>).webkitSpeechRecognition;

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
      voiceCloudAllowed: true,
      onboardingDone: true,
    });
    document.body.innerHTML = '<div id="app"></div>';
    root = document.getElementById('app') as HTMLElement;
  });

  afterEach(() => {
    document.querySelectorAll('.feedback-bar, .yw-guidebook-modal').forEach((e) => e.remove());
    (window as unknown as Record<string, unknown>).SpeechRecognition = origSpeechRec;
    (window as unknown as Record<string, unknown>).webkitSpeechRecognition = origWebkitSpeechRec;
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('1. Không hỗ trợ (unsupported): hiện lý do rõ ràng ngay & bấm nút Micro không khả dụng không im lặng (ZH & EN)', async () => {
    delete (window as unknown as Record<string, unknown>).SpeechRecognition;
    delete (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    Object.defineProperty(navigator, 'mediaDevices', { value: undefined, configurable: true, writable: true });

    const realNow = Date.now.bind(Date);
    let offset = 0;
    vi.spyOn(Date, 'now').mockImplementation(() => realNow() + offset);
    const bump = () => {
      offset += 2500;
    };

    // ZH
    window.location.hash = '#/duo/unit/1/1?autostart=1';
    const cZh = await renderDuoLessonScreen(root, { mode: 'unit', topicId: 1, lessonIndex: 1 });
    try {
      await advanceToQuickSpeakZh(root, bump);
      expect(root.querySelector<HTMLElement>('[data-mic-state]')?.dataset.micState).toBe('unsupported');
      expect(root.querySelector('[data-mic-unsupported-notice]')?.textContent).toContain('chưa hỗ trợ micro');
      const unavailBtn = root.querySelector<HTMLButtonElement>('[data-duo-mic-unavailable]');
      expect(unavailBtn).not.toBeNull();
      unavailBtn!.click();
      expect(root.querySelector('[data-duo-speak-status]')?.textContent).toContain('chưa hỗ trợ micro');
    } finally {
      cZh();
      document.querySelectorAll('.feedback-bar').forEach((e) => e.remove());
    }

    // EN
    window.location.hash = '#/en/lesson/1/1?autostart=1';
    const cEn = await renderLangLessonScreen(root, { lang: 'en', mode: 'unit', unitId: 1, stepIndex: 1 });
    try {
      await advanceToQuickSpeakEn(root, bump);
      expect(root.querySelector<HTMLElement>('[data-mic-state]')?.dataset.micState).toBe('unsupported');
      expect(root.querySelector('[data-mic-unsupported-notice]')?.textContent).toContain('chưa hỗ trợ micro');
      const unavailBtn = root.querySelector<HTMLButtonElement>('[data-ls-mic-unavailable]');
      expect(unavailBtn).not.toBeNull();
      unavailBtn!.click();
      expect(root.querySelector('[data-ls-speak-status]')?.textContent).toContain('chưa hỗ trợ micro');
    } finally {
      cEn();
    }
  }, 25000);

  it('2. Bị từ chối quyền micro (denied): bấm Thu âm hoặc Thử lại đều hiện lý do rõ + hướng dẫn mở quyền (ZH & EN)', async () => {
    delete (window as unknown as Record<string, unknown>).SpeechRecognition;
    delete (window as unknown as Record<string, unknown>).webkitSpeechRecognition;

    Object.defineProperty(navigator, 'permissions', {
      value: { query: vi.fn().mockResolvedValue({ state: 'denied' }) },
      configurable: true,
      writable: true,
    });

    const deniedRecorder: recorderMod.ShadowRecorder = {
      supported: true,
      lastError: null,
      lastQualityReport: null,
      activePipeline: 'none',
      getLastErrorMessage: () => 'Chưa được cấp quyền micro — bạn mở quyền micro cho trang này trong cài đặt trình duyệt rồi thử lại nhé.',
      start: vi.fn(async () => {
        deniedRecorder.lastError = 'permission-denied';
        return false;
      }),
      stop: vi.fn(async () => null),
      stopWithPcm: vi.fn(async () => ({ url: null, samples: null, sampleRate: 16000, quality: null })),
    };
    vi.spyOn(recorderMod, 'createShadowRecorder').mockImplementation(() => deniedRecorder);

    const realNow = Date.now.bind(Date);
    let offset = 0;
    vi.spyOn(Date, 'now').mockImplementation(() => realNow() + offset);
    const bump = () => {
      offset += 2500;
    };

    // ZH
    window.location.hash = '#/duo/unit/1/1?autostart=1';
    const cZh = await renderDuoLessonScreen(root, { mode: 'unit', topicId: 1, lessonIndex: 1 });
    try {
      await advanceToQuickSpeakZh(root, bump);
      const recBtn = root.querySelector<HTMLButtonElement>('[data-duo-rec]');
      expect(recBtn).not.toBeNull();
      recBtn!.click();
      await flush(40);
      expect(root.querySelector<HTMLElement>('[data-mic-state]')?.dataset.micState).toBe('denied');
      // Cụm E7: Không lặp nguyên văn thông báo micro 2 lần khi hộp hướng dẫn mở quyền đã hiển thị rõ
      expect(
        root.querySelector('[data-mic-permission-guide], [data-duo-speak-status]')?.textContent?.trim().length,
      ).toBeGreaterThan(10);
      expect(root.querySelector('[data-mic-retry]')).not.toBeNull();

      // Bấm Thử lại khi quyền vẫn đang bị chặn -> hiện nhắc rõ, không im lặng
      root.querySelector<HTMLButtonElement>('[data-mic-retry]')!.click();
      await flush(30);
      expect(root.querySelector('[data-duo-speak-status]')?.textContent).toContain('đang chặn quyền micro');
    } finally {
      cZh();
      document.querySelectorAll('.feedback-bar').forEach((e) => e.remove());
    }

    // EN
    window.location.hash = '#/en/lesson/1/1?autostart=1';
    const cEn = await renderLangLessonScreen(root, { lang: 'en', mode: 'unit', unitId: 1, stepIndex: 1 });
    try {
      await advanceToQuickSpeakEn(root, bump);
      const recBtn = root.querySelector<HTMLButtonElement>('[data-ls-rec]');
      expect(recBtn).not.toBeNull();
      recBtn!.click();
      await flush(40);
      expect(root.querySelector<HTMLElement>('[data-mic-state]')?.dataset.micState).toBe('denied');
      expect(
        root.querySelector('[data-mic-permission-guide], [data-ls-speak-status]')?.textContent?.trim().length,
      ).toBeGreaterThan(10);
      expect(root.querySelector('[data-mic-retry]')).not.toBeNull();

      root.querySelector<HTMLButtonElement>('[data-mic-retry]')!.click();
      await flush(30);
      expect(root.querySelector('[data-ls-speak-status]')?.textContent).toContain('đang chặn quyền micro');
    } finally {
      cEn();
    }
  }, 25000);

  it('3. Được cấp quyền (granted): bấm Thu âm ghi thành công, hiện trạng thái Đang thu -> Dừng thu -> Nghe lại giọng mình (ZH & EN)', async () => {
    delete (window as unknown as Record<string, unknown>).SpeechRecognition;
    delete (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    Object.defineProperty(navigator, 'permissions', {
      value: { query: vi.fn().mockResolvedValue({ state: 'granted' }) },
      configurable: true,
      writable: true,
    });

    const fakeRecorder: recorderMod.ShadowRecorder = {
      supported: true,
      lastError: null,
      lastQualityReport: null,
      activePipeline: 'none',
      getLastErrorMessage: () => '',
      start: vi.fn(async () => true),
      stop: vi.fn(async () => 'blob:yubao-test-recording'),
      stopWithPcm: vi.fn(async () => ({
        url: 'blob:yubao-test-recording',
        samples: new Float32Array(160),
        sampleRate: 16000,
        quality: null,
      })),
    };
    vi.spyOn(recorderMod, 'createShadowRecorder').mockImplementation(() => fakeRecorder);

    const realNow = Date.now.bind(Date);
    let offset = 0;
    vi.spyOn(Date, 'now').mockImplementation(() => realNow() + offset);
    const bump = () => {
      offset += 2500;
    };

    // ZH
    window.location.hash = '#/duo/unit/1/1?autostart=1';
    const cZh = await renderDuoLessonScreen(root, { mode: 'unit', topicId: 1, lessonIndex: 1 });
    try {
      await advanceToQuickSpeakZh(root, bump);
      root.querySelector<HTMLButtonElement>('[data-duo-rec]')!.click();
      await flush(30);
      expect(root.querySelector<HTMLElement>('[data-mic-state]')?.dataset.micState).toBe('granted');
      expect(root.querySelector('[data-duo-speak-status]')?.textContent).toContain('Đang thu âm');

      root.querySelector<HTMLButtonElement>('[data-duo-rec]')!.click();
      await flush(30);
      expect(root.querySelector('[data-duo-speak-status]')?.textContent).toContain('Đã thu xong');
      expect(root.querySelector('[data-duo-play-rec]')).not.toBeNull();
    } finally {
      cZh();
      document.querySelectorAll('.feedback-bar').forEach((e) => e.remove());
    }

    // EN
    window.location.hash = '#/en/lesson/1/1?autostart=1';
    const cEn = await renderLangLessonScreen(root, { lang: 'en', mode: 'unit', unitId: 1, stepIndex: 1 });
    try {
      await advanceToQuickSpeakEn(root, bump);
      root.querySelector<HTMLButtonElement>('[data-ls-rec]')!.click();
      await flush(30);
      expect(root.querySelector<HTMLElement>('[data-mic-state]')?.dataset.micState).toBe('granted');
      expect(root.querySelector('[data-ls-speak-status]')?.textContent).toContain('Đang thu âm');

      root.querySelector<HTMLButtonElement>('[data-ls-rec]')!.click();
      await flush(30);
      expect(root.querySelector('[data-ls-speak-status]')?.textContent).toContain('Đã thu xong');
      expect(root.querySelector('[data-ls-playrec]')).not.toBeNull();
    } finally {
      cEn();
    }
  }, 25000);
});
