// @vitest-environment happy-dom
/**
 * Bộ kiểm thử tự động cho DT2-003 (Giới hạn phiên theo band + màn hình nghỉ rõ ràng, không phạt, không mất tiến độ):
 * 1. Giới hạn phiên mặc định tăng theo nhóm tuổi: 4-6 ngắn nhất (8p) < 7-11 (15p) < 12+ (25p) < adult (30p).
 * 2. Khi học tới mốc giới hạn phiên -> tự động vào màn hình nghỉ ngơi rõ ràng, LƯU TRỌN tiến độ XP/streak đã học,
 *    KHÔNG trừ streak, KHÔNG trừ Ngọc, KHÔNG hiện cơ chế phạt.
 * 3. Đổi giới hạn thời gian mềm (`sessionLimitMinutes` của phụ huynh) -> phiên học kế tiếp dừng đúng theo mốc mới.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startRouter, stopRouter, waitForRouterIdle } from '../router';
import { getEffectiveSessionLimitMinutes } from './ageBandPolicy';
import { clearAllDbStores, resetDbHandle } from './db';
import { createStudySessionTracker, setSessionClockForTests } from './sessionTimerService';
import { ensureProgress, recordStudyActivity, saveSettings } from './srsEngine';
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

describe('DT2-003: Điểm dừng phiên theo band + màn hình nghỉ không phạt, bảo toàn tiến độ', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    setSessionClockForTests(null);
    installCleanStorage();
    installDiskFetch();
    await clearAllDbStores();
    document.body.innerHTML = '<div id="app"></div>';
    root = document.getElementById('app') as HTMLElement;
  });

  afterEach(() => {
    stopRouter();
    setSessionClockForTests(null);
    document.querySelectorAll('.feedback-bar, .yw-guidebook-modal').forEach((el) => el.remove());
    vi.restoreAllMocks();
  });

  it('giới hạn phiên mặc định tăng đúng thứ tự band (4-6 ngắn nhất = 8p) và tôn trọng giới hạn mềm phụ huynh đặt', () => {
    const l46 = getEffectiveSessionLimitMinutes({ ageBand: '4-6' });
    const l711 = getEffectiveSessionLimitMinutes({ ageBand: '7-11' });
    const l12 = getEffectiveSessionLimitMinutes({ ageBand: '12+' });
    const lAdult = getEffectiveSessionLimitMinutes({ ageBand: 'adult' });

    expect(l46).toBe(8);
    expect(l46).toBeLessThan(l711);
    expect(l711).toBeLessThan(l12);
    expect(l12).toBeLessThan(lAdult);

    // Phụ huynh đặt mốc mềm 12 phút -> tracker dùng đúng 12 phút
    let now = 1_000_000;
    setSessionClockForTests(() => now);
    const tracker = createStudySessionTracker({ ageBand: '7-11', sessionLimitMinutes: 12 });
    expect(tracker.limitMinutes).toBe(12);
    now += 11 * 60_000;
    expect(tracker.hasReachedLimit()).toBe(false);
    now += 60_000;
    expect(tracker.hasReachedLimit()).toBe(true);
  });

  it('học tới mốc 8 phút của band 4–6 -> tự vào màn hình nghỉ rõ ràng, lưu tiến độ, không trừ streak hay Ngọc', async () => {
    let now = 2_000_000;
    setSessionClockForTests(() => now);

    await saveSettings({
      activeLang: 'zh',
      ageBand: '4-6',
      startingLevel: 1,
      onboardingDone: true,
      onboardingVersion: 3,
    });
    // Seed tiến độ ban đầu để kiểm chứng không bị trừ streak hay Ngọc
    await recordStudyActivity({ xpEarned: 30, source: 'lesson', activityKey: 'seed:dt2003' });
    const before = await ensureProgress();

    window.location.hash = '#/duo/unit/1/1';
    await startRouter(root);
    await waitForRouterIdle();
    await flush(30);

    root.querySelector<HTMLButtonElement>('[data-start-after-grammar]')?.click();
    await flush(30);
    expect(root.querySelector('[data-session-limit-chip]')?.textContent).toContain('8p');

    // Làm xong 1 câu (tương thích cả chế độ phản hồi 2 nấc YL-005) trước khi chạm mốc 8 phút
    for (let tries = 0; tries < 4 && !document.querySelector('[data-duo-next]'); tries++) {
      const enabledOpt = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-duo-opt]')).find((b) => !b.disabled);
      expect(enabledOpt).not.toBeUndefined();
      enabledOpt?.click();
      await flush(20);
    }

    // Tua đồng hồ phiên lên 8 phút 5 giây -> bấm Tiếp theo -> phải vào màn hình nghỉ
    now += 8 * 60_000 + 5_000;
    document.querySelector<HTMLButtonElement>('[data-duo-next]')?.click();
    await flush(60);

    const restScreen = root.querySelector<HTMLElement>('[data-session-rest-screen]');
    expect(restScreen).not.toBeNull();
    expect(restScreen?.dataset.restBand).toBe('4-6');
    expect(restScreen?.dataset.restLimit).toBe('8');
    expect(root.querySelector('[data-rest-no-penalty-note]')?.textContent).toContain('Không phạt');
    // Band 4-6 không hiện nút kéo dài học thêm (tôn trọng giới hạn nghỉ)
    expect(root.querySelector('[data-rest-extend-5]')).toBeNull();

    // Kiểm tra dữ kiện lưu bền: XP tăng hoặc giữ nguyên, streak & Ngọc KHÔNG hề giảm
    const after = await ensureProgress();
    expect(after.xp).toBeGreaterThanOrEqual(before.xp);
    expect(after.streak).toBeGreaterThanOrEqual(before.streak);
    expect(after.gems).toBeGreaterThanOrEqual(before.gems);
  }, 20000);

  it('đổi giới hạn mềm phụ huynh (vd 5 phút) áp dụng ngay cho phiên EN kế tiếp', async () => {
    let now = 5_000_000;
    setSessionClockForTests(() => now);

    await saveSettings({
      activeLang: 'en',
      ageBand: '7-11',
      sessionLimitMinutes: 5,
      startingLevel: 1,
      onboardingDone: true,
      onboardingVersion: 3,
    });

    window.location.hash = '#/en/lesson/1/1';
    await startRouter(root);
    await waitForRouterIdle();
    for (let i = 0; i < 120 && !root.querySelector('[data-lang-start]'); i++) {
      await flush(25);
    }

    root.querySelector<HTMLButtonElement>('[data-lang-start]')?.click();
    for (let i = 0; i < 80 && !root.querySelector('[data-session-limit-chip]'); i++) {
      await flush(25);
    }
    expect(root.querySelector('[data-session-limit-chip]')?.textContent).toContain('5p');

    for (let tries = 0; tries < 4 && !document.querySelector('[data-ls-next]'); tries++) {
      const enabledOpt = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-ls-opt]')).find((b) => !b.disabled);
      enabledOpt?.click();
      await flush(20);
    }

    // Sau 5 phút -> dừng đúng mốc 5 phút do phụ huynh đặt (không phải mặc định 15 phút)
    now += 5 * 60_000;
    document.querySelector<HTMLButtonElement>('[data-ls-next]')?.click();
    await flush(60);

    const restScreen = root.querySelector<HTMLElement>('[data-session-rest-screen]');
    expect(restScreen).not.toBeNull();
    expect(restScreen?.dataset.restLimit).toBe('5');
  }, 15000);
});
