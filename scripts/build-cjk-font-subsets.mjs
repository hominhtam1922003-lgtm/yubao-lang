#!/usr/bin/env node
/**
 * Pipeline tái chạy được để trích codepoint CJK, tạo 4 file WOFF2 subset (SC 400/700 + JP 400/700)
 * và kiểm định 100% độ phủ cmap + ngân sách dung lượng (YL-111 / DT2-020).
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

execFileSync(process.execPath, [path.join(__dirname, 'extract-cjk-corpus-codepoints.mjs')], {
  cwd: ROOT,
  stdio: 'inherit',
});

const pythonCmd = process.env.PYTHON_BIN || 'python';
execFileSync(pythonCmd, [path.join(__dirname, 'build-cjk-font-subsets.py')], {
  cwd: ROOT,
  stdio: 'inherit',
});

execFileSync(process.execPath, [path.join(__dirname, 'verify-font-glyphs.mjs')], {
  cwd: ROOT,
  stdio: 'inherit',
});
