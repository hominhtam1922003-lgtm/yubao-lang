/**
 * Bộ Giả Lập Tấn Công Web, Cào Dữ Liệu & Khai Thác F12 (`webAppSecAttacks.test.ts`):
 * - Giả lập cào dữ liệu bằng script vòng lặp (bulk dump), giả lập bóc file `.ybc`, path traversal `../`.
 * - Giả lập F12 sửa trực tiếp `localStorage` để gian lận điểm Thi thử (`yubao-mock-best-v1`).
 * - Giả lập tấn công file sao lưu JSON: bom 600 KB, Prototype Pollution (`__proto__`), sửa XP/Ngọc bằng Notepad,
 *   nhúng XSS vào tên người dùng và chèn URL độc hại vào trường `audio`.
 */
import { afterEach, describe, expect, it } from 'vitest';
import type { LangCloudBackup } from './authService';
import { exportDuoCloudSnapshot } from './mistakeBank';
import {
  checkVaultFetchAllowed,
  fetchSealedContentJson,
  resetVaultFetchThrottle,
  sealContentJsonToBytes,
  unsealContentBytesToJson,
} from './contentVault';
import {
  isSafeInternalAssetPath,
  MAX_BACKUP_BYTES,
  MAX_VALID_GEMS,
  MAX_VALID_XP,
  sanitizeLearnerName,
  signBackupEnvelope,
  validateAndSanitizeBackup,
} from './securityGuard';
import { loadMockBestScores, saveMockBestScore } from './yubaoScore';

afterEach(() => {
  resetVaultFetchThrottle();
});

function installMockStorage() {
  const map = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => map.set(k, v),
      removeItem: (k: string) => map.delete(k),
      clear: () => map.clear(),
    },
  });
  return map;
}

describe('Web AppSec & F12 Attack Simulation', () => {
  it('1. Chống cào dữ liệu: gói nhị phân .ybc không chứa văn bản thuần, sai đường dẫn không giải mã được & chặn vòng lặp F12 xả tải', async () => {
    const sampleJson = JSON.stringify([{ id: 'en-1', text: 'welcome', meaningVi: 'chào mừng' }]);
    const sealed = sealContentJsonToBytes('content/en/stage-1/words.json', sampleJson);

    // Kéo thẳng file .ybc bằng curl sẽ KHÔNG thấy chuỗi chữ đọc được
    const rawAsAscii = new TextDecoder('latin1').decode(sealed);
    expect(rawAsAscii).not.toContain('welcome');
    expect(rawAsAscii).not.toContain('meaningVi');

    // Giải đúng key đường dẫn -> khôi phục nguyên vẹn 100%
    expect(unsealContentBytesToJson('content/en/stage-1/words.json', sealed)).toBe(sampleJson);
    // Giải sai đường dẫn -> ra rác, JSON không parse được
    const wrongDecoded = unsealContentBytesToJson('content/en/stage-2/words.json', sealed);
    expect(wrongDecoded).not.toBe(sampleJson);

    // Chặn path traversal & URL ngoài
    expect(await fetchSealedContentJson('content/../../etc/passwd')).toBeNull();
    expect(await fetchSealedContentJson('https://evil.com/content/words.json')).toBeNull();

    // Chặn script F12 xả vòng lặp tải toàn bộ kho trong 30 giây
    resetVaultFetchThrottle();
    const now = 1_700_000_000_000;
    for (let i = 0; i < 40; i++) {
      expect(checkVaultFetchAllowed(now + i * 10)).toBe(true);
    }
    expect(checkVaultFetchAllowed(now + 500)).toBe(false);
  });

  it('2. Chống F12 sửa `localStorage` gian lận điểm Thi thử (`yubao-mock-best-v1`)', () => {
    const map = installMockStorage();

    // Lưu hợp lệ -> đọc ra chuẩn 88%
    expect(saveMockBestScore('en', 88)).toBe(true);
    expect(loadMockBestScores().en).toBe(88);

    // Kẻ xấu mở F12 sửa JSON trần thành 100% -> phát hiện giả mạo, trả về rỗng & xóa sạch!
    map.set('yubao-mock-best-v1', '{"en":100,"ja":100,"zh":100}');
    expect(loadMockBestScores()).toEqual({});
    expect(map.has('yubao-mock-best-v1')).toBe(false);

    // Kẻ xấu sửa số bên trong gói đã ký mà không có chữ ký khớp -> bị phát hiện & xóa!
    saveMockBestScore('ja', 75);
    const tampered = (map.get('yubao-mock-best-v1') ?? '').replace('75', '100');
    map.set('yubao-mock-best-v1', tampered);
    expect(loadMockBestScores()).toEqual({});
  });

  it('3. Chống khai thác File Sao Lưu: Bom >512KB, Prototype Pollution, Sửa XP/Ngọc bằng Notepad, XSS & Audio URL độc hại', () => {
    // 3a. Bom dung lượng > 512 KB
    const bomb = 'a'.repeat(MAX_BACKUP_BYTES + 100);
    expect(validateAndSanitizeBackup(bomb, true).ok).toBe(false);

    // 3b. Prototype Pollution (`__proto__`)
    const protoAttack = '{"version":2,"__proto__":{"polluted":true},"progress":{"id":"main","xp":10},"settings":{"id":"user"}}';
    const protoRes = validateAndSanitizeBackup(protoAttack, false);
    expect(protoRes.ok).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();

    // 3c. Ký hợp lệ -> chấp nhận; sửa 1 con số XP trong Notepad -> từ chối ngay!
    const validBackup: LangCloudBackup = {
      version: 2,
      exportedAt: new Date().toISOString(),
      progress: {
        id: 'main',
        xp: 120,
        weeklyXp: 120,
        weeklyResetKey: '2026-12-07',
        gems: 80,
        streak: 3,
        bestStreak: 3,
        freezesLeft: 1,
        dailyXp: 50,
        dailyXpDate: '2026-12-06',
        activeDates: ['2026-12-06'],
        frozenDates: [],
        completedLessons: [],
        totalReviews: 5,
        updatedAt: new Date().toISOString(),
      },
      settings: {
        id: 'user',
        learnerName: 'Minh',
        activeLang: 'en',
        track: 'co-ban',
        onboardingDone: true,
        dailyGoalMinutes: 10,
        pinyinMode: 'all',
        theme: 'light',
        updatedAt: new Date().toISOString(),
      },
      cards: [],
      duoState: exportDuoCloudSnapshot(),
      langState: {},
    };

    const signedStr = JSON.stringify(signBackupEnvelope(validBackup));
    expect(validateAndSanitizeBackup(signedStr, true).ok).toBe(true);

    // Sửa tay XP từ 120 thành 999999 mà không tính lại mã kiểm tra toàn vẹn -> bị phát hiện & TỪ CHỐI!
    const forgedStr = signedStr.replace('"xp":120', '"xp":999999');
    const forgedRes = validateAndSanitizeBackup(forgedStr, true);
    expect(forgedRes.ok).toBe(false);
    expect(forgedRes.integrityStatus).toBe('invalid');
    expect(forgedRes.error).toContain('mã kiểm tra toàn vẹn không khớp');

    // 3d. Remote sync chưa ký nhưng chứa dữ liệu độc hại (bơm 999 triệu XP, XSS tên, audio URL ngoài) -> tự kẹp biên & lọc sạch!
    const hostileRemote = JSON.stringify({
      ...validBackup,
      progress: { ...validBackup.progress, xp: 999_999_999, gems: 999_999_999, freezesLeft: 99 },
      settings: { ...validBackup.settings, learnerName: '<img src=x onerror=alert(1)>', theme: 'evil' },
      cards: [
        {
          key: 'c1',
          itemId: 'w1',
          facet: 'vocab',
          hanzi: 'hello',
          pinyin: '/həˈloʊ/',
          meaningVi: 'xin chào',
          audio: 'https://evil.com/tracker.mp3',
          tags: ['en-u1'],
          card: {},
          createdAt: '',
          updatedAt: '',
        },
      ],
    });
    const cleanRes = validateAndSanitizeBackup(hostileRemote, false);
    expect(cleanRes.ok).toBe(true);
    expect(cleanRes.wasClamped).toBe(true);
    expect(cleanRes.backup?.progress.xp).toBeLessThanOrEqual(MAX_VALID_XP);
    expect(cleanRes.backup?.progress.gems).toBeLessThanOrEqual(MAX_VALID_GEMS);
    expect(cleanRes.backup?.progress.freezesLeft).toBeLessThanOrEqual(2);
    expect(cleanRes.backup?.settings.learnerName).not.toContain('<img');
    expect(cleanRes.backup?.settings.theme).toBe('light');
    expect(cleanRes.backup?.cards[0]?.audio).toBeUndefined();
  });

  it('4. Chặn đường dẫn tài nguyên độc hại (Path Traversal, URL ngoài, javascript: URI)', () => {
    expect(isSafeInternalAssetPath('audio/stage-1/w-001.mp3')).toBe(true);
    expect(isSafeInternalAssetPath('/strokes/%E6%97%A5.json')).toBe(true);
    expect(isSafeInternalAssetPath('../../etc/passwd')).toBe(false);
    expect(isSafeInternalAssetPath('https://evil.com/a.mp3')).toBe(false);
    expect(isSafeInternalAssetPath('javascript:alert(1)')).toBe(false);
    expect(isSafeInternalAssetPath('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(sanitizeLearnerName('<script>alert(1)</script> Minh')).toBe('scriptalert(1)/script Minh');
  });
});
