/**
 * Cổng CI chặn hardcode khóa API / bí mật trong mã nguồn (YL-134):
 * - Quét toàn bộ mã nguồn (`src/`, `scripts/`, `workers/`, `.github/`, `vite.config.ts`, `public/sw.js`).
 * - Chặn ngay (`exit 1`) mọi Google/Firebase/Gemini API key (`AIza...`), Private Key PEM,
 *   GitHub Personal Access Token (`ghp_...`, `github_pat_...`), AWS Access Key (`AKIA...`),
 *   hoặc chuỗi kết nối bí mật bị commit trở lại vào repo công khai.
 * - Chỉ miễn trừ các chuỗi giả lập có tiền tố `AIzaSyWorkerSecretSlot_` / `AIzaSyFakeKeySlot_` / `AIzaSyCacheTestKey_`
 *   nằm bên trong file `*.test.ts`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const SECRET_RULES = [
  {
    id: 'GOOGLE_OR_FIREBASE_API_KEY',
    regex: /AIza[0-9A-Za-z\-_]{20,}/g,
    message: 'Phát hiện Google / Firebase / Gemini API key hardcode (`AIza...`) — bắt buộc nạp qua biến môi trường/Secret.',
  },
  {
    id: 'PRIVATE_KEY_PEM',
    regex: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/g,
    message: 'Phát hiện Private Key PEM trong mã nguồn.',
  },
  {
    id: 'GITHUB_TOKEN',
    regex: /\b(?:ghp_[0-9A-Za-z]{36}|github_pat_[0-9A-Za-z_]{30,})\b/g,
    message: 'Phát hiện GitHub Personal Access Token trong mã nguồn.',
  },
  {
    id: 'AWS_ACCESS_KEY',
    regex: /\bAKIA[0-9A-Z]{16}\b/g,
    message: 'Phát hiện AWS Access Key ID trong mã nguồn.',
  },
];

const TEST_MOCK_ALLOWLIST = [
  /^AIzaSyWorkerSecretSlot_/,
  /^AIzaSyFakeKeySlot_/,
  /^AIzaSyCacheTestKey_/,
  /^AIzaSyTestMockOnly_/,
];

const TEXT_EXTENSIONS = new Set(['.ts', '.mts', '.js', '.mjs', '.cjs', '.json', '.yml', '.yaml', '.html', '.css', '.toml', '.env']);

function walkSourceFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === 'dist' || e.name === '.git' || e.name === '.release-archive') continue;
    const abs = path.join(dir, e.name);
    if (e.isDirectory()) {
      walkSourceFiles(abs, out);
    } else if (TEXT_EXTENSIONS.has(path.extname(e.name).toLowerCase())) {
      out.push(abs);
    }
  }
  return out;
}

export function scanTextForHardcodedSecrets(text, relPath = '<memory>') {
  const findings = [];
  const isTestFile = /\.test\.[cm]?[jt]sx?$/i.test(relPath);
  const lines = String(text ?? '').split(/\r?\n/);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const rule of SECRET_RULES) {
      rule.regex.lastIndex = 0;
      let match;
      while ((match = rule.regex.exec(line)) !== null) {
        const token = match[0];
        if (isTestFile && TEST_MOCK_ALLOWLIST.some((rx) => rx.test(token))) {
          continue;
        }
        findings.push({
          ruleId: rule.id,
          file: relPath,
          line: i + 1,
          preview: `${token.slice(0, 8)}...(${token.length} chars)`,
          message: rule.message,
        });
      }
    }
  }
  return findings;
}

export function scanRepoForHardcodedSecrets(repoRoot = ROOT) {
  const root = path.resolve(repoRoot);
  const scanRoots = [
    path.join(root, 'src'),
    path.join(root, 'scripts'),
    path.join(root, 'workers'),
    path.join(root, '.github'),
  ];
  const singleFiles = [
    path.join(root, 'vite.config.ts'),
    path.join(root, 'public', 'sw.js'),
    path.join(root, 'index.html'),
    path.join(root, '.env.example'),
  ].filter((p) => fs.existsSync(p));

  const files = [...singleFiles];
  for (const dir of scanRoots) walkSourceFiles(dir, files);

  const findings = [];
  for (const abs of files) {
    const rel = path.relative(root, abs).replace(/\\/g, '/');
    const body = fs.readFileSync(abs, 'utf8');
    findings.push(...scanTextForHardcodedSecrets(body, rel));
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
  const res = scanRepoForHardcodedSecrets(ROOT);
  console.log(JSON.stringify({ ok: res.ok, filesScanned: res.filesScanned, findingsCount: res.findings.length, findings: res.findings }, null, 2));
  if (!res.ok) {
    console.error(`[qa:secrets] FAIL — phát hiện ${res.findings.length} khóa/bí mật hardcode trong mã nguồn.`);
    process.exit(1);
  }
  console.log(`[qa:secrets] PASS — 0 khóa/bí mật hardcode trên ${res.filesScanned} file mã nguồn.`);
}
