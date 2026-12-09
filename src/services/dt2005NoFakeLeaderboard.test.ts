// @vitest-environment happy-dom
/**
 * Bộ kiểm thử tự động cho DT2-005 (Bỏ bảng xếp hạng đối thủ giả hardcode & XP mô phỏng):
 * 1. Quét mã nguồn `LeaderboardScreen.ts`: 0 tên trẻ em hardcode (Minh Anh, Khánh Vy, Quốc Bảo...), 0 `RIVAL_POOL`, 0 `peerRange`.
 * 2. `buildWeeklyLeagueStandings` chỉ trả về đúng 1 bản ghi người học thật (0 đối thủ giả, 0 XP bịa).
 * 3. Cả 3 band trẻ (`4-6`, `7-11`, `12+`) tắt hẳn bảng xếp hạng; band `adult` chỉ hiện người học thật kèm nhãn minh bạch.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildWeeklyLeagueStandings } from '../screens/LeaderboardScreen';
import { startRouter, stopRouter, waitForRouterIdle } from '../router';
import { clearAllDbStores, resetDbHandle } from './db';
import { recordStudyActivity, saveSettings } from './srsEngine';
import { resetStorageDiagnosticsForTests } from './storageGuard';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

const REPO_ROOT = process.cwd();
const FORBIDDEN_HARDCODED_RIVALS = [
  'Minh Anh',
  'Kenji Trần',
  'Khánh Vy',
  'Quốc Bảo',
  'Ngọc Linh',
  'Hoàng Nam',
  'Thảo Nhi',
  'Gia Huy',
  'Phương Thảo',
  'RIVAL_POOL',
  'peerRange',
];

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

describe('DT2-005: Bỏ hoàn toàn bảng xếp hạng đối thủ giả & XP mô phỏng', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    installCleanStorage();
    await clearAllDbStores();
    document.body.innerHTML = '<div id="app"></div>';
    root = document.getElementById('app') as HTMLElement;
  });

  afterEach(() => {
    stopRouter();
    vi.restoreAllMocks();
  });

  it('mã nguồn LeaderboardScreen.ts chứa 0 tên trẻ em hardcode và 0 logic mô phỏng XP đối thủ', () => {
    const src = fs.readFileSync(path.resolve(REPO_ROOT, 'src/screens/LeaderboardScreen.ts'), 'utf8');
    for (const forbidden of FORBIDDEN_HARDCODED_RIVALS) {
      expect(src).not.toContain(forbidden);
    }

    const rows = buildWeeklyLeagueStandings(2, 120, 'Tâm', '2026-W49');
    expect(rows).toEqual([
      {
        name: 'Tâm',
        lang: 'Dữ liệu học thật · Trung · Anh · Nhật',
        xp: 120,
        isMe: true,
      },
    ]);
  });

  it('cả 3 band trẻ (4-6, 7-11, 12+) tắt hẳn bảng xếp hạng; band adult chỉ hiện người học thật kèm nhãn rõ ràng', async () => {
    for (const kidBand of ['4-6', '7-11', '12+'] as const) {
      await saveSettings({ ageBand: kidBand, learnerName: 'Bé An', onboardingDone: true, onboardingVersion: 3 });
      window.location.hash = '#/leaderboard';
      await startRouter(root);
      await waitForRouterIdle();
      expect(root.querySelector('[data-kids-personal-progress]')).not.toBeNull();
      expect(root.querySelector('[data-real-learner-board]')).toBeNull();
      expect(root.querySelector('a[href="#/leaderboard"]')).toBeNull();
      stopRouter();
    }

    await saveSettings({ ageBand: 'adult', learnerName: 'Anh Nam', onboardingDone: true, onboardingVersion: 3 });
    await recordStudyActivity({ xpEarned: 75, source: 'lesson', activityKey: 'dt2005:adult' });
    window.location.hash = '#/leaderboard';
    await startRouter(root);
    await waitForRouterIdle();

    expect(root.querySelector('[data-real-learner-board]')).not.toBeNull();
    expect(root.querySelector('[data-real-only-badge]')?.textContent).toContain('0 đối thủ giả');
    const rows = root.querySelectorAll('[data-leaderboard-row]');
    expect(rows.length).toBe(1);
    expect(rows[0].textContent).toContain('Anh Nam');
    for (const forbidden of FORBIDDEN_HARDCODED_RIVALS) {
      expect(root.textContent).not.toContain(forbidden);
    }
  });
});
