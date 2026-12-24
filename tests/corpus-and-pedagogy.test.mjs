import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const CORPUS_PATH = path.resolve(process.cwd(), 'public/data/zh-world-compiled.json');
const corpus = JSON.parse(fs.readFileSync(CORPUS_PATH, 'utf8'));
const CJK_RE = /[\u4e00-\u9fff]/g;
const extractCjk = (s) => String(s || '').match(CJK_RE) ?? [];

test('Corpus closure: 100% of characters in Tier 2-4 words exist as Tier 1 single atoms (0.00% leak)', () => {
  const tier1Set = new Set(
    Object.entries(corpus.atoms)
      .filter(([, a]) => a.t === 1)
      .map(([id]) => id),
  );
  assert.ok(tier1Set.size >= 3000, `Expected >= 3000 single atoms, got ${tier1Set.size}`);

  let leakCount = 0;
  for (const [id, atom] of Object.entries(corpus.atoms)) {
    if (atom.t >= 2) {
      for (const ch of extractCjk(id)) {
        if (!tier1Set.has(ch)) leakCount++;
      }
    }
  }
  assert.equal(leakCount, 0, 'Detected untaught component characters in compound words');
});

test('Ring-wave prerequisite order: every Tier 2+ character is taught in Tier 1 of the same or earlier ring', () => {
  const taughtRing = new Map();
  for (const l of corpus.lessons) {
    if (l.t === 1) {
      for (const w of l.w) {
        if (!taughtRing.has(w)) taughtRing.set(w, l.r);
      }
    }
  }
  for (const l of corpus.lessons) {
    if (l.t >= 2) {
      for (const w of l.w) {
        for (const ch of extractCjk(w)) {
          const r = taughtRing.get(ch);
          assert.ok(r !== undefined && r <= l.r, `Char ${ch} in ${w} (R${l.r}) not taught in <= R${l.r}`);
        }
      }
    }
  }
});

test('16 HSK 3.0 themes exist, cover every atom, and include Vietnam-Chinese cultural set', () => {
  assert.equal(corpus.themes.length, 16);
  const vn = corpus.themes.find((t) => t.id === 'vietnam');
  assert.ok(vn && vn.wordCount >= 18, 'Vietnam theme must have >= 18 terms');
  for (const [id, atom] of Object.entries(corpus.atoms)) {
    assert.ok(Array.isArray(atom.th) && atom.th.length >= 1, `Atom ${id} missing theme tags`);
    assert.ok(atom.p && atom.v, `Atom ${id} missing pinyin or Vietnamese gloss`);
  }
});

test('Zero-leak quiz option distribution has no answer-position bias across 100 lessons', () => {
  const hashSeed = (str) => {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  };
  const shuffle = (arr, seedStr) => {
    const out = [...arr];
    let s = hashSeed(seedStr) || 1;
    for (let i = out.length - 1; i > 0; i--) {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      const r = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      const j = Math.floor(r * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };

  const slotCounts = [0, 0, 0, 0];
  for (const l of corpus.lessons.slice(10, 110)) {
    l.w.forEach((id, idx) => {
      const opts = shuffle(
        [
          { v: id, ok: true },
          { v: 'd1', ok: false },
          { v: 'd2', ok: false },
          { v: 'd3', ok: false },
        ],
        `${l.id}:hz:${idx}:${id}`,
      );
      slotCounts[opts.findIndex((o) => o.ok)]++;
    });
  }
  const total = slotCounts.reduce((a, b) => a + b, 0);
  for (let i = 0; i < 4; i++) {
    const ratio = slotCounts[i] / total;
    assert.ok(ratio >= 0.16 && ratio <= 0.34, `Slot ${i} biased: ${(ratio * 100).toFixed(1)}%`);
  }
});

test('Modern everyday Chinese essentials and Vietnamese cultural words are present', () => {
  const mustHave = ['喝水', '多少钱', '扫码', '奶茶', '火锅', '微辣', '半糖', '河粉', '越南语', '下龙湾', '奥黛', '算法'];
  for (const w of mustHave) {
    assert.ok(corpus.atoms[w], `Missing essential word: ${w}`);
  }
});

test('Zero half-truncated compound Hán-Việt readings and zero truncated Vietnamese meanings', () => {
  const truncatedMeaningRe =
    /;\s*(?:cũng đọc là|hoặc đọc là|cũng viết là|cũng gọi là|biến thể của|xem thêm|viết tắt của)\s*$/i;
  let badHvCount = 0;
  let missingHvCount = 0;
  let truncMeaningCount = 0;
  for (const [id, atom] of Object.entries(corpus.atoms)) {
    const cjk = id.match(/[\u4e00-\u9fff]/g) ?? [];
    if (!atom.hv) {
      missingHvCount++;
    } else if (cjk.length > 0 && atom.hv.trim().split(/\s+/).length !== cjk.length) {
      badHvCount++;
    }
    if (truncatedMeaningRe.test(atom.v || '')) {
      truncMeaningCount++;
    }
  }
  assert.equal(badHvCount, 0, `Found ${badHvCount} half-truncated compound Hán-Việt entries`);
  assert.equal(missingHvCount, 0, `Found ${missingHvCount} atoms missing Hán-Việt`);
  assert.equal(truncMeaningCount, 0, `Found ${truncMeaningCount} truncated Vietnamese meanings`);
  assert.equal(corpus.atoms['压力'].hv, 'Áp Lực');
  assert.equal(corpus.atoms['无法'].hv, 'Vô Pháp');
  assert.equal(corpus.atoms['父亲'].hv, 'Phụ Thân');
  assert.equal(corpus.atoms['父亲'].v, 'cha');
  assert.equal(corpus.atoms['技术'].hv, 'Kỹ Thuật');
});

test('Pictograph-First beginner ladder starts with 1-3 stroke concrete characters and visual mnemonics', () => {
  assert.deepEqual(corpus.lessons[0].w, ['一', '二', '三']);
  assert.deepEqual(corpus.lessons[1].w, ['人', '大', '小']);
  assert.deepEqual(corpus.lessons[2].w, ['日', '月', '山']);
  assert.deepEqual(corpus.lessons[3].w, ['水', '火', '木']);
  assert.deepEqual(corpus.lessons[4].w, ['女', '子', '好']);
  for (const l of corpus.lessons.slice(0, 9)) {
    for (const ch of l.w) {
      assert.ok(corpus.atoms[ch]?.mn && corpus.atoms[ch].mn.length >= 15, `Missing visual mnemonic for starter char: ${ch}`);
    }
  }
  assert.ok(Object.keys(corpus.radMeanings || {}).length >= 200, 'Expected >= 200 Vietnamese radical meanings');
});

test('100% Ring 1 Tier 1 mnemonics, core greetings in Ring 1, zero CC-CEDICT globs & zero Yubao leftovers', () => {
  const r1t1MissingMn = Object.entries(corpus.atoms)
    .filter(([, a]) => a.r === 1 && a.t === 1 && !a.mn)
    .map(([id]) => id);
  assert.deepEqual(r1t1MissingMn, [], `Ring 1 Tier 1 atoms missing mnemonics: ${r1t1MissingMn.join(',')}`);

  for (const w of ['你好', '早上好', '越南', '晚安', '咖啡', '手机', '一杯水', '加油']) {
    assert.equal(corpus.atoms[w]?.r, 1, `Expected core beginner word ${w} in Ring 1`);
  }

  const r1MissingEx = Object.entries(corpus.atoms)
    .filter(([, a]) => a.r === 1 && !(a.ex && a.ex[0]))
    .map(([id]) => id);
  assert.deepEqual(r1MissingEx, [], `Ring 1 atoms missing example sentences: ${r1MissingEx.join(',')}`);

  for (const [id, atom] of Object.entries(corpus.atoms)) {
    assert.ok(
      !/\(LT:|hình thức kết hợp|dạng kết hợp|CL:/i.test(atom.v || ''),
      `Raw CC-CEDICT metadata leaked in ${id}: ${atom.v}`,
    );
    if (atom.ex) {
      assert.ok(
        !/玉宝|Yubao|Yù bǎo/i.test(atom.ex.join(' ')),
        `Leftover third-party name in example of ${id}: ${atom.ex.join(' ')}`,
      );
    }
  }
});
