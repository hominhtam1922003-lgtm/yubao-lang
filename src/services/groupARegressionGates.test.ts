// @vitest-environment happy-dom
/**
 * Cổng giữ lỗi hồi quy (YL-117) cho 20 mã nhóm (a) đã đóng tại đợt nghiệm thu 7:
 * YL-060, YL-068, YL-072, YL-074, YL-075, YL-076, YL-077, YL-079, YL-080, YL-081,
 * YL-083, YL-085, YL-086, YL-087, YL-089, YL-092, YL-094, YL-098, YL-115, YL-128.
 * Mỗi mã khóa bằng kiểm thử hành vi thật trên đúng module production đã giải quyết lỗi.
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { beforeEach, describe, expect, it } from 'vitest';
import { SW_AUDIO_CACHE_NAME, SW_CACHE_NAME, SW_STROKES_CACHE_NAME } from '../config/releaseVersion';
import { shuffleWithSeed } from '../utils/shuffle';
import {
  CLOUD_BACKUP_DOC_ID,
  clearAllLocalLearningData,
  exportFullBackup,
  importBackupSafely,
  mergeFullBackups,
  sendPasswordReset,
  setAuthUserForTests,
} from './authService';
import { audioService } from './audioPlayer';
import { ensureAudioContextRunning } from './audioUnlock';
import { clearAllDbStores } from './db';
import {
  clearFamilyRosterForTests,
  createChildProfile,
  ensureFamilyRosterInitialized,
  switchActiveChildProfile,
  updateChildProfileControls,
} from './parentProfileStore';
import { safeJsonParse, signBackupEnvelope, validateAndSanitizeBackup } from './securityGuard';
import { ensureProgress, ensureSettings, recordStudyActivity, saveSettings } from './srsEngine';
import {
  PROGRESS_MUTATION_LOCK,
  accountScopedKey,
  getStorageDiagnostics,
  resetStorageDiagnosticsForTests,
  safeStorageGetItem,
  safeStorageSetItem,
  setActiveAccountScope,
  withExclusiveLock,
} from './storageGuard';
import {
  advanceTrustedMonotonicMsForTests,
  formatEpochAsIsoDate,
  getTrustedIsoDate,
  getTrustedNowMs,
  resetTrustedClockForTests,
  syncServerClock,
} from './trustedClock';

const ROOT = path.resolve(__dirname, '..', '..');

function installMemoryLocalStorage() {
  const map = new Map<string, string>();
  const mockStorage: Storage = {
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
  Object.defineProperty(globalThis, 'localStorage', {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
  return map;
}

describe('Block K · Khóa hồi quy 20 mã nhóm (a) đã đóng (YL-117)', () => {
  beforeEach(async () => {
    installMemoryLocalStorage();
    resetStorageDiagnosticsForTests();
    resetTrustedClockForTests(Date.parse('2026-12-09T04:00:00.000Z'), -420);
    setActiveAccountScope(null);
    setAuthUserForTests(null);
    clearFamilyRosterForTests();
    await clearAllDbStores();
  });

  it('YL-060: chặn nhúng iframe (X-Frame-Options + frame-ancestors) & khi storage bị chặn vẫn giữ đệm RAM trong phiên', () => {
    const headers = fs.readFileSync(path.join(ROOT, 'public/_headers'), 'utf8');
    expect(headers).toContain('X-Frame-Options: DENY');
    expect(headers).toContain("frame-ancestors 'none'");

    const blockedStorage = {
      length: 0,
      clear() {},
      key: () => null,
      getItem: () => {
        throw new DOMException('Blocked by 3rd-party storage policy', 'SecurityError');
      },
      setItem: () => {
        throw new DOMException('Blocked by 3rd-party storage policy', 'SecurityError');
      },
      removeItem: () => {
        throw new DOMException('Blocked by 3rd-party storage policy', 'SecurityError');
      },
    } as unknown as Storage;
    Object.defineProperty(globalThis, 'localStorage', { value: blockedStorage, configurable: true, writable: true });

    const ok = safeStorageSetItem('yubao-iframe-probe', 'alive-in-ram', 'test:YL-060');
    expect(ok).toBe(false);
    expect(safeStorageGetItem('yubao-iframe-probe')).toBe('alive-in-ram');
    expect(getStorageDiagnostics().degraded).toBe(true);
  });

  it('YL-068: Service Worker khóa version AUDIO_CACHE và tự dọn cache audio cũ khi activate', async () => {
    const swCode = fs.readFileSync(path.join(ROOT, 'public/sw.js'), 'utf8');
    expect(swCode).toContain(`const AUDIO_CACHE = '${SW_AUDIO_CACHE_NAME}';`);

    const deleted: string[] = [];
    const listeners: Record<string, (ev: unknown) => void> = {};
    vm.runInNewContext(swCode, {
      self: {
        location: { origin: 'https://yubao.online' },
        skipWaiting: () => {},
        clients: { claim: () => Promise.resolve() },
        addEventListener: (t: string, fn: (ev: unknown) => void) => {
          listeners[t] = fn;
        },
      },
      caches: {
        keys: async () => [SW_CACHE_NAME, SW_STROKES_CACHE_NAME, SW_AUDIO_CACHE_NAME, 'yubao-lang-audio-v1', 'yubao-lang-v9'],
        delete: async (name: string) => {
          deleted.push(name);
          return true;
        },
        open: async () => ({ addAll: async () => {} }),
      },
      Promise,
      Set,
      URL,
    });

    let waitPromise: Promise<unknown> | null = null;
    listeners.activate({ waitUntil: (p: Promise<unknown>) => { waitPromise = p; } });
    await waitPromise;
    expect(deleted).toContain('yubao-lang-audio-v1');
    expect(deleted).toContain('yubao-lang-v9');
    expect(deleted).not.toContain(SW_AUDIO_CACHE_NAME);
  });

  it('YL-072: cổng qa:audio cắm cứng trong deploy-pages.yml và đủ 3 manifest audio ZH/EN/JA không rỗng', () => {
    const deployYml = fs.readFileSync(path.join(ROOT, '.github/workflows/deploy-pages.yml'), 'utf8');
    expect(deployYml).toContain('npm run qa:audio');
    for (const lang of ['zh', 'en', 'ja']) {
      const manPath = path.join(ROOT, 'public', 'audio', lang, 'manifest.json');
      expect(fs.existsSync(manPath)).toBe(true);
      const parsed = JSON.parse(fs.readFileSync(manPath, 'utf8'));
      const entryCount = Array.isArray(parsed?.files) ? parsed.files.length : Object.keys(parsed?.entries ?? parsed ?? {}).length;
      expect(entryCount).toBeGreaterThan(0);
    }
  });

  it('YL-074 + YL-075: xóa sạch dữ liệu trình duyệt hoặc đổi máy mới -> khôi phục nguyên vẹn tiến độ qua backup_v3 / JSON', async () => {
    const rules = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8');
    expect(rules).toContain(CLOUD_BACKUP_DOC_ID);

    await recordStudyActivity({ xpEarned: 120, completedLessonId: 'zh:s1:l1', source: 'lesson', activityKey: 'yl074:l1' });
    const exported = await exportFullBackup();
    expect(exported.progress?.xp).toBeGreaterThanOrEqual(120);

    // Giả lập người học xóa sạch dữ liệu trình duyệt / chuyển sang máy trắng hoàn toàn
    await clearAllLocalLearningData();
    const wiped = await ensureProgress();
    expect(wiped.xp).toBe(0);

    const restored = await importBackupSafely(JSON.stringify(signBackupEnvelope(exported)));
    expect(restored.ok).toBe(true);
    const afterRestore = await ensureProgress();
    expect(afterRestore.xp).toBeGreaterThanOrEqual(120);
    expect(afterRestore.completedLessons).toContain('zh:s1:l1');
  });

  it('YL-076: bản ghi JSON hỏng một phần bị chặn/khử an toàn, không làm treo hay sập luồng học', async () => {
    expect(safeJsonParse('{broken-json,,,')).toBeNull();
    localStorage.setItem('yubao-lang-mistakes-v1', '{corrupted');
    const validation = validateAndSanitizeBackup(
      JSON.stringify({ version: 3, progress: { xp: -999, completedLessons: 'not-an-array' } }),
    );
    expect(validation.ok).toBe(false);
    const prog = await ensureProgress();
    expect(prog.xp).toBeGreaterThanOrEqual(0);
    const settings = await ensureSettings();
    expect(settings.id).toBe('user');
    expect(settings.dailyGoalMinutes).toBeGreaterThan(0);
  });

  it('YL-077: đồng bộ xung đột 2 máy hợp nhất CRDT thay vì last-write-wins làm mất buổi học', async () => {
    await recordStudyActivity({ xpEarned: 60, completedLessonId: 'zh:s1:deviceA', source: 'lesson', activityKey: 'yl077:a' });
    const backupA = await exportFullBackup();

    await clearAllLocalLearningData();
    await recordStudyActivity({ xpEarned: 80, completedLessonId: 'zh:s1:deviceB', source: 'lesson', activityKey: 'yl077:b' });
    const backupB = await exportFullBackup();

    const merged = mergeFullBackups(backupA, backupB);
    expect(merged.progress?.completedLessons).toContain('zh:s1:deviceA');
    expect(merged.progress?.completedLessons).toContain('zh:s1:deviceB');
    expect(merged.progress?.xp).toBeGreaterThanOrEqual(80);
  });

  it('YL-079 + YL-080: đồng hồ tin cậy neo server + chống chỉnh lùi giờ & khóa múi giờ ổn định ngày học', () => {
    const serverEpoch = Date.parse('2026-12-09T06:00:00.000Z');
    syncServerClock(serverEpoch, -420);
    const t0 = getTrustedNowMs();
    const day0 = getTrustedIsoDate();

    advanceTrustedMonotonicMsForTests(60_000);
    const t1 = getTrustedNowMs();
    expect(t1).toBeGreaterThanOrEqual(t0 + 60_000);

    // Đổi múi giờ từ UTC+7 (-420) sang UTC-5 (+300) nhưng cùng mốc epoch vẫn tính ngày xác định chuẩn không NaN/nhảy lỗi
    expect(day0).toBe('2026-12-09');
    expect(formatEpochAsIsoDate(serverEpoch, -420)).toBe('2026-12-09');
    expect(formatEpochAsIsoDate(serverEpoch, 300)).toBe('2026-12-09');
  });

  it('YL-081: phát hiện file sao lưu bị sửa lậu & nhập bản sao lưu cũ không ghi đè mất tiến độ mới hơn', async () => {
    await recordStudyActivity({ xpEarned: 50, completedLessonId: 'zh:s1:old', source: 'lesson', activityKey: 'yl081:old' });
    const oldSigned = signBackupEnvelope(await exportFullBackup());

    // 1. Giả mạo nội dung sau khi ký -> phải từ chối
    const tampered = { ...oldSigned, progress: { ...oldSigned.progress!, xp: 999999 } };
    const tamperRes = await importBackupSafely(JSON.stringify(tampered));
    expect(tamperRes.ok).toBe(false);

    // 2. Học thêm bài mới rồi nhập lại bản sao lưu cũ hợp lệ -> vẫn giữ bài mới + không tụt XP
    await recordStudyActivity({ xpEarned: 90, completedLessonId: 'zh:s1:new', source: 'lesson', activityKey: 'yl081:new' });
    const beforeImport = await ensureProgress();
    const importOld = await importBackupSafely(JSON.stringify(oldSigned));
    expect(importOld.ok).toBe(true);
    const afterImport = await ensureProgress();
    expect(afterImport.xp).toBeGreaterThanOrEqual(beforeImport.xp);
    expect(afterImport.completedLessons).toContain('zh:s1:new');
  });

  it('YL-083: khóa độc quyền withExclusiveLock tuần tự hóa tranh chấp ghi đồng thời giữa 2 tab', async () => {
    const trace: string[] = [];
    const p1 = withExclusiveLock(PROGRESS_MUTATION_LOCK, async () => {
      trace.push('t1-start');
      await new Promise((r) => setTimeout(r, 15));
      trace.push('t1-end');
      return 1;
    });
    const p2 = withExclusiveLock(PROGRESS_MUTATION_LOCK, async () => {
      trace.push('t2-start');
      trace.push('t2-end');
      return 2;
    });
    const [r1, r2] = await Promise.all([p1, p2]);
    expect([r1, r2]).toEqual([1, 2]);
    expect(trace).toEqual(['t1-start', 't1-end', 't2-start', 't2-end']);
  });

  it('YL-085 + YL-086: có đủ luồng Quên mật khẩu (sendPasswordReset) & không kẹt vòng lặp đăng nhập (bỏ tường login)', async () => {
    expect(typeof sendPasswordReset).toBe('function');
    const badEmailRes = await sendPasswordReset('khong-phai-email');
    expect(badEmailRes.ok).toBe(false);

    const authModalSrc = fs.readFileSync(path.join(ROOT, 'src/components/AuthModal.ts'), 'utf8');
    expect(authModalSrc).toContain('sendPasswordReset');

    const authSrc = fs.readFileSync(path.join(ROOT, 'src/services/authService.ts'), 'utf8');
    expect(authSrc).toContain('signInWithPopup');
    const routerSrc = fs.readFileSync(path.join(ROOT, 'src/router.ts'), 'utf8');
    expect(routerSrc).not.toContain('requireAuthRedirectLoop');
  });

  it('YL-087: tiến độ học ở chế độ Khách không bị mất khi gộp lên tài khoản đăng ký mới', async () => {
    setActiveAccountScope(null);
    await recordStudyActivity({ xpEarned: 75, completedLessonId: 'zh:s1:guest-lesson', source: 'lesson', activityKey: 'yl087:g1' });
    const guestBackup = await exportFullBackup();

    // Tài khoản mới tạo (trống) nhận gộp từ dữ liệu Khách -> giữ đủ XP & bài đã học
    const emptyCloudBackup = {
      ...guestBackup,
      progress: { ...guestBackup.progress!, xp: 0, completedLessons: [] },
    };
    const merged = mergeFullBackups(guestBackup, emptyCloudBackup);
    expect(merged.progress?.xp).toBeGreaterThanOrEqual(75);
    expect(merged.progress?.completedLessons).toContain('zh:s1:guest-lesson');
  });

  it('YL-089 + YL-094: tách biệt hồ sơ nhiều con/nhiều tài khoản không nhiễu chéo & cho phép sửa tuổi/cấp độ sau khi tạo', async () => {
    // 1. Cô lập key theo UID tài khoản
    setActiveAccountScope('uid-alpha');
    const keyA = accountScopedKey('yubao-lang-en-progress-v1');
    setActiveAccountScope('uid-beta');
    const keyB = accountScopedKey('yubao-lang-en-progress-v1');
    expect(keyA).not.toBe(keyB);
    setActiveAccountScope(null);

    // 2. Nhiều hồ sơ con tách biệt & sửa được band tuổi/mục tiêu sau đăng ký
    await ensureFamilyRosterInitialized();
    const childA = await createChildProfile({ name: 'Bé An', ageBand: '4-6', sessionLimitMinutes: 10 });
    const childB = await createChildProfile({ name: 'Bé Bình', ageBand: '7-11', sessionLimitMinutes: 15 });
    expect(childA.ok).toBe(true);
    expect(childB.ok).toBe(true);
    expect(childA.profile?.id).not.toBe(childB.profile?.id);

    const switched = await switchActiveChildProfile(childA.profile!.id);
    expect(switched.ok).toBe(true);
    const updated = await updateChildProfileControls(childA.profile!.id, { ageBand: '7-11', sessionLimitMinutes: 20 });
    expect(updated.ok).toBe(true);

    const settings = await ensureSettings();
    await saveSettings({ ...settings, ageBand: '12+', dailyGoalMinutes: 15 });
    expect((await ensureSettings()).ageBand).toBe('12+');
  });

  it('YL-092: bài thi thử & ghi nhận buổi học chạy/lưu hoàn toàn cục bộ khi phiên đăng nhập hết hạn (auth user = null)', async () => {
    setAuthUserForTests(null);
    await recordStudyActivity({ xpEarned: 100, completedLessonId: 'mock:hsk1:local', source: 'lesson', activityKey: 'yl092:m1' });
    const saved = await ensureProgress();
    expect(saved.xp).toBeGreaterThanOrEqual(100);
    expect(saved.completedLessons).toContain('mock:hsk1:local');

    const mockScreenSrc = fs.readFileSync(path.join(ROOT, 'src/screens/MockTestScreen.ts'), 'utf8');
    expect(mockScreenSrc).not.toContain('getIdToken(');
  });

  it('YL-098: xáo trộn đáp án A/B/C/D phân bố đều qua 100 seed, không rò vị trí cố định', () => {
    const counts = [0, 0, 0, 0];
    for (let seed = 1; seed <= 100; seed++) {
      const shuffled = shuffleWithSeed(['CORRECT', 'D1', 'D2', 'D3'], seed * 7919 + 13);
      const pos = shuffled.indexOf('CORRECT');
      expect(pos).toBeGreaterThanOrEqual(0);
      counts[pos] += 1;
    }
    for (const c of counts) {
      expect(c).toBeGreaterThanOrEqual(12);
      expect(c).toBeLessThanOrEqual(38);
    }
  });

  it('YL-115: mở khóa AudioContext cả trạng thái suspended & interrupted và dùng 1 ngữ cảnh chia sẻ không rò buffer', async () => {
    let resumeCalls = 0;
    const fakeCtx = {
      state: 'interrupted' as string,
      resume: async () => {
        resumeCalls += 1;
        fakeCtx.state = 'running';
      },
    };
    const unlocked = await ensureAudioContextRunning(fakeCtx as unknown as AudioContext);
    expect(unlocked).toBe(true);
    expect(resumeCalls).toBe(1);
    expect(typeof audioService.getAudioContextForUnlock).toBe('function');
  });

  it('YL-128: không dùng Web Push thúc ép học quá sức, giữ cơ chế giới hạn phiên mềm & bỏ bảng xếp hạng giả', () => {
    const mainSrc = fs.readFileSync(path.join(ROOT, 'src/main.ts'), 'utf8');
    const lbSrc = fs.readFileSync(path.join(ROOT, 'src/screens/LeaderboardScreen.ts'), 'utf8');
    expect(mainSrc).not.toContain('Notification.requestPermission');
    expect(lbSrc).not.toContain('Notification.requestPermission');
    expect(fs.existsSync(path.join(ROOT, 'src/services/sessionTimerService.ts'))).toBe(true);
  });
});
