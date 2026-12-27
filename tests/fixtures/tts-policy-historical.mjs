/** Historical assertions execute against the exact validated pre-policy view.
 * Production policy is never disabled, configured, or imported from this helper.
 * Only esbuild inside a historical test receives an empty policy module. */
import fs from 'node:fs';
import path from 'node:path';
import {build as esbuild} from 'esbuild';
import {readPolicyHumanSnapshot} from '../../scripts/tts-policy-history.mjs';
const root=process.cwd();
const policyModule=path.resolve(root,'src/core/ttsPolicy.generated.ts');
const languages=['zh','en','en-AU','ja','ko','th','de','fr'];
let snapshot;
function exactHistoricalSnapshot(){
  if(!snapshot){const raw=Object.fromEntries(languages.map(l=>[l,fs.readFileSync(path.join(root,'public/data',l+'-world-compiled.json'))]));snapshot=readPolicyHumanSnapshot(raw,root);}
  return snapshot;
}
export function historicalReadFileSync(file,encoding){
  if(typeof file!=='string')return fs.readFileSync(file,encoding);
  const rel=path.relative(root,path.resolve(root,file)).replace(/\\/g,'/');
  const lang=/^public\/data\/(zh|en|en-AU|ja|ko|th|de|fr)-world-compiled\.json$/.exec(rel)?.[1];
  const data=lang?exactHistoricalSnapshot().raw[lang]:rel==='public/data/library-manifest.json'?Buffer.from(JSON.stringify(exactHistoricalSnapshot().library)):rel==='public/data/audio-manifest.json'?Buffer.from(JSON.stringify(exactHistoricalSnapshot().manifest)+'\n'):null;
  if(!data)return fs.readFileSync(file,encoding);
  const b=Buffer.from(data);return encoding?b.toString(typeof encoding==='string'?encoding:encoding.encoding):b;
}
export async function historicalBuild(options){
  let replaced=0;
  const plugin={name:'exact-historical-tts-policy-test-only',setup(b){b.onLoad({filter:/[\\/]ttsPolicy\.generated\.ts$/},args=>{if(path.resolve(args.path)!==policyModule)throw Error('Historical policy replacement attempted outside exact module');replaced++;return {contents:'export const TTS_ONLY_POLICY=[] as const;',loader:'ts',resolveDir:path.dirname(policyModule)};});}};
  const result=await esbuild({...options,plugins:[...(options.plugins??[]),plugin]});
  if(replaced!==1)throw Error('Historical runtime must replace exactly one policy module');
  return result;
}
