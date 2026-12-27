import test from 'node:test';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const source = fs.readFileSync('public/sw.js','utf8');
async function run(source, path, {range=null, cached=null, offline=false, status=200, failPut=false, failOpen=false, failMatch=false, networkHeaders={}, mode='cors', method='GET', extraHeaders={}}={}) {
  let handlers={},put=[],fetches=0; let cache={match:async()=>{if(failMatch)throw Error('cache match');return cached?.clone();},keys:async()=>[],delete:async()=>true,put:async(req,res)=>{put.push(res.status);if(failPut||res.status===206)throw Error('cache reject');}};
  vm.runInNewContext(source,{self:{location:{origin:'https://test.invalid'},addEventListener:(n,f)=>handlers[n]=f},caches:{open:async()=>{if(failOpen)throw Error('cache open');return cache;},match:async()=>cached?.clone()},fetch:async()=>{fetches++;if(offline)throw Error('offline');return new Response(new Uint8Array([1,2,3,4]),{status,headers:{'Content-Type':'audio/mpeg',...networkHeaders}})},Response,Headers,URL});
  let p;handlers.fetch({request:{method,url:'https://test.invalid'+path,mode,headers:new Headers({...extraHeaders,...(range?{Range:range}:{})})},respondWith:x=>p=x});
  return {response:p?await p:null,put,fetches};
 }
 const a='/audio/v1/zh/words/a.mp3';
 const full=()=>new Response(new Uint8Array([10,20,30,40,50]),{status:200,headers:{'Content-Type':'audio/mpeg'}});
test("network range 206 not cached", async () => {
 const out=await run(source,a,{range:'bytes=0-1',status:206});assert.equal(out.response.status,206);assert.deepEqual(out.put,[]);
});
test("offline cached range exact 206 and content headers", async () => {
 const out=await run(source,a,{range:'bytes=0-1',cached:full(),offline:true});assert.equal(out.response.status,206);assert.equal(out.response.headers.get('Content-Range'),'bytes 0-1/5');assert.equal(out.response.headers.get('Content-Length'),'2');assert.equal(out.response.headers.get('Content-Type'),'audio/mpeg');assert.equal(out.response.headers.get('Accept-Ranges'),'bytes');assert.deepEqual([...new Uint8Array(await out.response.arrayBuffer())],[10,20]);assert.equal(out.fetches,0);
});
test("suffix byte range", async () => {
 const out=await run(source,a,{range:'bytes=-2',cached:full(),offline:true});assert.equal(out.response.headers.get('Content-Range'),'bytes 3-4/5');
});
test("open-ended byte range", async () => {
 const out=await run(source,a,{range:'bytes=3-',cached:full(),offline:true});assert.equal(out.response.headers.get('Content-Range'),'bytes 3-4/5');
});
test("unsatisfiable range gives 416", async () => {
 const out=await run(source,a,{range:'bytes=6-7',cached:full(),offline:true});assert.equal(out.response.status,416);assert.equal(out.response.headers.get('Content-Range'),'bytes */5');
});
test("multipart passes through network", async () => {
 const out=await run(source,a,{range:'bytes=1-2,3-4',cached:full(),status:206});assert.equal(out.fetches,1);assert.deepEqual(out.put,[]);
});
test("offline full cache hit", async () => {
 const out=await run(source,a,{cached:full(),offline:true});assert.equal(out.response.status,200);assert.equal(out.fetches,0);
});
test("uncached offline audio returns 503", async () => {
 const out=await run(source,a,{offline:true});assert.equal(out.response.status,503);
});
test("cache quota failure preserves 200", async () => {
 const out=await run(source,a,{failPut:true});assert.equal(out.response.status,200);assert.deepEqual(out.put,[200]);
});
test("unexpected 206 never stored", async () => {
 const out=await run(source,a,{status:206});assert.equal(out.response.status,206);assert.deepEqual(out.put,[]);
});
test("versioned data cache failure preserves network", async () => {
 const out=await run(source,'/data/zh.json?v=abc',{failPut:true});assert.equal(out.response.status,200);
});
test("uncached offline asset returns 503", async () => {
 const out=await run(source,'/assets/missing.js',{offline:true});assert.equal(out.response.status,503);
});
test("uncached offline route returns 503", async () => {
 const out=await run(source,'/missing-route',{offline:true,mode:'navigate'});assert.equal(out.response.status,503);
});
test("auth API bypass", async () => {
 const out=await run(source,'/api/auth/session');assert.equal(out.response,null);assert.equal(out.fetches,0);
});
test("encoded representation passes through", async () => {
 const out=await run(source,a,{range:'bytes=0-1',cached:new Response(new Uint8Array([1,2]),{headers:{'Content-Encoding':'gzip'}}),status:206});assert.equal(out.fetches,1);assert.deepEqual(out.put,[]);
});
test("conditional Range passes through", async () => {
 const out=await run(source,a,{range:'bytes=0-1',cached:full(),extraHeaders:{'If-Range':'\"old\"'},status:206});assert.equal(out.fetches,1);
});
test("HEAD bypass", async () => {
 const out=await run(source,a,{method:'HEAD'});assert.equal(out.response,null);
});
test("POST bypass", async () => {
 const out=await run(source,a,{method:'POST'});assert.equal(out.response,null);
});

test('malformed full status 200 with Content-Range is never served from cache or cached',async()=>{
 const malformed=new Response(new Uint8Array([10,20]),{status:200,headers:{'Content-Range':'bytes 0-1/5'}});
 for(const options of [{},{range:'bytes=0-1',status:206}]){
  const result=await run(source,a,{cached:malformed,...options});assert.equal(result.fetches,1);assert.equal(result.response.status,options.status||200);
 }
 const offline=await run(source,a,{cached:malformed,offline:true});assert.equal(offline.response.status,503);
 const net=await run(source,a,{networkHeaders:{'Content-Range':'bytes 0-1/5'}});assert.equal(net.response.status,200);assert.deepEqual(net.put,[]);
});
for(const option of ['failOpen','failMatch'])test('audio '+option+' preserves valid network response and explicit offline miss',async()=>{
 const result=await run(source,a,{[option]:true});assert.equal(result.response.status,200);assert.equal(result.fetches,1);assert.deepEqual([...new Uint8Array(await result.response.arrayBuffer())],[1,2,3,4]);
 const miss=await run(source,a,{[option]:true,offline:true});assert.equal(miss.response.status,503);
});
