import {BULK_HUMAN_LEARNING} from './humanLearningAudioBulk.generated.ts';
import {withBase} from './assetUrl.ts';
import {trustedHumanKey} from './trustedHumanKey.mjs';
export {trustedHumanKey} from './trustedHumanKey.mjs';
// Exact, content-addressed human learning-only clips. No dependencies on profile or corpus loaders.
const normalizeText = (text:string) => String(text||'').normalize('NFC').trim().toLowerCase();
const normalizeLocale = (locale:string) => locale.trim().toLowerCase();
function mediaPath(value?:string):string {if(!value)return '';try{const p=new URL(value,'https://local.invalid').pathname;const at=p.indexOf('/audio/v1/');return at>=0?p.slice(at):'';}catch{return '';}}
/** Exact source-backed human recordings. Reviewed files include their
 * own measured silence and exact approved tempo. No general URL-tag inference.
 */
export const HUMAN_LEARNING = [
  {id:'スプーン',locale:'ja-jp',path:'/audio/v1/ja/words/e6d0344310b0c6248962.mp3?v=human-e6d0344310b0',retired:'/audio/v1/ja/words/f7af336a4025142fb285.mp3',addLead:0.01,addTail:0.08},
  {id:'ケーキ',locale:'ja-jp',path:'/audio/v1/ja/words/4f799a955ee3d385592c.mp3?v=human-4f799a955ee3',retired:'/audio/v1/ja/words/5cac1aaeec6826d65312.mp3',addLead:0.01,addTail:0.08},
  {id:'menu',locale:'en-us',path:'/audio/v1/en/words/924d76d2f97e6bea6546.mp3?v=human-924d76d2f97e',retired:'',addLead:0.01,addTail:0.08,lessonId:'en:r1:t1:coverage-menu',lang:'en'},
  {id:'price',locale:'en-us',path:'/audio/v1/en/words/7e02f27e0ba3f9ec7841.mp3?v=human-7e02f27e0ba3',retired:'',addLead:0.01,addTail:0.08,lessonId:'en:r1:t1:coverage-price',lang:'en'},
  {id:'port',locale:'en-au',path:'/audio/v1/en-AU/words/e141a263957b26a984b6.mp3?v=human-e141a263957b',retired:'',addLead:0.01,addTail:0.08,lessonId:'en-AU:r1:t1:coverage-port',lang:'en-AU'},
  {id:'die Apotheke',locale:'de-de',path:'/audio/v1/de/words/eabc8020e0c12b7cd49b.mp3?v=human-eabc8020e0c1',retired:'',addLead:0.01,addTail:0.08,lessonId:'de:r1:t1:coverage-apotheke',lang:'de'},
  {id:"do",locale:"en-au",path:"/audio/v1/en-AU/words/42bfd5dd67d279f74926.mp3?v=human-42bfd5dd67d2",retired:'',addLead:0,addTail:0.0,lessonId:"en-AU:r1:t1:coverage-do",lang:"en-AU"},
  {id:"have",locale:"en-au",path:"/audio/v1/en-AU/words/b03bee5988cd516feb71.mp3?v=human-b03bee5988cd",retired:'',addLead:0,addTail:0.01,lessonId:"en-AU:r1:t1:coverage-have",lang:"en-AU"},
  {id:"สอง",locale:"th-th",path:"/audio/v1/th/words/b396b51497cf1d07a4f4.mp3?v=human-b396b51497cf",retired:'',addLead:0,addTail:0.0,lessonId:"th:r1:t1:coverage-two",lang:"th"},
  ...BULK_HUMAN_LEARNING,
] as const;
export function getHumanLearningClip(path?:string) {
  if(!path)return undefined;
  const origin=(typeof window!=='undefined'&&window.location?.origin)||'https://local.invalid';const key=trustedHumanKey(path,origin,withBase('/'));return HUMAN_LEARNING.find(x=>x.path===key);
}
export function isHumanLearningAudioPath(path?:string):boolean {
  const key=mediaPath(path);return Boolean(key&&HUMAN_LEARNING.some(x=>mediaPath(x.path)===key));
}
export function humanText(text:string,locale:string) {
  return HUMAN_LEARNING.find(x=>normalizeText(x.id)===normalizeText(text)&&x.locale===normalizeLocale(locale));
}
export function isHumanLearningFallbackForbidden(text:string,path:string|undefined,locale:string):boolean {
  return Boolean(humanText(text,locale)||isHumanLearningAudioPath(path));
}

export function isRetiredHumanAudioPath(path?:string):boolean {const key=mediaPath(path);return Boolean(key&&HUMAN_LEARNING.some(x=>x.retired===key));}
