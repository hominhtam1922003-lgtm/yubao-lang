import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {bulkProofs, readBulkHumanSnapshot, bulkHumanRuntimeAllowlist} from '../scripts/mandarin-human-history.mjs';
import {verifyCompoundSourceTextStability, verifyIsolatedPitchCorroboration} from '../scripts/mandarin-bulk-queue.mjs';

const raw = {zh: fs.readFileSync('public/data/zh-world-compiled.json')};
const proofs = bulkProofs();
const credits = fs.readFileSync('public/audio-credits.html', 'utf8');
const runtime = new Map(bulkHumanRuntimeAllowlist().map(row => [row.id, row.path]));
assert.deepEqual(proofs[8].entries.map(e => e.id).sort(), ['旁边', '支持', '幸福', '熟悉', '怀疑'].sort());
for (let i = 8; i < proofs.length; i++) {
  test('Mandarin batch ' + (i + 1) + ' preserves lessons, source credits and syllable evidence', () => {
    const before = JSON.parse(readBulkHumanSnapshot(raw, i).raw.zh);
    const after = JSON.parse(readBulkHumanSnapshot(raw, i + 1).raw.zh);
    assert.deepEqual(before.lessons, after.lessons);
    const position = id => after.lessons.findIndex(l => l.w.includes(id));
    for (const e of proofs[i].entries) {
      assert.deepEqual(before.atoms[e.id], e.before);
      assert.deepEqual(after.atoms[e.id], e.after);
      assert.ok(credits.includes(e.record.sourcePage));
      assert.equal(e.record.nativeReviewed, false);
      assert.equal(e.record.reviewStatus, 'NEEDS_HUMAN_REVIEW');
      assert.equal(runtime.get(e.id), e.after.a);
      assert.equal(createHash('sha256').update(fs.readFileSync('public' + e.record.relPath)).digest('hex'), e.record.sha256);
      const tone = e.mandarinToneEvidence;
      if ([...e.id].length === 1) {
        verifyIsolatedPitchCorroboration(e.mandarinSourceRow, tone);
      } else {
        assert.ok([...e.id].every(c => position(c) >= 0 && position(c) < position(e.id)));
        assert.deepEqual(tone.independentSyllableObservations.map(o => o.index), [...e.id].map((_, j) => j));
        verifyCompoundSourceTextStability(e.mandarinSourceRow, tone);
      }
    }
  });
}

test('AISHELL-3 original utterance, shard, attribution and Apache terms are pinned', async () => {
  const {checkAishellRecord} = await import('../scripts/aishell-source.mjs');
  const batch = proofs[10].entries;
  assert.deepEqual(batch.map(e => e.id).sort(), ['梅花', '珍惜', '接'].sort());
  const clips = batch.filter(e => e.record.provider === 'aishell3-human');
  assert.equal(clips.length, 2);
  assert.ok(credits.includes('aishell3-license.txt'));
  assert.match(fs.readFileSync('public/aishell3-license.txt', 'utf8'), /Apache License/);
  for (const {record, mandarinSourceRow: source} of clips) {
    checkAishellRecord(record, source);
    assert.throws(() => checkAishellRecord(record, {...source, shardSHA: '0'.repeat(40)}));
    assert.throws(() => checkAishellRecord(record, {...source, transcript: '他'}));
    assert.throws(() => checkAishellRecord({...record, sourceLicense: 'CC0'}, source));
  }
});


test('Lingua Libre Mandarin batch pins published source SHA1, license, exact evidence and non-native status', async () => {
  const {reverseBulk}=await import('../scripts/bulk-human-plan.mjs');
  const proof=proofs[14]; const snap=readBulkHumanSnapshot(raw,15);
  assert.equal(proof.entries.length,9);
  const observe=p=>{const b=fs.readFileSync('public'+p);return {sha256:createHash('sha256').update(b).digest('hex'),bytes:b.length};};
  for (const e of proof.entries) {
    const r=e.record;
    assert.equal(r.provider,'lingua-libre-human');
    assert.ok(['CC BY-SA 4.0','CC0 1.0'].includes(r.sourceLicense));
    assert.equal(r.sourcePublishedSHA1,e.mandarinSourceRow.sourcePublishedSHA1);
    assert.equal(e.mandarinSourceRow.sourceMetadataVerified,true);
    assert.equal(e.mandarinToneEvidence.exactPublishedSourceSHA1Verified,true);
    assert.equal(r.nativeReviewed,false);
    assert.ok(r.sourcePage.startsWith('https://commons.wikimedia.org/wiki/File:LL-Q9192_'));
  }
  const invalid=structuredClone(proof);invalid.entries[0].mandarinSourceRow.sourceMetadataVerified=false;
  assert.throws(()=>reverseBulk(snap.raw,snap.manifest,invalid,observe));
  const wrongHash=structuredClone(proof);wrongHash.entries[0].mandarinSourceRow.sourcePublishedSHA1='0'.repeat(40);
  assert.throws(()=>reverseBulk(snap.raw,snap.manifest,wrongHash,observe));
});
