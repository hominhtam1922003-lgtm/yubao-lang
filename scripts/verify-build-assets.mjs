/**
 * Cổng kiểm định tài sản OG / Twitter Meta / PWA Icon & Census 2 chiều (`scripts/verify-build-assets.mjs`, DT2-047):
 * - Kiểm tra `index.html` (mã nguồn hoặc `dist/index.html` khi truyền `--dist`) có đủ toàn bộ thẻ
 *   `og:*` (`og:type`, `og:title`, `og:description`, `og:url`, `og:image`, `og:image:width`, `og:image:height`),
 *   `twitter:*` (`twitter:card`, `twitter:title`, `twitter:description`, `twitter:image`),
 *   `<link rel="apple-touch-icon">`, `<link rel="icon">` và `<link rel="manifest">`.
 * - Kiểm tra `manifest.webmanifest` khai báo đầy đủ cả `icons/icon-192.png` (192x192) và `icons/icon-512.png` (512x512).
 * - Quét 2 chiều thư mục `icons/` (`public/icons/` hoặc `dist/icons/`):
 *   + 0 tham chiếu gãy (mọi file được trỏ đều tồn tại thật, header PNG/SVG hợp lệ, đúng kích thước chuẩn).
 *   + 0 file mồ côi (mọi file trong `icons/` phải có ít nhất 1 tham chiếu sống từ `index.html` hoặc `manifest.webmanifest`).
 *
 * Cách dùng:
 *   node scripts/verify-build-assets.mjs          # kiểm tra mã nguồn (index.html + public/)
 *   node scripts/verify-build-assets.mjs --dist   # kiểm tra bản build thật (dist/)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const REQUIRED_OG_PROPERTIES = [
  'og:type',
  'og:title',
  'og:description',
  'og:url',
  'og:image',
  'og:image:width',
  'og:image:height',
];

const REQUIRED_TWITTER_NAMES = [
  'twitter:card',
  'twitter:title',
  'twitter:description',
  'twitter:image',
];

export function readPngDimensions(buf) {
  if (!buf || buf.length < 24) return null;
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  for (let i = 0; i < sig.length; i++) {
    if (buf[i] !== sig[i]) return null;
  }
  const ihdr = buf.subarray(12, 16).toString('ascii');
  if (ihdr !== 'IHDR') return null;
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

function extractMetaContent(html, attrName, attrValue) {
  const escaped = attrValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re1 = new RegExp(`<meta\\b[^>]*\\b${attrName}=["']${escaped}["'][^>]*\\bcontent=["']([^"']*)["'][^>]*>`, 'i');
  const re2 = new RegExp(`<meta\\b[^>]*\\bcontent=["']([^"']*)["'][^>]*\\b${attrName}=["']${escaped}["'][^>]*>`, 'i');
  const m = re1.exec(html) || re2.exec(html);
  return m ? m[1].trim() : null;
}

function extractLinkHrefs(html, relValue) {
  const escaped = relValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const out = [];
  const tagRe = /<link\b[^>]*>/gi;
  let tagMatch;
  while ((tagMatch = tagRe.exec(html)) !== null) {
    const tag = tagMatch[0];
    const relRe = new RegExp(`\\brel=["']${escaped}["']`, 'i');
    if (!relRe.test(tag)) continue;
    const hrefMatch = /\bhref=["']([^"']+)["']/i.exec(tag);
    if (hrefMatch) out.push(hrefMatch[1].trim());
  }
  return out;
}

function extractIconRelFromRef(ref) {
  const cleaned = String(ref || '').trim().replace(/^%BASE_URL%/, '');
  const idx = cleaned.indexOf('icons/');
  if (idx < 0) return null;
  return cleaned.slice(idx).split(/[?#]/)[0];
}

export function verifyBuildAssets({ root = ROOT, distMode = false } = {}) {
  const baseRoot = path.resolve(root);
  const htmlPath = distMode ? path.join(baseRoot, 'dist', 'index.html') : path.join(baseRoot, 'index.html');
  const staticRoot = distMode ? path.join(baseRoot, 'dist') : path.join(baseRoot, 'public');
  const manifestPath = path.join(staticRoot, 'manifest.webmanifest');
  const iconsDir = path.join(staticRoot, 'icons');

  const issues = [];
  const referencedIcons = new Set();
  const checkedMeta = {};

  // 1. Kiểm tra index.html
  if (!fs.existsSync(htmlPath)) {
    issues.push({ code: 'HTML_MISSING', message: `Thiếu file HTML: ${path.relative(baseRoot, htmlPath)}` });
  } else {
    const html = fs.readFileSync(htmlPath, 'utf8');
    for (const prop of REQUIRED_OG_PROPERTIES) {
      const val = extractMetaContent(html, 'property', prop);
      checkedMeta[prop] = val;
      if (!val) {
        issues.push({ code: 'MISSING_OG_META', tag: prop, message: `Thiếu thẻ <meta property="${prop}"> trong ${path.basename(htmlPath)}.` });
      }
    }
    for (const name of REQUIRED_TWITTER_NAMES) {
      const val = extractMetaContent(html, 'name', name);
      checkedMeta[name] = val;
      if (!val) {
        issues.push({ code: 'MISSING_TWITTER_META', tag: name, message: `Thiếu thẻ <meta name="${name}"> trong ${path.basename(htmlPath)}.` });
      }
    }

    for (const imgTag of ['og:image', 'twitter:image']) {
      const urlVal = checkedMeta[imgTag];
      if (urlVal) {
        if (!/^https:\/\//i.test(urlVal)) {
          issues.push({ code: 'NON_ABSOLUTE_OG_IMAGE', tag: imgTag, message: `${imgTag} phải là URL tuyệt đối https:// (nhận "${urlVal}").` });
        }
        const iconRel = extractIconRelFromRef(urlVal);
        if (!iconRel) {
          issues.push({ code: 'INVALID_OG_IMAGE_PATH', tag: imgTag, message: `${imgTag} không trỏ tới tệp trong icons/ ("${urlVal}").` });
        } else {
          referencedIcons.add(iconRel);
        }
      }
    }

    const iconHrefs = extractLinkHrefs(html, 'icon');
    const appleHrefs = extractLinkHrefs(html, 'apple-touch-icon');
    const manifestHrefs = extractLinkHrefs(html, 'manifest');
    if (iconHrefs.length === 0) {
      issues.push({ code: 'MISSING_FAVICON_LINK', message: 'Thiếu thẻ <link rel="icon">.' });
    }
    if (appleHrefs.length === 0) {
      issues.push({ code: 'MISSING_APPLE_TOUCH_ICON', message: 'Thiếu thẻ <link rel="apple-touch-icon">.' });
    }
    if (manifestHrefs.length === 0) {
      issues.push({ code: 'MISSING_MANIFEST_LINK', message: 'Thiếu thẻ <link rel="manifest">.' });
    }
    for (const href of [...iconHrefs, ...appleHrefs]) {
      const rel = extractIconRelFromRef(href);
      if (rel) referencedIcons.add(rel);
    }
  }

  // 2. Kiểm tra manifest.webmanifest
  if (!fs.existsSync(manifestPath)) {
    issues.push({ code: 'MANIFEST_MISSING', message: `Thiếu manifest: ${path.relative(baseRoot, manifestPath)}` });
  } else {
    try {
      const mf = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      const icons = Array.isArray(mf.icons) ? mf.icons : [];
      const srcs = new Set();
      for (const item of icons) {
        const rel = extractIconRelFromRef(item?.src);
        if (rel) {
          srcs.add(rel);
          referencedIcons.add(rel);
        }
      }
      if (!srcs.has('icons/icon-192.png')) {
        issues.push({ code: 'MANIFEST_MISSING_ICON_192', message: 'manifest.webmanifest chưa khai báo icons/icon-192.png.' });
      }
      if (!srcs.has('icons/icon-512.png')) {
        issues.push({ code: 'MANIFEST_MISSING_ICON_512', message: 'manifest.webmanifest chưa khai báo icons/icon-512.png.' });
      }
    } catch (err) {
      issues.push({ code: 'MANIFEST_INVALID_JSON', message: `manifest.webmanifest lỗi JSON: ${err instanceof Error ? err.message : String(err)}` });
    }
  }

  // 3. Quét 2 chiều thư mục icons/: 0 tham chiếu gãy + 0 file mồ côi + kiểm định header PNG/SVG
  const diskIcons = new Set();
  const imageDimensions = {};
  if (!fs.existsSync(iconsDir)) {
    issues.push({ code: 'ICONS_DIR_MISSING', message: `Thiếu thư mục icons/: ${path.relative(baseRoot, iconsDir)}` });
  } else {
    for (const entry of fs.readdirSync(iconsDir, { withFileTypes: true })) {
      if (entry.isFile()) {
        diskIcons.add(`icons/${entry.name}`);
      }
    }
  }

  for (const rel of referencedIcons) {
    const abs = path.join(staticRoot, ...rel.split('/'));
    if (!fs.existsSync(abs)) {
      issues.push({ code: 'BROKEN_ICON_REF', asset: rel, message: `Tham chiếu tài sản gãy (không có trên đĩa): ${rel}` });
      continue;
    }
    const buf = fs.readFileSync(abs);
    if (buf.length < 32) {
      issues.push({ code: 'CORRUPT_ICON_ASSET', asset: rel, message: `Tệp tài sản quá nhỏ/hỏng: ${rel} (${buf.length}B)` });
      continue;
    }
    if (rel.endsWith('.png')) {
      const dims = readPngDimensions(buf);
      if (!dims) {
        issues.push({ code: 'INVALID_PNG_HEADER', asset: rel, message: `Tệp PNG không có header IHDR hợp lệ: ${rel}` });
      } else {
        imageDimensions[rel] = dims;
        if (rel === 'icons/og-yubao-world.png' && (dims.width !== 1200 || dims.height !== 630)) {
          issues.push({ code: 'WRONG_OG_DIMENSIONS', asset: rel, message: `og-yubao-world.png phải là 1200x630 (đo được ${dims.width}x${dims.height}).` });
        }
        if (rel === 'icons/icon-512.png' && (dims.width !== 512 || dims.height !== 512)) {
          issues.push({ code: 'WRONG_ICON_DIMENSIONS', asset: rel, message: `icon-512.png phải là 512x512 (đo được ${dims.width}x${dims.height}).` });
        }
        if (rel === 'icons/icon-192.png' && (dims.width !== 192 || dims.height !== 192)) {
          issues.push({ code: 'WRONG_ICON_DIMENSIONS', asset: rel, message: `icon-192.png phải là 192x192 (đo được ${dims.width}x${dims.height}).` });
        }
      }
    } else if (rel.endsWith('.svg')) {
      if (!buf.toString('utf8').includes('<svg')) {
        issues.push({ code: 'INVALID_SVG_ASSET', asset: rel, message: `Tệp SVG thiếu thẻ <svg>: ${rel}` });
      }
    }
  }

  const orphanIcons = Array.from(diskIcons)
    .filter((rel) => !referencedIcons.has(rel))
    .sort();
  for (const orphan of orphanIcons) {
    issues.push({
      code: 'ORPHAN_ICON_ASSET',
      asset: orphan,
      message: `Tệp ảnh/icon mồ côi chưa được tham chiếu trong index.html hoặc manifest.webmanifest: ${orphan}`,
    });
  }

  return {
    ok: issues.length === 0,
    mode: distMode ? 'dist' : 'source',
    diskIconsCount: diskIcons.size,
    referencedIconsCount: referencedIcons.size,
    orphanIcons,
    imageDimensions,
    issues,
  };
}

const isMain =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  path.resolve(process.argv[1]) === __filename;

if (isMain) {
  const distMode = process.argv.includes('--dist');
  const res = verifyBuildAssets({ root: ROOT, distMode });
  console.log(JSON.stringify(res, null, 2));
  if (!res.ok) {
    console.error(`[qa:assets${distMode ? ':dist' : ''}] FAIL — phát hiện ${res.issues.length} lỗi meta OG/Twitter hoặc tài sản icon.`);
    process.exit(1);
  }
  console.log(
    `[qa:assets${distMode ? ':dist' : ''}] PASS — 100% thẻ OG/Twitter/apple-touch-icon hợp lệ, ${res.diskIconsCount}/${res.diskIconsCount} icon có tham chiếu (0 mồ côi).`,
  );
}
