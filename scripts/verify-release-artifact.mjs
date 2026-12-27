import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url';
const rootFiles=new Set(['.nojekyll','404.html','CNAME','_headers','aishell3-license.txt','audio-credits.html','favicon.svg','index.html','manifest.webmanifest','robots.txt','sitemap.xml','sw.js']);
const dirs=new Set(['audio','assets','data','images']);const legacyPath='audio/v1/fr/words/671774113b780dee9637.mp3.trim.mp3',legacyEmptySHA='e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
// Exact reviewed V3 collection only; never permit arbitrary images or recursive paths.
const antiqueV3Files=new Set([
 'images/antique-editions-v2/zh-front.webp',
 'images/antique-editions-v2/zh-back.webp',
 'images/antique-editions-v2/zh-spine.webp',
 'images/antique-editions-v2/zh-thumb.webp',
 'images/antique-editions-v2/en-front.webp',
 'images/antique-editions-v2/en-back.webp',
 'images/antique-editions-v2/en-spine.webp',
 'images/antique-editions-v2/en-thumb.webp',
 'images/antique-editions-v2/au-front.webp',
 'images/antique-editions-v2/au-back.webp',
 'images/antique-editions-v2/au-spine.webp',
 'images/antique-editions-v2/au-thumb.webp',
 'images/antique-editions-v2/ja-front.webp',
 'images/antique-editions-v2/ja-back.webp',
 'images/antique-editions-v2/ja-spine.webp',
 'images/antique-editions-v2/ja-thumb.webp',
 'images/antique-editions-v2/ko-front.webp',
 'images/antique-editions-v2/ko-back.webp',
 'images/antique-editions-v2/ko-spine.webp',
 'images/antique-editions-v2/ko-thumb.webp',
 'images/antique-editions-v2/th-front.webp',
 'images/antique-editions-v2/th-back.webp',
 'images/antique-editions-v2/th-spine.webp',
 'images/antique-editions-v2/th-thumb.webp',
 'images/antique-editions-v2/de-front.webp',
 'images/antique-editions-v2/de-back.webp',
 'images/antique-editions-v2/de-spine.webp',
 'images/antique-editions-v2/de-thumb.webp',
 'images/antique-editions-v2/fr-front.webp',
 'images/antique-editions-v2/fr-back.webp',
 'images/antique-editions-v2/fr-spine.webp',
 'images/antique-editions-v2/fr-thumb.webp',
 'images/antique-editions-v2/archive-background.webp',
 'images/antique-editions-v2/zh-rear.webp',
 'images/antique-editions-v2/en-rear.webp',
 'images/antique-editions-v2/au-rear.webp',
 'images/antique-editions-v2/ja-rear.webp',
 'images/antique-editions-v2/ko-rear.webp',
 'images/antique-editions-v2/th-rear.webp',
 'images/antique-editions-v2/de-rear.webp',
 'images/antique-editions-v2/fr-rear.webp'
]);
export const allowedFile=p=>p===legacyPath||antiqueV3Files.has(p)||rootFiles.has(p)||/^assets\/[a-zA-Z0-9._-]+\.(?:js|css|woff2?|ttf|png|jpg|jpeg|svg|webp|wasm)$/.test(p)||/^data\/(?:(?:zh|en|en-AU|ja|ko|th|de|fr)-world-compiled|audio-manifest|library-manifest|zh-dictionary)\.json$/.test(p)||/^images\/(?:cover-(?:zh|en|au|ja|ko|th|de|fr)(?:-back|-spine)?|library-faceless|oak-desk)\.jpg$/.test(p)||/^audio\/v1\/(?:zh|en|en-AU|ja|ko|th|de|fr)\/words\/[a-f0-9]{20}\.mp3$/.test(p);const sha=b=>createHash('sha256').update(b).digest('hex');
export function verifyArtifact(root,commit,{publicRoot=null,mirror=false}={}){if(!/^[a-f0-9]{40}$/.test(commit))throw Error('Exact commit required');const input=path.resolve(root);if(fs.lstatSync(input).isSymbolicLink())throw Error('Artifact root symlink');const real=fs.realpathSync(input);const rows=[];
 const walk=(dir,rel='')=>{for(const name of fs.readdirSync(dir).sort()){if(name==='release-proof.json'&&rel==='')throw Error('Unexpected preexisting proof');const f=path.join(dir,name),key=rel?rel+'/'+name:name;const stat=fs.lstatSync(f);if(stat.isSymbolicLink()||name.includes('\\')||name==='.'||name==='..'||(name.startsWith('.')&&key!=='.nojekyll')||/(?:secret|credential|\.env|\.pem|\.key)(?:\.|$)/i.test(name))throw Error('Unsafe artifact path: '+key);if(!rel&&!(stat.isDirectory()?dirs.has(name):rootFiles.has(name)))throw Error('Unexpected runtime root: '+key);if(stat.isDirectory()){walk(f,key);continue;}if(!stat.isFile()||!allowedFile(key))throw Error('Unapproved runtime file: '+key);const data=fs.readFileSync(f);if(key===legacyPath&&(data.length!==0||sha(data)!==legacyEmptySHA))throw Error('Legacy empty retained artifact changed');rows.push([key,data.length,sha(data)]);}};walk(real);rows.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
 if(!rows.some(r=>r[0]==='index.html')||!rows.some(r=>/^assets\/index-.+\.js$/.test(r[0]))||!rows.some(r=>/^assets\/index-.+\.css$/.test(r[0])))throw Error('Required runtime assets absent');if(publicRoot){const pub=fs.realpathSync(publicRoot),rowMap=new Map(rows.map(r=>[r[0],r]));let checked=0;const compare=(dir,rel='')=>{for(const name of fs.readdirSync(dir).sort()){const f=path.join(dir,name),key=rel?rel+'/'+name:name;if(mirror&&(key==='audio'||key.startsWith('audio/')))continue;const st=fs.lstatSync(f);if(st.isSymbolicLink())throw Error('Public source symlink: '+key);if(st.isDirectory()){compare(f,key);continue;}const row=rowMap.get(key),data=fs.readFileSync(f);if(!row||row[1]!==data.length||row[2]!==sha(data))throw Error('Copied public file differs: '+key);checked++;}};compare(pub);if(!checked)throw Error('Empty public source inventory');}const html=fs.readFileSync(path.join(real,'index.html'),'utf8'),refs=[...new Set([...html.matchAll(/(?:src|href)=["'](\/assets\/[^"']+)["']/g)].map(m=>m[1]))].sort();if(!refs.some(p=>/^\/assets\/index-.+\.js$/.test(p))||!refs.some(p=>/^\/assets\/index-.+\.css$/.test(p)))throw Error('HTML missing exact JS/CSS refs');const entryAssets=refs.map(p=>{const r=rows.find(r=>'/'+r[0]===p);if(!r)throw Error('HTML references missing runtime asset');return {path:p,bytes:r[1],sha256:r[2]};});const proof={version:1,commit,treeSha256:sha(JSON.stringify(rows)),files:rows.length,totalBytes:rows.reduce((s,r)=>s+r[1],0),indexSha256:rows.find(r=>r[0]==='index.html')[2],entryAssets};return proof;}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){const [root,commit,mirrorFlag]=process.argv.slice(2);if(mirrorFlag&&mirrorFlag!=='--mirror')throw Error('Unexpected artifact flag');const proof=verifyArtifact(root,commit,{publicRoot:'public',mirror:mirrorFlag==='--mirror'});fs.writeFileSync(path.join(root,'release-proof.json'),JSON.stringify(proof)+'\n',{flag:'wx'});console.log(JSON.stringify(proof));}
