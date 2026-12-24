import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { webcrypto } from 'node:crypto';

const corpusPath = path.resolve(process.cwd(), 'public/data/zh-world-compiled.json');
const corpus = JSON.parse(fs.readFileSync(corpusPath, 'utf8'));

const extractCjk = (s) => String(s || '').match(/[\u4e00-\u9fff]/g) ?? [];

// Mirror evaluateLessons prerequisite gate logic to prove 1 -> 2 -> 3 -> 4+ compositional unlocking
function evalProgression(completedLessonIds, demotedAtoms = []) {
  const completed = new Set(completedLessonIds);
  const demoted = new Set(demotedAtoms);
  const firstUndone = new Map();
  for (const l of corpus.lessons) {
    const done = completed.has(l.id) && !l.w.some((id) => demoted.has(id));
    if (!done) {
      const k = `r${l.r}:t${l.t}`;
      if (!firstUndone.has(k)) firstUndone.set(k, l);
    }
  }
  const isLocked = (l) => {
    if (completed.has(l.id) && !l.w.some((id) => demoted.has(id))) return false;
    for (let pr = 1; pr < l.r; pr++) {
      for (const pt of [1, 2, 3, 4]) {
        if (firstUndone.has(`r${pr}:t${pt}`)) return true;
      }
    }
    for (let pt = 1; pt < l.t; pt++) {
      if (firstUndone.has(`r${l.r}:t${pt}`)) return true;
    }
    if (l.t >= 2) {
      for (const w of l.w) {
        if (extractCjk(w).some((c) => demoted.has(c))) return true;
      }
    }
    return false;
  };
  return { isLocked };
}

test('Strict 1 -> 2 -> 3 -> 4+ compositional unlocking: Tier 2 stays locked until 100% of Ring 1 Tier 1 is done', () => {
  const r1t1 = corpus.lessons.filter((l) => l.r === 1 && l.t === 1);
  const r1t2 = corpus.lessons.filter((l) => l.r === 1 && l.t === 2);
  const r1t3 = corpus.lessons.filter((l) => l.r === 1 && l.t === 3);
  const r1t4 = corpus.lessons.filter((l) => l.r === 1 && l.t === 4);
  const r2t1 = corpus.lessons.filter((l) => l.r === 2 && l.t === 1);

  assert.ok(r1t1.length > 50 && r1t2.length > 50 && r1t3.length > 0 && r2t1.length > 0);

  // 1. Fresh user: Tier 2, Tier 3, Tier 4, and Ring 2 are ALL locked
  const s0 = evalProgression([]);
  assert.equal(s0.isLocked(r1t1[0]), false, 'First Tier 1 lesson must be unlocked');
  assert.equal(s0.isLocked(r1t2[0]), true, 'Tier 2 must be locked before Tier 1 finishes');
  assert.equal(s0.isLocked(r1t3[0]), true, 'Tier 3 must be locked before Tier 2 finishes');
  assert.equal(s0.isLocked(r2t1[0]), true, 'Ring 2 must be locked before Ring 1 finishes');

  // 2. Complete all EXCEPT last 1 Tier 1 lesson: Tier 2 MUST STILL BE LOCKED
  const almostDoneT1 = r1t1.slice(0, -1).map((l) => l.id);
  const sAlmost = evalProgression(almostDoneT1);
  assert.equal(sAlmost.isLocked(r1t2[0]), true, 'Tier 2 must remain locked when 1 Tier 1 lesson is undone');

  // 3. Complete 100% of Ring 1 Tier 1 -> Tier 2 UNLOCKS and 100% of its constituent chars were taught in Tier 1
  const allT1Ids = r1t1.map((l) => l.id);
  const taughtT1Chars = new Set(r1t1.flatMap((l) => l.w));
  const sT1Done = evalProgression(allT1Ids);
  assert.equal(sT1Done.isLocked(r1t2[0]), false, 'Tier 2 must unlock immediately after 100% Tier 1');
  assert.equal(sT1Done.isLocked(r1t3[0]), true, 'Tier 3 must stay locked until Tier 2 finishes');

  let untaughtInR1T2 = 0;
  for (const l of r1t2) {
    for (const word of l.w) {
      for (const ch of extractCjk(word)) {
        if (!taughtT1Chars.has(ch)) untaughtInR1T2++;
      }
    }
  }
  assert.equal(untaughtInR1T2, 0, 'Every single character in unlocked Ring 1 Tier 2 words must come from taught Tier 1');

  // 4. Demoting 1 base character immediately re-locks any Tier 2 lesson containing that character
  const sampleT2Lesson = r1t2[0];
  const sampleBaseChar = extractCjk(sampleT2Lesson.w[0])[0];
  const sDemoted = evalProgression(allT1Ids, [sampleBaseChar]);
  assert.equal(
    sDemoted.isLocked(sampleT2Lesson),
    true,
    `Demoting base char ${sampleBaseChar} must re-lock Tier 2 lesson containing it`,
  );

  // 5. Completing Tier 1 + Tier 2 unlocks Tier 3; completing all of Ring 1 unlocks Ring 2
  const sT2Done = evalProgression([...allT1Ids, ...r1t2.map((l) => l.id)]);
  assert.equal(sT2Done.isLocked(r1t3[0]), false, 'Tier 3 must unlock after Tier 2 completes');
  const sR1Done = evalProgression([
    ...allT1Ids,
    ...r1t2.map((l) => l.id),
    ...r1t3.map((l) => l.id),
    ...r1t4.map((l) => l.id),
  ]);
  assert.equal(sR1Done.isLocked(r2t1[0]), false, 'Ring 2 must unlock after Ring 1 completes');
});

test('PBKDF2-SHA256 password hashing (100k iterations + random salt) produces unique hashes and verifies accurately', async () => {
  const enc = new TextEncoder();
  const derive = async (pw, salt) => {
    const keyMat = await webcrypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
    const bits = await webcrypto.subtle.deriveBits(
      { name: 'PBKDF2', salt, iterations: 100_000, hash: 'SHA-256' },
      keyMat,
      256,
    );
    return Buffer.from(bits).toString('hex');
  };

  const salt1 = webcrypto.getRandomValues(new Uint8Array(16));
  const salt2 = webcrypto.getRandomValues(new Uint8Array(16));
  const h1 = await derive('MocThu2026!', salt1);
  const h2 = await derive('MocThu2026!', salt2);
  const h1Verify = await derive('MocThu2026!', salt1);
  const hWrong = await derive('WrongPass99', salt1);

  assert.equal(h1.length, 64, '256-bit hash must be 64 hex chars');
  assert.notEqual(h1, h2, 'Different salts must yield different hashes for same password');
  assert.equal(h1, h1Verify, 'Same password + same salt must verify identically');
  assert.notEqual(h1, hWrong, 'Wrong password must not match');
});

test('Starter meanings are beginner-clean (日=mặt trời, 月=mặt trăng, 作=zuò/làm)', () => {
  assert.equal(corpus.atoms['日'].v, 'mặt trời; ngày');
  assert.equal(corpus.atoms['月'].v, 'mặt trăng; tháng');
  assert.equal(corpus.atoms['作'].p, 'zuò');
  assert.ok(corpus.atoms['作'].v.startsWith('làm'));
});
