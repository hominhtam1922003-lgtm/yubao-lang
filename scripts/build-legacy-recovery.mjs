// Invoke AFTER the verified main Vite build; do not change the main CSP.
// Uses only existing Firebase browser client config, never service credentials.
import {mkdir,cp,writeFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const dist=resolve(process.argv[2]||resolve(root,'dist'));
const output=resolve(dist,'recovery');
const key=process.env.VITE_FIREBASE_API_KEY||'',project=process.env.VITE_FIREBASE_PROJECT_ID||'';
const ok=project==='baobao-b23ad'&&/^AIza[A-Za-z0-9_-]{35}$/.test(key);
await mkdir(output,{recursive:true});
for (const f of ['index.html','styles.css','app.mjs','core.mjs','_headers'])await cp(resolve(root,'legacy-recovery',f),resolve(output,f));
await writeFile(resolve(output,'config.mjs'),'// Firebase browser project identifier only.\nexport default Object.freeze('+JSON.stringify(ok?{apiKey:key,projectId:project}:{apiKey:'',projectId:''})+');\n');
console.log(ok?'Legacy recovery portal configured.':'Legacy recovery portal disabled: existing browser config missing or invalid.');
