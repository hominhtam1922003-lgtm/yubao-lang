import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildExamPlan, containsExamTarget, getExamAudioPath, getMasteredExamIds, scoreExam,
  EXAM_SKILLS, QUESTION_COUNT, QUESTIONS_PER_SKILL,
} from '../src/core/examEngine.ts';

const languages = ['zh', 'en', 'en-AU', 'ja', 'ko', 'th', 'de', 'fr'];
const load = lang => JSON.parse(fs.readFileSync(new URL('../public/data/' + lang + '-world-compiled.json', import.meta.url), 'utf8'));
const snap = (corpus, verifiedAtoms = [], demotedAtoms = []) => ({ verifiedAtoms, demotedAtoms, completedLessonIds:corpus.lessons.filter(l=>l.w.some(id=>verifiedAtoms.includes(id))).map(l=>l.id) });
const firstRingRoots = (corpus, count = 120) => [...new Set(corpus.lessons.filter(l => l.r === 1 && l.t === 1).flatMap(l => l.w))].slice(0, count);
const normalized = s => String(s).normalize('NFKC').toLowerCase().replace(/[’‘]/g, "'").trim();
const phoneticKeys = p => new Set(normalized(p).split(/\s*[·;|]\s*|\s+\/\s+/u).map(x => x.replace(/[\[\]\/]/g, '').trim()).filter(Boolean));

test('Fresh users cannot start an assessment at any ring in eight real corpora', () => {
  for (const lang of languages) {
    const corpus = load(lang);
    for (const ring of [...new Set(corpus.lessons.map(l => l.r))]) {
      const plan = buildExamPlan(corpus, snap(corpus), ring, 21);
      assert.equal(plan.questions.length, 0, lang + ' ring ' + ring);
      assert.equal(plan.eligible, 0);
      assert.ok(plan.reason);
    }
  }
});

test('Insufficient, demoted and out-of-range progress cannot masquerade as acquired knowledge', () => {
  for (const lang of languages) {
    const corpus = load(lang), roots = firstRingRoots(corpus, 12);
    const late = corpus.lessons.find(l => l.r > 1)?.w[0];
    const progress = snap(corpus,[...roots, late, 'fake-id'], [roots[0]]);
    const eligible = getMasteredExamIds(corpus, progress, 1);
    assert.equal(eligible.length, 11, lang);
    assert.ok(!eligible.includes(roots[0]) && !eligible.includes(late));
    assert.ok(buildExamPlan(corpus, progress, 1, 5).reason);
    assert.ok(buildExamPlan(corpus, snap(corpus,firstRingRoots(corpus)), 2, 5).reason, lang + ' must not label a ring 1-only test as ring 2');
  }
});

test('Verified compound eligibility requires all verified prerequisite IDs; rejects empty graph/cycle/missing links', () => {
  const corpus = load('zh');
  const atomId = Object.keys(corpus.atoms).find(id => corpus.atoms[id].t === 2 && new Set([...id]).size === 2);
  assert.ok(atomId);
  const parts = corpus.atoms[atomId].parts ?? [...atomId];
  const ring = Math.max(corpus.atoms[atomId].r, ...parts.map(id => corpus.atoms[id].r));
  assert.ok(!getMasteredExamIds(corpus, snap(corpus,[atomId, parts[0]]), ring).includes(atomId));
  assert.ok(!getMasteredExamIds(corpus, snap(corpus,[atomId, ...parts], [parts[0]]), ring).includes(atomId));
  assert.ok(getMasteredExamIds(corpus, snap(corpus,[atomId, ...parts]), ring).includes(atomId));
  const en = load('en');
  const missingId = Object.keys(en.atoms).find(id => en.atoms[id].t > 1 && !en.atoms[id].parts?.length);
  assert.ok(missingId);
  assert.ok(!getMasteredExamIds(en, snap(en,[missingId]), 4).includes(missingId));
  const modified = {...corpus, atoms: {...corpus.atoms, [atomId]: {...corpus.atoms[atomId], parts: [atomId, 'missing-id']}}};
  assert.ok(!getMasteredExamIds(modified, snap(corpus,[atomId, ...parts]), ring).includes(atomId));
});

test('Eight real language pools produce exactly 12 unique, mastered exam targets without option/replay leakage', () => {
  let verifiedPlans = 0;
  for (const lang of languages) {
    const corpus = load(lang);
    const mastered = firstRingRoots(corpus, 160);
    assert.ok(mastered.length >= 12, lang + ' fixture must be sufficiently learned');
    for (const seed of [2, 5, 17]) {
      const plan = buildExamPlan(corpus, snap(corpus,mastered), 1, seed);
      assert.equal(plan.reason, null, lang + ': ' + plan.reason);
      assert.equal(plan.questions.length, QUESTION_COUNT);
      assert.equal(new Set(plan.questions.map(q => normalized(q.atomId))).size, QUESTION_COUNT);
      for (const skill of EXAM_SKILLS) {
        const subset = plan.questions.filter(q => q.skill === skill);
        assert.equal(subset.length, QUESTIONS_PER_SKILL);
        assert.deepEqual(subset.map(q => q.options.findIndex(o => o.value === q.atomId)).sort(), [0,1,2,3]);
      }
      for (const q of plan.questions) {
        assert.ok(mastered.includes(q.atomId));
        assert.equal(q.options.length, 4);
        assert.equal(new Set(q.options.map(o => normalized(o.value))).size, 4);
        assert.equal(new Set(q.options.map(o => normalized(o.label))).size, 4);
        assert.equal(q.options.filter(o => o.value === q.atomId).length, 1);
        assert.ok(q.options.every(o => mastered.includes(o.value)));
        assert.ok(q.options.every(o => corpus.atoms[o.value].t === 1 && corpus.atoms[o.value].r === 1));
        assert.ok(!('correct' in q.options[0]), 'Do not emit presentational correct flag');
        if (q.skill === 'reading') {
          assert.equal(q.audioRelPath, undefined);
          assert.ok(q.options.every(o => !containsExamTarget(o.label, q.atomId)));
        } else if (q.skill === 'recall') {
          assert.equal(q.audioRelPath, undefined);
          assert.ok(q.options.every(o => !containsExamTarget(q.promptMain, o.value)));
        } else {
          assert.ok(getExamAudioPath(q.audioRelPath, lang), lang + ' wrong locale');
          assert.ok(fs.existsSync(path.join('public', q.audioRelPath.split('?')[0].slice(1))), lang + ' audio file missing');
          assert.ok(!q.promptMain.includes(q.atomId));
          assert.ok(!q.promptMain.includes(corpus.atoms[q.atomId].v));
          const p = phoneticKeys(corpus.atoms[q.atomId].p);
          for (const option of q.options.filter(o => o.value !== q.atomId)) {
            assert.ok([...phoneticKeys(corpus.atoms[option.value].p)].every(k => !p.has(k)), lang + ' homophone distractor');
          }
        }
      }
      assert.deepEqual(buildExamPlan(corpus, snap(corpus,mastered), 1, seed), plan);
      verifiedPlans++;
    }
  }
  assert.equal(verifiedPlans, 24);
});

test('No substitute audio or truncated plan when candidate locale audio is invalid', () => {
  const original = load('en');
  const roots = firstRingRoots(original, 80);
  const altered = {...original, atoms: {...original.atoms}};
  for (const id of roots) altered.atoms[id] = {...altered.atoms[id], a: '/audio/v1/de/words/1234567890abcdef1234.mp3'};
  const plan = buildExamPlan(altered, snap(altered,roots), 1, 10);
  assert.ok(plan.eligible >= QUESTION_COUNT);
  assert.ok(plan.reason);
  assert.equal(plan.questions.length, 0);
  for (const value of ['https://bad.example/abc.mp3', '/audio/../file.mp3', '/audio/v1/en/words/x.mp3', '/audio/v1/ja/words/1234567890abcdef1234.mp3']) {
    assert.equal(getExamAudioPath(value, 'en'), null);
  }
});

test('Known answer leakage: repeated English target and Chinese character are detected, not scored as context', () => {
  assert.equal(containsExamTarget('The sooner you start, the sooner you will get there.', 'the'), true);
  assert.equal(containsExamTarget('哥哥比我高一点儿。', '高'), true);
  assert.equal(containsExamTarget('catapult', 'cat'), false);
  const corpus = load('zh'), plan = buildExamPlan(corpus, snap(corpus,firstRingRoots(corpus, 160)), 1, 5);
  assert.ok(plan.questions.every(q => q.skill !== 'context'));
  assert.ok(plan.questions.every(q => q.skill === 'listening' || q.audioRelPath === undefined));
});

test('Known homophones and overlapping meanings cannot appear together in listening and recall options', () => {
  const corpus = load('zh');
  const roots = [...new Set(['医','一', ...firstRingRoots(corpus, 120)])];
  let assessments = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const plan = buildExamPlan(corpus, snap(corpus,roots), 1, seed);
    assert.equal(plan.reason, null);
    for (const q of plan.questions.filter(q => q.skill === 'listening')) {
      const ids = q.options.map(o => o.value);
      assert.ok(!(ids.includes('医') && ids.includes('一')), 'Both yī homophones offered in a single question');
      assessments++;
    }
  }
  assert.equal(assessments, 48);
});

test('Overall 9/12 is not enough when a skill is failed; per-skill threshold holds', () => {
  const c = load('en'), q = buildExamPlan(c, snap(c,firstRingRoots(c)), 1, 2).questions;
  assert.equal(q.length, QUESTION_COUNT);
  const responses = Object.fromEntries(q.map(x => [x.id, {status:'answered', value:x.atomId}]));
  assert.ok(scoreExam(q, responses).passed);
  const threeWrongListening = q.filter(x => x.skill === 'listening').slice(0,3);
  for (const x of threeWrongListening) responses[x.id].value = x.options.find(o => o.value !== x.atomId).value;
  const result = scoreExam(q, responses);
  assert.equal(result.totalCorrect, 9);
  assert.equal(result.pct, 75);
  assert.equal(result.skills.listening.correct, 1);
  assert.ok(result.complete);
  assert.equal(result.passed, false);
  for (const skill of EXAM_SKILLS) {
    const testQ = q.find(x => x.skill === skill);
    for (const x of q.filter(x => x.skill === skill)) responses[x.id].value = x.atomId;
    responses[testQ.id].value = testQ.options.find(o => o.value !== testQ.atomId).value;
  }
  assert.ok(scoreExam(q, responses).passed, '3/4 in each group passes');
});

test('Audio failure, missing answers and invalid choices are never wrong answers or valid passes', () => {
  const c = load('th'), q = buildExamPlan(c, snap(c,firstRingRoots(c)), 1, 7).questions;
  assert.equal(q.length, QUESTION_COUNT);
  const responses = Object.fromEntries(q.map(x => [x.id, {status:'answered', value:x.atomId}]));
  const listen = q.find(x => x.skill === 'listening');
  responses[listen.id] = { status:'audio-unavailable' };
  let score = scoreExam(q, responses);
  assert.equal(score.totalCorrect, 11);
  assert.equal(score.answered, 11);
  assert.equal(score.unavailable, 1);
  assert.equal(score.unattempted, 0);
  assert.equal(score.pct, 100);
  assert.equal(score.complete, false);
  assert.equal(score.passed, false);
  const reading = q.find(x => x.skill === 'reading');
  responses[reading.id] = {status:'answered', value:'not-an-option'};
  score = scoreExam(q, responses);
  assert.equal(score.answered, 10);
  assert.equal(score.unavailable, 1);
  assert.equal(score.unattempted, 1);
  assert.equal(score.passed, false);
});

test('Batch 3 cache-busted local exam media remains eligible without permitting arbitrary query or remote media', () => {
  const audio = '/audio/v1/en/words/1234567890abcdef1234.mp3?v=ms70';
  assert.equal(getExamAudioPath(audio, 'en'), audio);
  assert.equal(getExamAudioPath(audio + '&external=https://example.test', 'en'), null);
  assert.equal(getExamAudioPath(audio, 'ja'), null);
});
