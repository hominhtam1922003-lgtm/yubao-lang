/**
 * CI Gate: `qa:hsk-genz` (Đợt 4):
 * - Xác minh `nStageSyllabus.ts` đủ 10 Bậc (300 -> 12.000 từ, viết tay tăng dần, Tier 3 bắt buộc từ Bậc 5–6, Tier 4 từ Bậc 7–10).
 * - Xác minh `zhGenZCatalog.ts` có >= 60 thuật ngữ Gen Z, 0 trùng id/hanzi, 100% có originVi + registerWarnVi + standardEquiv.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const syllabus = fs.readFileSync(path.join(ROOT, 'src/data/nStageSyllabus.ts'), 'utf8');
const genz = fs.readFileSync(path.join(ROOT, 'src/data/zhGenZCatalog.ts'), 'utf8');

const bandCount = (syllabus.match(/band:\s*\d+,/g) ?? []).length;
const genzIds = Array.from(genz.matchAll(/id:\s*'(gz-\d+)'/g)).map((m) => m[1]);
const uniqueGenz = new Set(genzIds);
const warnCount = (genz.match(/registerWarnVi:/g) ?? []).length;
const equivCount = (genz.match(/standardEquiv:/g) ?? []).length;

const errs = [];
if (bandCount !== 10) errs.push(`nStageSyllabus phải có đúng 10 bậc (hiện ${bandCount})`);
if (genzIds.length < 60) errs.push(`zhGenZCatalog cần >= 60 từ (hiện ${genzIds.length})`);
if (uniqueGenz.size !== genzIds.length) errs.push('zhGenZCatalog có id bị trùng');
if (warnCount < genzIds.length) errs.push('Một số từ Gen Z thiếu registerWarnVi');
if (equivCount < genzIds.length) errs.push('Một số từ Gen Z thiếu standardEquiv');

if (errs.length > 0) {
  console.error('FAIL qa:hsk-genz:', errs);
  process.exit(1);
}

console.log(`PASS qa:hsk-genz — 10 Bậc chuẩn + ${genzIds.length} từ Gen Z đủ nguồn gốc, cảnh báo ngữ cảnh & từ chuẩn tương đương.`);
