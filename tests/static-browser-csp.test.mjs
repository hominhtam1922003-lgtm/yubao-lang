import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {injectStaticBrowserPolicy,staticBrowserCspPlugin} from '../scripts/static-browser-csp.mjs';
import {verifyStaticCsp,verifySwCandidate} from '../scripts/csp-static-verify.mjs';
import {stripReviewedIndexMetadata} from '../scripts/audit-reviewed-metadata.mjs';
const get=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const raw=get('../index.html'),sw=get('../public/sw.js'),html=injectStaticBrowserPolicy(raw);
const policy=()=>verifyStaticCsp(html).policy;
test('current exact root JSON-LD pin, verified policy and one local module',()=>{assert.ok(verifyStaticCsp(html).jsonLdHash);assert.equal(verifyStaticCsp(html).entry,'/src/main.tsx');});
test('meta precedes resources; only expected insertion changes root HTML',()=>{assert.equal(html.replace(/^    <meta name="referrer".*\r?\n    <meta http-equiv="Content-Security-Policy".*\r?\n/m,''),raw);});
test('production Vite hook only, dev input unchanged',()=>{const p=staticBrowserCspPlugin();assert.equal(p.apply,'build');assert.equal(p.transformIndexHtml.order,'post');assert.equal(p.transformIndexHtml.handler(raw),html);assert.ok(!raw.includes('Content-Security-Policy'));});
test('Vite rewritten entry, module preload and stylesheet remain allowed',()=>{const built=raw.replace('/src/main.tsx','/assets/index-A12_bc.js').replace('</head>','<link rel="modulepreload" href="/assets/vendor-react-1.js"><link rel="stylesheet" href="/assets/app.css"></head>');assert.equal(verifyStaticCsp(staticBrowserCspPlugin().transformIndexHtml.handler(built)).entry,'/assets/index-A12_bc.js');});
test('exactly one CSP meta',()=>assert.throws(()=>injectStaticBrowserPolicy(html)));
test('forbid script unsafe-inline and unsafe-eval',()=>{for(const v of ["'unsafe-inline'","'unsafe-eval'"])assert.throws(()=>verifyStaticCsp(html.replace("script-src 'self'","script-src 'self' "+v)));});
test('block external, protocol-relative, javascript, data and traversal JS',()=>{for(const x of ['https://evil.invalid/a.js','//evil.invalid/a.js','javascript:alert(1)','data:text/javascript,x','../a.js'])assert.throws(()=>staticBrowserCspPlugin().transformIndexHtml.handler(raw.replace('/src/main.tsx',x)));});
test('block new inline executable JavaScript',()=>assert.throws(()=>injectStaticBrowserPolicy(raw.replace('</head>','<script>alert(1)</script></head>'))));
test('block inline handler and javascript link',()=>{assert.throws(()=>staticBrowserCspPlugin().transformIndexHtml.handler(raw.replace('<div id="root"','<div onclick="alert(1)" id="root"')));assert.throws(()=>staticBrowserCspPlugin().transformIndexHtml.handler(raw.replace('</body>','<a href="javascript:alert(1)">x</a></body>')));});
test('mutation of pinned JSON-LD or executable type fails closed',()=>{assert.throws(()=>injectStaticBrowserPolicy(raw.replace('"price": "0"','"price": "1"')));assert.throws(()=>injectStaticBrowserPolicy(raw.replace('type="application/ld+json"','type="module"')));});
test('forbid wildcard or broad CDN/network/media source',()=>{for(const x of [html.replace('https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0.1/','https://cdn.jsdelivr.net'),html.replace("connect-src 'self'","connect-src *"),html.replace("media-src 'self'","media-src 'self' https://evil.invalid")])assert.throws(()=>verifyStaticCsp(x));});
test('preserve fonts, exact Hanzi path, local blob/data media and local worker only',()=>{const p=policy();assert.deepEqual(p['media-src'],["'self'","data:","blob:"]);assert.deepEqual(p['img-src'],["'self'","data:","blob:"]);assert.ok(p['style-src'].includes('https://fonts.googleapis.com'));assert.ok(p['font-src'].includes('https://fonts.gstatic.com'));assert.deepEqual(p['connect-src'],["'self'","https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0.1/"]);assert.deepEqual(p['worker-src'],["'self'"]);});
test('reject duplicate/late CSP or unsupported meta frame-ancestors',()=>{const m=html.match(/    <meta http-equiv="Content-Security-Policy"[^\n]+\n/)[0];assert.throws(()=>verifyStaticCsp(html.replace('</head>',m+'</head>')));assert.throws(()=>verifyStaticCsp(html.replace(m,'').replace('</head>',m+'</head>')));assert.throws(()=>verifyStaticCsp(html.replace("form-action 'none'","form-action 'none'; frame-ancestors 'none'")));});
test('forms fail closed for native submission; frames, objects and base disabled',()=>{const p=policy();for(const k of ['form-action','frame-src','object-src','base-uri','script-src-attr'])assert.deepEqual(p[k],["'none'"]);assert.throws(()=>staticBrowserCspPlugin().transformIndexHtml.handler(raw.replace('</body>','<iframe src="/"></iframe></body>')));});
test('SW shell revision only, no audio cache change, API bypass retained',()=>{
 const historical=get('./fixtures/sw-prelaunch-public-before.js');
 const current="const CACHE_NAME = 'moc-thu-v51-tts-only-release-2026-12-course-exam';";
 const cspName="const CACHE_NAME = 'moc-thu-v50-tts-only-release-2026-12-static-csp1';";
 const preCspName="const CACHE_NAME = 'moc-thu-v50-tts-only-release-2026-12';";
 const sha=s=>createHash('sha256').update(s.replace(/\r\n/g,'\n')).digest('hex');
 assert.equal(historical.split(current).length,2,'exact current shell revision');
 const csp=historical.replace(current,cspName),pre=historical.replace(current,preCspName);
 assert.equal(sha(csp),'2e6260a50671ebd07d80c0120dd3341449d5d752a0f80247908b08952a8faeaa','reconstruct exact e39 CSP service worker, only shell revision changed');
 assert.equal(sha(pre),'77a15921fb44abf7f4f8932132facef8ae588dd38b1fe2880fbb8829b49391f9','reconstruct exact pre-CSP worker');
 const r=verifySwCandidate(csp,pre);assert.equal(r.next,r.old+'-static-csp1');
 assert.equal(sha(historical),'e017e9fefe63b491e7c87f3daa6e40c5f5d63adbc53673703dbdade95d5d7f85','exact approved current worker bytes');
 assert.ok(historical.includes("const AUDIO_CACHE_NAME = 'moc-thu-audio-v3-tts-only';"));
 assert.ok(historical.includes("if (url.pathname.startsWith('/api/')) return;"));
 assert.throws(()=>verifySwCandidate(csp.replace('moc-thu-audio-v3-tts-only','bad'),pre));
 assert.throws(()=>verifySwCandidate(csp.replace("if (url.pathname.startsWith('/api/')) return;",""),pre));
 const nextName="const CACHE_NAME = 'moc-thu-v53-tts-only-release-2026-12-topic-resume';";
 const priorName="const CACHE_NAME = 'moc-thu-v52-tts-only-release-2026-12-prelaunch1';";
 assert.equal(sw.split(nextName).length,2,'exact topic shell name');
 const prior=sw.replace(nextName,priorName);
 assert.equal(sha(prior),'f4a2c2777f920365c8e6a6b71f41bf6850614b6fb46098987453422b2da7d86d','exact approved prelaunch worker reconstructed, only shell revision changed');
 assert.match(prior,/const CACHE_NAME = 'moc-thu-v52-tts-only-release-2026-12-prelaunch1'/);
 assert.equal(sha(sw),'af6312f84ef1fae3277b1b85f91b9096d0f34a856aa2e594e10c1680e707e6f5','exact topic resume worker');
 assert.match(sw,/const CACHE_NAME = 'moc-thu-v53-tts-only-release-2026-12-topic-resume'/);
 assert.match(sw,/const AUDIO_CACHE_NAME = 'moc-thu-audio-v3-tts-only'/);
 assert.match(sw,/MAX_AUDIO_CACHE_ENTRIES = 360/);
 assert.ok(sw.includes("if (url.pathname.startsWith('/api/')) return;"));
});
test('reject unreviewed external links/preconnect and stylesheet',()=>{for(const x of ['<link rel="preconnect" href="https://evil.invalid">','<link rel="stylesheet" href="https://evil.invalid/a.css">','<link rel="dns-prefetch" href="//evil.invalid">'])assert.throws(()=>staticBrowserCspPlugin().transformIndexHtml.handler(raw.replace('</head>',x+'</head>')));});
test('mirror canonical audio path only in media/connect, no remote script',()=>{const b=staticBrowserCspPlugin({audioBase:'https://yubao.online'}).transformIndexHtml.handler(raw);const p=verifyStaticCsp(b,{audioBase:'https://yubao.online'}).policy;assert.ok(p['media-src'].includes('https://yubao.online/audio/'));assert.ok(p['connect-src'].includes('https://yubao.online/audio/'));assert.ok(!p['script-src'].some(x=>x.includes('yubao.online')));assert.throws(()=>verifyStaticCsp(b));});
test('reject unreviewed mirror host, HTTP, nested path and protocol-relative origin',()=>{for(const a of ['https://evil.invalid','https://yubao.online.evil.invalid','https://yubao.online/extra','http://yubao.online','//yubao.online'])assert.throws(()=>staticBrowserCspPlugin({audioBase:a}).transformIndexHtml.handler(raw));});
test('celebration avoids executable Blob workers but retains reduced-motion guard',()=>{const s=get('../src/book/LessonSpread.tsx');assert.match(s,/prefers-reduced-motion: reduce/);assert.match(s,/fireConfetti\.create\(undefined,\{\s*useWorker:false,\s*resize:true\s*\}\)\(/);assert.match(s,/particleCount: 40/);});

test('canonical metadata permits the exact production origin only; no additional fetch/source privilege',()=>{
 const canonical='<link rel="canonical" href="https://yubao.online/" />';
 assert.ok(raw.includes(canonical));const p=policy();
 for(const link of ['<link rel="canonical" href="https://evil.invalid/" />','<link rel="canonical" href="https://yubao.online/other" />','<link rel="canonical" href="//yubao.online/" />']) {
  assert.throws(()=>injectStaticBrowserPolicy(raw.replace(canonical,link)) && staticBrowserCspPlugin().transformIndexHtml.handler(raw.replace(canonical,link)));
 }
 assert.throws(()=>staticBrowserCspPlugin().transformIndexHtml.handler(raw.replace(canonical,canonical+canonical)));
 assert.ok(!p['script-src'].some(x=>x.includes('https://yubao.online')));
 assert.ok(!p['connect-src'].some(x=>x.includes('https://yubao.online')));
 assert.equal(verifyStaticCsp(html).jsonLdHash,"'sha256-s5YSq4oYVHtt/d5NA35iDGns+UPQ8C+4qXCOrNZ06hE='");
});

test('brand audit permits only exact five production metadata lines once; no runtime or external host exception',()=>{
 const clean=stripReviewedIndexMetadata(raw);assert.ok(!/yubao/i.test(clean));
 const line='    <link rel="canonical" href="https://yubao.online/" />';
 for(const modified of [raw.replace('https://yubao.online/','https://yubao.online.evil.invalid/'),raw.replace(line,line+'\n'+line),raw.replace('</body>','<p>yubao.online</p></body>'),raw.replace('</head>','<script src="https://yubao.online/evil.js"></script></head>'),raw.replace('</head>','<meta name="anything" content="https://yubao.online/" /></head>')])assert.match(stripReviewedIndexMetadata(modified),/yubao/i);
 assert.ok(stripReviewedIndexMetadata(raw+'\n<script src="https://pub-f60deff3353b453b89413d9d226392b1.r2.dev/x"></script>').includes('pub-f60deff3353b453b89413d9d226392b1.r2.dev'));
 const master=get('../scripts/audit-all-gates.mjs');assert.ok(master.includes("f === path.join(ROOT, 'index.html') ? stripReviewedIndexMetadata(raw) : raw"));
});
