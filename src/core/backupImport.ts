import { ALL_LANG_IDS, type LangId } from './types';
import { storageKeyForLang, type ProgressSnapshot, type SerializedFsrsCard } from './worldStore';
import { mergeProgressSnapshots } from './authClient';
import { normalizeTopicRecallProofs } from './topicPilot';

export const MAX_PROGRESS_BACKUP_BYTES=32*1024*1024;

export interface BackupContext { profileId: string; lang: LangId; }
export interface BackupPlan {
  mode: 'replace-book' | 'merge-books';
  sourceProfileId: string | null;
  sourceProfileName: string | null;
  progressByLang: Partial<Record<LangId, ProgressSnapshot>>;
  languages: LangId[];
}
const UNSAFE_KEYS=new Set(['__proto__','constructor','prototype']);
const isLang=(s:unknown):s is LangId=>typeof s==='string'&&(ALL_LANG_IDS as readonly string[]).includes(s);
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).every(k=>!UNSAFE_KEYS.has(k));
const fail=(message:string):never=>{throw new Error(message);};
const invalid=(field:string):never=>fail('Dữ liệu sao lưu không hợp lệ: '+field+'.');
const nonnegative=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
const integer=(v:unknown):v is number=>nonnegative(v)&&Number.isSafeInteger(v);
const date=(v:unknown):v is string=>typeof v==='string'&&Number.isFinite(Date.parse(v));
const localDay=(v:unknown):v is string=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v));
const validId=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0&&!UNSAFE_KEYS.has(v);
function strings(v:unknown,field:string,required=false):string[]{
  if(v===undefined&&!required)return [];
  if(!Array.isArray(v)||!v.every(validId))return invalid(field);
  return v;
}
function optionalRecord(v:unknown,field:string):Record<string,unknown>{
  if(v===undefined)return {};
  if(!record(v)||!Object.keys(v).every(validId))return invalid(field);
  return v;
}
function checkedSnapshot(raw:unknown,lang:LangId):ProgressSnapshot{
  if(!record(raw))return invalid('tiến độ '+lang);
  const verifiedAtoms=strings(raw.verifiedAtoms,'verifiedAtoms',true);
  const completedLessonIds=strings(raw.completedLessonIds,'completedLessonIds',true);
  if(!integer(raw.xp))return invalid('xp');
  const activeDates=strings(raw.activeDates,'activeDates');
  if(!activeDates.every(localDay))return invalid('activeDates');
  const todayDate=raw.todayDate===undefined?'':raw.todayDate;
  if(todayDate!==''&&!localDay(todayDate))return invalid('todayDate');
  const todayLessons=raw.todayLessons===undefined?0:raw.todayLessons;
  if(!integer(todayLessons))return invalid('todayLessons');
  const blitzRings=raw.blitzRings===undefined?[]:raw.blitzRings;
  if(!Array.isArray(blitzRings)||!blitzRings.every(n=>integer(n)&&n>=1&&n<=7))return invalid('blitzRings');
  const fsrsDueByAtom:Record<string,string>={};
  for(const [id,value] of Object.entries(optionalRecord(raw.fsrsDueByAtom,'fsrsDueByAtom'))){
    if(!date(value))return invalid('fsrsDueByAtom');
    fsrsDueByAtom[id]=value;
  }
  const fsrsCardsByAtom:Record<string,SerializedFsrsCard>={};
  for(const [id,card] of Object.entries(optionalRecord(raw.fsrsCardsByAtom,'fsrsCardsByAtom'))){
    if(!record(card)||!date(card.due)||!nonnegative(card.stability)||!nonnegative(card.difficulty)||
      !nonnegative(card.elapsed_days)||!nonnegative(card.scheduled_days)||!integer(card.reps)||!integer(card.lapses)||
      !integer(card.state)||card.state>3||(card.learning_steps!==undefined&&!integer(card.learning_steps))||
      (card.last_review!==undefined&&!date(card.last_review)))return invalid('fsrsCardsByAtom');
    fsrsCardsByAtom[id]={...card,learning_steps:card.learning_steps??0} as unknown as SerializedFsrsCard;
  }
  const confusionPairs:Record<string,Record<string,number>>={};
  for(const [id,row] of Object.entries(optionalRecord(raw.confusionPairs,'confusionPairs'))){
    if(!record(row)||!Object.keys(row).every(validId))return invalid('confusionPairs');
    const out:Record<string,number>={};
    for(const [other,v] of Object.entries(row)){if(!integer(v))return invalid('confusionPairs');out[other]=v;}
    confusionPairs[id]=out;
  }
  if(raw.topicRecallProofs!==undefined&&(!Array.isArray(raw.topicRecallProofs)||
    !raw.topicRecallProofs.every(p=>record(p)&&p.lang===lang)))return invalid('topicRecallProofs');
  // Use the existing proof validator; reject invalid evidence rather than silently turning it into mastery.
  const proofs=normalizeTopicRecallProofs(raw.topicRecallProofs);
  if(Array.isArray(raw.topicRecallProofs)&&proofs.length!==raw.topicRecallProofs.length)return invalid('topicRecallProofs');
  return {verifiedAtoms,completedLessonIds,xp:raw.xp,activeDates,todayDate,todayLessons,blitzRings,
    provisionalAtoms:strings(raw.provisionalAtoms,'provisionalAtoms'),demotedAtoms:strings(raw.demotedAtoms,'demotedAtoms'),
    bookmarkedAtoms:strings(raw.bookmarkedAtoms,'bookmarkedAtoms'),reassessedSenseKeys:strings(raw.reassessedSenseKeys,'reassessedSenseKeys'),
    todayCompletedIds:strings(raw.todayCompletedIds,'todayCompletedIds'),topicRecallProofs:proofs,
    fsrsDueByAtom,fsrsCardsByAtom,confusionPairs};
}

/** Single-book exports, including old {profile,progress}, are bound to the exported language.
 * Multi-book exports are bound to their explicit language keys. Never guess an unknown language. */
export function parseProgressBackup(value:unknown,context:BackupContext):BackupPlan{
  if(!record(value))return invalid('tệp JSON');
  const profile=value.profile===undefined?null:value.profile;
  if(profile!==null&&!record(profile))return invalid('profile');
  const rawProfileId=profile?.profileId;
  if(rawProfileId!==undefined&&!validId(rawProfileId))return invalid('profileId');
  const sourceProfileId=typeof rawProfileId==='string'?rawProfileId:null;
  const sourceProfileName=typeof profile?.name==='string'?profile.name.slice(0,80):null;
  if(value.schemaVersion!==undefined&&value.schemaVersion!==2)return invalid('phiên bản');
  if(value.progress!==undefined&&value.progressByLang!==undefined)return invalid('phạm vi sao lưu');
  const progressByLang:Partial<Record<LangId,ProgressSnapshot>>={};
  if(value.progressByLang!==undefined){
    if(value.scope!==undefined&&value.scope!=='multi-language')return invalid('phạm vi sao lưu');
    if(!record(value.progressByLang))return invalid('progressByLang');
    const languages=Object.keys(value.progressByLang);
    if(!languages.length||!languages.every(isLang))return invalid('ngôn ngữ');
    for(const lang of languages){progressByLang[lang]=checkedSnapshot(value.progressByLang[lang],lang);}
    return {mode:'merge-books',sourceProfileId,sourceProfileName,progressByLang,languages};
  }
  if(value.scope!==undefined&&value.scope!=='single-language')return invalid('phạm vi sao lưu');
  const lang=value.schemaVersion===2?value.lang:profile?.lang;
  if(!isLang(lang))return fail('Tệp sao lưu không ghi rõ ngôn ngữ. Không thể khôi phục an toàn.');
  if(profile?.lang!==undefined&&profile.lang!==lang)return invalid('ngôn ngữ trong hồ sơ');
  if(lang!==context.lang)return fail('Tệp sao lưu của sách '+lang+' không thuộc sách đang mở ('+context.lang+'). Hãy mở đúng sách rồi thử lại.');
  progressByLang[lang]=checkedSnapshot(value.progress,lang);
  return {mode:'replace-book',sourceProfileId,sourceProfileName,progressByLang,languages:[lang]};
}

/** Preserve the old same-book restore and multi-book merge semantics only after
 * explicit confirmation. Capture exact destination keys before writing; verify durable bytes.
 * A storage failure rolls back attempted writes without touching unrelated data. */
export function applyScopedBackup(plan:BackupPlan,context:BackupContext,isCurrent:()=>boolean,
 storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>=localStorage):{ok:true}|{ok:false;reason:string}{
  if(!isCurrent())return {ok:false,reason:'Hồ sơ hoặc sách đã thay đổi. Hãy chọn lại tệp sao lưu.'};
  if(!plan.languages.length||!plan.languages.every(isLang)||
    (plan.mode==='replace-book'&&(plan.languages.length!==1||plan.languages[0]!==context.lang)))
    return {ok:false,reason:'Phạm vi khôi phục không còn hợp lệ.'};
  const writes:{key:string;before:string|null;after:string}[]=[];
  const attempted:typeof writes=[];
  try{
    for(const lang of plan.languages){
      const imported=plan.progressByLang[lang];if(!imported)throw Error('missing snapshot');
      const key=storageKeyForLang(lang,context.profileId);
      const before=storage.getItem(key);
      let next=imported;
      if(plan.mode==='merge-books'&&before!==null){
        const existing=checkedSnapshot(JSON.parse(before),lang);
        next=mergeProgressSnapshots(existing,imported);
        // Sync merge can discard demotion when an atom is historically verified.
        // Backup merge must not silently promote an item either snapshot demoted.
        next.demotedAtoms=[...new Set([...existing.demotedAtoms,...imported.demotedAtoms])];
      }
      writes.push({key,before,after:JSON.stringify(next)});
    }
    for(const w of writes){
      if(!isCurrent())throw Error('context changed');
      if(storage.getItem(w.key)!==w.before)throw Error('concurrent write');
      attempted.push(w);storage.setItem(w.key,w.after);
      if(storage.getItem(w.key)!==w.after)throw Error('storage did not persist');
    }
    return {ok:true};
  }catch{
    let restored=true;
    for(const w of [...attempted].reverse()){
      try{
        const current=storage.getItem(w.key);
        if(current===w.before)continue;
        if(current!==w.after){restored=false;continue;} // Never overwrite another concurrent writer.
        if(w.before===null)storage.removeItem(w.key);else storage.setItem(w.key,w.before);
        if(storage.getItem(w.key)!==w.before)restored=false;
      }catch{restored=false;}
    }
    return {ok:false,reason:restored?'Không thể khôi phục tệp; tiến độ cũ chưa bị thay đổi.':'Không xác minh được việc khôi phục dữ liệu cũ. Hãy giữ tệp sao lưu và kiểm tra bộ nhớ trước khi thử lại.'};
  }
}
