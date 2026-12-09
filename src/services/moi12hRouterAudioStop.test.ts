// @vitest-environment happy-dom
/**
 * Test DOM thật cho MỚI-12H (BANG-UU-TIEN.md P1 Tab B):
 * 1. Mỗi lần chuyển màn hình qua `router.ts`, dừng triệt để `audioService.stop()`, `speechSynthesis.cancel()`,
 *    và mọi thẻ `<audio>` đang phát để tuyệt đối không lẫn tiếng sang màn mới.
 * 2. Rời màn bài học (`#/duo/unit/1/1?autostart=1`) sang màn khác trước khi hẹn giờ tự phát 180–200ms nổ:
 *    0 lần phát audio trễ bị rò sang màn mới.
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startRouter, stopRouter, waitForRouterIdle } from '../router';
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

describe('MỚI-12H: Router dừng triệt để audio & speechSynthesis khi chuyển màn hình (Tab B)', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    stopRouter();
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
    stopRouter();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('1. Chuyển màn hình luôn gọi audioService.stop(), speechSynthesis.cancel() và tạm dừng mọi thẻ <audio> rời', async () => {
    const cancelSpy = vi.fn();
    Object.defineProperty(window, 'speechSynthesis', {
      value: { cancel: cancelSpy, speak: vi.fn(), getVoices: () => [] },
      configurable: true,
      writable: true,
    });
    const audioStopSpy = vi.spyOn(audioService, 'stop');

    window.location.hash = '#/path';
    await startRouter(root);
    await waitForRouterIdle();

    // Gắn 1 thẻ <audio> rời giả lập đang phát ở màn cũ
    const strayAudio = document.createElement('audio');
    const pauseSpy = vi.spyOn(strayAudio, 'pause').mockImplementation(() => {});
    document.body.appendChild(strayAudio);

    audioStopSpy.mockClear();
    cancelSpy.mockClear();

    window.location.hash = '#/en/path';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await waitForRouterIdle();

    expect(audioStopSpy).toHaveBeenCalled();
    expect(cancelSpy).toHaveBeenCalled();
    expect(pauseSpy).toHaveBeenCalled();
    strayAudio.remove();
  }, 20000);

  it('2. Rời nhanh khỏi bài học sang lộ trình khác: 0 âm thanh hẹn giờ trễ (180–200ms) phát sau khi đã đổi màn', async () => {
    const playSpy = vi.spyOn(audioService, 'play').mockResolvedValue(true);
    const playDetailedSpy = vi.spyOn(audioService, 'playDetailed').mockResolvedValue({
      ok: true,
      reason: 'none',
      retried: false,
    });

    window.location.hash = '#/duo/unit/1/1?autostart=1';
    await startRouter(root);
    await waitForRouterIdle();

    // Lập tức rời sang #/profile rồi xoá bộ đếm -> chờ 320ms vượt quá mọi timer 180–200ms
    window.location.hash = '#/profile';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await waitForRouterIdle();
    playSpy.mockClear();
    playDetailedSpy.mockClear();

    await new Promise((r) => setTimeout(r, 320));
    expect(playSpy).not.toHaveBeenCalled();
    expect(playDetailedSpy).not.toHaveBeenCalled();
  }, 20000);
});
