#!/usr/bin/env node
/**
 * Đồng bộ 672 file MP3 đã đệm khung câm MPEG Layer-3 (từ commit `88b03b525`) lên Cloudflare R2 (`yubao-audio`).
 * Dùng trực tiếp `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` qua `wrangler r2 object put --remote`
 * (chạy tự động 1 bấm qua GitHub Actions `Sync 672 Padded Audio MP3s to Cloudflare R2` hoặc chạy cục bộ).
 */
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const bucketIdx = process.argv.indexOf('--bucket');
const bucket = bucketIdx >= 0 && process.argv[bucketIdx + 1] ? process.argv[bucketIdx + 1] : 'yubao-audio';
const dryRun = process.argv.includes('--dry-run');

function listPaddedAudioFiles() {
  const out = execFileSync(
    'git',
    ['diff', '--name-only', '6ad9cf8ff..88b03b525', '--', 'public/audio/'],
    { cwd: ROOT, encoding: 'utf8' },
  );
  return out
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter((s) => s.endsWith('.mp3') && fs.existsSync(path.join(ROOT, s)));
}

const files = listPaddedAudioFiles();
console.log(`[r2-sync] Found ${files.length} padded MP3 files to sync to bucket "${bucket}" (dryRun=${dryRun}).`);
if (files.length === 0) {
  console.error('[r2-sync] No padded audio files found in diff 6ad9cf8ff..88b03b525.');
  process.exit(1);
}

if (dryRun) {
  console.log('[r2-sync] Sample:', files.slice(0, 5));
  process.exit(0);
}

let uploaded = 0;
let failed = 0;
const npxCmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';

for (const rel of files) {
  const r2Key = rel.replace(/^public\//, '');
  const abs = path.join(ROOT, rel);
  const res = spawnSync(
    npxCmd,
    ['--yes', 'wrangler', 'r2', 'object', 'put', `${bucket}/${r2Key}`, '--file', abs, '--content-type', 'audio/mpeg', '--remote'],
    { cwd: ROOT, stdio: 'pipe', encoding: 'utf8' },
  );
  if (res.status === 0) {
    uploaded += 1;
    if (uploaded % 50 === 0 || uploaded === files.length) {
      console.log(`[r2-sync] Progress: ${uploaded}/${files.length} uploaded...`);
    }
  } else {
    failed += 1;
    console.error(`[r2-sync] FAILED ${r2Key}:`, (res.stderr || res.stdout || '').slice(0, 200));
  }
}

console.log(`[r2-sync] Done: uploaded=${uploaded}, failed=${failed}, total=${files.length}.`);
if (failed > 0) process.exit(1);
