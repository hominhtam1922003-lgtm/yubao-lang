/**
 * Xuất danh sách toàn bộ từ vựng 3 ngôn ngữ (ZH · EN · JA) kèm nghĩa tiếng Việt hiện tại
 * và toàn bộ câu ví dụ để làm nguyên liệu cho VÒNG KIỂM NỘI DUNG (Gaia đối chiếu nghĩa/ngữ cảnh theo mẫu).
 *
 * Chỉ xuất nguyên liệu trung thực từ dữ kiện hiện có trong `content/` — không tự kết luận.
 *
 * Chạy: node scripts/export-trilingual-vocab-inventory.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'docs', 'audit', 'vong-kiem-noi-dung');

function escMd(s) {
  return String(s ?? '')
    .replace(/\r?\n/g, ' ')
    .replace(/\|/g, '\\|')
    .trim();
}

function escTsv(s) {
  return String(s ?? '')
    .replace(/\r?\n/g, ' ')
    .replace(/\t/g, ' ')
    .trim();
}

function readWordList(relPath) {
  const abs = path.join(ROOT, relPath);
  const raw = JSON.parse(fs.readFileSync(abs, 'utf8'));
  return Array.isArray(raw) ? raw : raw.words || [];
}

function formatExamplesMd(examples, lang) {
  if (!examples || examples.length === 0) return '*(không có ví dụ)*';
  return examples
    .map((ex, idx) => {
      const prefix = examples.length > 1 ? `${idx + 1}) ` : '';
      if (lang === 'ZH') {
        const parts = [escMd(ex.hanzi)];
        if (ex.pinyin) parts.push(`_${escMd(ex.pinyin)}_`);
        if (ex.vi) parts.push(`→ ${escMd(ex.vi)}`);
        return `${prefix}${parts.join(' · ')}`;
      }
      if (lang === 'JA') {
        const parts = [escMd(ex.target)];
        if (ex.reading) parts.push(`(${escMd(ex.reading)})`);
        if (ex.vi) parts.push(`→ ${escMd(ex.vi)}`);
        return `${prefix}${parts.join(' · ')}`;
      }
      const parts = [escMd(ex.target)];
      if (ex.vi) parts.push(`→ ${escMd(ex.vi)}`);
      return `${prefix}${parts.join(' · ')}`;
    })
    .join('<br>');
}

function collectAll() {
  const tsvRows = [];
  const counts = {
    ZH: { total: 0, bySection: [] },
    EN: { total: 0, bySection: [] },
    JA: { total: 0, bySection: [] },
  };

  // ==================== 1. ZH (main S1-4 + bct S1-4 + nang-cao S1-4) ====================
  const zhSources = [
    { track: 'chinh', stage: 'stage-1', label: 'Chính — Chặng 1', file: 'content/stage-1/words.json' },
    { track: 'chinh', stage: 'stage-2', label: 'Chính — Chặng 2', file: 'content/stage-2/words.json' },
    { track: 'chinh', stage: 'stage-3', label: 'Chính — Chặng 3', file: 'content/stage-3/words.json' },
    { track: 'chinh', stage: 'stage-4', label: 'Chính — Chặng 4', file: 'content/stage-4/words.json' },
    { track: 'bct', stage: 'stage-1', label: 'BCT — Chặng 1', file: 'content/tracks/bct/stage-1/words.json' },
    { track: 'bct', stage: 'stage-2', label: 'BCT — Chặng 2', file: 'content/tracks/bct/stage-2/words.json' },
    { track: 'bct', stage: 'stage-3', label: 'BCT — Chặng 3', file: 'content/tracks/bct/stage-3/words.json' },
    { track: 'bct', stage: 'stage-4', label: 'BCT — Chặng 4', file: 'content/tracks/bct/stage-4/words.json' },
    { track: 'nang-cao', stage: 'stage-1', label: 'Nâng cao — Chặng 1', file: 'content/tracks/nang-cao/stage-1/words.json' },
    { track: 'nang-cao', stage: 'stage-2', label: 'Nâng cao — Chặng 2', file: 'content/tracks/nang-cao/stage-2/words.json' },
    { track: 'nang-cao', stage: 'stage-3', label: 'Nâng cao — Chặng 3', file: 'content/tracks/nang-cao/stage-3/words.json' },
    { track: 'nang-cao', stage: 'stage-4', label: 'Nâng cao — Chặng 4', file: 'content/tracks/nang-cao/stage-4/words.json' },
  ];

  const zhMd = [
    '# DANH SÁCH TỪ VỰNG TIẾNG TRUNG (ZH) — NGUYÊN LIỆU VÒNG KIỂM NỘI DUNG',
    '',
    '> Xuất trực tiếp từ `content/**/words.json` (chặng chính 1–4 + track `bct` + track `nang-cao`). Chỉ dựng danh sách trung thực phục vụ Gaia đối chiếu nghĩa/ngữ cảnh theo mẫu — chưa tự kết luận.',
    '',
  ];

  for (const src of zhSources) {
    const list = readWordList(src.file);
    counts.ZH.total += list.length;
    counts.ZH.bySection.push({ label: src.label, file: src.file, count: list.length });
    zhMd.push(`## ${src.label} (${list.length} từ · \`${src.file}\`)`, '');
    zhMd.push('| STT | ID | Chủ đề | Chữ Hán | Pinyin | Nghĩa tiếng Việt hiện tại | Câu ví dụ hiện tại |');
    zhMd.push('|---:|---|---|---|---|---|---|');
    list.forEach((w, i) => {
      const exList = Array.isArray(w.examples) ? w.examples : [];
      const topicStr = w.topicId != null ? `T${w.topicId}` : '-';
      zhMd.push(
        `| ${i + 1} | \`${escMd(w.id)}\` | ${topicStr} | ${escMd(w.hanzi)} | ${escMd(w.pinyin)} | ${escMd(w.meaningVi)} | ${formatExamplesMd(exList, 'ZH')} |`,
      );
      tsvRows.push([
        'ZH',
        src.track,
        src.stage,
        topicStr,
        escTsv(w.id),
        escTsv(w.hanzi),
        escTsv(w.pinyin),
        '',
        escTsv(w.partOfSpeech || ''),
        escTsv(w.meaningVi),
        escTsv(exList.map((e) => e.hanzi).join(' || ')),
        escTsv(exList.map((e) => e.pinyin || '').join(' || ')),
        escTsv(exList.map((e) => e.vi || '').join(' || ')),
        src.file,
      ]);
    });
    zhMd.push('');
  }

  // ==================== 2. EN (stage 1-4) ====================
  const enSources = [1, 2, 3, 4].map((s) => ({
    track: 'chinh',
    stage: `stage-${s}`,
    label: `Tiếng Anh — Chặng ${s}`,
    file: `content/en/stage-${s}/words.json`,
  }));

  const enMd = [
    '# DANH SÁCH TỪ VỰNG TIẾNG ANH (EN) — NGUYÊN LIỆU VÒNG KIỂM NỘI DUNG',
    '',
    '> Xuất trực tiếp từ `content/en/stage-{1..4}/words.json`. Chỉ dựng danh sách trung thực phục vụ Gaia đối chiếu nghĩa/ngữ cảnh theo mẫu — chưa tự kết luận.',
    '',
  ];

  for (const src of enSources) {
    const list = readWordList(src.file);
    counts.EN.total += list.length;
    counts.EN.bySection.push({ label: src.label, file: src.file, count: list.length });
    enMd.push(`## ${src.label} (${list.length} từ · \`${src.file}\`)`, '');
    enMd.push('| STT | ID | Unit | Từ / Cụm từ | IPA | Từ loại | Nghĩa tiếng Việt hiện tại | Câu ví dụ hiện tại |');
    enMd.push('|---:|---|---|---|---|---|---|---|');
    list.forEach((w, i) => {
      const exList = Array.isArray(w.examples) && w.examples.length ? w.examples : w.example ? [w.example] : [];
      const unitStr = w.unitId != null ? `U${w.unitId}` : '-';
      enMd.push(
        `| ${i + 1} | \`${escMd(w.id)}\` | ${unitStr} | ${escMd(w.text)} | ${escMd(w.phonetic)} | ${escMd(w.pos || '')} | ${escMd(w.meaningVi)} | ${formatExamplesMd(exList, 'EN')} |`,
      );
      tsvRows.push([
        'EN',
        src.track,
        src.stage,
        unitStr,
        escTsv(w.id),
        escTsv(w.text),
        '',
        escTsv(w.phonetic),
        escTsv(w.pos || ''),
        escTsv(w.meaningVi),
        escTsv(exList.map((e) => e.target || '').join(' || ')),
        '',
        escTsv(exList.map((e) => e.vi || '').join(' || ')),
        src.file,
      ]);
    });
    enMd.push('');
  }

  // ==================== 3. JA (stage 1-4) ====================
  const jaSources = [1, 2, 3, 4].map((s) => ({
    track: 'chinh',
    stage: `stage-${s}`,
    label: `Tiếng Nhật — Chặng ${s}`,
    file: `content/ja/stage-${s}/words.json`,
  }));

  const jaMd = [
    '# DANH SÁCH TỪ VỰNG TIẾNG NHẬT (JA) — NGUYÊN LIỆU VÒNG KIỂM NỘI DUNG',
    '',
    '> Xuất trực tiếp từ `content/ja/stage-{1..4}/words.json`. Chỉ dựng danh sách trung thực phục vụ Gaia đối chiếu nghĩa/ngữ cảnh theo mẫu — chưa tự kết luận.',
    '',
  ];

  for (const src of jaSources) {
    const list = readWordList(src.file);
    counts.JA.total += list.length;
    counts.JA.bySection.push({ label: src.label, file: src.file, count: list.length });
    jaMd.push(`## ${src.label} (${list.length} từ · \`${src.file}\`)`, '');
    jaMd.push('| STT | ID | Unit | Từ | Kana (Furigana) | Romaji | Nghĩa tiếng Việt hiện tại | Câu ví dụ hiện tại |');
    jaMd.push('|---:|---|---|---|---|---|---|---|');
    list.forEach((w, i) => {
      const exList = Array.isArray(w.examples) && w.examples.length ? w.examples : w.example ? [w.example] : [];
      const unitStr = w.unitId != null ? `U${w.unitId}` : '-';
      jaMd.push(
        `| ${i + 1} | \`${escMd(w.id)}\` | ${unitStr} | ${escMd(w.text)} | ${escMd(w.reading)} | ${escMd(w.phonetic)} | ${escMd(w.meaningVi)} | ${formatExamplesMd(exList, 'JA')} |`,
      );
      tsvRows.push([
        'JA',
        src.track,
        src.stage,
        unitStr,
        escTsv(w.id),
        escTsv(w.text),
        escTsv(w.reading),
        escTsv(w.phonetic),
        '',
        escTsv(w.meaningVi),
        escTsv(exList.map((e) => e.target || '').join(' || ')),
        escTsv(exList.map((e) => e.reading || '').join(' || ')),
        escTsv(exList.map((e) => e.vi || '').join(' || ')),
        src.file,
      ]);
    });
    jaMd.push('');
  }

  // ==================== 4. Write all outputs ====================
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUT_DIR, 'tu-vung-zh.md'), zhMd.join('\n') + '\n', 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, 'tu-vung-en.md'), enMd.join('\n') + '\n', 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, 'tu-vung-ja.md'), jaMd.join('\n') + '\n', 'utf8');

  const tsvHeader = [
    'lang', 'track', 'stage', 'groupId', 'id', 'word', 'reading', 'phonetic',
    'pos', 'meaningVi', 'exampleTarget', 'exampleReading', 'exampleVi', 'sourceFile',
  ].join('\t');
  fs.writeFileSync(
    path.join(OUT_DIR, 'tu-vung-3-ngon-ngu.tsv'),
    [tsvHeader, ...tsvRows.map((r) => r.join('\t'))].join('\n') + '\n',
    'utf8',
  );

  const grandTotal = counts.ZH.total + counts.EN.total + counts.JA.total;
  const readme = [
    '# NGUYÊN LIỆU VÒNG KIỂM NỘI DUNG — TOÀN BỘ TỪ VỰNG 3 NGÔN NGỮ (ZH · EN · JA)',
    '',
    '- **Nguồn trích xuất:** 100% từ dữ kiện hiện có trong `content/` qua script tái lập `scripts/export-trilingual-vocab-inventory.mjs`.',
    '- **Nguyên tắc:** Chỉ xuất nguyên liệu trung thực (từ, cách đọc, nghĩa tiếng Việt hiện tại, toàn bộ câu ví dụ + bản dịch VI) để Gaia rà & đối chiếu nghĩa/ngữ cảnh theo mẫu — **chưa tự kết luận**.',
    `- **Tổng số mục từ xuất:** **${grandTotal.toLocaleString('en-US')} mục** (ZH: **${counts.ZH.total.toLocaleString('en-US')}** · EN: **${counts.EN.total.toLocaleString('en-US')}** · JA: **${counts.JA.total.toLocaleString('en-US')}**).`,
    '',
    '## Danh mục tệp đọc-rà',
    '',
    '| Tệp | Phạm vi | Số mục từ | Định dạng |',
    '|---|---|---:|---|',
    `| [tu-vung-zh.md](tu-vung-zh.md) | Tiếng Trung (Chặng chính 1–4 + \`bct\` 1–4 + \`nang-cao\` 1–4) | **${counts.ZH.total}** | Bảng Markdown đọc-rà trực tiếp |`,
    `| [tu-vung-en.md](tu-vung-en.md) | Tiếng Anh (Chặng 1–4) | **${counts.EN.total}** | Bảng Markdown đọc-rà trực tiếp |`,
    `| [tu-vung-ja.md](tu-vung-ja.md) | Tiếng Nhật (Chặng 1–4) | **${counts.JA.total}** | Bảng Markdown đọc-rà trực tiếp |`,
    `| [tu-vung-3-ngon-ngu.tsv](tu-vung-3-ngon-ngu.tsv) | Gộp toàn bộ 3 ngôn ngữ (14 cột UTF-8 TSV) | **${grandTotal}** | Bảng TSV cho lọc / bốc mẫu ngẫu nhiên |`,
    '',
    '## Thống kê chi tiết theo ngôn ngữ × chặng',
    '',
    '| Ngôn ngữ | Nhóm / Chặng | Số mục từ | Tệp nguồn |',
    '|---|---|---:|---|',
    ...counts.ZH.bySection.map((s) => `| ZH | ${s.label} | ${s.count} | \`${s.file}\` |`),
    ...counts.EN.bySection.map((s) => `| EN | ${s.label} | ${s.count} | \`${s.file}\` |`),
    ...counts.JA.bySection.map((s) => `| JA | ${s.label} | ${s.count} | \`${s.file}\` |`),
    '',
    '## Lệnh tái lập',
    '```bash',
    'node scripts/export-trilingual-vocab-inventory.mjs',
    '```',
    '',
  ].join('\n');
  fs.writeFileSync(path.join(OUT_DIR, 'README.md'), readme, 'utf8');

  console.log(JSON.stringify({ grandTotal, zh: counts.ZH.total, en: counts.EN.total, ja: counts.JA.total }, null, 2));
}

collectAll();
