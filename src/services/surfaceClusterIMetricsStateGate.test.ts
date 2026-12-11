// @vitest-environment happy-dom
/**
 * Cổng khoá Cụm I — Số liệu & Trạng thái (Sổ lỗi live Gaia):
 * - (50) XP / mục tiêu / nhiệm vụ cột phải cập nhật TẠI CHỖ qua `onProgressMutated` không cần chuyển màn.
 * - (53) FSRS: chống trùng 2 thẻ `hello`; chấm Dễ 1 lần (`reps === 1`) KHÔNG tính "Thành thạo";
 *        bấm "Ôn nhanh" KHÔNG reset "Đã ôn" về 0; hoàn thành Truyện / Radio nạp thẻ FSRS.
 * - (54) Kho "Sửa lỗi sai" ghi nhận lỗi khi trả lời sai ở Lab IPA / Truyện / Radio / Thi thử.
 * - (57) "Bật cỡ chữ lớn" có quy tắc CSS `zoom: 1.15` ăn thật trên toàn trang + tắt Furigana ở Hồ sơ cập nhật ngay nút sidebar.
 * - (58) Phụ huynh: Web Speech tắt an toàn khi chuyển sang band trẻ em; chọn phiên 15p rồi đổi tuổi KHÔNG reset 25p;
 *        hồ sơ con đồng bộ tuổi/phút với sidebar; phiếu ôn 6 từ hiển thị đủ 6 chip.
 * - (68) Hồ sơ FSRS < 10 mẫu hiện rõ "Chưa đủ mẫu (X/10)" + giải thích dễ hiểu thay vì "100% / 0%" khó hiểu.
 */
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../utils/safeConfetti', () => ({ safeConfetti: () => {} }));
import { renderAppShell } from '../components/AppShell';
import { renderLangLabScreen } from '../screens/LangLabScreen';
import { renderProfileScreen } from '../screens/ProfileScreen';
import { renderReviewScreen } from '../screens/ReviewScreen';
import { clearAllDbStores, resetDbHandle } from './db';
import { getJapaneseFuriganaEnabled, setJapaneseFuriganaEnabled } from './langSpeech';
import { clearLangLocalData, loadLangProgress } from './langProgressStore';
import {
  clearFamilyRosterForTests,
  createChildProfile,
  ensureFamilyRosterInitialized,
  updateChildProfileControls,
} from './parentProfileStore';
import {
  addCardToSrs,
  ensureProgress,
  ensureSettings,
  getAllCards,
  recordStudyActivity,
  reviewCardAndAward,
  saveSettings,
} from './srsEngine';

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

describe('Surface Cluster I Gate — Metrics, FSRS & State Integrity (50, 53, 54, 57, 58, 68)', () => {
  beforeEach(async () => {
    const ls = createMemoryStorage();
    vi.stubGlobal('localStorage', ls);
    Object.defineProperty(window, 'localStorage', { value: ls, configurable: true, writable: true });
    clearLangLocalData();
    clearFamilyRosterForTests();
    resetDbHandle();
    await clearAllDbStores();
    document.body.innerHTML = '<div id="app"></div>';
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('(50) AppShell right rail updates XP, goal bar & daily quests IN PLACE on progress mutation', async () => {
    const root = document.getElementById('app')!;
    const prog = await ensureProgress();
    const settings = await ensureSettings();
    renderAppShell({ root, lang: 'zh', progress: prog, settings });

    expect(root.querySelector('[data-rail-today-xp]')?.textContent).toContain('0/');

    await recordStudyActivity({ xpEarned: 60, source: 'lesson', activityKey: 'zh:live-rail-test' });
    await new Promise((r) => setTimeout(r, 40));

    expect(root.querySelector('[data-rail-today-xp]')?.textContent).toContain('60/');
    expect(root.querySelector('[data-rail-quests-count]')?.textContent).toBe('1/3');
  });

  it('(53) FSRS deduplicates identical word cards ("hello"), requires >=2 reps for Mastered, and keeps Đã ôn across Quick Review', async () => {
    // 1. Deduplication of "hello" across two different itemIds
    await addCardToSrs({
      itemId: 'en-u1-1',
      facet: 'vocab',
      hanzi: 'hello',
      pinyin: '/həˈloʊ/',
      meaningVi: 'xin chào',
      tags: ['en-u1'],
    });
    await addCardToSrs({
      itemId: 'en-s1-u1-hello',
      facet: 'vocab',
      hanzi: 'Hello',
      pinyin: '/həˈloʊ/',
      meaningVi: 'xin chào',
      tags: ['en-s1'],
    });
    const cards = await getAllCards();
    expect(cards.filter((c) => c.hanzi.toLowerCase() === 'hello')).toHaveLength(1);

    // 2. Rating Easy ONCE (reps === 1) must NOT count as "Thành thạo" yet
    await reviewCardAndAward(cards[0], 'Easy', 6);
    const root = document.getElementById('app')!;
    window.location.hash = '#/review';
    const cleanup = await renderReviewScreen(root);
    try {
      // Mastered card box should show 0 after only 1 Easy review
      const statCards = Array.from(root.querySelectorAll('.clay-card'));
      const masteredCard = statCards.find((el) => el.textContent?.includes('Thành thạo'));
      expect(masteredCard?.textContent).toContain('0');

      // 3. Review 1 card then click quick review -> "Đã ôn" must NOT reset to 0
      const quickBtn = root.querySelector<HTMLButtonElement>('[data-rv-quick-all]');
      if (quickBtn) quickBtn.click();
      root.querySelector<HTMLButtonElement>('[data-rv-flip]')?.click();
      root.querySelector<HTMLButtonElement>('[data-rv-rate="Good"]')?.click();
      // Đợi phiên 1 thẻ hoàn tất và hiện nút Ôn nhanh tiếp (tránh race async IndexedDB khi chạy song song)
      await vi.waitFor(
        () => {
          expect(root.querySelector<HTMLButtonElement>('[data-rv-quick-all]')).not.toBeNull();
          expect(root.textContent ?? '').toContain('1 thẻ đã học');
        },
        { timeout: 2000 },
      );
      // Switch to Quick Review again (all filter) -> counter remains >= 1
      root.querySelector<HTMLButtonElement>('[data-rv-quick-all]')?.click();
      const reviewedCounter = root.querySelector('[data-rv-reviewed-counter]')?.textContent ?? '';
      expect(reviewedCounter).toContain('Đã ôn: 1');
    } finally {
      cleanup();
    }
  });

  it('(54) wrong answer in EN IPA Lab quiz records mistake into Mistake Bank', async () => {
    const root = document.getElementById('app')!;
    window.location.hash = '#/en/phonics';
    const cleanup = await renderLangLabScreen(root, 'en-phonics');
    try {
      root.querySelector<HTMLButtonElement>('[data-ipa-tab="quiz"]')!.click();
      const opts = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-ipa-qpick]'));
      expect(opts.length).toBeGreaterThanOrEqual(2);
      // Click up to 2 questions to guarantee at least one wrong pick is tested cleanly
      // Pick the option that triggers err (if first happens to be right, move to next and pick another)
      let recorded = false;
      for (let attempt = 0; attempt < 4 && !recorded; attempt++) {
        const curOpts = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-ipa-qpick]'));
        curOpts[curOpts.length - 1].click();
        if (loadLangProgress('en').mistakes.length > 0) {
          recorded = true;
          break;
        }
        root.querySelector<HTMLButtonElement>('[data-ipa-qnext]')?.click();
      }
      expect(loadLangProgress('en').mistakes.length).toBeGreaterThan(0);
    } finally {
      cleanup();
    }
  });

  it('(57) large font CSS scales full document (zoom: 1.15) & toggling Furigana in Profile updates AppShell sidebar immediately', async () => {
    const css = readFileSync(resolve(process.cwd(), 'src/styles/app.css'), 'utf8');
    expect(css).toContain('html.ac-font-large body');
    expect(css).toContain('zoom: 1.15');

    await saveSettings({ activeLang: 'ja' });
    setJapaneseFuriganaEnabled(true);
    const root = document.getElementById('app')!;
    window.location.hash = '#/profile';
    const cleanup = await renderProfileScreen(root);
    try {
      expect(root.querySelector('[data-toggle-ja-furi]')?.textContent).toContain('Bật');
      root.querySelector<HTMLButtonElement>('[data-pr-ja-furi]')!.click();
      expect(getJapaneseFuriganaEnabled()).toBe(false);
      expect(root.querySelector('[data-toggle-ja-furi]')?.textContent).toContain('Tắt');
    } finally {
      cleanup();
    }
  });

  it('(58) Parent controls: switching adult->child turns Web Speech OFF safely; custom 15m limit persists across age-band change; roster syncs with live settings', async () => {
    await saveSettings({ ageBand: 'adult', voiceCloudAllowed: true, learnerName: 'Gia Đình' });
    const init = await ensureFamilyRosterInitialized();
    const id = init.activeProfileId!;

    // Set explicit 15m limit first, then change age band to 12+ -> MUST preserve 15m AND turn Web Speech OFF!
    await updateChildProfileControls(id, { sessionLimitMinutes: 15 });
    const afterBand = await updateChildProfileControls(id, { ageBand: '12+' });
    expect(afterBand.ok).toBe(true);
    expect(afterBand.profile?.sessionLimitMinutes).toBe(15);
    expect(afterBand.profile?.voiceCloudAllowed).toBe(false);

    // Changing live settings externally is reconciled on next ensureFamilyRosterInitialized
    await saveSettings({ ageBand: '7-11', sessionLimitMinutes: 10 });
    const resynced = await ensureFamilyRosterInitialized();
    const active = resynced.profiles.find((p) => p.id === resynced.activeProfileId);
    expect(active?.ageBand).toBe('7-11');
    expect(active?.sessionLimitMinutes).toBe(10);

    // Creating a fresh child profile defaults Web Speech OFF
    const child = await createChildProfile({ name: 'Bé Tí', ageBand: '4-6', activateNow: false });
    expect(child.profile?.voiceCloudAllowed).toBe(false);
  });

  it('(68) ProfileScreen explains FSRS calibration clearly when < 10 clean samples instead of raw "100% / 0%"', async () => {
    const root = document.getElementById('app')!;
    window.location.hash = '#/profile';
    const cleanup = await renderProfileScreen(root);
    try {
      const calVal = root.querySelector('[data-pr-fsrs-calibration-value]')?.textContent ?? '';
      const calNote = root.querySelector('[data-pr-fsrs-calibration-note]')?.textContent ?? '';
      expect(calVal).toContain('Chưa đủ mẫu');
      expect(calNote).toContain('ít nhất 10 lượt ôn');
    } finally {
      cleanup();
    }
  });
});
