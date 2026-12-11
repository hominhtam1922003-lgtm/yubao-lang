// @vitest-environment happy-dom
/**
 * Test DOM thật cho mục P2 Tab B (`BANG-UU-TIEN.md`):
 * 1. `LangShell.ts` (`renderLangAppShell`) cho cả EN và JA hiển thị đầy đủ `[data-cloud-sync-indicator]` (`YL-156`).
 * 2. `ProfileScreen.ts` gọi thật `getLiveFsrsTelemetrySummary()` (`YL-155`) và hiển thị trạng thái
 *    FSRS-5 trung thực ở cả 2 trạng thái: mặc định (`default`) và đã hiệu chỉnh (`optimized-v1`).
 */
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderLangAppShell } from '../components/LangShell';
import { renderProfileScreen } from '../screens/ProfileScreen';
import { clearAllDbStores, getDb, resetDbHandle } from './db';
import { ensureProgress, ensureSettings, saveSettings } from './srsEngine';
import { resetStorageDiagnosticsForTests } from './storageGuard';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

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

describe('P2 Tab B: LangShell CloudSyncIndicator (EN/JA) & ProfileScreen YL-155 FSRS Telemetry', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    installCleanStorage();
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
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('1. LangShell (renderLangAppShell) ẩn banner Khách thừa ở chế độ Khách và hiện CloudSyncIndicator khi đã đăng nhập (EN & JA)', async () => {
    const authMod = await import('./authService');
    const [progress, settings] = await Promise.all([ensureProgress(), ensureSettings()]);

    for (const lang of ['en', 'ja'] as const) {
      root.innerHTML = '';
      window.location.hash = `#/${lang}/path`;
      renderLangAppShell({ root, lang, progress, settings });
      // PHẦN 5: Ở chế độ Khách không rải banner "Chưa sao lưu đám mây" ngoài Hồ sơ
      expect(root.querySelector('[data-shell-sync-indicator]')).toBeNull();
    }

    vi.spyOn(authMod, 'getAuthState').mockReturnValue({
      kind: 'signed-in',
      user: { uid: 'u-155', email: 'test@yubao.local', displayName: 'Test', provider: 'google', phoneNumber: null, photoURL: null },
      syncStatus: 'ok',
      lastSyncAt: '2026-12-11T10:00:00.000Z',
      lastSyncError: null,
    });
    for (const lang of ['en', 'ja'] as const) {
      root.innerHTML = '';
      window.location.hash = `#/${lang}/path`;
      renderLangAppShell({ root, lang, progress, settings });
      const indicator = root.querySelector('[data-shell-sync-indicator]');
      expect(indicator, `LangShell (${lang}) signed-in must mount CloudSyncIndicator`).not.toBeNull();
      expect(indicator?.textContent?.trim().length).toBeGreaterThan(5);
    }
  });

  it('2. ProfileScreen hiển thị telemetry FSRS-5 trực tiếp từ getLiveFsrsTelemetrySummary() (mặc định & đã hiệu chỉnh)', async () => {
    window.location.hash = '#/profile';
    const cleanupDefault = await renderProfileScreen(root);
    try {
      const panel = root.querySelector<HTMLElement>('[data-pr-fsrs-telemetry]');
      expect(panel).not.toBeNull();
      expect(panel?.dataset.fsrsMode).toBe('default');
      expect(root.querySelector('[data-pr-fsrs-mode-badge]')?.textContent).toContain('Lịch ôn chuẩn');
      expect(root.querySelector('[data-pr-fsrs-samples]')?.textContent).toContain('0 /');
      expect(root.querySelector('[data-pr-fsrs-target]')?.textContent).toContain('90% / 85%');
      expect(root.querySelector('[data-pr-fsrs-status]')?.textContent?.trim().length).toBeGreaterThan(10);
    } finally {
      cleanupDefault();
    }

    // Ghi 3 mẫu log ôn sạch thật vào IndexedDB + trạng thái đã hiệu chỉnh phiên bản 1
    const db = await getDb();
    const now = Date.now();
    for (let i = 0; i < 3; i++) {
      await db.put('fsrsReviewLog', {
        id: `log-test-${i}`,
        scope: 'guest',
        cardKey: `zh:w-${i}:meaning`,
        lang: 'zh',
        tier: 'core',
        rating: 3,
        state: 2,
        dueTs: now - (i + 1) * 86_400_000,
        reviewTs: now - i * 86_400_000,
        elapsedDays: i + 1,
        scheduledDays: i + 1,
        stabilityBefore: 3,
        difficultyBefore: 5,
        clean: true,
      });
    }
    await saveSettings({
      customFsrsWeights: [
        0.4, 0.6, 2.4, 5.8, 4.93, 0.94, 0.86, 0.01, 1.49, 0.14, 0.94, 2.18, 0.05, 0.34, 1.26, 0.29, 2.61, 0.5, 0.5,
      ],
      fsrsCalibrationReport: {
        trainedAt: new Date(now).toISOString(),
        version: 1,
        accepted: true,
        sampleCount: 1050,
        logLossDefault: 0.38,
        logLossOptimized: 0.34,
        rmseDefault: 0.09,
        rmseOptimized: 0.06,
        predictedRetention: 0.9,
        observedRetention: 0.89,
      },
    });

    const cleanupCalibrated = await renderProfileScreen(root);
    try {
      const panel = root.querySelector<HTMLElement>('[data-pr-fsrs-telemetry]');
      expect(panel?.dataset.fsrsMode).toBe('optimized-v1');
      expect(root.querySelector('[data-pr-fsrs-mode-badge]')?.textContent).toContain('Đã hiệu chỉnh theo nhịp nhớ');
      expect(root.querySelector('[data-pr-fsrs-samples]')?.textContent).toContain('3 /');
    } finally {
      cleanupCalibrated();
    }
  });
});
