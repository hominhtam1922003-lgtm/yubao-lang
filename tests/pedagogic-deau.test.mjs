import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {createHash} from 'node:crypto';import {build} from 'esbuild';
import {readPedagogicEvent,reversePedagogicSnapshot,pendingPedagogicAlias} from '../scripts/pedagogic-history.mjs';
import {readPolicyHumanSnapshot,readTtsPolicy} from '../scripts/tts-policy-history.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),sha=b=>createHash('sha256').update(b).digest('hex');
const langs=['zh','en','en-AU','ja','ko','th','de','fr'],raw=Object.fromEntries(langs.map(l=>[l,fs.readFileSync('public/data/'+l+'-world-compiled.json')]));
const e=readPedagogicEvent(),inv=reversePedagogicSnapshot(raw),c=JSON.parse(raw.de),prior=JSON.parse(inv.raw.de),manifest=read('public/data/audio-manifest.json');
const bundle=await build({stdin:{contents:"export * from './src/core/worldStore';export * from './src/core/lessonIntegrity';export * from './src/core/audioReviewPolicy';export * from './src/core/examEngine';export * from './src/core/storageOwner';",resolveDir:process.cwd()},bundle:true,format:'esm',platform:'node',write:false});
const r=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
test('exact pedagogic inverse, historic TTS event and all existing byte/archive checks',()=>{
 const p=readTtsPolicy();for(const l of langs)if(p.languages[l])assert.equal(sha(inv.raw[l]),p.languages[l].afterSHA);
 const before=readPolicyHumanSnapshot(raw);assert.equal(Object.keys(before.manifest.files).length,Object.keys(manifest.files).length);
 assert.equal(e.changes.length,9);assert.equal(e.members.length,2);
 for(const l of langs){const a=JSON.parse(raw[l]),b=JSON.parse(inv.raw[l]);assert.equal(Object.keys(a.atoms).length,Object.keys(b.atoms).length);assert.deepEqual(a.lessons.map(x=>[x.id,x.u,x.tu,x.r,x.t]),b.lessons.map(x=>[x.id,x.u,x.tu,x.r,x.t]));}
});
test('six actual bytes unchanged, just wrong old article audio held, existing other playback preserved',()=>{
 for(const x of e.audio){const a=JSON.parse(raw[x.lang]),b=a.atoms[x.newId],old=x.row,key=old.relPath.split('/').at(-1).slice(0,-4);assert.deepEqual(manifest.files[key],old);assert.equal(sha(fs.readFileSync('public'+old.relPath)),old.sha256);r.registerCorpusAudioReview(a);
 if(x.id!==x.newId){assert.ok(pendingPedagogicAlias(x.lang,x.newId,b,old));assert.equal(pendingPedagogicAlias(x.lang,x.newId,{...b,audioReview:undefined},old),false);assert.equal(r.isPendingAudioPlayback(x.id,undefined,a.bcp47),true);assert.equal(r.isPendingAudioPlayback(x.newId,b.a,a.bcp47),true);assert.equal(r.getExamAtomAudioPath(b,x.lang),null);assert.equal(r.getExamAudioPath(old.relPath,x.lang),null);assert.equal(r.getExamAudioPath(old.relPath.toUpperCase()+'?v=ms70',x.lang),null);assert.equal(r.isPendingAudioPath(old.relPath.toUpperCase()+'?v=ms70'),true);}
 else {assert.equal(b.audioReview,undefined);assert.equal(b.audioVerification,undefined);assert.equal(r.isPendingAudioPlayback(x.newId,b.a,a.bcp47),false);assert.ok(r.getExamAtomAudioPath(b,x.lang));}
 }
});
test('all three false dependencies held and no invented component or collateral hold',()=>{
 const names=['der Nachbar','das Bargeld','barfuß'];for(const id of names){assert.deepEqual(c.atoms[id].parts,prior.atoms[id].parts);assert.ok(r.atomStructuralIssue(c,id));}
 const added=prior.lessons.filter(l=>!r.lessonStructuralIssue(prior,l)).filter(l=>r.lessonStructuralIssue(c,c.lessons.find(x=>x.id===l.id))).map(l=>l.id);
 assert.deepEqual(added,['r2-t2-u86','r2-t2-u87','r3-t2-u170']);assert.equal(r.atomStructuralIssue(c,'der Barmann'),null);
});
test('owner profile migration, demotion/provisional and old history/XP immutable; actual reassess completion adds zero XP',()=>{
 const m=new Map();globalThis.localStorage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
 const old='die Mitglied',id='das Mitglied',lesson=c.lessons.find(l=>l.id==='r4-t1-u426');
 r.setActiveProgressProfileId('de-alias-A');const base=r.loadProgress('de'),p={...base,xp:999,verifiedAtoms:['die Million',old,'die Mitte'],completedLessonIds:[lesson.id],demotedAtoms:[old],provisionalAtoms:[old],bookmarkedAtoms:[old],reassessedSenseKeys:[r.correctedSenseKey(old,prior.atoms[old])],fsrsDueByAtom:{[old]:'2027-01-01'},confusionPairs:{[old]:{'die Bar':2}}};
 r.saveProgress(p,'de');assert.deepEqual(r.loadProgress('de').verifiedAtoms,p.verifiedAtoms);assert.equal(r.confirmCanonicalGermanCorpus(c),true);const q=r.loadProgress('de');assert.equal(q.xp,999);assert.deepEqual(q.completedLessonIds,p.completedLessonIds);assert.deepEqual(q.demotedAtoms,[id]);assert.deepEqual(q.provisionalAtoms,[id]);assert.deepEqual(q.bookmarkedAtoms,[id]);assert.ok(q.verifiedAtoms.includes(id));assert.equal(r.verifiedStudyAtoms(c,q).has(id),false);
 const noFlags={...q,demotedAtoms:[],provisionalAtoms:[]};assert.equal(r.verifiedStudyAtoms(c,noFlags).has(id),false);const done=r.completeLesson(noFlags,lesson,'de',c);assert.equal(done.xp,999);assert.ok(r.verifiedStudyAtoms(c,done).has(id));assert.equal(r.migrateGermanMemberAlias(done),done);
 const conflict={...p,fsrsDueByAtom:{[old]:'2027-01-01',[id]:'2028-01-01'}};assert.equal(r.migrateGermanMemberAlias(conflict),conflict);
 r.setActiveProgressProfileId('de-alias-B');r.saveProgress(p,'de');assert.deepEqual(r.loadProgress('de').verifiedAtoms,p.verifiedAtoms);
 r.setStorageOwner({mode:'account',id:'synthetic-A'});r.setActiveProgressProfileId('default');r.saveProgress(p,'de');assert.equal(r.confirmCanonicalGermanCorpus(c),true);assert.ok(r.loadProgress('de').verifiedAtoms.includes(id));
 r.setStorageOwner({mode:'account',id:'synthetic-B'});r.setActiveProgressProfileId('default');r.saveProgress(p,'de');assert.deepEqual(r.loadProgress('de').verifiedAtoms,p.verifiedAtoms);assert.equal(r.confirmCanonicalGermanCorpus(c),true);assert.ok(r.loadProgress('de').verifiedAtoms.includes(id));
 const equalCollision={...p,fsrsDueByAtom:{[old]:'2027-01-01',[id]:'2027-01-01'}};assert.equal(r.migrateGermanMemberAlias(equalCollision),equalCollision);
 const mixed={...p,verifiedAtoms:[id],demotedAtoms:[old],provisionalAtoms:[],reassessedSenseKeys:[r.correctedSenseKey(id,c.atoms[id])]};assert.equal(r.migrateGermanMemberAlias(mixed),mixed);assert.equal(r.verifiedStudyAtoms(c,mixed).has(id),false);assert.equal(r.evaluateLessons(c,mixed,'ring-wave').statusByLesson.get(lesson.id),'locked');assert.equal(r.completeLesson(mixed,lesson,'de',c),mixed);
 for(const x of e.changes.slice(0,6)){const doc=JSON.parse(raw[x.lang]);assert.equal(r.isUsableExample(x.newId,doc.atoms[x.newId]),false);}
 r.setStorageOwner({mode:'account',id:'synthetic-denial'});r.setActiveProgressProfileId('default');r.saveProgress(p,'de');const beforeDenied=new Map(m);assert.equal(r.confirmCanonicalGermanCorpus(c),true);const originalWrite=globalThis.localStorage.setItem;globalThis.localStorage.setItem=()=>{throw Error('quota')};assert.deepEqual(r.loadProgress('de').verifiedAtoms,p.verifiedAtoms);assert.deepEqual(m,beforeDenied);globalThis.localStorage.setItem=originalWrite;
 r.setStorageOwner(null);delete globalThis.localStorage;
});
