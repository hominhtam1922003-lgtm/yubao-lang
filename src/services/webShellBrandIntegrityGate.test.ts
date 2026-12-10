/**
 * Cổng khoá Vỏ Web & Thương hiệu Yubao Lang (Mục 2 — Đợt kế Tab 1):
 * 1. `index.html`, `public/manifest.webmanifest`, `public/404.html` sạch 100% thương hiệu cũ "World"
 *    (`Yubao World`, `yubao-world`, `og-yubao-world`, `Thành Phố Ngọc Bảo`, `Thế giới 2D`).
 * 2. Ảnh OG mới `public/icons/og-yubao-lang.png` tồn tại với kích thước đúng chuẩn PNG `1200x630`,
 *    và ảnh cũ `public/icons/og-yubao-world.png` đã bị gỡ bỏ (0 orphan asset).
 * 3. Quét toàn bộ mã nguồn production trong `src/` (trừ `*.test.ts`): 0 chuỗi hiển thị còn sót thương hiệu "Yubao World" / "Thành Phố Ngọc Bảo" / "Thế giới 2D".
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const REPO_ROOT = process.cwd();

const LEGACY_WORLD_BRAND_RE =
  /Yubao\s*World|yubao-world|og-yubao-world|Language\s*World|Thành\s*Phố\s*Ngọc\s*Bảo|Thế\s*giới\s*2D/i;

function walkTsFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkTsFiles(abs, acc);
    } else if (entry.isFile() && entry.name.endsWith('.ts') && !entry.name.endsWith('.test.ts')) {
      acc.push(abs);
    }
  }
  return acc;
}

function readPngDims(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 24) return null;
  if (buf.readUInt32BE(0) !== 0x89504e47) return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

describe('Vỏ Web & Thương hiệu Yubao Lang — 0 tàn dư "World" trong HTML/meta/OG/UI', () => {
  it('1. index.html, manifest.webmanifest, 404.html đều mang thương hiệu Yubao Lang và 0 chữ "World"', () => {
    const indexHtml = fs.readFileSync(path.join(REPO_ROOT, 'index.html'), 'utf8');
    const manifest = fs.readFileSync(path.join(REPO_ROOT, 'public/manifest.webmanifest'), 'utf8');
    const page404 = fs.readFileSync(path.join(REPO_ROOT, 'public/404.html'), 'utf8');

    for (const [name, body] of [
      ['index.html', indexHtml],
      ['public/manifest.webmanifest', manifest],
      ['public/404.html', page404],
    ] as const) {
      expect(body, `${name} không được chứa thương hiệu cũ World`).not.toMatch(LEGACY_WORLD_BRAND_RE);
      expect(body, `${name} không được chứa từ "World"`).not.toMatch(/\bWorld\b/i);
    }

    expect(indexHtml).toContain('<title>Yubao Lang');
    expect(indexHtml).toContain('property="og:site_name" content="Yubao Lang"');
    expect(indexHtml).toContain('property="og:image" content="https://yubao.online/icons/og-yubao-lang.png"');
    expect(indexHtml).toContain('name="twitter:image" content="https://yubao.online/icons/og-yubao-lang.png"');
    expect(manifest).toContain('"short_name": "Yubao Lang"');
  });

  it('2. Ảnh OG public/icons/og-yubao-lang.png đạt chuẩn 1200x630 và ảnh cũ og-yubao-world.png đã bị xoá', () => {
    const newOgPath = path.join(REPO_ROOT, 'public/icons/og-yubao-lang.png');
    const oldOgPath = path.join(REPO_ROOT, 'public/icons/og-yubao-world.png');

    expect(fs.existsSync(oldOgPath)).toBe(false);
    expect(fs.existsSync(newOgPath)).toBe(true);
    const dims = readPngDims(fs.readFileSync(newOgPath));
    expect(dims).toEqual({ width: 1200, height: 630 });
  });

  it('3. Toàn bộ mã nguồn production trong src/ (trừ *.test.ts) chứa 0 tàn dư thương hiệu World', () => {
    const files = walkTsFiles(path.join(REPO_ROOT, 'src'));
    const offenders: string[] = [];
    for (const abs of files) {
      const text = fs.readFileSync(abs, 'utf8');
      if (LEGACY_WORLD_BRAND_RE.test(text)) {
        offenders.push(path.relative(REPO_ROOT, abs));
      }
    }
    expect(offenders).toEqual([]);
  });
});
