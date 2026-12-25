import type { CompiledCorpus, CompiledLesson, LockMode } from './types';
import type { EvaluatedTreeState, ProgressSnapshot } from './worldStore';
import { lessonStructuralIssue, verifiedStudyAtoms, studyGate, prerequisiteFoundation } from './lessonIntegrity';

/** Presentation mirrors the exact component gate; ranking is not a blanket lock. */
export function hasStructuralLessonIssue(corpus: CompiledCorpus, lesson: CompiledLesson): boolean {
  return !!lessonStructuralIssue(corpus,lesson);
}
export function describeCurriculumStatus(corpus: CompiledCorpus, progress: ProgressSnapshot, evaluated: EvaluatedTreeState, mode: LockMode) {
  const learned = verifiedStudyAtoms(corpus, progress);
  const memo = new Map<string,string|null>();
  const structural = corpus.lessons.filter(l => !!lessonStructuralIssue(corpus,l,memo));
  const structuralIds = new Set(structural.map(l=>l.id));
  const verifiedLessons = corpus.lessons.filter(l=>['verified','due'].includes(evaluated.statusByLesson.get(l.id) ?? 'locked'));
  const verifiedCount=verifiedLessons.length;
  const verifiedReviewIds=[...new Set(verifiedLessons.flatMap(l=>l.w))].filter(id=>learned.has(id));
  const complete=corpus.lessons.length>0&&verifiedCount===corpus.lessons.length;
  const nextSafe=evaluated.nextActiveLesson && !studyGate(corpus,evaluated.nextActiveLesson,learned,evaluated.statusByLesson)?evaluated.nextActiveLesson:null;
  const classify=(lesson:CompiledLesson):'review-required'|'prerequisite'|'available'=>structuralIds.has(lesson.id)?'review-required':studyGate(corpus,lesson,learned,evaluated.statusByLesson)?'prerequisite':'available';
  const lockMessage=(lesson:CompiledLesson)=>{
    const reason=evaluated.lockReasonByLesson.get(lesson.id)??studyGate(corpus,lesson,learned,evaluated.statusByLesson)??'';
    const foundation=classify(lesson)==='prerequisite'?prerequisiteFoundation(corpus,[lesson],learned,evaluated.statusByLesson,mode):null;
    return foundation?`${reason} Có thể học bài nền tảng #${foundation.tu} (Vòng ${foundation.r}, Tầng ${foundation.t}).`:reason;
  };
  return {kind:complete?'complete' as const:nextSafe?'ready' as const:structural.length||!corpus.lessons.length?'review-required' as const:'prerequisite' as const,nextSafe,structuralCount:structural.length,verifiedCount,verifiedReviewIds,classify,lockMessage};
}
