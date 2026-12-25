// Exact, content-addressed human learning-only clips. No dependencies on profile or corpus loaders.
const normalizeText = (text:string) => String(text||'').normalize('NFC').trim().toLowerCase();
const normalizeLocale = (locale:string) => locale.trim().toLowerCase();
function mediaPath(value?:string):string {if(!value)return '';try{const p=new URL(value,'https://local.invalid').pathname;const at=p.indexOf('/audio/v1/');return at>=0?p.slice(at):'';}catch{return '';}}
/** Two exact source-backed human recordings. Their reviewed files already include
 * 150ms/200ms silence and pitch-preserving 0.87x learner tempo. No general URL-tag inference.
 */
export const HUMAN_LEARNING = [
  {id:'スプーン',locale:'ja-jp',path:'/audio/v1/ja/words/e6d0344310b0c6248962.mp3?v=human-e6d0344310b0',retired:'/audio/v1/ja/words/f7af336a4025142fb285.mp3',addLead:0.01,addTail:0.08},
  {id:'ケーキ',locale:'ja-jp',path:'/audio/v1/ja/words/4f799a955ee3d385592c.mp3?v=human-4f799a955ee3',retired:'/audio/v1/ja/words/5cac1aaeec6826d65312.mp3',addLead:0.01,addTail:0.08},
] as const;
export function getHumanLearningClip(path?:string) {
  if(!path)return undefined;
  try{const u=new URL(path,'https://local.invalid');const key=mediaPath(path)+u.search;return HUMAN_LEARNING.find(x=>x.path===key);}catch{return undefined;}
}
export function isHumanLearningAudioPath(path?:string):boolean {
  const key=mediaPath(path);return Boolean(key&&HUMAN_LEARNING.some(x=>mediaPath(x.path)===key));
}
export function humanText(text:string,locale:string) {
  return HUMAN_LEARNING.find(x=>x.id===normalizeText(text)&&x.locale===normalizeLocale(locale));
}
export function isHumanLearningFallbackForbidden(text:string,path:string|undefined,locale:string):boolean {
  return Boolean(humanText(text,locale)||isHumanLearningAudioPath(path));
}

export function isRetiredHumanAudioPath(path?:string):boolean {const key=mediaPath(path);return Boolean(key&&HUMAN_LEARNING.some(x=>x.retired===key));}
