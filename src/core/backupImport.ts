import { ALL_LANG_IDS, type LangId } from './types';
import { storageKeyForLang, decodeProgressSnapshot, migrateCapturedCompletionProgress, type ProgressSnapshot, type SerializedFsrsCard } from './worldStore';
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

/** Export the progress actually stored for the selected owner/book, not a
 * potentially stale React snapshot. The v2 importer needs only these scope
 * fields; email, account details, age and settings never enter the file. */
export function captureProgressBackup(context:BackupContext,profileName:string,isCurrent:()=>boolean,
 observed:ProgressSnapshot,storage:Pick<Storage,'getItem'>=localStorage){
 if(!isCurrent())return null;
 try{
  const key=storageKeyForLang(context.lang,context.profileId),raw=storage.getItem(key);
  // An erased/missing key from a previously populated screen is ambiguous.
  // todayDate alone is initialized even for an empty book; any actual
  // learning, review, history, or saved-word evidence forbids a blank export.
  if(raw===null&&(observed.xp>0||observed.todayLessons>0||
    [observed.completedLessonIds,observed.verifiedAtoms,observed.provisionalAtoms,observed.demotedAtoms,
     observed.bookmarkedAtoms,observed.topicRecallProofs,observed.reassessedSenseKeys,observed.blitzRings,
     observed.activeDates,observed.todayCompletedIds].some(list=>!!list?.length)||
    [observed.fsrsDueByAtom,observed.fsrsCardsByAtom,observed.confusionPairs].some(map=>!!map&&Object.keys(map).length>0)))return null;
  const progress=raw===null?decodeProgressSnapshot({}):checkedSnapshot(JSON.parse(raw),context.lang);
  // Historical imports accepted arbitrary extra fields on FSRS cards.
  // Preserve those stored bytes and backward import behavior, but export only
  // the actual SerializedFsrsCard schema (including optional last_review).
  progress.fsrsCardsByAtom=Object.fromEntries(Object.entries(progress.fsrsCardsByAtom??{}).map(([id,c])=>[id,{
    due:c.due,stability:c.stability,difficulty:c.difficulty,elapsed_days:c.elapsed_days,scheduled_days:c.scheduled_days,
    reps:c.reps,lapses:c.lapses,learning_steps:c.learning_steps,state:c.state,
    ...(c.last_review!==undefined?{last_review:c.last_review}:{})
  }]));
  if(!isCurrent()||storage.getItem(key)!==raw||!isCurrent())return null;
  return {schemaVersion:2 as const,scope:'single-language' as const,lang:context.lang,
    exportedAt:new Date().toISOString(),profile:{profileId:context.profileId,name:profileName.slice(0,80),lang:context.lang},progress};
 }catch{return null;}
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
 storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>=localStorage):{ok:true;progress:ProgressSnapshot;verifiedByLang:Partial<Record<LangId,ProgressSnapshot>>}|{ok:false;reason:string}{
  if(!isCurrent())return {ok:false,reason:'Hồ sơ hoặc sách đã thay đổi. Hãy chọn lại tệp sao lưu.'};
  if(!plan.languages.length||!plan.languages.every(isLang)||
    (plan.mode==='replace-book'&&(plan.languages.length!==1||plan.languages[0]!==context.lang)))
    return {ok:false,reason:'Phạm vi khôi phục không còn hợp lệ.'};
  const writes:{key:string;before:string|null;after:string;lang:LangId;progress:ProgressSnapshot}[]=[];
  const attempted:typeof writes=[];
  try{
    const currentKey=storageKeyForLang(context.lang,context.profileId);
    const currentOutsidePlan=!plan.languages.includes(context.lang);
    const outsideRaw=currentOutsidePlan?storage.getItem(currentKey):null;
    const outsideSnapshot=currentOutsidePlan?(outsideRaw===null?decodeProgressSnapshot({}):checkedSnapshot(JSON.parse(outsideRaw),context.lang)):null;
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
      // Preserve the existing authenticated active-book alias migration, but
      // include it in the same verified write rather than a later fallback read.
      if(lang===context.lang)next=migrateCapturedCompletionProgress(next,lang);
      writes.push({key,before,after:JSON.stringify(next),lang,progress:next});
    }
    for(const w of writes){
      if(!isCurrent())throw Error('context changed');
      if(storage.getItem(w.key)!==w.before)throw Error('concurrent write');
      attempted.push(w);storage.setItem(w.key,w.after);
      if(storage.getItem(w.key)!==w.after)throw Error('storage did not persist');
    }
    if(!isCurrent()||writes.some(w=>storage.getItem(w.key)!==w.after)||
      (currentOutsidePlan&&storage.getItem(currentKey)!==outsideRaw)||!isCurrent())throw Error('context or storage changed');
    const progress=outsideSnapshot??writes.find(w=>w.lang===context.lang)?.progress;
    if(!progress)throw Error('missing active snapshot');
    const verifiedByLang:Partial<Record<LangId,ProgressSnapshot>>=Object.fromEntries(writes.map(w=>[w.lang,w.progress]));
    verifiedByLang[context.lang]=progress;
    return {ok:true,progress,verifiedByLang};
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
