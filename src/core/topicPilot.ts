import type { CompiledCorpus, CompiledLesson, LangId } from './types';
/** Explicit source-backed, text-only pilot; not the general tag catalog.
 * Source audit exact Phase9 anchors, rechecked on ec0ee9a8. No new vocabulary.
 * AU hi, Thai travel and all unreviewed anchors remain out of this ledger.
 */
export interface TopicPilotAnchor {
  readonly key:string; readonly lang:LangId; readonly themeId:string; readonly atomId:string;
  readonly lessonId:string; readonly ring:number; readonly tier:number;
  readonly prefix:readonly string[]; readonly parts:readonly string[]; readonly lessonWords:readonly string[];
  readonly meaning:string; readonly phonetic:string; readonly source:string; readonly cue:string;
}
export const TOPIC_PILOT_ANCHORS: readonly TopicPilotAnchor[] = Object.freeze([
  {
    "key": "en-AU|greeting|thank",
    "lessonWords": ["thank", "ask", "bring"],
    "lang": "en-AU",
    "themeId": "greeting",
    "atomId": "thank",
    "lessonId": "r1-t1-u59",
    "ring": 1,
    "tier": 1,
    "prefix": [],
    "parts": [],
    "meaning": "cám ơn, biết ơn",
    "phonetic": "/ˈθæŋk/",
    "source": "https://dictionary.cambridge.org/dictionary/english/thank",
    "cue": "cám ơn, biết ơn (động từ)"
  },
  {
    "key": "de|greeting|danke",
    "lessonWords": ["danke", "ach", "alter"],
    "lang": "de",
    "themeId": "greeting",
    "atomId": "danke",
    "lessonId": "r1-t1-u90",
    "ring": 1,
    "tier": 1,
    "prefix": [],
    "parts": [],
    "meaning": "lời cảm ơn, sự cảm ơn",
    "phonetic": "[ˈdaŋkə]",
    "source": "https://www.duden.de/rechtschreibung/danke",
    "cue": "lời cảm ơn, sự cảm ơn (cách nói lịch sự)"
  },
  {
    "key": "de|greeting|hallo",
    "lessonWords": ["hallo", "hi", "na"],
    "lang": "de",
    "themeId": "greeting",
    "atomId": "hallo",
    "lessonId": "r1-t1-u91",
    "ring": 1,
    "tier": 1,
    "prefix": [],
    "parts": [],
    "meaning": "chào",
    "phonetic": "/ˈhalo/",
    "source": "https://www.duden.de/rechtschreibung/hallo",
    "cue": "chào"
  },
  {
    "key": "en|travel|hotel",
    "lessonWords": ["hotel", "information", "keeping"],
    "lang": "en",
    "themeId": "travel",
    "atomId": "hotel",
    "lessonId": "r2-t1-u378",
    "ring": 2,
    "tier": 1,
    "prefix": [],
    "parts": [],
    "meaning": "khách sạn",
    "phonetic": "/(h)əʊˈtɛl/",
    "source": "https://dictionary.cambridge.org/dictionary/english/hotel",
    "cue": "khách sạn"
  },
  {
    "key": "en|travel|trip",
    "lessonWords": ["trip", "accident", "advice"],
    "lang": "en",
    "themeId": "travel",
    "atomId": "trip",
    "lessonId": "r2-t1-u389",
    "ring": 2,
    "tier": 1,
    "prefix": [],
    "parts": [],
    "meaning": "cuộc đi chơi, cuộc dạo chơi, cuộc du ngoạn",
    "phonetic": "/trĭp/",
    "source": "https://dictionary.cambridge.org/dictionary/english/trip",
    "cue": "cuộc đi chơi, cuộc dạo chơi, cuộc du ngoạn"
  },
  {
    "key": "en|travel|bus",
    "lessonWords": ["bus", "center", "charge"],
    "lang": "en",
    "themeId": "travel",
    "atomId": "bus",
    "lessonId": "r2-t1-u399",
    "ring": 2,
    "tier": 1,
    "prefix": [],
    "parts": [],
    "meaning": "xe buýt",
    "phonetic": "/ˈbʌs/",
    "source": "https://dictionary.cambridge.org/dictionary/english/bus",
    "cue": "xe buýt"
  }
] as const);
export const TOPIC_RECALL_VERSION='topic-text-recall-v1' as const;
export const TOPIC_RECALL_PAUSE_MS=3000;
export interface TopicRecallOutcome {round:1|2;typed:string;at:number}
export interface TopicRecallProof {
  anchorKey:string; lang:LangId; themeId:string; atomId:string; lessonId:string;
  fingerprint:string; version:typeof TOPIC_RECALL_VERSION; outcomes:readonly [TopicRecallOutcome,TopicRecallOutcome];
  completedAt:string;
}
export interface ResolvedTopicAnchor { anchor:TopicPilotAnchor; lesson:CompiledLesson; fingerprint:string }
const anchorByKey=new Map(TOPIC_PILOT_ANCHORS.map(a=>[a.key,a]));
const same=(a:readonly string[],b:readonly string[])=>a.length===b.length&&a.every((x,i)=>x===b[i]);
/** Fail closed if lexical version, tag, relevant canonical position or audited source changes. */
export function resolveTopicAnchor(corpus:CompiledCorpus,key:string):ResolvedTopicAnchor|null {
  const anchor=anchorByKey.get(key);
  if(!anchor||anchor.lang!==corpus.lang||!corpus.themes?.some(t=>t.id===anchor.themeId)||!Object.hasOwn(corpus.atoms,anchor.atomId))return null;
  const a=corpus.atoms[anchor.atomId],matches=corpus.lessons.filter(l=>l.w.includes(anchor.atomId));
  if(matches.length!==1||a.v!==anchor.meaning||a.p!==anchor.phonetic||a.r!==anchor.ring||a.t!==anchor.tier||a.themeReview||a.senseReview||!a.th?.includes(anchor.themeId)||!same(a.parts??[],anchor.parts))return null;
  const lesson=matches[0],idx=lesson.w.indexOf(anchor.atomId);
  if(lesson.id!==anchor.lessonId||lesson.r!==a.r||lesson.t!==a.t||lesson.w.filter(id=>id===anchor.atomId).length!==1||!same(lesson.w,anchor.lessonWords)||!same(lesson.w.slice(0,idx),anchor.prefix))return null;
  const fingerprint=JSON.stringify([TOPIC_RECALL_VERSION,anchor.key,anchor.source,anchor.cue,anchor.atomId,a.v,a.p,a.r,a.t,lesson.id,anchor.lessonWords,anchor.prefix,anchor.parts]);
  return {anchor,lesson,fingerprint};
}
export function normalizeTopicRecallProofs(value:unknown):TopicRecallProof[] {
  if(!Array.isArray(value))return [];
  const output=new Map<string,TopicRecallProof>();
  for(const raw of value.slice(0,100)){
    if(!raw||typeof raw!=='object'||Array.isArray(raw))continue;
    const q=raw as Partial<TopicRecallProof>,a=typeof q.anchorKey==='string'?anchorByKey.get(q.anchorKey):undefined;
    if(!a||q.lang!==a.lang||q.themeId!==a.themeId||q.atomId!==a.atomId||q.lessonId!==a.lessonId||q.version!==TOPIC_RECALL_VERSION||typeof q.fingerprint!=='string'||q.fingerprint.length>2048||!Array.isArray(q.outcomes)||q.outcomes.length!==2||typeof q.completedAt!=='string'||!Number.isFinite(Date.parse(q.completedAt)))continue;
    const [first,second]=q.outcomes;
    if(!first||!second||first.round!==1||second.round!==2||first.typed!==a.atomId||second.typed!==a.atomId||!Number.isFinite(first.at)||!Number.isFinite(second.at)||first.at<0||second.at-first.at<TOPIC_RECALL_PAUSE_MS||Date.parse(q.completedAt)!==second.at)continue;
    const clean:TopicRecallProof={anchorKey:a.key,lang:a.lang,themeId:a.themeId,atomId:a.atomId,lessonId:a.lessonId,fingerprint:q.fingerprint,version:TOPIC_RECALL_VERSION,outcomes:[{round:1,typed:a.atomId,at:first.at},{round:2,typed:a.atomId,at:second.at}],completedAt:q.completedAt};
    const k=JSON.stringify([a.key,clean.fingerprint]);if(!output.has(k))output.set(k,clean);
  }
  return [...output.values()].slice(0,32);
}
/** Only current exact source fingerprints from objective pilot proof records qualify.
 * Caller still verifies demotion/provisional and all real dependencies/prefix. */
export function topicProofsByAtom(corpus:CompiledCorpus,raw:unknown):Map<string,ResolvedTopicAnchor>{
  const out=new Map<string,ResolvedTopicAnchor>();
  for(const p of normalizeTopicRecallProofs(raw)){ const valid=resolveTopicAnchor(corpus,p.anchorKey);if(valid&&p.fingerprint===valid.fingerprint)out.set(p.atomId,valid); }
  return out;
}
