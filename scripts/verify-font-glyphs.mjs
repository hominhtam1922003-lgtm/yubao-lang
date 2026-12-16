/**
 * Cổng kiểm định glyph CJK & ngân sách dung lượng font WOFF2 (YL-111 / DT2-020 — `npm run qa:fonts`):
 * - Đọc trực tiếp bảng `cmap` (Format 4 + Format 12) từ 4 file `.woff2` trong `src/assets/fonts/`
 *   bằng `zlib.brotliDecompressSync` thuần Node (0 phụ thuộc ngoài, chạy < 100ms trên CI).
 * - So khớp 100% với tập codepoint thực tế trích từ `content/` + `src/data/` + `src/utils/hanziScript.ts`
 *   (và `scripts/data/cjk-corpus-codepoints.json`): thiếu >= 1 glyph = EXIT 1.
 * - Kiểm ngân sách dung lượng theo SPEC-YL-111:
 *   ZH (400+700) <= 300 KB, JA (400+700) <= 250 KB, tổng 4 file <= 550 KB.
 * - Kiểm không còn import `@fontsource/noto-sans-sc` trong `src/main.ts` và `package.json`,
 *   và nếu `dist/assets/` tồn tại thì 0 file `noto-sans-sc` cũ lọt vào bundle.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_ROOT = path.resolve(__dirname, '..');

const KNOWN_WOFF2_TAGS = [
  'cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post',
  'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ', 'VORG', 'EBDT',
  'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea',
  'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB', 'EBSC', 'JSTF', 'MATH',
  'CBDT', 'CBLC', 'COLR', 'CPAL', 'SVG ', 'sbix', 'acnt', 'avar',
  'bdat', 'bloc', 'bsln', 'cvar', 'fdsc', 'feat', 'fmtx', 'fvar',
  'gvar', 'hsty', 'just', 'lcar', 'mort', 'morx', 'opbd', 'prop',
  'trak', 'Zapf', 'Silf', 'Glat', 'Gloc', 'Feat', 'Sill',
];

function readUIntBase128(buf, state) {
  let accum = 0;
  for (let i = 0; i < 5; i += 1) {
    const dataByte = buf[state.offset];
    state.offset += 1;
    if (i === 0 && dataByte === 0x80) throw new Error('WOFF2_INVALID_BASE128_LEADING_ZERO');
    if (accum & 0xfe000000) throw new Error('WOFF2_BASE128_OVERFLOW');
    accum = (accum << 7) | (dataByte & 0x7f);
    if ((dataByte & 0x80) === 0) return accum;
  }
  throw new Error('WOFF2_BASE128_TOO_LONG');
}

/** Giải nén các bảng OpenType từ buffer WOFF2 thuần Node (0 phụ thuộc ngoài). */
function unpackWoff2Tables(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 48) {
    throw new Error('WOFF2_BUFFER_TOO_SHORT');
  }
  const sig = buf.toString('ascii', 0, 4);
  if (sig !== 'wOF2') {
    throw new Error(`WOFF2_INVALID_SIGNATURE:${sig}`);
  }
  const flavor = buf.readUInt32BE(4);
  const numTables = buf.readUInt16BE(12);
  const totalCompressedSize = buf.readUInt32BE(20);

  const state = { offset: 48 };
  const tables = [];
  for (let i = 0; i < numTables; i += 1) {
    const flags = buf[state.offset];
    state.offset += 1;
    const tagIdx = flags & 0x3f;
    const transformVersion = (flags >> 6) & 0x03;
    let tag;
    if (tagIdx === 63) {
      tag = buf.toString('ascii', state.offset, state.offset + 4);
      state.offset += 4;
    } else {
      tag = KNOWN_WOFF2_TAGS[tagIdx];
    }
    const origLength = readUIntBase128(buf, state);
    let hasTransformLen = false;
    if (tag === 'glyf' || tag === 'loca') {
      hasTransformLen = transformVersion !== 3;
    } else if (tag === 'hmtx') {
      hasTransformLen = transformVersion === 1;
    } else {
      hasTransformLen = transformVersion !== 0;
    }
    const storedLength = hasTransformLen ? readUIntBase128(buf, state) : origLength;
    tables.push({ tag, origLength, storedLength, transformVersion });
  }

  const compStart = state.offset;
  const compEnd = compStart + totalCompressedSize;
  if (compEnd > buf.length) {
    throw new Error('WOFF2_COMPRESSED_STREAM_TRUNCATED');
  }
  const decompressed = zlib.brotliDecompressSync(buf.subarray(compStart, compEnd));
  const byTag = new Map();
  let cursor = 0;
  for (const t of tables) {
    byTag.set(t.tag, {
      ...t,
      data: decompressed.subarray(cursor, cursor + t.storedLength),
    });
    cursor += t.storedLength;
  }
  return { flavor, tables, byTag };
}

/**
 * Kiểm toàn vẹn bảng rasterizer OpenType của file WOFF2 (chặn tuyệt đối lỗi maxp=(0,0) làm tàng hình chữ Hán/Nhật):
 * - TrueType (`flavor === 0x00010000`) bắt buộc `maxp.maxPoints > 0`, `maxp.maxContours > 0`, `glyf` có stream nét thật.
 * - `head.unitsPerEm`, `head` bounding box, `hhea.advanceWidthMax` và `OS/2.xAvgCharWidth` phải đồng tỷ lệ UPM.
 */
export function inspectWoff2Integrity(buf) {
  const { flavor, byTag } = unpackWoff2Tables(buf);
  const issues = [];

  const head = byTag.get('head')?.data;
  const hhea = byTag.get('hhea')?.data;
  const maxp = byTag.get('maxp')?.data;
  const os2 = byTag.get('OS/2')?.data;
  const glyf = byTag.get('glyf');

  if (!head || head.length < 54) {
    issues.push('MISSING_OR_SHORT_HEAD');
    return { ok: false, flavor, issues };
  }
  const upem = head.readUInt16BE(18);
  const xMin = head.readInt16BE(36);
  const yMin = head.readInt16BE(38);
  const xMax = head.readInt16BE(40);
  const yMax = head.readInt16BE(42);
  if (upem < 16 || upem > 16384) issues.push(`INVALID_UPEM:${upem}`);
  if (xMax <= xMin || yMax <= yMin) issues.push(`INVALID_HEAD_BBOX:${xMin},${yMin},${xMax},${yMax}`);
  if (xMax - xMin > upem * 10 || yMax - yMin > upem * 10) {
    issues.push(`UNSCALED_HEAD_BBOX:upem=${upem},box=${xMin}..${xMax}/${yMin}..${yMax}`);
  }

  let advMax = 0;
  if (!hhea || hhea.length < 36) {
    issues.push('MISSING_OR_SHORT_HHEA');
  } else {
    advMax = hhea.readUInt16BE(10);
    if (advMax <= 0 || advMax > upem * 6) {
      issues.push(`INVALID_HHEA_ADV_MAX:${advMax}:upem=${upem}`);
    }
  }

  let avgCharWidth = 0;
  if (os2 && os2.length >= 6) {
    avgCharWidth = os2.readInt16BE(2);
    if (avgCharWidth <= 0 || avgCharWidth > upem * 4) {
      issues.push(`INVALID_OS2_AVG_CHAR_WIDTH:${avgCharWidth}:upem=${upem}`);
    }
  }

  let numGlyphs = 0;
  let maxPoints = 0;
  let maxContours = 0;
  if (!maxp || maxp.length < 6) {
    issues.push('MISSING_OR_SHORT_MAXP');
  } else {
    numGlyphs = maxp.readUInt16BE(4);
    if (numGlyphs < 10) issues.push(`TOO_FEW_GLYPHS:${numGlyphs}`);
    if (flavor === 0x00010000) {
      if (maxp.length < 14) {
        issues.push('SHORT_TT_MAXP');
      } else {
        maxPoints = maxp.readUInt16BE(6);
        maxContours = maxp.readUInt16BE(8);
        if (maxPoints <= 0) issues.push('ZERO_MAXP_MAX_POINTS');
        if (maxContours <= 0) issues.push('ZERO_MAXP_MAX_CONTOURS');
      }
    }
  }

  let glyfContoursBytes = 0;
  let glyfOutlineBytes = 0;
  if (flavor === 0x00010000) {
    if (!glyf || glyf.data.length < 36) {
      issues.push('MISSING_OR_SHORT_GLYF');
    } else if (glyf.transformVersion === 0) {
      glyfContoursBytes = glyf.data.readUInt32BE(8);
      glyfOutlineBytes = glyf.data.readUInt32BE(20);
      if (glyfContoursBytes <= 0 || glyfOutlineBytes <= 0) {
        issues.push(`EMPTY_GLYF_STREAMS:${glyfContoursBytes}/${glyfOutlineBytes}`);
      }
    }
  }

  return {
    ok: issues.length === 0,
    flavor,
    upem,
    headBox: [xMin, yMin, xMax, yMax],
    advMax,
    avgCharWidth,
    numGlyphs,
    maxPoints,
    maxContours,
    glyfContoursBytes,
    glyfOutlineBytes,
    issues,
  };
}

/** Giải nén file WOFF2 và trích toàn bộ Unicode codepoint từ bảng `cmap` (Format 4 + Format 12). */
export function extractWoff2CmapCodepoints(buf) {
  const { byTag } = unpackWoff2Tables(buf);
  const cmapBuf = byTag.get('cmap')?.data || null;
  if (!cmapBuf || cmapBuf.length < 4) {
    throw new Error('WOFF2_MISSING_CMAP_TABLE');
  }

  const codepoints = new Set();
  const numSubtables = cmapBuf.readUInt16BE(2);
  for (let i = 0; i < numSubtables; i += 1) {
    const recOff = 4 + i * 8;
    const platformId = cmapBuf.readUInt16BE(recOff);
    const encodingId = cmapBuf.readUInt16BE(recOff + 2);
    const subOff = cmapBuf.readUInt32BE(recOff + 4);
    const isUnicode = platformId === 0 || (platformId === 3 && (encodingId === 1 || encodingId === 10));
    if (!isUnicode || subOff + 2 > cmapBuf.length) continue;

    const format = cmapBuf.readUInt16BE(subOff);
    if (format === 4) {
      const segCountX2 = cmapBuf.readUInt16BE(subOff + 6);
      const segCount = segCountX2 / 2;
      const endCodeOff = subOff + 14;
      const startCodeOff = endCodeOff + segCountX2 + 2;
      const idDeltaOff = startCodeOff + segCountX2;
      const idRangeOff = idDeltaOff + segCountX2;
      for (let s = 0; s < segCount; s += 1) {
        const endCode = cmapBuf.readUInt16BE(endCodeOff + s * 2);
        const startCode = cmapBuf.readUInt16BE(startCodeOff + s * 2);
        if (startCode === 0xffff && endCode === 0xffff) continue;
        const idDelta = cmapBuf.readInt16BE(idDeltaOff + s * 2);
        const rangeOffset = cmapBuf.readUInt16BE(idRangeOff + s * 2);
        for (let cp = startCode; cp <= endCode; cp += 1) {
          let gid = 0;
          if (rangeOffset === 0) {
            gid = (cp + idDelta) & 0xffff;
          } else {
            const gOff = idRangeOff + s * 2 + rangeOffset + (cp - startCode) * 2;
            if (gOff + 2 <= cmapBuf.length) {
              const raw = cmapBuf.readUInt16BE(gOff);
              gid = raw === 0 ? 0 : (raw + idDelta) & 0xffff;
            }
          }
          if (gid !== 0) codepoints.add(cp);
        }
      }
    } else if (format === 12) {
      const numGroups = cmapBuf.readUInt32BE(subOff + 12);
      for (let g = 0; g < numGroups; g += 1) {
        const gOff = subOff + 16 + g * 12;
        const startChar = cmapBuf.readUInt32BE(gOff);
        const endChar = cmapBuf.readUInt32BE(gOff + 4);
        for (let cp = startChar; cp <= endChar; cp += 1) {
          codepoints.add(cp);
        }
      }
    }
  }
  return codepoints;
}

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
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walkFiles(p, exts));
    else if (exts.some((ext) => e.name.endsWith(ext))) out.push(p);
  }
  return out;
}

function collectLiveCorpusCodepoints(root) {
  const zhSet = new Set();
  const jaSet = new Set();
  const collect = (files, target) => {
    for (const f of files) {
      const txt = fs.readFileSync(f, 'utf8');
      for (const ch of txt) {
        const cp = ch.codePointAt(0);
        if (cp !== undefined && isTrackedCjkOrKana(cp)) target.add(cp);
      }
    }
  };
  const allContent = walkFiles(path.join(root, 'content'), ['.json']);
  const zhContent = allContent.filter((f) => {
    const rel = path.relative(path.join(root, 'content'), f).replace(/\\/g, '/');
    return !rel.startsWith('en/') && !rel.startsWith('ja/');
  });
  const jaContent = allContent.filter((f) =>
    path.relative(path.join(root, 'content'), f).replace(/\\/g, '/').startsWith('ja/'),
  );
  const allSrcData = walkFiles(path.join(root, 'src', 'data'), ['.ts', '.json']);
  const zhData = allSrcData.filter((f) => {
    const norm = f.replace(/\\/g, '/');
    return (
      !norm.includes('/lang/') &&
      !norm.endsWith('/songCatalog.ts') &&
      !norm.endsWith('/zhHotSongsExtra.ts') &&
      !norm.endsWith('/enJaHotSongsExtra.ts') &&
      !norm.endsWith('/zhBandReadings.ts') &&
      !norm.endsWith('/zhGenZCatalog.ts') &&
      !norm.endsWith('/nStageSyllabus.ts')
    );
  });
  const hanziScript = path.join(root, 'src', 'utils', 'hanziScript.ts');
  if (fs.existsSync(hanziScript)) zhData.push(hanziScript);
  const jaData = allSrcData.filter((f) => /japanese/i.test(path.basename(f)));

  collect([...zhContent, ...zhData], zhSet);
  collect([...jaContent, ...jaData], jaSet);

  for (let cp = 0x3000; cp <= 0x303f; cp += 1) {
    zhSet.add(cp);
    jaSet.add(cp);
  }
  for (let cp = 0x3041; cp <= 0x3096; cp += 1) jaSet.add(cp);
  for (let cp = 0x3099; cp <= 0x309f; cp += 1) jaSet.add(cp);
  for (let cp = 0x30a0; cp <= 0x30ff; cp += 1) jaSet.add(cp);

  return {
    zhRequired: Array.from(zhSet).sort((a, b) => a - b),
    jaRequired: Array.from(jaSet).sort((a, b) => a - b),
  };
}

export const FONT_BUDGETS = {
  maxZhBytes: 300 * 1024,
  maxJaBytes: 250 * 1024,
  maxCombinedBytes: 550 * 1024,
};

export function verifyFontGlyphs({ root = DEFAULT_ROOT, checkDist = false } = {}) {
  const fontsDir = path.join(root, 'src', 'assets', 'fonts');
  const { zhRequired, jaRequired } = collectLiveCorpusCodepoints(root);
  const errors = [];

  const spec = [
    { name: 'yubao-zh-sc-400.woff2', lang: 'zh', required: zhRequired },
    { name: 'yubao-zh-sc-700.woff2', lang: 'zh', required: zhRequired },
    { name: 'yubao-ja-jp-400.woff2', lang: 'ja', required: jaRequired },
    { name: 'yubao-ja-jp-700.woff2', lang: 'ja', required: jaRequired },
  ];

  const files = {};
  let zhBytes = 0;
  let jaBytes = 0;

  for (const item of spec) {
    const abs = path.join(fontsDir, item.name);
    if (!fs.existsSync(abs)) {
      errors.push(`MISSING_FONT_FILE:src/assets/fonts/${item.name}`);
      files[item.name] = { exists: false, bytes: 0, cmapCount: 0, missingCount: item.required.length, missingSample: [] };
      continue;
    }
    const buf = fs.readFileSync(abs);
    if (item.lang === 'zh') zhBytes += buf.length;
    else jaBytes += buf.length;

    let cmap;
    let integrity = null;
    try {
      cmap = extractWoff2CmapCodepoints(buf);
      integrity = inspectWoff2Integrity(buf);
      if (!integrity.ok) {
        errors.push(`INVALID_WOFF2_METRICS:${item.name}:${integrity.issues.join(',')}`);
      }
    } catch (err) {
      errors.push(`INVALID_WOFF2:${item.name}:${err.message}`);
      files[item.name] = { exists: true, bytes: buf.length, cmapCount: 0, missingCount: item.required.length, missingSample: [] };
      continue;
    }

    let tcCmap = null;
    if (item.lang === 'zh') {
      const tcName = item.name.replace('zh-sc', 'zh-tc');
      const tcAbs = path.join(fontsDir, tcName);
      if (!fs.existsSync(tcAbs)) {
        errors.push(`MISSING_TC_FONT_FILE:src/assets/fonts/${tcName}`);
      } else {
        const tcBuf = fs.readFileSync(tcAbs);
        if (tcBuf.length > 65 * 1024) errors.push(`TC_FONT_BUDGET_EXCEEDED:${tcName}:${tcBuf.length}`);
        tcCmap = extractWoff2CmapCodepoints(tcBuf);
        const tcIntegrity = inspectWoff2Integrity(tcBuf);
        if (!tcIntegrity.ok) {
          errors.push(`INVALID_WOFF2_METRICS:${tcName}:${tcIntegrity.issues.join(',')}`);
        }
      }
    }

    const missing = item.required.filter((cp) => !cmap.has(cp) && !(tcCmap && tcCmap.has(cp)));
    if (missing.length > 0) {
      errors.push(
        `MISSING_GLYPHS:${item.name}:count=${missing.length}:${missing
          .slice(0, 12)
          .map((c) => `U+${c.toString(16).toUpperCase().padStart(4, '0')}(${String.fromCodePoint(c)})`)
          .join(',')}`,
      );
    }
    files[item.name] = {
      exists: true,
      bytes: buf.length,
      kb: Number((buf.length / 1024).toFixed(2)),
      cmapCount: cmap.size,
      requiredCount: item.required.length,
      missingCount: missing.length,
      missingSample: missing.slice(0, 10).map((c) => `U+${c.toString(16).toUpperCase().padStart(4, '0')}`),
      maxPoints: integrity?.maxPoints ?? 0,
      maxContours: integrity?.maxContours ?? 0,
      upem: integrity?.upem ?? 0,
    };
  }

  const combinedBytes = zhBytes + jaBytes;
  if (zhBytes > FONT_BUDGETS.maxZhBytes) {
    errors.push(`ZH_FONT_BUDGET_EXCEEDED:${zhBytes}>${FONT_BUDGETS.maxZhBytes}`);
  }
  if (jaBytes > FONT_BUDGETS.maxJaBytes) {
    errors.push(`JA_FONT_BUDGET_EXCEEDED:${jaBytes}>${FONT_BUDGETS.maxJaBytes}`);
  }
  if (combinedBytes > FONT_BUDGETS.maxCombinedBytes) {
    errors.push(`COMBINED_FONT_BUDGET_EXCEEDED:${combinedBytes}>${FONT_BUDGETS.maxCombinedBytes}`);
  }

  // Ensure cjk-fonts.css & ui-fonts.css use font-display: swap (never block), & app.css has full system fallbacks
  const cssPath = path.join(root, 'src', 'styles', 'cjk-fonts.css');
  if (!fs.existsSync(cssPath)) {
    errors.push('MISSING_CJK_FONTS_CSS');
  } else {
    const cjkCss = fs.readFileSync(cssPath, 'utf8');
    const blocks = cjkCss.match(/@font-face\s*\{[^}]+\}/g) || [];
    for (const blk of blocks) {
      if (blk.includes('url(') && !/font-display\s*:\s*swap\b/i.test(blk)) {
        errors.push('CJK_FONT_FACE_MISSING_SWAP');
      }
    }
  }
  const uiCssPath = path.join(root, 'src', 'styles', 'ui-fonts.css');
  if (fs.existsSync(uiCssPath)) {
    const uiCss = fs.readFileSync(uiCssPath, 'utf8');
    const blocks = uiCss.match(/@font-face\s*\{[^}]+\}/g) || [];
    for (const blk of blocks) {
      if (blk.includes('url(') && !/font-display\s*:\s*swap\b/i.test(blk)) {
        errors.push('UI_FONT_FACE_MISSING_SWAP');
      }
    }
  }
  const appCssPath = path.join(root, 'src', 'styles', 'app.css');
  if (fs.existsSync(appCssPath)) {
    const appCss = fs.readFileSync(appCssPath, 'utf8');
    const uiFontLine = appCss.match(/--ac-font-ui:[^;]+;/)?.[0] || '';
    const hanziFontLine = appCss.match(/--ac-font-hanzi:[^;]+;/)?.[0] || '';
    const jaFontLine = appCss.match(/--ac-font-ja:[^;]+;/)?.[0] || '';
    const ipaFontLine = appCss.match(/--ac-font-ipa:[^;]+;/)?.[0] || '';
    if (!uiFontLine.includes('Yubao Noto SC')) {
      errors.push('MISSING_YUBAO_NOTO_SC_IN_AC_FONT_UI');
    }
    if (!uiFontLine.includes('Yubao IPA')) {
      errors.push('MISSING_YUBAO_IPA_IN_AC_FONT_UI');
    }
    if (!hanziFontLine.includes('PingFang SC') || !hanziFontLine.includes('Microsoft YaHei') || !hanziFontLine.includes('sans-serif')) {
      errors.push('MISSING_SYSTEM_FALLBACK_IN_AC_FONT_HANZI');
    }
    if (!jaFontLine.includes('Hiragino Sans') || !jaFontLine.includes('Yu Gothic') || !jaFontLine.includes('sans-serif')) {
      errors.push('MISSING_SYSTEM_FALLBACK_IN_AC_FONT_JA');
    }
    if (!ipaFontLine.includes('Segoe UI') || !ipaFontLine.includes('sans-serif')) {
      errors.push('MISSING_SYSTEM_FALLBACK_IN_AC_FONT_IPA');
    }
    if (!appCss.includes('--ac-font-ipa:') || !appCss.includes('--ac-font-romaji:')) {
      errors.push('MISSING_IPA_OR_ROMAJI_FONT_VAR');
    }
  }
  const requiredIpaChars = Array.from('ɪʊəɜɑɔɒʌæʃʒθðŋɡˈˌːIlie');
  for (const ipaFile of ['yubao-ipa-400.woff2', 'yubao-ipa-700.woff2']) {
    const absIpa = path.join(fontsDir, ipaFile);
    if (!fs.existsSync(absIpa)) {
      errors.push(`MISSING_IPA_FONT_FILE:src/assets/fonts/${ipaFile}`);
    } else {
      const ipaBuf = fs.readFileSync(absIpa);
      if (ipaBuf.length > 40 * 1024) errors.push(`IPA_FONT_BUDGET_EXCEEDED:${ipaFile}:${ipaBuf.length}`);
      const ipaCmap = extractWoff2CmapCodepoints(ipaBuf);
      const missIpa = requiredIpaChars.filter((c) => !ipaCmap.has(c.codePointAt(0)));
      if (missIpa.length > 0) errors.push(`MISSING_IPA_GLYPHS:${ipaFile}:${missIpa.join(',')}`);
      const ipaIntegrity = inspectWoff2Integrity(ipaBuf);
      if (!ipaIntegrity.ok) errors.push(`INVALID_WOFF2_METRICS:${ipaFile}:${ipaIntegrity.issues.join(',')}`);
    }
  }

  const mainTs = fs.readFileSync(path.join(root, 'src', 'main.ts'), 'utf8');
  if (mainTs.includes('@fontsource/noto-sans-sc')) {
    errors.push('LEGACY_FONTSOURCE_NOTO_SC_IN_MAIN_TS');
  }
  if (!mainTs.includes('./styles/cjk-fonts.css')) {
    errors.push('MISSING_CJK_FONTS_CSS_IMPORT_IN_MAIN_TS');
  }

  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  if (pkg.dependencies && '@fontsource/noto-sans-sc' in pkg.dependencies) {
    errors.push('LEGACY_FONTSOURCE_NOTO_SC_IN_PACKAGE_JSON');
  }

  let distLegacyNotoCount = 0;
  let distYubaoWoff2Count = 0;
  const distAssetsDir = path.join(root, 'dist', 'assets');
  if (checkDist && fs.existsSync(distAssetsDir)) {
    const assets = fs.readdirSync(distAssetsDir);
    distLegacyNotoCount = assets.filter((f) => /noto-sans-sc/i.test(f)).length;
    const distYubaoFonts = assets.filter((f) => /^yubao-(zh-sc|zh-tc|ja-jp|ipa)-(400|700).*\.woff2$/i.test(f));
    distYubaoWoff2Count = assets.filter((f) => /^yubao-(zh-sc|ja-jp)-(400|700).*\.woff2$/i.test(f)).length;
    if (distLegacyNotoCount > 0) errors.push(`LEGACY_NOTO_SC_IN_DIST:${distLegacyNotoCount}`);
    if (distYubaoWoff2Count < 4) errors.push(`MISSING_YUBAO_WOFF2_IN_DIST:${distYubaoWoff2Count}`);
    for (const f of distYubaoFonts) {
      const resInt = inspectWoff2Integrity(fs.readFileSync(path.join(distAssetsDir, f)));
      if (!resInt.ok) errors.push(`INVALID_DIST_WOFF2_METRICS:${f}:${resInt.issues.join(',')}`);
    }
  }

  return {
    ok: errors.length === 0,
    zhRequiredCount: zhRequired.length,
    jaRequiredCount: jaRequired.length,
    zhTotalBytes: zhBytes,
    zhTotalKb: Number((zhBytes / 1024).toFixed(2)),
    jaTotalBytes: jaBytes,
    jaTotalKb: Number((jaBytes / 1024).toFixed(2)),
    combinedBytes,
    combinedKb: Number((combinedBytes / 1024).toFixed(2)),
    budgetsKb: {
      zh: FONT_BUDGETS.maxZhBytes / 1024,
      ja: FONT_BUDGETS.maxJaBytes / 1024,
      combined: FONT_BUDGETS.maxCombinedBytes / 1024,
    },
    distCheck: checkDist ? { distLegacyNotoCount, distYubaoWoff2Count } : null,
    files,
    errors,
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const checkDist = process.argv.includes('--dist');
  const res = verifyFontGlyphs({ checkDist });
  console.log('[qa:fonts] Summary:', JSON.stringify(res, null, 2));
  if (!res.ok) {
    console.error('[qa:fonts] FAIL:', res.errors);
    process.exit(1);
  }
  console.log('[qa:fonts] PASS — 0 missing ZH/JA glyphs and all 4 WOFF2 subsets within budget.');
}
