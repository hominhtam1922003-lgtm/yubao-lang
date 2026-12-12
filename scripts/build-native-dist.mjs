/**
 * Tạo gói lõi offline `dist-app/` cho Windows EXE (Tauri 2) & Android APK (Capacitor):
 * - Dựng từ `dist/` (hoặc chạy `npm run build` trước nếu chưa dùng `--from-existing-dist`).
 * - GIỮ TRỌN nội dung `.ybc`, nét chữ Hán `strokes/*.json`, font WOFF2, icon, ảnh minh hoạ và 4 manifest audio
 *   để mở app & làm bài 100% không cần mạng.
 * - LOẠI BỎ toàn bộ ~18.200 tệp MP3 trong `dist-app/audio/` (giữ EXE <= 30 MB & APK <= 40 MB;
 *   khi phát âm trong ứng dụng, `audioPlayer.ts` tự tải lười từ `https://yubao.online/audio/` & cache CacheStorage).
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');
const DIST_APP_DIR = path.join(ROOT, 'dist-app');

function parseArgs(argv) {
  return {
    fromExistingDist: argv.includes('--from-existing-dist'),
    maxMb: Number(argv.find((a) => a.startsWith('--max-mb='))?.split('=')[1] ?? 35),
  };
}

function copyFilteredDir(srcDir, destDir, relPrefix = '') {
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);

    // Không nhét SW/Pages routing files và không nhét 18k+ file .mp3 vào gói cài đặt native
    if (rel === 'sw.js' || rel === '_headers' || rel === '.nojekyll' || rel === '404.html') continue;
    if (entry.isDirectory()) {
      copyFilteredDir(srcPath, destPath, rel);
    } else {
      if (/^audio\/.+\.mp3$/i.test(rel)) continue;
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function auditDir(dir, base = dir, stats = { files: 0, bytes: 0, mp3Count: 0, ybcCount: 0, manifests: [], topDirs: {} }) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      auditDir(abs, base, stats);
    } else {
      const sz = fs.statSync(abs).size;
      const rel = path.relative(base, abs).replace(/\\/g, '/');
      stats.files += 1;
      stats.bytes += sz;
      if (/\.mp3$/i.test(rel)) stats.mp3Count += 1;
      if (/\.ybc$/i.test(rel)) stats.ybcCount += 1;
      if (/^audio\/.*manifest\.json$/i.test(rel)) stats.manifests.push(rel);
      const top = rel.includes('/') ? rel.split('/')[0] : '(root)';
      stats.topDirs[top] = stats.topDirs[top] || { files: 0, mb: 0 };
      stats.topDirs[top].files += 1;
      stats.topDirs[top].mb = Number((stats.topDirs[top].mb + sz / (1024 * 1024)).toFixed(2));
    }
  }
  return stats;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.fromExistingDist || !fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
    const npmBin = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    execSync(`${npmBin} run build`, {
      cwd: ROOT,
      stdio: 'inherit',
      env: {
        ...process.env,
        VITE_BASE: '/',
        VITE_NATIVE_ASSET_ORIGIN: process.env.VITE_NATIVE_ASSET_ORIGIN || 'https://yubao.online',
      },
    });
  }

  if (!fs.existsSync(DIST_DIR)) {
    throw new Error('Không tìm thấy thư mục dist/ để đóng gói dist-app/.');
  }
  fs.rmSync(DIST_APP_DIR, { recursive: true, force: true });
  copyFilteredDir(DIST_DIR, DIST_APP_DIR);

  const stats = auditDir(DIST_APP_DIR);
  const totalMb = Number((stats.bytes / (1024 * 1024)).toFixed(2));
  if (stats.mp3Count > 0) {
    throw new Error(`dist-app/ vẫn còn ${stats.mp3Count} file .mp3! Phải = 0.`);
  }
  if (stats.ybcCount < 50) {
    throw new Error(`dist-app/ chỉ có ${stats.ybcCount} tệp .ybc (< 50), thiếu gói nội dung offline!`);
  }
  if (totalMb > args.maxMb) {
    throw new Error(`dist-app/ nặng ${totalMb} MB > ngưỡng ${args.maxMb} MB!`);
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        outDir: 'dist-app',
        filesCount: stats.files,
        totalMb,
        mp3Count: stats.mp3Count,
        ybcCount: stats.ybcCount,
        manifests: stats.manifests.sort(),
        breakdown: stats.topDirs,
      },
      null,
      2,
    ),
  );
}

main();
