import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const bundled=await build({entryPoints:['src/core/legacyRecovery.ts'],bundle:true,write:false,format:'esm',platform:'node'});
const {recoverOriginalBackup,configured,describeFailure,PROJECT,MAX_BACKUP_CHARACTERS}=await import('data:text/javascript;base64,'+Buffer.from(bundled.outputFiles[0].text).toString('base64'));
const ORIGIN='https://yubao.online';
const now=1700000000,config={apiKey:'AIza'+'0'.repeat(35),projectId:PROJECT};
const token=(uid='student-a',overrides={})=>['eyJhbGciOiJSUzI1NiJ9',Buffer.from(JSON.stringify({
  aud:PROJECT,iss:'https://securetoken.google.com/'+PROJECT,sub:uid,user_id:uid,exp:now+3600,
  firebase:{sign_in_provider:'password'},...overrides})).toString('base64url'),'synthetic'].join('.');
const uid='student-a';
const original=' {\n "schemaVersion":3, "profile": {"name":"Học sinh"}, "progressByLang": {"zh":{"xp": 75}}\n}\n';
const name=uid=>`projects/${PROJECT}/databases/(default)/documents/users/${uid}/yubao_lang/backup_v3`;
const ok=body=>({ok:true,status:200,json:async()=>body});
const err=status=>({ok:false,status,json:async()=>({error:'SENSITIVE fake backend detail'})});
const auth=(id=uid,jwt=token(id))=>ok({localId:id,idToken:jwt,refreshToken:'SENSITIVE MOCK REFRESH'});
const doc=(id=uid,json=original)=>ok({name:name(id),fields:{json:{stringValue:json},updatedAt:{stringValue:'2023-11-14T22:13:20Z'}}});
function fixture(responses=[auth(),doc()],extra={}){
 const calls=[];
 const recover=()=>recoverOriginalBackup({config,origin:ORIGIN,email:'student@example.invalid',password:'SYNTHETIC_PASS',now:()=>now,
  fetcher:async(url,init)=>{calls.push({url,init});const r=responses.shift();if(r instanceof Error)throw r;if(!r)throw Error('Unexpected extra call');return r;},...extra});
 return {calls,recover};
}
test('exact owner document, token only on Google GET, original JSON bytes and version retained',async()=>{
 const f=fixture();const result=await f.recover();
 assert.deepEqual(result,{original,updatedAt:'2023-11-14T22:13:20Z'});
 assert.equal(f.calls.length,2);
 assert.equal(f.calls[0].url,'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+config.apiKey);
 assert.deepEqual(JSON.parse(f.calls[0].init.body),{email:'student@example.invalid',password:'SYNTHETIC_PASS',returnSecureToken:true});
 assert.equal(f.calls[0].init.method,'POST');assert.equal(f.calls[1].init.method,'GET');
 assert.equal(f.calls[1].url,'https://firestore.googleapis.com/v1/'+name(uid));
 assert.deepEqual(f.calls[1].init.headers,{Authorization:'Bearer '+token(),Accept:'application/json'});
 for(const {url,init} of f.calls){assert(!url.includes('SYNTHETIC_PASS'));assert(!url.includes(token()));assert(!JSON.stringify(init.headers).includes('SENSITIVE MOCK REFRESH'));assert.equal(init.cache,'no-store');assert.equal(init.credentials,'omit');assert.equal(init.redirect,'error');assert.equal(init.referrerPolicy,'strict-origin-when-cross-origin');}
});
test('configuration missing, invalid, or different project makes no requests',async()=>{
 for(const c of [undefined,{}, {...config,projectId:'other'},{...config,apiKey:'not-a-web-key'}]){
  const f=fixture([],{config:c});assert.equal(configured(c,ORIGIN),false);await assert.rejects(f.recover,{code:'configuration'});assert.equal(f.calls.length,0);
 }
});
test('missing credentials fail before network',async()=>{
 for(const extra of [{email:''},{password:''},{password:'x'.repeat(4097)}]){const f=fixture([],extra);await assert.rejects(f.recover,{code:'credentials'});assert.equal(f.calls.length,0);}
});
test('invalid owner UID, malformed/mismatched/expired token and other provider stop before Firestore',async()=>{
 for(const r of [auth('../evil'),auth(uid,'bad'),auth(uid,token('student-b')),auth(uid,token(uid,{aud:'other'})),auth(uid,token(uid,{iss:'https://securetoken.google.com/other'})),auth(uid,token(uid,{exp:now})),auth(uid,token(uid,{user_id:'other'})),auth(uid,token(uid,{firebase:{sign_in_provider:'google.com'}})),ok({mfaPendingCredential:'MOCK'})]){
  const f=fixture([r]);await assert.rejects(f.recover,{code:'invalid-auth'});assert.equal(f.calls.length,1);
 }
});
test('failed sign-in, MFA or rate limits never read Firestore or leak backend error details',async()=>{
 for(const [scenario,code] of [[err(400),'sign-in'],[err(429),'rate-limit'],[err(500),'network'],[new Error('SENSITIVE PASSWORD'),'network']]){const f=fixture([scenario]);await assert.rejects(f.recover,e=>e.code===code&&!describeFailure(e).includes('SENSITIVE'));assert.equal(f.calls.length,1);}
});
test('old document missing/denied or bad server returns no data and no retry',async()=>{
 for(const [scenario,code] of [[err(404),'not-found'],[err(401),'denied'],[err(403),'denied'],[err(429),'rate-limit'],[err(500),'network'],[new Error('SENSITIVE ID TOKEN'),'network']]){const f=fixture([auth(),scenario]);await assert.rejects(f.recover,e=>e.code===code&&!describeFailure(e).includes('SENSITIVE'));assert.equal(f.calls.length,2);}
});
test('foreign doc, wrong type, invalid JSON, non-object or too big fail closed',async()=>{
 for(const d of [doc('student-b'),doc(uid,'not JSON'),doc(uid,'[]'),doc(uid,'null'),doc(uid,'{"x":"'+('x'.repeat(2*1024*1024))+'"}'),ok({name:name(uid),fields:{json:{integerValue:'1'}}})]){
  const f=fixture([auth(),d]);await assert.rejects(f.recover,{code:'invalid-backup'});assert.equal(f.calls.length,2);
 }
});
test('no uid input is used, even when an extra owner override is injected',async()=>{
 const f=fixture([auth('actual-owner',token('actual-owner')),doc('actual-owner')],{uid:'victim-id',owner:'victim-id'});
 await f.recover();assert(f.calls[1].url.endsWith('/users/actual-owner/yubao_lang/backup_v3'));assert(!f.calls[1].url.includes('victim'));
});
test('a JSON object without known schemaVersion is returned byte-for-byte; no transformation',async()=>{
 const raw=' { "historical": true, "未知": 1 } ';const f=fixture([auth(),doc(uid,raw)]);assert.equal((await f.recover()).original,raw);
});

test('preview/referrer-less or alternate origins fail closed before auth',async()=>{
 for(const origin of ['https://preview.pages.dev','http://localhost','http://yubao.online','null','https://yubao.online.evil.invalid','']){
  assert.equal(configured(config,origin),false);const f=fixture([],{origin});await assert.rejects(f.recover,{code:'configuration'});assert.equal(f.calls.length,0);
 }
});
test('live 900000-character cap permits exact ASCII and astral Unicode bytes; rejects > cap',async()=>{
 const prefix='{"x":"',suffix='"}';
 for(const char of ['a','漢','😀']){
  const raw=prefix+char.repeat(MAX_BACKUP_CHARACTERS-[...prefix+suffix].length)+suffix;
  const f=fixture([auth(),doc(uid,raw)]);assert.equal((await f.recover()).original,raw);
  const excess=prefix+char.repeat(MAX_BACKUP_CHARACTERS-[...prefix+suffix].length+1)+suffix;
  const bad=fixture([auth(),doc(uid,excess)]);await assert.rejects(bad.recover,{code:'invalid-backup'});
 }
});
test('legacy updatedAt string is displayed only when valid and bounded, original JSON unchanged',async()=>{
 const f=fixture([auth(),ok({name:name(uid),fields:{json:{stringValue:original},updatedAt:{stringValue:'2023-11-14T22:13:20Z'}}})]);assert.deepEqual(await f.recover(),{original,updatedAt:'2023-11-14T22:13:20Z'});
});
