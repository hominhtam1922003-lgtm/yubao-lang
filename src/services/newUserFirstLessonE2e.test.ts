// @vitest-environment happy-dom
/**
 * Rà E2E DOM toàn bộ luồng người mới như người dùng thật trên cây mới nhất (Tab B):
 * 1. Mở lần đầu (`#/`) -> Màn 1 Onboarding (chặn Enter nếu chưa chọn tuổi) -> kiểm tra Màn 2 tuỳ chọn & quay lại.
 * 2. Người lớn học Tiếng Trung (ZH `adult`): cold start `#/` -> chọn tuổi -> Vào Bài 1 ngay ->
 *    tương tác trả lời TRỌN toàn bộ các câu hỏi thật trong Bài 1 -> màn Tổng kết -> ghi XP/tiến độ -> về `#/path` (0 rò rỉ `.feedback-bar`).
 * 3. Trẻ 4–6 tuổi học Tiếng Trung (ZH `4-6`): cold start `#/` -> chọn `4-6` -> Vào Bài 1 ngay ->
 *    xác nhận 0 gõ chữ / 0 vẽ nét ở mọi câu -> chơi trọn tới màn Tổng kết.
 * 4. Người mới Tiếng Anh (`en`, `adult`) & Tiếng Nhật (`ja`, `7-11`): cold start `#/` -> chọn tuổi + ngôn ngữ ->
 *    Vào Bài 1 ngay (0 kẹt intro) -> chơi trọn Bài 1 tới màn Tổng kết -> về lộ trình (0 rò rỉ `.feedback-bar`).
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startRouter, stopRouter, waitForRouterIdle } from '../router';
import { clearAllDbStores, getDb, resetDbHandle } from './db';
import { ensureProgress, ensureSettings, getAllCards } from './srsEngine';
import { resetStorageDiagnosticsForTests } from './storageGuard';
import { getTrustedNowMs, resetTrustedClockForTests } from './trustedClock';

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

const flush = (ms = 20) => new Promise((r) => setTimeout(r, ms));

async function waitFor(pred: () => boolean, timeoutMs = 4000): Promise<boolean> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (pred()) return true;
    await flush(15);
  }
  return pred();
}

async function navigateHash(hash: string) {
  window.location.hash = hash;
  window.dispatchEvent(new HashChangeEvent('hashchange'));
  await waitForRouterIdle();
  await flush(25);
}

/**
 * Tương tác 1 câu hỏi bất kỳ trên `DuoLessonScreen` (ZH) như người dùng thật cho tới khi hiện `.feedback-bar`
 * rồi bấm `[data-duo-next]`, lặp tối đa `maxSteps` câu cho tới màn hình tổng kết.
 */
async function playDuoLessonToSummary(
  root: HTMLElement,
  opts: { expectPreschoolSafe?: boolean; maxSteps?: number } = {},
): Promise<{ stepsPlayed: number; sawSummary: boolean }> {
  const maxSteps = opts.maxSteps ?? 40;
  let stepsPlayed = 0;

  // Nhích đồng hồ nhẹ để tránh anti-guess quá nhanh (<1.5s) ở người lớn nếu câu hỏi áp dụng
  const realNow = Date.now.bind(Date);
  let clockOffset = 0;
  const dateNowSpy = vi.spyOn(Date, 'now').mockImplementation(() => realNow() + clockOffset);
  try {
    for (let step = 0; step < maxSteps; step++) {
      // Kiểm tra đã tới màn Tổng kết chưa
      const summaryLink = root.querySelector<HTMLAnchorElement>('a[href="#/path"], a[href*="#/duo/unit/"]');
      const isSummary =
        !document.querySelector('.feedback-bar') &&
        Boolean(summaryLink) &&
        (root.textContent?.includes('Hoàn thành') ||
          root.textContent?.includes('Giỏi quá') ||
          root.textContent?.includes('Tuyệt vời') ||
          root.textContent?.includes('Về Lộ trình'));
      if (isSummary) {
        return { stepsPlayed, sawSummary: true };
      }

      if (opts.expectPreschoolSafe) {
        // Band 4–6 tuyệt đối không được bắt gõ chữ hay vẽ nét
        expect(root.querySelector('[data-duo-typed]')).toBeNull();
        expect(root.querySelector('[data-duo-hw-target]')).toBeNull();
      }

      // Nếu câu bị kẹt intro (không được xảy ra với ?autostart=1) thì cũng phát hiện
      expect(root.querySelector('[data-start-after-grammar]')).toBeNull();

      clockOffset += 2500; // mô phỏng người dùng đọc/nghe 2.5 giây

      // 1. Trắc nghiệm `[data-duo-opt]` (có thể có prompt-first 2 nấc khi chọn sai)
      const duoOpts = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-duo-opt]')).filter((b) => !b.disabled);
      if (duoOpts.length > 0) {
        for (let tries = 0; tries < duoOpts.length && !document.querySelector('.feedback-bar'); tries++) {
          clockOffset += 1800;
          const openOpts = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-duo-opt]')).filter((b) => !b.disabled);
          openOpts[0]?.click();
          await flush(15);
        }
      } else if (root.querySelector('[data-mp-left]')) {
        // 2. Ghép cặp
        for (let guard = 0; guard < 25 && !document.querySelector('.feedback-bar'); guard++) {
          const lefts = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-mp-left]')).filter((b) => !b.disabled);
          const rights = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-mp-right]')).filter((b) => !b.disabled);
          if (lefts.length === 0 || rights.length === 0) break;
          const l = lefts[0];
          const targetId = l.dataset.mpLeft;
          const matchingR = rights.find((r) => r.dataset.mpRight === targetId) ?? rights[0];
          l.click();
          await flush(10);
          matchingR.click();
          await flush(15);
        }
      } else if (root.querySelector('[data-wb-pick]')) {
        // 3. Ghép câu Word-Bank (chọn chip -> Kiểm tra đáp án, hỗ trợ 2 nấc prompt-first)
        for (let tries = 0; tries < 3 && !document.querySelector('.feedback-bar'); tries++) {
          const chips = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-wb-pick]')).filter((b) => !b.disabled);
          if (chips.length > 0 && root.querySelectorAll('[data-wb-remove]').length === 0) {
            chips[0]?.click();
            await flush(10);
          }
          clockOffset += 1800;
          root.querySelector<HTMLButtonElement>('[data-wb-check]')?.click();
          await flush(20);
        }
      } else if (root.querySelector('[data-duo-typed]')) {
        // 4. Gõ câu / nghĩa
        for (let tries = 0; tries < 3 && !document.querySelector('.feedback-bar'); tries++) {
          const inp = root.querySelector<HTMLInputElement>('[data-duo-typed]');
          if (inp) {
            inp.value = 'ni hao';
            inp.dispatchEvent(new Event('input', { bubbles: true }));
          }
          clockOffset += 1800;
          root.querySelector<HTMLButtonElement>('[data-wb-check]')?.click();
          await flush(20);
        }
      } else if (root.querySelector('[data-duo-speak-skip], [data-duo-stroke-skip], [data-duo-speak-done]')) {
        // 5. Bài nói / viết nét trong môi trường test -> dùng nút bỏ qua hợp lệ
        root.querySelector<HTMLButtonElement>('[data-duo-speak-skip], [data-duo-stroke-skip], [data-duo-speak-done]')?.click();
        await flush(20);
      }

      // Chờ feedback-bar (hoặc câu đã tự chuyển sang summary)
      const nextBtn = document.querySelector<HTMLButtonElement>('[data-duo-next]');
      if (nextBtn) {
        stepsPlayed += 1;
        nextBtn.click();
        await flush(30);
      } else {
        await flush(40);
      }
    }

    return { stepsPlayed, sawSummary: false };
  } finally {
    dateNowSpy.mockRestore();
  }
}

/**
 * Tương tác 1 bài học trên `LangLessonScreen` (EN/JA) tới màn hình tổng kết.
 */
async function playLangLessonToSummary(
  root: HTMLElement,
  lang: 'en' | 'ja',
  maxSteps = 40,
): Promise<{ stepsPlayed: number; sawSummary: boolean }> {
  let stepsPlayed = 0;
  const realNow = Date.now.bind(Date);
  let clockOffset = 0;
  vi.spyOn(Date, 'now').mockImplementation(() => realNow() + clockOffset);

  for (let step = 0; step < maxSteps; step++) {
    const summaryLink = root.querySelector<HTMLAnchorElement>(`a[href="#/${lang}/path"], a[href*="#/${lang}/lesson/"]`);
    const isSummary =
      !document.querySelector('.feedback-bar') &&
      Boolean(summaryLink) &&
      (root.textContent?.includes('Hoàn thành') || root.textContent?.includes('Về Lộ trình'));
    if (isSummary) {
      return { stepsPlayed, sawSummary: true };
    }

    expect(root.querySelector('[data-lang-start]')).toBeNull();
    clockOffset += 2500;

    const lsOpts = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-ls-opt]')).filter((b) => !b.disabled);
    if (lsOpts.length > 0) {
      for (let tries = 0; tries < lsOpts.length && !document.querySelector('.feedback-bar'); tries++) {
        clockOffset += 1800;
        const openOpts = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-ls-opt]')).filter((b) => !b.disabled);
        openOpts[0]?.click();
        await flush(15);
      }
    } else if (root.querySelector('[data-lmp-l]')) {
      for (let guard = 0; guard < 25 && !document.querySelector('.feedback-bar'); guard++) {
        const lefts = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-lmp-l]')).filter((b) => !b.disabled);
        const rights = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-lmp-r]')).filter((b) => !b.disabled);
        if (lefts.length === 0 || rights.length === 0) break;
        const l = lefts[0];
        const targetId = l.dataset.lmpL;
        const matchingR = rights.find((r) => r.dataset.lmpR === targetId) ?? rights[0];
        l.click();
        await flush(10);
        matchingR.click();
        await flush(15);
      }
    } else if (root.querySelector('[data-lwb-add]')) {
      for (let tries = 0; tries < 3 && !document.querySelector('.feedback-bar'); tries++) {
        const chips = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-lwb-add]')).filter((b) => !b.disabled);
        if (chips.length > 0 && root.querySelectorAll('[data-lwb-rm]').length === 0) {
          chips[0]?.click();
          await flush(10);
        }
        clockOffset += 1800;
        root.querySelector<HTMLButtonElement>('[data-lwb-check]')?.click();
        await flush(20);
      }
    } else if (root.querySelector('[data-ls-typed]')) {
      for (let tries = 0; tries < 3 && !document.querySelector('.feedback-bar'); tries++) {
        const inp = root.querySelector<HTMLInputElement>('[data-ls-typed]');
        if (inp) {
          inp.value = lang === 'en' ? 'hello' : 'konnichiwa';
          inp.dispatchEvent(new Event('input', { bubbles: true }));
        }
        clockOffset += 1800;
        root.querySelector<HTMLButtonElement>('[data-lwb-check]')?.click();
        await flush(20);
      }
    } else if (root.querySelector('[data-ls-spskip], [data-ls-spdone]')) {
      root.querySelector<HTMLButtonElement>('[data-ls-spskip], [data-ls-spdone]')?.click();
      await flush(20);
    }

    const nextBtn = document.querySelector<HTMLButtonElement>('[data-ls-next]');
    if (nextBtn) {
      stepsPlayed += 1;
      nextBtn.click();
      await flush(30);
    } else {
      await flush(40);
    }
  }

  return { stepsPlayed, sawSummary: false };
}

describe('E2E Luồng người mới lần đầu -> hoàn thành Bài học 1 -> về Lộ trình (Tab B)', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    installCleanStorage();
    resetTrustedClockForTests();
    installDiskFetch();
    await clearAllDbStores();
    document.body.innerHTML = '<div id="app"></div>';
    root = document.getElementById('app') as HTMLElement;
  });

  afterEach(() => {
    stopRouter();
    document.querySelectorAll('.feedback-bar, .yw-guidebook-modal').forEach((el) => el.remove());
    vi.restoreAllMocks();
  });

  it('1. ZH (adult): chặn vào bài khi chưa chọn tuổi -> kiểm tra Màn 2 -> vào Bài 1 -> hoàn thành trọn bài -> ghi XP -> về #/path', async () => {
    window.location.hash = '#/';
    await startRouter(root);
    await waitForRouterIdle();

    // Chưa chọn tuổi: nút Bắt đầu bị disabled & nhấn Enter hiện cảnh báo [data-ob-age-error]
    expect(root.querySelector('[data-ob-screen="1"]')).not.toBeNull();
    expect(root.querySelector<HTMLButtonElement>('[data-ob-start]')?.disabled).toBe(true);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await flush();
    expect(root.querySelector('[data-ob-age-error]')).not.toBeNull();

    // Chọn Người lớn -> thử sang Màn 2 rồi quay lại Màn 1 (đảm bảo tối đa 2 màn, nút Back hoạt động)
    root.querySelector<HTMLButtonElement>('[data-ob-age-band="adult"]')?.click();
    await flush();
    root.querySelector<HTMLButtonElement>('[data-ob-next]')?.click();
    await flush();
    expect(root.querySelector('[data-ob-screen="2"]')).not.toBeNull();
    root.querySelector<HTMLButtonElement>('[data-ob-back]')?.click();
    await flush();
    expect(root.querySelector('[data-ob-screen="1"]')).not.toBeNull();

    // Bấm Vào Bài 1 ngay -> vào thẳng câu 1 của Bài 1 ZH
    root.querySelector<HTMLButtonElement>('[data-ob-start]')?.click();
    expect(await waitFor(() => window.location.hash.includes('#/duo/unit/1/1'))).toBe(true);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await waitForRouterIdle();
    expect(await waitFor(() => Boolean(root.querySelector('[data-duo-opt], [data-mp-left], [data-wb-chip]')))).toBe(true);

    // Xác nhận chính sách 0 phạt & bật Pinyin mặc định cho người mới
    expect(root.querySelector('[data-no-hearts-penalty]')?.textContent).toContain('Không trừ Tim');
    expect((await ensureSettings()).pinyinMode).toBe('all');

    // Chơi trọn tới màn Tổng kết
    const res = await playDuoLessonToSummary(root);
    expect(res.stepsPlayed).toBeGreaterThan(0);
    expect(res.sawSummary).toBe(true);

    // Tiến độ được ghi nhận thật & điều hướng về #/path sạch 0 rò rỉ feedback-bar
    const progress = await ensureProgress();
    expect(progress.xp).toBeGreaterThan(0);
    await navigateHash('#/path');
    expect(document.querySelector('.feedback-bar')).toBeNull();
    expect(root.textContent).toContain('Chặng');
  }, 25000);

  it('2. ZH (4-6 tuổi): vào Bài 1 chế độ mầm non -> 0 gõ chữ / 0 vẽ nét -> hoàn thành trọn bài không phạt', async () => {
    window.location.hash = '#/';
    await startRouter(root);
    await waitForRouterIdle();

    root.querySelector<HTMLButtonElement>('[data-ob-age-band="4-6"]')?.click();
    await flush();
    root.querySelector<HTMLButtonElement>('[data-ob-start]')?.click();
    expect(await waitFor(() => window.location.hash.includes('#/duo/unit/1/1'))).toBe(true);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await waitForRouterIdle();
    expect(await waitFor(() => Boolean(root.querySelector('.yw-study-stage.is-age-4-6')))).toBe(true);

    const res = await playDuoLessonToSummary(root, { expectPreschoolSafe: true });
    expect(res.stepsPlayed).toBeGreaterThan(0);
    expect(res.sawSummary).toBe(true);
    expect((await ensureSettings()).ageBand).toBe('4-6');
  }, 25000);

  it('3. EN (adult) & JA (7-11): cold start -> chọn ngôn ngữ -> hoàn thành trọn Bài 1 -> về lộ trình sạch', async () => {
    for (const tc of [
      { lang: 'en' as const, band: 'adult' as const, pathMarker: 'Trường Quốc Tế Anh Ngữ' },
      { lang: 'ja' as const, band: '7-11' as const, pathMarker: 'Yubao Nhật Ngữ' },
    ]) {
      stopRouter();
      await clearAllDbStores();
      document.body.innerHTML = '<div id="app"></div>';
      root = document.getElementById('app') as HTMLElement;

      window.location.hash = '#/';
      await startRouter(root);
      await waitForRouterIdle();

      root.querySelector<HTMLButtonElement>(`[data-ob-age-band="${tc.band}"]`)?.click();
      await flush();
      root.querySelector<HTMLElement>(`[data-ob-lang="${tc.lang}"]`)?.click();
      await flush();
      root.querySelector<HTMLButtonElement>('[data-ob-start]')?.click();

      expect(await waitFor(() => window.location.hash.includes(`#/${tc.lang}/lesson/1/1`))).toBe(true);
      window.dispatchEvent(new HashChangeEvent('hashchange'));
      await waitForRouterIdle();
      expect(await waitFor(() => Boolean(root.querySelector('[data-ls-opt], [data-mp-left], [data-wb-chip], [data-ls-check]')))).toBe(true);

      const res = await playLangLessonToSummary(root, tc.lang);
      expect(res.stepsPlayed).toBeGreaterThan(0);
      expect(res.sawSummary).toBe(true);

      const progress = await ensureProgress();
      expect(progress.xp).toBeGreaterThan(0);

      await navigateHash(`#/${tc.lang}/path`);
      expect(document.querySelector('.feedback-bar')).toBeNull();
      expect(root.textContent).toContain(tc.pathMarker);
      if (tc.band === '7-11') {
        // Xác nhận chế độ trẻ 7–11: ẩn bảng xếp hạng (DT2-005) & mặc định bật Furigana (YL-014)
        expect(root.textContent).not.toContain('Bảng xếp hạng');
        expect(root.textContent).toContain('Furigana: Bật');
      }
    }
  }, 30000);

  it('4. Trọn vòng học (vào bài -> làm bài -> xem tiến bộ #/profile -> ôn tập FSRS #/review): lật thẻ, chấm Good, tăng totalReviews thật', async () => {
    // Bước 1: Mở app lần đầu -> chọn Người lớn -> vào thẳng Bài 1 ZH
    window.location.hash = '#/';
    await startRouter(root);
    await waitForRouterIdle();
    root.querySelector<HTMLButtonElement>('[data-ob-age-band="adult"]')?.click();
    await flush();
    root.querySelector<HTMLButtonElement>('[data-ob-start]')?.click();
    expect(await waitFor(() => window.location.hash.includes('#/duo/unit/1/1'))).toBe(true);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await waitForRouterIdle();
    expect(await waitFor(() => Boolean(root.querySelector('[data-duo-opt], [data-mp-left], [data-wb-pick]')))).toBe(true);

    // Bước 2: Làm trọn Bài 1 -> hoàn thành
    const res = await playDuoLessonToSummary(root);
    expect(res.stepsPlayed).toBeGreaterThan(0);
    expect(res.sawSummary).toBe(true);
    const cardsAfterLesson = await getAllCards();
    expect(cardsAfterLesson.length).toBeGreaterThan(0);
    const db = await getDb();
    const pastDue = new Date(Math.min(Date.now(), getTrustedNowMs()) - 60_000);
    for (const cardRec of cardsAfterLesson) {
      await db.put('cards', {
        ...cardRec,
        card: { ...cardRec.card, due: pastDue },
      });
    }

    // Bước 3: Xem tiến bộ trên #/profile (Tiến độ 3 lớp, thẻ cài app, delayedRetentionPct, 0 bán Bảo vệ chuỗi)
    await navigateHash('#/profile');
    expect(document.querySelector('.feedback-bar')).toBeNull();
    expect(root.querySelectorAll('[data-progress-layer]').length).toBe(9);
    expect(root.querySelector('[data-pr-install-card]')).not.toBeNull();
    expect(root.querySelector('[data-pr-delayed-retention]')).not.toBeNull();
    expect(root.querySelector('[data-buy-freeze]')).toBeNull();

    // Bước 4: Vào #/review ôn tập FSRS thật trên các thẻ vừa tạo từ Bài 1
    const reviewsBefore = (await ensureProgress()).totalReviews;
    await navigateHash('#/review');
    expect(root.textContent).toContain('Ôn tập thông minh');

    // Nếu thẻ mới học chưa đến hạn due -> bấm nút ôn tất cả (`[data-rv-quick-all]` hoặc `[data-rv-f="all"]`)
    if (!root.querySelector('[data-rv-flip]')) {
      root.querySelector<HTMLButtonElement>('[data-rv-quick-all], [data-rv-f="all"]')?.click();
      await flush(30);
    }
    expect(await waitFor(() => Boolean(root.querySelector('[data-rv-flip]')))).toBe(true);

    // Lật thẻ -> bấm chấm Good (Tốt)
    root.querySelector<HTMLButtonElement>('[data-rv-flip]')?.click();
    await flush(25);
    const rateBtn = root.querySelector<HTMLButtonElement>('[data-rv-rate="Good"]');
    expect(rateBtn).not.toBeNull();
    rateBtn!.click();
    await vi.waitFor(
      async () => {
        const progressAfterReview = await ensureProgress();
        expect(progressAfterReview.totalReviews).toBeGreaterThan(reviewsBefore);
      },
      { timeout: 8000 },
    );
  }, 30000);
});
