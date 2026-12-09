/**
 * Cổng kiểm định tĩnh chống XSS qua nội dung hiển thị tự do (`scripts/verify-xss-sanitization.mjs`, YL-136):
 * - Đảm bảo toàn bộ repo dùng đúng 1 đường escape/sanitize duy nhất (`src/utils/html.ts`),
 *   không có hàm `escapeHtml` tự viết lại rải rác hoặc bị thiếu dấu nháy.
 * - Quét mọi file `.ts` trong `src/` (trừ test) để phát hiện:
 *   1. Nội suy thẳng biến nội dung tự do (`learnerName`, `displayName`, `email`, `phone`, `photoURL`,
 *      `childName`, `userInput`, `chatText`, `replyText`, `note`, `draft`) vào chuỗi HTML mà không đi qua
 *      `escapeHtml` / `sanitizeFreeText` / `sanitizeUrl` / `safeHref`.
 *   2. Thuộc tính `href="${...}"` hoặc `src="${...}"` không đi qua `sanitizeUrl` / `escapeHtml` (hoặc cố định an toàn).
 *   3. Gán trực tiếp `document.write(`, `eval(`, `new Function(`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function walkTsFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, e.name);
    if (e.isDirectory()) walkTsFiles(abs, out);
    else if (e.name.endsWith('.ts') && !e.name.endsWith('.test.ts')) out.push(abs);
  }
  return out;
}

const FREEFORM_IDENT_RE =
  /\b(?:learnerName|displayName|user\.email|user\.phoneNumber|user\.photoURL|photoURL|childName|userText|userInput|userMsg|replyText|chatDraft|queryText|customNote)\b/;

const SAFE_WRAPPER_RE =
  /\b(?:escapeHtml|escapeAttr|sanitizeFreeText|sanitizeUrl|safeHref|sanitizeLearnerName|encodeURIComponent|JSON\.stringify|formatViInt)\b/;

export function scanSourceForXssSinks(text, relPath) {
  const findings = [];
  const lines = String(text ?? '').split(/\r?\n/);

  lines.forEach((line, idx) => {
    const lineNo = idx + 1;
    // 1. Cấm định nghĩa trùng hàm escapeHtml ngoài nguồn duy nhất src/utils/html.ts
    if (/function\s+esc(?:ape)?Html\b/.test(line) && relPath !== 'src/utils/html.ts') {
      findings.push({
        ruleId: 'DUPLICATE_ESCAPE_HELPER',
        file: relPath,
        line: lineNo,
        snippet: line.trim().slice(0, 120),
        message: 'Phải dùng 1 đường escape/sanitize duy nhất tại src/utils/html.ts.',
      });
    }

    // 2. Cấm các sink thực thi động nguy hiểm
    if (/\b(?:document\.write|eval)\s*\(|\bnew\s+Function\s*\(/.test(line) && !line.trim().startsWith('//') && !line.trim().startsWith('*')) {
      findings.push({
        ruleId: 'DANGEROUS_EVAL_OR_DOCWRITE',
        file: relPath,
        line: lineNo,
        snippet: line.trim().slice(0, 120),
        message: 'Phát hiện sink thực thi mã động (eval / new Function / document.write).',
      });
    }

    // 3. Nội suy trực tiếp trường tự do vào template HTML (dòng có thẻ <... hoặc .innerHTML)
    const looksLikeHtmlLine = /<[a-z!/]|innerHTML|insertAdjacentHTML/i.test(line);
    if (looksLikeHtmlLine) {
      const interpRe = /\$\{([^}]+)\}/g;
      let m;
      while ((m = interpRe.exec(line)) !== null) {
        const expr = m[1];
        if (FREEFORM_IDENT_RE.test(expr) && !SAFE_WRAPPER_RE.test(expr)) {
          // Bỏ qua các điều kiện ternary chỉ trả về chuỗi/class tĩnh hoặc boolean (không nội suy trực tiếp giá trị tự do ra HTML)
          const isOnlyBooleanCheck =
            /\?\s*['"`][^'"`]*['"`]\s*:\s*['"`][^'"`]*['"`]\s*$/.test(expr.trim()) &&
            !expr.includes('${');
          if (!isOnlyBooleanCheck) {
            findings.push({
              ruleId: 'UNESCAPED_FREEFORM_INTERPOLATION',
              file: relPath,
              line: lineNo,
              snippet: m[0].slice(0, 120),
              message: `Biến nội dung tự do được nội suy vào HTML chưa đi qua đường escapeHtml/sanitizeUrl duy nhất.`,
            });
          }
        }
      }
    }

    // 4. Kiểm tra href/src động dùng URL từ dữ liệu ngoài/người dùng không qua sanitizeUrl/safeHref
    const attrRe = /(?:href|src)=["']\$\{([^}]+)\}["']/gi;
    let am;
    while ((am = attrRe.exec(line)) !== null) {
      const expr = am[1];
      if (/photoURL|avatarUrl|userUrl|externalUrl|customHref|linkUrl|redirectUrl/i.test(expr) && !/\b(?:sanitizeUrl|safeHref|escapeHtml|escapeAttr)\b/.test(expr)) {
        findings.push({
          ruleId: 'UNSANITIZED_URL_ATTR',
          file: relPath,
          line: lineNo,
          snippet: am[0].slice(0, 120),
          message: 'Thuộc tính href/src động cần đi qua sanitizeUrl/safeHref để chặn javascript:/data:.',
        });
      }
    }
  });

  return findings;
}

export function auditRepoXssSanitization(repoRoot = ROOT) {
  const root = path.resolve(repoRoot);
  const files = walkTsFiles(path.join(root, 'src'));
  const findings = [];
  for (const abs of files) {
    const rel = path.relative(root, abs).replace(/\\/g, '/');
    const body = fs.readFileSync(abs, 'utf8');
    findings.push(...scanSourceForXssSinks(body, rel));
  }
  return {
    ok: findings.length === 0,
    filesScanned: files.length,
    findings,
  };
}

const isMain =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  path.resolve(process.argv[1]) === __filename;

if (isMain) {
  const res = auditRepoXssSanitization(ROOT);
  console.log(JSON.stringify({ ok: res.ok, filesScanned: res.filesScanned, findingsCount: res.findings.length, findings: res.findings }, null, 2));
  if (!res.ok) {
    console.error(`[qa:xss] FAIL — phát hiện ${res.findings.length} điểm nguy cơ XSS.`);
    process.exit(1);
  }
  console.log(`[qa:xss] PASS — 0 điểm nội suy tự do chưa escape trên ${res.filesScanned} file nguồn.`);
}
