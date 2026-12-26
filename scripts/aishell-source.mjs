import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const aishellCommit = '431c2d31d96db79999366f3d2ae82603c7b80005';
export const aishellLicense = 'https://www.apache.org/licenses/LICENSE-2.0';
const pinnedClips = {
  "SSB00570318": [
    "6c99adc031e50029bc27878ec52ff36fbff3d272",
    "d53500ce1cd5606785639ee1259c17e979e56be8",
    "梅花",
    "mei2 hua1"
  ],
  "SSB07000295": [
    "4631335dd1570a3b02c3b24767a491a048857bee",
    "ad9c2a96ae89b1577e425a9d003d4a293b050294",
    "珍惜",
    "zhen1 xi1"
  ]
};
const publisher = 'Beijing Shell Shell Technology Co., Ltd. / AISHELL-3';
const repo = 'fbngrm/mandarin-sentence-audio';
const blob = bytes => createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');

export function checkAishellRecord(r, q) {
  const {speaker, originalId, shardSHA, sourcePath} = q;
  assert.deepEqual(pinnedClips[originalId], [q.sourceGitBlobSHA, shardSHA, q.transcript, q.originalPinyin]);
  assert.match(speaker, /^SSB\d{4}$/);
  assert.match(originalId, /^SSB\d{8}$/);
  assert.ok(originalId.startsWith(speaker));
  assert.equal(sourcePath, 'audio/aishell3/' + speaker + '/' + originalId + '.mp3');
  assert.equal(q.sourceRepoCommit, aishellCommit);
  assert.equal(r.sourceRepoCommit, aishellCommit);
  assert.equal(r.sourceRecordingTitle, sourcePath);
  assert.equal(r.sourceLicense, 'Apache-2.0');
  assert.equal(r.sourceLicenseURL, aishellLicense);
  assert.equal(r.speakerAttribution, publisher);
  assert.equal(r.sourcePage, 'https://github.com/' + repo + '/blob/' + aishellCommit + '/' + sourcePath);
  assert.equal(r.sourceDownloadURL, 'https://raw.githubusercontent.com/' + repo + '/' + aishellCommit + '/' + sourcePath);
  assert.match(shardSHA, /^[0-9a-f]{40}$/);
  assert.match(q.sourceGitBlobSHA, /^[0-9a-f]{40}$/);
  assert.equal(r.sourceGitBlobSHA1, q.sourceGitBlobSHA);
  assert.equal(q.transcript, r.atomId);
  assert.equal(q.originalPinyin, q.numberedPinyin);
}

export function aishellSource(lex, row, original, root) {
  const f = row.sourceFile;
  assert.match(f.speaker, /^SSB\d{4}$/);
  const raw = fs.readFileSync(path.join(root, 'shards', f.speaker + '.json'));
  assert.equal(blob(raw), f.shardSHA);
  const records = JSON.parse(raw).filter(x => x.id === f.originalId);
  assert.equal(records.length, 1);
  const [x] = records;
  assert.equal(x.source, 'aishell3');
  assert.equal(x.speaker, f.speaker);
  assert.equal(x.audio, f.path);
  assert.equal(x.text, lex.atomId);
  assert.equal(x.pinyin, lex.numberedPinyin);
  assert.equal(x.license, 'Apache-2.0');
  assert.equal(blob(original), f.gitBlobSHA1);
  assert.equal(row.sourceAuthor, publisher);
  assert.equal(row.sourceLicense, x.license);
  return {...lex, sourceRepoCommit: aishellCommit, sourceGitBlobSHA: f.gitBlobSHA1,
    sourcePath: x.audio, sourceUrl: f.pinnedRawUrl, sourceBytes: original.length,
    sourceLicense: x.license, sourceAuthor: publisher, speaker: x.speaker,
    originalId: x.id, shardSHA: f.shardSHA, transcript: x.text, originalPinyin: x.pinyin};
}
