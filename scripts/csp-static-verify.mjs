import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const sha=s=>createHash('sha256').update(s).digest('base64');
const directives={
 'default-src':["'none'"],
 'script-src':["'self'"], // one exact JSON-LD hash appended at runtime below
 'script-src-attr':["'none'"],
 'style-src':["'self'","'unsafe-inline'","https://fonts.googleapis.com"],
 'font-src':["'self'","https://fonts.gstatic.com","data:"],
 'img-src':["'self'","data:","blob:"],
 'media-src':["'self'","data:","blob:"],
 'connect-src':["'self'","https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0.1/","https://identitytoolkit.googleapis.com","https://firestore.googleapis.com"],
 'worker-src':["'self'"],
 'manifest-src':["'self'"],
 'frame-src':["'none'"],
 'object-src':["'none'"],
 'base-uri':["'none'"],
 'form-action':["'none'"]
};
function attrs(src){ const ret=Object.create(null); const re=/\b([^\s"'<>/=]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>\x60]+))/g; for(const m of src.matchAll(re)){const key=m[1].toLowerCase();assert.ok(!Object.hasOwn(ret,key),'duplicate attribute');ret[key]=m[2]??m[3]??m[4];}return ret; }
const localModule=src=>typeof src==='string'&&/^(?:\.{0,1}\/)?[a-zA-Z0-9_\-.\/]+\.m?(?:js|tsx)$/.test(src)&&!src.startsWith('//')&&!src.includes('..')&&!src.includes('\\');
export function verifyStaticCsp(html,{audioBase=''}={}){
 assert.ok(audioBase===''||audioBase==='https://yubao.online','unreviewed audio base');
 const expected=structuredClone(directives);
 if(audioBase){expected['media-src'].push(audioBase+'/audio/');expected['connect-src'].push(audioBase+'/audio/');}
 const source=html.replace(/\r\n?/g,'\n');
 const tags=[...source.matchAll(/<meta\b([^>]*)>/gi)].map(m=>({index:m.index,attr:attrs(m[1])}));
 const metas=tags.filter(m=>m.attr['http-equiv']?.toLowerCase()==='content-security-policy');
 assert.equal(metas.length,1,'exactly one effective meta CSP');
 const refs=tags.filter(m=>m.attr.name?.toLowerCase()==='referrer');
 assert.equal(refs.length,1,'exactly one referrer policy');
 assert.equal(refs[0].attr.content,'strict-origin-when-cross-origin');
 const csp=metas[0];
 assert.ok(source.indexOf('<head')<csp.index&&csp.index<source.indexOf('</head>'),'CSP in head before resources');
 const firstResource=source.search(/<(?:script|link|style|image|img|iframe|object|embed|base)\b/i);
 assert.ok(firstResource>csp.index&&refs[0].index<firstResource,'meta policy must precede resources');
 const policy=new Map();
 for(const raw of csp.attr.content.split(';')){const t=raw.trim();if(!t)continue;const [name,...values]=t.split(/\s+/);assert.ok(!policy.has(name),'duplicate CSP directive');policy.set(name,values);}
 assert.deepEqual([...policy.keys()].sort(),Object.keys(expected).sort(),'unsupported/widened directive, meta-only limitation');
 for(const [name,tokens] of Object.entries(expected)){if(name==='script-src')continue;assert.deepEqual(policy.get(name),tokens,'policy allowlist changed: '+name);}
 let canonicalCount=0;
 for(const link of source.matchAll(/<link\b([^>]*)>/gi)){
  const a=attrs(link[1]);const rel=a.rel?.toLowerCase();assert.ok(['manifest','icon','apple-touch-icon','preconnect','modulepreload','stylesheet','preload','canonical'].includes(rel),'unexpected link relation');
  assert.ok(typeof a.href==='string'&&a.href.length>0,'missing link href');
  if(rel==='canonical'){assert.ok(++canonicalCount===1&&a.href==='https://yubao.online/','unapproved or duplicate canonical URL');continue;}
  if(rel==='preconnect')assert.ok(['https://fonts.googleapis.com','https://fonts.gstatic.com'].includes(a.href),'unapproved preconnect');
  else if(rel==='stylesheet'&&a.href.startsWith('https://fonts.googleapis.com/css2?family='))assert.ok(!/[\s<>]/.test(a.href),'invalid Google Fonts CSS URL');
  else assert.ok(/^(?:\.?\/)?[a-zA-Z0-9_.\-/]+$/.test(a.href)&&!a.href.startsWith('//')&&!a.href.includes('..'),'non-local resource link');
 }
 assert.ok(!/<base\b|<(?:iframe|object|embed)\b/i.test(source),'unexpected embedded resource');
 assert.ok(!/<[^>]*\s+on[a-z]+\s*=/i.test(source),'inline event handler');
 assert.ok(!/<[^>]*\b(?:href|src)\s*=\s*["']?javascript:/i.test(source),'javascript URL');
 const scripts=[...source.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)];
 const inline=scripts.filter(m=>!attrs(m[1]).src),module=scripts.filter(m=>attrs(m[1]).src);
 assert.equal(inline.length,1,'only JSON-LD inline data allowed');
 assert.equal(attrs(inline[0][1]).type,'application/ld+json','no executable inline script');
 const body=inline[0][2];const obj=JSON.parse(body);assert.equal(obj['@type'],'WebApplication');
 const actualHash=sha(body);
 assert.ok(['fuZXubd4G59l0xgDFEYIGEBxuKByPnEHjD0T3jkXs9w=','gxGWKG9+UNn09/CkJMuEN0J/rqjSEf2kW9vhg0nGxgQ=','s5YSq4oYVHtt/d5NA35iDGns+UPQ8C+4qXCOrNZ06hE='].includes(actualHash),'unreviewed JSON-LD hash');
 const hash="'sha256-"+actualHash+"'";
 assert.deepEqual(policy.get('script-src'),["'self'",hash],'exact static JSON-LD hash only; no scripts/eval allowances');
 assert.equal(module.length,1,'one local module entrypoint');
 assert.equal(attrs(module[0][1]).type,'module');
 assert.ok(localModule(attrs(module[0][1]).src),'module src must be relative/same-origin');
 assert.ok(module[0][2].trim()==='','external script tag must not carry code');
 assert.equal(scripts.length,[...source.matchAll(/<script\b/gi)].length,'unparsed script tag');
 return {policy:Object.fromEntries(policy),jsonLdHash:hash,entry:attrs(module[0][1]).src};
}
export function verifySwCandidate(sw,baseSw){
 const re=/const CACHE_NAME = '([^']+)';/;
 const old=baseSw.match(re)?.[1],next=sw.match(re)?.[1];
 assert.ok(old&&next===old+'-static-csp1','cache revision must append to actual current release');
 assert.equal(sw.replace(re,"const CACHE_NAME = '"+old+"';"),baseSw,'only shell cache identifier changed');
 assert.ok(sw.includes("const AUDIO_CACHE_NAME = 'moc-thu-audio-v3-tts-only';"),'audio cache unchanged');
 assert.ok(sw.includes("if (url.pathname.startsWith('/api/')) return;"),'no auth caching');
 return {old,next};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const html=readFileSync(process.argv[2]||'dist/index.html','utf8');console.log(JSON.stringify(verifyStaticCsp(html,{audioBase:process.argv.includes('--mirror')?'https://yubao.online':''}),null,2));
}
