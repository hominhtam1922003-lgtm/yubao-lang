// @vitest-environment happy-dom
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { isFirebaseConfigured, resolveFirebaseConfig } from './firebaseConfig';
import {
  escapeAttr,
  escapeHtml,
  renderSafeFormattedText,
  safeHref,
  sanitizeCssColor,
  sanitizeFreeText,
  sanitizeUrl,
} from '../utils/html';
import { renderAppShell } from '../components/AppShell';
import { ensureProgress, ensureSettings } from './srsEngine';
import {
  AES_GCM_ENVELOPE_PREFIX,
  LOCAL_ENVELOPE_PREFIX,
  decryptSensitiveRecordAesGcm,
  encryptSensitiveRecordAesGcm,
  isSealedLocalValue,
  migrateAllLegacySensitiveStorage,
  resetLocalCryptoKeyForTests,
  unsealLocalStorageValue,
} from './localDataCrypto';
import {
  resetStorageDiagnosticsForTests,
  safeScopedGetItem,
  safeScopedSetItem,
  safeStorageGetItem,
} from './storageGuard';
// @ts-expect-error ESM secret scanner script
import { scanRepoForHardcodedSecrets, scanTextForHardcodedSecrets } from '../../scripts/verify-no-hardcoded-secrets.mjs';
// @ts-expect-error ESM XSS static sanitization gate script
import { auditRepoXssSanitization, scanSourceForXssSinks } from '../../scripts/verify-xss-sanitization.mjs';

const ROOT = path.resolve(__dirname, '..', '..');

describe('Block K Wave 3 — An ninh & Chịu lỗi (YL-134, YL-133, YL-136, YL-119, YL-120, YL-121)', () => {
  it('YL-134: không còn Firebase API key hardcode trong repo, nạp qua env build-time & cổng qa:secrets chặn commit key trở lại', () => {
    // 1. Quét toàn bộ mã nguồn thật -> 0 khóa API / PEM / PAT hardcode
    const repoScan = scanRepoForHardcodedSecrets(ROOT);
    expect(repoScan.filesScanned).toBeGreaterThan(50);
    expect(repoScan.findings).toEqual([]);
    expect(repoScan.ok).toBe(true);

    // 2. Nạp cấu hình từ biến môi trường build-time: thiếu env -> an toàn (isFirebaseConfigured = false), đủ env -> hoạt động
    const emptyCfg = resolveFirebaseConfig({});
    expect(emptyCfg.apiKey).toBe('');
    expect(isFirebaseConfigured(emptyCfg)).toBe(false);

    const placeholderCfg = resolveFirebaseConfig({
      VITE_FIREBASE_API_KEY: 'CHUA-DIEN',
      VITE_FIREBASE_PROJECT_ID: 'demo',
      VITE_FIREBASE_APP_ID: '1:1:web:1',
    });
    expect(isFirebaseConfigured(placeholderCfg)).toBe(false);

    const envCfg = resolveFirebaseConfig({
      VITE_FIREBASE_API_KEY: 'AIzaSyTestMockOnly_EnvInjected123456',
      VITE_FIREBASE_AUTH_DOMAIN: 'example.firebaseapp.com',
      VITE_FIREBASE_PROJECT_ID: 'example-proj',
      VITE_FIREBASE_STORAGE_BUCKET: 'example.firebasestorage.app',
      VITE_FIREBASE_MESSAGING_SENDER_ID: '123456',
      VITE_FIREBASE_APP_ID: '1:123456:web:abcdef',
    });
    expect(isFirebaseConfigured(envCfg)).toBe(true);
    expect(envCfg.projectId).toBe('example-proj');

    // 3. Gieo thử 1 khóa AIza... thật vào mã nguồn non-test -> cổng PHẢI BẮT ĐƯỢC NGAY
    const syntheticKey = ['AIza', 'SyLeakedKeyReintroduced9988776655'].join('');
    const leaked = scanTextForHardcodedSecrets(
      `export const k = '${syntheticKey}';`,
      'src/services/firebaseConfig.ts',
    );
    expect(leaked.length).toBe(1);
    expect(leaked[0].ruleId).toBe('GOOGLE_OR_FIREBASE_API_KEY');

    // 4. Xác nhận CI deploy-pages.yml đã cắm `npm run qa:secrets` và truyền VITE_FIREBASE_API_KEY từ secrets
    const deployYml = fs.readFileSync(path.join(ROOT, '.github/workflows/deploy-pages.yml'), 'utf8');
    expect(deployYml).toContain('npm run qa:secrets');
    expect(deployYml).toContain('secrets.VITE_FIREBASE_API_KEY');
    expect(fs.existsSync(path.join(ROOT, '.env.example'))).toBe(true);
  });

  it('YL-133: bảo vệ dữ liệu học nhạy cảm trong trình duyệt (localStorage ybsec1 + Web Crypto AES-256-GCM), migration 0 mất dữ liệu cũ & phát hiện sửa lậu', async () => {
    const store = new Map<string, string>();
    const memStorage = {
      get length() {
        return store.size;
      },
      clear: () => store.clear(),
      getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
      key: (i: number) => Array.from(store.keys())[i] ?? null,
      removeItem: (k: string) => {
        store.delete(k);
      },
      setItem: (k: string, v: string) => {
        store.set(k, String(v));
      },
    };
    const origDesc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: memStorage });
    try {
      localStorage.clear();
      resetStorageDiagnosticsForTests();
      resetLocalCryptoKeyForTests();

      // 1. Ghi-đọc vòng tròn qua storageGuard: giá trị lưu trên đĩa phải được bọc `ybsec1:` (không lộ plaintext)
      const sensitivePayload = JSON.stringify({
        learnerName: 'Bé Minh Anh',
        phone: '+84901234567',
        mistakes: ['你好', '谢谢'],
        xp: 420,
      });
      expect(safeScopedSetItem('yubao-family-roster-v1', sensitivePayload, 'test:yl133')).toBe(true);
      const rawOnDisk = localStorage.getItem('yubao-family-roster-v1');
      expect(rawOnDisk).toBeTruthy();
      expect(isSealedLocalValue(rawOnDisk)).toBe(true);
      expect(rawOnDisk!.startsWith(LOCAL_ENVELOPE_PREFIX)).toBe(true);
      expect(rawOnDisk).not.toContain('Bé Minh Anh');
      expect(rawOnDisk).not.toContain('+84901234567');

      // Đọc lại (kể cả khi xóa RAM buffer) -> khớp nguyên văn 100%
      resetStorageDiagnosticsForTests();
      expect(safeScopedGetItem('yubao-family-roster-v1')).toBe(sensitivePayload);

      // 2. Sửa lậu 1 byte ở giữa bản mã `ybsec1:` (không nằm ở bit padding cuối base64) -> từ chối đọc với `tampered: true`
      const midIdx = LOCAL_ENVELOPE_PREFIX.length + 12;
      const flipped =
        rawOnDisk!.slice(0, midIdx) +
        (rawOnDisk![midIdx] === 'A' ? 'B' : 'A') +
        rawOnDisk!.slice(midIdx + 1);
      const tamperedRes = unsealLocalStorageValue('yubao-family-roster-v1', flipped);
      expect(tamperedRes.ok).toBe(false);
      expect(tamperedRes.tampered).toBe(true);

      // 3. Migration không mất dữ liệu cũ: dữ liệu plaintext cũ được đọc nguyên vẹn và tự nâng cấp tại chỗ sang `ybsec1:`
      const legacyKey = 'yubao-brain-irt-v2:zh';
      const legacyJson = JSON.stringify({ theta: { listen: 0.75 }, attempts: 18, note: 'hồ sơ cũ' });
      localStorage.setItem(legacyKey, legacyJson);
      resetStorageDiagnosticsForTests();
      expect(safeStorageGetItem(legacyKey)).toBe(legacyJson);
      const upgradedOnDisk = localStorage.getItem(legacyKey);
      expect(isSealedLocalValue(upgradedOnDisk)).toBe(true);
      expect(upgradedOnDisk).not.toContain('hồ sơ cũ');

      // 4. Migration hàng loạt toàn bộ khóa nhạy cảm cũ trong localStorage
      localStorage.setItem('yubao-family-snap-v1:child-1', JSON.stringify({ child: 'An', band: '4-6' }));
      const mig = migrateAllLegacySensitiveStorage();
      expect(mig.migrated).toBeGreaterThanOrEqual(1);
      expect(mig.failed).toBe(0);
      expect(isSealedLocalValue(localStorage.getItem('yubao-family-snap-v1:child-1'))).toBe(true);
      resetStorageDiagnosticsForTests();
      expect(JSON.parse(safeStorageGetItem('yubao-family-snap-v1:child-1')!)).toEqual({ child: 'An', band: '4-6' });

      // 5. Lớp mã hóa bất đồng bộ chuẩn Web Crypto AES-256-GCM cho bản ghi IndexedDB + migration bản ghi cũ
      const secretRecord = { id: 'user', learnerName: 'Linh Chi', ageBand: '7-11', xp: 980 };
      const encrypted = await encryptSensitiveRecordAesGcm('idb:settings', secretRecord);
      expect(encrypted.startsWith(AES_GCM_ENVELOPE_PREFIX)).toBe(true);
      expect(encrypted).not.toContain('Linh Chi');
      const decrypted = await decryptSensitiveRecordAesGcm<typeof secretRecord>('idb:settings', encrypted);
      expect(decrypted.ok).toBe(true);
      expect(decrypted.migratedFromLegacy).toBe(false);
      expect(decrypted.data).toEqual(secretRecord);

      // Sai namespace AAD -> AES-GCM từ chối giải mã
      const wrongAad = await decryptSensitiveRecordAesGcm<typeof secretRecord>('idb:other', encrypted);
      expect(wrongAad.ok).toBe(false);
      expect(wrongAad.tampered).toBe(true);

      // Bản ghi IndexedDB cũ dạng object plaintext -> đọc giữ nguyên và báo `migratedFromLegacy: true`
      const legacyIdb = await decryptSensitiveRecordAesGcm<typeof secretRecord>('idb:settings', secretRecord);
      expect(legacyIdb.ok).toBe(true);
      expect(legacyIdb.migratedFromLegacy).toBe(true);
      expect(legacyIdb.data).toEqual(secretRecord);
    } finally {
      if (origDesc) Object.defineProperty(globalThis, 'localStorage', origDesc);
    }
  });

  it('YL-136: một đường escape/sanitize duy nhất (src/utils/html.ts) chặn toàn bộ payload XSS mẫu, URL độc hại, CSS injection & quét sạch toàn kho', async () => {
    // 1. Cổng tĩnh quét 100% file nguồn src/: 0 điểm nội suy tự do chưa escape & 0 hàm escapeHtml viết lại rải rác
    const repoAudit = auditRepoXssSanitization(ROOT);
    expect(repoAudit.filesScanned).toBeGreaterThan(60);
    expect(repoAudit.findings).toEqual([]);
    expect(repoAudit.ok).toBe(true);

    // Gieo thử 1 dòng nội suy tên người dùng chưa escape + 1 hàm escape trùng -> cổng PHẢI BẮT ĐƯỢC NGAY
    const seededBad = scanSourceForXssSinks(
      [
        'function escapeHtml(s: string) { return s; }',
        'el.innerHTML = `<div>${user.displayName}</div><img src="${user.photoURL}" />`;',
      ].join('\n'),
      'src/screens/FakeScreen.ts',
    );
    expect(seededBad.some((f: { ruleId: string }) => f.ruleId === 'DUPLICATE_ESCAPE_HELPER')).toBe(true);
    expect(seededBad.some((f: { ruleId: string }) => f.ruleId === 'UNESCAPED_FREEFORM_INTERPOLATION')).toBe(true);
    expect(seededBad.some((f: { ruleId: string }) => f.ruleId === 'UNSANITIZED_URL_ATTR')).toBe(true);

    // 2. Bộ payload tấn công XSS kinh điển (HTML tags, event handlers, backtick breakout, BiDi spoof, javascript:/data: URLs, CSS injection)
    const payloads = [
      '<script>window.__xss=1</script>',
      '<img src=x onerror="alert(1)">',
      '<svg/onload=alert(1)>',
      '"><iframe src="javascript:alert(1)"></iframe>',
      '`onfocus=alert(1)`',
      'Bé An \u202E<script>steal()</script>',
    ];
    for (const p of payloads) {
      const escaped = sanitizeFreeText(p);
      expect(escaped).not.toContain('<script');
      expect(escaped).not.toContain('<img');
      expect(escaped).not.toContain('<svg');
      expect(escaped).not.toContain('<iframe');
      expect(escaped).not.toContain('`');
      expect(escaped).not.toContain('\u202E');

      // Kiểm chứng render thật trên DOM: 0 phần tử thực thi được sinh ra
      const box = document.createElement('div');
      box.innerHTML = `<span title="${escapeAttr(p)}">${renderSafeFormattedText(p)}</span>`;
      expect(box.querySelector('script, img, svg, iframe')).toBeNull();
    }

    // URL & CSS sanitizer
    expect(safeHref('javascript:alert(1)')).toBe('#/');
    expect(safeHref('JaVa\tScRiPt:alert(1)')).toBe('#/');
    expect(safeHref('data:text/html,<script>alert(1)</script>')).toBe('#/');
    expect(safeHref('//evil.example.com/phish')).toBe('#/');
    expect(safeHref('#/profile')).toBe('#/profile');
    expect(sanitizeUrl('https://yubao.online/help', { allowExternalHttps: true })).toBe('https://yubao.online/help');
    expect(sanitizeUrl('http://insecure.example.com', { allowExternalHttps: true })).toBe('#/');
    expect(sanitizeCssColor('#fff;background:url(javascript:alert(1))')).toBe('#2563EB');
    expect(sanitizeCssColor('#0F766E')).toBe('#0F766E');
    expect(escapeHtml('a`b')).toBe('a&#96;b');

    // 3. Render thật AppShell với tên người học chứa payload XSS -> 0 script/img/svg sinh trong DOM
    const root = document.createElement('div');
    const [progress, settings] = await Promise.all([ensureProgress(), ensureSettings()]);
    renderAppShell({
      root,
      lang: 'zh',
      progress,
      settings: { ...settings, learnerName: '<img src=x onerror=alert(1)><script>alert(2)</script>' },
    });
    expect(root.querySelector('script')).toBeNull();
    expect(root.querySelector('img[onerror]')).toBeNull();
    expect(root.querySelector('[href^="javascript:"]')).toBeNull();
  });
});
