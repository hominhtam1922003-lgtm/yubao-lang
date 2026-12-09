// @vitest-environment happy-dom
/**
 * Bộ kiểm thử tự động cho DT2-001 (Nhóm tuổi hồ sơ + lưu bền + cloud backup + hồ sơ cũ mặc định an toàn):
 * 1. Onboarding mới BẮT BUỘC chọn 1 trong 4 nhóm tuổi (4-6 / 7-11 / 12+ / adult):
 *    không chọn thì nút Tiếp tục bị khoá và không vào được bài học.
 * 2. Cả 4 nhóm tuổi lưu bền vào IndexedDB (`settings.ageBand`) và đi vào Cloud Backup + merge LWW.
 * 3. Hồ sơ cũ chưa có `ageBand` (cả local và backup cũ) vẫn đọc/validate sạch và rơi về mặc định an toàn.
 * 4. Đổi nhóm tuổi thay đổi hành vi app rõ rệt: ẩn track BCT/Nâng cao với hồ sơ trẻ, thay đổi giới hạn phiên,
 *    tắt bảng xếp hạng đối thủ giả cho hồ sơ trẻ em.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startRouter, stopRouter, waitForRouterIdle } from '../router';
import {
  AGE_BANDS,
  DEFAULT_LEGACY_AGE_BAND,
  getAgeBandPolicy,
  getAllowedTracksForSettings,
  getEffectiveSessionLimitMinutes,
  isAgeBandExplicitlySet,
  resolveEffectiveAgeBand,
} from './ageBandPolicy';
import {
  exportFullBackup,
  importBackupSafely,
  mergeFullBackups,
  setAuthUserForTests,
  setCloudTransportForTests,
  syncCloudProgress,
} from './authService';
import { clearAllDbStores, resetDbHandle } from './db';
import { signBackupEnvelope, validateAndSanitizeBackup } from './securityGuard';
import { ensureSettings, saveSettings } from './srsEngine';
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

describe('DT2-001: Band tuổi trong hồ sơ, lưu bền, cloud backup & hành vi theo band', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    installCleanStorage();
    installDiskFetch();
    setAuthUserForTests(null);
    setCloudTransportForTests(null);
    await clearAllDbStores();
    document.body.innerHTML = '<div id="app"></div>';
    root = document.getElementById('app') as HTMLElement;
  });

  afterEach(() => {
    stopRouter();
    setAuthUserForTests(null);
    setCloudTransportForTests(null);
    document.querySelectorAll('.feedback-bar, .yw-guidebook-modal').forEach((el) => el.remove());
    vi.restoreAllMocks();
  });

  it('chặn không cho qua bước khai band tuổi khi tạo hồ sơ mới; chọn 1 trong 4 band mới vào học được', async () => {
    window.location.hash = '#/welcome';
    await startRouter(root);
    await waitForRouterIdle();

    // Bước 0 -> Bước 1
    root.querySelector<HTMLButtonElement>('[data-ob-start]')?.click();
    await flush();

    // Cả 4 nhóm tuổi phải xuất hiện
    for (const band of AGE_BANDS) {
      expect(root.querySelector(`[data-ob-age-band="${band}"]`)).not.toBeNull();
    }

    // Chưa chọn band tuổi -> nút Tiếp tục bị khoá và không thể sang bước 2
    const nextBtnBefore = root.querySelector<HTMLButtonElement>('[data-ob-next]');
    expect(nextBtnBefore).not.toBeNull();
    expect(nextBtnBefore?.disabled).toBe(true);
    nextBtnBefore?.click();
    await flush();
    expect(root.querySelector('[data-ob-launch]')).toBeNull();
    expect((await ensureSettings()).onboardingDone).toBe(false);

    // Chọn band 4-6 -> mở khoá nút Tiếp tục -> vào bước 2 -> bấm bắt đầu lưu bền ageBand = '4-6'
    root.querySelector<HTMLButtonElement>('[data-ob-age-band="4-6"]')?.click();
    await flush();
    const nextBtnAfter = root.querySelector<HTMLButtonElement>('[data-ob-next]');
    expect(nextBtnAfter?.disabled).toBe(false);
    nextBtnAfter?.click();
    await flush();

    const launchBtn = root.querySelector<HTMLButtonElement>('[data-ob-launch]');
    expect(launchBtn).not.toBeNull();
    launchBtn?.click();
    await flush(50);

    const saved = await ensureSettings();
    expect(saved.onboardingDone).toBe(true);
    expect(saved.ageBand).toBe('4-6');
    expect(saved.track).toBe('co-ban');
  });

  it('lưu bền cả 4 giá trị band tuổi, đi trọn vòng cloud backup + merge và xử lý an toàn hồ sơ cũ thiếu ageBand', async () => {
    // 1. Hồ sơ cũ chưa có ageBand -> mặc định an toàn, không lỗi, không bị coi là schema hỏng
    const legacyBackup = await exportFullBackup();
    delete legacyBackup.settings.ageBand;
    const legacyJson = JSON.stringify(signBackupEnvelope(legacyBackup));
    const validatedLegacy = validateAndSanitizeBackup(legacyJson, true);
    expect(validatedLegacy.ok).toBe(true);
    expect(validatedLegacy.coercedFields).toBeUndefined();
    expect(resolveEffectiveAgeBand(validatedLegacy.backup?.settings)).toBe(DEFAULT_LEGACY_AGE_BAND);
    expect(isAgeBandExplicitlySet(validatedLegacy.backup?.settings)).toBe(false);

    // 2. Lưu từng band tuổi và kiểm tra export/import backup giữ nguyên
    for (const band of AGE_BANDS) {
      await saveSettings({ ageBand: band, onboardingDone: true });
      const snap = await exportFullBackup();
      expect(snap.settings.ageBand).toBe(band);
      const signed = JSON.stringify(signBackupEnvelope(snap));
      const check = validateAndSanitizeBackup(signed, true);
      expect(check.ok).toBe(true);
      expect(check.backup?.settings.ageBand).toBe(band);
    }

    // 3. Đồng bộ cloud backup 2 chiều bảo toàn ageBand và merge LWW theo trường
    let cloudStore: { json: string; updatedAt: string } | null = null;
    setCloudTransportForTests({
      readDoc: async () => (cloudStore ? { exists: true, json: cloudStore.json } : { exists: false }),
      writeDoc: async (_uid, _docId, payload) => {
        cloudStore = payload;
      },
    });
    setAuthUserForTests({
      uid: 'parent-u1',
      displayName: 'Phụ huynh A',
      email: 'parent@example.com',
      phoneNumber: null,
      photoURL: null,
      provider: 'email',
    });

    await saveSettings({ ageBand: '7-11', onboardingDone: true });
    const syncRes = await syncCloudProgress();
    expect(syncRes.ok).toBe(true);
    expect(cloudStore).not.toBeNull();
    const cloudParsed = validateAndSanitizeBackup(cloudStore!.json, true);
    expect(cloudParsed.ok).toBe(true);
    expect(cloudParsed.backup?.settings.ageBand).toBe('7-11');

    // Merge khi cloud cập nhật ageBand mới hơn
    const localOlder = await exportFullBackup();
    const cloudNewer = structuredClone(localOlder);
    cloudNewer.settings.ageBand = '12+';
    cloudNewer.settings.fieldUpdatedAt = {
      ...(cloudNewer.settings.fieldUpdatedAt ?? {}),
      ageBand: '2099-01-01T00:00:00.000Z',
    };
    const merged = mergeFullBackups(localOlder, cloudNewer);
    expect(merged.settings.ageBand).toBe('12+');

    // Import an toàn giữ ageBand
    const importRes = await importBackupSafely(JSON.stringify(signBackupEnvelope(cloudNewer)), {
      mode: 'merge',
      requireIntegrityChecksum: true,
    });
    expect(importRes.ok).toBe(true);
    expect((await ensureSettings()).ageBand).toBe('12+');
  });

  it('đổi band tuổi làm thay đổi hành vi app: ẩn track BCT/Nâng cao, đổi mốc phiên & tắt bảng xếp hạng đối thủ giả ở hồ sơ trẻ', async () => {
    // Chính sách giới hạn phiên & track theo band
    expect(getEffectiveSessionLimitMinutes({ ageBand: '4-6' })).toBe(8);
    expect(getEffectiveSessionLimitMinutes({ ageBand: '7-11' })).toBe(15);
    expect(getEffectiveSessionLimitMinutes({ ageBand: '12+' })).toBe(25);
    expect(getEffectiveSessionLimitMinutes({ ageBand: 'adult' })).toBe(30);
    expect(getAllowedTracksForSettings({ ageBand: '4-6' })).toEqual(['co-ban']);
    expect(getAllowedTracksForSettings({ ageBand: '7-11' })).toEqual(['co-ban']);
    expect(getAllowedTracksForSettings({ ageBand: '12+' })).toEqual(['co-ban', 'nang-cao']);
    expect(getAllowedTracksForSettings({ ageBand: 'adult' })).toEqual(['co-ban', 'bct', 'nang-cao']);
    expect(getAgeBandPolicy('4-6').allowLeaderboard).toBe(false);
    expect(getAgeBandPolicy('7-11').allowLeaderboard).toBe(false);
    expect(getAgeBandPolicy('12+').allowLeaderboard).toBe(false);
    expect(getAgeBandPolicy('adult').allowLeaderboard).toBe(true);

    // Hồ sơ 7-11 (kể cả từng để track = bct) -> tự rơi về co-ban và ẩn BCT / Nâng cao trên Lộ trình
    await saveSettings({ activeLang: 'zh', ageBand: '7-11', track: 'bct', onboardingDone: true, onboardingVersion: 3 });
    expect((await ensureSettings()).track).toBe('co-ban');

    window.location.hash = '#/path';
    await startRouter(root);
    await waitForRouterIdle();

    expect(root.querySelector('[data-switch-track="co-ban"]')).not.toBeNull();
    expect(root.querySelector('[data-switch-track="bct"]')).toBeNull();
    expect(root.querySelector('[data-switch-track="nang-cao"]')).toBeNull();
    expect(root.querySelector('[data-path-band-meta]')?.textContent).toContain('15p');
    // Ẩn link bảng xếp hạng trên thanh điều hướng
    expect(root.querySelector('a[href="#/leaderboard"]')).toBeNull();

    // Truy cập trực tiếp #/leaderboard trên hồ sơ trẻ -> không hiện tên đối thủ giả (Minh Anh, Khánh Vy...)
    window.location.hash = '#/leaderboard';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await waitForRouterIdle();
    expect(root.querySelector('[data-kids-personal-progress]')).not.toBeNull();
    expect(root.textContent).not.toContain('Minh Anh');
    expect(root.textContent).not.toContain('Khánh Vy');

    // Đổi sang người lớn -> hiện đủ 3 track và mốc phiên 30p
    await saveSettings({ ageBand: 'adult' });
    window.location.hash = '#/path';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await waitForRouterIdle();
    expect(root.querySelector('[data-switch-track="bct"]')).not.toBeNull();
    expect(root.querySelector('[data-switch-track="nang-cao"]')).not.toBeNull();
    expect(root.querySelector('[data-path-band-meta]')?.textContent).toContain('30p');
  }, 20000);
});
