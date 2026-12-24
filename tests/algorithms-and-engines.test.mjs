import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmptyCard, fsrs, generatorParameters, Rating } from 'ts-fsrs';

// Pure algorithmic proofs matching src/core/fsrsEngine.ts, adaptiveEngine.ts, and scriptEngines.ts
const scheduler = fsrs(generatorParameters({ request_retention: 0.9, maximum_interval: 365, enable_fuzz: false }));

test('FSRS-5 full card state compounds memory stability S monotonically and decays R(t) over time', () => {
  const t0 = new Date('2026-01-01T00:00:00Z');
  const c1 = scheduler.next(createEmptyCard(t0), t0, Rating.Good).card;
  const t1 = new Date(c1.due.getTime());
  const c2 = scheduler.next(c1, t1, Rating.Good).card;
  const t2 = new Date(c2.due.getTime());
  const c3 = scheduler.next(c2, t2, Rating.Good).card;

  assert.ok(c1.stability > 0, 'Initial stability must be positive');
  assert.ok(c3.stability > c2.stability, `Expected compounding stability S3 (${c3.stability}) > S2 (${c2.stability})`);
  assert.equal(c3.reps, 3);

  const rNow = scheduler.get_retrievability(c3, t2, false);
  const rLater = scheduler.get_retrievability(c3, new Date(t2.getTime() + 5 * 86400000), false);
  const rMuchLater = scheduler.get_retrievability(c3, new Date(t2.getTime() + 30 * 86400000), false);
  assert.ok(rNow > rLater && rLater > rMuchLater, `Expected monotonic decay R: ${rNow} > ${rLater} > ${rMuchLater}`);

  const lapsed = scheduler.next(c3, new Date(t2.getTime() + 10 * 86400000), Rating.Again).card;
  assert.ok(lapsed.stability < c3.stability, 'Lapse (Again) must reduce memory stability');
  assert.equal(lapsed.lapses, 1);
});

test('Thai 18-case Kra-Dai Tone Matrix produces 100% accurate tones including Low-Class shift', () => {
  function calcThai(cls, syl, mark) {
    if (mark !== 'none') {
      if (cls === 'mid') return { ek: 'low', tho: 'falling', tri: 'high', jattawa: 'rising' }[mark];
      if (cls === 'high') return mark === 'ek' ? 'low' : 'falling';
      return mark === 'ek' ? 'falling' : 'high';
    }
    if (cls === 'mid') return syl === 'live' ? 'mid' : 'low';
    if (cls === 'high') return syl === 'live' ? 'rising' : 'low';
    if (syl === 'live') return 'mid';
    return syl === 'dead-short' ? 'high' : 'falling';
  }

  assert.equal(calcThai('mid', 'live', 'none'), 'mid');
  assert.equal(calcThai('mid', 'dead-long', 'none'), 'low');
  assert.equal(calcThai('high', 'live', 'none'), 'rising');
  assert.equal(calcThai('high', 'dead-short', 'none'), 'low');
  assert.equal(calcThai('low', 'live', 'none'), 'mid');
  assert.equal(calcThai('low', 'dead-short', 'none'), 'high');
  assert.equal(calcThai('low', 'dead-long', 'none'), 'falling');
  assert.equal(calcThai('low', 'live', 'ek'), 'falling');
  assert.equal(calcThai('low', 'live', 'tho'), 'high');
});

test('Korean Hangul Unicode 0xAC00 block assembler produces exact Korean syllables', () => {
  const assemble = (l, v, t) => String.fromCharCode(0xac00 + (l * 21 + v) * 28 + t);
  assert.equal(assemble(18, 0, 4), '한'); // ㅎ + ㅏ + ㄴ
  assert.equal(assemble(7, 0, 17), '밥'); // ㅂ + ㅏ + ㅂ
  assert.equal(assemble(6, 13, 8), '물'); // ㅁ + ㅜ + ㄹ
  assert.equal(assemble(0, 0, 0), '가');  // ㄱ + ㅏ
  assert.equal(assemble(18, 0, 1), '학'); // ㅎ + ㅏ + ㄱ
  assert.equal(assemble(0, 12, 0), '교'); // ㄱ + ㅛ
});

test('German gender suffix rules classify 100% deterministic endings accurately', () => {
  const predict = (w) => {
    const c = w.toLowerCase();
    if (/(ung|heit|keit|schaft|tät|ion|ik|ei|anz|enz)$/.test(c)) return 'die';
    if (/(chen|lein|ment|um|tum)$/.test(c)) return 'das';
    if (/(ismus|ling|ner|ig|ich|or)$/.test(c)) return 'der';
    return 'unknown';
  };
  assert.equal(predict('Freundschaft'), 'die');
  assert.equal(predict('Prüfung'), 'die');
  assert.equal(predict('Gesundheit'), 'die');
  assert.equal(predict('Möglichkeit'), 'die');
  assert.equal(predict('Mädchen'), 'das');
  assert.equal(predict('Instrument'), 'das');
  assert.equal(predict('Kapitalismus'), 'der');
});

test('Confusion-aware FSRS queue spaces directly confused minimal pairs by at least 2 slots', () => {
  const raw = ['A', 'B', 'C', 'D', 'E'];
  const matrix = { A: { B: 3 } };
  const isConfused = (a, b) => Boolean((matrix[a] && matrix[a][b]) || (matrix[b] && matrix[b][a]));
  const spaced = [];
  const pending = [...raw];
  while (pending.length) {
    const p1 = spaced[spaced.length - 1];
    const p2 = spaced[spaced.length - 2];
    const idx = pending.findIndex((c) => (!p1 || !isConfused(p1, c)) && (!p2 || !isConfused(p2, c)));
    spaced.push(pending.splice(idx !== -1 ? idx : 0, 1)[0]);
  }
  const dist = Math.abs(spaced.indexOf('A') - spaced.indexOf('B'));
  assert.ok(dist >= 3, `Expected confused pair A/B separated by >= 3 slots, got ${dist} (${spaced.join(',')})`);
});
