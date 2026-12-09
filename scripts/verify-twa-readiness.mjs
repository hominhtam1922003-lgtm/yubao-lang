#!/usr/bin/env node
/**
 * Bộ kiểm chứng sẵn sàng & hậu phát hành Android TWA / Google Play (SPEC-DONG-GOI-STORE.md — `npm run qa:twa`):
 * - Chế độ tĩnh (`--repo`, mặc định): kiểm tra 10 trường bắt buộc `public/manifest.webmanifest`,
 *   tách riêng icon `maskable` (cấm gộp `"any maskable"`), kích thước PNG `192×192` & `512×512`,
 *   khớp `<meta name="theme-color">` trong `index.html`, quy tắc chống rò keystore trong `.gitignore`,
 *   `public/.nojekyll`, fallback offline navigate trong `public/sw.js`, header `/.well-known/assetlinks.json`
 *   trong `public/_headers`, và cấu trúc `public/.well-known/assetlinks.json` (khi đã hiện diện).
 * - Chế độ hậu phát hành (`--live --url https://yubao.online [--mirror https://yubao-lang-mirror.pages.dev]`):
 *   xác minh trực tiếp HTTPS 200 cho `/`, `/manifest.webmanifest`, mọi icon trong manifest,
 *   `/privacy` (0 `[CẦN USER ĐIỀN]`), `/.well-known/assetlinks.json` (`200`, `application/json`, 0 redirect,
 *   SHA-256 hợp lệ trên cả bản chính và bản gương), và tùy chọn đối chiếu Google Digital Asset Links API (`--check-dal`).
 *
 * Cách dùng:
 *   node scripts/verify-twa-readiness.mjs
 *   node scripts/verify-twa-readiness.mjs --live --url https://yubao.online --mirror https://yubao-lang-mirror.pages.dev
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_ROOT = path.resolve(__dirname, '..');

export const EXPECTED_PACKAGE_NAME = 'online.yubao.lang';
export const EXPECTED_THEME_COLOR = '#0F766E';
export const EXPECTED_BG_COLOR = '#F6F5F0';
export const SHA256_FINGERPRINT_RE = /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/;
export const REQUIRED_GITIGNORE_PATTERNS = [
  '*.keystore',
  '*.jks',
  '*.p12',
  'signing-key-passwords.txt',
  'twa-build/',
];
export const REQUIRED_MANIFEST_FIELDS = [
  'name',
  'short_name',
  'description',
  'id',
  'start_url',
  'scope',
  'display',
  'lang',
  'dir',
  'orientation',
  'background_color',
  'theme_color',
  'categories',
  'prefer_related_applications',
  'icons',
];

function readPngDimensions(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 24) return null;
  if (buf[0] !== 0x89 || buf[1] !== 0x50 || buf[2] !== 0x4e || buf[3] !== 0x47) return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

/** Kiểm tra cấu trúc một bản `assetlinks.json` (dùng chung cho cả tĩnh & hậu phát hành live). */
export function validateAssetLinksPayload(parsed, expectedPackageName = EXPECTED_PACKAGE_NAME) {
  const errors = [];
  if (!Array.isArray(parsed) || parsed.length === 0) {
    errors.push('ASSETLINKS_NOT_NONEMPTY_ARRAY');
    return { ok: false, fingerprints: [], errors };
  }
  const fingerprints = [];
  let matchedPackage = false;
  for (const entry of parsed) {
    const rels = Array.isArray(entry?.relation) ? entry.relation : [];
    const target = entry?.target || {};
    if (!rels.includes('delegate_permission/common.handle_all_urls')) {
      errors.push('ASSETLINKS_MISSING_HANDLE_ALL_URLS_RELATION');
    }
    if (target.namespace !== 'android_app') {
      errors.push(`ASSETLINKS_INVALID_NAMESPACE:${String(target.namespace || '')}`);
    }
    if (target.package_name === expectedPackageName) {
      matchedPackage = true;
    } else {
      errors.push(`ASSETLINKS_PACKAGE_MISMATCH:${String(target.package_name || '')}`);
    }
    const fps = Array.isArray(target.sha256_cert_fingerprints) ? target.sha256_cert_fingerprints : [];
    if (fps.length === 0) {
      errors.push('ASSETLINKS_EMPTY_FINGERPRINTS');
    }
    for (const fp of fps) {
      if (typeof fp !== 'string' || !SHA256_FINGERPRINT_RE.test(fp)) {
        errors.push(`ASSETLINKS_INVALID_SHA256:${String(fp)}`);
      } else {
        fingerprints.push(fp);
      }
    }
  }
  if (!matchedPackage) errors.push(`ASSETLINKS_MISSING_PACKAGE:${expectedPackageName}`);
  return { ok: errors.length === 0, fingerprints, errors };
}

/** Kiểm tra nội dung `manifest.webmanifest` theo tiêu chí PWABuilder / SPEC-DONG-GOI-STORE.md. */
export function validateTwaManifest(manifest) {
  const errors = [];
  if (!manifest || typeof manifest !== 'object') {
    return { ok: false, errors: ['MANIFEST_INVALID_JSON'] };
  }
  for (const field of REQUIRED_MANIFEST_FIELDS) {
    if (manifest[field] === undefined || manifest[field] === null || manifest[field] === '') {
      errors.push(`MANIFEST_MISSING_FIELD:${field}`);
    }
  }
  if (manifest.start_url !== '/') errors.push(`MANIFEST_START_URL_NOT_ROOT:${String(manifest.start_url || '')}`);
  if (manifest.id !== '/') errors.push(`MANIFEST_ID_NOT_ROOT:${String(manifest.id || '')}`);
  if (manifest.scope !== '/') errors.push(`MANIFEST_SCOPE_NOT_ROOT:${String(manifest.scope || '')}`);
  if (manifest.display !== 'standalone') errors.push(`MANIFEST_DISPLAY_NOT_STANDALONE:${String(manifest.display || '')}`);
  if (manifest.prefer_related_applications !== false) errors.push('MANIFEST_PREFER_RELATED_APPS_MUST_BE_FALSE');
  if (String(manifest.theme_color || '').toUpperCase() !== EXPECTED_THEME_COLOR) {
    errors.push(`MANIFEST_THEME_COLOR_MISMATCH:${String(manifest.theme_color || '')}`);
  }
  if (String(manifest.background_color || '').toUpperCase() !== EXPECTED_BG_COLOR) {
    errors.push(`MANIFEST_BG_COLOR_MISMATCH:${String(manifest.background_color || '')}`);
  }
  if (!Array.isArray(manifest.categories) || !manifest.categories.includes('education')) {
    errors.push('MANIFEST_MISSING_EDUCATION_CATEGORY');
  }

  const icons = Array.isArray(manifest.icons) ? manifest.icons : [];
  let has192Any = false;
  let has512Any = false;
  let has512Maskable = false;
  for (const icon of icons) {
    const purpose = String(icon?.purpose || '').trim();
    if (/\bany\b/.test(purpose) && /\bmaskable\b/.test(purpose)) {
      errors.push(`MANIFEST_COMBINED_ANY_MASKABLE:${String(icon?.src || '')}`);
    }
    if (icon?.sizes === '192x192' && purpose === 'any') has192Any = true;
    if (icon?.sizes === '512x512' && purpose === 'any') has512Any = true;
    if (icon?.sizes === '512x512' && purpose === 'maskable') has512Maskable = true;
  }
  if (!has192Any) errors.push('MANIFEST_MISSING_192_ANY_ICON');
  if (!has512Any) errors.push('MANIFEST_MISSING_512_ANY_ICON');
  if (!has512Maskable) errors.push('MANIFEST_MISSING_512_MASKABLE_ICON');

  return { ok: errors.length === 0, errors };
}

/** Quét kiểm tra sẵn sàng TWA trên mã nguồn repo cục bộ (Bước 1 & Bước 4). */
export function auditRepoTwaReadiness({ root = DEFAULT_ROOT, requireAssetLinks = false } = {}) {
  const errors = [];
  const checks = {};

  // 1. Manifest
  const manifestPath = path.join(root, 'public/manifest.webmanifest');
  if (!fs.existsSync(manifestPath)) {
    errors.push('MISSING_FILE:public/manifest.webmanifest');
  } else {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const mRes = validateTwaManifest(manifest);
    checks.manifestOk = mRes.ok;
    errors.push(...mRes.errors);

    // Kiểm tra file icon thực tế & kích thước PNG
    for (const icon of Array.isArray(manifest.icons) ? manifest.icons : []) {
      const iconRel = String(icon?.src || '').replace(/^\/+/, '');
      const iconAbs = path.join(root, 'public', iconRel);
      if (!fs.existsSync(iconAbs)) {
        errors.push(`ICON_FILE_MISSING:public/${iconRel}`);
      } else if (iconRel.endsWith('.png')) {
        const dims = readPngDimensions(fs.readFileSync(iconAbs));
        const expected = String(icon.sizes || '');
        if (!dims || `${dims.width}x${dims.height}` !== expected) {
          errors.push(`ICON_DIMENSION_MISMATCH:${iconRel}:${dims ? `${dims.width}x${dims.height}` : 'invalid'}!=${expected}`);
        }
      }
    }
  }

  // 2. index.html theme-color
  const indexPath = path.join(root, 'index.html');
  if (!fs.existsSync(indexPath)) {
    errors.push('MISSING_FILE:index.html');
  } else {
    const html = fs.readFileSync(indexPath, 'utf8');
    const tcMatch = html.match(/<meta\s+name=["']theme-color["']\s+content=["']([^"']+)["']/i);
    checks.indexThemeColor = tcMatch ? tcMatch[1] : null;
    if (!tcMatch || tcMatch[1].toUpperCase() !== EXPECTED_THEME_COLOR) {
      errors.push(`INDEX_THEME_COLOR_MISMATCH:${tcMatch ? tcMatch[1] : 'missing'}`);
    }
  }

  // 3. .gitignore chặn file keystore
  const gitignorePath = path.join(root, '.gitignore');
  const gitignoreText = fs.existsSync(gitignorePath) ? fs.readFileSync(gitignorePath, 'utf8') : '';
  const gitignoreLines = new Set(gitignoreText.split(/\r?\n/).map((l) => l.trim()));
  for (const pat of REQUIRED_GITIGNORE_PATTERNS) {
    if (!gitignoreLines.has(pat)) {
      errors.push(`GITIGNORE_MISSING_PATTERN:${pat}`);
    }
  }

  // 4. Quét 0 file keystore/jks/p12 trong thư mục gốc repo
  const forbiddenExts = new Set(['.keystore', '.jks', '.p12']);
  const leakedKeys = [];
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    if (entry.isFile() && forbiddenExts.has(path.extname(entry.name).toLowerCase())) {
      leakedKeys.push(entry.name);
    }
  }
  checks.leakedKeystoreFiles = leakedKeys;
  if (leakedKeys.length > 0) errors.push(`KEYSTORE_LEAKED_IN_REPO:${leakedKeys.join(',')}`);

  // 5. public/.nojekyll
  checks.nojekyllExists = fs.existsSync(path.join(root, 'public/.nojekyll'));
  if (!checks.nojekyllExists) errors.push('MISSING_FILE:public/.nojekyll');

  // 6. public/sw.js offline navigate fallback
  const swPath = path.join(root, 'public/sw.js');
  if (!fs.existsSync(swPath)) {
    errors.push('MISSING_FILE:public/sw.js');
  } else {
    const swSrc = fs.readFileSync(swPath, 'utf8');
    checks.swNavigateFallback = /req\.mode\s*===\s*['"]navigate['"]\s*\?\s*caches\.match\(\s*['"]\/['"]\s*\)/.test(swSrc);
    if (!checks.swNavigateFallback) errors.push('SW_MISSING_OFFLINE_NAVIGATE_FALLBACK');
  }

  // 7. public/privacy/index.html không còn placeholder
  const privPath = path.join(root, 'public/privacy/index.html');
  if (!fs.existsSync(privPath)) {
    errors.push('MISSING_FILE:public/privacy/index.html');
  } else {
    const privHtml = fs.readFileSync(privPath, 'utf8');
    checks.privacyPlaceholderCount = (privHtml.match(/\[CẦN USER ĐIỀN\]/g) || []).length;
    if (checks.privacyPlaceholderCount > 0) errors.push(`PRIVACY_HAS_PLACEHOLDER:${checks.privacyPlaceholderCount}`);
  }

  // 8. public/.well-known/assetlinks.json & public/_headers
  const assetLinksPath = path.join(root, 'public/.well-known/assetlinks.json');
  checks.assetLinksExists = fs.existsSync(assetLinksPath);
  if (checks.assetLinksExists) {
    try {
      const parsed = JSON.parse(fs.readFileSync(assetLinksPath, 'utf8'));
      const alRes = validateAssetLinksPayload(parsed);
      checks.assetLinksFingerprints = alRes.fingerprints;
      errors.push(...alRes.errors);
    } catch {
      errors.push('ASSETLINKS_INVALID_JSON');
    }
    const headersPath = path.join(root, 'public/_headers');
    const headersText = fs.existsSync(headersPath) ? fs.readFileSync(headersPath, 'utf8') : '';
    checks.headersHasAssetLinksRule = headersText.includes('/.well-known/assetlinks.json');
    if (!checks.headersHasAssetLinksRule) errors.push('HEADERS_MISSING_ASSETLINKS_RULE');
  } else if (requireAssetLinks) {
    errors.push('MISSING_FILE:public/.well-known/assetlinks.json');
  }

  return { ok: errors.length === 0, checks, errors };
}

/** Kiểm chứng hậu phát hành trực tiếp trên bản chính + bản gương cho Store TWA (Bước 4–6). */
export async function verifyPostReleaseStoreLive({
  primaryUrl = 'https://yubao.online',
  mirrorUrl = 'https://yubao-lang-mirror.pages.dev',
  checkDigitalAssetLinksApi = false,
  fetchImpl = globalThis.fetch,
} = {}) {
  const errors = [];
  const checks = {};
  const primaryBase = String(primaryUrl).replace(/\/+$/, '');
  const mirrorBase = mirrorUrl ? String(mirrorUrl).replace(/\/+$/, '') : '';
  const ts = Date.now();

  // 1. Manifest trên bản chính + mọi icon HTTP 200
  const mRes = await fetchImpl(`${primaryBase}/manifest.webmanifest?t=${ts}`, { cache: 'no-store' });
  checks.manifestStatus = mRes.status;
  if (!mRes.ok) {
    errors.push(`LIVE_MANIFEST_HTTP:${mRes.status}`);
  } else {
    const manifest = await mRes.json();
    const vm = validateTwaManifest(manifest);
    errors.push(...vm.errors);
    for (const icon of Array.isArray(manifest.icons) ? manifest.icons : []) {
      const iconPath = String(icon?.src || '').replace(/^\/+/, '');
      const ir = await fetchImpl(`${primaryBase}/${iconPath}?t=${ts}`, { cache: 'no-store' });
      if (!ir.ok) errors.push(`LIVE_ICON_HTTP:${iconPath}:${ir.status}`);
    }
  }

  // 2. /privacy HTTP 200 & 0 placeholder
  const pRes = await fetchImpl(`${primaryBase}/privacy/`, { cache: 'no-store' });
  checks.privacyStatus = pRes.status;
  if (!pRes.ok) {
    errors.push(`LIVE_PRIVACY_HTTP:${pRes.status}`);
  } else {
    const html = await pRes.text();
    if (/\[CẦN USER ĐIỀN\]/.test(html)) errors.push('LIVE_PRIVACY_HAS_PLACEHOLDER');
  }

  // 3. /.well-known/assetlinks.json trên bản chính (và bản gương nếu cung cấp) — không redirect, application/json
  const inspectAssetLinksEndpoint = async (baseUrl, tag) => {
    const res = await fetchImpl(`${baseUrl}/.well-known/assetlinks.json?t=${ts}`, {
      cache: 'no-store',
      redirect: 'manual',
    });
    checks[`${tag}AssetLinksStatus`] = res.status;
    const ct = String(res.headers?.get?.('content-type') || '').toLowerCase();
    checks[`${tag}AssetLinksContentType`] = ct;
    if (res.status !== 200) {
      errors.push(`LIVE_${tag.toUpperCase()}_ASSETLINKS_HTTP:${res.status}`);
      return null;
    }
    if (!ct.includes('application/json')) {
      errors.push(`LIVE_${tag.toUpperCase()}_ASSETLINKS_CONTENT_TYPE:${ct}`);
    }
    const raw = await res.text();
    try {
      const parsed = JSON.parse(raw);
      const val = validateAssetLinksPayload(parsed);
      errors.push(...val.errors.map((e) => `${tag.toUpperCase()}_${e}`));
      return val.fingerprints.slice().sort().join(',');
    } catch {
      errors.push(`LIVE_${tag.toUpperCase()}_ASSETLINKS_INVALID_JSON`);
      return null;
    }
  };

  const primaryFp = await inspectAssetLinksEndpoint(primaryBase, 'primary');
  if (mirrorBase) {
    const mirrorFp = await inspectAssetLinksEndpoint(mirrorBase, 'mirror');
    if (primaryFp && mirrorFp && primaryFp !== mirrorFp) {
      errors.push('LIVE_ASSETLINKS_MIRROR_FINGERPRINT_MISMATCH');
    }
  }

  // 4. Tùy chọn kiểm Google Digital Asset Links API
  if (checkDigitalAssetLinksApi) {
    const dalUrl = `https://digitalassetlinks.googleapis.com/v1/statements:list?source.web.site=${encodeURIComponent(primaryBase)}&relation=delegate_permission/common.handle_all_urls`;
    const dalRes = await fetchImpl(dalUrl, { cache: 'no-store' });
    checks.dalApiStatus = dalRes.status;
    if (!dalRes.ok) {
      errors.push(`DAL_API_HTTP:${dalRes.status}`);
    } else {
      const dalJson = await dalRes.json();
      const hasPkg = Array.isArray(dalJson?.statements) &&
        dalJson.statements.some((s) => s?.target?.androidApp?.packageName === EXPECTED_PACKAGE_NAME);
      checks.dalApiMatchedPackage = hasPkg;
      if (!hasPkg) errors.push('DAL_API_MISSING_PACKAGE');
    }
  }

  return { ok: errors.length === 0, checks, errors };
}

function parseArgs(argv) {
  const opts = {
    live: false,
    requireAssetLinks: false,
    checkDal: false,
    url: 'https://yubao.online',
    mirror: 'https://yubao-lang-mirror.pages.dev',
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--live') opts.live = true;
    else if (a === '--require-assetlinks') opts.requireAssetLinks = true;
    else if (a === '--check-dal') opts.checkDal = true;
    else if (a === '--url' && argv[i + 1]) opts.url = argv[++i];
    else if (a === '--mirror' && argv[i + 1]) opts.mirror = argv[++i];
  }
  return opts;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const opts = parseArgs(process.argv.slice(2));
  const res = opts.live
    ? await verifyPostReleaseStoreLive({
        primaryUrl: opts.url,
        mirrorUrl: opts.mirror,
        checkDigitalAssetLinksApi: opts.checkDal,
      })
    : auditRepoTwaReadiness({ root: DEFAULT_ROOT, requireAssetLinks: opts.requireAssetLinks });
  console.log(JSON.stringify(res, null, 2));
  if (!res.ok) {
    console.error(`[qa:twa] FAIL — ${res.errors.length} hạng mục chưa đạt tiêu chí TWA/Store.`);
    process.exit(1);
  }
  console.log('[qa:twa] PASS — Đạt 100% tiêu chí sẵn sàng & hậu phát hành TWA/Store.');
}
