import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=b=>createHash('sha256').update(b).digest('hex'),buf=x=>Buffer.from(JSON.stringify(x));
const eventPath='tests/fixtures/pedagogic-deau-public-event.json';
const EVENT_SHA='f4e54067af339fee2aba6c5406a0d1585aa6f35400889e5a49f1f73cc8c68c17';
const librarySemantic=x=>{const {generatedAt,...rest}=x;return sha(buf(rest));};
export function readPedagogicEvent(root=process.cwd()){
 const f=path.join(root,eventPath);if(!fs.existsSync(f))return null;
 const e=JSON.parse(fs.readFileSync(f,'utf8'));assert.equal(sha(buf(e)),EVENT_SHA,'exact approved DE/AU pedagogic event drift');return e;
}
export function reversePedagogicSnapshot(raw={},root=process.cwd()){
 const e=readPedagogicEvent(root);if(!e)return {raw,corpora:{},library:null};
 const mf=fs.readFileSync(path.join(root,'public/data/audio-manifest.json'),'utf8').replace(/\r?\n$/,'');
 assert.equal(sha(mf),e.manifestSHA,'pedagogic manifest immutable');
 const library=JSON.parse(fs.readFileSync(path.join(root,'public/data/library-manifest.json'),'utf8'));
 assert.equal(librarySemantic(library),e.afterLibrarySemanticSHA,'active pedagogic library drift');
 assert.equal(librarySemantic(e.beforeLibrary),e.beforeLibrarySemanticSHA,'prior pedagogic library drift');
 const docs={},derived={...raw},corpora={};
 for(const [lang,h]of Object.entries(e.languages)){
  const current=fs.readFileSync(path.join(root,'public/data',lang+'-world-compiled.json'));
  assert.equal(sha(current),h.afterSHA,'active pedagogic corpus drift '+lang);docs[lang]=JSON.parse(current);
 }
 for(const row of e.changes){
  const a=docs[row.lang].atoms;assert.deepEqual(a[row.newId],row.after,'active exact row '+row.newId);
  if(row.newId!==row.id)assert.ok(!Object.hasOwn(a,row.id),'duplicate alias');
  docs[row.lang].atoms=Object.fromEntries(Object.entries(a).map(([k,v])=>k===row.newId?[row.id,structuredClone(row.before)]:[k,v]));
 }
 for(const row of e.members){const ls=docs[row.lang].lessons,i=ls.findIndex(l=>l.id===row.id);assert.ok(i>=0);assert.deepEqual(ls[i],row.after);ls[i]=structuredClone(row.before);}
 for(const [lang,d]of Object.entries(docs)){
  const b=buf(d),h=e.languages[lang];assert.equal(sha(b),h.beforeSHA,'prior pedagogic corpus exact inverse '+lang);corpora[lang]=b;
  if(raw[lang]&&sha(raw[lang])===h.afterSHA)derived[lang]=b;
 }
 return {raw:derived,corpora,library:e.beforeLibrary};
}
/** Special audit identity only: immutable old audio is pending and cannot play. All other byte, path and manifest checks remain. */
export function pendingPedagogicAlias(lang,id,atom,row,root=process.cwd()){
 if(lang!=='de'||id!=='das Mitglied'||atom.audioReview!=='needs-phonetic-verification')return false;
 const e=readPedagogicEvent(root);if(!e)return false;
 const r=e.changes.find(x=>x.lang==='de'&&x.newId===id),m=e.audio.find(x=>x.lang==='de'&&x.newId===id);
 return JSON.stringify(r.after)===JSON.stringify(atom)&&JSON.stringify(m.row)===JSON.stringify(row);
}
