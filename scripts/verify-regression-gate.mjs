/**
 * Cổng Kiểm Định Test Giữ Lỗi Hồi Quy (Regression Gate, YL-117):
 * - Đọc động toàn bộ mã có trạng thái `ĐÃ ĐÓNG` trong `docs/audit/BANG-TRANG-THAI.md`.
 * - Quét toàn bộ `src/**\/*.test.ts` để xác minh MỖI mã `ĐÃ ĐÓNG` đều có ít nhất 1 test case đang chạy
 *   (`it(...)` / `test(...)` KHÔNG bị `.skip` / `.todo` và KHÔNG nằm trong `describe.skip(...)`)
 *   có chứa ít nhất 1 khẳng định `expect(`.
 * - Chặn đứng mọi hành vi đóng mã mà không có test giữ lỗi, hoặc vô tình skip/xóa test của lỗi cũ.
 *
 * Cách dùng:
 *   node scripts/verify-regression-gate.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function walkTestFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, e.name);
    if (e.isDirectory()) walkTestFiles(abs, out);
    else if (e.name.endsWith('.test.ts')) out.push(abs);
  }
  return out;
}

/**
 * Trích xuất danh sách mã `ĐÃ ĐÓNG` có sửa mã nguồn từ bảng trạng thái markdown:
 * - Bắt cả dạng `ĐÃ ĐÓNG` lẫn `ĐÃ ĐÓNG *(Lượt 11: ...)*` (tránh bỏ sót các mã đóng có ghi chú nghiệm thu).
 * - Loại trừ các mã đóng theo diện `chấp nhận rủi ro` (không có sửa code đi kèm).
 */
export function parseClosedCodesFromBoard(boardMarkdown) {
  const closed = [];
  for (const line of String(boardMarkdown || '').split(/\r?\n/)) {
    const m = line.match(/^\|\s*((?:YL|DT2)-\d+)\s*\|\s*([^|]+)\|\s*([^|]*)\|\s*[^|]*\|\s*(ĐÃ ĐÓNG[^|]*)\|/);
    if (m && !/chấp nhận rủi ro/i.test(m[4])) {
      closed.push({ id: m[1].trim(), title: m[2].trim(), tab: m[3].trim() });
    }
  }
  return closed;
}

/**
 * Quét một file test, trả về danh sách các mã lỗi xuất hiện trong test block đang hoạt động
 * (loại bỏ `it.skip` / `test.skip` / `it.todo` / `describe.skip`) và có `expect(`.
 */
export function scanActiveTestCoverageInFile(fileText) {
  const activeIds = new Set();
  const skippedIds = new Set();
  const codeRe = /\b(?:YL|DT2)-\d+\b/g;

  // Nếu cả describe bị skip thì mọi mã trong file bị đánh dấu skipped
  const hasSkippedDescribe = /\bdescribe\.(?:skip|todo)\s*\(/.test(fileText);

  // Tách thô theo từng khối `it(` / `test(` (gồm cả `it.skip(` / `test.skip(` / `it.todo(`)
  const blockRe = /\b(it|test)(?:\.(skip|todo|only))?\s*\(\s*(['"`])([\s\S]*?)\3/g;
  const matches = [...fileText.matchAll(blockRe)];

  for (let i = 0; i < matches.length; i++) {
    const cur = matches[i];
    const startIdx = cur.index;
    const endIdx = i + 1 < matches.length ? matches[i + 1].index : fileText.length;
    const blockBody = fileText.slice(startIdx, endIdx);
    const modifier = cur[2] || '';
    const isSkipped = hasSkippedDescribe || modifier === 'skip' || modifier === 'todo';
    const hasExpect = /\bexpect\s*\(/.test(blockBody);

    const foundInBlock = new Set([...(blockBody.match(codeRe) || [])]);
    for (const id of foundInBlock) {
      if (isSkipped || !hasExpect) {
        skippedIds.add(id);
      } else {
        activeIds.add(id);
      }
    }
  }

  // Hỗ trợ thêm mã khai báo trong tiêu đề `describe('... YL-001 ...')` nếu file có ít nhất 1 active `it(` chứa `expect(`
  if (!hasSkippedDescribe) {
    const hasAnyActiveExpect = matches.some((m, idx) => {
      const mod = m[2] || '';
      if (mod === 'skip' || mod === 'todo') return false;
      const startIdx = m.index;
      const endIdx = idx + 1 < matches.length ? matches[idx + 1].index : fileText.length;
      return /\bexpect\s*\(/.test(fileText.slice(startIdx, endIdx));
    });
    if (hasAnyActiveExpect) {
      const descRe = /\bdescribe\s*\(\s*(['"`])([\s\S]*?)\1/g;
      for (const dm of fileText.matchAll(descRe)) {
        for (const id of dm[2].match(codeRe) || []) {
          activeIds.add(id);
        }
      }
    }
  }

  return { activeIds, skippedIds };
}

export function verifyRegressionGate({
  root = ROOT,
  boardPath = path.join(root, 'docs', 'audit', 'BANG-TRANG-THAI.md'),
  srcDir = path.join(root, 'src'),
} = {}) {
  if (!fs.existsSync(boardPath)) {
    throw new Error(`[verify-regression-gate] Không tìm thấy bảng trạng thái: ${boardPath}`);
  }
  const boardText = fs.readFileSync(boardPath, 'utf8');
  const closedCodes = parseClosedCodesFromBoard(boardText);
  const testFiles = walkTestFiles(srcDir);

  const coverageMap = new Map(); // id -> string[] (relative test files)
  const skippedOnlyMap = new Map();

  for (const tf of testFiles) {
    const rel = path.relative(root, tf).replace(/\\/g, '/');
    const text = fs.readFileSync(tf, 'utf8');
    const { activeIds, skippedIds } = scanActiveTestCoverageInFile(text);
    for (const id of activeIds) {
      const list = coverageMap.get(id) ?? [];
      list.push(rel);
      coverageMap.set(id, list);
    }
    for (const id of skippedIds) {
      const list = skippedOnlyMap.get(id) ?? [];
      list.push(rel);
      skippedOnlyMap.set(id, list);
    }
  }

  const covered = [];
  const missing = [];
  for (const item of closedCodes) {
    const files = coverageMap.get(item.id) ?? [];
    if (files.length > 0) {
      covered.push({ id: item.id, tab: item.tab, testFiles: files });
    } else {
      missing.push({
        id: item.id,
        tab: item.tab,
        title: item.title,
        skippedIn: skippedOnlyMap.get(item.id) ?? [],
      });
    }
  }

  const summary = {
    totalClosedCodes: closedCodes.length,
    coveredCount: covered.length,
    missingCount: missing.length,
    testFilesScanned: testFiles.length,
    missingCodes: missing.map((m) => m.id),
    coveragePct: closedCodes.length > 0 ? Math.round((covered.length / closedCodes.length) * 1000) / 10 : 100,
  };

  return { ok: missing.length === 0, summary, covered, missing };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const res = verifyRegressionGate({ root: ROOT });
  console.log(JSON.stringify(res.summary, null, 2));
  if (!res.ok) {
    console.error('[qa:regression] FAIL — Các mã ĐÃ ĐÓNG thiếu test giữ lỗi đang chạy:', JSON.stringify(res.missing, null, 2));
    process.exit(1);
  }
  console.log(`[qa:regression] PASS — ${res.summary.coveredCount}/${res.summary.totalClosedCodes} mã ĐÃ ĐÓNG đều có test giữ lỗi đang chạy.`);
}
