// @vitest-environment happy-dom
/**
 * Cổng khoá Cụm K — Hồ sơ / Tuổi / Phụ huynh / Chống tràn tiến độ chéo ngôn ngữ (85, 86, 87, 97):
 * - (85) Đổi tab tuổi 4–6 khi đã có hồ sơ con "Bé Bông (4–6)" sẽ chuyển hẳn sang hồ sơ Bé Bông (XP ghi vào Bé Bông,
 *        KHÔNG ghi đè hồ sơ Người lớn); Khu vực phụ huynh mặc định chọn hồ sơ con thay vì hồ sơ người lớn.
 * - (86) Đổi tab tuổi KHÔNG ghi đè/xoá giới hạn phiên phụ huynh đã đặt (5p được bảo toàn khi đổi tuổi & quay lại).
 * - (87) Khoá phụ huynh & giới hạn nhóm tuổi chặn thật Chặng 3–4 (Cấp 4); chủ đề 0 từ bị ẩn khỏi đường Path;
 *        vào `#/duo/components` khi rỗng KHÔNG mở sai màn "Kho lỗi sai đang trống sạch".
 * - (97) Tiến độ tách sạch tuyệt đối theo từng ngôn ngữ & từng hồ sơ: học ZH (`zh:f0:1`) + chuyển hồ sơ con mới
 *        KHÔNG làm EN/JA hiện Bài 0.1 XONG, Truyện/Radio ĐÃ HỌC hay Đã nhận thưởng +25 Ngọc.
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../utils/safeConfetti', () => ({ safeConfetti: () => {} }));
import { renderDuoLessonScreen } from '../screens/DuoLessonScreen';
import { renderParentAreaScreen } from '../screens/ParentAreaScreen';
import { getEffectiveSessionLimitMinutes } from './ageBandPolicy';
import { clearAllDbStores, resetDbHandle } from './db';
import {
  foundationStepKey,
  getCompletedFoundationNumbers,
  markFoundationLessonDone,
} from './foundationProgress';
import {
  clearLangLocalData,
  loadLangProgress,
  markLangChestClaimed,
  markLangStepDone,
} from './langProgressStore';
import {
  clearFamilyRosterForTests,
  createChildProfile,
  ensureFamilyRosterInitialized,
  loadFamilyRoster,
  switchAgeBandSafely,
  updateChildProfileControls,
} from './parentProfileStore';
import { ensureProgress, ensureSettings, recordStudyActivity, saveSettings } from './srsEngine';
import { getStageUnlockStatus } from './stageUnlockPolicy';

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

describe('Surface Cluster K Gate — Profile, Age, Parent Controls & Cross-Lang Isolation (85, 86, 87, 97)', () => {
  beforeEach(async () => {
    installDiskFetch();
    const ls = createMemoryStorage();
    vi.stubGlobal('localStorage', ls);
    Object.defineProperty(window, 'localStorage', { value: ls, configurable: true, writable: true });
    clearLangLocalData();
    clearFamilyRosterForTests();
    resetDbHandle();
    await clearAllDbStores();
    document.body.innerHTML = '<div id="app"></div>';
    await saveSettings({
      learnerName: 'Ba Minh',
      activeLang: 'zh',
      ageBand: 'adult',
      onboardingDone: true,
      onboardingVersion: 3,
      startingLevel: 1,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('(85 + 86) switchAgeBandSafely switches to matching child profile instead of overwriting Adult & preserves custom 5m session limit', async () => {
    const init = await ensureFamilyRosterInitialized();
    const adultId = init.activeProfileId!;
    await updateChildProfileControls(adultId, { sessionLimitMinutes: 5 });

    // Create child profile "Bé Bông" (4-6, 8m) without activating immediately
    const created = await createChildProfile({
      name: 'Bé Bông',
      ageBand: '4-6',
      sessionLimitMinutes: 8,
      activateNow: false,
    });
    expect(created.ok).toBe(true);
    const bongId = created.profile!.id;

    // Switching age tab to 4-6 activates Bé Bông's isolated profile (XP goes to Bé Bông, NOT Adult)
    const sw = await switchAgeBandSafely('4-6');
    expect(sw.switchedToProfile?.id).toBe(bongId);
    expect(loadFamilyRoster().activeProfileId).toBe(bongId);
    await recordStudyActivity({ xpEarned: 30, source: 'lesson', activityKey: 'bong:l1' });
    expect((await ensureProgress()).xp).toBeGreaterThanOrEqual(30);

    // Switching back to adult restores Ba Minh's profile AND his custom 5-minute session limit (NOT reset to 30m!)
    const swBack = await switchAgeBandSafely('adult');
    expect(swBack.switchedToProfile?.id).toBe(adultId);
    expect((await ensureSettings()).learnerName).toBe('Ba Minh');
    expect((await ensureProgress()).xp).toBe(0);
    expect(getEffectiveSessionLimitMinutes(await ensureSettings())).toBe(5);

    // Even when changing age band on a single profile with custom 5m limit (no matching other profile), 5m is preserved
    await switchAgeBandSafely('7-11');
    expect(getEffectiveSessionLimitMinutes(await ensureSettings())).toBe(5);

    // ParentArea defaults selection to child profile (Bé Bông) when active profile is Adult
    await switchAgeBandSafely('adult');
    const root = document.getElementById('app')!;
    const cleanup = await renderParentAreaScreen(root);
    try {
      const expected = root.querySelector<HTMLElement>('[data-pa-gate-question]')?.dataset.paGateExpected ?? '';
      root.querySelector<HTMLInputElement>('[data-pa-gate-input]')!.value = expected;
      root.querySelector<HTMLFormElement>('[data-pa-gate-form]')!.dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true }),
      );
      await vi.waitFor(() => expect(root.querySelector('[data-pa-controls-section]')).not.toBeNull(), { timeout: 2000 });
      expect(root.querySelector('[data-pa-controls-section]')!.textContent).toContain('Bé Bông');
    } finally {
      cleanup();
    }
  });

  it('(87) Parent/age lock blocks Stage 3-4 (Cấp 4) & empty components mode never opens "Kho lỗi sai đang trống sạch"', async () => {
    const childUnlock = getStageUnlockStatus(
      'zh',
      { startingLevel: 5, track: 'co-ban', ageBand: '4-6', lockedTracks: ['bct', 'nang-cao'] },
      { completedLessons: [] },
    );
    expect(childUnlock.isStageUnlocked(1)).toBe(true);
    expect(childUnlock.isStageUnlocked(2)).toBe(true);
    expect(childUnlock.isStageUnlocked(3)).toBe(false);
    expect(childUnlock.isStageUnlocked(4)).toBe(false);
    expect(childUnlock.lockReasonVi(4)).toContain('4–6 tuổi');

    const parentLockedUnlock = getStageUnlockStatus(
      'en',
      { startingLevel: 5, track: 'co-ban', ageBand: '12+', lockedTracks: ['nang-cao'] },
      { completedLessons: [] },
    );
    expect(parentLockedUnlock.isStageUnlocked(4)).toBe(false);
    expect(parentLockedUnlock.lockReasonVi(4)).toContain('phụ huynh');

    // Empty components session on a non-existent/filtered topic must NOT say "Kho lỗi sai đang trống sạch"
    await saveSettings({ ageBand: '4-6', activeLang: 'zh' });
    const root = document.getElementById('app')!;
    const cleanup = await renderDuoLessonScreen(root, { mode: 'components', topicId: 999 });
    try {
      const emptyBox = root.querySelector('[data-duo-empty-mode="components"]');
      if (emptyBox) {
        expect(emptyBox.textContent).not.toContain('Kho lỗi sai đang trống sạch');
      }
    } finally {
      cleanup();
    }
  });

  it('(97) Foundation keys are namespaced per language & switching to a fresh child profile clears EN/JA steps and chests cleanly', async () => {
    expect(foundationStepKey('zh', 1)).toBe('zh:f0:1');
    expect(foundationStepKey('en', 1)).toBe('en:f0:1');
    expect(foundationStepKey('ja', 1)).toBe('ja:f0:1');

    // Study ZH Bài 0.1 ONLY -> EN and JA must remain completely clean (0 done)
    markFoundationLessonDone('zh', 1);
    expect(getCompletedFoundationNumbers('zh')).toEqual([1]);
    expect(getCompletedFoundationNumbers('en')).toEqual([]);
    expect(getCompletedFoundationNumbers('ja')).toEqual([]);

    // Now seed EN/JA steps & chest on Profile A, then create & switch to Profile B -> Profile B must have 0 EN/JA progress!
    markFoundationLessonDone('en', 1);
    markLangStepDone('en', 'u1:story');
    markLangStepDone('en', 'u1:radio');
    markLangChestClaimed('en', 1);
    markFoundationLessonDone('ja', 1);
    markLangChestClaimed('ja', 1);

    const created = await createChildProfile({ name: 'Bé Sóc', ageBand: '7-11', activateNow: true });
    expect(created.ok).toBe(true);

    expect(getCompletedFoundationNumbers('zh')).toEqual([]);
    expect(getCompletedFoundationNumbers('en')).toEqual([]);
    expect(getCompletedFoundationNumbers('ja')).toEqual([]);
    expect(loadLangProgress('en').completedSteps).toEqual([]);
    expect(loadLangProgress('en').claimedChests).toEqual([]);
    expect(loadLangProgress('ja').completedSteps).toEqual([]);
    expect(loadLangProgress('ja').claimedChests).toEqual([]);
  });
});
