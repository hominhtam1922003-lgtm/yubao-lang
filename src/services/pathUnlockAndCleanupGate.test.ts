// @vitest-environment happy-dom
/**
 * Cổng khoá cho đợt nâng cấp màn Lộ trình học (`#/path`, `#/en/path`, `#/ja/path`):
 * 1. Mở khoá chọn lại ngay tại màn lộ trình: đổi ngôn ngữ (Hoa/Anh/Nhật), nhóm tuổi và lộ trình,
 *    bền bỉ qua tải lại (reload) và KHÔNG làm mất tiến độ đã học.
 * 2. Dọn sạch nhãn nội bộ khỏi giao diện người học trên màn lộ trình
 *    (0 `"Tiến độ nội bộ"`, 0 `"CHƯA KIỂM CHỨNG"`, 0 `"Kiểm tra nội bộ"`, 0 `"Đã kiểm chứng nội bộ"`).
 * 3. Cột phải gom gọn tối đa 2 khối chính (`[data-rail-block] <= 2`), không trùng lặp thông tin.
 * 4. Thống nhất số phút phiên theo nhóm tuổi tại MỌI nơi hiển thị (1 nguồn sự thật `getEffectiveSessionLimitMinutes`):
 *    đổi từ `7-11` (kể cả đang lưu `15p`) sang `4-6` phải đồng loạt hiện `8p` ở sidebar, header lộ trình và trong bài học.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startRouter, stopRouter, waitForRouterIdle } from '../router';
import { getEffectiveSessionLimitMinutes } from './ageBandPolicy';
import { clearAllDbStores, resetDbHandle } from './db';
import { loadLangProgress, markLangStepDone } from './langProgressStore';
import { markDuoNodeCompleted } from './mistakeBank';
import { ensureProgress, ensureSettings, recordStudyActivity, saveSettings } from './srsEngine';
import { resetStorageDiagnosticsForTests } from './storageGuard';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

const REPO_ROOT = process.cwd();
const flush = (ms = 30) => new Promise((r) => setTimeout(r, ms));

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

describe('Màn Lộ trình học: mở khoá đổi tại chỗ, dọn nhãn nội bộ, gom 2 khối cột phải & thống nhất phút phiên', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    installCleanStorage();
    installDiskFetch();
    await clearAllDbStores();
    document.body.innerHTML = '<div id="app"></div>';
    root = document.getElementById('app') as HTMLElement;
    await saveSettings({
      activeLang: 'zh',
      ageBand: 'adult',
      track: 'co-ban',
      startingLevel: 1,
      onboardingDone: true,
      onboardingVersion: 3,
    });
  });

  afterEach(async () => {
    stopRouter();
    await waitForRouterIdle();
    document.querySelectorAll('.feedback-bar, .yw-guidebook-modal').forEach((el) => el.remove());
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('1. Đổi ngôn ngữ ngay trên màn lộ trình (Hoa -> Anh -> Nhật -> Hoa) ăn bền qua reload và giữ nguyên 100% tiến độ', async () => {
    // Gieo tiến độ thật trên cả ZH & EN trước khi đổi ngôn ngữ
    await recordStudyActivity({ xpEarned: 40, source: 'lesson', completedLessonId: 'co-ban:t1:l1', activityKey: 'test:zh:l1' });
    markDuoNodeCompleted('co-ban:t1:l1');
    markLangStepDone('en', 'u1:s1');

    window.location.hash = '#/path';
    await startRouter(root);
    await waitForRouterIdle();

    // Bấm đổi sang Tiếng Anh ngay trên thanh điều khiển màn lộ trình
    const enBtn = root.querySelector<HTMLButtonElement>('[data-path-switch-lang="en"]');
    expect(enBtn).not.toBeNull();
    enBtn!.click();
    await flush(60);
    await waitForRouterIdle();

    expect(window.location.hash).toBe('#/en/path');
    expect((await ensureSettings()).activeLang).toBe('en');
    expect(root.querySelector('[data-active-lang="en"]')).not.toBeNull();

    // Mô phỏng tải lại trang từ gốc `#/` -> phải giữ nguyên Tiếng Anh, KHÔNG bật về Tiếng Trung!
    stopRouter();
    window.location.hash = '#/';
    await startRouter(root);
    await waitForRouterIdle();
    expect(window.location.hash).toBe('#/en/path');
    expect((await ensureSettings()).activeLang).toBe('en');

    // Tiếp tục đổi sang Tiếng Nhật ngay trên `#/en/path`
    const jaBtn = root.querySelector<HTMLButtonElement>('[data-path-switch-lang="ja"]');
    expect(jaBtn).not.toBeNull();
    jaBtn!.click();
    await flush(60);
    await waitForRouterIdle();
    expect(window.location.hash).toBe('#/ja/path');
    expect((await ensureSettings()).activeLang).toBe('ja');

    // Tiến độ ZH và EN vẫn còn nguyên 100%
    const prog = await ensureProgress();
    expect(prog.xp).toBeGreaterThanOrEqual(40);
    expect(prog.completedLessons).toContain('co-ban:t1:l1');
    expect(loadLangProgress('en').completedSteps).toContain('u1:s1');
  }, 20000);

  it('2. Dọn sạch nhãn nội bộ khỏi màn lộ trình & gom cột phải còn đúng 2 khối chính', async () => {
    window.location.hash = '#/path';
    await startRouter(root);
    await waitForRouterIdle();

    const text = root.textContent ?? '';
    expect(text).not.toMatch(/Tiến độ nội bộ/i);
    expect(text).not.toMatch(/CHƯA KIỂM CHỨNG/i);
    expect(text).not.toMatch(/Kiểm tra nội bộ/i);
    expect(text).not.toMatch(/Đã kiểm chứng nội bộ/i);
    expect(text).not.toMatch(/4 kỹ năng nội bộ/i);
    // Không còn nhắc SĐT trong thẻ mời đăng nhập
    expect(text).not.toContain('SĐT hoặc Email');

    // Cột trạng thái v21 tinh gọn còn đúng 1 dải trạng thái tối giản (`[data-rail-block]`)
    const railBlocks = root.querySelectorAll('.ac-rail [data-rail-block]');
    expect(railBlocks.length).toBeLessThanOrEqual(2);
    expect(railBlocks.length).toBeGreaterThanOrEqual(1);
  }, 15000);

  it('3. Thống nhất số phút phiên theo nhóm tuổi (1 nguồn sự thật): đổi 7–11 (15p) -> 4–6 ăn ngay 8p ở MỌI nơi và vào bài hiện 8p', async () => {
    // Gieo trạng thái từng ở 7-11 với sessionLimitMinutes = 15 (tái hiện đúng lỗi lệch 15p vs 8p trên live!)
    await saveSettings({
      activeLang: 'zh',
      ageBand: '7-11',
      sessionLimitMinutes: 15,
      onboardingDone: true,
      onboardingVersion: 3,
    });

    window.location.hash = '#/path';
    await startRouter(root);
    await waitForRouterIdle();
    expect(root.querySelector('[data-path-band-meta]')?.textContent).toContain('15p');
    expect(root.querySelector('[data-shell-age-badge]')?.textContent).toContain('15p');

    // Bấm đổi nhóm tuổi sang 4–6 ngay tại màn lộ trình -> phải qua Cổng phụ huynh rồi mới đổi sang 4–6 (8p)
    const band46Btn = root.querySelector<HTMLButtonElement>('[data-path-switch-age="4-6"]');
    expect(band46Btn).not.toBeNull();
    band46Btn!.click();
    await flush(30);
    const pgQ1 = document.querySelector<HTMLElement>('[data-pg-question]');
    expect(pgQ1).not.toBeNull();
    const pgIn1 = document.querySelector<HTMLInputElement>('[data-pg-input]')!;
    pgIn1.value = pgQ1!.dataset.pgExpected ?? '';
    document.querySelector<HTMLFormElement>('[data-pg-form]')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    for (let w = 0; w < 25; w++) {
      await flush(40);
      await waitForRouterIdle();
      if (root.querySelector('[data-path-band-meta]')?.textContent?.includes('8p')) break;
    }

    const s46 = await ensureSettings();
    expect(s46.ageBand).toBe('4-6');
    expect(getEffectiveSessionLimitMinutes(s46)).toBe(8);
    expect(root.querySelector('[data-path-band-meta]')?.textContent).toContain('8p');
    expect(root.querySelector('[data-path-band-meta]')?.textContent).not.toContain('15p');
    expect(root.querySelector('[data-shell-age-badge]')?.textContent).toContain('8p');
    expect(root.querySelector('[data-shell-age-badge]')?.textContent).not.toContain('15p');

    // Vào thẳng bài học -> thanh phiên trong bài cũng hiển thị đúng 8p (khớp 100% với màn lộ trình)
    window.location.hash = '#/duo/unit/1/1';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await waitForRouterIdle();
    await flush(40);
    root.querySelector<HTMLButtonElement>('[data-start-after-grammar]')?.click();
    await flush(30);
    expect(root.querySelector('[data-session-limit-chip]')?.textContent).toContain('8p');

    // Đổi ngược sang Người lớn ngay tại màn lộ trình (qua Cổng phụ huynh) -> mở lại đủ 3 lộ trình & 30p
    window.location.hash = '#/path';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await waitForRouterIdle();
    root.querySelector<HTMLButtonElement>('[data-path-switch-age="adult"]')?.click();
    await flush(30);
    const pgQ2 = document.querySelector<HTMLElement>('[data-pg-question]');
    expect(pgQ2).not.toBeNull();
    const pgIn2 = document.querySelector<HTMLInputElement>('[data-pg-input]')!;
    pgIn2.value = pgQ2!.dataset.pgExpected ?? '';
    document.querySelector<HTMLFormElement>('[data-pg-form]')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    for (let w = 0; w < 25; w++) {
      await flush(40);
      await waitForRouterIdle();
      if (root.querySelector('[data-path-band-meta]')?.textContent?.includes('8p')) break;
    }

    expect(root.querySelector('[data-switch-track="bct"]')).not.toBeNull();
    expect(root.querySelector('[data-switch-track="nang-cao"]')).not.toBeNull();
    expect(root.querySelector('[data-path-band-meta]')?.textContent).toContain('30p');
  }, 25000);

  it('4. Bấm nút Hoa (sidebar & trên lộ trình) đi thẳng vào #/path giữ nguyên tuổi/hồ sơ ngay cả khi thiếu onboardingVersion hoặc từng chưa đánh dấu onboardingDone; người mới tinh vẫn mở Onboarding', async () => {
    // Ca A: Đang học Tiếng Anh (7–11, 15p, Bé Minh) nhưng onboardingVersion thiếu / legacy
    await saveSettings({
      activeLang: 'en',
      ageBand: '7-11',
      learnerName: 'Bé Minh',
      sessionLimitMinutes: 15,
      onboardingDone: true,
      onboardingVersion: undefined,
    });
    window.location.hash = '#/en/path';
    await startRouter(root);
    await waitForRouterIdle();

    // Bấm "Hoa" từ sidebar
    const sidebarZh = root.querySelector<HTMLAnchorElement>('[data-school-lang="zh"]');
    expect(sidebarZh).not.toBeNull();
    sidebarZh!.click();
    await flush(60);
    await waitForRouterIdle();

    expect(window.location.hash).toBe('#/path');
    expect(root.querySelector('[data-ob-screen]')).toBeNull();
    expect(root.querySelector('[data-active-lang="zh"]')).not.toBeNull();
    const afterSidebar = await ensureSettings();
    expect(afterSidebar.ageBand).toBe('7-11');
    expect(afterSidebar.learnerName).toBe('Bé Minh');
    expect(getEffectiveSessionLimitMinutes(afterSidebar)).toBe(15);

    // Ca B: Sang #/en/path rồi đặt onboardingDone: false nhưng vẫn có ageBand: '7-11' -> bấm nút "Hoa" trên thanh lộ trình vẫn vào thẳng #/path giữ nguyên tuổi & hồ sơ
    window.location.hash = '#/en/path';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await waitForRouterIdle();
    await saveSettings({ activeLang: 'en', ageBand: '7-11', learnerName: 'Bé Minh', onboardingDone: false });

    const pathZhBtn = root.querySelector<HTMLButtonElement>('[data-path-switch-lang="zh"]');
    expect(pathZhBtn).not.toBeNull();
    pathZhBtn!.click();
    await flush(60);
    await waitForRouterIdle();

    expect(window.location.hash).toBe('#/path');
    expect(root.querySelector('[data-ob-screen]')).toBeNull();
    expect(root.querySelector('[data-active-lang="zh"]')).not.toBeNull();
    const afterPathSwitch = await ensureSettings();
    expect(afterPathSwitch.ageBand).toBe('7-11');
    expect(afterPathSwitch.learnerName).toBe('Bé Minh');
    expect(afterPathSwitch.onboardingDone).toBe(true);

    // Ca C: Người dùng mới tinh chưa chọn tuổi & chưa có hồ sơ -> vào `#/` vẫn hiện màn Onboarding bình thường
    stopRouter();
    installCleanStorage();
    await clearAllDbStores();
    window.location.hash = '#/';
    await startRouter(root);
    await waitForRouterIdle();
    expect(root.querySelector('[data-ob-screen="1"]')).not.toBeNull();
  }, 20000);
});
