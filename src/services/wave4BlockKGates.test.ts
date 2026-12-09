// @vitest-environment happy-dom
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error ESM asset census & OG/icon build gate script
import { verifyBuildAssets } from '../../scripts/verify-build-assets.mjs';

const ROOT = path.resolve(__dirname, '..', '..');

describe('Block K Wave 4 — Asset Gate (DT2-047), K-Anonymity (YL-137) & SW Media Purge (YL-056)', () => {
  it('DT2-047: index.html & manifest.webmanifest nối đủ og:*/twitter:*/apple-touch-icon/icon-512 (0 file mồ côi) và cổng đỏ ngay khi thiếu thẻ hoặc rơi icon mồ côi', () => {
    // 1. Kiểm tra kho thật: 0 lỗi, 0 icon mồ côi, đúng kích thước PNG chuẩn
    const live = verifyBuildAssets({ root: ROOT, distMode: false });
    expect(live.issues).toEqual([]);
    expect(live.ok).toBe(true);
    expect(live.orphanIcons).toEqual([]);
    expect(live.diskIconsCount).toBeGreaterThanOrEqual(4);
    expect(live.imageDimensions['icons/og-yubao-world.png']).toEqual({ width: 1200, height: 630 });
    expect(live.imageDimensions['icons/icon-512.png']).toEqual({ width: 512, height: 512 });
    expect(live.imageDimensions['icons/icon-192.png']).toEqual({ width: 192, height: 192 });

    // 2. Xác nhận CI deploy-pages.yml & vite.config.ts đã cắm cổng kiểm bản build DT2-047
    const deployYml = fs.readFileSync(path.join(ROOT, '.github/workflows/deploy-pages.yml'), 'utf8');
    expect(deployYml).toContain('npm run qa:assets');
    expect(deployYml).toContain('npm run qa:assets:dist');
    const viteCfg = fs.readFileSync(path.join(ROOT, 'vite.config.ts'), 'utf8');
    expect(viteCfg).toContain('DT2-047');

    // 3. Gieo lỗi trên bản dựng giả lập `dist/`: (a) thiếu thẻ og:image & twitter:card, (b) thiếu icon-512 trong manifest, (c) rơi 1 icon mồ côi
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'yb-dt2047-'));
    try {
      fs.mkdirSync(path.join(tmp, 'dist', 'icons'), { recursive: true });
      for (const f of ['og-yubao-world.png', 'icon-512.png', 'icon-192.png', 'bao-icon.svg']) {
        fs.copyFileSync(path.join(ROOT, 'public', 'icons', f), path.join(tmp, 'dist', 'icons', f));
      }
      // Bản sạch ban đầu -> PASS
      fs.copyFileSync(path.join(ROOT, 'index.html'), path.join(tmp, 'dist', 'index.html'));
      fs.copyFileSync(path.join(ROOT, 'public', 'manifest.webmanifest'), path.join(tmp, 'dist', 'manifest.webmanifest'));
      expect(verifyBuildAssets({ root: tmp, distMode: true }).ok).toBe(true);

      // Gieo lỗi 1: gỡ thẻ og:image và twitter:card khỏi dist/index.html -> cổng PHẢI ĐỎ
      const brokenHtml = fs
        .readFileSync(path.join(tmp, 'dist', 'index.html'), 'utf8')
        .replace(/<meta[^>]+og:image[^>]*>/gi, '')
        .replace(/<meta[^>]+twitter:card[^>]*>/gi, '');
      fs.writeFileSync(path.join(tmp, 'dist', 'index.html'), brokenHtml, 'utf8');
      const missMeta = verifyBuildAssets({ root: tmp, distMode: true });
      expect(missMeta.ok).toBe(false);
      expect(missMeta.issues.some((i: { code: string; tag?: string }) => i.code === 'MISSING_OG_META' && i.tag === 'og:image')).toBe(true);
      expect(missMeta.issues.some((i: { code: string; tag?: string }) => i.code === 'MISSING_TWITTER_META' && i.tag === 'twitter:card')).toBe(true);

      // Gieo lỗi 2: phục hồi HTML nhưng bỏ icon-512 khỏi manifest & thả thêm 1 file icon mồ côi -> cổng PHẢI ĐỎ
      fs.copyFileSync(path.join(ROOT, 'index.html'), path.join(tmp, 'dist', 'index.html'));
      fs.writeFileSync(
        path.join(tmp, 'dist', 'manifest.webmanifest'),
        JSON.stringify({ name: 'Test', icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }] }),
        'utf8',
      );
      fs.writeFileSync(path.join(tmp, 'dist', 'icons', 'orphan-unused.png'), fs.readFileSync(path.join(ROOT, 'public/icons/icon-192.png')));
      const orphanCheck = verifyBuildAssets({ root: tmp, distMode: true });
      expect(orphanCheck.ok).toBe(false);
      expect(orphanCheck.issues.some((i: { code: string }) => i.code === 'MANIFEST_MISSING_ICON_512')).toBe(true);
      expect(orphanCheck.orphanIcons).toContain('icons/orphan-unused.png');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
