import { ownerStorageKey, getStorageOwnerRevision } from './storageOwner';
import { DE_OLD_ID, DE_NEW_ID, germanAliasStatePresence } from './dePedagogicAlias';
import { CORPUS_RELEASE_COUNTS, CORPUS_RELEASE_SHA256 } from './corpusRevision';
import { getHumanLearningClip,isTtsPolicyLearningOnlyPath,isPolicyCoverageSingleton } from './humanLearningAudio';
import { normalizeTopicRecallProofs, type TopicRecallProof } from './topicPilot';
import { exactComponents, inspectSentence, lessonPrerequisiteIssue, lessonStructuralIssue, verifiedStudyAtoms, verifiedFullLessonIds, standardRecordedStudyAtoms, isUsableExample, reviewEligibility, buildRepairChoices, studyOrder, hasRecordedLessonEvidence, correctedSenseKey, hasReassessedSense } from './lessonIntegrity';
import {
  reviewCardFsrs5,
  type ReviewGrade,
  type SerializedFsrsCard,
} from './fsrsEngine';
import {
  ALL_LANG_IDS,
  type CompiledAtom,
  type CompiledCorpus,
  type CompiledLesson,
  type LangId,
  type LessonVisualStatus,
  type LockMode,
  type WorldRing,
  type WorldTier,
} from './types';

export type { ReviewGrade, SerializedFsrsCard };

export interface ProgressSnapshot {
  verifiedAtoms: string[];
  provisionalAtoms: string[];
  demotedAtoms: string[];
  bookmarkedAtoms: string[];
  completedLessonIds: string[];
  topicRecallProofs?: TopicRecallProof[]; // independent text-only objective topic evidence; no full lesson/XP/FSRS
  reassessedSenseKeys?: string[]; // actual completed lesson evidence for exact corrected meaning/reading version
  blitzRings: number[];
  fsrsDueByAtom: Record<string, string>; // Legacy & fast due index (ISO due date)
  fsrsCardsByAtom?: Record<string, SerializedFsrsCard>; // True FSRS-5 full DSR card state
  confusionPairs?: Record<string, Record<string, number>>; // Confusion Matrix: expectedId -> wrongId -> count
  xp: number;
  activeDates: string[]; // YYYY-MM-DD local study dates for honest non-toxic streak
  todayDate: string; // YYYY-MM-DD
  todayLessons: number;
  todayCompletedIds?: string[]; // Anti-XP-farming: prevents unlimited same-day replay XP
}

export interface HonestBadge {
  id: string;
  titleVi: string;
  descVi: string;
  earned: boolean;
  progressLabel: string;
  kind: 'verified' | 'history';
}

/** Current competencies use only the same canonical evidence as study/review.
 * Historical activity milestones remain visible, without claiming current mastery. */
export function computeHonestBadges(
  snap: ProgressSnapshot,
  totalLanguagesStarted = 0,
  corpus?: CompiledCorpus,
): HonestBadge[] {
  const streak = computeStudyStreak(snap.activeDates ?? []);
  const known = corpus ? standardRecordedStudyAtoms(corpus,snap) : new Set<string>();
  const wordsDone = corpus ? [...known].filter(id=>corpus.atoms[id]?.t===1).length : 0;
  const durableCount = Object.entries(snap.fsrsCardsByAtom ?? {})
    .filter(([id,c])=>known.has(id) && !!c && Number.isFinite(c.stability) && c.stability>=14).length;
  const lessonsDone = corpus ? verifiedFullLessonIds(corpus,snap).size : 0;
  const verifiedLabel=(n:number,total:number,unit:string)=>corpus?`${Math.min(total,n)}/${total} ${unit}`:'Cần tải sách để kiểm định';

  return [
    {
      id: 'first-page', kind:'verified',
      titleVi: 'Trang Sách Đầu Tiên',
      descVi: 'Hoàn thành một bài hợp lệ với toàn bộ đơn vị hiện được xác thực',
      earned: lessonsDone >= 1,
      progressLabel: verifiedLabel(lessonsDone,1,'bài'),
    },
    {
      id: 'steady-7', kind:'history',
      titleVi: 'Nhịp Đọc 7 Ngày',
      descVi: 'Lịch sử hoạt động học được ghi nhận trong 7 ngày liên tiếp',
      earned: streak >= 7,
      progressLabel: `${Math.min(7, streak)}/7 ngày`,
    },
    {
      id: 'roots-50', kind:'verified',
      titleVi: 'Nền Móng 50 Từ',
      descVi: '50 đơn vị từ vựng bậc 1 có bằng chứng xác thực hợp lệ trong sách hiện tại',
      earned: wordsDone >= 50,
      progressLabel: verifiedLabel(wordsDone,50,'từ'),
    },
    {
      id: 'durable-20', kind:'verified',
      titleVi: 'Trí Nhớ Dài Hạn',
      descVi: '20 thẻ từ đã xác thực có độ bền ghi nhớ ước tính từ 14 ngày trở lên',
      earned: durableCount >= 20,
      progressLabel: verifiedLabel(durableCount,20,'thẻ'),
    },
    {
      id: 'polyglot-2', kind:'history',
      titleVi: 'Dấu Mốc Đa Ngữ',
      descVi: 'Có lịch sử hoàn thành bài được lưu trong ít nhất 2 cuốn sách, không phải chứng nhận năng lực hiện tại',
      earned: totalLanguagesStarted >= 2,
      progressLabel: `${Math.min(2,totalLanguagesStarted)}/2 cuốn`,
    },
  ];
}

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function computeStudyStreak(activeDates: readonly string[], now = new Date()): number {
  if (!activeDates.length) return 0;
  const set = new Set(activeDates);
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayKey = getLocalDateKey(cursor);
  if (!set.has(todayKey)) {
    cursor.setDate(cursor.getDate() - 1);
    if (!set.has(getLocalDateKey(cursor))) return 0;
  }
  let streak = 0;
  while (set.has(getLocalDateKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function recordStudyDay(
  snap: ProgressSnapshot,
  addLessonCount: number,
  now = new Date(),
): { activeDates: string[]; todayDate: string; todayLessons: number } {
  const today = getLocalDateKey(now);
  const dates = new Set(snap.activeDates ?? []);
  dates.add(today);
  const todayLessons = (snap.todayDate === today ? snap.todayLessons : 0) + addLessonCount;
  return {
    activeDates: [...dates].sort().slice(-365),
    todayDate: today,
    todayLessons,
  };
}

const BASE_STORAGE_KEY = 'linhthu-worldtree-progress-v1';
const CJK_RE = /[\u4e00-\u9fff]/g;

let activeProfileNamespace = 'default';

export function setActiveProgressProfileId(profileId: string): void {
  activeProfileNamespace = profileId && profileId !== 'default' ? profileId : 'default';
}

export function getActiveProgressProfileId(): string {
  return activeProfileNamespace;
}

export function storageKeyForLang(lang: LangId = 'zh', profileId = activeProfileNamespace): string {
  const prefix = profileId && profileId !== 'default' ? `${BASE_STORAGE_KEY}:p:${profileId}` : BASE_STORAGE_KEY;
  return ownerStorageKey(lang === 'zh' ? prefix : `${prefix}:${lang}`);
}

export function cleanShortGloss(raw: string | undefined, maxLen = 48): string {
  if (!raw) return '';
  const cleaned = String(raw).replace(/^[,;:\s]+/, '').trim();
  const unwrapped = cleaned.replace(/^(?:\([^)]+\)\s*)+/, (m, _off, full) =>
    m.trim() === full.trim() ? full.trim().slice(1, -1) : '',
  );
  const parts = unwrapped
    .split(/[;,]/)
    .map((p) => p.replace(/^[,;:\s]+/, '').replace(/^(?:\([^)]+\)\s*)+/, '').replace(/\s*\([^)]{20,}\)$/g, '').trim())
    .filter(Boolean);
  const first = parts[0] || unwrapped.replace(/^\(|\)$/g, '').trim() || cleaned;
  return first.length > maxLen ? `${first.slice(0, maxLen - 1).trim()}…` : first;
}

export function extractCjk(s: string): string[] {
  return String(s || '').match(CJK_RE) ?? [];
}

/**
 * Language-agnostic compositional component extractor:
 * - Uses explicit `atom.parts` when defined (Korean, Thai, German, French, English, Aussie, Japanese)
 * - Falls back to CJK character extraction for Chinese / Japanese Kanji compounds
 */
export function getAtomComponents(atomId: string, corpus: CompiledCorpus): string[] {
  const atom = corpus.atoms[atomId];
  if (atom?.parts && atom.parts.length > 0) {
    return atom.parts.filter((p) => Boolean(corpus.atoms[p]));
  }
  const lang = corpus.lang ?? 'zh';
  if (lang === 'zh' || lang === 'ja') {
    return extractCjk(atomId);
  }
  return [];
}

const LEGACY_ATOM_MIGRATIONS: Partial<Record<LangId, Record<string, string>>> = {
  en: {
    monday: 'Monday',
    tuesday: 'Tuesday',
    wednesday: 'Wednesday',
    thursday: 'Thursday',
    friday: 'Friday',
    saturday: 'Saturday',
    sunday: 'Sunday',
  },
};

// Approval is in-memory and scoped to the current learner namespace. Merely loading the app,
// reading shelf summaries, or failing to fetch a corpus must not rewrite existing progress.
const confirmedCanonicalEnglishProfiles = new Set<string>();
const confirmedCanonicalGermanProfiles = new Set<string>();
const germanApprovalKey=()=>JSON.stringify([getStorageOwnerRevision(),activeProfileNamespace,'de',CORPUS_RELEASE_SHA256.de]);


/** Only called after authenticated-by-release-pins full corpus load. Avoid migrating from a shelf summary. */
export function confirmCanonicalGermanCorpus(corpus: CompiledCorpus): boolean {
  const a = corpus.atoms?.[DE_NEW_ID];
  if (corpus.lang !== 'de' || corpus.version !== 2 || Object.keys(corpus.atoms ?? {}).length !== CORPUS_RELEASE_COUNTS.de || corpus.atoms[DE_OLD_ID] || !a || a.v !== 'thành viên của một nhóm, gia đình hoặc tổ chức' || a.p !== '/das ˈmɪtˌɡliːt/' || a.senseReview !== 'corrected-meaning-needs-reassessment' || a.audioReview !== 'needs-phonetic-verification' || a.a !== '/audio/v1/de/words/7a3fb45ad9fa40180d98.mp3?v=ms70' || !corpus.lessons.some(l=>l.id==='r4-t1-u426' && l.w.includes(DE_NEW_ID)) || corpus.lessons.some(l=>l.w.includes(DE_OLD_ID))) return false;
  confirmedCanonicalGermanProfiles.add(germanApprovalKey());return true;
}

/** One meaning-changing alias; NEVER erase prior demotion/provisional flags or re-key sense evidence. */
export function migrateGermanMemberAlias(snap: ProgressSnapshot): ProgressSnapshot {
  const presence=germanAliasStatePresence(snap);
  if(!presence.old||presence.current)return snap; // mixed IDs need explicit review, never collapse raw history
  const remap=(id:string)=>id===DE_OLD_ID?DE_NEW_ID:id;
  const list=(v:string[])=>[...new Set(v.map(remap))];
  // Conflicting old/new stored objects cannot be collapsed without discarding raw history. Fail closed.
  const due=snap.fsrsDueByAtom, cards=snap.fsrsCardsByAtom??{}, cp=snap.confusionPairs??{};
  const conflict=(x:Record<string,unknown>)=>Object.hasOwn(x,DE_OLD_ID)&&Object.hasOwn(x,DE_NEW_ID);
  if(conflict(due)||conflict(cards)||conflict(cp)||Object.values(cp).some(r=>conflict(r)||Object.hasOwn(r,DE_OLD_ID)&&Object.hasOwn(r,DE_NEW_ID)))return snap;
  if(cp[DE_OLD_ID]?.[DE_NEW_ID]!==undefined||cp[DE_NEW_ID]?.[DE_OLD_ID]!==undefined)return snap;
  const map=<T,>(x:Record<string,T>):Record<string,T>=>Object.fromEntries(Object.entries(x).map(([id,v])=>[remap(id),v]));
  const migrated:ProgressSnapshot={...snap,verifiedAtoms:list(snap.verifiedAtoms),provisionalAtoms:list(snap.provisionalAtoms),demotedAtoms:list(snap.demotedAtoms),bookmarkedAtoms:list(snap.bookmarkedAtoms),fsrsDueByAtom:map(due),fsrsCardsByAtom:map(cards),confusionPairs:map(Object.fromEntries(Object.entries(cp).map(([id,row])=>[id,map(row)])))};
  return JSON.stringify(migrated)===JSON.stringify(snap)?snap:migrated;
}

export function isCanonicalEnglishCorpus(corpus: CompiledCorpus): boolean {
  const legacy = LEGACY_ATOM_MIGRATIONS.en!;
  if (corpus.lang !== 'en' || corpus.version !== 2 || corpus.audit?.closedTotal !== 4314 ||
      !corpus.atoms || Object.keys(corpus.atoms).length !== 4314 || !Array.isArray(corpus.lessons)) return false;
  return Object.entries(legacy).every(([lower, canonical]) => !corpus.atoms[lower] && Boolean(corpus.atoms[canonical])) &&
    !corpus.lessons.some(lesson => lesson.w.some(id => Object.hasOwn(legacy, id)));
}

export function confirmCanonicalEnglishCorpus(corpus: CompiledCorpus): boolean {
  if (!isCanonicalEnglishCorpus(corpus)) return false;
  confirmedCanonicalEnglishProfiles.add(activeProfileNamespace);
  return true;
}

export function migrateProgressAtomIds(snap: ProgressSnapshot, lang: LangId): ProgressSnapshot {
  const map = LEGACY_ATOM_MIGRATIONS[lang];
  if (!map) return snap;
  const remap = (id: string) => Object.hasOwn(map,id)?map[id]:id;
  const remapList = (arr: string[]) => [...new Set(arr.map(remap))];

  const fsrsDueByAtom: Record<string, string> = {};
  for (const [k, v] of Object.entries(snap.fsrsDueByAtom)) {
    const nk = remap(k);
    if (!fsrsDueByAtom[nk] || Date.parse(v) < Date.parse(fsrsDueByAtom[nk])) {
      fsrsDueByAtom[nk] = v;
    }
  }

  const fsrsCardsByAtom: Record<string, SerializedFsrsCard> = {};
  for (const [k, c] of Object.entries(snap.fsrsCardsByAtom ?? {})) {
    const nk = remap(k);
    const prev = fsrsCardsByAtom[nk];
    if (!prev || (c.reps ?? 0) > (prev.reps ?? 0)) {
      fsrsCardsByAtom[nk] = c;
    }
  }

  const confusionPairs: Record<string, Record<string, number>> = {};
  for (const [k, row] of Object.entries(snap.confusionPairs ?? {})) {
    const nk = remap(k);
    const nextRow = confusionPairs[nk] ?? {};
    for (const [ck, count] of Object.entries(row ?? {})) {
      const nck = remap(ck);
      if (nck !== nk) nextRow[nck] = (nextRow[nck] ?? 0) + count;
    }
    if (Object.keys(nextRow).length > 0) confusionPairs[nk] = nextRow;
  }

  const verifiedAtoms = remapList(snap.verifiedAtoms);
  const verifiedSet = new Set(verifiedAtoms);
  return {
    ...snap,
    verifiedAtoms,
    provisionalAtoms: remapList(snap.provisionalAtoms).filter((id) => !verifiedSet.has(id)),
    demotedAtoms: remapList(snap.demotedAtoms).filter((id) => !verifiedSet.has(id)),
    bookmarkedAtoms: remapList(snap.bookmarkedAtoms ?? []),
    fsrsDueByAtom,
    fsrsCardsByAtom,
    confusionPairs,
  };
}

/** Decode a captured progress object without storage reads or migration writes. */
export function decodeProgressSnapshot(p: Partial<ProgressSnapshot>): ProgressSnapshot {
  const cleanStrList = (v: unknown): string[] =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.length > 0) : [];
  const cleanNumList = (v: unknown): number[] =>
    Array.isArray(v) ? v.filter((x): x is number => typeof x === 'number' && Number.isFinite(x)) : [];
  return {
    verifiedAtoms: cleanStrList(p.verifiedAtoms),
    provisionalAtoms: cleanStrList(p.provisionalAtoms),
    demotedAtoms: cleanStrList(p.demotedAtoms),
    bookmarkedAtoms: cleanStrList(p.bookmarkedAtoms),
    completedLessonIds: cleanStrList(p.completedLessonIds),
    reassessedSenseKeys: cleanStrList(p.reassessedSenseKeys),
    topicRecallProofs: normalizeTopicRecallProofs(p.topicRecallProofs),
    blitzRings: cleanNumList(p.blitzRings),
    fsrsDueByAtom: p.fsrsDueByAtom && typeof p.fsrsDueByAtom === 'object' && !Array.isArray(p.fsrsDueByAtom) ? p.fsrsDueByAtom : {},
    fsrsCardsByAtom: p.fsrsCardsByAtom && typeof p.fsrsCardsByAtom === 'object' && !Array.isArray(p.fsrsCardsByAtom) ? p.fsrsCardsByAtom : {},
    confusionPairs: p.confusionPairs && typeof p.confusionPairs === 'object' && !Array.isArray(p.confusionPairs) ? p.confusionPairs : {},
    xp: typeof p.xp === 'number' && Number.isFinite(p.xp) && p.xp >= 0 ? Math.floor(p.xp) : 0,
    activeDates: cleanStrList(p.activeDates),
    todayDate: typeof p.todayDate === 'string' ? p.todayDate : getLocalDateKey(),
    todayLessons: typeof p.todayLessons === 'number' && Number.isFinite(p.todayLessons) && p.todayLessons >= 0 ? Math.floor(p.todayLessons) : 0,
    todayCompletedIds: cleanStrList(p.todayCompletedIds),
  };
}

/** Apply only the already-approved alias migration to a captured snapshot.
 * The caller commits the resulting snapshot atomically with the lesson, never
 * writes a migration before the completion transaction has verified its scope. */
export function migrateCapturedCompletionProgress(snap:ProgressSnapshot,lang:LangId):ProgressSnapshot{
 if(lang==='de'&&confirmedCanonicalGermanProfiles.has(germanApprovalKey()))return migrateGermanMemberAlias(snap);
 if(lang!=='en'||!confirmedCanonicalEnglishProfiles.has(activeProfileNamespace))return snap;
 const aliases=LEGACY_ATOM_MIGRATIONS.en!;
 const ids=[...snap.verifiedAtoms,...snap.provisionalAtoms,...snap.demotedAtoms,...snap.bookmarkedAtoms,
   ...Object.keys(snap.fsrsDueByAtom),...Object.keys(snap.fsrsCardsByAtom??{}),
   ...Object.keys(snap.confusionPairs??{}),...Object.values(snap.confusionPairs??{}).flatMap(row=>Object.keys(row))];
 if(!ids.some(id=>Object.hasOwn(aliases,id)))return snap;
 const migrated=migrateProgressAtomIds(snap,'en');
 // A legacy verified ID may still be intentionally demoted. Never unlock it
 // merely because its spelling has been migrated during completion.
 return {...migrated,demotedAtoms:[...new Set(snap.demotedAtoms.map(id=>Object.hasOwn(aliases,id)?aliases[id]:id))]};
}

export function loadProgress(lang: LangId = 'zh'): ProgressSnapshot {
  try {
    const raw = localStorage.getItem(storageKeyForLang(lang));
    if (raw) {
      const p = JSON.parse(raw) as Partial<ProgressSnapshot>;
      const loaded = decodeProgressSnapshot(p);
      if (lang==='de' && confirmedCanonicalGermanProfiles.has(germanApprovalKey())) {
        const migrated=migrateGermanMemberAlias(loaded);
        if(migrated===loaded)return loaded;
        try {const key=storageKeyForLang(lang),encoded=JSON.stringify(migrated);localStorage.setItem(key,encoded);return localStorage.getItem(key)===encoded?migrated:loaded;}catch{return loaded;}
      }
      if (lang !== 'en' || !confirmedCanonicalEnglishProfiles.has(activeProfileNamespace)) return loaded;
      const migrated = migrateProgressAtomIds(loaded, lang);
      if (migrated !== loaded && JSON.stringify(migrated) !== JSON.stringify(loaded)) {
        try {
          localStorage.setItem(storageKeyForLang(lang), JSON.stringify(migrated));
        } catch {
          // ignore storage quota errors
        }
      }
      return migrated;
    }
  } catch {
    // ignore
  }
  return decodeProgressSnapshot({});
}

export function saveProgress(snap: ProgressSnapshot, lang: LangId = 'zh'): void {
  try {
    localStorage.setItem(storageKeyForLang(lang), JSON.stringify(snap));
  } catch {
    // ignore quota
  }
}

export type ShelfProgress = { lessons: number; xp: number; due: number; validated: boolean };
export function getSavedProgressSummaryByLang(corpora?: ReadonlyMap<LangId,CompiledCorpus>): Record<LangId,ShelfProgress> {
  const out = {} as Record<LangId,ShelfProgress>;
  for(const id of ALL_LANG_IDS) {
    const p=loadProgress(id), corpus=corpora?.get(id);
    if(corpus) {
      const e=evaluateLessons(corpus,p,'ring-wave');
      out[id]={lessons:Object.values(e.tierDone).reduce((sum,n)=>sum+n,0),xp:p.xp,due:e.dueCount,validated:true};
    } else {
      // History is not a claim of current verified mastery across changed curricula.
      out[id]={lessons:p.completedLessonIds.length,xp:p.xp,due:0,validated:false};
    }
  }
  return out;
}

export function completeLesson(
  snap: ProgressSnapshot,
  lesson: CompiledLesson,
  lang: LangId = 'zh',
  corpus?: CompiledCorpus,
  persist=true,
): ProgressSnapshot {
  const canonical = corpus?.lessons.find(l => l.id === lesson.id);
  if(lang==='de'&&canonical?.w.includes(DE_NEW_ID)&&germanAliasStatePresence(snap).old)return snap;
  if (!corpus || (corpus.lang ?? 'zh') !== lang || !canonical || canonical.r !== lesson.r || canonical.t !== lesson.t || canonical.w.length !== lesson.w.length || canonical.w.some((id,i)=>id!==lesson.w[i]) || lessonPrerequisiteIssue(corpus,canonical,verifiedStudyAtoms(corpus,snap))) return snap;
  if(!quizDonorReadinessForProgress(corpus,canonical,snap).ready)return snap;
  const verified = new Set(snap.verifiedAtoms);
  const provisional = new Set(snap.provisionalAtoms);
  const demoted = new Set(snap.demotedAtoms);
  const completed = new Set(snap.completedLessonIds);
  const recorded = hasRecordedLessonEvidence(corpus,snap);
  const alreadyCompleted = completed.has(lesson.id) || lesson.w.every(id => recorded.has(id) && verified.has(id));
  const reassessment = alreadyCompleted && lesson.w.some(id => !hasReassessedSense(id,corpus.atoms[id],snap));
  const reassessed = new Set(snap.reassessedSenseKeys ?? []);
  const dueMap = { ...snap.fsrsDueByAtom };
  const cardsMap: Record<string, SerializedFsrsCard> = { ...(snap.fsrsCardsByAtom ?? {}) };
  const now = new Date();

  completed.add(lesson.id);
  for (const id of lesson.w) {
    verified.add(id);
    provisional.delete(id);
    demoted.delete(id);
    const atom = corpus.atoms[id];
    if (atom.senseReview === 'corrected-meaning-needs-reassessment') reassessed.add(correctedSenseKey(id,atom));
    const { card } = reviewCardFsrs5(cardsMap[id], 'good', dueMap[id], now);
    cardsMap[id] = card;
    dueMap[id] = card.due;
  }

  const dayMeta = recordStudyDay(snap, alreadyCompleted ? 0 : 1, now);
  const prevTodayIds = snap.todayDate === dayMeta.todayDate ? (snap.todayCompletedIds ?? []) : [];
  const alreadyReplayedToday = prevTodayIds.includes(lesson.id);
  const xpAward = reassessment ? 0 : !alreadyCompleted ? 30 : alreadyReplayedToday ? 0 : 10;
  const nextTodayIds = alreadyReplayedToday ? prevTodayIds : [...prevTodayIds, lesson.id];

  const next: ProgressSnapshot = {
    verifiedAtoms: [...verified],
    provisionalAtoms: [...provisional],
    demotedAtoms: [...demoted],
    bookmarkedAtoms: snap.bookmarkedAtoms ?? [],
    completedLessonIds: [...completed],
    reassessedSenseKeys: [...reassessed],
    topicRecallProofs: normalizeTopicRecallProofs(snap.topicRecallProofs),
    blitzRings: snap.blitzRings,
    fsrsDueByAtom: dueMap,
    fsrsCardsByAtom: cardsMap,
    confusionPairs: snap.confusionPairs ?? {},
    xp: snap.xp + xpAward,
    todayCompletedIds: nextTodayIds,
    ...dayMeta,
  };
  if(persist)saveProgress(next, lang);
  return next;
}

/** Legacy compatibility entry point. Quick review is never evidence for new mastery or XP. */
export function applyRingBlitzPass(
  snap: ProgressSnapshot,
  _corpus: CompiledCorpus,
  _ring: WorldRing,
  _verifiedProbeIds: readonly string[],
  _lang: LangId = 'zh',
): ProgressSnapshot {
  // Intentionally no persistence, XP, provisional/verified promotion, streak, or ring flag.
  return snap;
}

export function demoteAtom(snap: ProgressSnapshot, atomId: string, lang: LangId = 'zh'): ProgressSnapshot {
  const provisional = new Set(snap.provisionalAtoms);
  const demoted = new Set(snap.demotedAtoms);
  provisional.delete(atomId);
  demoted.add(atomId);
  const next: ProgressSnapshot = {
    ...snap,
    provisionalAtoms: [...provisional],
    demotedAtoms: [...demoted],
  };
  saveProgress(next, lang);
  return next;
}

/** Deprecated: a direct promotion has no assessment evidence. */
export function promoteAtom(snap: ProgressSnapshot, _atomId: string, _lang: LangId = 'zh'): ProgressSnapshot {
  return snap;
}

/** Restore only documented prior mastery after a real, eligible repair answer. */
export function restoreDemotedFromRepair(snap: ProgressSnapshot, corpus: CompiledCorpus, atomId: string, pickedId: string, lang: LangId = 'zh', persist=true): ProgressSnapshot {
  const eligible = reviewEligibility(corpus, snap);
  if ((corpus.lang ?? 'zh') !== lang || !eligible.recoverable.has(atomId) || pickedId !== atomId || !buildRepairChoices(corpus, snap, atomId, eligible).some(o => o.correct && o.value === pickedId)) return snap;
  // Existing verified ID is retained: this is restoration, never new mastery or XP.
  const next = { ...snap, demotedAtoms: snap.demotedAtoms.filter(id => id !== atomId) };
  if(persist)saveProgress(next, lang);
  return next;
}

export function reviewAtomFsrs(
  snap: ProgressSnapshot,
  atomId: string,
  grade: ReviewGrade,
  lang: LangId = 'zh',
  now = new Date(),
  corpus?: CompiledCorpus,
  persist = true,
): { next: ProgressSnapshot; nextDueIso: string; intervalDays: number; intervalLabelVi: string; stability: number; deduplicated?: boolean; previewOnly?: boolean } {
  const prevCards = snap.fsrsCardsByAtom ?? {};
  const prevCard = prevCards[atomId];
  const due = prevCard?.due ?? snap.fsrsDueByAtom[atomId];
  const unchanged = (deduplicated = false) => {
    const time = Date.parse(due ?? '');
    const intervalDays = Number.isFinite(time) ? Math.max(0, Math.round((time - now.getTime()) / 86400000)) : 0;
    return { next: snap, nextDueIso: Number.isFinite(time) ? due! : now.toISOString(), intervalDays, intervalLabelVi: `${intervalDays} ngày`, stability: Number.isFinite(prevCard?.stability) ? prevCard!.stability : 0, deduplicated, previewOnly: !deduplicated };
  };
  if (!corpus || (corpus.lang ?? 'zh') !== lang || !reviewEligibility(corpus, snap).known.has(atomId)) return unchanged();
  if (prevCard?.last_review) {
    const deltaMs = now.getTime() - Date.parse(prevCard.last_review);
    if (Number.isFinite(deltaMs) && deltaMs >= 0 && deltaMs < 2000) return unchanged(true);
  }
  // Practice outside a real due event is useful, but does not reset the clock,
  // compound memory statistics or earn another XP reward.
  if (!Number.isFinite(Date.parse(due ?? '')) || Date.parse(due!) > now.getTime()) return unchanged();
  const { card, intervalDays, intervalLabelVi } = reviewCardFsrs5(
    prevCard,
    grade,
    snap.fsrsDueByAtom[atomId],
    now,
  );
  const nextDueIso = card.due;

  const dayMeta = recordStudyDay(snap, 0, now);
  const next: ProgressSnapshot = {
    ...snap,
    fsrsDueByAtom: {
      ...snap.fsrsDueByAtom,
      [atomId]: nextDueIso,
    },
    fsrsCardsByAtom: {
      ...prevCards,
      [atomId]: card,
    },
    xp: snap.xp + (grade === 'again' ? 2 : 8),
    ...dayMeta,
  };
  if(persist)saveProgress(next, lang);
  return { next, nextDueIso, intervalDays, intervalLabelVi, stability: card.stability };
}

export function recordConfusionPair(
  snap: ProgressSnapshot,
  expectedId: string,
  wrongPickedId: string,
  lang: LangId = 'zh',
  persist=true,
): ProgressSnapshot {
  if (!expectedId || !wrongPickedId || expectedId === wrongPickedId) return snap;
  const prev = snap.confusionPairs ?? {};
  const row = { ...(prev[expectedId] ?? {}) };
  row[wrongPickedId] = (row[wrongPickedId] ?? 0) + 1;
  const next: ProgressSnapshot = {
    ...snap,
    confusionPairs: {
      ...prev,
      [expectedId]: row,
    },
  };
  if(persist)saveProgress(next, lang);
  return next;
}

export function toggleBookmarkAtom(
  snap: ProgressSnapshot,
  atomId: string,
  lang: LangId = 'zh',
  persist=true,
): { next: ProgressSnapshot; saved: boolean } {
  const set = new Set(snap.bookmarkedAtoms ?? []);
  const saved = !set.has(atomId);
  if (saved) set.add(atomId);
  else set.delete(atomId);
  const next: ProgressSnapshot = { ...snap, bookmarkedAtoms: [...set] };
  if(persist)saveProgress(next, lang);
  return { next, saved };
}

export function resetProgress(lang: LangId = 'zh'): ProgressSnapshot {
  const fresh: ProgressSnapshot = {
    verifiedAtoms: [],
    provisionalAtoms: [],
    demotedAtoms: [],
    bookmarkedAtoms: [],
    completedLessonIds: [],
    reassessedSenseKeys: [],
    topicRecallProofs: [],
    blitzRings: [],
    fsrsDueByAtom: {},
    fsrsCardsByAtom: {},
    confusionPairs: {},
    xp: 0,
    activeDates: [],
    todayDate: getLocalDateKey(),
    todayLessons: 0,
  };
  saveProgress(fresh, lang);
  return fresh;
}

export function resetAllLanguagesProgress(): void {
  for (const id of ALL_LANG_IDS) {
    resetProgress(id);
  }
}

export interface EvaluatedTreeState {
  statusByLesson: Map<string, LessonVisualStatus>;
  lockReasonByLesson: Map<string, string>;
  nextActiveLesson: CompiledLesson | null;
  tierDone: Record<WorldTier, number>;
  tierTotal: Record<WorldTier, number>;
  overallProgress01: number;
  dueCount: number;
}

export function evaluateLessons(corpus: CompiledCorpus, snap: ProgressSnapshot, mode: LockMode): EvaluatedTreeState {
  const learned = verifiedStudyAtoms(corpus, snap);
  const standard = standardRecordedStudyAtoms(corpus,snap,learned);
  const ordered = studyOrder(corpus, mode);
  const tierDone: Record<WorldTier, number> = {1:0,2:0,3:0,4:0};
  const tierTotal: Record<WorldTier, number> = {1:0,2:0,3:0,4:0};
  const statusByLesson = new Map<string, LessonVisualStatus>();
  const lockReasonByLesson = new Map<string,string>();
  const structuralMemo = new Map<string,string|null>();
  let nextActiveLesson: CompiledLesson | null = null;
  const now = Date.now();
  const due = (id:string) => { const date = snap.fsrsCardsByAtom?.[id]?.due ?? snap.fsrsDueByAtom[id]; return !!date && Date.parse(date) <= now; };
  for (const lesson of ordered) {
    tierTotal[lesson.t]++;
    let reason = corpus.lang==='de'&&lesson.w.includes(DE_NEW_ID)&&germanAliasStatePresence(snap).old ? 'Hồ sơ còn mã từ cũ chưa chuyển đổi an toàn; giữ nguyên tiến độ, cần kiểm tra trước khi học lại bài này.' : lessonPrerequisiteIssue(corpus,lesson,learned,structuralMemo);
    // An existing full standard completion remains historical evidence even when
    // a related practice donor is later demoted. Fresh curated lessons must
    // have enough actual mastered options before opening a zero-question page.
    if(!reason&&!lesson.w.every(id=>standard.has(id))&&lesson.w.some(id=>corpus.atoms[id]?.studyDistractors)&&!curatedQuizDonorReadiness(corpus,lesson,quizMasteredForLesson(corpus,lesson,snap,learned,standard)).ready)reason=QUIZ_DONOR_REQUIRED;
    if (reason) {
      lockReasonByLesson.set(lesson.id,reason);
      statusByLesson.set(lesson.id,'locked');
    } else if (lesson.w.every(id=>standard.has(id))) {
      tierDone[lesson.t]++;
      statusByLesson.set(lesson.id,lesson.w.some(due)?'due':'verified');
    } else if (!nextActiveLesson) {
      nextActiveLesson = lesson;
      statusByLesson.set(lesson.id,'active');
    } else {
      // Ranking controls the next recommended lesson, not the gate. Unrelated
      // previous tiers/rings must not block an independently eligible lesson.
      statusByLesson.set(lesson.id,'available');
    }
  }
  const totalDone = tierDone[1]+tierDone[2]+tierDone[3]+tierDone[4];
  return {statusByLesson,lockReasonByLesson,nextActiveLesson,tierDone,tierTotal,overallProgress01:corpus.lessons.length ? totalDone/corpus.lessons.length : 0,dueCount:[...standard].filter(due).length};
}

export function exactTypedRecall(input:string,target:string):boolean {
  const normalize=(v:string)=>v.normalize('NFC').trim().replace(/\s+/gu,' ');
  return !!normalize(input)&&normalize(input)===normalize(target);
}
export interface QuizQuestion {
  atomId: string;
  atom: CompiledAtom;
  kind: 'hz-to-vi' | 'vi-to-hz' | 'listen-to-hz' | 'context-cloze' | 'compose-word';
  scaffold: 'guided' | 'recall';
  mandatoryTyping?: boolean;
  typingPrompt?: string;
  options: { label: string; sub?: string; meaning?: string; value: string; correct: boolean }[];
  clozeSentence?: { maskedZh: string; maskedPinyin?: string; fullPinyin?: string; vi: string; fullZh: string; audio?: string };
  composeTiles?: { id: string; char: string; hint: string; meaning?: string }[];
  composeExpectedParts?: string[];
}

function hashSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function deterministicShuffle<T>(arr: T[], seedStr: string): T[] {
  const out = [...arr];
  let s = hashSeed(seedStr) || 1;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    const r = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    const j = Math.floor(r * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Exact approved coverage roots: independent typed recall is never a general
 * escape from existing curated compound or distractor requirements. */
export function isCoverageSingletonTypedLesson(corpus: CompiledCorpus, lesson: CompiledLesson): boolean {
  if (lesson.r !== 1 || lesson.t !== 1 || lesson.w.length !== 1) return false;
  const id = lesson.w[0], atom = corpus.atoms[id];
  if (!atom || atom.r !== 1 || atom.t !== 1) return false;
  if(isPolicyCoverageSingleton(id,corpus.lang,lesson.id,atom.a))return true;
  if (atom.audioVerification === 'human-recorded-text-verified-needs-native-review') { const h=getHumanLearningClip(atom.a);return !!h&&'lessonId' in h&&h.lessonId===lesson.id&&h.lang===corpus.lang&&h.id===id;}
  if (atom.audioVerification !== 'machine-text-verified-needs-human-review') return false;
  return (corpus.lang === 'en' && id === 'school' && lesson.id === 'en:r1:t1:coverage-school' && atom.a === '/audio/v1/en/words/a0258c06c536c1f7e092.mp3?v=offline-a0258c06c536')
    || (corpus.lang === 'fr' && id === 'le menu' && lesson.id === 'fr:r1:t1:coverage-menu' && atom.a === '/audio/v1/fr/words/e14c02d30f97aaaea2e3.mp3?v=offline-e14c02d30f97');
}

/** Same actual quiz evidence for eligibility and runtime. Direct components can
 * be independent study proofs; unrelated options require standard completion. */
export function quizMasteredForLesson(corpus:CompiledCorpus,lesson:CompiledLesson,progress:ProgressSnapshot,known=verifiedStudyAtoms(corpus,progress),standard=standardRecordedStudyAtoms(corpus,progress,known)):Set<string>{
 const out=new Set(standard);for(const id of lesson.w.flatMap(id=>exactComponents(corpus,id)??[]))if(known.has(id))out.add(id);return out;
}
export interface QuizDonorReadiness {ready:boolean;missingMeaningCount:number;candidateIds:string[]}
export const QUIZ_DONOR_REQUIRED='Cần học thêm từ liên quan đã xác thực để có đủ lựa chọn luyện tập.';
/** Exact prior generator precondition, shared without weakening it. Candidate IDs
 * are internal only: the UI never exposes an unlearned donor in a lock message. */
export function curatedQuizDonorReadiness(corpus:CompiledCorpus,lesson:CompiledLesson,learned:ReadonlySet<string>):QuizDonorReadiness{
 if(isCoverageSingletonTypedLesson(corpus,lesson))return {ready:true,missingMeaningCount:0,candidateIds:[]};
 let missingMeaningCount=0;const candidates=new Set<string>();
 for(const id of lesson.w){
  const atom=corpus.atoms[id];if(!atom?.studyDistractors)continue;
  const target=cleanShortGloss(atom.v).toLowerCase();
  const meaning=(k:string)=>corpus.atoms[k]?cleanShortGloss(corpus.atoms[k].v).toLowerCase():'';
  const meanings=new Set(atom.studyDistractors.filter(k=>learned.has(k)&&corpus.atoms[k]).map(meaning).filter(v=>v&&v!==target));
  if(meanings.size>=2)continue;
  missingMeaningCount=Math.max(missingMeaningCount,2-meanings.size);
  for(const k of atom.studyDistractors){const v=meaning(k);if(!learned.has(k)&&!lesson.w.includes(k)&&v&&v!==target&&!meanings.has(v))candidates.add(k);}
 }
 return {ready:missingMeaningCount===0,missingMeaningCount,candidateIds:[...candidates]};
}
export function quizDonorReadinessForProgress(corpus:CompiledCorpus,lesson:CompiledLesson,progress:ProgressSnapshot):QuizDonorReadiness{
 return lesson.w.some(id=>corpus.atoms[id]?.studyDistractors)?curatedQuizDonorReadiness(corpus,lesson,quizMasteredForLesson(corpus,lesson,progress)):{ready:true,missingMeaningCount:0,candidateIds:[]};
}
export function buildZeroLeakQuiz(
  corpus: CompiledCorpus,
  lesson: CompiledLesson,
  opts?: { ageGroup?: 'kid' | 'teen' | 'adult'; confusionPairs?: Record<string, Record<string, number>>; masteredAtomIds?: Iterable<string> },
): QuizQuestion[] {
  const maxChoices = opts?.ageGroup === 'kid' ? 3 : 4;
  const confusionMatrix = opts?.confusionPairs ?? {};
  // The UI only enters quiz after every current item is taught and lock-checked.
  // Earlier distractors must come from mastery evidence, not the lesson index.
  const learned = new Set(Array.from(opts?.masteredAtomIds ?? []).filter((id) => Boolean(corpus.atoms[id])));
  const allowed = new Set([...learned, ...lesson.w]);
  // Curated supplements defer scored practice until two distinct mastered related meanings exist.
  if(!curatedQuizDonorReadiness(corpus,lesson,learned).ready)return [];
  const recentLearned = [...learned].reverse().filter((id) => corpus.atoms[id].t === lesson.t).slice(0, 60);
  const pool = [...new Set([...lesson.w, ...recentLearned])];
  const learnedSinglePool = [...learned].reverse().filter((id) => corpus.atoms[id].t === 1).slice(0, 48);
  const guidedRound: QuizQuestion[] = [];
  const recallRound: QuizQuestion[] = [];

  lesson.w.forEach((id, idx) => {
    const atom = corpus.atoms[id];
    if (!atom) return;
    const shortV = cleanShortGloss(atom.v);

    // Rank distractors: prioritize confused minimal pairs, then closest length to prevent length-bias answer leakage
    const confusedRow = confusionMatrix[id] ?? {};
    const rankCandidates = (cands: string[], byMeaning: boolean) =>
      [...(atom.studyDistractors ? atom.studyDistractors.filter((cid) => learned.has(cid)) : cands)]
        .filter((cid) => cid !== id && Boolean(corpus.atoms[cid]) && (!atom.studyDistractors || atom.studyDistractors.includes(cid)) && (!corpus.atoms[cid].studyDistractors || corpus.atoms[cid].studyDistractors!.includes(id)))
        .sort((a, b) => {
          const ca = confusedRow[a] ?? 0;
          const cb = confusedRow[b] ?? 0;
          if (ca !== cb) return cb - ca;
          const lenTarget = byMeaning ? shortV.length : id.length;
          const la = byMeaning ? cleanShortGloss(corpus.atoms[a].v).length : a.length;
          const lb = byMeaning ? cleanShortGloss(corpus.atoms[b].v).length : b.length;
          return Math.abs(la - lenTarget) - Math.abs(lb - lenTarget);
        });

    const makeTargetOptions = (salt: string) => {
      const optionsList: { label: string; sub?: string; meaning?: string; value: string; correct: boolean }[] = [
        { label: id, sub: atom.p, meaning: shortV, value: id, correct: true },
      ];
      const targetPy = (atom.p || '').trim().toLowerCase();
      const targetGloss = shortV.toLowerCase();
      const ranked = rankCandidates(pool, false);
      const isAmbiguous = (ca: CompiledAtom | undefined) => {
        if (!ca) return true;
        if (salt === 'listen' && (ca.audioReview || ca.readingReview || ca.audioVerification || isTtsPolicyLearningOnlyPath(ca.a))) return true;
        if (salt === 'listen' && targetPy && (ca.p || '').trim().toLowerCase() === targetPy) return true;
        if ((salt === 'vi' || salt === 'cloze') && targetGloss && cleanShortGloss(ca.v).toLowerCase() === targetGloss) return true;
        return false;
      };
      // Pass 1: strictly unambiguous distractors (no identical pronunciation on listen, no identical gloss on vi-to-hz)
      for (const cid of ranked) {
        if (optionsList.length >= maxChoices) break;
        const ca = corpus.atoms[cid];
        if (isAmbiguous(ca)) continue;
        optionsList.push({
          label: cid,
          sub: ca?.p || '',
          meaning: cleanShortGloss(ca?.v),
          value: cid,
          correct: false,
        });
      }
      // Never reintroduce an ambiguous option just to fill a fixed choice count.
      return deterministicShuffle(optionsList, `${lesson.id}:${salt}:${idx}:${id}`);
    };

    // Round 1 (Guided)
    if (idx === 2 && lesson.w.length >= 3 && !atom.audioReview && !atom.readingReview && !atom.audioVerification && !isTtsPolicyLearningOnlyPath(atom.a)) {
      guidedRound.push({
        atomId: id,
        atom,
        kind: 'listen-to-hz',
        scaffold: 'guided',
        options: makeTargetOptions('listen'),
      });
    } else {
      const seenV = new Set<string>([shortV.toLowerCase()]);
      const opts1: { label: string; value: string; correct: boolean }[] = [
        { label: shortV, value: id, correct: true },
      ];
      for (const cid of rankCandidates(pool, true)) {
        if (opts1.length >= maxChoices) break;
        const ca = corpus.atoms[cid];
        if (!ca) continue;
        const cv = cleanShortGloss(ca.v);
        if (!cv || seenV.has(cv.toLowerCase())) continue;
        seenV.add(cv.toLowerCase());
        opts1.push({ label: cv, value: cid, correct: false });
      }
      guidedRound.push({
        atomId: id,
        atom,
        kind: 'hz-to-vi',
        scaffold: 'guided',
        options: deterministicShuffle(opts1, `${lesson.id}:hz:${idx}:${id}`),
      });
    }

    // Round 2 (Active Recall: Compositional Tile Builder / Context Cloze / Direct Recall)
    const parts = exactComponents(corpus, id);
    if (idx === 0 && lesson.t >= 2 && parts && parts.length >= 2 && parts.length <= 6 && parts.every((p) => learned.has(p))) {
      const rawTiles: { id: string; char: string; hint: string; meaning?: string }[] = parts.map((ch, ci) => ({
        id: `t-${ci}-${ch}`,
        char: ch,
        hint: corpus.atoms[ch]?.p || '',
        meaning: corpus.atoms[ch]?.v.split(/[;,]/)[0].trim() || '',
      }));
      const usedSet = new Set(parts);
      const distractorTarget = Math.min(6, parts.length + 2);
      for (const dch of atom.studyDistractors ? atom.studyDistractors.filter(x => learned.has(x)) : learnedSinglePool) {
        if (rawTiles.length >= distractorTarget) break;
        if (usedSet.has(dch) || !corpus.atoms[dch]) continue;
        usedSet.add(dch);
        rawTiles.push({
          id: `d-${rawTiles.length}-${dch}`,
          char: dch,
          hint: corpus.atoms[dch].p,
          meaning: corpus.atoms[dch].v.split(/[;,]/)[0].trim(),
        });
      }
      recallRound.push({
        atomId: id,
        atom,
        kind: 'compose-word',
        scaffold: 'recall',
        options: makeTargetOptions('compose-fallback'),
        composeTiles: deterministicShuffle(rawTiles, `${lesson.id}:tiles:${id}`),
        composeExpectedParts: parts,
      });
    } else if (
      idx === 1 &&
      isUsableExample(id, atom) && atom.ex?.[0] &&
      atom.ex[0].toLowerCase().includes(id.toLowerCase()) &&
      atom.ex[0].length > id.length + 2 &&
      inspectSentence(corpus, atom.ex[0], allowed).safe
    ) {
      const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const maskedZh = atom.ex[0].replace(new RegExp(escaped, 'gi'), '〔 ＿＿ 〕');
      // Do not expose transliteration or uninterrupted audio while the target is hidden.
      const fullPinyin = atom.ex[1] || '';
      recallRound.push({
        atomId: id,
        atom,
        kind: 'context-cloze',
        scaffold: 'recall',
        options: makeTargetOptions('cloze'),
        clozeSentence: {
          maskedZh,
          maskedPinyin: '',
          fullPinyin,
          vi: atom.ex[2] || '',
          fullZh: atom.ex[0],
          audio: atom.ex[3] || '',
        },
      });
    } else {
      recallRound.push({
        atomId: id,
        atom,
        kind: 'vi-to-hz',
        scaffold: 'recall',
        options: makeTargetOptions('vi'),
      });
    }
  });

  // A lone visible answer is not evidence of recall. Use exact unassisted typed
  // retrieval instead, with only the current taught lexical entry as the answer.
  const prepared = [...guidedRound, ...recallRound].map(q => {
    const standaloneTyped = isCoverageSingletonTypedLesson(corpus, lesson);
    if (q.kind === 'compose-word' || (q.options.length >= 2 && !(standaloneTyped && (q.scaffold === 'recall' || q.options.length < 3)))) return q;
    const gloss = cleanShortGloss(q.atom.v);
    const escaped = q.atomId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const alphabetic = /^[\p{Script=Latin}\p{N}\s'-]+$/u.test(q.atomId);
    const target = new RegExp(alphabetic ? `(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])` : escaped, 'giu');
    const prompt = gloss.replace(target,'…').trim();
    return {...q,kind:'vi-to-hz' as const,options:[],clozeSentence:undefined,mandatoryTyping:true,typingPrompt:prompt};
  });
  return prepared.some(q=>q.mandatoryTyping&&!/[\p{L}\p{N}]/u.test(q.typingPrompt??'')) ? [] : prepared;
}

export const BLITZ_REVIEW_SIZE = 20;
export interface BlitzItem {
  atomId: string;
  atom: CompiledAtom;
  options: { atomId: string; label: string; correct: boolean }[];
}
export interface BlitzReviewPlan {
  items: BlitzItem[];
  eligible: number;
  legacyUnconfirmed: number;
  reason: 'insufficient-verified' | 'insufficient-distinct-choices' | null;
}

function blitzGlossKeys(atom: CompiledAtom): Set<string> {
  const norm = (v: string) => v.normalize('NFC').trim().toLocaleLowerCase('vi');
  return new Set([norm(cleanShortGloss(atom.v)), ...String(atom.v ?? '').replace(/\([^)]*\)/g, '').split(/[;,/]/).map(norm)].filter(Boolean));
}

/** Only previously verified, non-demoted root words, never provisional or lesson order alone.
 * Historical Blitz stored verified IDs without their origin. For a ring with a legacy
 * Blitz flag, accept only a verified ID that also belongs to an independently completed
 * lesson. A lone FSRS card may come from self-rating a provisional item; not sufficient.
 * Preserve the old data, including flags, and let regular study re-establish evidence.
 */
export function planBlitzReview(
  corpus: CompiledCorpus,
  ring: WorldRing,
  progress: Pick<ProgressSnapshot, 'verifiedAtoms' | 'provisionalAtoms' | 'demotedAtoms' | 'completedLessonIds' | 'blitzRings'>,
): BlitzReviewPlan {
  const limit = BLITZ_REVIEW_SIZE;
  if (!Array.isArray(progress?.verifiedAtoms) || !Array.isArray(progress?.provisionalAtoms) || !Array.isArray(progress?.demotedAtoms) || !Array.isArray(progress?.completedLessonIds) || !Array.isArray(progress?.blitzRings)) {
    return { items: [], eligible: 0, legacyUnconfirmed: 0, reason: 'insufficient-verified' };
  }
  const learned = standardRecordedStudyAtoms(corpus, progress);
  const oldBlitzRings = new Set(progress.blitzRings);
  const confirmedByLesson = hasRecordedLessonEvidence(corpus,progress);
  let legacyUnconfirmed = 0;
  const rooted = [...new Set(corpus.lessons.filter(l => l.t === 1 && l.r <= ring).flatMap(l => l.w.filter(id => corpus.atoms[id]?.r === l.r && corpus.atoms[id]?.t === l.t)))];
  const pool = rooted.filter(id => {
    const a = corpus.atoms[id];
    if (!a || a.r > ring || a.t !== 1 || a.senseReview || !cleanShortGloss(a.v)) return false;
    if (oldBlitzRings.has(a.r) && progress.verifiedAtoms.includes(id) && !confirmedByLesson.has(id)) {
      if (a.r === ring) legacyUnconfirmed++;
      return false;
    }
    return learned.has(id);
  });
  const targets = pool.filter(id => corpus.atoms[id].r === ring);
  if (targets.length < limit) return {items: [], eligible: targets.length, legacyUnconfirmed, reason: 'insufficient-verified'};
  const keysById = new Map(pool.map(id => [id, blitzGlossKeys(corpus.atoms[id])]));
  // Spread target order deterministically across the learned ring, with all remaining
  // known targets available when a sampled item has too few unambiguous choices.
  const initial = Array.from({length: limit}, (_,k) => targets[Math.floor(k * targets.length / limit)]);
  const ordered = [...new Set([...initial, ...targets])];
  const items: BlitzItem[] = [];
  for (const id of ordered) {
    if (items.length >= limit) break;
    const atom = corpus.atoms[id], correctGloss = cleanShortGloss(atom.v), seen = new Set(keysById.get(id));
    const options: BlitzItem['options'] = [{atomId:id,label: correctGloss,correct:true}];
    const theme = new Set(atom.th ?? []);
    const candidates = pool.filter(cid => cid !== id && (!atom.studyDistractors || atom.studyDistractors.includes(cid)) &&
      (!corpus.atoms[cid].studyDistractors || corpus.atoms[cid].studyDistractors!.includes(id)));
    const ranked = deterministicShuffle(candidates, `blitz-choice:${ring}:${id}`).sort((a,b) => {
      const score = (x: string) => (corpus.atoms[x].r === ring ? 2 : 0) + (corpus.atoms[x].th?.some(t => theme.has(t)) ? 4 : 0);
      return score(b)-score(a);
    });
    for (const cid of ranked) {
      if (options.length >= 4) break;
      const ca=corpus.atoms[cid], gloss=cleanShortGloss(ca.v), keys=keysById.get(cid)!;
      if (!gloss || [...keys].some(k=>seen.has(k))) continue;
      for (const k of keys) seen.add(k);
      options.push({atomId:cid,label:gloss,correct:false});
    }
    if(options.length !== 4) continue;
    items.push({atomId:id,atom,options:deterministicShuffle(options, `blitz-review:${ring}:${id}`)});
  }
  return items.length === limit ? {items,eligible:targets.length,legacyUnconfirmed,reason:null}
    : {items:[],eligible:targets.length,legacyUnconfirmed,reason:'insufficient-distinct-choices'};
}

/** Convenience API for old internal callers. Missing/malformed progress fails closed. */
export function buildBlitzProbe(
  corpus: CompiledCorpus,
  ring: WorldRing,
  progress: Parameters<typeof planBlitzReview>[2],
): BlitzItem[] {
  return planBlitzReview(corpus, ring, progress).items;
}
