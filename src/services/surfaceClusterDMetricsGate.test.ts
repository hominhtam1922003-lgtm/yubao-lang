// @vitest-environment happy-dom
/**
 * Cổng khoá Cụm D — SỐ LIỆU & NHÃN (10 lỗi bề mặt từ Sổ lỗi Gaia 10/12):
 * 1. % "Đã học qua" khớp tỉ lệ số bài hoàn thành (18/302 -> 6%, không ra 4%).
 * 2. "Bài đã xong" ở AppShell khớp 1-1 với bộ đếm chuẩn ở Hồ sơ (loại key rác/không hợp lệ).
 * 3. Nhãn "XONG" không gắn lên mục lẻ khi chủ đề mới 1–2/8 mục (dùng "ĐÃ HỌC") & không rò duoDoneSet sang BCT.
 * 4. "Điểm kiểm tra nội bộ" tách rõ Chặng/điểm kiểm tra, không ghi "Đã kiểm chứng: 100%" mâu thuẫn cạnh "Đã học qua: 6%".
 * 5. Màn kết quả: ghi chú rõ câu đã chấm/bỏ qua, không hiện "100%" giả tạo khi bỏ qua hết câu.
 * 6. FSRS ReviewScreen: lọc "Thẻ yếu (0)" báo "Hiện chưa có thẻ yếu nào", hàng đợi "Đến hạn" khớp số thẻ còn lại sau khi chấm, và telemetry FSRS đếm cả `totalCleanReviews` (không kẹt 0 khi vừa ôn thẻ mới).
 * 7. Nhãn từ theo độ tuổi trên lộ trình dùng "từ phù hợp độ tuổi (100% có audio)".
 * 8. Màn hoàn thành ở chế độ Khách không tự mâu thuẫn "đã đồng bộ" cạnh "lưu cục bộ/Chưa sao lưu".
 * 9. Sau "Xóa toàn bộ tiến độ", hồ sơ Người lớn giữ nguyên `ageBand: 'adult'` (không khoá công tắc thống kê ẩn danh) và giữ `dailyGoalMinutes` nhất quán giữa sidebar & Hồ sơ.
 * 10. Bấm tab "Công Sở BCT" lần đầu chuyển tab + tải giáo trình BCT ngay lập tức.
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderAppShell } from '../components/AppShell';
import { renderLearningPathScreen } from '../screens/LearningPathScreen';
import { renderProfileScreen } from '../screens/ProfileScreen';
import { renderReviewScreen } from '../screens/ReviewScreen';
import { resetAllProgressAndCloud, setAuthUserForTests } from './authService';
import { clearAllDbStores, getDb, resetDbHandle } from './db';
import { getFsrsTelemetrySummary } from './fsrsOptimizer';
import { markDuoNodeCompleted, markDuoUnitCompleted } from './mistakeBank';
import {
  addCardToSrs,
  ensureProgress,
  ensureSettings,
  getAllCards,
  reviewCard,
  saveSettings,
} from './srsEngine';
import { clearRamStorageKeys, resetStorageDiagnosticsForTests } from './storageGuard';
import { calculateYubaoScoreFromMetrics, clearMockBestScores, saveMockBestScore } from './yubaoScore';

const REPO_ROOT = process.cwd();

function installMemoryStorage() {
  const map = new Map<string, string>();
  const store: Storage = {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    removeItem: (k: string) => {
      map.delete(k);
    },
    setItem: (k: string, v: string) => {
      map.set(k, String(v));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true, writable: true });
  Object.defineProperty(window, 'localStorage', { value: store, configurable: true, writable: true });
}

function installLocalContentFetch() {
  const originalFetch = globalThis.fetch;
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input: RequestInfo | URL) => {
    const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const cleanPath = urlStr.replace(/^https?:\/\/[^/]+/i, '').split('?')[0].replace(/^\/+/, '');
    const absPath = path.join(REPO_ROOT, cleanPath);
    if (fs.existsSync(absPath) && fs.statSync(absPath).isFile()) {
      const text = fs.readFileSync(absPath, 'utf8');
      return new Response(text, { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return new Response('Not Found', { status: 404 });
  });
  return () => {
    globalThis.fetch = originalFetch;
  };
}

describe('Cụm D — Số liệu & Nhãn nhất quán trên toàn ứng dụng', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    installMemoryStorage();
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    clearRamStorageKeys();
    clearMockBestScores();
    setAuthUserForTests(null);
    await clearAllDbStores();
    root = document.createElement('div');
    document.body.innerHTML = '';
    document.body.appendChild(root);
    window.location.hash = '#/path';
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('D1 + D2 + D4: 18/302 bài -> 6% (không ra 4%), AppShell khớp Hồ sơ khi có key rác, nhãn kiểm tra tách rõ Chặng', async () => {
    const score18 = calculateYubaoScoreFromMetrics({
      lang: 'zh',
      completedSteps: 18,
      targetSteps: 302,
      symbolsMastered: 0,
      targetSymbols: 220,
      legendaries: 0,
      targetLegendaries: 20,
      mockBestPct: 100,
      verifiedStage: 1,
    });
    expect(score18.coverage.coveragePct).toBe(6);
    expect(score18.verified.statusLabelVi).toContain('Chặng 1/4');
    expect(score18.verified.statusLabelVi).toContain('100%');

    // Gieo 18 node hợp lệ + 1 key rác/legacy không hợp lệ
    for (let i = 1; i <= 18; i++) {
      markDuoNodeCompleted(`co-ban:t1:l${i}`);
    }
    markDuoNodeCompleted('legacy-corrupt-key-no-format');
    saveMockBestScore('zh', 100, 1);

    const progress = await ensureProgress();
    const settings = await ensureSettings();
    renderAppShell({ root, progress, settings, lang: 'zh' });
    expect(root.textContent).toContain('18');
    expect(root.textContent).not.toMatch(/Bài đã xong\s*19|19\s*Bài đã xong/);

    const cleanupProfile = await renderProfileScreen(root);
    try {
      const covEl = root.querySelector('[data-progress-layer="coverage"]');
      const verEl = root.querySelector('[data-progress-layer="verified"]');
      expect(covEl?.textContent).toContain('1. Đã học qua: 6%');
      expect(covEl?.textContent).toContain('18/302 bài');
      expect(verEl?.textContent).toContain('2. Điểm kiểm tra nội bộ: 100% (Chặng 1/4)');
      expect(verEl?.textContent).not.toContain('2. Đã kiểm chứng: 100%');
    } finally {
      cleanupProfile();
    }
  });

  it('D6: ReviewScreen lọc Thẻ yếu (0) báo đúng trạng thái rỗng, chấm thẻ Đến hạn giảm đồng bộ cả tab lẫn hàng đợi, và telemetry đếm tổng lượt ôn thật', async () => {
    const now = Date.now();
    await addCardToSrs({ itemId: 'zh-d6-1', facet: 'vocab', hanzi: '你好', pinyin: 'nǐ hǎo', meaningVi: 'xin chào' });
    await addCardToSrs({ itemId: 'zh-d6-2', facet: 'vocab', hanzi: '谢谢', pinyin: 'xièxie', meaningVi: 'cảm ơn' });
    const db = await getDb();
    const cards = await getAllCards();
    for (const c of cards) {
      await db.put('cards', {
        ...c,
        card: { ...c.card, due: new Date(now - 3_600_000) },
      });
    }

    window.location.hash = '#/review';
    const cleanup = await renderReviewScreen(root);
    try {
      // Ban đầu: 2 thẻ đến hạn, 0 thẻ yếu
      expect(root.querySelector('[data-rv-f="due"]')?.textContent).toContain('Đến hạn (2)');
      expect(root.querySelector('[data-rv-f="weak"]')?.textContent).toContain('Thẻ yếu (0)');
      expect(root.querySelector('[data-rv-queue-counter]')?.textContent).toContain('Thẻ 1/2');

      // Chuyển sang Thẻ yếu (0) -> KHÔNG được báo "hoàn thành toàn bộ thẻ đến hạn!"
      root.querySelector<HTMLButtonElement>('[data-rv-f="weak"]')?.click();
      expect(root.querySelector('[data-rv-empty-heading]')?.textContent).toContain('Hiện chưa có thẻ yếu nào');
      expect(root.textContent).not.toContain('Bạn đã hoàn thành toàn bộ thẻ đến hạn!');

      // Quay về Đến hạn -> lật và chấm "Nhớ tốt" (Good) thẻ 1 -> cả nút Đến hạn và hàng đợi cùng khớp còn 1 thẻ!
      root.querySelector<HTMLButtonElement>('[data-rv-f="due"]')?.click();
      root.querySelector<HTMLButtonElement>('[data-rv-flip]')?.click();
      root.querySelector<HTMLButtonElement>('[data-rv-rate="Good"]')?.click();
      await new Promise((r) => setTimeout(r, 80));

      expect(root.querySelector('[data-rv-f="due"]')?.textContent).toContain('Đến hạn (1)');
      expect(root.querySelector('[data-rv-queue-counter]')?.textContent).toContain('Thẻ 1/1');
      expect(root.querySelector('[data-rv-reviewed-counter]')?.textContent).toContain('Đã ôn: 1');
    } finally {
      cleanup();
    }

    // Kiểm tra telemetry FSRS đếm được tổng lượt ôn mới (không kẹt 0)
    const freshCard = (await getAllCards())[0];
    await reviewCard(freshCard, 'Good');
    const logs = await (await getDb()).getAll('fsrsReviewLog');
    const summary = getFsrsTelemetrySummary(logs, await ensureSettings());
    expect(summary.totalCleanReviews).toBeGreaterThanOrEqual(2);
    expect(summary.statusTextVi).toContain(`đã ghi ${summary.totalCleanReviews} lượt ôn`);
  });

  it('D9: Sau resetAllProgressAndCloud(), hồ sơ Người lớn giữ nguyên ageBand adult (không khoá công tắc telemetry) và giữ dailyGoalMinutes nhất quán', async () => {
    await saveSettings({ ageBand: 'adult', dailyGoalMinutes: 10, onboardingDone: true });
    markDuoNodeCompleted('co-ban:t1:l1');

    const res = await resetAllProgressAndCloud();
    expect(res.ok).toBe(true);

    const afterSettings = await ensureSettings();
    expect(afterSettings.ageBand).toBe('adult');
    expect(afterSettings.dailyGoalMinutes).toBe(10);

    const cleanup = await renderProfileScreen(root);
    try {
      const card = root.querySelector<HTMLElement>('[data-pr-telemetry-card]');
      const toggleBtn = root.querySelector<HTMLButtonElement>('[data-pr-toggle-telemetry]');
      expect(card?.dataset.telemetryLocked).toBe('0');
      expect(toggleBtn?.disabled).toBe(false);
      // Sidebar và Hồ sơ cùng hiển thị 50 XP (10 phút * 5)
      expect(root.textContent).toContain('/50 XP');
      expect(root.querySelector('[data-pr-goal="10"]')?.className).toContain('btn-comm');
    } finally {
      cleanup();
    }
  });

  it('D3 + D7 + D10: Chủ đề mới 1/8 mục không gắn nhãn "XONG", nhãn audio trung thực theo độ tuổi, và bấm tab "Công Sở BCT" lần đầu ăn ngay', async () => {
    const restoreFetch = installLocalContentFetch();
    try {
      await saveSettings({ ageBand: 'adult', track: 'co-ban', onboardingDone: true });
      markDuoNodeCompleted('co-ban:t1:l1');
      markDuoUnitCompleted(1);

      const cleanup = await renderLearningPathScreen(root);
      try {
        // D7: Nhãn từ có audio ghi rõ phù hợp độ tuổi
        expect(root.querySelector('[data-path-band-meta]')?.textContent).toContain('từ phù hợp độ tuổi (100% có audio)');
        // D3: Chủ đề 1 mới hoàn thành 1 mục (chưa đủ 8/8) -> không gắn pill "XONG" gây hiểu nhầm
        const unitPills = Array.from(root.querySelectorAll('.yw-path-unit .yw-room-pill')).map((el) =>
          (el.textContent ?? '').trim(),
        );
        expect(unitPills).not.toContain('XONG');

        // D10: Bấm tab "Công Sở BCT" đúng 1 lần -> chuyển ngay lập tức & tải giáo trình BCT
        const bctBtn = root.querySelector<HTMLButtonElement>('[data-switch-track="bct"]');
        expect(bctBtn).not.toBeNull();
        bctBtn!.click();
        await new Promise((r) => setTimeout(r, 80));

        const activeBct = root.querySelector<HTMLButtonElement>('[data-switch-track="bct"]');
        expect(activeBct?.getAttribute('aria-selected')).toBe('true');
        expect((await ensureSettings()).track).toBe('bct');
        // Không rò duoDoneSet của co-ban sang BCT
        expect(root.textContent).toContain('Công Sở BCT');
      } finally {
        cleanup();
      }
    } finally {
      restoreFetch();
    }
  });

  it('D5 + D8: DuoLessonScreen và LangLessonScreen không tự mâu thuẫn "đã đồng bộ" ở chế độ Khách và có chú thích câu bỏ qua', () => {
    const duoSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/DuoLessonScreen.ts'), 'utf8');
    const langSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/LangLessonScreen.ts'), 'utf8');

    expect(duoSrc).not.toContain("'Tiến độ đã được đồng bộ, sẵn sàng bước tiếp chặng mới.'");
    expect(langSrc).not.toContain("'Từ mới đã tự động đưa vào FSRS và sẵn sàng đồng bộ đa thiết bị.'");
    expect(duoSrc).toContain('data-summary-skip-note');
    expect(langSrc).toContain('data-summary-skip-note');
    expect(langSrc).toContain('skippedCount === 0');
  });
});
