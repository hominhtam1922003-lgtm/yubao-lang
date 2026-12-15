/**
 * Kiểm kê toàn bộ kho âm thanh tiếng Trung Lô 2 (100% các file ZH còn lại ngoài Lô 1:
 * Bài đọc dài + đoạn, Radio, Hội thoại, Roleplay, Mẫu câu, Ngữ pháp, Bài tập & Foundation/Onboarding).
 *
 * Đầu ra: `staging/speechify-zh-lo2/lo2-inventory.json`
 * Cách chạy: node scripts/speechify-zh-lo2-inventory.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ZH_VALID_POLYPHONES } from './verify-content-readings.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const CJK_GLOBAL_RE = /[\u4e00-\u9fff]/g;

function normRel(rel) {
  return String(rel || '').replace(/^\/+/, '').replace(/\\/g, '/');
}

function prefixRank(file) {
  if (file.startsWith('audio/story-')) return 0;
  if (file.startsWith('audio/zh/')) return 1;
  if (file.startsWith('audio/female-')) return 2;
  if (file.startsWith('audio/formal-')) return 3;
  if (file.startsWith('audio/male-')) return 4;
  return 5; // audio/teacher-*
}

function main() {
  const lo1Path = path.join(ROOT, 'staging', 'speechify-zh-lo1', 'lo1-inventory.json');
  const lo1Paths = new Set();
  if (fs.existsSync(lo1Path)) {
    const lo1 = JSON.parse(fs.readFileSync(lo1Path, 'utf8'));
    for (const j of lo1.jobs || []) {
      for (const p of j.targetPaths || []) lo1Paths.add(normRel(p));
      for (const p of j.targetSlowPaths || []) lo1Paths.add(normRel(p));
    }
  }

  const srcMapPath = path.join(ROOT, 'docs', 'audit', 'zh-audio-source-map.json');
  const srcMap = JSON.parse(fs.readFileSync(srcMapPath, 'utf8'));
  const zhSlowManifestPath = path.join(ROOT, 'public', 'audio', 'zh', 'slow-manifest.json');
  const zhSlowManifest = fs.existsSync(zhSlowManifestPath)
    ? JSON.parse(fs.readFileSync(zhSlowManifestPath, 'utf8'))
    : {};

  const polyChars = new Set(Object.keys(ZH_VALID_POLYPHONES || {}));
  for (const ch of ['了', '得', '地', '着', '只', '长', '行', '教', '种', '干', '脏', '重', '还', '乐', '发', '好', '空', '为', '数', '系', '差', '都', '便', '调', '处', '落', '谁', '应']) {
    polyChars.add(ch);
  }

  const remaining = Object.entries(srcMap.zh || {})
    .map(([file, info]) => ({ file: normRel(file), ...info }))
    .filter((e) => !lo1Paths.has(e.file) && !e.file.includes('slow-'));

  remaining.sort((a, b) => {
    const r = prefixRank(a.file) - prefixRank(b.file);
    return r !== 0 ? r : a.file.localeCompare(b.file);
  });

  // Deduplicate by exact trimmed text so shared audio across female/male/teacher/story only bills once
  const byText = new Map();
  for (const e of remaining) {
    const text = String(e.text || '').trim();
    if (!text) continue;
    if (!byText.has(text)) {
      byText.set(text, {
        index: byText.size,
        primaryId: e.refs?.[0]?.id || e.file,
        kind: e.refs?.[0]?.kind || 'lo2',
        hanzi: text,
        pinyin: String(e.pinyin || '').trim(),
        meaning: '',
        syllableCount: (text.match(CJK_GLOBAL_RE) || []).length || Math.max(1, Number(e.syllables) || 1),
        charCount: text.length,
        targetPaths: new Set(),
        targetSlowPaths: new Set(),
        refs: [],
      });
    }
    const entry = byText.get(text);
    entry.targetPaths.add(e.file);
    for (const ref of e.refs || []) {
      if (ref.audioSlow) entry.targetSlowPaths.add(normRel(ref.audioSlow));
      entry.refs.push(ref);
    }
    if (zhSlowManifest[text]) {
      entry.targetSlowPaths.add(normRel(zhSlowManifest[text]));
    }
  }

  const jobs = [];
  let totalChars = 0;
  let totalTargetNormal = 0;
  let totalTargetSlow = 0;
  let polyCount = 0;

  for (const entry of byText.values()) {
    const cjk = entry.hanzi.match(CJK_GLOBAL_RE) || [];
    const hasCommaPause = /[，,、。！？!?;；]/.test(entry.hanzi);
    const isWord = cjk.length <= 4 && !hasCommaPause;
    const hasPolyphone = cjk.some((ch) => polyChars.has(ch));
    if (hasPolyphone) polyCount++;
    const targetPaths = [...entry.targetPaths];
    const targetSlowPaths = [...entry.targetSlowPaths];
    totalChars += entry.hanzi.length;
    totalTargetNormal += targetPaths.length;
    totalTargetSlow += targetSlowPaths.length;

    jobs.push({
      index: entry.index,
      primaryId: entry.primaryId,
      kind: entry.kind,
      isWord,
      hanzi: entry.hanzi,
      pinyin: entry.pinyin,
      meaning: entry.meaning,
      syllableCount: entry.syllableCount,
      charCount: entry.charCount,
      ttsInput: entry.hanzi,
      pronunciations: [],
      hasPolyphone,
      targetPaths,
      targetSlowPaths,
    });
  }

  const outDir = path.join(ROOT, 'staging', 'speechify-zh-lo2');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'lo2-inventory.json');
  const summary = {
    generatedAt: new Date().toISOString(),
    model: 'simba-3.5',
    voiceId: 'nanxu',
    language: 'zh-CN',
    lo2UniqueJobsCount: jobs.length,
    lo2TargetNormalFilesCount: totalTargetNormal,
    lo2TargetSlowFilesCount: totalTargetSlow,
    lo1EstimatedBillableChars: totalChars,
    lo2EstimatedBillableChars: totalChars,
    monthlyRealQuotaLimit: 999000,
    safeBatchLimit: 900000,
    exceedsSafeBatchLimit: totalChars > 900000,
    polyphoneItemsCount: polyCount,
  };
  fs.writeFileSync(
    outPath,
    JSON.stringify({ summary, polyphoneForced: [], pendingReview: [], jobs }, null, 2) + '\n',
    'utf8',
  );
  console.log('[speechify-zh-lo2-inventory] Summary:', JSON.stringify(summary, null, 2));
  console.log('[speechify-zh-lo2-inventory] Saved ->', outPath);
}

main();
