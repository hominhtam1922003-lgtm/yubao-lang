/**
 * Cơ chế Lưu Bản Tốt Gần Nhất & Rollback Có Kiểm Định (`scripts/release-rollback.mjs`, YL-122):
 * - Không bao giờ rollback mù: kiểm định toàn vẹn `dist/` trước khi lưu `last-known-good` và trước/sau khi khôi phục.
 * - Các điều kiện kích hoạt rollback (`shouldTriggerRollback`):
 *   1. Bản dựng mới hỏng `.ybc` (mất header `YBC1`) hoặc lộ file `.json` thuần trong `dist/content/`.
 *   2. Bản dựng mới hỏng dữ liệu nét chữ trong `dist/strokes/` hoặc lệch SHA-256 của `sw.js`/`index.html` so với `release-meta.json`.
 *   3. Cổng kiểm sau deploy (`verify-live-deploy.mjs`) phát hiện live lệch SHA/SW hoặc 404 tài nguyên cốt lõi.
 * - Khi kích hoạt rollback: giữ bản lỗi sang `failed-build/` để truy vết, tráo nguyên tử `dist/` về `last-known-good`,
 *   rồi chạy lại `verifyDistHealth` để xác nhận đường lui sạch 100%.
 *
 * Cách dùng:
 *   node scripts/release-rollback.mjs --verify-dist dist
 *   node scripts/release-rollback.mjs --snapshot --dist dist --archive .release-archive
 *   node scripts/release-rollback.mjs --rollback --dist dist --archive .release-archive
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function walkFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, e.name);
    if (e.isDirectory()) walkFiles(abs, out);
    else out.push(abs);
  }
  return out;
}

/**
 * Kiểm định sức khỏe toàn vẹn của một thư mục `dist/` trước khi phát hành hoặc khôi phục.
 */
export function verifyDistHealth(distDir) {
  const issues = [];
  if (!fs.existsSync(distDir)) {
    return { ok: false, issues: [{ code: 'DIST_MISSING', message: `Không tồn tại thư mục build: ${distDir}` }], meta: null };
  }

  const indexPath = path.join(distDir, 'index.html');
  const swPath = path.join(distDir, 'sw.js');
  const metaPath = path.join(distDir, 'release-meta.json');
  const contentDir = path.join(distDir, 'content');
  const strokesDir = path.join(distDir, 'strokes');

  if (!fs.existsSync(indexPath)) issues.push({ code: 'INDEX_MISSING', message: 'Thiếu dist/index.html.' });
  if (!fs.existsSync(swPath)) issues.push({ code: 'SW_MISSING', message: 'Thiếu dist/sw.js.' });

  let meta = null;
  if (!fs.existsSync(metaPath)) {
    issues.push({ code: 'MISSING_RELEASE_META', message: 'Thiếu dist/release-meta.json.' });
  } else {
    try {
      meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
      if (!meta?.commitSha || !meta?.swCacheName || !meta?.contentVaultVer) {
        issues.push({ code: 'INVALID_RELEASE_META', message: 'release-meta.json thiếu trường commitSha/swCacheName/contentVaultVer.' });
      }
      if (meta?.swSha256 && fs.existsSync(swPath)) {
        const actualSwHash = sha256File(swPath);
        if (actualSwHash !== meta.swSha256) {
          issues.push({
            code: 'SW_HASH_MISMATCH',
            message: `Hash sw.js (${actualSwHash.slice(0, 12)}) lệch release-meta.json (${String(meta.swSha256).slice(0, 12)}).`,
          });
        }
      }
      if (meta?.indexSha256 && fs.existsSync(indexPath)) {
        const actualIndexHash = sha256File(indexPath);
        if (actualIndexHash !== meta.indexSha256) {
          issues.push({
            code: 'INDEX_HASH_MISMATCH',
            message: `Hash index.html (${actualIndexHash.slice(0, 12)}) lệch release-meta.json (${String(meta.indexSha256).slice(0, 12)}).`,
          });
        }
      }
    } catch (err) {
      issues.push({ code: 'INVALID_RELEASE_META', message: `Lỗi parse release-meta.json: ${err instanceof Error ? err.message : String(err)}` });
    }
  }

  // Kiểm tra kho nội dung niêm phong .ybc (0 file .json thuần lọt ra ngoài, 100% .ybc đúng header YBC1)
  const contentFiles = walkFiles(contentDir);
  const ybcFiles = contentFiles.filter((f) => f.endsWith('.ybc'));
  const rawJsonFiles = contentFiles.filter((f) => f.endsWith('.json'));
  if (ybcFiles.length === 0) {
    issues.push({ code: 'YBC_MISSING', message: 'Không có file .ybc nào trong dist/content/.' });
  }
  if (rawJsonFiles.length > 0) {
    issues.push({
      code: 'RAW_JSON_EXPOSED',
      message: `Phát hiện ${rawJsonFiles.length} file .json thuần bị lộ trong dist/content/ (ví dụ: ${path.relative(distDir, rawJsonFiles[0])}).`,
    });
  }
  for (const yf of ybcFiles) {
    const buf = fs.readFileSync(yf);
    const magic = buf.subarray(0, 4).toString('ascii');
    if (buf.length <= 4 || magic !== 'YBC1') {
      issues.push({
        code: 'YBC_INVALID_MAGIC',
        message: `File .ybc hỏng header YBC1: ${path.relative(distDir, yf)} (magic="${magic}").`,
      });
      break;
    }
  }

  // Kiểm tra dữ liệu nét chữ cốt lõi trong dist/strokes/
  for (const sampleChar of ['一', '专', '日']) {
    const sp = path.join(strokesDir, `${sampleChar}.json`);
    if (!fs.existsSync(sp)) {
      issues.push({ code: 'STROKE_MISSING', message: `Thiếu file nét chữ ${sampleChar}.json trong dist/strokes/.` });
      continue;
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(sp, 'utf8'));
      if (!Array.isArray(parsed?.strokes) || parsed.strokes.length === 0) {
        issues.push({ code: 'STROKE_CORRUPT', message: `File nét chữ hỏng dữ liệu: ${sampleChar}.json.` });
      }
    } catch {
      issues.push({ code: 'STROKE_CORRUPT', message: `File nét chữ không parse được JSON: ${sampleChar}.json.` });
    }
  }

  // YL-118: Kiểm tra manifest phát hành nguyên tử `dist/release-manifest.json`
  const manifestPath = path.join(distDir, 'release-manifest.json');
  if (!fs.existsSync(manifestPath)) {
    issues.push({ code: 'MISSING_RELEASE_MANIFEST', message: 'Thiếu dist/release-manifest.json (phát hành nguyên tử YL-118).' });
  } else {
    try {
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      if (!manifest?.releaseId || !manifest?.bundleDigest) {
        issues.push({ code: 'INVALID_RELEASE_MANIFEST', message: 'release-manifest.json thiếu releaseId hoặc bundleDigest.' });
      }
      if (meta?.releaseId && manifest?.releaseId !== meta.releaseId) {
        issues.push({
          code: 'ATOMIC_RELEASE_ID_MISMATCH',
          message: `release-manifest.json releaseId="${manifest?.releaseId}" lệch release-meta.json ("${meta.releaseId}").`,
        });
      }
      if (meta?.bundleDigest && manifest?.bundleDigest !== meta.bundleDigest) {
        issues.push({
          code: 'ATOMIC_DIGEST_MISMATCH',
          message: 'bundleDigest trong release-manifest.json lệch release-meta.json.',
        });
      }
      if (meta && (manifest?.swCacheName !== meta.swCacheName || manifest?.contentVaultVer !== meta.contentVaultVer || manifest?.audioCacheName !== meta.audioCacheName)) {
        issues.push({
          code: 'ATOMIC_VERSION_MISMATCH',
          message: 'Bộ phiên bản SW/Vault/Audio giữa release-manifest.json và release-meta.json không đồng nhất.',
        });
      }
      const listedEntries = [
        ...Object.entries(manifest?.contentFiles || {}),
        ...Object.entries(manifest?.audioManifests || {}),
      ];
      if (Object.keys(manifest?.contentFiles || {}).length === 0) {
        issues.push({ code: 'MANIFEST_EMPTY_CONTENT', message: 'release-manifest.json không liệt kê file .ybc nào.' });
      }
      for (const [relPosix, info] of listedEntries) {
        const diskPath = path.join(distDir, ...relPosix.split('/'));
        if (!fs.existsSync(diskPath)) {
          issues.push({ code: 'MANIFEST_FILE_MISSING', message: `Thiếu file đã niêm yết trong release-manifest.json: ${relPosix}` });
          break;
        }
        if (info?.sha256 && sha256File(diskPath) !== info.sha256) {
          issues.push({ code: 'MANIFEST_FILE_HASH_MISMATCH', message: `Hash lệch với release-manifest.json: ${relPosix}` });
          break;
        }
      }
    } catch (err) {
      issues.push({
        code: 'INVALID_RELEASE_MANIFEST',
        message: `Lỗi parse release-manifest.json: ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  }

  return { ok: issues.length === 0, issues, meta };
}

/**
 * Đánh giá điều kiện kích hoạt rollback tự động/bán tự động từ kết quả kiểm tra bản dựng và kiểm tra sau deploy.
 */
export function shouldTriggerRollback({ candidateHealth = null, liveVerifyResult = null } = {}) {
  const reasons = [];
  if (candidateHealth && !candidateHealth.ok) {
    for (const iss of candidateHealth.issues || []) {
      reasons.push(`BUILD:${iss.code}: ${iss.message}`);
    }
  }
  if (liveVerifyResult && !liveVerifyResult.ok) {
    for (const iss of liveVerifyResult.issues || []) {
      reasons.push(`LIVE:${iss.code}: ${iss.message}`);
    }
  }
  return { trigger: reasons.length > 0, reasons };
}

/**
 * Lưu ảnh chụp `last-known-good` — chỉ chấp nhận khi bản dựng vượt qua 100% `verifyDistHealth`.
 */
export function snapshotGoodBuild({ distDir, archiveDir }) {
  const health = verifyDistHealth(distDir);
  if (!health.ok) {
    return {
      ok: false,
      error: `Từ chối lưu last-known-good vì bản dựng hiện tại không đạt kiểm định (${health.issues.map((i) => i.code).join(', ')}).`,
      issues: health.issues,
    };
  }
  const lkgDir = path.join(archiveDir, 'last-known-good');
  const stageDir = path.join(archiveDir, `last-known-good.tmp-${Date.now()}`);
  fs.mkdirSync(archiveDir, { recursive: true });
  fs.cpSync(distDir, stageDir, { recursive: true });
  if (fs.existsSync(lkgDir)) {
    fs.rmSync(lkgDir, { recursive: true, force: true });
  }
  fs.renameSync(stageDir, lkgDir);

  const record = {
    archivedAt: new Date().toISOString(),
    commitSha: health.meta.commitSha,
    shortSha: health.meta.shortSha || String(health.meta.commitSha).slice(0, 7),
    swCacheName: health.meta.swCacheName,
    contentVaultVer: health.meta.contentVaultVer,
    swSha256: health.meta.swSha256,
    indexSha256: health.meta.indexSha256,
  };
  fs.writeFileSync(path.join(archiveDir, 'last-known-good.json'), `${JSON.stringify(record, null, 2)}\n`, 'utf8');
  return { ok: true, record, lkgDir };
}

/**
 * Thực thi rollback nguyên tử `targetDistDir` về `last-known-good`, đồng thời lưu bản lỗi sang `failed-build/` để điều tra.
 */
export function executeRollback({ archiveDir, targetDistDir }) {
  const lkgDir = path.join(archiveDir, 'last-known-good');
  const lkgHealth = verifyDistHealth(lkgDir);
  if (!lkgHealth.ok) {
    return {
      ok: false,
      error: `Không thể rollback: bản lưu last-known-good thiếu hoặc không đạt kiểm định (${lkgHealth.issues.map((i) => i.code).join(', ')}).`,
      issues: lkgHealth.issues,
    };
  }

  const failedBackupDir = path.join(archiveDir, 'failed-build');
  const restoredStageDir = `${targetDistDir}.rollback-stage-${Date.now()}`;
  fs.cpSync(lkgDir, restoredStageDir, { recursive: true });

  if (fs.existsSync(targetDistDir)) {
    if (fs.existsSync(failedBackupDir)) {
      fs.rmSync(failedBackupDir, { recursive: true, force: true });
    }
    fs.renameSync(targetDistDir, failedBackupDir);
  }
  fs.renameSync(restoredStageDir, targetDistDir);

  const postHealth = verifyDistHealth(targetDistDir);
  if (!postHealth.ok) {
    return {
      ok: false,
      error: `Rollback xong nhưng kiểm định sau khôi phục thất bại (${postHealth.issues.map((i) => i.code).join(', ')}).`,
      issues: postHealth.issues,
    };
  }
  return {
    ok: true,
    restoredMeta: postHealth.meta,
    failedBackupDir,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const argv = process.argv.slice(2);
  const getArg = (flag, fallback) => {
    const idx = argv.indexOf(flag);
    return idx >= 0 && argv[idx + 1] ? argv[idx + 1] : fallback;
  };
  const distDir = path.resolve(ROOT, getArg('--dist', 'dist'));
  const archiveDir = path.resolve(ROOT, getArg('--archive', '.release-archive'));

  if (argv.includes('--verify-dist')) {
    const res = verifyDistHealth(distDir);
    console.log(JSON.stringify(res, null, 2));
    if (!res.ok) process.exit(1);
  } else if (argv.includes('--snapshot')) {
    const res = snapshotGoodBuild({ distDir, archiveDir });
    console.log(JSON.stringify(res, null, 2));
    if (!res.ok) process.exit(1);
  } else if (argv.includes('--rollback')) {
    const res = executeRollback({ archiveDir, targetDistDir: distDir });
    console.log(JSON.stringify(res, null, 2));
    if (!res.ok) process.exit(1);
  } else {
    console.error('Dùng một trong các cờ: --verify-dist | --snapshot | --rollback');
    process.exit(1);
  }
}
