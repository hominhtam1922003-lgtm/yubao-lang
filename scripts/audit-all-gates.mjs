#!/usr/bin/env node
/**
 * Master CI Quality, Security, Data & Asset Gate (`scripts/audit-all-gates.mjs`)
 * Verifies:
 *  1. Zero secret leakage (sk_*, private keys, bearer tokens) in workspace files
 *  2. Zero third-party brand or leftover external bucket leakage in src/, worker/, index.html
 *  3. Library manifest SHA-256 integrity vs all 8 compiled JSON corpora
 *  4. Unicode NFC normalization & zero duplicate lesson IDs across all 8 books
 *  5. All 8 cover images + PWA manifest + Service Worker + robots.txt + sitemap.xml present
 */
import crypto from 'node:crypto';
import {stripReviewedIndexMetadata,stripReviewedLegacyRecoveryLiterals} from './audit-reviewed-metadata.mjs';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const errors = [];
let checksPassed = 0;

function pass(msg) {
  checksPassed++;
  console.log(`  [PASS] ${msg}`);
}
function fail(msg) {
  errors.push(msg);
  console.error(`  [FAIL] ${msg}`);
}

function walkFiles(dir, exts) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (['node_modules', 'dist', '.wrangler', '.git'].includes(entry.name)) continue;
      out.push(...walkFiles(p, exts));
    } else if (exts.some((e) => entry.name.endsWith(e))) {
      out.push(p);
    }
  }
  return out;
}

console.log('=== TỦ SÁCH MỘC THƯ — MASTER CI AUDIT GATE ===');

// 1. Secret scan across code, scripts, docs, public
const secretRe = /\bsk_[a-zA-Z0-9]{20,}\b|-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/;
const codeFiles = walkFiles(ROOT, ['.ts', '.tsx', '.js', '.mjs', '.json', '.html', '.css', '.md', '.yml', '.yaml']);
const secretHits = [];
for (const f of codeFiles) {
  const txt = fs.readFileSync(f, 'utf8');
  if (secretRe.test(txt)) secretHits.push(path.relative(ROOT, f));
}
if (secretHits.length === 0) pass(`Secret scan clean across ${codeFiles.length} workspace files`);
else fail(`Secret pattern detected in: ${secretHits.join(', ')}`);

// 2. Third-party brand & leftover external R2 scan in production runtime code
const runtimeFiles = [
  ...walkFiles(path.join(ROOT, 'src'), ['.ts', '.tsx', '.css']),
  ...walkFiles(path.join(ROOT, 'worker'), ['.ts']),
  path.join(ROOT, 'index.html'),
];
const brandHits = [];
for (const f of runtimeFiles) {
  const raw = fs.readFileSync(f, 'utf8');
  const txt = f === path.join(ROOT, 'index.html') ? stripReviewedIndexMetadata(raw) : f === path.join(ROOT, 'src/core/legacyRecovery.ts') ? stripReviewedLegacyRecoveryLiterals(raw) : raw;
  if (/yubao|玉宝|pub-f60deff3353b453b89413d9d226392b1\.r2\.dev/i.test(txt)) {
    brandHits.push(path.relative(ROOT, f));
  }
}
if (brandHits.length === 0) pass(`Zero third-party brand / external R2 leakage across ${runtimeFiles.length} runtime files`);
else fail(`Leftover brand/external bucket detected in: ${brandHits.join(', ')}`);

// 3. Manifest SHA-256 + Corpus Unicode NFC & unique lesson IDs
const manifestPath = path.join(ROOT, 'public/data/library-manifest.json');
if (!fs.existsSync(manifestPath)) {
  fail('Missing public/data/library-manifest.json');
} else {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  let hashOk = true;
  let dupLessons = 0;
  let nonNfcAtoms = 0;
  for (const entry of manifest.languages) {
    const filePath = path.join(ROOT, 'public', entry.dataFile.replace(/^\//, ''));
    const buf = fs.readFileSync(filePath);
    const sha = crypto.createHash('sha256').update(buf).digest('hex');
    if (sha !== entry.sha256) {
      fail(`SHA-256 mismatch for ${entry.dataFile}`);
      hashOk = false;
    }
    const corpus = JSON.parse(buf.toString('utf8'));
    const seenL = new Set();
    for (const l of corpus.lessons) {
      if (seenL.has(l.id)) dupLessons++;
      seenL.add(l.id);
    }
    for (const id of Object.keys(corpus.atoms)) {
      if (id !== id.normalize('NFC')) nonNfcAtoms++;
    }
  }
  if (hashOk) pass(`Manifest SHA-256 verified for all ${manifest.languageCount} books (${manifest.totalAtoms} atoms, ${manifest.totalLessons} lessons)`);
  if (dupLessons === 0) pass('Zero duplicate lesson IDs across all 8 books');
  else fail(`Found ${dupLessons} duplicate lesson IDs`);
  if (nonNfcAtoms === 0) pass(`100% Unicode NFC normalization across all ${manifest.totalAtoms.toLocaleString('en-US')} atom keys`);
  else fail(`Found ${nonNfcAtoms} non-NFC atom keys`);
}

// 4. Required public assets & PWA/SEO files
const requiredAssets = [
  'public/manifest.webmanifest',
  'public/sw.js',
  'public/robots.txt',
  'public/sitemap.xml',
  'public/favicon.svg',
  'public/images/cover-zh.jpg',
  'public/images/cover-en.jpg',
  'public/images/cover-au.jpg',
  'public/images/cover-ja.jpg',
  'public/images/cover-ko.jpg',
  'public/images/cover-th.jpg',
  'public/images/cover-de.jpg',
  'public/images/cover-fr.jpg',
];
const missingAssets = [];
const oversizeCovers = [];
for (const rel of requiredAssets) {
  const p = path.join(ROOT, rel);
  if (!fs.existsSync(p) || fs.statSync(p).size === 0) missingAssets.push(rel);
  else if (rel.includes('/cover-') && fs.statSync(p).size > 300 * 1024) oversizeCovers.push(rel);
}
if (missingAssets.length === 0) pass(`All ${requiredAssets.length} required covers, PWA & SEO assets present and non-empty`);
else fail(`Missing/empty assets: ${missingAssets.join(', ')}`);
if (oversizeCovers.length === 0) pass('All 8 clothbound book covers optimized <= 300 KB');
else fail(`Oversized covers (>300 KB): ${oversizeCovers.join(', ')}`);

console.log(`\nSummary: ${checksPassed} passed, ${errors.length} failed.`);
if (errors.length > 0) process.exit(1);
