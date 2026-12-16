/**
 * CI Gate: Chặn hồi quy phản sáng Dark Mode (`qa:dark-glare` — Đợt 1.2):
 * - Cấm tuyệt đối mọi inline `background: #FFFFFF / rgba(255,255,255,0.5..1) / #FEE2E2 / #FEF3C7 / #ECFDF5 / #DCFCE7 / #FEF2F2 / #F0FDF4`
 *   trong mã nguồn giao diện `src/` (ngoại trừ bản in giấy trắng `parentHomeWorksheet.ts` và file test).
 * - Đảm bảo mọi bề mặt động đều đi qua biến CSS theme (`var(--ac-surface)`, `var(--ac-surface-soft)`, `var(--ac-brand-soft)`, ...).
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'src');

const IGNORE_FILES = new Set([
  'parentHomeWorksheet.ts', // Tài liệu xuất HTML in giấy A4 nền trắng
]);

// Bắt inline style chứa background sáng cứng không qua CSS var()
const HARDCODED_LIGHT_BG_RE =
  /background(?:-color)?\s*:\s*(?:#(?:fff(?:fff)?|f[0-9a-f]{5}|e[cdef][0-9a-f]{4}|dcfce7)\b|white\b|rgba\(\s*255\s*,\s*255\s*,\s*255\s*,\s*(?:0\.[5-9]\d*|1(?:\.0+)?)\s*\)|rgba\(\s*254\s*,\s*(?:243|226)\s*,)/i;

function walkTs(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      walkTs(full, out);
    } else if (ent.isFile() && ent.name.endsWith('.ts') && !ent.name.endsWith('.test.ts') && !IGNORE_FILES.has(ent.name)) {
      out.push(full);
    }
  }
  return out;
}

const files = walkTs(SRC_DIR);
const violations = [];

for (const file of files) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('*')) return;
    // Bỏ qua fallback trong var(--ac-..., #FFFFFF)
    const strippedVar = line.replace(/var\([^)]*\)/g, 'var(--ok)');
    if (HARDCODED_LIGHT_BG_RE.test(strippedVar)) {
      violations.push(`${rel}:${idx + 1}: ${trimmed.slice(0, 140)}`);
    }
  });
}

if (violations.length > 0) {
  console.error(`FAIL qa:dark-glare — Phát hiện ${violations.length} điểm inline background sáng cứng gây phản sáng Dark Mode:`);
  for (const v of violations) console.error('  -', v);
  process.exit(1);
}

console.log(`PASS qa:dark-glare — 0 điểm phản sáng inline trên ${files.length} file nguồn TS.`);
