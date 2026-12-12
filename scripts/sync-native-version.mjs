/**
 * Đồng bộ thống nhất phiên bản semver từ `package.json` (hoặc `--version X.Y.Z`) sang:
 * - `src-tauri/tauri.conf.json` (`version`)
 * - `src-tauri/Cargo.toml` (`version`)
 * - `android/app/build.gradle` (`versionName` & `versionCode` tăng dần đơn điệu)
 *
 * Công thức `versionCode`: `major * 10000 + minor * 100 + patch` (có thể ghi đè `--version-code N`).
 * Dùng `--check` trong CI để đảm bảo 0 lệch phiên bản.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const out = { check: false, writePkg: false, version: null, versionCode: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--check') out.check = true;
    else if (a === '--write-pkg') out.writePkg = true;
    else if (a === '--version' && argv[i + 1]) out.version = argv[++i].replace(/^v/i, '').trim();
    else if (a === '--version-code' && argv[i + 1]) out.versionCode = Number.parseInt(argv[++i], 10);
  }
  return out;
}

export function semverToVersionCode(ver) {
  const m = /^(\d+)\.(\d+)\.(\d+)/.exec(String(ver ?? '').trim());
  if (!m) throw new Error(`Phiên bản semver không hợp lệ: "${ver}"`);
  return Number(m[1]) * 10000 + Number(m[2]) * 100 + Number(m[3]);
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const pkgPath = path.join(ROOT, 'package.json');
  const pkgRaw = fs.readFileSync(pkgPath, 'utf8');
  const pkg = JSON.parse(pkgRaw);
  const targetVersion = args.version || pkg.version;
  if (!/^\d+\.\d+\.\d+$/.test(targetVersion)) {
    throw new Error(`version phải có dạng X.Y.Z (nhận "${targetVersion}")`);
  }
  const targetCode = Number.isFinite(args.versionCode) && args.versionCode > 0
    ? args.versionCode
    : semverToVersionCode(targetVersion);

  const issues = [];

  if (args.writePkg && pkg.version !== targetVersion) {
    if (args.check) {
      issues.push(`package.json: version=${pkg.version} != ${targetVersion}`);
    } else {
      pkg.version = targetVersion;
      fs.writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`, 'utf8');
    }
  }

  // 1. src-tauri/tauri.conf.json
  const tauriConfPath = path.join(ROOT, 'src-tauri/tauri.conf.json');
  if (fs.existsSync(tauriConfPath)) {
    const conf = JSON.parse(fs.readFileSync(tauriConfPath, 'utf8'));
    if (conf.version !== targetVersion) {
      if (args.check) {
        issues.push(`src-tauri/tauri.conf.json: version=${conf.version} != ${targetVersion}`);
      } else {
        conf.version = targetVersion;
        fs.writeFileSync(tauriConfPath, `${JSON.stringify(conf, null, 2)}\n`, 'utf8');
      }
    }
  }

  // 2. src-tauri/Cargo.toml
  const cargoPath = path.join(ROOT, 'src-tauri/Cargo.toml');
  if (fs.existsSync(cargoPath)) {
    const cargoText = fs.readFileSync(cargoPath, 'utf8');
    const verMatch = /^(version\s*=\s*)"([^"]+)"/m.exec(cargoText);
    if (!verMatch) {
      issues.push('src-tauri/Cargo.toml: không tìm thấy dòng version = "..."');
    } else if (verMatch[2] !== targetVersion) {
      if (args.check) {
        issues.push(`src-tauri/Cargo.toml: version=${verMatch[2]} != ${targetVersion}`);
      } else {
        const updated = cargoText.replace(/^(version\s*=\s*)"[^"]+"/m, `$1"${targetVersion}"`);
        fs.writeFileSync(cargoPath, updated, 'utf8');
      }
    }
  }

  // 3. android/app/build.gradle
  const gradlePath = path.join(ROOT, 'android/app/build.gradle');
  if (fs.existsSync(gradlePath)) {
    let gradleText = fs.readFileSync(gradlePath, 'utf8');
    const codeMatch = /^\s*versionCode\s+(\d+)/m.exec(gradleText);
    const nameMatch = /^\s*versionName\s+"([^"]+)"/m.exec(gradleText);
    const curCode = codeMatch ? Number(codeMatch[1]) : null;
    const curName = nameMatch ? nameMatch[1] : null;
    if (args.check) {
      if (curName !== targetVersion) issues.push(`android/app/build.gradle: versionName=${curName} != ${targetVersion}`);
      if (curCode !== targetCode) issues.push(`android/app/build.gradle: versionCode=${curCode} != ${targetCode}`);
    } else {
      if (codeMatch) {
        gradleText = gradleText.replace(/^(\s*versionCode\s+)\d+/m, `$1${targetCode}`);
      }
      if (nameMatch) {
        gradleText = gradleText.replace(/^(\s*versionName\s+)"[^"]+"/m, `$1"${targetVersion}"`);
      }
      fs.writeFileSync(gradlePath, gradleText, 'utf8');
    }
  }

  if (args.check && issues.length > 0) {
    console.error('[native:sync-version] FAIL:\n' + issues.map((x) => `  - ${x}`).join('\n'));
    process.exit(1);
  }
  console.log(
    JSON.stringify({
      ok: true,
      mode: args.check ? 'check' : 'sync',
      version: targetVersion,
      versionCode: targetCode,
    }),
  );
}

main();
