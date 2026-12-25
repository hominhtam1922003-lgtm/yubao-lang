import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {build} from 'esbuild';
const out=await build({entryPoints:['src/core/lessonIntegrity.ts'],bundle:true,format:'esm',platform:'node',write:false});
const {isUsableExample,exactComponents}=await import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].text).toString('base64'));
const load=l=>JSON.parse(fs.readFileSync('public/data/'+l+'-world-compiled.json','utf8'));
const langs=['zh','en','en-AU','ja','ko','th','de','fr'];
const lexicalPhrase=s=>String(s??'').normalize('NFC').trim().replace(/^[\p{P}\s]+|[\p{P}\s]+$/gu,'').toLocaleLowerCase();
test('phase 1: quarantined examples cannot be used and mismatched phonetics fail closed',()=>{
  let flagged=0;
  for(const l of langs)for(const [id,a] of Object.entries(load(l).atoms)){
    if(a.exReview){flagged++;assert.equal(isUsableExample(id,a),false,l+' '+id);}
    if(lexicalPhrase(a.ex?.[0])!==lexicalPhrase(id)&&a.ex?.[1]===a.p)assert.equal(isUsableExample(id,a),false,l+' '+id);
  }
  assert.ok(flagged>13000);
  assert.equal(isUsableExample('x',{p:'x',ex:['example x','abc','dịch',''],exReview:'template'}),false);
  assert.equal(isUsableExample('x',{p:'x',ex:['example x','x','dịch','']}),false);
});
test('phase 1: transparent roots are explicit and earlier, not self references',()=>{
  const c=load('zh'),p=new Map(c.lessons.flatMap((l,i)=>l.w.map(k=>[k,i])));
  for(const id of ['爸爸','妈妈','学生','老师','火车','汽车','飞机','机场','医院','医生','天气','雨水','书店','学校','汉字','中文','明天','今天','昨天','白天']){
    assert.deepEqual(c.atoms[id].parts,Array.from(id));
    assert.deepEqual(exactComponents(c,id),Array.from(id));
    for(const root of c.atoms[id].parts)assert.ok(p.get(root)<p.get(id));
  }
});
test('phase 1: repaired common English function words, real examples, differentiated AU pronunciation',()=>{
 for(const l of ['en','en-AU']){
   const d=load(l);
   for(const k of ['a','an','the','need','help','please','i','air']){
     assert.ok(isUsableExample(k,d.atoms[k]),l+k);
     assert.equal(d.atoms[k].ex[3],'');
     assert.ok(d.atoms[k].a.startsWith('/audio/v1/'+l+'/'));
   }
   assert.match(d.atoms.the.hv,/Mạo từ xác định/);
   assert.match(d.atoms.a.hv,/Mạo từ bất định/);
   assert.match(d.atoms.i.v,/viết hoa I/);
 }
 assert.equal(load('en-AU').atoms.air.p,'/eː/');
 assert.equal(load('en').atoms.air.p,'/ɛr/');
});
test('phase 1: audited tags and counts consistent, mixed revised lessons not falsely categorized',()=>{
 const c=load('en-AU');
 assert.deepEqual(c.atoms.hospital.th,['health']);
 assert.deepEqual(c.atoms.train.th,['city']);
 assert.deepEqual(c.atoms.today.th,['time']);
 for(const t of c.themes){
   assert.equal(t.wordCount,Object.values(c.atoms).filter(a=>a.th?.includes(t.id)).length);
   assert.equal(t.lessonCount,c.lessons.filter(l=>l.w.every(id=>c.atoms[id].th.includes(t.id)&&!c.atoms[id].themeReview)).length);
 }
 for(const k of ['hospital','train','today','doctor','bus','cash','food','home','work']) {
   for(const l of c.lessons.filter(l=>l.w.includes(k))) if(l.th)assert.ok(l.w.every(id=>c.atoms[id].th.includes(l.th)));
 }
});
