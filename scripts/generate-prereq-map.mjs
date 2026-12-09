/**
 * Sinh tự động `content/prereq-map.json` từ curriculum + lessons + words (cấm sửa tay — YL-001 / YL-002).
 *
 * Cách chạy:
 *   node scripts/generate-prereq-map.mjs          -> ghi/cập nhật content/prereq-map.json
 *   node scripts/generate-prereq-map.mjs --check  -> kiểm tra CI: fail (exit 1) nếu lệch curriculum/lessons/words
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const rootDir = process.cwd();
const outPath = path.join(rootDir, 'content', 'prereq-map.json');
const isCheckMode = process.argv.includes('--check');

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(rootDir, relPath), 'utf8'));
}

function loadMergedZhStageWords(track, stage) {
  const baseWords = readJson(`content/stage-${stage}/words.json`);
  if (track === 'co-ban') return baseWords;
  const trackWords = readJson(`content/tracks/${track}/stage-${stage}/words.json`);
  const trackByHanzi = new Map(trackWords.map((w) => [w.hanzi, w]));
  const baseHanzi = new Set(baseWords.map((w) => w.hanzi));
  const merged = baseWords.map((w) => trackByHanzi.get(w.hanzi) ?? w);
  merged.push(...trackWords.filter((w) => !baseHanzi.has(w.hanzi)));
  return merged;
}

function loadLangStageExtra(lang) {
  const out = {};
  for (const st of [1, 2, 3, 4]) {
    const raw = readJson(`content/${lang}/stage-${st}/words.json`);
    out[st] = Array.isArray(raw) ? raw : Array.isArray(raw.words) ? raw.words : [];
  }
  return out;
}

async function loadTsModules() {
  const tmpFile = path.join(os.tmpdir(), `yubao-prereq-gen-${Date.now()}-${Math.random().toString(16).slice(2)}.mjs`);
  try {
    await build({
      stdin: {
        contents: `
          export { buildZhTrackPrereqNodes, buildLangPrereqNodes, computePrereqChecksum, validatePrereqDag } from './src/services/prereqGraph.ts';
          export { ENGLISH_COURSE } from './src/data/lang/englishCourse.ts';
          export { JAPANESE_COURSE } from './src/data/lang/japaneseCourse.ts';
        `,
        resolveDir: rootDir,
        loader: 'ts',
      },
      bundle: true,
      format: 'esm',
      platform: 'node',
      outfile: tmpFile,
      logLevel: 'silent',
    });
    return await import(pathToFileURL(tmpFile).href);
  } finally {
    if (fs.existsSync(tmpFile)) {
      fs.unlinkSync(tmpFile);
    }
  }
}

async function main() {
  const {
    buildZhTrackPrereqNodes,
    buildLangPrereqNodes,
    computePrereqChecksum,
    validatePrereqDag,
    ENGLISH_COURSE,
    JAPANESE_COURSE,
  } = await loadTsModules();

  const zhTracks = {};
  for (const track of ['co-ban', 'nang-cao', 'bct']) {
    const curFile =
      track === 'co-ban'
        ? 'content/curriculum.json'
        : `content/curriculum-${track}.json`;
    const curriculum = readJson(curFile);
    const stages = {};
    for (const st of curriculum.stages) {
      const lessonPath =
        track === 'co-ban'
          ? `content/stage-${st.id}/lessons.json`
          : `content/tracks/${track}/stage-${st.id}/lessons.json`;
      stages[st.id] = {
        words: loadMergedZhStageWords(track, st.id),
        lessons: readJson(lessonPath),
      };
    }
    const nodes = buildZhTrackPrereqNodes(track, curriculum, stages);
    const check = validatePrereqDag(nodes);
    if (!check.ok) {
      throw new Error(`DAG không hợp lệ (${track}): ${check.errors.join('; ')}`);
    }
    zhTracks[track] = nodes;
  }

  const enNodes = buildLangPrereqNodes('en', ENGLISH_COURSE, loadLangStageExtra('en'));
  const jaNodes = buildLangPrereqNodes('ja', JAPANESE_COURSE, loadLangStageExtra('ja'));
  for (const [label, nodes] of [
    ['en', enNodes],
    ['ja', jaNodes],
  ]) {
    const check = validatePrereqDag(nodes);
    if (!check.ok) {
      throw new Error(`DAG không hợp lệ (${label}): ${check.errors.join('; ')}`);
    }
  }

  const tracks = {
    zh: zhTracks,
    en: enNodes,
    ja: jaNodes,
  };

  const payload = {
    version: 1,
    generatedBy: 'scripts/generate-prereq-map.mjs (auto-generated — do not edit manually)',
    checksum: computePrereqChecksum(tracks),
    tracks,
  };

  const serialized = `${JSON.stringify(payload, null, 2)}\n`;

  if (isCheckMode) {
    if (!fs.existsSync(outPath)) {
      console.error('❌ Thiếu content/prereq-map.json — chạy `npm run prereq:generate`.');
      process.exit(1);
    }
    const existingRaw = fs.readFileSync(outPath, 'utf8').replace(/\r\n/g, '\n');
    if (existingRaw !== serialized) {
      console.error('❌ content/prereq-map.json bị lệch với curriculum/lessons/words — chạy `npm run prereq:generate`.');
      process.exit(1);
    }
    console.log(
      `✅ prereq-map.json khớp 100% (checksum=${payload.checksum}, zh=${zhTracks['co-ban'].length}/${zhTracks['nang-cao'].length}/${zhTracks.bct.length} nodes, en=${enNodes.length}, ja=${jaNodes.length}).`,
    );
    return;
  }

  fs.writeFileSync(outPath, serialized, 'utf8');
  console.log(
    `✅ Đã sinh content/prereq-map.json (checksum=${payload.checksum}, zh=${zhTracks['co-ban'].length}/${zhTracks['nang-cao'].length}/${zhTracks.bct.length} nodes, en=${enNodes.length}, ja=${jaNodes.length}).`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
