import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {verifyArtifact,allowedFile} from './verify-release-artifact.mjs';
const commit='a'.repeat(40);function fixture(){const root=fs.mkdtempSync(path.join(os.tmpdir(),'moc-release-artifact-test-'));fs.mkdirSync(path.join(root,'assets'));fs.writeFileSync(path.join(root,'index.html'),'<script src="/assets/index-a.js"></script><link href="/assets/index-a.css" rel="stylesheet">');fs.writeFileSync(path.join(root,'assets','index-a.js'),'js');fs.writeFileSync(path.join(root,'assets','index-a.css'),'css');return root;}
test('exact commit deterministic digest and byte tamper detected',()=>{const r=fixture();try{const a=verifyArtifact(r,commit),b=verifyArtifact(r,commit);assert.deepEqual(a,b);assert.equal(a.files,3);fs.writeFileSync(path.join(r,'assets','index-a.js'),'changed');assert.notEqual(verifyArtifact(r,commit).treeSha256,a.treeSha256);assert.throws(()=>verifyArtifact(r,'main'),/Exact commit/);}finally{for(const f of ['index.html','assets/index-a.js','assets/index-a.css'])fs.unlinkSync(path.join(r,f));fs.rmdirSync(path.join(r,'assets'));fs.rmdirSync(r);}});
test('unknown root file private docs and env denied',()=>{const r=fixture();try{fs.mkdirSync(path.join(r,'docs'));assert.throws(()=>verifyArtifact(r,commit),/Unexpected runtime root/);fs.rmdirSync(path.join(r,'docs'));fs.writeFileSync(path.join(r,'assets','.env'),'fixture');assert.throws(()=>verifyArtifact(r,commit),/Unsafe artifact/);fs.unlinkSync(path.join(r,'assets','.env'));}finally{for(const f of ['index.html','assets/index-a.js','assets/index-a.css'])fs.unlinkSync(path.join(r,f));fs.rmdirSync(path.join(r,'assets'));fs.rmdirSync(r);}});

test('one exact zero-byte legacy unreferenced French asset allowed; mutation or another trim name denied',()=>{const r=fixture(),dir=path.join(r,'audio','v1','fr','words');fs.mkdirSync(dir,{recursive:true});const f=path.join(dir,'671774113b780dee9637.mp3.trim.mp3');try{fs.writeFileSync(f,'');assert.equal(verifyArtifact(r,commit).files,4);fs.writeFileSync(f,'changed');assert.throws(()=>verifyArtifact(r,commit),/Legacy empty/);fs.unlinkSync(f);const bad=path.join(dir,'aabbccddeeff00112233.mp3.trim.mp3');fs.writeFileSync(bad,'');assert.throws(()=>verifyArtifact(r,commit),/Unapproved runtime/);fs.unlinkSync(bad);}finally{if(fs.existsSync(f))fs.unlinkSync(f);for(const d of [dir,path.dirname(dir),path.dirname(path.dirname(dir)),path.join(r,'audio')])fs.rmdirSync(d);for(const f of ['index.html','assets/index-a.js','assets/index-a.css'])fs.unlinkSync(path.join(r,f));fs.rmdirSync(path.join(r,'assets'));fs.rmdirSync(r);}});

test('dist copied public source inventory must match exact bytes; lean mirror may omit audio only',()=>{const r=fixture(),pub=fs.mkdtempSync(path.join(os.tmpdir(),'moc-public-source-test-'));try{fs.writeFileSync(path.join(pub,'sw.js'),'state');assert.throws(()=>verifyArtifact(r,commit,{publicRoot:pub}),/Copied public file differs/);fs.writeFileSync(path.join(r,'sw.js'),'state');assert.doesNotThrow(()=>verifyArtifact(r,commit,{publicRoot:pub}));fs.writeFileSync(path.join(r,'sw.js'),'other');assert.throws(()=>verifyArtifact(r,commit,{publicRoot:pub}),/Copied public file differs/);}finally{fs.unlinkSync(path.join(pub,'sw.js'));fs.rmdirSync(pub);fs.unlinkSync(path.join(r,'sw.js'));for(const f of ['index.html','assets/index-a.js','assets/index-a.css'])fs.unlinkSync(path.join(r,f));fs.rmdirSync(path.join(r,'assets'));fs.rmdirSync(r);}});

test('only exact 41 reviewed antique artwork filenames accepted; copy identity still required for primary and mirror',()=>{
 const prefix='images/antique-editions-v2/';
 const allowed=[...['zh','en','au','ja','ko','th','de','fr'].flatMap(lang=>['front','back','spine','thumb','rear'].map(face=>prefix+lang+'-'+face+'.webp')),prefix+'archive-background.webp'];
 assert.equal(new Set(allowed).size,41);for(const file of allowed)assert.equal(allowedFile(file),true,file);
 const rejected=[prefix+'es-front.webp',prefix+'en-AU-thumb.webp',prefix+'zh-side.webp',prefix+'zh-front.jpg',prefix+'zh-front.webp.bak',prefix+'ZH-front.webp',prefix+'zh-front.WEBP',prefix+'archive-background.png',prefix+'other.webp',prefix+'es-rear.webp',prefix+'zh-rear.jpg',prefix+'nested/zh-rear.webp',prefix+'zh-rear.webp.bak',prefix+'nested/zh-front.webp','images/antique-editions-v3/zh-front.webp','images/zh-front.webp','images/antique-editions-v2x/zh-front.webp'];
 for(const file of rejected)assert.equal(allowedFile(file),false,file);
 const r=fixture(),pub=fs.mkdtempSync(path.join(os.tmpdir(),'moc-antique-public-test-'));
 try{
  for(const root of [r,pub]){
   fs.mkdirSync(path.join(root,prefix),{recursive:true});
   for(const file of allowed)fs.writeFileSync(path.join(root,file),'fixture:'+file);
  }
  assert.equal(verifyArtifact(r,commit,{publicRoot:pub}).files,44);
  assert.equal(verifyArtifact(r,commit,{publicRoot:pub,mirror:true}).files,44);
  const changed=path.join(r,allowed[0]);fs.writeFileSync(changed,'changed');
  for(const mirror of [false,true])assert.throws(()=>verifyArtifact(r,commit,{publicRoot:pub,mirror}),/Copied public file differs/);
  fs.writeFileSync(changed,'fixture:'+allowed[0]);
  const extra=path.join(r,rejected[0]);fs.writeFileSync(extra,'unexpected');
  assert.throws(()=>verifyArtifact(r,commit,{publicRoot:pub}),/Unapproved runtime file/);
  fs.unlinkSync(extra);
  fs.unlinkSync(changed);assert.throws(()=>verifyArtifact(r,commit,{publicRoot:pub}),/Copied public file differs/);
 }finally{fs.rmSync(r,{recursive:true,force:true});fs.rmSync(pub,{recursive:true,force:true});}
});
