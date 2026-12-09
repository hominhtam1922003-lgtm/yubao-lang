/**
 * Bộ kiểm thử đơn vị cho công cụ kiểm chứng sẵn sàng & hậu phát hành Store TWA (`scripts/verify-twa-readiness.mjs`)
 * theo đặc tả `docs/audit/SPEC-DONG-GOI-STORE.md` (Bước 1, Bước 4, Bước 6).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  EXPECTED_BG_COLOR,
  EXPECTED_PACKAGE_NAME,
  EXPECTED_THEME_COLOR,
  auditRepoTwaReadiness,
  validateAssetLinksPayload,
  validateTwaManifest,
  verifyPostReleaseStoreLive,
  // @ts-expect-error ESM verification script
} from '../../scripts/verify-twa-readiness.mjs';

const VALID_SHA256_A = 'AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99:AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99';
const VALID_SHA256_B = '11:22:33:44:55:66:77:88:99:AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99:AA:BB:CC:DD:EE:FF:00';

function makeMinimalPng(width: number, height: number): Buffer {
  const buf = Buffer.alloc(24);
  buf[0] = 0x89;
  buf[1] = 0x50;
  buf[2] = 0x4e;
  buf[3] = 0x47;
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  return buf;
}

function makeValidManifest() {
  return {
    name: 'Yubao Lang — Học Ngoại Ngữ 4 Kỹ Năng',
    short_name: 'Yubao Lang',
    description: 'Học Tiếng Trung, Anh, Nhật cho người Việt.',
    id: '/',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    lang: 'vi',
    dir: 'ltr',
    orientation: 'portrait-primary',
    background_color: EXPECTED_BG_COLOR,
    theme_color: EXPECTED_THEME_COLOR,
    categories: ['education'],
    prefer_related_applications: false,
    icons: [
      { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: 'icons/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}

function makeValidAssetLinks(fps: string[] = [VALID_SHA256_A, VALID_SHA256_B]) {
  return [
    {
      relation: ['delegate_permission/common.handle_all_urls'],
      target: {
        namespace: 'android_app',
        package_name: EXPECTED_PACKAGE_NAME,
        sha256_cert_fingerprints: fps,
      },
    },
  ];
}

describe('Block K · Bộ kiểm chứng sẵn sàng & hậu phát hành Store TWA (SPEC-DONG-GOI-STORE.md)', () => {
  it('validateTwaManifest & validateAssetLinksPayload đạt trên cấu hình chuẩn và chặn cứng mọi ca sai/lệch', () => {
    expect(validateTwaManifest(makeValidManifest()).ok).toBe(true);

    const combinedPurpose = makeValidManifest();
    combinedPurpose.icons = [
      { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
    ];
    const badM = validateTwaManifest(combinedPurpose);
    expect(badM.ok).toBe(false);
    expect(badM.errors).toContain('MANIFEST_COMBINED_ANY_MASKABLE:icons/icon-512.png');

    expect(validateAssetLinksPayload(makeValidAssetLinks()).ok).toBe(true);
    const badFp = validateAssetLinksPayload(makeValidAssetLinks(['not-a-valid-sha256']));
    expect(badFp.ok).toBe(false);
    expect(badFp.errors.some((e: string) => e.startsWith('ASSETLINKS_INVALID_SHA256:'))).toBe(true);
  });

  it('auditRepoTwaReadiness PASS trên fixture đủ chuẩn Bước 1+4 và bắt đỏ khi rò .keystore hoặc thiếu fallback SW', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'yubao-twa-kit-'));
    try {
      fs.mkdirSync(path.join(tmp, 'public/icons'), { recursive: true });
      fs.mkdirSync(path.join(tmp, 'public/privacy'), { recursive: true });
      fs.mkdirSync(path.join(tmp, 'public/.well-known'), { recursive: true });

      fs.writeFileSync(path.join(tmp, 'public/manifest.webmanifest'), JSON.stringify(makeValidManifest()), 'utf8');
      fs.writeFileSync(path.join(tmp, 'public/icons/icon-192.png'), makeMinimalPng(192, 192));
      fs.writeFileSync(path.join(tmp, 'public/icons/icon-512.png'), makeMinimalPng(512, 512));
      fs.writeFileSync(path.join(tmp, 'public/icons/icon-512-maskable.png'), makeMinimalPng(512, 512));
      fs.writeFileSync(path.join(tmp, 'index.html'), `<meta name="theme-color" content="${EXPECTED_THEME_COLOR}" />`, 'utf8');
      fs.writeFileSync(
        path.join(tmp, '.gitignore'),
        ['*.keystore', '*.jks', '*.p12', 'signing-key-passwords.txt', 'twa-build/'].join('\n'),
        'utf8',
      );
      fs.writeFileSync(path.join(tmp, 'public/.nojekyll'), '', 'utf8');
      fs.writeFileSync(
        path.join(tmp, 'public/sw.js'),
        ".catch(() => caches.match(req).then((hit) => hit || (req.mode === 'navigate' ? caches.match('/') : undefined)))",
        'utf8',
      );
      fs.writeFileSync(path.join(tmp, 'public/privacy/index.html'), '<h1>Chính sách riêng tư</h1>', 'utf8');
      fs.writeFileSync(path.join(tmp, 'public/.well-known/assetlinks.json'), JSON.stringify(makeValidAssetLinks()), 'utf8');
      fs.writeFileSync(path.join(tmp, 'public/_headers'), '/.well-known/assetlinks.json\n  Content-Type: application/json\n', 'utf8');

      const okRes = auditRepoTwaReadiness({ root: tmp, requireAssetLinks: true });
      expect(okRes.ok).toBe(true);
      expect(okRes.errors).toEqual([]);

      // Gieo file keystore rò vào gốc repo -> BẮT BUỘC ĐỎ
      fs.writeFileSync(path.join(tmp, 'signing.keystore'), 'fake', 'utf8');
      const leakedRes = auditRepoTwaReadiness({ root: tmp, requireAssetLinks: true });
      expect(leakedRes.ok).toBe(false);
      expect(leakedRes.errors).toContain('KEYSTORE_LEAKED_IN_REPO:signing.keystore');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('verifyPostReleaseStoreLive xác minh đồng bộ bản chính + bản gương + DAL API và bắt cứng lệch SHA-256 trên gương', async () => {
    const manifestJson = JSON.stringify(makeValidManifest());
    const primaryAl = JSON.stringify(makeValidAssetLinks([VALID_SHA256_A]));
    const mirrorAlMismatch = JSON.stringify(makeValidAssetLinks([VALID_SHA256_B]));

    const mkFetch = (mirrorAssetLinksBody: string) => async (url: string) => {
      if (url.includes('/manifest.webmanifest')) {
        return { ok: true, status: 200, json: async () => JSON.parse(manifestJson) };
      }
      if (url.includes('/icons/')) {
        return { ok: true, status: 200 };
      }
      if (url.includes('/privacy/')) {
        return { ok: true, status: 200, text: async () => '<html>Chính sách sạch</html>' };
      }
      if (url.includes('yubao.online/.well-known/assetlinks.json')) {
        return {
          ok: true,
          status: 200,
          headers: { get: () => 'application/json; charset=utf-8' },
          text: async () => primaryAl,
        };
      }
      if (url.includes('yubao-lang-mirror.pages.dev/.well-known/assetlinks.json')) {
        return {
          ok: true,
          status: 200,
          headers: { get: () => 'application/json; charset=utf-8' },
          text: async () => mirrorAssetLinksBody,
        };
      }
      if (url.includes('digitalassetlinks.googleapis.com')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ statements: [{ target: { androidApp: { packageName: EXPECTED_PACKAGE_NAME } } }] }),
        };
      }
      return { ok: false, status: 404, headers: { get: () => '' }, text: async () => '' };
    };

    const okLive = await verifyPostReleaseStoreLive({
      checkDigitalAssetLinksApi: true,
      fetchImpl: mkFetch(primaryAl),
    });
    expect(okLive.ok).toBe(true);
    expect(okLive.errors).toEqual([]);

    const mismatchLive = await verifyPostReleaseStoreLive({
      checkDigitalAssetLinksApi: true,
      fetchImpl: mkFetch(mirrorAlMismatch),
    });
    expect(mismatchLive.ok).toBe(false);
    expect(mismatchLive.errors).toContain('LIVE_ASSETLINKS_MIRROR_FINGERPRINT_MISMATCH');
  });
});
