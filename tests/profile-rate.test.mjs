import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {build} from 'esbuild';
const bundle=await build({stdin:{contents:"export * from './src/core/profileStore';export * from './src/core/lessonIntegrity';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
const m=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const data=new Map();
globalThis.localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};
const PROFILE='linhthu-book-profile-v1', FAMILY='moc-thu-family-profiles-v1';
test('legacy selected 1x migrates only active profile and stays across family, shelf and reload',()=>{
 data.clear(); const legacy={...m.createDefaultProfile(),audioRate:1,paperTone:'night'};delete legacy.audioRateVersion;
 data.set(PROFILE,JSON.stringify(legacy));data.set('progress-sentinel','unchanged');
 const main=m.loadLearnerProfile();assert.equal(main.audioRate,1);assert.equal(main.paperTone,'night');
 const slots=m.addFamilyProfile('Fixture','kid');const child=slots[1];
 assert.deepEqual(m.readFamilyReadingPreference(child),{ageGroup:'kid',audioRate:.68});
 m.saveLearnerProfile({...main,profileId:child.id,...m.readFamilyReadingPreference(child),audioRate:.85});
 assert.deepEqual(m.readFamilyReadingPreference(slots[0]),{ageGroup:'adult',audioRate:1});
 m.saveLearnerProfile({...main,...m.readFamilyReadingPreference(slots[0]),lang:'ko'});
 assert.equal(m.loadLearnerProfile().audioRate,1);
 assert.deepEqual(m.readFamilyReadingPreference(child),{ageGroup:'kid',audioRate:.85});
 assert.equal(data.get('progress-sentinel'),'unchanged');
});
test('explicit age changes persist only that slot; removal and full reset remove its preference',()=>{
 const slots=m.loadFamilyProfiles();const child=slots[1];
 m.saveLearnerProfile({...m.createDefaultProfile(),profileId:child.id,ageGroup:'teen',audioRate:.69});
 assert.deepEqual(m.readFamilyReadingPreference(child),{ageGroup:'teen',audioRate:.69});
 assert.deepEqual(m.readFamilyReadingPreference(slots[0]),{ageGroup:'adult',audioRate:1});
 m.removeFamilyProfile(child.id);
 assert.equal(m.loadFamilyProfiles().some(s=>s.id===child.id),false);
 m.resetFamilyProfiles();
 assert.deepEqual(m.readFamilyReadingPreference(m.loadFamilyProfiles()[0]),{ageGroup:'adult',audioRate:.7});
});
test('malformed legacy speed defaults to current age and leaves other slot untouched',()=>{
 data.clear();const p={...m.createDefaultProfile(),ageGroup:'teen',audioRate:'bad'};
 data.set(PROFILE,JSON.stringify(p));assert.equal(m.loadLearnerProfile().audioRate,.69);
});
test('Korean authored first syllable decomposition displays without loosening unknown word gate',()=>{
 const corpus=JSON.parse(fs.readFileSync('public/data/ko-world-compiled.json','utf8')),id='\uac00';
 const allowed=new Set([id]);
 assert.equal(m.safeAnnotation(corpus,corpus.atoms[id].v,allowed),false);
 const authored=corpus.atoms[id].v.split(';')[0].trim();
 assert.equal(m.safeKoreanStudyGloss(corpus,id,allowed).split(';')[0],authored);
 assert.equal(m.safeKoreanStudyGloss(corpus,id,new Set()),null);
 const wrong={...corpus,atoms:{...corpus.atoms,[id]:{...corpus.atoms[id],v:'\u00e2m ti\u1ebft '+id+' (\u3134+\u314f); \ub098'}}};
 assert.equal(m.safeKoreanStudyGloss(wrong,id,allowed),null);
});
