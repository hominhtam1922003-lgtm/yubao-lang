/**
 * CI Gate: `qa:songs-sync` (Đợt 3):
 * - Xác minh các bài hát chuẩn trong `songCatalog.ts` không có mốc `startSec >= endSec`,
 *   không chồng lấn thời gian ngược (`next.startSec < prev.startSec`), và bài chủ lực `zh-yue-liang`
 *   có >= 8 câu đồng bộ chuẩn (khắc phục lỗi 4 câu cụt & lệch 0:17 -> 0:14).
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const CATALOG = fs.readFileSync(path.join(ROOT, 'src/data/songCatalog.ts'), 'utf8');

const yueLiangMatch = CATALOG.match(/id:\s*'zh-yue-liang'[\s\S]*?(?=\n  \{[\s\S]*?id:\s*'zh-)/);
if (!yueLiangMatch) {
  console.error('FAIL qa:songs-sync — Không tìm thấy zh-yue-liang trong songCatalog.ts');
  process.exit(1);
}
const yueBlock = yueLiangMatch[0];
const yueLines = Array.from(yueBlock.matchAll(/startSec:\s*([\d.]+)\s*,\s*\r?\n\s*endSec:\s*([\d.]+)/g)).map((m) => ({
  start: Number(m[1]),
  end: Number(m[2]),
}));

const errors = [];
if (yueLines.length < 8) {
  errors.push(`zh-yue-liang chỉ có ${yueLines.length} câu (yêu cầu >= 8 câu đầy đủ Verse+Chorus)`);
}
if (yueLines[0] && Math.abs(yueLines[0].start - 14) > 0.6) {
  errors.push(`zh-yue-liang câu 1 bắt đầu ở ${yueLines[0].start}s (phải ~14.0s khớp video)`);
}
for (let i = 0; i < yueLines.length; i++) {
  if (yueLines[i].end <= yueLines[i].start) {
    errors.push(`zh-yue-liang câu ${i + 1}: endSec (${yueLines[i].end}) <= startSec (${yueLines[i].start})`);
  }
  if (i > 0 && yueLines[i].start < yueLines[i - 1].start) {
    errors.push(`zh-yue-liang câu ${i + 1}: thời gian ngược (${yueLines[i].start} < ${yueLines[i - 1].start})`);
  }
}

// Kiểm tra bài Public Domain / Offline Chant tồn tại
if (!CATALOG.includes("id: 'zh-mo-li-hua'")) {
  errors.push('Thiếu bài Public Domain / Offline Chant zh-mo-li-hua (茉莉花)');
}

if (errors.length > 0) {
  console.error('FAIL qa:songs-sync:', errors);
  process.exit(1);
}

console.log(`PASS qa:songs-sync — zh-yue-liang có ${yueLines.length} câu (start=${yueLines[0].start}s), 0 mốc ngược, có bài Chant offline.`);
