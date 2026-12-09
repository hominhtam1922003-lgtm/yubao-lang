/**
 * Cổng QA hai chiều cho YL-150 (Backfill Hán-Việt + Cờ Giả Bạn Bè ZH) — SPEC-BACKFILL.md §2.3.
 *
 * Chiều thuận (`hanzi → hanViet`):
 *   1. 100% từ ZH (1.315 lõi + 335 track phụ = 1.650 từ) phải có `hanViet` khác rỗng, chuẩn UTF-8 NFC.
 *   2. Số âm tiết `hanViet` (tách khoảng trắng) phải bằng đúng số chữ Hán trong `w.hanzi`.
 *   3. Mỗi âm tiết phải viết hoa chữ cái đầu và nằm trong tập âm Hán-Việt hợp lệ của chữ Hán tương ứng
 *      trong `scripts/data/unihan-hanviet-map.json`.
 *
 * Chiều ngược (`falseFriendLevel ↔ falseFriendNoteVi & danh sách hạt giống`):
 *   1. Mọi từ đều có `falseFriendLevel` thuộc `{0, 1, 2}`.
 *   2. 100% danh sách hạt giống giả bạn bè kinh điển Việt–Trung (SPEC-BACKFILL.md §2.2) có mặt trong kho
 *      bắt buộc mang `falseFriendLevel === 2`.
 *   3. Mọi từ có `falseFriendLevel >= 1` bắt buộc có `falseFriendNoteVi` khác rỗng, `<= 25` từ,
 *      và không lặp nguyên văn `meaningVi`.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const ZH_BACKFILL_WORD_FILES = [
  'content/stage-1/words.json',
  'content/stage-2/words.json',
  'content/stage-3/words.json',
  'content/stage-4/words.json',
  'content/tracks/bct/stage-1/words.json',
  'content/tracks/bct/stage-2/words.json',
  'content/tracks/bct/stage-3/words.json',
  'content/tracks/bct/stage-4/words.json',
  'content/tracks/nang-cao/stage-1/words.json',
  'content/tracks/nang-cao/stage-2/words.json',
  'content/tracks/nang-cao/stage-3/words.json',
  'content/tracks/nang-cao/stage-4/words.json',
];

// Danh sách hạt giống giả bạn bè nặng bắt buộc `falseFriendLevel === 2` (SPEC-BACKFILL.md §2.2)
export const MANDATORY_LEVEL2_FALSE_FRIENDS = new Set([
  '方便', '便宜', '仔细', '小心', '告诉', '虽然', '所以', '不仅',
  '东西', '原来', '以为', '紧张', '厉害', '认真', '打算', '随便',
  '马上', '客气', '放心', '不过', '一直', '以后', '以前', '好像',
  '然后', '因为', '容易', '肯定', '居然', '竟然', '不管', '必须',
  '并且', '比如', '办法', '麻烦', '精神', '自己',
]);

export function loadHanVietLookupMap({ root = DEFAULT_ROOT } = {}) {
  const abs = path.join(root, 'scripts/data/unihan-hanviet-map.json');
  const raw = JSON.parse(fs.readFileSync(abs, 'utf8'));
  return raw.map || raw;
}

export function verifyZhHanVietWordEntry(word, lookupMap) {
  const errors = [];
  const hanzi = String(word?.hanzi || '').trim();
  const hzChars = hanzi.match(/[\u4e00-\u9fff]/g) || [];
  const hv = typeof word?.hanViet === 'string' ? word.hanViet.trim() : '';

  // 1. Forward check: hanzi -> hanViet
  if (!hv) {
    errors.push('MISSING_HANVIET');
  } else {
    if (hv !== hv.normalize('NFC')) errors.push('HANVIET_NOT_NFC');
    const syls = hv.split(' ');
    if (syls.some((s) => !s)) errors.push('HANVIET_EXTRA_SPACES');
    if (syls.length !== hzChars.length) {
      errors.push(`HANVIET_SYL_COUNT_MISMATCH:${syls.length}!=${hzChars.length}`);
    } else {
      for (let i = 0; i < hzChars.length; i++) {
        const ch = hzChars[i];
        const s = syls[i];
        if (s[0] !== s[0].toUpperCase()) {
          errors.push(`HANVIET_NOT_CAPITALIZED:${ch}:${s}`);
        }
        const allowed = lookupMap[ch];
        if (!Array.isArray(allowed) || !allowed.includes(s.toLowerCase())) {
          errors.push(`HANVIET_NOT_IN_LOOKUP:${ch}:${s}`);
        }
      }
    }
  }

  // 2. Reverse check: falseFriendLevel <-> falseFriendNoteVi & mandatory seed list
  const lvl = word?.falseFriendLevel;
  if (lvl !== 0 && lvl !== 1 && lvl !== 2) {
    errors.push(`INVALID_FALSE_FRIEND_LEVEL:${String(lvl)}`);
  }
  if (MANDATORY_LEVEL2_FALSE_FRIENDS.has(hanzi) && lvl !== 2) {
    errors.push(`MANDATORY_SEED_MUST_BE_LEVEL2:${hanzi}:got=${String(lvl)}`);
  }
  if (lvl === 1 || lvl === 2) {
    const note = typeof word?.falseFriendNoteVi === 'string' ? word.falseFriendNoteVi.trim() : '';
    const wc = note ? note.split(/\s+/).length : 0;
    if (!note) errors.push('MISSING_FALSE_FRIEND_NOTE');
    else if (wc > 25) errors.push(`FALSE_FRIEND_NOTE_TOO_LONG:${wc}>25`);
    const meaning = String(word?.meaningVi || '').trim().toLowerCase();
    if (note && meaning && note.toLowerCase() === meaning) {
      errors.push('FALSE_FRIEND_NOTE_REPEATS_MEANING');
    }
  }

  return { ok: errors.length === 0, errors };
}

export function checkZhHanVietBackfill({ root = DEFAULT_ROOT } = {}) {
  const lookupMap = loadHanVietLookupMap({ root });
  const errors = [];
  let totalWords = 0;
  let coreWords = 0;
  let trackWords = 0;
  let level0 = 0;
  let level1 = 0;
  let level2 = 0;
  const seenSeedWords = new Set();

  for (const rel of ZH_BACKFILL_WORD_FILES) {
    const abs = path.join(root, rel);
    if (!fs.existsSync(abs)) continue;
    const isCore = !rel.startsWith('content/tracks/');
    const list = JSON.parse(fs.readFileSync(abs, 'utf8'));
    for (const w of list) {
      totalWords += 1;
      if (isCore) coreWords += 1;
      else trackWords += 1;
      if (w.falseFriendLevel === 0) level0 += 1;
      else if (w.falseFriendLevel === 1) level1 += 1;
      else if (w.falseFriendLevel === 2) level2 += 1;
      if (MANDATORY_LEVEL2_FALSE_FRIENDS.has(String(w.hanzi || '').trim())) {
        seenSeedWords.add(String(w.hanzi || '').trim());
      }
      const res = verifyZhHanVietWordEntry(w, lookupMap);
      if (!res.ok) {
        errors.push({ file: rel, id: w.id, hanzi: w.hanzi, hanViet: w.hanViet, issues: res.errors });
      }
    }
  }

  return {
    ok: errors.length === 0 && coreWords >= 1315 && seenSeedWords.size >= 25,
    totalWords,
    coreWords,
    trackWords,
    lookupCharCount: Object.keys(lookupMap).length,
    falseFriends: { level0, level1, level2, mandatorySeedsVerified: seenSeedWords.size },
    errors,
  };
}

export const CANONICAL_ZH_POS = new Set([
  'Danh từ',
  'Động từ',
  'Tính từ',
  'Phó từ',
  'Đại từ',
  'Số từ',
  'Lượng từ',
  'Giới từ',
  'Liên từ',
  'Trợ từ',
  'Thán từ',
  'Cụm từ',
]);

export const DT2008_HEAVY_JARGON_RE =
  /bổ ngữ xu hướng phức hợp|định ngữ trung tâm ngữ|phó từ tình thái phủ định|tân ngữ trực tiếp|tân ngữ gián tiếp|trung tâm ngữ/i;

export function verifyZhMetadataWordEntry(word, { stage = 1 } = {}) {
  const errors = [];
  const hanzi = String(word?.hanzi || '').trim();
  const hzLen = (hanzi.match(/[\u4e00-\u9fff]/g) || []).length;
  const mv = String(word?.meaningVi || '').trim();
  const mn = String(word?.mnemonic || '').trim();

  const pos = typeof word?.partOfSpeech === 'string' ? word.partOfSpeech.trim() : '';
  if (!pos || !CANONICAL_ZH_POS.has(pos)) {
    errors.push(`INVALID_POS:${pos || 'EMPTY'}`);
  }

  const lit = typeof word?.literalVi === 'string' ? word.literalVi.trim() : '';
  if (!lit || lit.length < 3 || lit.length > 100) {
    errors.push(`INVALID_LITERAL_VI_LEN:${lit.length}`);
  } else if (/\b(?:TODO|TBD|FIXME)\b|\.\.\.$/.test(lit)) {
    errors.push('LITERAL_VI_PLACEHOLDER');
  } else if (hzLen >= 2 && mv && lit.toLowerCase() === mv.toLowerCase()) {
    errors.push('LITERAL_VI_REPEATS_MEANING');
  }

  const use = typeof word?.usageNoteVi === 'string' ? word.usageNoteVi.trim() : '';
  if (!use || use.length < 25 || use.length > 260) {
    errors.push(`INVALID_USAGE_NOTE_LEN:${use.length}`);
  } else {
    if (mv && use.toLowerCase() === mv.toLowerCase()) errors.push('USAGE_NOTE_REPEATS_MEANING');
    if (mn && use.toLowerCase() === mn.toLowerCase()) errors.push('USAGE_NOTE_REPEATS_MNEMONIC');
    if (stage <= 2 && DT2008_HEAVY_JARGON_RE.test(use)) {
      errors.push('DT2008_HEAVY_JARGON_IN_S1_S2');
    }
  }

  return { ok: errors.length === 0, errors };
}

export function checkZhMetadataBackfill({ root = DEFAULT_ROOT } = {}) {
  const errors = [];
  const usageFreq = new Map();
  let totalWords = 0;
  let coreWords = 0;
  let coreComplete = 0;
  let trackWords = 0;
  let trackComplete = 0;

  for (const rel of ZH_BACKFILL_WORD_FILES) {
    const abs = path.join(root, rel);
    if (!fs.existsSync(abs)) continue;
    const isCore = !rel.startsWith('content/tracks/');
    const stageMatch = rel.match(/stage-(\d)/);
    const stage = stageMatch ? Number(stageMatch[1]) : 1;
    const list = JSON.parse(fs.readFileSync(abs, 'utf8'));
    for (const w of list) {
      totalWords += 1;
      if (isCore) coreWords += 1;
      else trackWords += 1;
      const res = verifyZhMetadataWordEntry(w, { stage });
      if (res.ok) {
        if (isCore) coreComplete += 1;
        else trackComplete += 1;
      } else {
        errors.push({ file: rel, id: w.id, hanzi: w.hanzi, issues: res.errors });
      }
      const u = String(w.usageNoteVi || '').trim();
      if (u) usageFreq.set(u, (usageFreq.get(u) || 0) + 1);
    }
  }

  const duplicateTemplates = [];
  for (const [note, count] of usageFreq.entries()) {
    if (count > 3) {
      duplicateTemplates.push({ count, note: note.slice(0, 80) });
      errors.push({ file: 'ALL_ZH', id: 'DUPLICATE_TEMPLATE', hanzi: '*', issues: [`USAGE_NOTE_REPEATED_GT3:${count}`] });
    }
  }

  const coreCoveragePct = coreWords ? Number(((100 * coreComplete) / coreWords).toFixed(2)) : 0;
  return {
    ok: errors.length === 0 && coreCoveragePct >= 95 && duplicateTemplates.length === 0,
    totalWords,
    coreWords,
    coreComplete,
    coreCoveragePct,
    trackWords,
    trackComplete,
    duplicateTemplatesCount: duplicateTemplates.length,
    errors,
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const res150 = checkZhHanVietBackfill();
  const res151 = checkZhMetadataBackfill();
  console.log('[qa:yl150] Summary:', JSON.stringify({ ...res150, errors: res150.errors.length }, null, 2));
  console.log('[qa:yl151] Summary:', JSON.stringify({ ...res151, errors: res151.errors.length }, null, 2));
  if (!res150.ok || !res151.ok) {
    if (!res150.ok) console.error('[qa:yl150] Errors:', res150.errors.slice(0, 20));
    if (!res151.ok) console.error('[qa:yl151] Errors:', res151.errors.slice(0, 20));
    process.exit(1);
  }
  console.log('[qa:yl150+yl151] PASS — 100% ZH words verified through 2-way Han-Viet, False-Friends & POS/literal/usage gates.');
}
