#!/usr/bin/env node
/**
 * Cổng cứng Giáo trình & Đọc/Nghe hiểu theo topic 1..k / unit 1..k tích luỹ (Đợt 10 · 12/12/2026):
 *   - Quét đủ 5 nhánh: ZH Core (32 đọc + 57 Radio), ZH BCT (32 đọc + 57 Radio),
 *     ZH Nâng cao (32 đọc + 57 Radio), EN (16 truyện + 16 Radio), JA (16 truyện + 16 Radio).
 *   - Ngưỡng chuẩn nghiên cứu:
 *       + Đọc hiểu: >= 98% từ chạy thuộc vốn đã dạy (topic 1..k) hoặc chú thích trong bài (tối đa <= 5 từ mới).
 *       + Nghe hiểu (Radio): >= 95% từ chạy thuộc vốn đã dạy (topic 1..k) hoặc chú thích (tối đa <= 5 từ mới).
 *       + 0 từ chưa dạy không có chú thích tại chỗ; 0 nhãn "ngoài phạm vi đã học" trên giao diện làm bài.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const ZH_PROPER_NOUNS = new Set([
  '玉宝', '小玲', '小明', '小红', '小华', '小美', '小王', '小李', '小安', '小秋', '阿秋', '大明',
  '王老师', '张老师', '李老师', '玲', '明', '秋', '安',
  '大卫', '玛丽', '安娜',
  '中国', '北京', '上海', '广州', '成都', '四川', '长安', '西湖', '越南', '河内', '胡志明',
]);

const EN_BASE = new Set([
  'i', 'you', 'he', 'she', 'it', 'we', 'they', 'me', 'him', 'her', 'us', 'them',
  'my', 'your', 'his', 'its', 'our', 'their', 'a', 'an', 'the', 'this', 'that', 'these', 'those',
  'am', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'do', 'does', 'did', 'have', 'has', 'had', 'will', 'would', 'can', 'could', 'should', 'may', 'might', 'must',
  'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'from', 'as', 'into', 'about', 'like',
  'after', 'before', 'over', 'under', 'between', 'out', 'up', 'down', 'off',
  'and', 'or', 'but', 'so', 'if', 'because', 'when', 'while', 'than', 'then', 'also', 'too',
  'very', 'just', 'only', 'not', 'no', 'yes', 'oh', 'well', 'ok', 'okay', 'hi', 'hello', 'please', 'thanks', 'thank',
  'what', 'where', 'who', 'why', 'how', 'which', 'whose', 'there', 'here', 'now', 'today',
  'all', 'some', 'any', 'many', 'much', 'more', 'most',
  'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'mr', 'ms', 'mrs', 'dr', 'pm', 'am', 'uk', 'us',
  'vietnam', 'hanoi', 'london', 'tokyo', 'minh', 'lan', 'anna', 'tom', 'sarah', 'david',
  'alex', 'emma', 'ben', 'lisa', 'john', 'mary', 'kate', 'mike', 'sam', 'paul', 'amy', 'linh', 'oxford',
]);

const JA_COMMON_KANA_AND_PARTICLES = new Set([
  'は', 'が', 'を', 'に', 'で', 'へ', 'と', 'も', 'の', 'か', 'よ', 'ね', 'や',
  'から', 'まで', 'より', 'けど', 'でも', 'そして', 'それ', 'これ', 'あれ',
  'ここ', 'そこ', 'あそこ', 'はい', 'いいえ', 'です', 'ます', 'でした', 'ました',
  'ません', 'ませんでした', 'さん', 'ちゃん', 'くん', 'たち', 'こと', 'もの', 'とき',
  'わたし', '私', 'ぼく', 'あなた', 'みんな',
  'ミン', 'さくら', 'たなか', 'やまだ', 'すずき', 'ベトナム', 'にほん', '日本', 'とうきょう', '東京',
  'おおさか', 'きょうと', 'はこね', '箱根',
]);

function readJson(absPath) {
  return JSON.parse(fs.readFileSync(absPath, 'utf8'));
}

function isHan(ch) {
  return /[\u4e00-\u9fff]/.test(ch);
}

function cleanHan(raw) {
  return String(raw || '').replace(/[^\u4e00-\u9fff]/g, '');
}

function enTokens(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/['’]s\b/g, '')
    .replace(/n['’]t\b/g, '')
    .replace(/['’](?:m|re|ve|ll|d)\b/g, '')
    .match(/[a-z]+/g) || [];
}

const EN_IRREG = { saw: 'see', gave: 'give', sent: 'send', understood: 'understand', went: 'go', got: 'get', took: 'take', made: 'make', came: 'come', found: 'find', told: 'tell', felt: 'feel', built: 'build', spoke: 'speak', bought: 'buy', ate: 'eat', drank: 'drink', met: 'meet', sat: 'sit', lost: 'lose', grew: 'grow', knew: 'know', thought: 'think' };
function isEnCovered(tok, vocab, glossary) {
  return (
    (EN_IRREG[tok] && (vocab.has(EN_IRREG[tok]) || glossary.has(EN_IRREG[tok]))) ||
    vocab.has(tok) ||
    glossary.has(tok) ||
    (tok.endsWith('s') && vocab.has(tok.slice(0, -1))) ||
    (tok.endsWith('es') && vocab.has(tok.slice(0, -2))) ||
    (tok.endsWith('ies') && vocab.has(`${tok.slice(0, -3)}y`)) ||
    (tok.endsWith('ed') && (vocab.has(tok.slice(0, -2)) || vocab.has(tok.slice(0, -1)))) ||
    (tok.endsWith('ing') && (vocab.has(tok.slice(0, -3)) || vocab.has(`${tok.slice(0, -3)}e`))) ||
    (tok.endsWith('ly') && vocab.has(tok.slice(0, -2))) ||
    (tok.endsWith('er') && (vocab.has(tok.slice(0, -2)) || vocab.has(tok.slice(0, -1))))
  );
}

function extractReadingCoverageGlossaries(root) {
  const src = fs.readFileSync(path.join(root, 'src/services/readingCoverage.ts'), 'utf8');
  const zhGloss = new Set();
  const zhBlock = src.match(/export const ZH_READING_GLOSSARY[\s\S]*?=\s*\{([\s\S]*?)\r?\n\};/);
  if (zhBlock) {
    for (const m of zhBlock[1].matchAll(/^\s*(['"]?)([\u4e00-\u9fff]+)\1\s*:/gm)) {
      zhGloss.add(m[2]);
    }
  }
  const enGloss = new Set();
  const enBlock = src.match(/export const EN_STORY_RADIO_GLOSSARY[\s\S]*?=\s*\{([\s\S]*?)\r?\n\};/);
  if (enBlock) {
    for (const m of enBlock[1].matchAll(/^\s*(['"]?)([a-zA-Z]+)\1\s*:/gm)) {
      enGloss.add(m[2].toLowerCase());
    }
  }
  const jaGloss = new Set();
  const jaBlock = src.match(/export const JA_STORY_RADIO_GLOSSARY[\s\S]*?=\s*\{([\s\S]*?)\r?\n\};/);
  if (jaBlock) {
    for (const m of jaBlock[1].matchAll(/^\s*(['"]?)([^\s:'"]+)\1\s*:/gm)) {
      jaGloss.add(m[2]);
    }
  }
  return { zhGloss, enGloss, jaGloss };
}

function parseTsStringField(block, key) {
  const m = block.match(new RegExp(`\\b${key}:\\s*(?:'([^'\\\\\\r\\n]*(?:\\\\.[^'\\\\\\r\\n]*)*)'|"([^"\\\\\\r\\n]*(?:\\\\.[^"\\\\\\r\\n]*)*)")`));
  if (!m) return '';
  return (m[1] ?? m[2] ?? '').replace(/\\'/g, "'").replace(/\\"/g, '"');
}

function extractCourseUnitsBasic(tsSource, tupleFnName) {
  const units = [];
  const headerRe = /\{\s*id:\s*(\d+),\s*stage:\s*(\d+)/g;
  const matches = [...tsSource.matchAll(headerRe)];
  for (let i = 0; i < matches.length; i++) {
    const start = matches[i].index;
    const end = i + 1 < matches.length ? matches[i + 1].index : tsSource.length;
    const block = tsSource.slice(start, end);
    const id = Number(matches[i][1]);
    const stage = Number(matches[i][2]);
    const words = [];
    const fnCall = block.match(new RegExp(`${tupleFnName}\\(\\s*\\d+\\s*,\\s*\\[([\\s\\S]*?)\\]\\s*\\)`));
    if (fnCall) {
      for (const row of fnCall[1].matchAll(/\[\s*'([^']+)'(?:\s*,\s*'([^']*)')?/g)) {
        words.push({ text: row[1], reading: row[2] || '' });
      }
    }
    const patternTargets = [...block.matchAll(/exampleTarget:\s*'([^']+)'/g)].map((m) => m[1]);
    const storyMatch = block.match(/story:\s*\{([\s\S]*?)\n\s*\},\s*\n\s*radio:/);
    const radioMatch = block.match(/radio:\s*\{([\s\S]*?)\n\s*\},?\s*(?:\n\s*\}|\n\s*\/\/|$)/);
    const storyLines = storyMatch
      ? [...storyMatch[1].matchAll(/target:\s*'([^']+)'/g)].map((m) => m[1])
      : [];
    const radioTracks = radioMatch
      ? [...radioMatch[1].matchAll(/target:\s*'([^']+)'/g)].map((m) => m[1])
      : [];
    units.push({ id, stage, words, patternTargets, storyLines, radioTracks });
  }
  return units;
}

export function checkCurriculumCoverage({ root = DEFAULT_ROOT } = {}) {
  const { zhGloss, enGloss, jaGloss } = extractReadingCoverageGlossaries(root);
  const errors = [];
  const summary = {
    zhCoreReadings: { checked: 0, passed: 0 },
    zhCoreRadio: { checked: 0, passed: 0 },
    zhBctReadings: { checked: 0, passed: 0 },
    zhBctRadio: { checked: 0, passed: 0 },
    zhNcReadings: { checked: 0, passed: 0 },
    zhNcRadio: { checked: 0, passed: 0 },
    enUnits: { checked: 0, passed: 0 },
    jaUnits: { checked: 0, passed: 0 },
  };

  // 1. ZH Core, BCT, Nâng cao
  const coreWordsByStage = {};
  for (let s = 1; s <= 4; s++) {
    coreWordsByStage[s] = readJson(path.join(root, `content/stage-${s}/words.json`));
  }

  for (const track of ['core', 'bct', 'nang-cao']) {
    const base = track === 'core' ? 'content' : `content/tracks/${track}`;
    const rKey = track === 'core' ? 'zhCoreReadings' : track === 'bct' ? 'zhBctReadings' : 'zhNcReadings';
    const radKey = track === 'core' ? 'zhCoreRadio' : track === 'bct' ? 'zhBctRadio' : 'zhNcRadio';

    const trackWordsByStage = {};
    if (track !== 'core') {
      for (let s = 1; s <= 4; s++) {
        trackWordsByStage[s] = readJson(path.join(root, `${base}/stage-${s}/words.json`));
      }
    }

    const buildTaughtZh = (stage, topicId) => {
      const taughtWords = new Set(ZH_PROPER_NOUNS);
      const taughtChars = new Set();
      for (const p of ZH_PROPER_NOUNS) for (const ch of p) if (isHan(ch)) taughtChars.add(ch);
      for (let s = 1; s <= stage; s++) {
        for (const w of coreWordsByStage[s]) {
          const ok = track !== 'core' || s < stage || (w.topicId || 0) <= topicId;
          if (ok) {
            taughtWords.add(cleanHan(w.hanzi));
            for (const ch of cleanHan(w.hanzi)) taughtChars.add(ch);
          }
        }
        if (track !== 'core') {
          for (const w of trackWordsByStage[s]) {
            const ok = s < stage || (w.topicId || 0) <= topicId;
            if (ok) {
              taughtWords.add(cleanHan(w.hanzi));
              for (const ch of cleanHan(w.hanzi)) taughtChars.add(ch);
            }
          }
        }
      }
      return { taughtWords, taughtChars };
    };

    for (let s = 1; s <= 4; s++) {
      const readings = readJson(path.join(root, `${base}/stage-${s}/readings.json`));
      for (const r of readings) {
        summary[rKey].checked++;
        const tid = r.topicId || 0;
        const { taughtWords, taughtChars } = buildTaughtZh(s, tid);
        const declaredNew = new Set((r.newWords || []).map(cleanHan).filter(Boolean));
        let total = 0;
        let knownRaw = 0;
        let knownWithAnnot = 0;
        const rawUnk = new Set();
        const unannotated = new Set();

        for (const p of r.paragraphs || []) {
          for (const tk of p.tokens || []) {
            if (/[。，！？、：；]/.test(tk.w) && isHan(tk.w)) {
              errors.push({ scope: rKey, id: r.id, issue: `GLUED_PUNCT_TOKEN:${tk.w}` });
            }
            const clean = cleanHan(tk.w);
            if (!clean) continue;
            total++;
            const isTaught = taughtWords.has(clean) || [...clean].every((c) => taughtChars.has(c));
            const isAnnotated = Boolean(tk.isNew) || declaredNew.has(clean) || zhGloss.has(clean);
            if (isTaught) {
              knownRaw++;
              knownWithAnnot++;
            } else {
              rawUnk.add(clean);
              if (isAnnotated) knownWithAnnot++;
              else unannotated.add(clean);
            }
          }
        }
        const effPct = total ? (knownWithAnnot * 100) / total : 100;
        if (declaredNew.size > 5 || rawUnk.size > 5 || unannotated.size > 0 || effPct < 98) {
          errors.push({
            scope: rKey,
            id: r.id,
            stage: s,
            topicId: tid,
            effPct: Number(effPct.toFixed(1)),
            declaredNewCount: declaredNew.size,
            rawUnk: [...rawUnk],
            unannotated: [...unannotated],
          });
        } else {
          summary[rKey].passed++;
        }
      }

      const lessons = readJson(path.join(root, `${base}/stage-${s}/lessons.json`));
      for (const l of lessons) {
        const lines = [
          ...(Array.isArray(l.dialogue) ? l.dialogue : l.dialogue?.lines || []),
          ...(l.listeningTracks || []),
        ];
        if (!lines.length) continue;
        summary[radKey].checked++;
        const tid = l.topicId || 0;
        const { taughtChars } = buildTaughtZh(s, tid);
        let total = 0;
        let known = 0;
        const unkChars = new Set();
        for (const ln of lines) {
          for (const ch of cleanHan(ln.hanzi || ln.text || ln.zh || '')) {
            total++;
            if (taughtChars.has(ch)) known++;
            else unkChars.add(ch);
          }
        }
        const pct = total ? (known * 100) / total : 100;
        if (pct < 95 || unkChars.size > 5) {
          errors.push({
            scope: radKey,
            id: l.id,
            stage: s,
            topicId: tid,
            pct: Number(pct.toFixed(1)),
            unkChars: [...unkChars],
          });
        } else {
          summary[radKey].passed++;
        }
      }
    }
  }

  // 2. EN (16 units: story >= 98%, radio >= 95%, <= 5 annotated new tokens)
  const enCourseSrc = fs.readFileSync(path.join(root, 'src/data/lang/englishCourse.ts'), 'utf8');
  const enUnits = extractCourseUnitsBasic(enCourseSrc, 'makeWords');
  const enExtraByStage = {};
  for (let s = 1; s <= 4; s++) {
    const raw = readJson(path.join(root, `content/en/stage-${s}/words.json`));
    enExtraByStage[s] = Array.isArray(raw) ? raw : raw.words || [];
  }
  const cumEn = new Set(EN_BASE);
  for (const u of enUnits.sort((a, b) => a.id - b.id)) {
    summary.enUnits.checked++;
    const extra = (enExtraByStage[u.stage] || []).filter((w) => w.unitId === u.id || w.topicId === u.id);
    for (const w of u.words) for (const tk of enTokens(w.text)) cumEn.add(tk);
    for (const w of extra) for (const tk of enTokens(w.text)) cumEn.add(tk);
    for (const pt of u.patternTargets) for (const tk of enTokens(pt)) cumEn.add(tk);

    let unitOk = true;
    for (const [kind, lines, thr] of [
      ['story', u.storyLines, 98],
      ['radio', u.radioTracks, 95],
    ]) {
      const toks = lines.flatMap(enTokens);
      const rawUnk = [...new Set(toks.filter((t) => !isEnCovered(t, cumEn, new Set())))];
      const unannotated = rawUnk.filter((t) => !enGloss.has(t));
      const effCovered = toks.filter((t) => isEnCovered(t, cumEn, enGloss)).length;
      const effPct = toks.length ? (effCovered * 100) / toks.length : 100;
      if (rawUnk.length > 5 || unannotated.length > 0 || effPct < thr) {
        unitOk = false;
        errors.push({
          scope: 'enUnits',
          id: `EN-${kind}-U${u.id}`,
          effPct: Number(effPct.toFixed(1)),
          rawUnk,
          unannotated,
        });
      }
    }
    if (unitOk) summary.enUnits.passed++;
  }

  // 3. JA (16 units: Kanji + Katakana coverage >= 98% / >= 95%, <= 5 annotated new items)
  const jaCourseSrc = fs.readFileSync(path.join(root, 'src/data/lang/japaneseCourse.ts'), 'utf8');
  const jaUnits = extractCourseUnitsBasic(jaCourseSrc, 'makeJaWords');
  const jaExtraByStage = {};
  for (let s = 1; s <= 4; s++) {
    const raw = readJson(path.join(root, `content/ja/stage-${s}/words.json`));
    jaExtraByStage[s] = Array.isArray(raw) ? raw : raw.words || [];
  }
  const cumJaKanji = new Set(['人', '日', '本', '私', '何', '東', '京']);
  const cumJaTokens = new Set(JA_COMMON_KANA_AND_PARTICLES);
  for (const u of jaUnits.sort((a, b) => a.id - b.id)) {
    summary.jaUnits.checked++;
    const extra = (jaExtraByStage[u.stage] || []).filter((w) => w.unitId === u.id || w.topicId === u.id);
    for (const w of u.words) {
      cumJaTokens.add(w.text);
      if (w.reading) cumJaTokens.add(w.reading);
      for (const ch of cleanHan(w.text)) cumJaKanji.add(ch);
    }
    for (const w of extra) {
      cumJaTokens.add(w.text);
      if (w.reading) cumJaTokens.add(w.reading);
      for (const ch of cleanHan(w.text)) cumJaKanji.add(ch);
    }
    for (const pt of u.patternTargets) {
      for (const ch of cleanHan(pt)) cumJaKanji.add(ch);
      for (const kw of pt.match(/[\u30a0-\u30ffー]+/g) || []) cumJaTokens.add(kw);
    }

    let unitOk = true;
    for (const [kind, lines, thr] of [
      ['story', u.storyLines, 98],
      ['radio', u.radioTracks, 95],
    ]) {
      const chars = lines.flatMap((l) => Array.from(l.replace(/[。、！？「」『』・（）(),.!?\s]/g, '')));
      const unkKanji = [...new Set(chars.filter((c) => isHan(c) && !cumJaKanji.has(c) && !jaGloss.has(c)))];
      const kataWords = lines.flatMap((l) => l.match(/[\u30a0-\u30ffー]+/g) || []);
      const unkKata = [...new Set(kataWords.filter((kw) => !cumJaTokens.has(kw) && !jaGloss.has(kw)))];
      const totalItems = chars.length;
      const rawUnkCount = chars.filter((c) => isHan(c) && !cumJaKanji.has(c)).length;
      const unannotCount = chars.filter((c) => isHan(c) && !cumJaKanji.has(c) && !jaGloss.has(c)).length + unkKata.length;
      const effPct = totalItems ? ((totalItems - unannotCount) * 100) / totalItems : 100;
      if (unkKanji.length > 0 || unkKata.length > 0 || rawUnkCount > 5 || effPct < thr) {
        unitOk = false;
        errors.push({
          scope: 'jaUnits',
          id: `JA-${kind}-U${u.id}`,
          effPct: Number(effPct.toFixed(1)),
          unkKanji,
          unkKata,
        });
      }
    }
    if (unitOk) summary.jaUnits.passed++;
  }

  // 4. Không có nhãn "ngoài phạm vi đã học" trong màn hình làm bài/thi
  const mockSrc = fs.readFileSync(path.join(root, 'src/screens/MockTestScreen.ts'), 'utf8');
  if (mockSrc.includes('ngoài phạm vi đã học')) {
    errors.push({ scope: 'uiGate', id: 'MockTestScreen', issue: 'OUT_OF_SCOPE_LABEL_PRESENT' });
  }

  return { ok: errors.length === 0, summary, errors };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const res = checkCurriculumCoverage();
  console.log(JSON.stringify({ ok: res.ok, summary: res.summary, errorCount: res.errors.length }, null, 2));
  if (!res.ok) {
    console.error('[verify-curriculum-coverage] VIOLATIONS:');
    for (const e of res.errors) console.error(' ', JSON.stringify(e));
    process.exit(1);
  }
  console.log('[verify-curriculum-coverage] PASS — all 5 curriculum branches green.');
}
