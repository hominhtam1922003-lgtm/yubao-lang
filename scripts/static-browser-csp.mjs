import {createHash} from 'node:crypto';
import {verifyStaticCsp} from './csp-static-verify.mjs';
// Exact reviewed HTML fixtures: source9f5c, historical release752cbb7, and the canonical public introduction.
// Future metadata changes must update a reviewed pin; do not accept arbitrary inline scripts.
const APPROVED_JSONLD = new Set([
 'fuZXubd4G59l0xgDFEYIGEBxuKByPnEHjD0T3jkXs9w=',
 'gxGWKG9+UNn09/CkJMuEN0J/rqjSEf2kW9vhg0nGxgQ=',
 's5YSq4oYVHtt/d5NA35iDGns+UPQ8C+4qXCOrNZ06hE='
]);
const CANONICAL_AUDIO='https://yubao.online';
const AUDIO_PATH=CANONICAL_AUDIO+'/audio/';
function approvedAudioBase(value){
 if(value===undefined||value==='')return '';
 if(value!==CANONICAL_AUDIO)throw Error('Unreviewed VITE_AUDIO_BASE_URL; CSP release blocked');
 return AUDIO_PATH;
}
export function injectStaticBrowserPolicy(html,{audioBase=''}={}){
 const mirror=approvedAudioBase(audioBase);
 if(/<meta\b[^>]*(?:content-security-policy|name\s*=\s*["']referrer["'])/i.test(html))throw Error('Duplicate security meta; release blocked');
 const blocks=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
 const inline=blocks.filter(b=>!/(?:^|\s)src\s*=/.test(b[1]));
 if(inline.length!==1||!/^\s*type\s*=\s*["']application\/ld\+json["']\s*$/i.test(inline[0][1]))throw Error('Unexpected executable inline script; release blocked');
 const content=inline[0][2].replace(/\r\n?/g,'\n');
 const hash=createHash('sha256').update(content).digest('base64');
 if(!APPROVED_JSONLD.has(hash))throw Error('JSON-LD hash drift; review and update exact pin');
 JSON.parse(content);
 const extra=mirror?' '+mirror:'';
 const policy="default-src 'none'; script-src 'self' 'sha256-"+hash+"'; script-src-attr 'none'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob:; media-src 'self' data: blob:"+extra+"; connect-src 'self' https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0.1/ https://identitytoolkit.googleapis.com https://firestore.googleapis.com"+extra+"; worker-src 'self'; manifest-src 'self'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";
 const charset=/<meta\s+charset\s*=\s*["']UTF-8["']\s*\/?\s*>/i;
 if(!charset.test(html))throw Error('Missing UTF-8 charset');
 const nl=html.includes('\r\n')?'\r\n':'\n';
 return html.replace(charset,tag=>tag+nl+'    <meta name="referrer" content="strict-origin-when-cross-origin" />'+nl+'    <meta http-equiv="Content-Security-Policy" content="'+policy+'" />');
}
export function staticBrowserCspPlugin({audioBase=''}={}){
 // Deliberately not Vite serve/dev: inline refresh preamble and HMR need no production CSP.
 return {name:'moc-thu-static-browser-csp',apply:'build',transformIndexHtml:{order:'post',handler:html=>{const result=injectStaticBrowserPolicy(html,{audioBase});verifyStaticCsp(result,{audioBase});return result;}}};
}
