/**
 * Cổng kiểm định sau deploy & giám sát lệch bản Live ↔ Repo (YL-040):
 * - So khớp `commitSha`, `swCacheName`, `audioCacheName`, `contentVaultVer` và SHA-256 của `sw.js`
 *   giữa bản đang phục vụ trên live (`/release-meta.json` + `/sw.js`) với commit đích vừa deploy.
 * - Kiểm tra bắt buộc kho niêm phong `.ybc` (`words.json` = 404, `words.ybc` = 200 với magic `YBC1`)
 *   và dữ liệu nét chữ (`/strokes/一.json`, `/strokes/专.json` = 200 JSON hợp lệ).
 * - Trả exit code 1 ngay khi phát hiện deploy bản cũ (`STALE_COMMIT_SHA`), SW cũ (`SW_CACHE_MISMATCH`),
 *   hoặc hỏng niêm phong/nét chữ.
 *
 * Cách dùng:
 *   node scripts/verify-live-deploy.mjs --url https://yubao.online --expected-sha <sha>
 *   node scripts/verify-live-deploy.mjs --url https://yubao.online --expected-sha HEAD --retries 1
 */
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function sha256Hex(input) {
  return crypto.createHash('sha256').update(input).digest('hex');
}

export function readExpectedReleaseFromRepo(root = ROOT) {
  const swPath = path.join(root, 'public', 'sw.js');
  const swBody = fs.readFileSync(swPath, 'utf8');
  const cacheMatch = /const\s+CACHE_NAME\s*=\s*'([^']+)'/.exec(swBody);
  const strokesMatch = /const\s+STROKES_CACHE\s*=\s*'([^']+)'/.exec(swBody);
  const audioMatch = /const\s+AUDIO_CACHE\s*=\s*'([^']+)'/.exec(swBody);

  const rvPath = path.join(root, 'src', 'config', 'releaseVersion.ts');
  const rvBody = fs.readFileSync(rvPath, 'utf8');
  const numMatch = /export\s+const\s+RELEASE_NUM\s*=\s*(\d+)/.exec(rvBody);
  const dateMatch = /export\s+const\s+RELEASE_DATE_TAG\s*=\s*'([^']+)'/.exec(rvBody);

  const releaseNum = numMatch ? Number(numMatch[1]) : null;
  const dateTag = dateMatch ? dateMatch[1] : null;
  const contentVaultVer = releaseNum !== null && dateTag ? `${dateTag}-v${releaseNum}` : null;

  return {
    swCacheName: cacheMatch?.[1] ?? null,
    strokesCacheName: strokesMatch?.[1] ?? null,
    audioCacheName: audioMatch?.[1] ?? null,
    contentVaultVer,
    swSha256: sha256Hex(swBody),
  };
}

function resolveGitSha(expectedShaArg, root = ROOT) {
  if (expectedShaArg && expectedShaArg !== 'HEAD') {
    return expectedShaArg.trim();
  }
  if (process.env.GITHUB_SHA && (!expectedShaArg || expectedShaArg === 'HEAD')) {
    return process.env.GITHUB_SHA.trim();
  }
  try {
    return execSync('git rev-parse HEAD', { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    try {
      const headPath = path.join(root, '.git', 'HEAD');
      if (fs.existsSync(headPath)) {
        const rawHead = fs.readFileSync(headPath, 'utf8').trim();
        if (rawHead.startsWith('ref:')) {
          const refFile = path.join(root, '.git', rawHead.slice(4).trim());
          if (fs.existsSync(refFile)) return fs.readFileSync(refFile, 'utf8').trim();
        } else if (/^[0-9a-f]{40}$/i.test(rawHead)) {
          return rawHead;
        }
      }
    } catch {
      // ignore
    }
    return '';
  }
}

export async function checkLiveDeployOnce({
  liveUrl,
  expectedSha,
  expectedCacheName,
  expectedAudioCacheName,
  expectedVaultVer,
  fetchImpl = globalThis.fetch,
}) {
  const base = String(liveUrl || '').replace(/\/+$/, '');
  const ts = Date.now();
  const issues = [];
  const details = {
    liveUrl: base,
    expectedSha: expectedSha || null,
    expectedCacheName: expectedCacheName || null,
    expectedAudioCacheName: expectedAudioCacheName || null,
    expectedVaultVer: expectedVaultVer || null,
    liveMeta: null,
    liveSwCacheName: null,
    liveAudioCacheName: null,
    checks: {},
  };

  // 1. Kiểm tra /release-meta.json (so khớp commitSha đích + phiên bản SW/Vault)
  let liveMeta = null;
  try {
    const metaRes = await fetchImpl(`${base}/release-meta.json?t=${ts}`, { cache: 'no-store' });
    details.checks.releaseMetaStatus = metaRes.status;
    if (!metaRes.ok) {
      issues.push({
        code: 'MISSING_RELEASE_META',
        message: `Live không có /release-meta.json (HTTP ${metaRes.status}) — bản đang chạy có thể là bản cũ trước khi gắn cổng YL-040.`,
      });
    } else {
      liveMeta = await metaRes.json();
      details.liveMeta = liveMeta;
      const liveSha = String(liveMeta?.commitSha ?? '').trim();
      if (expectedSha) {
        const matches =
          liveSha === expectedSha ||
          (liveSha.length >= 7 && expectedSha.startsWith(liveSha)) ||
          (expectedSha.length >= 7 && liveSha.startsWith(expectedSha));
        if (!matches) {
          issues.push({
            code: 'STALE_COMMIT_SHA',
            message: `Bản live đang phục vụ commit "${liveSha || 'unknown'}", lệch với commit đích "${expectedSha}".`,
          });
        }
      }
      if (expectedCacheName && liveMeta?.swCacheName !== expectedCacheName) {
        issues.push({
          code: 'META_CACHE_MISMATCH',
          message: `release-meta.json ghi swCacheName="${liveMeta?.swCacheName}", kỳ vọng "${expectedCacheName}".`,
        });
      }
      if (expectedVaultVer && liveMeta?.contentVaultVer !== expectedVaultVer) {
        issues.push({
          code: 'VAULT_VER_MISMATCH',
          message: `release-meta.json ghi contentVaultVer="${liveMeta?.contentVaultVer}", kỳ vọng "${expectedVaultVer}".`,
        });
      }
    }
  } catch (err) {
    issues.push({
      code: 'RELEASE_META_FETCH_ERROR',
      message: `Lỗi tải /release-meta.json: ${err instanceof Error ? err.message : String(err)}`,
    });
  }

  // 2. Kiểm tra /sw.js (CACHE_NAME, AUDIO_CACHE và đối chiếu SHA-256 với release-meta.json)
  try {
    const swRes = await fetchImpl(`${base}/sw.js?t=${ts}`, { cache: 'no-store' });
    details.checks.swStatus = swRes.status;
    if (!swRes.ok) {
      issues.push({ code: 'SW_HTTP_ERROR', message: `Tải /sw.js thất bại (HTTP ${swRes.status}).` });
    } else {
      const swText = await swRes.text();
      const liveCache = /const\s+CACHE_NAME\s*=\s*'([^']+)'/.exec(swText)?.[1] ?? null;
      const liveAudioCache = /const\s+AUDIO_CACHE\s*=\s*'([^']+)'/.exec(swText)?.[1] ?? null;
      details.liveSwCacheName = liveCache;
      details.liveAudioCacheName = liveAudioCache;
      if (expectedCacheName && liveCache !== expectedCacheName) {
        issues.push({
          code: 'SW_CACHE_MISMATCH',
          message: `Live sw.js đang giữ CACHE_NAME="${liveCache}", kỳ vọng "${expectedCacheName}".`,
        });
      }
      if (expectedAudioCacheName && liveAudioCache !== expectedAudioCacheName) {
        issues.push({
          code: 'SW_AUDIO_CACHE_MISMATCH',
          message: `Live sw.js đang giữ AUDIO_CACHE="${liveAudioCache}", kỳ vọng "${expectedAudioCacheName}".`,
        });
      }
      if (liveMeta?.swSha256) {
        const liveSwHash = sha256Hex(swText);
        details.checks.liveSwSha256 = liveSwHash;
        if (liveSwHash !== liveMeta.swSha256) {
          issues.push({
            code: 'SW_HASH_DRIFT',
            message: `Hash sw.js live (${liveSwHash.slice(0, 12)}) lệch với release-meta.json (${String(liveMeta.swSha256).slice(0, 12)}) — dấu hiệu CDN nửa cũ nửa mới.`,
          });
        }
      }
    }
  } catch (err) {
    issues.push({
      code: 'SW_FETCH_ERROR',
      message: `Lỗi tải /sw.js: ${err instanceof Error ? err.message : String(err)}`,
    });
  }

  // 2b. YL-118: Kiểm tra manifest phát hành nguyên tử `/release-manifest.json` đồng khớp với `/release-meta.json`
  if (liveMeta?.bundleDigest || liveMeta?.releaseId) {
    try {
      const manRes = await fetchImpl(`${base}/release-manifest.json?t=${ts}`, { cache: 'no-store' });
      details.checks.releaseManifestStatus = manRes.status;
      if (!manRes.ok) {
        issues.push({
          code: 'ATOMIC_MANIFEST_MISSING',
          message: `Live thiếu /release-manifest.json (HTTP ${manRes.status}) trong khi release-meta.json khai báo bản nguyên tử ${liveMeta.releaseId ?? ''}.`,
        });
      } else {
        const liveMan = await manRes.json();
        details.liveManifestReleaseId = liveMan?.releaseId ?? null;
        if (liveMeta.releaseId && liveMan?.releaseId !== liveMeta.releaseId) {
          issues.push({
            code: 'ATOMIC_MANIFEST_DRIFT',
            message: `release-manifest.json releaseId="${liveMan?.releaseId}" lệch release-meta.json ("${liveMeta.releaseId}") — phát hiện trạng thái nửa cũ nửa mới.`,
          });
        }
        if (liveMeta.bundleDigest && liveMan?.bundleDigest !== liveMeta.bundleDigest) {
          issues.push({
            code: 'ATOMIC_MANIFEST_DRIFT',
            message: 'bundleDigest của /release-manifest.json lệch /release-meta.json.',
          });
        }
        if (
          (expectedCacheName && liveMan?.swCacheName !== expectedCacheName) ||
          (expectedVaultVer && liveMan?.contentVaultVer !== expectedVaultVer) ||
          (expectedAudioCacheName && liveMan?.audioCacheName !== expectedAudioCacheName)
        ) {
          issues.push({
            code: 'ATOMIC_MANIFEST_VERSION_MISMATCH',
            message: `release-manifest.json có bộ version không khớp đích deploy (sw=${liveMan?.swCacheName}, vault=${liveMan?.contentVaultVer}, audio=${liveMan?.audioCacheName}).`,
          });
        }
      }
    } catch (err) {
      issues.push({
        code: 'ATOMIC_MANIFEST_FETCH_ERROR',
        message: `Lỗi tải /release-manifest.json: ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  }

  // 3. Kiểm tra niêm phong .ybc + file nét chữ live
  try {
    const [jsonRes, ybcRes, strokeOneRes, strokeTrackRes] = await Promise.all([
      fetchImpl(`${base}/content/en/stage-1/words.json?t=${ts}`, { cache: 'no-store' }),
      fetchImpl(`${base}/content/en/stage-1/words.ybc?t=${ts}`, { cache: 'no-store' }),
      fetchImpl(`${base}/strokes/%E4%B8%80.json?t=${ts}`, { cache: 'no-store' }),
      fetchImpl(`${base}/strokes/%E4%B8%93.json?t=${ts}`, { cache: 'no-store' }),
    ]);
    details.checks.wordsJsonStatus = jsonRes.status;
    details.checks.wordsYbcStatus = ybcRes.status;
    details.checks.strokeOneStatus = strokeOneRes.status;
    details.checks.strokeTrackStatus = strokeTrackRes.status;

    if (jsonRes.status !== 404) {
      issues.push({ code: 'RAW_JSON_EXPOSED', message: `/content/en/stage-1/words.json trả HTTP ${jsonRes.status} (phải là 404).` });
    }
    if (ybcRes.status !== 200) {
      issues.push({ code: 'YBC_MISSING', message: `/content/en/stage-1/words.ybc trả HTTP ${ybcRes.status} (phải là 200).` });
    } else {
      const ybcBytes = new Uint8Array(await ybcRes.arrayBuffer());
      const magic = String.fromCharCode(ybcBytes[0] ?? 0, ybcBytes[1] ?? 0, ybcBytes[2] ?? 0, ybcBytes[3] ?? 0);
      if (magic !== 'YBC1') {
        issues.push({ code: 'YBC_INVALID_MAGIC', message: `/content/en/stage-1/words.ybc không có header YBC1 (nhận "${magic}").` });
      }
    }
    for (const [label, res] of [
      ['一.json', strokeOneRes],
      ['专.json', strokeTrackRes],
    ]) {
      if (res.status !== 200) {
        issues.push({ code: 'STROKE_HTTP_ERROR', message: `/strokes/${label} trả HTTP ${res.status}.` });
      } else {
        try {
          const parsed = await res.json();
          if (!Array.isArray(parsed?.strokes) || parsed.strokes.length === 0) {
            issues.push({ code: 'STROKE_INVALID_JSON', message: `/strokes/${label} thiếu mảng strokes hợp lệ.` });
          }
        } catch {
          issues.push({ code: 'STROKE_INVALID_JSON', message: `/strokes/${label} không parse được JSON.` });
        }
      }
    }
  } catch (err) {
    issues.push({
      code: 'ASSETS_FETCH_ERROR',
      message: `Lỗi kiểm tra tài nguyên live (.ybc / strokes): ${err instanceof Error ? err.message : String(err)}`,
    });
  }

  return { ok: issues.length === 0, issues, details };
}

export async function verifyLiveDeploy({
  liveUrl,
  expectedSha,
  expectedCacheName,
  expectedAudioCacheName,
  expectedVaultVer,
  fetchImpl = globalThis.fetch,
  retries = 1,
  delayMs = 10_000,
}) {
  let lastResult = null;
  const maxAttempts = Math.max(1, Number(retries) || 1);
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    lastResult = await checkLiveDeployOnce({
      liveUrl,
      expectedSha,
      expectedCacheName,
      expectedAudioCacheName,
      expectedVaultVer,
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

function parseCliArgs(argv) {
  const args = {
    url: process.env.LIVE_URL || 'https://yubao.online',
    expectedSha: process.env.EXPECTED_SHA || process.env.GITHUB_SHA || 'HEAD',
    retries: 1,
    delayMs: 10_000,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--url' && argv[i + 1]) args.url = argv[++i];
    else if (a === '--expected-sha' && argv[i + 1]) args.expectedSha = argv[++i];
    else if (a === '--retries' && argv[i + 1]) args.retries = Number(argv[++i]) || 1;
    else if (a === '--delay-ms' && argv[i + 1]) args.delayMs = Number(argv[++i]) || 10_000;
  }
  return args;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const cli = parseCliArgs(process.argv.slice(2));
  const expected = readExpectedReleaseFromRepo(ROOT);
  const sha = resolveGitSha(cli.expectedSha, ROOT);
  verifyLiveDeploy({
    liveUrl: cli.url,
    expectedSha: sha,
    expectedCacheName: expected.swCacheName,
    expectedAudioCacheName: expected.audioCacheName,
    expectedVaultVer: expected.contentVaultVer,
    retries: cli.retries,
    delayMs: cli.delayMs,
  })
    .then((res) => {
      console.log(JSON.stringify(res, null, 2));
      if (!res.ok) {
        console.error(`[verify-live-deploy] FAIL (${res.issues.map((x) => x.code).join(', ')})`);
        process.exit(1);
      }
      console.log(`[verify-live-deploy] PASS — live matches commit ${sha.slice(0, 7)} (${expected.swCacheName}) on attempt ${res.attempt}/${res.maxAttempts}.`);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
