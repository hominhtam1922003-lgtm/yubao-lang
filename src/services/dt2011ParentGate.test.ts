// @vitest-environment happy-dom
/**
 * Bộ kiểm thử tự động cho DT2-011 (Parent Gate cho cài đặt nhạy cảm + trang "Dành cho phụ huynh"):
 * 1. Mở cài đặt nhạy cảm (đổi nhóm tuổi, bật/tắt gửi giọng nói, xoá toàn bộ dữ liệu) khi chưa qua Cổng phụ huynh:
 *    BỊ CHẶN 100%, nhập sai đáp án phép toán bị từ chối và KHÔNG làm thay đổi dữ liệu.
 * 2. Giải đúng phép toán trên Cổng phụ huynh mới mở khoá thao tác.
 * 3. Trang "Dành cho phụ huynh" (#/for-parents) có đủ 3 phần bắt buộc:
 *    (a) Ứng dụng dạy gì, (b) Dữ liệu của con đi đâu (gồm công bố luồng giọng qua Apple/Google), (c) Cách xuất/xoá dữ liệu.
 * 4. Thao tác xoá toàn bộ dữ liệu từ trang "Dành cho phụ huynh" đi qua cổng và thực thi được đến hết.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  closeParentGateModal,
  generateParentGateChallenge,
  resetParentGateSession,
  verifyParentGateAnswer,
} from '../components/ParentGateModal';
import { startRouter, stopRouter, waitForRouterIdle } from '../router';
import { clearAllDbStores, resetDbHandle } from './db';
import { ensureProgress, ensureSettings, recordStudyActivity, saveSettings } from './srsEngine';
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

function submitParentGateAnswer(answer: string) {
  const input = document.querySelector<HTMLInputElement>('[data-pg-input]');
  const form = document.querySelector<HTMLFormElement>('[data-pg-form]');
  if (!input || !form) throw new Error('Parent gate modal is not open');
  input.value = answer;
  form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
}

describe('DT2-011: Cổng phụ huynh chặn cài đặt nhạy cảm + Trang "Dành cho phụ huynh"', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    resetParentGateSession();
    closeParentGateModal();
    installCleanStorage();
    installDiskFetch();
    await clearAllDbStores();
    document.body.innerHTML = '<div id="app"></div>';
    root = document.getElementById('app') as HTMLElement;
    await saveSettings({
      activeLang: 'zh',
      ageBand: '4-6',
      voiceCloudAllowed: false,
      onboardingDone: true,
      onboardingVersion: 3,
    });
  });

  afterEach(() => {
    stopRouter();
    closeParentGateModal();
    resetParentGateSession();
    document.querySelectorAll('.feedback-bar, .yw-guidebook-modal').forEach((el) => el.remove());
    vi.restoreAllMocks();
  });

  it('xác minh phép toán cổng phụ huynh từ chối đáp án sai/chữ và chấp nhận đáp án đúng', () => {
    const c = generateParentGateChallenge(0);
    expect(verifyParentGateAnswer(c, '')).toBe(false);
    expect(verifyParentGateAnswer(c, 'abc')).toBe(false);
    expect(verifyParentGateAnswer(c, String(c.expectedAnswer + 1))).toBe(false);
    expect(verifyParentGateAnswer(c, String(c.expectedAnswer))).toBe(true);
  });

  it('chặn 100% cài đặt nhạy cảm trên ProfileScreen (đổi band, bật gửi giọng, xoá tiến độ) khi chưa qua cổng', async () => {
    await recordStudyActivity({ xpEarned: 80, source: 'lesson', activityKey: 'seed:dt2011:profile' });

    window.location.hash = '#/profile';
    await startRouter(root);
    await waitForRouterIdle();

    // 1. Bấm đổi nhóm tuổi 4-6 -> adult: PHẢI mở Parent Gate, chưa đổi ngay
    root.querySelector<HTMLButtonElement>('[data-pr-age-band="adult"]')?.click();
    await flush();
    expect(document.querySelector('[data-parent-gate-modal]')).not.toBeNull();
    expect((await ensureSettings()).ageBand).toBe('4-6');

    // Nhập sai đáp án -> báo lỗi và VẪN CHẶN
    submitParentGateAnswer('999');
    await flush();
    expect(document.querySelector('[data-pg-error]')).not.toBeNull();
    expect((await ensureSettings()).ageBand).toBe('4-6');

    // Đóng cổng -> vẫn là 4-6
    document.querySelector<HTMLButtonElement>('[data-pg-close]')?.click();
    await flush();
    expect((await ensureSettings()).ageBand).toBe('4-6');

    // 2. Bấm bật gửi giọng Web Speech -> PHẢI mở Parent Gate, chưa bật
    root.querySelector<HTMLButtonElement>('[data-pr-toggle-voice-cloud]')?.click();
    await flush();
    expect(document.querySelector('[data-parent-gate-modal]')).not.toBeNull();
    expect((await ensureSettings()).voiceCloudAllowed).toBe(false);

    // Giải đúng phép toán -> công tắc mới đổi sang true
    const expected1 = document.querySelector<HTMLElement>('[data-pg-question]')?.dataset.pgExpected ?? '';
    submitParentGateAnswer(expected1);
    await flush(40);
    expect((await ensureSettings()).voiceCloudAllowed).toBe(true);

    // 3. Bấm Xoá toàn bộ tiến độ -> LUÔN bắt giải cổng mới (requireFresh: true)
    root.querySelector<HTMLButtonElement>('[data-pr-reset-all]')?.click();
    await flush();
    expect(document.querySelector('[data-parent-gate-modal]')).not.toBeNull();
    // Chưa giải -> XP vẫn nguyên 80
    expect((await ensureProgress()).xp).toBeGreaterThanOrEqual(80);
    document.querySelector<HTMLButtonElement>('[data-pg-close]')?.click();
    await flush();
    expect((await ensureProgress()).xp).toBeGreaterThanOrEqual(80);
  }, 15000);

  it('trang "Dành cho phụ huynh" (#/for-parents) có đủ 3 phần bắt buộc và xoá dữ liệu thực thi được đến hết qua cổng', async () => {
    await recordStudyActivity({ xpEarned: 120, source: 'lesson', activityKey: 'seed:dt2011:forparents' });
    expect((await ensureProgress()).xp).toBeGreaterThanOrEqual(120);

    window.location.hash = '#/for-parents';
    await startRouter(root);
    await waitForRouterIdle();

    // Đủ 3 phần bắt buộc: dạy gì · dữ liệu đi đâu (gồm Apple/Google) · cách xuất/xoá
    const teachSec = root.querySelector('[data-fp-section="what-we-teach"]');
    const privacySec = root.querySelector('[data-fp-section="data-privacy"]');
    const deleteSec = root.querySelector('[data-fp-section="export-delete"]');
    expect(teachSec).not.toBeNull();
    expect(privacySec).not.toBeNull();
    expect(deleteSec).not.toBeNull();
    expect(privacySec?.textContent).toContain('Apple');
    expect(privacySec?.textContent).toContain('Google');
    expect(privacySec?.textContent).toContain('chấm đọc tự động');

    // Bấm Xoá toàn bộ dữ liệu của con -> mở Parent Gate (chưa xoá trước khi giải)
    root.querySelector<HTMLButtonElement>('[data-fp-delete-all]')?.click();
    await flush();
    expect(document.querySelector('[data-parent-gate-modal]')).not.toBeNull();
    expect((await ensureProgress()).xp).toBeGreaterThanOrEqual(120);

    // Giải đúng phép toán -> xoá sạch dữ liệu và báo hoàn tất
    const expected = document.querySelector<HTMLElement>('[data-pg-question]')?.dataset.pgExpected ?? '';
    submitParentGateAnswer(expected);
    await flush(80);

    expect((await ensureProgress()).xp).toBe(0);
    expect(root.querySelector('[data-fp-status]')?.textContent).toContain('Đã xoá sạch toàn bộ dữ liệu');
  }, 15000);
});
