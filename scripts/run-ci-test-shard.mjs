import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
// Recorded timing profile, not a measured speed claim; see evidence.json.
export const PROFILE_ID="public-cdd9bba2-52053427885-tts";
export const UNKNOWN_WEIGHT_MS=60000;
export const FILE_WEIGHTS_MS=Object.freeze({
  "tests/account-isolation.test.mjs": 1969,
  "tests/algorithms-and-engines.test.mjs": 63,
  "tests/au-compound-audio-public.test.mjs": 40470,
  "tests/audio-review-guard-16-public.test.mjs": 66952,
  "tests/audio-review-policy.test.mjs": 1514,
  "tests/backup-import.test.mjs": 133,
  "tests/blitz-review-guard.test.mjs": 1812,
  "tests/bulk-history-cache.test.mjs": 70,
  "tests/bulk-human-plan.test.mjs": 70,
  "tests/character-phase10-public.test.mjs": 3696,
  "tests/corpus-and-pedagogy.test.mjs": 100,
  "tests/corpus-phase1.test.mjs": 252,
  "tests/corpus-phase2.test.mjs": 9464,
  "tests/corpus-phase3.test.mjs": 4219,
  "tests/corpus-phase4-public.test.mjs": 16057,
  "tests/coverage-audio-first-public.test.mjs": 8841,
  "tests/exam-integrity.test.mjs": 5997,
  "tests/human-new4-public.test.mjs": 25277,
  "tests/human-next3-public.test.mjs": 7470,
  "tests/ja-human2-public.test.mjs": 18478,
  "tests/ja-lexical-phase8-public.test.mjs": 21864,
  "tests/ja-tail-audio-public.test.mjs": 2605,
  "tests/lesson-integrity.test.mjs": 19381,
  "tests/mandarin-bulk-queue.test.mjs": 5306,
  "tests/mandarin-excerpt-source.test.mjs": 70,
  "tests/mandarin-human-bulk.test.mjs": 5445,
  "tests/mandarin-human-mixed.test.mjs": 15812,
  "tests/mandarin-human-scale.test.mjs": 19767,
  "tests/mandarin-human-scale2.test.mjs": 11798,
  "tests/mandarin-human-scale3.test.mjs": 2974,
  "tests/mandarin-human-scale4.test.mjs": 2443,
  "tests/mandarin-human-scale5.test.mjs": 15496,
  "tests/mandarin-human47.test.mjs": 11333,
  "tests/mandarin-pitch-batches.test.mjs": 124190,
  "tests/mic-ios-session.test.mjs": 54,
  "tests/multilang-corpora.test.mjs": 358,
  "tests/placement-plan.test.mjs": 2126,
  "tests/placement-ui.test.mjs": 63,
  "tests/profile-rate.test.mjs": 63,
  "tests/progress-display-integrity.test.mjs": 265,
  "tests/progression-and-auth.test.mjs": 61,
  "tests/progression-status-ux.test.mjs": 617,
  "tests/reachability-phase5-public.test.mjs": 64870,
  "tests/reachability-phase6-public.test.mjs": 37272,
  "tests/resume-integrity.test.mjs": 3272,
  "tests/review-repair-integrity.test.mjs": 1448,
  "tests/security-mic-pedagogy-1000.test.mjs": 724,
  "tests/semantic-health-phase7-public.test.mjs": 41174,
  "tests/semantic-phase11-public.test.mjs": 4368,
  "tests/semantic-phase9-ten-public.test.mjs": 13398,
  "tests/shelf-lazy-corpus.test.mjs": 63,
  "tests/specific-prerequisite-closure.test.mjs": 318,
  "tests/study-session.test.mjs": 70,
  "tests/topic-data-integrity-public.test.mjs": 75838,
  "tests/topic-integrity-runtime.test.mjs": 53,
  "tests/topic-target-pilot.test.mjs": 1419,
  "tests/tts-only-policy.test.mjs": 3541,
  "tests/ui-navigation-accessibility.test.mjs": 70,
  "tests/worker-auth-api.test.mjs": 158,
  "tests/zh-supplement.test.mjs": 82
});
const pattern=/^tests\/[a-zA-Z0-9_-]+\.test\.mjs$/;
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const compare=(a,b)=>a<b?-1:a>b?1:0;
export function parseTestCommand(script){
 if(typeof script!=='string')throw Error('Missing npm test');
 const t=script.trim().split(/\s+/);
 if(t.shift()!=='node'||t.shift()!=='--test'||t.length<3||t.some(p=>!pattern.test(p))||new Set(t).size!==t.length)throw Error('Unsafe/duplicate/unsupported npm test command');
 return t;
}
export function weightFor(file){
 if(typeof file!=='string'||!pattern.test(file))throw Error('Unsafe test file path');
 return Object.hasOwn(FILE_WEIGHTS_MS,file)?FILE_WEIGHTS_MS[file]:UNKNOWN_WEIGHT_MS;
}
export function validatePlan(files,plan){
 if(typeof files==='string')files=parseTestCommand(files);
 if(!Array.isArray(files)||files.length<3||files.some(f=>typeof f!=='string'||!pattern.test(f))||new Set(files).size!==files.length)throw Error('Unsafe/duplicate expected npm test path');
 if(!Array.isArray(plan)||plan.length!==3||plan.some(s=>!Array.isArray(s)||!s.length))throw Error('Require three nonempty shards');
 const flat=plan.flat(),expected=new Set(files),actual=new Set(flat);
 if(actual.size!==flat.length||flat.length!==files.length||flat.some(f=>!expected.has(f))||files.some(f=>!actual.has(f)))throw Error('Missing, extra or duplicate npm test path');
 return {count:files.length,shardSizes:plan.map(x=>x.length),planSha256:digest(plan)};
}
export function partition(script){
 const files=parseTestCommand(script),plan=[[],[],[]],estimatedMs=[0,0,0];
 // Longest-processing time first; stable path and lower shard index ties.
 for(const f of [...files].sort((a,b)=>weightFor(b)-weightFor(a)||compare(a,b))){
  const i=estimatedMs.indexOf(Math.min(...estimatedMs));plan[i].push(f);estimatedMs[i]+=weightFor(f);
 }
 return {files,plan,...validatePlan(files,plan),estimatedMs,unknownFiles:files.filter(f=>!Object.hasOwn(FILE_WEIGHTS_MS,f)).sort(compare),profile:PROFILE_ID};
}
function main(args){
 const p=partition(JSON.parse(fs.readFileSync('package.json','utf8')).scripts.test);
 for(const f of p.files)if(!fs.existsSync(f)||!fs.statSync(f).isFile())throw Error('Missing test file '+f);
 console.log(JSON.stringify({count:p.count,shardSizes:p.shardSizes,planSha256:p.planSha256,estimatedMs:p.estimatedMs,unknownFiles:p.unknownFiles,profile:p.profile}));
 if(args.length===1&&args[0]==='--dry-run'){console.log(JSON.stringify(p.plan));return 0;}
 if(args.length!==1||!/^--shard=[123]$/.test(args[0]))throw Error('Use --dry-run or --shard=1|2|3');
 const i=Number(args[0].at(-1))-1;
 console.log('Executing shard '+(i+1)+': '+p.plan[i].join(' '));
 const r=spawnSync(process.execPath,['--test',...p.plan[i]],{stdio:'inherit',windowsHide:true});
 if(r.error)throw r.error;if(r.signal)throw Error('Test process terminated by '+r.signal);return r.status===0?0:(r.status??1);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){try{process.exitCode=main(process.argv.slice(2));}catch(e){console.error(e.message);process.exitCode=1;}}
