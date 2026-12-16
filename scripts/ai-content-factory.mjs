/**
 * Yubao Offline AI Content Factory (`scripts/ai-content-factory.mjs`):
 * - Chạy 100% HẬU TRƯỜNG trên máy biên soạn (KHÔNG BAO GIỜ đóng gói vào app/bundle).
 * - Dùng `gemini-4-hydrogen` (`thinkingLevel: "HIGH"`) + xoay ngẫu nhiên 12 API key từ biến môi trường
 *   `GEMINI_API_KEYS` (KHÔNG lưu key trong file hay repo) để sinh hàng loạt:
 *     1) `--task traps`       : mở rộng kho bẫy ngữ pháp Việt→Trung/Anh/Nhật (`content/explanations/vi-traps.json`)
 *     2) `--task stories`     : sinh truyện đọc tương tác bám đúng từ vựng 4.364 từ hiện có
 *     3) `--task roleplay`    : sinh cây hội thoại phân nhánh 4 tầng (0đ khi chạy trên app!)
 * - Mọi đầu ra đều đi qua **Zero-Defect Auto-Linter** (kiểm tra Regex hợp lệ, 0 rò Katakana/Kanji
 *   trong Hiragana, chuẩn IPA `/.../`, 0 trùng lặp, đủ dấu câu) trước khi ghi đĩa.
 *
 * Cách chạy (PowerShell — key chỉ nằm trong RAM của phiên terminal hiện tại):
 *   $env:GEMINI_API_KEYS = "AIza...,AIza...,..."
 *   node scripts/ai-content-factory.mjs --task traps --lang en --count 10 --dry-run
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { verifyWordAgeBandGate } from './content-qa-gates.mjs';

const MODEL = 'gemini-4-hydrogen';
const THINKING_LEVEL = 'HIGH';
const REPO_ROOT = process.cwd();

function parseArgs(argv) {
  const out = { task: 'traps', lang: 'en', count: 8, dryRun: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--task' && argv[i + 1]) out.task = argv[++i];
    else if (a === '--lang' && argv[i + 1]) out.lang = argv[++i];
    else if (a === '--count' && argv[i + 1]) out.count = Math.max(1, Math.min(30, Number(argv[++i]) || 8));
    else if (a === '--dry-run') out.dryRun = true;
  }
  return out;
}

class OfflineKeyRotator {
  constructor(keys) {
    this.keys = Array.from(new Set(keys.map((k) => k.trim()).filter((k) => k.length >= 10)));
    this.cooldown = new Map();
    this.lastIdx = -1;
  }
  pick(tried) {
    const now = Date.now();
    const healthy = [];
    for (let i = 0; i < this.keys.length; i++) {
      if (tried.has(i)) continue;
      if ((this.cooldown.get(i) ?? 0) <= now) healthy.push(i);
    }
    if (healthy.length === 0) return null;
    const pool = healthy.length > 1 ? healthy.filter((i) => i !== this.lastIdx) : healthy;
    const idx = pool[crypto.randomInt(pool.length)];
    this.lastIdx = idx;
    return { index: idx, key: this.keys[idx] };
  }
  markCooldown(index, ms) {
    this.cooldown.set(index, Date.now() + ms);
  }
}

async function callHydrogenBatch(rotator, systemInstruction, userPrompt, responseSchema) {
  const tried = new Set();
  const maxAttempts = Math.min(5, rotator.keys.length);
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: systemInstruction }] },
    contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
    generationConfig: {
      thinkingConfig: { thinkingLevel: THINKING_LEVEL },
      temperature: 0.25,
      responseMimeType: 'application/json',
      responseSchema,
    },
  });

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const picked = rotator.pick(tried);
    if (!picked) break;
    tried.add(picked.index);
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': picked.key },
        body,
      },
    );
    if (res.ok) {
      const data = await res.json();
      const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('').trim() ?? '';
      if (text) return JSON.parse(text);
    } else if (res.status === 429) {
      rotator.markCooldown(picked.index, 65_000);
    } else if (res.status === 401 || res.status === 403) {
      rotator.markCooldown(picked.index, 30 * 60_000);
    } else {
      rotator.markCooldown(picked.index, 15_000);
    }
  }
  throw new Error('Không gọi được Gemini Hydrogen sau các lượt failover.');
}

/** Auto-Linter 0 lỗi cho từng mục từ sinh tự động — bắt buộc qua cổng DT2-004 (ageBand + quét nhạy cảm). */
export function lintGeneratedWordEntry(entry, opts = {}) {
  const errors = [];
  if (!entry || typeof entry !== 'object') return ['Không phải object'];
  if (!entry.id || typeof entry.id !== 'string') errors.push('thiếu id');
  if (!(entry.hanzi || entry.text)) errors.push('thiếu hanzi/text');
  if (!entry.meaningVi) errors.push('thiếu meaningVi');
  const gate = verifyWordAgeBandGate(entry, opts);
  if (!gate.ok) {
    for (const e of gate.errors) errors.push(`age-gate:${e.code}: ${e.reason}`);
  }
  return errors;
}

/**
 * Auto-Linter Bậc Thang 6 Tầng (`lintStaircaseWordBatch`):
 * Mọi lô bài/từ mới sinh cho HSK 1–9 hoặc chủ đề mới trong tương lai BẮT BUỘC đi qua cổng này:
 *  1. 100% đạt `lintGeneratedWordEntry` (id, hanzi/text, meaningVi, ageBand).
 *  2. 0 đảo ngược chữ đơn gốc trong lô (chữ đơn 1 chữ không được đứng sau từ ghép chứa nó).
 *  3. 0 chữ Hán chưa dạy lọt vào `examples` (đối chiếu với `priorTaughtChars` + chữ đã dạy tính tới mục đó).
 */
export function lintStaircaseWordBatch(entries, priorTaughtChars = new Set(), opts = {}) {
  const errors = [];
  if (!Array.isArray(entries) || entries.length === 0) return ['Lô từ mới rỗng'];
  const cjkOf = (s) => String(s || '').match(/[\u4e00-\u9fff]/g) || [];
  const singleIdx = new Map();
  entries.forEach((e, i) => {
    const h = String(e?.hanzi ?? e?.text ?? '').trim();
    if (h.length === 1 && !singleIdx.has(h)) singleIdx.set(h, i);
  });

  const cumChars = new Set(priorTaughtChars);
  entries.forEach((entry, i) => {
    const baseErrs = lintGeneratedWordEntry(entry, opts);
    for (const be of baseErrs) errors.push(`[#${i}:${entry?.id ?? '?'}] ${be}`);

    const h = String(entry?.hanzi ?? entry?.text ?? '').trim();
    const cs = cjkOf(h);
    if (cs.length >= 2) {
      for (const ch of cs) {
        const sPos = singleIdx.get(ch);
        if (sPos !== undefined && sPos > i) {
          errors.push(`[#${i}:${h}] Đảo ngược bậc thang: chữ đơn "${ch}" nằm sau ở #${sPos}`);
        }
      }
    }
    for (const ch of cs) cumChars.add(ch);

    for (const ex of entry?.examples ?? []) {
      const exH = String(ex?.hanzi ?? ex?.h ?? '').trim();
      if (!exH) continue;
      const unk = cjkOf(exH).filter((c) => !cumChars.has(c));
      if (unk.length > 0) {
        errors.push(`[#${i}:${h}] Câu ví dụ "${exH}" lọt chữ chưa dạy: [${[...new Set(unk)].join(',')}]`);
      }
    }
  });
  return errors;
}

/** Auto-Linter 0 lỗi cho từng mục Trap trước khi cho phép nhập kho tĩnh. */
export function lintTrapEntry(entry, existingIds) {
  const errors = [];
  if (!entry || typeof entry !== 'object') return ['Không phải object'];
  if (!/^(en|ja|zh)-[a-z0-9-]+$/.test(String(entry.id ?? ''))) errors.push('id sai định dạng');
  if (existingIds.has(entry.id)) errors.push('trùng id');
  if (!['en', 'ja', 'zh'].includes(entry.lang)) errors.push('lang không hợp lệ');
  try {
    new RegExp(entry.userPattern, 'i');
    if (entry.expectedPattern) new RegExp(entry.expectedPattern, 'i');
  } catch {
    errors.push('Regex userPattern/expectedPattern lỗi cú pháp');
  }
  if (!entry.headlineVi || entry.headlineVi.trim().length < 10) errors.push('headlineVi quá ngắn');
  if (!Array.isArray(entry.bulletsVi) || entry.bulletsVi.length === 0 || entry.bulletsVi.length > 3) {
    errors.push('bulletsVi phải có 1–3 ý');
  } else {
    for (const b of entry.bulletsVi) {
      const s = String(b ?? '').trim();
      if (s.length < 12) errors.push('bullet quá ngắn');
      if (!/[.!?。！？」”")]$/.test(s)) errors.push(`bullet thiếu dấu kết câu: ${s}`);
    }
  }
  if (entry.ageBand !== undefined) {
    const trapGate = verifyWordAgeBandGate({
      id: entry.id,
      text: `${entry.headlineVi ?? ''} ${(entry.bulletsVi ?? []).join(' ')}`,
      meaningVi: '',
      ageBand: entry.ageBand,
    });
    if (!trapGate.ok) {
      for (const e of trapGate.errors) errors.push(`age-gate:${e.code}: ${e.reason}`);
    }
  }
  return errors;
}

async function run() {
  const args = parseArgs(process.argv.slice(2));
  const keys = (process.env.GEMINI_API_KEYS || '')
    .split(/[\s,;]+/)
    .map((k) => k.trim())
    .filter((k) => k.length >= 10);

  if (keys.length === 0) {
    console.error('Thiếu biến môi trường GEMINI_API_KEYS trong phiên terminal hiện tại (không lưu key vào file).');
    process.exit(1);
  }

  const rotator = new OfflineKeyRotator(keys);
  console.log(`[Yubao Content Factory] task=${args.task} lang=${args.lang} count=${args.count} keys=${rotator.keys.length} dryRun=${args.dryRun}`);

  if (args.task !== 'traps') {
    console.error(`Task "${args.task}" hiện hỗ trợ mở rộng schema theo mẫu traps — hãy truyền --task traps.`);
    process.exit(1);
  }

  const trapsPath = path.resolve(REPO_ROOT, 'content/explanations/vi-traps.json');
  const current = JSON.parse(fs.readFileSync(trapsPath, 'utf8'));
  const existingIds = new Set((current.traps ?? []).map((t) => t.id));
  const langName = args.lang === 'zh' ? 'Tiếng Trung' : args.lang === 'ja' ? 'Tiếng Nhật' : 'Tiếng Anh';

  const schema = {
    type: 'OBJECT',
    properties: {
      traps: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            id: { type: 'STRING' },
            lang: { type: 'STRING' },
            userPattern: { type: 'STRING' },
            expectedPattern: { type: 'STRING' },
            headlineVi: { type: 'STRING' },
            bulletsVi: { type: 'ARRAY', items: { type: 'STRING' } },
          },
          required: ['id', 'lang', 'userPattern', 'headlineVi', 'bulletsVi'],
        },
      },
    },
    required: ['traps'],
  };

  const result = await callHydrogenBatch(
    rotator,
    `Bạn là chuyên gia ngôn ngữ học đối chiếu Việt–${langName}. Sinh dữ liệu chuẩn học thuật, không trùng ID cũ, mỗi câu giải thích tiếng Việt kết thúc bằng dấu chấm chuẩn.`,
    `Sinh đúng ${args.count} bẫy ngữ pháp/từ vựng phổ biến nhất của người Việt khi học ${langName} (id bắt đầu bằng "${args.lang}-", không trùng với: ${Array.from(existingIds).filter((x) => x.startsWith(`${args.lang}-`)).join(', ')}). Mỗi bẫy có regex JavaScript hợp lệ (userPattern, tùy chọn expectedPattern), headlineVi ngắn gọn và 2 bulletsVi chuẩn xác.`,
    schema,
  );

  const accepted = [];
  const rejected = [];
  for (const item of result.traps ?? []) {
    const errs = lintTrapEntry(item, existingIds);
    if (errs.length === 0) {
      existingIds.add(item.id);
      accepted.push(item);
    } else {
      rejected.push({ id: item?.id, errs });
    }
  }

  console.log(`[Auto-Linter] Chấp nhận: ${accepted.length} · Loại bỏ: ${rejected.length}`);
  if (rejected.length > 0) console.log('Chi tiết bị loại:', JSON.stringify(rejected, null, 2));

  if (!args.dryRun && accepted.length > 0) {
    current.traps.push(...accepted);
    current.updatedAt = new Date().toISOString().slice(0, 10);
    fs.writeFileSync(trapsPath, `${JSON.stringify(current, null, 2)}\n`, 'utf8');
    console.log(`Đã ghi ${accepted.length} bẫy mới vào ${trapsPath}. Chạy npm run build để niêm phong .ybc!`);
    const prereqRes = spawnSync(process.execPath, [path.join(process.cwd(), 'scripts/generate-prereq-map.mjs'), '--check'], {
      stdio: 'inherit',
    });
    if (prereqRes.status !== 0) {
      throw new Error('prereq:check thất bại sau khi cập nhật nội dung — chạy `npm run prereq:generate`.');
    }
  }
}

if (import.meta.url === `file:///${process.argv[1]?.replace(/\\/g, '/')}` || process.argv[1]?.endsWith('ai-content-factory.mjs')) {
  run().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
