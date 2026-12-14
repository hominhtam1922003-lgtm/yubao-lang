/**
 * Cổng kiểm định đối chiếu bản gương tĩnh Cloudflare Pages ↔ bản chính GitHub Pages (YL-119):
 * - Xác minh trang chủ bản gương mở được (HTTP 200, HTML hợp lệ).
 * - Chạy đầy đủ cổng `checkLiveDeployOnce` lên bản gương (release-meta, release-manifest nguyên tử,
 *   hash `sw.js`, niêm phong `.ybc` / chặn `words.json` = 404, dữ liệu nét chữ).
 * - Đối chiếu `release-meta.json` giữa bản gương và bản chính (`yubao.online`) trên các trường
 *   phiên bản phát hành + kiểm đếm tài nguyên (và tùy chọn `--strict-sha` khớp tuyệt đối commitSha/bundleDigest).
 * - Xác minh mẫu bài học (`/content/stage-1/lessons.ybc`, `/content/stage-1/words.ybc`) và audio mẫu
 *   từ `/audio/zh/manifest.json` nạp được HTTP 200 từ bản gương.
 *
 * Cách dùng:
 *   node scripts/verify-mirror-parity.mjs --mirror https://yubao-lang-mirror.pages.dev --primary https://yubao.online
 *   node scripts/verify-mirror-parity.mjs --mirror https://yubao-lang-mirror.pages.dev --strict-sha
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkLiveDeployOnce } from './verify-live-deploy.mjs';

const __filename = fileURLToPath(import.meta.url);

export const PARITY_FIELDS = [
  'releaseNum',
  'swCacheName',
  'strokesCacheName',
  'audioCacheName',
  'contentVaultVer',
  'contentYbcCount',
  'strokeFilesCount',
  'audioFilesCount',
  'audioManifestCount',
];

export const STRICT_PARITY_FIELDS = ['commitSha', 'bundleDigest', 'swSha256', 'indexSha256'];

export async function verifyMirrorParityOnce({
  primaryUrl = 'https://yubao.online',
  mirrorUrl,
  requireExactSha = false,
  fetchImpl = globalThis.fetch,
}) {
  if (!mirrorUrl || !/^https?:\/\//i.test(mirrorUrl)) {
    throw new Error('[verify-mirror-parity] Thiếu --mirror URL hợp lệ (ví dụ https://yubao-lang-mirror.pages.dev).');
  }
  const primaryBase = String(primaryUrl).replace(/\/+$/, '');
  const mirrorBase = String(mirrorUrl).replace(/\/+$/, '');
  const ts = Date.now();
  const issues = [];
  const checks = {};

  // 1. Tải release-meta.json từ bản chính làm chuẩn đối chiếu
  let primaryMeta = null;
  try {
    const res = await fetchImpl(`${primaryBase}/release-meta.json?t=${ts}`, { cache: 'no-store' });
    checks.primaryMetaStatus = res.status;
    if (!res.ok) {
      issues.push({
        code: 'PRIMARY_META_UNAVAILABLE',
        message: `Không tải được release-meta.json từ bản chính ${primaryBase} (HTTP ${res.status}).`,
      });
    } else {
      primaryMeta = await res.json();
    }
  } catch (err) {
    issues.push({
      code: 'PRIMARY_META_FETCH_ERROR',
      message: `Lỗi tải release-meta.json bản chính: ${err instanceof Error ? err.message : String(err)}`,
    });
  }

  // 2. Kiểm tra trang chủ bản gương mở được
  try {
    const homeRes = await fetchImpl(`${mirrorBase}/?t=${ts}`, { cache: 'no-store' });
    checks.mirrorHomeStatus = homeRes.status;
    if (!homeRes.ok) {
      issues.push({
        code: 'MIRROR_HOME_HTTP_ERROR',
        message: `Trang chủ bản gương ${mirrorBase}/ trả HTTP ${homeRes.status}.`,
      });
    } else {
      const html = await homeRes.text();
      checks.mirrorHomeBytes = html.length;
      if (!html.includes('<title') || !html.includes('property="og:image"')) {
        issues.push({
          code: 'MIRROR_HOME_INVALID_HTML',
          message: 'Trang chủ bản gương thiếu khung HTML chuẩn (<title> hoặc thẻ og:image).',
        });
      }
    }
  } catch (err) {
    issues.push({
      code: 'MIRROR_HOME_FETCH_ERROR',
      message: `Lỗi kết nối trang chủ bản gương: ${err instanceof Error ? err.message : String(err)}`,
    });
  }

  // 3. Chạy đầy đủ kiểm định live-deploy trên bản gương
  const mirrorDeploy = await checkLiveDeployOnce({
    liveUrl: mirrorBase,
    expectedSha: requireExactSha ? String(primaryMeta?.commitSha ?? '') : '',
    expectedCacheName: primaryMeta?.swCacheName ?? null,
    expectedAudioCacheName: primaryMeta?.audioCacheName ?? null,
    expectedVaultVer: primaryMeta?.contentVaultVer ?? null,
    fetchImpl,
  });
  checks.mirrorLiveDeployOk = mirrorDeploy.ok;
  if (!mirrorDeploy.ok) {
    for (const iss of mirrorDeploy.issues) {
      issues.push({
        code: `MIRROR_${iss.code}`,
        message: iss.message,
      });
    }
  }

  // 4. Đối chiếu từng trường release-meta.json giữa bản gương và bản chính
  const mirrorMeta = mirrorDeploy.details?.liveMeta ?? null;
  const fieldMismatches = [];
  if (primaryMeta && mirrorMeta) {
    const fields = requireExactSha ? [...PARITY_FIELDS, ...STRICT_PARITY_FIELDS] : PARITY_FIELDS;
    for (const f of fields) {
      if (primaryMeta[f] !== mirrorMeta[f]) {
        fieldMismatches.push({ field: f, primary: primaryMeta[f], mirror: mirrorMeta[f] });
      }
    }
    if (fieldMismatches.length > 0) {
      issues.push({
        code: 'RELEASE_META_PARITY_MISMATCH',
        message: `release-meta.json bản gương lệch bản chính ở ${fieldMismatches.map((x) => `${x.field}(${x.mirror}!=${x.primary})`).join(', ')}.`,
      });
    }
  }

  // 5. Xác minh bài học mẫu (.ybc) và audio mẫu nạp được trên bản gương
  try {
    const [lessonsRes, wordsRes, manifestRes] = await Promise.all([
      fetchImpl(`${mirrorBase}/content/stage-1/lessons.ybc?t=${ts}`, { cache: 'no-store' }),
      fetchImpl(`${mirrorBase}/content/stage-1/words.ybc?t=${ts}`, { cache: 'no-store' }),
      fetchImpl(`${mirrorBase}/audio/zh/manifest.json?t=${ts}`, { cache: 'no-store' }),
    ]);
    checks.sampleLessonsYbcStatus = lessonsRes.status;
    checks.sampleWordsYbcStatus = wordsRes.status;
    checks.sampleAudioManifestStatus = manifestRes.status;

    for (const [label, res] of [
      ['content/stage-1/lessons.ybc', lessonsRes],
      ['content/stage-1/words.ybc', wordsRes],
    ]) {
      if (res.status !== 200) {
        issues.push({ code: 'MIRROR_SAMPLE_LESSON_MISSING', message: `Bản gương thiếu ${label} (HTTP ${res.status}).` });
      } else {
        const bytes = new Uint8Array(await res.arrayBuffer());
        const magic = String.fromCharCode(bytes[0] ?? 0, bytes[1] ?? 0, bytes[2] ?? 0, bytes[3] ?? 0);
        if (magic !== 'YBC1' || bytes.length < 32) {
          issues.push({ code: 'MIRROR_SAMPLE_LESSON_CORRUPT', message: `Tệp ${label} trên bản gương hỏng định dạng YBC1.` });
        }
      }
    }

    if (manifestRes.status !== 200) {
      issues.push({ code: 'MIRROR_AUDIO_MANIFEST_MISSING', message: `Bản gương thiếu /audio/zh/manifest.json (HTTP ${manifestRes.status}).` });
    } else {
      const man = await manifestRes.json();
      const firstFile =
        Array.isArray(man?.files) && man.files.length > 0
          ? String(man.files[0])
          : man?.entries && typeof man.entries === 'object'
            ? Object.values(man.entries).find((v) => typeof v === 'string')
            : Object.values(man || {}).find((v) => typeof v === 'string' && v.endsWith('.mp3'));
      if (firstFile) {
        const mp3Path = firstFile.startsWith('/') ? firstFile : firstFile.startsWith('audio/') ? `/${firstFile}` : `/audio/zh/${firstFile}`;
        const audioBase =
          typeof mirrorMeta?.audioCdnOrigin === 'string' && /^https?:\/\//i.test(mirrorMeta.audioCdnOrigin)
            ? mirrorMeta.audioCdnOrigin.replace(/\/+$/, '')
            : mirrorBase;
        const mp3Res = await fetchImpl(`${audioBase}${mp3Path}?t=${ts}`, { cache: 'no-store' });
        checks.sampleAudioMp3Path = mp3Path;
        checks.sampleAudioMp3Status = mp3Res.status;
        if (mp3Res.status !== 200) {
          issues.push({ code: 'MIRROR_SAMPLE_AUDIO_MISSING', message: `Bản gương không phát được audio mẫu ${mp3Path} (HTTP ${mp3Res.status}).` });
        } else {
          const buf = new Uint8Array(await mp3Res.arrayBuffer());
          checks.sampleAudioMp3Bytes = buf.length;
          if (buf.length < 256) {
            issues.push({ code: 'MIRROR_SAMPLE_AUDIO_EMPTY', message: `Audio mẫu ${mp3Path} trên bản gương rỗng (${buf.length} bytes).` });
          }
        }
      }
    }
  } catch (err) {
    issues.push({
      code: 'MIRROR_SAMPLE_FETCH_ERROR',
      message: `Lỗi kiểm tra bài học/audio mẫu trên bản gương: ${err instanceof Error ? err.message : String(err)}`,
    });
  }

  return {
    ok: issues.length === 0,
    primaryUrl: primaryBase,
    mirrorUrl: mirrorBase,
    requireExactSha,
    primaryMeta,
    mirrorMeta,
    fieldMismatches,
    checks,
    issues,
  };
}

export async function verifyMirrorParity({
  primaryUrl = 'https://yubao.online',
  mirrorUrl,
  requireExactSha = false,
  fetchImpl = globalThis.fetch,
  retries = 1,
  delayMs = 5_000,
}) {
  const maxAttempts = Math.max(1, Number(retries) || 1);
  let lastResult = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    lastResult = await verifyMirrorParityOnce({
      primaryUrl,
      mirrorUrl,
      requireExactSha,
      fetchImpl,
    });
    lastResult.attempt = attempt;
    lastResult.maxAttempts = maxAttempts;
    if (lastResult.ok) return lastResult;
    if (attempt < maxAttempts && delayMs > 0) {
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
  return lastResult;
}

function parseArgs(argv) {
  const args = {
    primary: process.env.PRIMARY_URL || 'https://yubao.online',
    mirror: process.env.MIRROR_URL || '',
    strictSha: false,
    retries: 1,
    delayMs: 5_000,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--primary' && argv[i + 1]) args.primary = argv[++i];
    else if (a === '--mirror' && argv[i + 1]) args.mirror = argv[++i];
    else if (a === '--strict-sha') args.strictSha = true;
    else if (a === '--retries' && argv[i + 1]) args.retries = Number(argv[++i]) || 1;
    else if (a === '--delay-ms' && argv[i + 1]) args.delayMs = Number(argv[++i]) || 5_000;
  }
  return args;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const cli = parseArgs(process.argv.slice(2));
  verifyMirrorParity({
    primaryUrl: cli.primary,
    mirrorUrl: cli.mirror,
    requireExactSha: cli.strictSha,
    retries: cli.retries,
    delayMs: cli.delayMs,
  })
    .then((res) => {
      console.log(JSON.stringify(res, null, 2));
      if (!res.ok) {
        console.error(`[verify-mirror-parity] FAIL (${res.issues.map((x) => x.code).join(', ')})`);
        process.exit(1);
      }
      console.log(`[verify-mirror-parity] PASS — bản gương ${res.mirrorUrl} khớp bản chính ${res.primaryUrl} (attempt ${res.attempt}/${res.maxAttempts}).`);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
