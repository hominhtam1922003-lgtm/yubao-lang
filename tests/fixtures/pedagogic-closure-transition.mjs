import assert from 'node:assert/strict';
import fs from 'node:fs';
import {readPedagogicEvent,reversePedagogicSnapshot} from '../../scripts/pedagogic-history.mjs';
const expected={zh:[4458,0,4458,13345],en:[1451,101,1350,4016],'en-AU':[527,19,508,1518],ja:[870,421,368,1063],ko:[922,20,902,2706],th:[619,5,614,1838],de:[733,13,720,2161],fr:[616,20,596,1789]};
function closure(c,m){
 const memo=new Map(),blocked=c.lessons.filter(l=>m.lessonStructuralIssue(c,l,memo)).map(l=>l.id),known=new Set(),done=new Set();
 let changed=true;while(changed){changed=false;for(const l of c.lessons)if(!done.has(l.id)&&!m.lessonPrerequisiteIssue(c,l,known,memo)){for(const id of l.w)known.add(id);done.add(l.id);changed=true;}}
 return {stats:[c.lessons.length,blocked.length,done.size,known.size],blocked,done,known};
}
/** Preserve original Phase10/11 all-book assertions through exact later-event inverse;
 * then independently verify the only authorized new structural difference. */
export function assertPedagogicClosureTransition(m){
 const raw=Object.fromEntries(Object.keys(expected).map(l=>[l,fs.readFileSync('public/data/'+l+'-world-compiled.json')]));
 const event=readPedagogicEvent(),before=reversePedagogicSnapshot(raw);assert.ok(event);
 const alias=event.changes.filter(x=>x.id!==x.newId);assert.deepEqual(alias.map(x=>[x.lang,x.id,x.newId]),[['de','die Mitglied','das Mitglied']]);
 const held=event.changes.filter(x=>x.after.senseReview==='needs-composition-sense-verification');assert.deepEqual(held.map(x=>x.id),['der Nachbar','das Bargeld','barfuß']);
 for(const [lang,e] of Object.entries(expected)){
  const old=closure(JSON.parse(before.raw[lang]),m),current=closure(JSON.parse(raw[lang]),m);
  assert.deepEqual(old.stats,e,'historical '+lang);
  if(lang!=='de'){assert.deepEqual(current.stats,e,'current '+lang);assert.deepEqual(current.blocked,old.blocked);assert.deepEqual(current.done,old.done);assert.deepEqual(current.known,old.known);continue;}
  assert.deepEqual(current.stats,[733,16,717,2152],'current exact DE');
  const three=['r2-t2-u86','r2-t2-u87','r3-t2-u170'];
  assert.deepEqual(current.blocked.filter(id=>!old.blocked.includes(id)),three);assert.deepEqual(old.blocked.filter(id=>!current.blocked.includes(id)),[]);
  assert.deepEqual([...old.done].filter(id=>!current.done.has(id)),three);assert.deepEqual([...current.done].filter(id=>!old.done.has(id)),[]);
  const oldIds=new Set([...old.known].map(id=>id===alias[0].id?alias[0].newId:id));
  assert.deepEqual([...oldIds].filter(id=>!current.known.has(id)),['übertragen','hinlegen','der Nachbar','vollständig','das Bargeld','die Brieftasche','reinstecken','die Aktentasche','barfuß']);
  assert.deepEqual([...current.known].filter(id=>!oldIds.has(id)),[]);
 }
}
