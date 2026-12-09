/**
 * Cổng kiểm định & chuẩn hóa dữ liệu nét chữ (DT2-045, DT2-046, DT2-052):
 * 1. Đảm bảo 100% file trong `strokes/` mang tên `<ký tự>.json` (0 file `#U<hex>.json`, 0 ký tự `#` không truy cập được qua HTTP).
 *    Chạy với `--fix-names` để tự động đổi tên mọi file `#U<hex>.json` về `<ký tự>.json` trong cây repo.
 * 2. Kiểm định toàn bộ file JSON nét chữ hợp lệ (`strokes[]`, `medians[]`, độ dài khớp).
 * 3. Census độ phủ đầy đủ mọi khối Unicode (không mù Radicals Supplement / Extension A):
 *    - ZH stage 1–4 words: 100%
 *    - 2 track phụ (`bct`, `nang-cao`) headwords (448/448) + toàn bộ bài học/đọc (777/777): 100%
 *    - 223/223 bộ thủ trong `content/radicals.json`: 100% phủ + 0 lệch số nét so với `hanzi-writer-data`.
 * 4. Kiểm thử nạp thật qua HTTP (`http.createServer` + `fetch(strokes/${encodeURIComponent(c)}.json)`)
 *    cho đại diện từng nhóm (ZH stage 1–4, 2 track phụ, bộ thủ, Kanji).
 *
 * Cách dùng:
 *   node scripts/verify-strokes.mjs           # kiểm tra `public/strokes`
 *   node scripts/verify-strokes.mjs --dist    # kiểm tra `dist/strokes` sau build
 *   node scripts/verify-strokes.mjs --fix-names
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const HAN_ALL_BLOCKS_RE = /[\u2E80-\u2EFF\u2F00-\u2FDF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/u;
const HASH_U_FILENAME_RE = /^#U([0-9a-fA-F]{4,6})\.json$/;

/** Đổi tên mọi file `#U<hex>.json` trong thư mục strokes về dạng `<ký tự>.json`. */
export function normalizeStrokeFilenames(strokesDir) {
  if (!fs.existsSync(strokesDir)) return { renamed: 0, conflicts: [] };
  let renamed = 0;
  const conflicts = [];
  for (const name of fs.readdirSync(strokesDir)) {
    const m = HASH_U_FILENAME_RE.exec(name);
    if (!m) continue;
    const cp = Number.parseInt(m[1], 16);
    const charName = `${String.fromCodePoint(cp)}.json`;
    const from = path.join(strokesDir, name);
    const to = path.join(strokesDir, charName);
    if (fs.existsSync(to)) {
      conflicts.push({ from: name, to: charName });
      continue;
    }
    fs.renameSync(from, to);
    renamed += 1;
  }
  return { renamed, conflicts };
}

function collectHanCharsFromValue(val, out) {
  if (!val) return;
  if (Array.isArray(val)) {
    for (const item of val) collectHanCharsFromValue(item, out);
    return;
  }
  if (typeof val === 'object') {
    for (const key of ['hanzi', 'char']) {
      if (typeof val[key] === 'string') {
        for (const ch of Array.from(val[key])) {
          if (HAN_ALL_BLOCKS_RE.test(ch)) out.add(ch);
        }
      }
    }
    for (const child of Object.values(val)) collectHanCharsFromValue(child, out);
  }
}

function walkJsonFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkJsonFiles(full, out);
    else if (entry.name.endsWith('.json')) out.push(full);
  }
  return out;
}

export async function verifyStrokes({ targetRoot = path.join(ROOT, 'public'), fixNames = false } = {}) {
  const strokesDir = path.join(targetRoot, 'strokes');
  if (!fs.existsSync(strokesDir)) {
    throw new Error(`[verify-strokes] Không tìm thấy thư mục strokes: ${strokesDir}`);
  }

  let renameResult = { renamed: 0, conflicts: [] };
  if (fixNames) {
    renameResult = normalizeStrokeFilenames(strokesDir);
  }

  const allFiles = fs.readdirSync(strokesDir).filter((f) => !fs.statSync(path.join(strokesDir, f)).isDirectory());
  const badFilenames = [];
  const invalidJsonFiles = [];
  const strokeCountByChar = new Map();

  for (const name of allFiles) {
    if (!name.endsWith('.json') || name.includes('#') || HASH_U_FILENAME_RE.test(name)) {
      badFilenames.push(name);
      continue;
    }
    const base = name.slice(0, -5);
    if (Array.from(base).length !== 1) {
      badFilenames.push(name);
      continue;
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(path.join(strokesDir, name), 'utf8'));
      if (
        !Array.isArray(parsed?.strokes) ||
        !Array.isArray(parsed?.medians) ||
        parsed.strokes.length === 0 ||
        parsed.strokes.length !== parsed.medians.length
      ) {
        invalidJsonFiles.push(name);
        continue;
      }
      strokeCountByChar.set(base, parsed.strokes.length);
    } catch {
      invalidJsonFiles.push(name);
    }
  }

  // 1. ZH stages 1-4 words.json
  const zhStageChars = new Set();
  for (let s = 1; s <= 4; s += 1) {
    const p = path.join(ROOT, 'content', `stage-${s}`, 'words.json');
    if (fs.existsSync(p)) {
      const data = JSON.parse(fs.readFileSync(p, 'utf8'));
      const words = Array.isArray(data) ? data : data.words ?? [];
      for (const w of words) {
        for (const ch of Array.from(w.hanzi ?? '')) {
          if (HAN_ALL_BLOCKS_RE.test(ch)) zhStageChars.add(ch);
        }
      }
    }
  }
  const missingZhStage = [...zhStageChars].filter((c) => !strokeCountByChar.has(c));

  // 2. Track words (bct + nang-cao) & full track files
  const trackWordChars = new Set();
  for (const tr of ['bct', 'nang-cao']) {
    for (let s = 1; s <= 4; s += 1) {
      const p = path.join(ROOT, 'content', 'tracks', tr, `stage-${s}`, 'words.json');
      if (!fs.existsSync(p)) continue;
      const data = JSON.parse(fs.readFileSync(p, 'utf8'));
      const words = Array.isArray(data) ? data : data.words ?? [];
      for (const w of words) {
        for (const ch of Array.from(w.hanzi ?? '')) {
          if (HAN_ALL_BLOCKS_RE.test(ch)) trackWordChars.add(ch);
        }
      }
    }
  }
  const missingTrackWords = [...trackWordChars].filter((c) => !strokeCountByChar.has(c));

  const trackAllChars = new Set();
  for (const file of walkJsonFiles(path.join(ROOT, 'content', 'tracks'))) {
    collectHanCharsFromValue(JSON.parse(fs.readFileSync(file, 'utf8')), trackAllChars);
  }
  const missingTrackAll = [...trackAllChars].filter((c) => !strokeCountByChar.has(c));

  // 3. Radicals.json coverage + stroke count parity (DT2-046, DT2-052)
  const radicalsJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'radicals.json'), 'utf8'));
  const radicalEntries = Object.entries(radicalsJson.radicals ?? {});
  const missingRadicals = [];
  const mismatchedRadicalStrokes = [];
  for (const [key, entry] of radicalEntries) {
    const ch = entry.radical || key;
    const actual = strokeCountByChar.get(ch);
    if (actual === undefined) {
      missingRadicals.push(ch);
    } else if (typeof entry.strokes === 'number' && entry.strokes !== actual) {
      mismatchedRadicalStrokes.push({ radical: ch, declared: entry.strokes, actual });
    }
  }

  // 4. Live HTTP static serving test (matches hanziWriterHelper.ts `strokes/${encodeURIComponent(c)}.json`)
  const httpSamples = [
    { group: 'zh-stage-1', char: '一' },
    { group: 'zh-stage-1', char: '水' },
    { group: 'zh-stage-2', char: '语' },
    { group: 'track-bct', char: '专' },
    { group: 'track-bct', char: '仓' },
    { group: 'track-nang-cao', char: '伙' },
    { group: 'track-nang-cao', char: '释' },
    { group: 'radical-fixed', char: '廴', expectedStrokes: 2 },
    { group: 'radical-fixed', char: '瓦', expectedStrokes: 4 },
    { group: 'radical-supplement', char: '⺀' },
    { group: 'radical-supplement', char: '⺮' },
    { group: 'ja-kanji', char: '日' },
    { group: 'ja-kanji', char: '学' },
  ];

  const httpResults = [];
  const server = http.createServer((req, res) => {
    const rawUrl = (req.url || '/').split('?')[0];
    if (!rawUrl.startsWith('/strokes/')) {
      res.statusCode = 404;
      res.end('Not found');
      return;
    }
    let rel = '';
    try {
      rel = decodeURIComponent(rawUrl.slice('/strokes/'.length));
    } catch {
      res.statusCode = 400;
      res.end('Bad URI');
      return;
    }
    if (rel.includes('..') || rel.includes('/') || rel.includes('\\')) {
      res.statusCode = 403;
      res.end('Forbidden');
      return;
    }
    const filePath = path.join(strokesDir, rel);
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.statusCode = 404;
      res.end('Not found');
      return;
    }
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    fs.createReadStream(filePath).pipe(res);
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  try {
    for (const sample of httpSamples) {
      const url = `http://127.0.0.1:${port}/strokes/${encodeURIComponent(sample.char)}.json`;
      const res = await fetch(url);
      if (!res.ok) {
        httpResults.push({ ...sample, ok: false, status: res.status });
        continue;
      }
      const data = await res.json();
      const valid =
        Array.isArray(data?.strokes) &&
        Array.isArray(data?.medians) &&
        data.strokes.length > 0 &&
        (sample.expectedStrokes === undefined || data.strokes.length === sample.expectedStrokes);
      httpResults.push({ ...sample, ok: valid, status: res.status, strokes: data?.strokes?.length ?? 0 });
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  const httpFailures = httpResults.filter((r) => !r.ok);

  const summary = {
    targetRoot,
    renamed: renameResult.renamed,
    totalStrokeFiles: strokeCountByChar.size,
    badFilenamesCount: badFilenames.length,
    badFilenamesSample: badFilenames.slice(0, 10),
    invalidJsonCount: invalidJsonFiles.length,
    zhStageCoverage: `${zhStageChars.size - missingZhStage.length}/${zhStageChars.size}`,
    trackWordsCoverage: `${trackWordChars.size - missingTrackWords.length}/${trackWordChars.size}`,
    trackAllCoverage: `${trackAllChars.size - missingTrackAll.length}/${trackAllChars.size}`,
    radicalsCoverage: `${radicalEntries.length - missingRadicals.length}/${radicalEntries.length}`,
    mismatchedRadicalStrokesCount: mismatchedRadicalStrokes.length,
    mismatchedRadicalStrokes,
    httpSamplesPassed: `${httpResults.length - httpFailures.length}/${httpResults.length}`,
    httpFailures,
  };

  const ok =
    badFilenames.length === 0 &&
    invalidJsonFiles.length === 0 &&
    missingZhStage.length === 0 &&
    missingTrackWords.length === 0 &&
    missingTrackAll.length === 0 &&
    missingRadicals.length === 0 &&
    mismatchedRadicalStrokes.length === 0 &&
    httpFailures.length === 0;

  return { ok, summary };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const isDist = process.argv.includes('--dist');
  const fixNames = process.argv.includes('--fix-names');
  const targetRoot = isDist ? path.join(ROOT, 'dist') : path.join(ROOT, 'public');
  verifyStrokes({ targetRoot, fixNames })
    .then(({ ok, summary }) => {
      console.log(JSON.stringify(summary, null, 2));
      if (!ok) {
        console.error('[verify-strokes] FAILED: Phát hiện lỗi toàn vẹn dữ liệu nét chữ.');
        process.exit(1);
      }
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
