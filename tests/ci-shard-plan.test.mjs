import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {partition,parseTestCommand} from '../scripts/run-ci-test-shard.mjs';
test('ordinary public npm manifest includes exact course and planner integration regressions once, every test is partitioned',()=>{
 const c=JSON.parse(fs.readFileSync('package.json','utf8')).scripts.test,p=partition(c),expected=parseTestCommand(c);
 assert.ok(expected.includes('tests/pedagogic-deau.test.mjs'));assert.ok(expected.includes('tests/ci-shard-plan.test.mjs'));
 assert.equal(new Set(p.plan.flat()).size,expected.length);assert.deepEqual(p.plan.flat().sort(),[...expected].sort());assert.ok(expected.every(f=>fs.statSync(f).isFile()));
});
