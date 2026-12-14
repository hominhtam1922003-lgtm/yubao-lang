// @vitest-environment happy-dom
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import {
  getCdnStatus,
  probeCdnReachability,
  resetCdnStatusForTests,
} from './cdnResilience';
import {
  fetchSealedContentResult,
  resetVaultCacheForTests,
  resetVaultFetchThrottle,
  sealContentJsonToBytes,
} from './contentVault';
import { SW_AUDIO_CACHE_NAME, SW_CACHE_NAME } from '../config/releaseVersion';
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
import {
  getDb,
  readRawIdbRecord,
  resetDbHandle,
  writeRawIdbRecordForTests,
} from './db';
import { ensureProgress, ensureSettings, saveSettings } from './srsEngine';
import {
  AES_GCM_ENVELOPE_PREFIX,
  LOCAL_ENVELOPE_PREFIX,
  decryptSensitiveRecordAesGcm,
  encryptSensitiveRecordAesGcm,
  getOrCreateNonExtractableAesKey,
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
import {
  KNOWN_DOMAIN_EXPIRY_ISO,
  evaluateExpiryThreshold,
  parseRdapExpiration,
  verifyDomainAndTls,
  // @ts-expect-error ESM domain & TLS monitor script
} from '../../scripts/verify-domain-tls.mjs';
// @ts-expect-error ESM Cloudflare Pages mirror parity script
import { verifyMirrorParity } from '../../scripts/verify-mirror-parity.mjs';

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

      // 5. Khoá AES-256-GCM PHẢI là non-extractable (`extractable === false`) & KHÔNG có khoá plaintext trong localStorage
      const aesKey = await getOrCreateNonExtractableAesKey();
      expect(aesKey).not.toBeNull();
      expect(aesKey!.extractable).toBe(false);
      expect(localStorage.getItem('yubao-vault-material-v1')).toBeNull();
      await expect(crypto.subtle.exportKey('raw', aesKey!)).rejects.toThrow();

      // 6. Đường ghi/đọc THẬT qua IndexedDB (`db.ts` + `saveSettings` / `ensureSettings` / `ensureProgress`):
      //    đọc THÔ trực tiếp từ store nền KHÔNG thấy nội dung gốc mà chỉ thấy phong bì `yb-aesgcm-v1:`
      resetDbHandle();
      const savedSettings = await saveSettings({
        learnerName: 'Bé Minh Anh',
        ageBand: '7-11',
        reason: 'học tiếng Trung tại nhà',
        onboardingDone: true,
      });
      expect(savedSettings.learnerName).toBe('Bé Minh Anh');

      const rawSettings = (await readRawIdbRecord('settings', 'user')) as { id?: string; __enc?: string } | undefined;
      expect(rawSettings).toBeTruthy();
      expect(rawSettings?.id).toBe('user');
      expect(typeof rawSettings?.__enc).toBe('string');
      expect(rawSettings!.__enc!.startsWith(AES_GCM_ENVELOPE_PREFIX)).toBe(true);
      const rawSettingsStr = JSON.stringify(rawSettings);
      expect(rawSettingsStr).not.toContain('Bé Minh Anh');
      expect(rawSettingsStr).not.toContain('học tiếng Trung tại nhà');
      expect(rawSettingsStr).not.toContain('7-11');

      // Đọc qua đường app thật (`ensureSettings`) -> giải mã nguyên vẹn 100%, kể cả sau khi xóa cache khoá trong RAM (nạp lại CryptoKey từ yubao-keystore-v1)
      resetLocalCryptoKeyForTests();
      const loadedSettings = await ensureSettings();
      expect(loadedSettings.learnerName).toBe('Bé Minh Anh');
      expect(loadedSettings.ageBand).toBe('7-11');
      expect(loadedSettings.reason).toBe('học tiếng Trung tại nhà');

      // Đường ghi qua `db.transaction(['cards', 'progress', 'settings'], 'readwrite')` (đường restore backup trong authService)
      const db = await getDb();
      const progressNow = await ensureProgress();
      const tx = db.transaction(['cards', 'progress', 'settings'], 'readwrite');
      await tx.objectStore('progress').put({
        ...progressNow,
        xp: 777,
        completedLessons: ['secret-lesson-zh-99'],
      });
      await tx.done;

      const rawProgress = (await readRawIdbRecord('progress', 'main')) as { id?: string; __enc?: string } | undefined;
      expect(rawProgress?.__enc?.startsWith(AES_GCM_ENVELOPE_PREFIX)).toBe(true);
      expect(JSON.stringify(rawProgress)).not.toContain('secret-lesson-zh-99');
      expect(JSON.stringify(rawProgress)).not.toContain('"xp":777');
      expect(JSON.stringify(rawProgress)).not.toContain('"xp"');
      const loadedProgress = await ensureProgress();
      expect(loadedProgress.xp).toBe(777);
      expect(loadedProgress.completedLessons).toContain('secret-lesson-zh-99');

      // 7. Di trú không mất dữ liệu cũ trên IndexedDB: ghi thẳng bản ghi plaintext cũ vào store nền -> đọc lên nguyên vẹn & tự nâng cấp sang AES-256-GCM
      await writeRawIdbRecordForTests('settings', {
        id: 'user',
        learnerName: 'Hồ Sơ Cũ',
        activeLang: 'zh',
        track: 'co-ban',
        onboardingDone: true,
        dailyGoalMinutes: 10,
        pinyinMode: 'all',
        theme: 'light',
        updatedAt: '2026-01-01T00:00:00.000Z',
      });
      const migratedSettings = await ensureSettings();
      expect(migratedSettings.learnerName).toBe('Hồ Sơ Cũ');
      const upgradedRawIdb = (await readRawIdbRecord('settings', 'user')) as { __enc?: string } | undefined;
      expect(upgradedRawIdb?.__enc?.startsWith(AES_GCM_ENVELOPE_PREFIX)).toBe(true);
      expect(JSON.stringify(upgradedRawIdb)).not.toContain('Hồ Sơ Cũ');

      // 8. Kiểm định thêm helper AES-GCM trực tiếp (sai namespace AAD -> từ chối)
      const secretRecord = { id: 'user', learnerName: 'Linh Chi', ageBand: '7-11', xp: 980 };
      const encrypted = await encryptSensitiveRecordAesGcm('idb:settings', secretRecord);
      expect(encrypted.startsWith(AES_GCM_ENVELOPE_PREFIX)).toBe(true);
      expect(encrypted).not.toContain('Linh Chi');
      const wrongAad = await decryptSensitiveRecordAesGcm<typeof secretRecord>('idb:other', encrypted);
      expect(wrongAad.ok).toBe(false);
      expect(wrongAad.tampered).toBe(true);

      const legacyIdb = await decryptSensitiveRecordAesGcm<typeof secretRecord>('idb:settings', secretRecord);
      expect(legacyIdb.ok).toBe(true);
      expect(legacyIdb.migratedFromLegacy).toBe(true);
      expect(legacyIdb.data).toEqual(secretRecord);
    } finally {
      resetDbHandle();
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

  it('YL-119: khi GitHub Pages/CDN trả HTTP 503 hoặc mất mạng -> báo lỗi rõ trên UI & vẫn tiếp tục học offline từ cache SW + contentVault', async () => {
    resetCdnStatusForTests();
    resetVaultCacheForTests();
    resetVaultFetchThrottle();

    // 1. Kiểm định Service Worker: khi CDN trả HTTP 503 (resolve chứ không reject!), SW PHẢI trả lại bản đệm từ CACHE_NAME
    const swCode = fs.readFileSync(path.join(ROOT, 'public/sw.js'), 'utf8');
    const store = new Map<string, Map<string, Response>>();
    const mockCaches = {
      open: async (name: string) => {
        if (!store.has(name)) store.set(name, new Map());
        const m = store.get(name)!;
        return {
          match: async (req: Request) => m.get(req.url),
          put: async (req: Request, res: Response) => {
            m.set(req.url, res);
          },
          addAll: async () => {},
          keys: async () => Array.from(m.keys()).map((u) => new Request(u)),
          delete: async (req: Request) => m.delete(req.url),
        };
      },
      match: async (req: Request) => {
        for (const m of store.values()) {
          if (m.has(req.url)) return m.get(req.url);
        }
        return undefined;
      },
      keys: async () => Array.from(store.keys()),
      delete: async (k: string) => store.delete(k),
    };
    let cdnDown = false;
    const mockSwFetch = async () => {
      if (cdnDown) return new Response('GitHub Pages 503 Outage', { status: 503 });
      return new Response('YBC1_CACHED_LESSON', { status: 200 });
    };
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
      caches: mockCaches,
      fetch: mockSwFetch,
      URL,
      Request,
      Response,
      Promise,
      Set,
    });

    const lessonReq = new Request('https://yubao.online/content/stage-1/words.ybc', { method: 'GET' });
    // Lần 1 (online): nạp thành công & lưu vào CACHE_NAME
    let p1: Promise<Response> | null = null;
    listeners.fetch({ request: lessonReq, respondWith: (p: Promise<Response>) => { p1 = p; } });
    const r1 = await p1!;
    expect(r1.status).toBe(200);
    expect(store.get(SW_CACHE_NAME)?.has(lessonReq.url)).toBe(true);

    // Lần 2 (GitHub Pages trả 503): SW tự rơi về bản đệm 200 để tiếp tục học offline
    cdnDown = true;
    let p2: Promise<Response> | null = null;
    listeners.fetch({ request: lessonReq, respondWith: (p: Promise<Response>) => { p2 = p; } });
    const r2 = await p2!;
    expect(r2.status).toBe(200);
    expect(await r2.text()).toBe('YBC1_CACHED_LESSON');

    // 2. contentVault + cdnResilience + AppShell: khi CDN sập 503 -> hiện banner rõ ràng & vẫn trả bài từ cache
    const origFetch = globalThis.fetch;
    try {
      const sampleJson = JSON.stringify([{ id: 'w-1', hanzi: '你好', pinyin: 'nǐ hǎo', meaningVi: 'Xin chào' }]);
      const sealed = sealContentJsonToBytes('content/stage-1/words.json', sampleJson);

      // Lượt đầu tải thành công
      globalThis.fetch = (async () => new Response(sealed.slice().buffer, { status: 200 })) as typeof fetch;
      const first = await fetchSealedContentResult<Array<{ id: string }>>('content/stage-1/words.json');
      expect(first.status).toBe('ok');
      expect(getCdnStatus().mode).toBe('online');

      // CDN sập trả 503 khi thử làm mới (`bypassCache: true`) -> chuyển trạng thái `cdn-outage` NHƯNG vẫn trả dữ liệu cache
      globalThis.fetch = (async () => new Response('Service Unavailable', { status: 503 })) as typeof fetch;
      const offlineContinue = await fetchSealedContentResult<Array<{ id: string }>>('content/stage-1/words.json', {
        bypassCache: true,
      });
      expect(offlineContinue.status).toBe('ok');
      if (offlineContinue.status === 'ok') {
        expect(offlineContinue.source).toBe('cache');
        expect(offlineContinue.data[0].id).toBe('w-1');
      }
      expect(getCdnStatus().mode).toBe('cdn-outage');
      expect(getCdnStatus().message).toContain('HTTP 503');

      // AppShell hiển thị banner cảnh báo rõ ràng cho người học
      const root = document.createElement('div');
      const [progress, settings] = await Promise.all([ensureProgress(), ensureSettings()]);
      renderAppShell({ root, lang: 'zh', progress, settings });
      const banner = root.querySelector('[data-shell-cdn-outage]');
      expect(banner).not.toBeNull();
      expect(banner?.textContent).toContain('offline');

      // Probe hồi phục khi CDN trả 200 trở lại
      const recovered = await probeCdnReachability((async () => new Response('{}', { status: 200 })) as typeof fetch);
      expect(recovered.mode).toBe('online');
      expect(fs.existsSync(path.join(ROOT, 'docs/ops/CDN-FAILOVER-PROPOSAL.md'))).toBe(true);
      expect(fs.existsSync(path.join(ROOT, 'docs/audit/RUNBOOK-FAILOVER.md'))).toBe(true);
      expect(fs.existsSync(path.join(ROOT, 'public/404.html'))).toBe(true);

      const runbook = fs.readFileSync(path.join(ROOT, 'docs/audit/RUNBOOK-FAILOVER.md'), 'utf8');
      expect(runbook).toContain('Cloudflare Pages');
      expect(runbook).toContain('185.199.108.153');
      expect(runbook).toContain('Failback');

      const deployYml = fs.readFileSync(path.join(ROOT, '.github/workflows/deploy-pages.yml'), 'utf8');
      expect(deployYml).toContain('wrangler pages deploy');

      // 3. Cổng đối chiếu bản gương (`verify-mirror-parity.mjs`): PASS khi khớp & FAIL ngay khi lệch release-meta hoặc words.json bị 200
      const swText = fs.readFileSync(path.join(ROOT, 'public/sw.js'), 'utf8');
      const cryptoMod = await import('node:crypto');
      const swHash = cryptoMod.createHash('sha256').update(swText).digest('hex');
      const sharedMeta = {
        schemaVersion: 1,
        releaseId: `${SW_CACHE_NAME}:abcdef1`,
        bundleDigest: 'digest-abc',
        commitSha: 'abcdef1234567890abcdef1234567890abcdef12',
        shortSha: 'abcdef1',
        releaseNum: 12,
        swCacheName: SW_CACHE_NAME,
        strokesCacheName: 'yubao-lang-strokes-v12',
        audioCacheName: SW_AUDIO_CACHE_NAME,
        contentVaultVer: '20261209-v12',
        swSha256: swHash,
        indexSha256: 'idx-abc',
        contentYbcCount: 51,
        strokeFilesCount: 1588,
        audioFilesCount: 17820,
        audioManifestCount: 3,
      };
      const sharedMan = {
        releaseId: sharedMeta.releaseId,
        bundleDigest: sharedMeta.bundleDigest,
        swCacheName: sharedMeta.swCacheName,
        contentVaultVer: sharedMeta.contentVaultVer,
        audioCacheName: sharedMeta.audioCacheName,
      };
      const ybcBytes = new Uint8Array(64);
      ybcBytes.set([0x59, 0x42, 0x43, 0x31]); // YBC1
      const fakeMp3 = new Uint8Array(512).fill(0x49);

      const makeMockFetch = (overrideMeta: Record<string, unknown> = {}, exposeRawJson = false): typeof fetch =>
        (async (input: RequestInfo | URL) => {
          const url = String(input);
          if (url.startsWith('https://yubao.online/release-meta.json')) {
            return new Response(JSON.stringify(sharedMeta), { status: 200 });
          }
          if (url.startsWith('https://mirror.pages.dev/release-meta.json')) {
            return new Response(JSON.stringify({ ...sharedMeta, ...overrideMeta }), { status: 200 });
          }
          if (url.startsWith('https://mirror.pages.dev/release-manifest.json')) {
            return new Response(JSON.stringify(sharedMan), { status: 200 });
          }
          if (url.startsWith('https://mirror.pages.dev/sw.js')) {
            return new Response(swText, { status: 200 });
          }
          if (url.startsWith('https://mirror.pages.dev/?')) {
            return new Response('<html><head><title>Yubao Lang</title><meta property="og:image" content="/icons/og-yubao-lang.png"></head></html>', { status: 200 });
          }
          if (url.includes('/words.json')) {
            return new Response(exposeRawJson ? '[]' : 'Not Found', { status: exposeRawJson ? 200 : 404 });
          }
          if (url.includes('.ybc')) {
            return new Response(ybcBytes, { status: 200 });
          }
          if (url.includes('/strokes/')) {
            return new Response(JSON.stringify({ strokes: ['M0 0 L10 10'], medians: [[[0, 0]]] }), { status: 200 });
          }
          if (url.includes('/audio/zh/manifest.json')) {
            return new Response(JSON.stringify({ files: ['sample.mp3'] }), { status: 200 });
          }
          if (url.includes('/audio/zh/sample.mp3')) {
            return new Response(fakeMp3, { status: 200 });
          }
          return new Response('Not Found', { status: 404 });
        }) as typeof fetch;

      const parityPass = await verifyMirrorParity({
        primaryUrl: 'https://yubao.online',
        mirrorUrl: 'https://mirror.pages.dev',
        requireExactSha: true,
        fetchImpl: makeMockFetch(),
      });
      expect(parityPass.ok).toBe(true);
      expect(parityPass.checks.sampleAudioMp3Status).toBe(200);

      // Gieo lỗi lệch bản & lộ words.json 200 -> cổng phải chặn đỏ
      const parityDrift = await verifyMirrorParity({
        primaryUrl: 'https://yubao.online',
        mirrorUrl: 'https://mirror.pages.dev',
        requireExactSha: true,
        fetchImpl: makeMockFetch({ commitSha: '0000000000000000000000000000000000000000', audioFilesCount: 100 }, true),
      });
      expect(parityDrift.ok).toBe(false);
      const driftCodes = parityDrift.issues.map((x: { code: string }) => x.code);
      expect(driftCodes).toContain('RELEASE_META_PARITY_MISMATCH');
      expect(driftCodes).toContain('MIRROR_RAW_JSON_EXPOSED');
    } finally {
      globalThis.fetch = origFetch;
      resetCdnStatusForTests();
      resetVaultCacheForTests();
    }
  });

  it('YL-120 + YL-121: giám sát hạn tên miền yubao.online (30/11/2027) & hạn chứng chỉ HTTPS (<60 ngày cảnh báo) đã cắm vào cron 6 giờ', async () => {
    // 1. Parse RDAP chuẩn & đánh giá ngưỡng 60 ngày
    const parsedExp = parseRdapExpiration({
      events: [
        { eventAction: 'registration', eventDate: '2025-11-30T00:00:00Z' },
        { eventAction: 'expiration', eventDate: '2027-11-30T23:59:59Z' },
      ],
    });
    expect(parsedExp).toBe('2027-11-30T23:59:59.000Z');
    expect(KNOWN_DOMAIN_EXPIRY_ISO).toBe('2027-11-30T23:59:59.000Z');

    const nowHealthy = Date.parse('2026-12-09T08:00:00Z');
    // Cả tên miền lẫn TLS đều > 60 ngày -> PASS
    const healthy = await verifyDomainAndTls({
      domain: 'yubao.online',
      warnDays: 60,
      nowMs: nowHealthy,
      fetchImpl: (async () =>
        new Response(
          JSON.stringify({ events: [{ eventAction: 'expiration', eventDate: '2027-11-30T23:59:59Z' }] }),
          { status: 200 },
        )) as typeof fetch,
      tlsProbeImpl: async () => ({
        ok: true,
        authorized: true,
        subjectCN: 'yubao.online',
        issuerCN: 'Let’s Encrypt',
        validTo: '2027-03-01T00:00:00.000Z',
        error: null,
      }),
    });
    expect(healthy.ok).toBe(true);
    expect(healthy.domainCheck.source).toBe('rdap-live');
    expect(healthy.domainCheck.daysRemaining).toBeGreaterThan(300);
    expect(healthy.tlsCheck.daysRemaining).toBeGreaterThan(60);

    // 2. Ca tên miền còn 45 ngày (< 60 ngày) + chứng chỉ HTTPS còn 25 ngày (< 60 ngày) -> BẬT CẢNH BÁO CẢ 2 MÃ
    const nowSoon = Date.parse('2027-10-16T08:00:00Z'); // còn ~45.6 ngày tới 30/11/2027
    const expiring = await verifyDomainAndTls({
      domain: 'yubao.online',
      warnDays: 60,
      nowMs: nowSoon,
      // Giả lập RDAP lỗi mạng -> vẫn phải tự đối chiếu mốc xác minh 30/11/2027 và phát cảnh báo < 60 ngày
      fetchImpl: (async () => {
        throw new Error('RDAP timeout');
      }) as typeof fetch,
      tlsProbeImpl: async () => ({
        ok: true,
        authorized: true,
        subjectCN: 'yubao.online',
        issuerCN: 'Let’s Encrypt',
        validTo: '2027-11-10T08:00:00.000Z', // còn 25 ngày
        error: null,
      }),
    });
    expect(expiring.ok).toBe(false);
    const codes = expiring.issues.map((i: { code: string }) => i.code);
    expect(codes).toContain('DOMAIN_EXPIRING_SOON');
    expect(codes).toContain('TLS_CERT_EXPIRING_SOON');

    // 3. Chứng chỉ HTTPS đã hết hạn / không tin cậy -> BÁO ĐỎ NGAY
    const expiredTls = evaluateExpiryThreshold({
      label: 'HTTPS',
      expiresAtIso: '2026-12-01T00:00:00Z',
      warnDays: 60,
      nowMs: nowHealthy,
    });
    expect(expiredTls.ok).toBe(false);
    expect(expiredTls.status).toBe('expired');

    // 4. Xác nhận workflow giám sát 6 giờ (`monitor-live.yml`) đã cắm `verify-domain-tls.mjs --warn-days 60`
    const monitorYml = fs.readFileSync(path.join(ROOT, '.github/workflows/monitor-live.yml'), 'utf8');
    expect(monitorYml).toContain('cron: "0 */6 * * *"');
    expect(monitorYml).toContain('scripts/verify-domain-tls.mjs');
    expect(monitorYml).toContain('--warn-days 60');
  });
});
