import {readTtsPolicy} from '../scripts/tts-policy-history.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve(process.cwd(), 'public/data');
const NEW_LANGS = ['en', 'en-AU', 'ja', 'ko', 'th', 'de', 'fr'];
const CJK_RE = /[\u4e00-\u9fff]/g;

test('All 8 official language corpora exist, parse cleanly, and contain valid metadata', () => {
  const allLangs = ['zh', ...NEW_LANGS];
  let grandTotal = 0;
  for (const lang of allLangs) {
    const file = path.join(DATA_DIR, `${lang}-world-compiled.json`);
    assert.ok(fs.existsSync(file), `Missing compiled corpus file: ${file}`);
    const corpus = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.ok(corpus.lessons.length >= 20, `${lang}: expected >= 20 lessons, got ${corpus.lessons.length}`);
    assert.ok(Object.keys(corpus.atoms).length >= 70, `${lang}: expected >= 70 atoms`);
    assert.ok(Array.isArray(corpus.themes) && corpus.themes.length >= 10, `${lang}: expected >= 10 themes`);
    grandTotal += Object.keys(corpus.atoms).length;
  }
  assert.ok(grandTotal >= 17400, `Expected >= 17,400 total atoms across 8 languages, got ${grandTotal}`);
});

test('Zero untaught component leaks across ALL 7 new languages (100% compositional closure)', () => {
  for (const lang of NEW_LANGS) {
    const corpus = JSON.parse(fs.readFileSync(path.join(DATA_DIR, `${lang}-world-compiled.json`), 'utf8'));
    const taughtRing = new Map();
    for (const l of corpus.lessons) {
      if (l.t === 1) {
        for (const w of l.w) {
          if (!taughtRing.has(w)) taughtRing.set(w, l.r);
        }
      }
    }

    for (const l of corpus.lessons) {
      if (l.t < 2) continue;
      for (const w of l.w) {
        const atom = corpus.atoms[w];
        assert.ok(atom, `${lang}: lesson ${l.id} references missing atom ${w}`);
        if (Array.isArray(atom.parts)) {
          for (const part of atom.parts) {
            const pr = taughtRing.get(part);
            assert.ok(
              pr !== undefined && pr <= l.r,
              `${lang}: "${w}" (R${l.r}) requires part "${part}" not taught in Tier 1 <= R${l.r} (got R${pr})`,
            );
          }
        }
        if (lang === 'ja') {
          for (const ch of String(w).match(CJK_RE) ?? []) {
            const pr = taughtRing.get(ch);
            assert.ok(
              pr !== undefined && pr <= l.r,
              `ja: Kanji "${ch}" in "${w}" (R${l.r}) not closed in Tier 1 <= R${l.r}`,
            );
          }
        }
      }
    }
  }
});

test('Zero missing phonetics/meanings, prior examples and exact nine approved omissions, no fallback Kanji or third-party leftovers across all 7 new books', () => {
  const new4=[...JSON.parse(fs.readFileSync(path.resolve(process.cwd(),'tests/fixtures/human-new4-public.json'),'utf8')).entries,...JSON.parse(fs.readFileSync('tests/fixtures/human-next3-public.json','utf8')).entries];
  const policy=readTtsPolicy();assert.equal(policy.entries.filter(e=>e.mode==='pending').length,9);let omissionCount=0;
  for (const lang of NEW_LANGS) {
    const corpus = JSON.parse(fs.readFileSync(path.join(DATA_DIR, `${lang}-world-compiled.json`), 'utf8'));
    const seenGrid = new Set();
    for (const l of corpus.lessons) {
      seenGrid.add(`R${l.r}:T${l.t}`);
    }
    for (let r = 1; r <= 4; r++) {
      for (let t = 1; t <= 4; t++) {
        assert.ok(seenGrid.has(`R${r}:T${t}`), `${lang}: missing lessons for Ring ${r} Tier ${t}`);
      }
    }

    for (const [id, atom] of Object.entries(corpus.atoms)) {
      assert.ok(atom.p && atom.p.trim().length > 0, `${lang}: "${id}" missing phonetic`);
      assert.ok(atom.v && atom.v.trim().length > 0, `${lang}: "${id}" missing Vietnamese meaning`);
      const exactOmission = new4.some(q=>q.lang===lang&&q.id===id&&(q.atom.a===atom.a&&atom.audioVerification===q.atom.audioVerification || policy.entries.some(e=>e.lang===lang&&e.id===id&&e.mode==='pending'&&e.lessonId===q.lesson.id&&JSON.stringify(e.before)===JSON.stringify(q.atom)&&JSON.stringify(e.after)===JSON.stringify(atom)&&atom.audioReview==='needs-phonetic-verification'&&corpus.lessons.some(l=>l.id===e.lessonId&&l.w.length===1&&l.w[0]===id)))) || (lang === 'en' && id === 'school' && atom.a === '/audio/v1/en/words/a0258c06c536c1f7e092.mp3?v=offline-a0258c06c536') || (lang === 'fr' && id === 'le menu' && atom.a === '/audio/v1/fr/words/e14c02d30f97aaaea2e3.mp3?v=offline-e14c02d30f97');
      if (exactOmission){assert.equal(atom.ex, undefined);omissionCount++;}
      else assert.ok(atom.ex && atom.ex[0] && atom.ex[2], `${lang}: "${id}" missing example sentence`);
      assert.ok(!/^chữ Hán tự /.test(atom.v), `${lang}: "${id}" has fallback Kanji meaning`);
      if (lang === 'ja') {
        assert.ok(!CJK_RE.test(atom.p), `ja: "${id}" has raw CJK in phonetic "${atom.p}"`);
      }
      assert.ok(!/yubao|玉宝/i.test(JSON.stringify(atom)), `${lang}: "${id}" leaked third-party Yubao string`);
    }
  }
  assert.equal(omissionCount,9,'Only the exact previously approved omissions remain');
});

test('Language-specific linguistic invariants hold (DE gender, FR articles, TH tone classes, AU cultural traps, KO Hangul)', () => {
  const de = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'de-world-compiled.json'), 'utf8'));
  assert.equal(de.atoms['das Krankenhaus'].parts.join('+'), 'krank+das Haus');
  assert.match(de.atoms['der Bahnhof'].hv, /Giống đực \(der\)/);

  const fr = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'fr-world-compiled.json'), 'utf8'));
  assert.equal(fr.atoms['bonjour'].parts.join('+'), 'bon+le jour');
  assert.ok(fr.atoms['les‿amis'], 'French liaison item les‿amis must exist');

  const th = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'th-world-compiled.json'), 'utf8'));
  assert.equal(th.atoms['น้ำแข็ง'].parts.join('+'), 'น้ำ+แข็ง');
  assert.match(th.atoms['กา'].hv, /Lớp Trung/);

  const au = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'en-AU-world-compiled.json'), 'utf8'));
  assert.ok(au.atoms['thongs'] && au.atoms['bring a plate'] && au.atoms['no worries']);

  const ko = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'ko-world-compiled.json'), 'utf8'));
  assert.equal(ko.atoms['학교'].parts.join('+'), '학+교');
  assert.equal(ko.atoms['지하철'].parts.join('+'), '지+하+철');
});
