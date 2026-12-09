// @vitest-environment happy-dom
/**
 * Bộ kiểm thử tự động cho DT2-006 (Khu vực phụ huynh: nhiều hồ sơ con độc lập, báo cáo tiến bộ thật, khoá nội dung theo band):
 * 1. Truy cập #/parents khi chưa qua cổng -> bị khoá sau Cổng phụ huynh; giải đúng phép toán mới mở bảng điều khiển.
 * 2. 1 tài khoản tạo được >= 2 hồ sơ con độc lập (vd Bé An 4-6 & Bé Bình 7-11):
 *    thẻ FSRS, lỗi sai và bài hoàn thành KHÔNG nhiễu chéo khi chuyển qua lại giữa hai con!
 * 3. Tổng kết tuần bản phụ huynh đọc dữ kiện học có thật:
 *    - Hồ sơ chỉ học 1 buổi/tuần -> hiển thị trạng thái "chưa đủ dữ kiện để kết luận".
 *    - Hồ sơ học >= 2 buổi/tuần -> có mục tiến bộ thật + điểm đồng hành đời thường + mục "Ba mẹ giúp con ôn ở nhà";
 *      0 con số θ (theta), 0 XP xếp hạng, 0 điểm số so sánh / đối thủ giả.
 * 4. Đổi giới hạn thời gian mềm và khoá nội dung trong Khu vực phụ huynh áp dụng ngay cho hồ sơ con.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeParentGateModal, resetParentGateSession } from '../components/ParentGateModal';
import { startRouter, stopRouter, waitForRouterIdle } from '../router';
import { getAllowedTracksForSettings, getEffectiveSessionLimitMinutes } from './ageBandPolicy';
import { clearAllDbStores, getDb, resetDbHandle } from './db';
import { listMistakes, recordMistake } from './mistakeBank';
import {
  buildParentWeeklyReport,
  clearFamilyRosterForTests,
  createChildProfile,
  ensureFamilyRosterInitialized,
  switchActiveChildProfile,
  updateChildProfileControls,
} from './parentProfileStore';
import { addCardToSrs, ensureProgress, ensureSettings, getAllCards, recordStudyActivity, saveSettings } from './srsEngine';
import { resetStorageDiagnosticsForTests } from './storageGuard';
import { getTrustedIsoDate, shiftIsoDate } from './trustedClock';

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
async function waitUntil(pred: () => boolean | Promise<boolean>, timeoutMs = 4000, stepMs = 20): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await pred()) return;
    await flush(stepMs);
  }
}

describe('DT2-006: Khu vực phụ huynh — nhiều hồ sơ con độc lập, báo cáo tuần thật & khoá nội dung theo band', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    resetParentGateSession();
    closeParentGateModal();
    installCleanStorage();
    installDiskFetch();
    clearFamilyRosterForTests();
    await clearAllDbStores();
    document.body.innerHTML = '<div id="app"></div>';
    root = document.getElementById('app') as HTMLElement;
    await saveSettings({
      learnerName: 'Bé An',
      activeLang: 'zh',
      ageBand: '4-6',
      onboardingDone: true,
      onboardingVersion: 3,
    });
  });

  afterEach(async () => {
    stopRouter();
    await waitForRouterIdle();
    closeParentGateModal();
    resetParentGateSession();
    document.querySelectorAll('.feedback-bar, .yw-guidebook-modal').forEach((el) => el.remove());
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('tạo >= 2 hồ sơ con độc lập trên 1 tài khoản — thẻ FSRS, lỗi sai & tiến độ KHÔNG nhiễu chéo khi chuyển hồ sơ', async () => {
    const initRoster = await ensureFamilyRosterInitialized();
    expect(initRoster.profiles.length).toBe(1);
    const childAId = initRoster.profiles[0].id;

    // Bé An (hồ sơ A) học 1 thẻ FSRS + mắc 1 lỗi sai
    await addCardToSrs({
      itemId: 'zh-w-an-1',
      facet: 'vocab',
      hanzi: '你好',
      pinyin: 'nǐ hǎo',
      meaningVi: 'Xin chào',
      tags: ['topic-1'],
    });
    recordMistake({
      id: 'zh-w-an-1',
      topicId: 1,
      stage: 1,
      hanzi: '你好',
      pinyin: 'nǐ hǎo',
      meaningVi: 'Xin chào',
      diagTag: 'tone-only',
    });
    await recordStudyActivity({ xpEarned: 40, source: 'lesson', activityKey: 'childA:l1' });
    expect((await getAllCards()).map((c) => c.itemId)).toContain('zh-w-an-1');
    expect(listMistakes().map((m) => m.id)).toContain('zh-w-an-1');

    // Tạo hồ sơ thứ 2: Bé Bình (7-11) và chuyển sang Bé Bình
    const created = await createChildProfile({ name: 'Bé Bình', ageBand: '7-11', activateNow: true });
    expect(created.ok).toBe(true);
    const childBId = created.profile!.id;

    // Kho của Bé Bình phải sạch tuyệt đối: 0 thẻ của Bé An, 0 lỗi của Bé An, band = 7-11
    expect((await ensureSettings()).learnerName).toBe('Bé Bình');
    expect((await ensureSettings()).ageBand).toBe('7-11');
    expect((await getAllCards()).length).toBe(0);
    expect(listMistakes().length).toBe(0);
    expect((await ensureProgress()).xp).toBe(0);

    // Bé Bình học thẻ riêng của mình
    await addCardToSrs({
      itemId: 'zh-w-binh-1',
      facet: 'vocab',
      hanzi: '谢谢',
      pinyin: 'xièxie',
      meaningVi: 'Cảm ơn',
      tags: ['topic-1'],
    });
    expect((await getAllCards()).map((c) => c.itemId)).toEqual(['zh-w-binh-1']);

    // Chuyển lại về Bé An -> khôi phục đúng thẻ & lỗi của Bé An, KHÔNG dính thẻ của Bé Bình!
    const sw = await switchActiveChildProfile(childAId);
    expect(sw.ok).toBe(true);
    expect((await ensureSettings()).learnerName).toBe('Bé An');
    expect((await ensureSettings()).ageBand).toBe('4-6');
    expect((await getAllCards()).map((c) => c.itemId)).toEqual(['zh-w-an-1']);
    expect(listMistakes().map((m) => m.id)).toEqual(['zh-w-an-1']);

    // Chuyển lại Bé Bình -> thẻ của Bé Bình vẫn còn nguyên
    await switchActiveChildProfile(childBId);
    expect((await getAllCards()).map((c) => c.itemId)).toEqual(['zh-w-binh-1']);
  });

  it('báo cáo tuần phụ huynh: 1 buổi/tuần -> "chưa đủ dữ kiện"; >= 2 buổi -> tiến bộ thật + ôn ở nhà + 0 θ/XP/đối thủ giả', async () => {
    const roster = await ensureFamilyRosterInitialized();
    const childId = roster.profiles[0].id;
    const today = getTrustedIsoDate();

    // Case 1: chỉ học 1 buổi trong tuần -> PHẢI báo "chưa đủ dữ kiện"
    await recordStudyActivity({ xpEarned: 25, source: 'lesson', activityKey: 'child:one-session' });
    const reportOne = await buildParentWeeklyReport(childId);
    expect(reportOne).not.toBeNull();
    expect(reportOne!.sessionsThisWeek).toBe(1);
    expect(reportOne!.insufficientData).toBe(true);
    expect(reportOne!.insufficientReasonVi?.toLowerCase()).toContain('chưa đủ dữ kiện');

    // Case 2: thêm 2 ngày học thật nữa trong 7 ngày gần nhất + 1 thẻ FSRS + 1 lỗi chẩn đoán thanh điệu
    const db = await getDb();
    const prog = await ensureProgress();
    await db.put('progress', {
      ...prog,
      activeDates: [shiftIsoDate(today, -3), shiftIsoDate(today, -1), today],
      completedLessons: ['u1-l1', 'u1-l2'],
    });
    await addCardToSrs({
      itemId: 'zh-w-ma',
      facet: 'vocab',
      hanzi: '妈妈',
      pinyin: 'māma',
      meaningVi: 'Mẹ',
      tags: ['topic-1'],
    });
    recordMistake({
      id: 'zh-w-ma',
      topicId: 1,
      stage: 1,
      hanzi: '妈妈',
      pinyin: 'māma',
      meaningVi: 'Mẹ',
      diagTag: 'tone-only',
    });

    const reportFull = await buildParentWeeklyReport(childId);
    expect(reportFull).not.toBeNull();
    expect(reportFull!.insufficientData).toBe(false);
    expect(reportFull!.sessionsThisWeek).toBe(3);
    expect(reportFull!.progressHighlightsVi.length).toBeGreaterThanOrEqual(2);
    expect(reportFull!.supportNotes.length).toBeGreaterThanOrEqual(1);
    expect(reportFull!.supportNotes[0].exampleVi).toContain('妈妈');
    expect(reportFull!.homeActivitiesVi.length).toBeGreaterThanOrEqual(1);

    // Đảm bảo không có θ / XP / thứ hạng / đối thủ giả trong toàn bộ văn bản báo cáo
    const serialized = JSON.stringify(reportFull);
    expect(serialized).not.toMatch(/\bXP\b/i);
    expect(serialized).not.toMatch(/theta|θ/i);
    expect(serialized).not.toContain('Minh Anh');
    expect(serialized).not.toContain('Khánh Vy');
    expect(serialized).not.toContain('hạng #');
  });

  it('giao diện #/parents chặn trước cổng phụ huynh, mở khoá sau phép toán, cho tạo hồ sơ & đổi giới hạn/khoá nội dung', async () => {
    window.location.hash = '#/parents';
    await startRouter(root);
    await waitForRouterIdle();

    // Chưa qua cổng -> chỉ hiện màn khoá, không lộ bảng điều khiển
    expect(root.querySelector('[data-parent-area-locked]')).not.toBeNull();
    expect(root.querySelector('[data-parent-area-dashboard]')).toBeNull();

    // Giải đúng phép toán -> mở bảng điều khiển
    const expected = root.querySelector<HTMLElement>('[data-pa-gate-question]')?.dataset.paGateExpected ?? '';
    const input = root.querySelector<HTMLInputElement>('[data-pa-gate-input]')!;
    input.value = expected;
    root.querySelector<HTMLFormElement>('[data-pa-gate-form]')?.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    await waitUntil(() => Boolean(root.querySelector('[data-parent-area-dashboard]')));

    expect(root.querySelector('[data-parent-area-dashboard]')).not.toBeNull();
    expect(root.querySelector('[data-pa-weekly-report]')).not.toBeNull();
    expect(root.querySelector('[data-pa-home-activities]')).not.toBeNull();

    // Đổi giới hạn phiên mềm sang 10 phút ngay trong Khu phụ huynh -> cập nhật tức thì vào live settings
    root.querySelector<HTMLButtonElement>('[data-pa-set-limit="10"]')?.click();
    await waitUntil(async () => getEffectiveSessionLimitMinutes(await ensureSettings()) === 10);
    expect(getEffectiveSessionLimitMinutes(await ensureSettings())).toBe(10);

    // Tạo thêm hồ sơ con thứ 2 từ form trong Khu phụ huynh
    const newName = root.querySelector<HTMLInputElement>('[data-pa-new-name]')!;
    const newBand = root.querySelector<HTMLSelectElement>('[data-pa-new-band]')!;
    newName.value = 'Bé Bông';
    newBand.value = '12+';
    root.querySelector<HTMLFormElement>('[data-pa-create-form]')?.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    await waitUntil(() => root.querySelectorAll('[data-pa-profile-card]').length === 2);

    expect(root.querySelectorAll('[data-pa-profile-card]').length).toBe(2);

    // Khoá thêm track 'nang-cao' cho hồ sơ 12+ -> chỉ còn track 'co-ban' được phép
    const roster = await ensureFamilyRosterInitialized();
    const bong = roster.profiles.find((p) => p.name === 'Bé Bông')!;
    await updateChildProfileControls(bong.id, { lockedTracks: ['nang-cao'] });
    expect(getAllowedTracksForSettings({ ageBand: '12+', lockedTracks: ['nang-cao'] })).toEqual(['co-ban']);
  }, 20000);
});
