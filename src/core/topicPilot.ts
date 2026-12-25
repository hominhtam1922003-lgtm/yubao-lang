import type { CompiledCorpus, CompiledLesson, LangId } from './types';
/** Explicit source-backed, text-only pilot; not the general tag catalog.
 * Source audit exact Phase9 anchors, rechecked on ec0ee9a8. No new vocabulary.
 * AU/EN hi, Thai compounds and unreviewed anchors remain out of this ledger.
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
,
  // 20 source-reviewed expansion anchors; no corpus/tag/audio changes.
  {"key":"zh|travel|前","lang":"zh","themeId":"travel","atomId":"前","lessonId":"zh:r1:t1:u36","ring":1,"tier":1,"prefix":[],"parts":[],"lessonWords":["前","后","面"],"meaning":"trước, phía trước","phonetic":"qián","source":"https://dict.concised.moe.edu.tw/dictView.jsp?ID=25160","cue":"trước, phía trước (chữ đơn chỉ vị trí hoặc thời gian)"},
  {"key":"zh|travel|后","lang":"zh","themeId":"travel","atomId":"后","lessonId":"zh:r1:t1:u36","ring":1,"tier":1,"prefix":["前"],"parts":[],"lessonWords":["前","后","面"],"meaning":"sau","phonetic":"hòu","source":"https://dict.concised.moe.edu.tw/dictView.jsp?ID=19555","cue":"sau (chữ đơn chỉ vị trí hoặc thời gian)"},
  {"key":"zh|travel|右","lang":"zh","themeId":"travel","atomId":"右","lessonId":"zh:r1:t1:u71","ring":1,"tier":1,"prefix":[],"parts":[],"lessonWords":["右","左","肉"],"meaning":"bên phải, phía phải","phonetic":"yòu","source":"https://dict.concised.moe.edu.tw/dictView.jsp?ID=41525","cue":"bên phải, phía phải (chữ đơn)"},
  {"key":"zh|travel|左","lang":"zh","themeId":"travel","atomId":"左","lessonId":"zh:r1:t1:u71","ring":1,"tier":1,"prefix":["右"],"parts":[],"lessonWords":["右","左","肉"],"meaning":"bên trái, phía trái","phonetic":"zuǒ","source":"https://dict.concised.moe.edu.tw/dictView.jsp?ID=37432","cue":"bên trái, phía trái (chữ đơn)"},
  {"key":"zh|travel|东","lang":"zh","themeId":"travel","atomId":"东","lessonId":"zh:r1:t1:u56","ring":1,"tier":1,"prefix":[],"parts":[],"lessonWords":["东","走","路"],"meaning":"phía đông","phonetic":"dōng","source":"https://dict.concised.moe.edu.tw/dictView.jsp?ID=9744","cue":"phía đông (chữ đơn)"},
  {"key":"zh|travel|前面","lang":"zh","themeId":"travel","atomId":"前面","lessonId":"zh:r1:t2:u123","ring":1,"tier":2,"prefix":[],"parts":[],"lessonWords":["前面","后面","前天"],"meaning":"phía trước, đằng trước","phonetic":"qián miàn","source":"https://dict.concised.moe.edu.tw/dictView.jsp?ID=25165","cue":"phía trước, đằng trước (từ hai chữ)"},
  {"key":"ja|greeting|ありがとう","lang":"ja","themeId":"greeting","atomId":"ありがとう","lessonId":"r1-t1-u63","ring":1,"tier":1,"prefix":[],"parts":[],"lessonWords":["ありがとう","おはよう","安い"],"meaning":"cám ơn, lời nói để tỏ sự biết ơn tới người khác","phonetic":"ありがとー","source":"https://www.irodori.jpf.go.jp/assets/data/wordlist_X.pdf#page=3","cue":"cảm ơn (lời nói thông thường, không trang trọng)"},
  {"key":"ja|greeting|おはよう","lang":"ja","themeId":"greeting","atomId":"おはよう","lessonId":"r1-t1-u63","ring":1,"tier":1,"prefix":["ありがとう"],"parts":[],"lessonWords":["ありがとう","おはよう","安い"],"meaning":"chào buổi sáng","phonetic":"おはよー","source":"https://www.irodori.jpf.go.jp/assets/data/wordlist_X.pdf#page=3","cue":"chào buổi sáng (thân mật)"},
  {"key":"ja|greeting|いいえ","lang":"ja","themeId":"greeting","atomId":"いいえ","lessonId":"ja:r1:t1:repair-no","ring":1,"tier":1,"prefix":[],"parts":[],"lessonWords":["いいえ"],"meaning":"không (lời đáp phủ định lịch sự)","phonetic":"iie","source":"https://dictionary.cambridge.org/dictionary/japanese-english/%E3%81%84%E3%81%84%E3%81%88","cue":"không (lời đáp phủ định lịch sự)"},
  {"key":"ja|travel|バス","lang":"ja","themeId":"travel","atomId":"バス","lessonId":"r2-t1-u162","ring":2,"tier":1,"prefix":[],"parts":[],"lessonWords":["バス","車","船"],"meaning":"xe buýt","phonetic":"ばす · basu","source":"https://www.irodori.jpf.go.jp/assets/data/wordlist_Z.pdf#page=19","cue":"xe buýt (viết katakana)"},
  {"key":"ko|travel|길","lang":"ko","themeId":"travel","atomId":"길","lessonId":"r1-t1-u14","ring":1,"tier":1,"prefix":[],"parts":[],"lessonWords":["길","손","눈"],"meaning":"con đường, lối đi","phonetic":"gil","source":"https://krdict.korean.go.kr/eng/dicSearch/SearchView?ParaWordNo=59251","cue":"con đường, lối đi"},
  {"key":"ko|travel|역","lang":"ko","themeId":"travel","atomId":"역","lessonId":"r1-t1-u16","ring":1,"tier":1,"prefix":[],"parts":[],"lessonWords":["역","기","지"],"meaning":"nhà ga, trạm tàu (gốc Dịch)","phonetic":"yeok","source":"https://krdict.korean.go.kr/eng/dicSearch/SearchView?ParaWordNo=70724&nation=eng&nationCode=6","cue":"nhà ga, trạm tàu (nghĩa danh từ chỉ nhà ga)"},
  {"key":"th|travel|มา","lang":"th","themeId":"travel","atomId":"มา","lessonId":"r1-t1-u2","ring":1,"tier":1,"prefix":[],"parts":[],"lessonWords":["มา","กิน","น้ำ"],"meaning":"đến, tới","phonetic":"maa","source":"https://dictionary.cambridge.org/dictionary/english-thai/come","cue":"đến, tới (di chuyển về phía người nói)"},
  {"key":"th|greeting|ไม่","lang":"th","themeId":"greeting","atomId":"ไม่","lessonId":"r1-t1-u8","ring":1,"tier":1,"prefix":[],"parts":[],"lessonWords":["ไม่","เผ็ด","หวาน"],"meaning":"không (từ phủ định)","phonetic":"mâi","source":"https://dictionary.cambridge.org/dictionary/english-thai/not","cue":"không (từ phủ định, không phải số hay đại từ)"},
  {"key":"fr|travel|le train","lang":"fr","themeId":"travel","atomId":"le train","lessonId":"r1-t1-u6","ring":1,"tier":1,"prefix":[],"parts":[],"lessonWords":["le train","le chemin","le fer"],"meaning":"tàu hỏa","phonetic":"/lə tʁɛ̃/","source":"https://www.larousse.fr/dictionnaires/francais/train/78943","cue":"tàu hỏa (kèm mạo từ xác định giống đực)"},
  {"key":"fr|travel|le billet","lang":"fr","themeId":"travel","atomId":"le billet","lessonId":"r1-t1-u15","ring":1,"tier":1,"prefix":[],"parts":[],"lessonWords":["le billet","l’argent","parler"],"meaning":"tấm vé (tàu, máy bay, bảo tàng); tờ tiền giấy","phonetic":"/lə bijɛ/","source":"https://www.larousse.fr/dictionnaires/francais/billet/9308","cue":"tấm vé đi tàu/xe hoặc tờ tiền giấy (kèm mạo từ xác định giống đực)"},
  {"key":"de|travel|die Straße","lang":"de","themeId":"travel","atomId":"die Straße","lessonId":"r2-t1-u168","ring":2,"tier":1,"prefix":[],"parts":[],"lessonWords":["die Straße","die Tat","die Waffe"],"meaning":"phố, đường phố","phonetic":"/ˈʃtʁaːsə/","source":"https://www.duden.de/rechtschreibung/Strasze","cue":"phố, đường phố (kèm mạo từ xác định giống cái)"},
  {"key":"de|travel|das Hotel","lang":"de","themeId":"travel","atomId":"das Hotel","lessonId":"r2-t1-u216","ring":2,"tier":1,"prefix":[],"parts":[],"lessonWords":["das Hotel","das Laden","das Lügen"],"meaning":"khách sạn","phonetic":"/hoˈtɛl/","source":"https://www.duden.de/rechtschreibung/Hotel","cue":"khách sạn (kèm mạo từ xác định giống trung)"},
  {"key":"en|greeting|welcome","lang":"en","themeId":"greeting","atomId":"welcome","lessonId":"r1-t1-u10","ring":1,"tier":1,"prefix":[],"parts":[],"lessonWords":["welcome","introduce","country"],"meaning":"chào mừng","phonetic":"/ˈwelkəm/","source":"https://dictionary.cambridge.org/us/dictionary/english/welcome","cue":"chào mừng (lời chào người vừa đến)"},
  {"key":"en-AU|greeting|mate","lang":"en-AU","themeId":"greeting","atomId":"mate","lessonId":"r1-t1-u1","ring":1,"tier":1,"prefix":[],"parts":[],"lessonWords":["mate","g’day","brekkie"],"meaning":"bạn ơi, anh bạn (xưng hô thân mật quốc dân)","phonetic":"/mæɪt/","source":"https://www.australia.com/en-my/facts-and-planning/about-australia/the-aussie-way-of-life.html","cue":"bạn ơi, anh bạn (cách gọi thân mật ở Úc)"}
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
/** The pinned legacy Mandarin corpus omits locale metadata. Do not infer zh from an arbitrary missing/invalid locale. */
export function topicCorpusLanguage(corpus:CompiledCorpus):LangId|null {
  if(corpus.lang!==undefined)return TOPIC_PILOT_ANCHORS.some(a=>a.lang===corpus.lang)?corpus.lang:null;
  return corpus.bcp47===undefined&&corpus.scriptMode===undefined&&corpus.lessons?.[0]?.id.startsWith('zh:')&&corpus.themes?.some(t=>t.id==='greet')?'zh':null;
}
const anchorByKey=new Map(TOPIC_PILOT_ANCHORS.map(a=>[a.key,a]));
const same=(a:readonly string[],b:readonly string[])=>a.length===b.length&&a.every((x,i)=>x===b[i]);
/** Fail closed if lexical version, tag, relevant canonical position or audited source changes. */
export function resolveTopicAnchor(corpus:CompiledCorpus,key:string):ResolvedTopicAnchor|null {
  const anchor=anchorByKey.get(key);
  if(!anchor||anchor.lang!==topicCorpusLanguage(corpus)||!corpus.themes?.some(t=>t.id===anchor.themeId)||!Object.hasOwn(corpus.atoms,anchor.atomId))return null;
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
