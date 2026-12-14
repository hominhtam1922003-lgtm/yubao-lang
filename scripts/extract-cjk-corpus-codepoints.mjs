#!/usr/bin/env node
/**
 * Trích xuất 100% codepoint CJK (ZH gồm bộ thủ radicals.json + tracks + phồn thể; JA gồm shinjitai + Hiragana/Katakana)
 * từ toàn bộ corpus của Yubao Lang ra `scripts/data/cjk-corpus-codepoints.json` (YL-111 / DT2-020).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function isTrackedCjkOrKana(cp) {
  return (
    (cp >= 0x2e80 && cp <= 0x2eff) ||
    (cp >= 0x2f00 && cp <= 0x2fdf) ||
    (cp >= 0x3000 && cp <= 0x303f) ||
    (cp >= 0x3040 && cp <= 0x309f) ||
    (cp >= 0x30a0 && cp <= 0x30ff) ||
    (cp >= 0x3400 && cp <= 0x4dbf) ||
    (cp >= 0x4e00 && cp <= 0x9fff) ||
    (cp >= 0xf900 && cp <= 0xfaff) ||
    (cp >= 0xff00 && cp <= 0xffef) ||
    (cp >= 0x20000 && cp <= 0x2a6df)
  );
}

function walkFiles(dir, exts) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

function collectFromFiles(files, targetSet) {
  for (const f of files) {
    const txt = fs.readFileSync(f, 'utf8');
    for (const ch of txt) {
      const cp = ch.codePointAt(0);
      if (cp !== undefined && isTrackedCjkOrKana(cp)) {
        targetSet.add(cp);
      }
    }
  }
}

function formatRanges(sorted) {
  if (sorted.length === 0) return '';
  const ranges = [];
  let start = sorted[0];
  let prev = sorted[0];
  const push = (s, e) => {
    const hs = s.toString(16).toUpperCase().padStart(4, '0');
    const he = e.toString(16).toUpperCase().padStart(4, '0');
    ranges.push(s === e ? `U+${hs}` : `U+${hs}-${he}`);
  };
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === prev + 1) {
      prev = sorted[i];
    } else {
      push(start, prev);
      start = sorted[i];
      prev = sorted[i];
    }
  }
  push(start, prev);
  return ranges.join(',');
}

const zhSet = new Set();
const jaSet = new Set();

// 1. ZH corpus: content/ trừ en/ & ja/, cộng src/data/ trừ lang/ & src/utils/zhScript* / pinyinLookup
const allContentJson = walkFiles(path.join(ROOT, 'content'), ['.json']);
const zhContentFiles = allContentJson.filter((f) => {
  const rel = path.relative(path.join(ROOT, 'content'), f).replace(/\\/g, '/');
  return !rel.startsWith('en/') && !rel.startsWith('ja/');
});
const jaContentFiles = allContentJson.filter((f) => {
  const rel = path.relative(path.join(ROOT, 'content'), f).replace(/\\/g, '/');
  return rel.startsWith('ja/');
});

const allSrcDataFiles = walkFiles(path.join(ROOT, 'src', 'data'), ['.ts', '.json']);
const zhDataFiles = allSrcDataFiles.filter((f) => {
  const norm = f.replace(/\\/g, '/');
  return !norm.includes('/lang/') && !norm.endsWith('/songCatalog.ts') && !norm.endsWith('/zhHotSongsExtra.ts');
});
const hanziScriptFile = path.join(ROOT, 'src', 'utils', 'hanziScript.ts');
if (fs.existsSync(hanziScriptFile)) zhDataFiles.push(hanziScriptFile);
const jaDataFiles = allSrcDataFiles.filter((f) => /japanese/i.test(path.basename(f)));

collectFromFiles([...zhContentFiles, ...zhDataFiles], zhSet);
collectFromFiles([...jaContentFiles, ...jaDataFiles], jaSet);

// Bổ sung dải an toàn bắt buộc theo SPEC-YL-111: dấu câu CJK + toàn bộ Hiragana/Katakana cho JA
for (let cp = 0x3000; cp <= 0x303f; cp++) {
  zhSet.add(cp);
  jaSet.add(cp);
}
for (let cp = 0x3041; cp <= 0x3096; cp++) jaSet.add(cp);
for (let cp = 0x3099; cp <= 0x309f; cp++) jaSet.add(cp);
for (let cp = 0x30a0; cp <= 0x30ff; cp++) jaSet.add(cp);

const zhCodepoints = Array.from(zhSet).sort((a, b) => a - b);
const jaCodepoints = Array.from(jaSet).sort((a, b) => a - b);
const zhRadicalsCount = zhCodepoints.filter((cp) => cp >= 0x2e80 && cp <= 0x2fdf).length;

const payload = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  summary: {
    zhTotalCodepoints: zhCodepoints.length,
    zhRadicalsSupplementAndKangxi: zhRadicalsCount,
    jaTotalCodepoints: jaCodepoints.length,
    zhSourceFileCount: zhContentFiles.length + zhDataFiles.length,
    jaSourceFileCount: jaContentFiles.length + jaDataFiles.length,
  },
  zhUnicodeRanges: formatRanges(zhCodepoints),
  jaUnicodeRanges: formatRanges(jaCodepoints),
  zhCodepoints,
  jaCodepoints,
};

const outFile = path.join(ROOT, 'scripts', 'data', 'cjk-corpus-codepoints.json');
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
console.log(
  `[YL-111] Extracted CJK corpus codepoints: ZH=${zhCodepoints.length} (radicals=${zhRadicalsCount}), JA=${jaCodepoints.length} -> ${path.relative(ROOT, outFile)}`,
);
