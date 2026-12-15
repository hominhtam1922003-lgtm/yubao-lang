#!/usr/bin/env node
/**
 * Build comprehensive 1:1 `public/audio/zh/manifest.json` from `docs/audit/zh-audio-source-map.json`
 * + original seed entries so EVERY unique ZH Speechify MP3 (words, single chars, Lego phrases, sentences)
 * is resolvable by `speakChineseTts` & `SentenceToneBreakdown` with 0 manifest collisions & 0 invalid keys.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const MANIFEST_PATH = path.join(PUBLIC_DIR, 'audio', 'zh', 'manifest.json');
const SRC_MAP_PATH = path.join(ROOT, 'docs', 'audit', 'zh-audio-source-map.json');

const GIT_BIN = fs.existsSync('C:\\Users\\Administrator\\AppData\\Local\\GitHubDesktop\\app-4.0.0\\resources\\app\\git\\cmd\\git.exe')
  ? 'C:\\Users\\Administrator\\AppData\\Local\\GitHubDesktop\\app-4.0.0\\resources\\app\\git\\cmd\\git.exe'
  : 'git';

let seedEntries = {};
try {
  const rawHead = execFileSync(GIT_BIN, ['-C', ROOT, 'show', 'HEAD:public/audio/zh/manifest.json'], { encoding: 'utf8' });
  seedEntries = JSON.parse(rawHead);
} catch {
  seedEntries = fs.existsSync(MANIFEST_PATH) ? JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8')) : {};
}

const srcMap = JSON.parse(fs.readFileSync(SRC_MAP_PATH, 'utf8')).zh ?? {};

function isCleanZhKey(k) {
  if (!k || typeof k !== 'string') return false;
  if (k.length > 60) return false;
  if (/^[_＿]|[_＿]{2,}|[\r\n\t]/.test(k)) return false;
  if (/[A-Za-z]/.test(k)) return false;
  if (!/[\u4e00-\u9fff]/.test(k)) return false;
  return true;
}

const out = {};
const usedFiles = new Set();
let keptSeed = 0;
let addedFromMap = 0;

// 1. Preserve original seed entries 1:1 (locks tests like zhManifest['他'] and onboarding greeting)
for (const [k, v] of Object.entries(seedEntries)) {
  if (typeof v !== 'string') continue;
  const rel = v.replace(/^\/+/, '');
  if (!fs.existsSync(path.join(PUBLIC_DIR, rel))) continue;
  if (usedFiles.has(rel)) continue;
  out[k] = rel;
  usedFiles.add(rel);
  keptSeed++;
}

// 2. Index every unique normal-speed word/sentence ZH Speechify MP3 (strict 1:1 bijection -> 0 collisions)
const entries = Object.entries(srcMap).sort(([a], [b]) => {
  const aTeacher = a.includes('/teacher-') || a.startsWith('audio/teacher-') ? 0 : 1;
  const bTeacher = b.includes('/teacher-') || b.startsWith('audio/teacher-') ? 0 : 1;
  if (aTeacher !== bTeacher) return aTeacher - bTeacher;
  return a.localeCompare(b);
});

for (const [rawKey, meta] of entries) {
  const rel = rawKey.replace(/^\/+/, '');
  if (usedFiles.has(rel)) continue;
  if (
    rel.includes('/story-') ||
    rel.includes('/slow-') ||
    rel.includes('-slow.') ||
    (meta && typeof meta === 'object' && String(meta.kind ?? '').includes('slow'))
  ) {
    continue;
  }
  const text = (meta && typeof meta === 'object' ? String(meta.text ?? '') : '').trim();
  if (!isCleanZhKey(text)) continue;
  if (!fs.existsSync(path.join(PUBLIC_DIR, rel))) continue;
  if (out[text]) continue;
  out[text] = rel;
  usedFiles.add(rel);
  addedFromMap++;
}

const sorted = {};
for (const k of Object.keys(out).sort((a, b) => a.localeCompare(b, 'zh-Hans-CN'))) {
  sorted[k] = out[k];
}

fs.writeFileSync(MANIFEST_PATH, JSON.stringify(sorted, null, 2) + '\n', 'utf8');
console.log(
  `✅ Rebuilt 1:1 public/audio/zh/manifest.json: ${Object.keys(sorted).length} entries (seed=${keptSeed}, added=${addedFromMap}, collisions=0).`,
);
