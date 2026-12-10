/**
 * Nguồn số liệu tồn kho duy nhất & Cổng đối chiếu hồ sơ build (YL-036):
 * - Đếm trực tiếp số file thực tế trên kho: MP3 âm thanh (`public/audio/**\/*.mp3`),
 *   dữ liệu nét chữ (`public/strokes/*.json`), và số mục từ vựng trong `content/`.
 * - Đồng bộ tự động sang `docs/build-profile.json` và khối `<!-- BUILD-PROFILE-START -->`
 *   trong `README.md` khi chạy `--sync`.
 * - Trong CI (`npm run qa:profile`), đối chiếu sai lệch = 0 giữa số liệu thực tế trên đĩa,
 *   `docs/build-profile.json` và `README.md` — lệch dù chỉ 1 file là FAIL CI (exit 1).
 *
 * Cách dùng:
 *   node scripts/verify-build-profile.mjs                  # kiểm định sai lệch = 0 trên đĩa (dùng trong CI)
 *   node scripts/verify-build-profile.mjs --sync           # cập nhật docs/build-profile.json + README.md theo đĩa
 *   node scripts/verify-build-profile.mjs --sync --git-head # cập nhật theo cây commit HEAD (tránh file nháp chưa track)
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

export const PROFILE_MARKER_START = '<!-- BUILD-PROFILE-START (auto-synced by scripts/verify-build-profile.mjs, YL-036) -->';
export const PROFILE_MARKER_END = '<!-- BUILD-PROFILE-END -->';

export function formatViInt(n) {
  return Math.trunc(Number(n) || 0)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function walkRelativePosix(baseDir, rootDir, out = []) {
  if (!fs.existsSync(baseDir)) return out;
  for (const e of fs.readdirSync(baseDir, { withFileTypes: true })) {
    const abs = path.join(baseDir, e.name);
    if (e.isDirectory()) {
      walkRelativePosix(abs, rootDir, out);
    } else {
      out.push(path.relative(rootDir, abs).replace(/\\/g, '/'));
    }
  }
  return out;
}

function findGitExecutable() {
  const desktopCandidates = [];
  const localAppData = process.env.LOCALAPPDATA;
  if (localAppData) {
    const ghDir = path.join(localAppData, 'GitHubDesktop');
    if (fs.existsSync(ghDir)) {
      for (const entry of fs.readdirSync(ghDir, { withFileTypes: true })) {
        if (entry.isDirectory() && entry.name.startsWith('app-')) {
          desktopCandidates.push(path.join(ghDir, entry.name, 'resources', 'app', 'git', 'cmd', 'git.exe'));
        }
      }
    }
  }
  const candidates = [
    process.env.GIT_EXECUTABLE,
    'git',
    ...desktopCandidates,
    'C:\\Users\\Administrator\\AppData\\Local\\GitHubDesktop\\app-3.7.2\\resources\\app\\git\\cmd\\git.exe',
  ].filter(Boolean);
  for (const cand of candidates) {
    try {
      execFileSync(cand, ['--version'], { stdio: ['ignore', 'pipe', 'ignore'] });
      return cand;
    } catch {
      // try next
    }
  }
  return null;
}

export function listGitHeadFiles(repoRoot = ROOT, prefixes = ['public/audio', 'public/strokes', 'content']) {
  const gitBin = findGitExecutable();
  if (!gitBin) throw new Error('Không tìm thấy git để đọc cây HEAD (--git-head).');
  const out = execFileSync(gitBin, ['-c', 'core.quotepath=false', 'ls-tree', '-r', '--name-only', 'HEAD', ...prefixes], {
    cwd: repoRoot,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  return out
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function countJsonWords(filePath) {
  if (!fs.existsSync(filePath)) return 0;
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (Array.isArray(raw)) return raw.length;
    if (Array.isArray(raw?.words)) return raw.words.length;
    return 0;
  } catch {
    return 0;
  }
}

/**
 * Thu thập tồn kho thực tế của repo (từ đĩa hoặc danh sách file override / HEAD).
 */
export function collectRepoInventory(repoRoot = ROOT, options = {}) {
  const root = path.resolve(repoRoot);
  let audioRelPaths;
  let strokeRelPaths;
  let contentRelPaths;

  if (Array.isArray(options.filesOverride)) {
    const files = options.filesOverride.map((f) => String(f).replace(/\\/g, '/'));
    audioRelPaths = files.filter((f) => f.startsWith('public/audio/') && f.endsWith('.mp3'));
    strokeRelPaths = files.filter((f) => f.startsWith('public/strokes/') && f.endsWith('.json'));
    contentRelPaths = files.filter((f) => f.startsWith('content/') && f.endsWith('.json'));
  } else if (options.useGitHead) {
    const files = listGitHeadFiles(root);
    audioRelPaths = files.filter((f) => f.startsWith('public/audio/') && f.endsWith('.mp3'));
    strokeRelPaths = files.filter((f) => f.startsWith('public/strokes/') && f.endsWith('.json'));
    contentRelPaths = files.filter((f) => f.startsWith('content/') && f.endsWith('.json'));
  } else {
    audioRelPaths = walkRelativePosix(path.join(root, 'public/audio'), root).filter((f) => f.endsWith('.mp3'));
    strokeRelPaths = walkRelativePosix(path.join(root, 'public/strokes'), root).filter((f) => f.endsWith('.json'));
    contentRelPaths = walkRelativePosix(path.join(root, 'content'), root).filter((f) => f.endsWith('.json'));
  }

  let zhAudio = 0;
  let enAudio = 0;
  let jaAudio = 0;
  let otherAudio = 0;
  for (const rel of audioRelPaths) {
    if (rel.startsWith('public/audio/en/')) enAudio += 1;
    else if (rel.startsWith('public/audio/ja/')) jaAudio += 1;
    else if (rel.startsWith('public/audio/zh/') || /^public\/audio\/[^/]+\.mp3$/.test(rel)) zhAudio += 1;
    else otherAudio += 1;
  }

  let zhMainWords = 0;
  let zhTrackWords = 0;
  let enWords = 0;
  let jaWords = 0;
  for (let s = 1; s <= 4; s++) {
    zhMainWords += countJsonWords(path.join(root, `content/stage-${s}/words.json`));
    zhTrackWords += countJsonWords(path.join(root, `content/tracks/bct/stage-${s}/words.json`));
    zhTrackWords += countJsonWords(path.join(root, `content/tracks/nang-cao/stage-${s}/words.json`));
    enWords += countJsonWords(path.join(root, `content/en/stage-${s}/words.json`));
    jaWords += countJsonWords(path.join(root, `content/ja/stage-${s}/words.json`));
  }

  return {
    schemaVersion: 1,
    audioMp3Total: audioRelPaths.length,
    audioByLang: {
      zh: zhAudio,
      en: enAudio,
      ja: jaAudio,
      other: otherAudio,
    },
    strokeFilesTotal: strokeRelPaths.length,
    contentJsonFilesTotal: contentRelPaths.length,
    wordsByLang: {
      zhMain: zhMainWords,
      zhTracks: zhTrackWords,
      zhTotal: zhMainWords + zhTrackWords,
      en: enWords,
      ja: jaWords,
      total: zhMainWords + zhTrackWords + enWords + jaWords,
    },
  };
}

export function renderReadmeProfileBlock(inv) {
  const lines = [
    PROFILE_MARKER_START,
    `  - **Tiếng Trung (HSK 1–4 + BCT/Nâng cao):** ${formatViInt(inv.wordsByLang.zhTotal)} từ vựng (${formatViInt(inv.wordsByLang.zhMain)} chính + ${formatViInt(inv.wordsByLang.zhTracks)} chuyên sâu), ${formatViInt(inv.strokeFilesTotal)} dữ liệu nét viết HanziWriter offline, Pinyin & Thanh điệu Lab, Giản thể / Phồn thể.`,
    `  - **Kho âm thanh offline toàn hệ thống:** ${formatViInt(inv.audioMp3Total)} file MP3 (Hoa: ${formatViInt(inv.audioByLang.zh)} · Anh: ${formatViInt(inv.audioByLang.en)} · Nhật: ${formatViInt(inv.audioByLang.ja)} — tự đối chiếu sai lệch 0 trong CI qua \`npm run qa:profile\`).`,
    `  - **Tiếng Anh (CEFR A1–B2):** ${formatViInt(inv.wordsByLang.en)} từ vựng (lazy-load theo từng Cấp độ), 44 âm IPA + 8 Thì cốt lõi + 20 Động từ bất quy tắc, giọng đọc US/UK, Smart Mistake Coach Việt→Anh.`,
    `  - **Tiếng Nhật (JLPT N5–N3):** ${formatViInt(inv.wordsByLang.ja)} từ N5–N3 (lazy-load theo từng Cấp độ), 46 Hiragana + 46 Katakana + Biến âm + **100 chữ Kanji kèm Hán–Việt**, Bảng chia thể Godan/Ichidan, bật/tắt Furigana.`,
    PROFILE_MARKER_END,
  ];
  return lines.join('\n');
}

export function syncBuildProfile(repoRoot = ROOT, options = {}) {
  const root = path.resolve(repoRoot);
  const inv = collectRepoInventory(root, options);
  const profilePath = path.join(root, 'docs', 'build-profile.json');
  fs.mkdirSync(path.dirname(profilePath), { recursive: true });
  fs.writeFileSync(profilePath, `${JSON.stringify(inv, null, 2)}\n`, 'utf8');

  const readmePath = path.join(root, 'README.md');
  if (fs.existsSync(readmePath)) {
    const readme = fs.readFileSync(readmePath, 'utf8');
    const block = renderReadmeProfileBlock(inv);
    let updated;
    if (readme.includes(PROFILE_MARKER_START) && readme.includes(PROFILE_MARKER_END)) {
      const rx = new RegExp(
        `${PROFILE_MARKER_START.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\s\\S]*?${PROFILE_MARKER_END.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`,
      );
      updated = readme.replace(rx, block);
    } else {
      // Thay thế 3 dòng ngôn ngữ cũ trong README.md khi chạy đồng bộ lần đầu
      const legacyRx =
        /  - \*\*Tiếng Trung[\s\S]*?  - \*\*Tiếng Nhật[^\r\n]*/;
      if (!legacyRx.test(readme)) {
        throw new Error('Không tìm thấy khối thông số ngôn ngữ hoặc marker BUILD-PROFILE trong README.md.');
      }
      updated = readme.replace(legacyRx, block);
    }
    fs.writeFileSync(readmePath, updated, 'utf8');
  }

  return inv;
}

export function verifyBuildProfile(repoRoot = ROOT, options = {}) {
  const root = path.resolve(repoRoot);
  const actual = collectRepoInventory(root, options);
  const issues = [];

  const profilePath = path.join(root, 'docs', 'build-profile.json');
  let recorded = null;
  if (!fs.existsSync(profilePath)) {
    issues.push({ code: 'PROFILE_JSON_MISSING', message: 'Thiếu docs/build-profile.json. Chạy `npm run qa:profile:sync`.' });
  } else {
    try {
      recorded = JSON.parse(fs.readFileSync(profilePath, 'utf8'));
      const checks = [
        ['audioMp3Total', recorded.audioMp3Total, actual.audioMp3Total],
        ['audioByLang.zh', recorded.audioByLang?.zh, actual.audioByLang.zh],
        ['audioByLang.en', recorded.audioByLang?.en, actual.audioByLang.en],
        ['audioByLang.ja', recorded.audioByLang?.ja, actual.audioByLang.ja],
        ['audioByLang.other', recorded.audioByLang?.other, actual.audioByLang.other],
        ['strokeFilesTotal', recorded.strokeFilesTotal, actual.strokeFilesTotal],
        ['contentJsonFilesTotal', recorded.contentJsonFilesTotal, actual.contentJsonFilesTotal],
        ['wordsByLang.zhMain', recorded.wordsByLang?.zhMain, actual.wordsByLang.zhMain],
        ['wordsByLang.zhTracks', recorded.wordsByLang?.zhTracks, actual.wordsByLang.zhTracks],
        ['wordsByLang.en', recorded.wordsByLang?.en, actual.wordsByLang.en],
        ['wordsByLang.ja', recorded.wordsByLang?.ja, actual.wordsByLang.ja],
      ];
      for (const [field, recVal, actVal] of checks) {
        if (recVal !== actVal) {
          issues.push({
            code: 'PROFILE_COUNT_DRIFT',
            field,
            recorded: recVal,
            actual: actVal,
            message: `Lệch số liệu ${field}: docs/build-profile.json=${recVal}, thực tế=${actVal} (sai lệch ${Number(actVal) - Number(recVal)}). Chạy \`npm run qa:profile:sync\`.`,
          });
        }
      }
    } catch (err) {
      issues.push({
        code: 'PROFILE_JSON_INVALID',
        message: `Lỗi parse docs/build-profile.json: ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  }

  const readmePath = path.join(root, 'README.md');
  if (!fs.existsSync(readmePath)) {
    issues.push({ code: 'README_MISSING', message: 'Thiếu README.md.' });
  } else {
    const readmeNorm = fs.readFileSync(readmePath, 'utf8').replace(/\r\n/g, '\n');
    const expectedBlock = renderReadmeProfileBlock(actual);
    if (!readmeNorm.includes(expectedBlock)) {
      issues.push({
        code: 'README_PROFILE_DRIFT',
        message: 'Khối số liệu tồn kho trong README.md lệch số đo thực tế trên kho. Chạy `npm run qa:profile:sync`.',
      });
    }
  }

  return { ok: issues.length === 0, issues, actual, recorded };
}

const isMain =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  path.resolve(process.argv[1]) === __filename;

if (isMain) {
  const useGitHead = process.argv.includes('--git-head');
  if (process.argv.includes('--sync')) {
    const inv = syncBuildProfile(ROOT, { useGitHead });
    console.log(JSON.stringify(inv, null, 2));
    console.log(`[qa:profile] Đã đồng bộ docs/build-profile.json & README.md (${inv.audioMp3Total} MP3, ${inv.strokeFilesTotal} strokes).`);
    process.exit(0);
  }
  const result = verifyBuildProfile(ROOT, { useGitHead });
  console.log(JSON.stringify({ ok: result.ok, actual: result.actual, issues: result.issues }, null, 2));
  if (!result.ok) {
    console.error(`[qa:profile] FAIL — phát hiện ${result.issues.length} sai lệch hồ sơ build.`);
    process.exit(1);
  }
  console.log(`[qa:profile] PASS — sai lệch 0 (${result.actual.audioMp3Total} MP3, ${result.actual.strokeFilesTotal} strokes).`);
}
