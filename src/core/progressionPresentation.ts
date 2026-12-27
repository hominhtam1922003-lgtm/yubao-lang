import type { CompiledCorpus, CompiledLesson, LockMode } from './types';
import {curatedQuizDonorReadiness,quizMasteredForLesson,QUIZ_DONOR_REQUIRED,type EvaluatedTreeState,type ProgressSnapshot} from './worldStore';
import { lessonStructuralIssue, verifiedStudyAtoms, standardRecordedStudyAtoms, studyOrder, studyGate, prerequisiteFoundation } from './lessonIntegrity';

/** Presentation mirrors the exact component gate; ranking is not a blanket lock. */
export function hasStructuralLessonIssue(corpus: CompiledCorpus, lesson: CompiledLesson): boolean {
  return !!lessonStructuralIssue(corpus,lesson);
}
export function describeCurriculumStatus(corpus: CompiledCorpus, progress: ProgressSnapshot, evaluated: EvaluatedTreeState, mode: LockMode) {
  const learned = verifiedStudyAtoms(corpus, progress);
  const memo = new Map<string,string|null>();
  const structural = corpus.lessons.filter(l => !!lessonStructuralIssue(corpus,l,memo));
  const structuralIds = new Set(structural.map(l=>l.id));
  const standard=standardRecordedStudyAtoms(corpus,progress,learned);
  const donorIssues=new Map(corpus.lessons.filter(l=>l.w.some(id=>corpus.atoms[id]?.studyDistractors)).map(l=>[l.id,curatedQuizDonorReadiness(corpus,l,quizMasteredForLesson(corpus,l,progress,learned,standard))]));
  const donorIssue=(l:CompiledLesson)=>!!donorIssues.get(l.id)&&!donorIssues.get(l.id)!.ready;
  const donorFoundation=(l:CompiledLesson)=>{
    const ids=new Set(donorIssues.get(l.id)?.candidateIds??[]);
    if(!ids.size)return null;
    const related=studyOrder(corpus,mode).filter(x=>x.id!==l.id&&x.u<l.u&&x.r<=l.r&&x.t<=l.t&&x.w.some(id=>ids.has(id)));
    // Only actual canonical, currently open, relevant earlier donor lessons.
    return related.find(x=>!donorIssue(x)&&!studyGate(corpus,x,learned,evaluated.statusByLesson))??prerequisiteFoundation(corpus,related,learned,evaluated.statusByLesson,mode);
  };
  const verifiedLessons = corpus.lessons.filter(l=>['verified','due'].includes(evaluated.statusByLesson.get(l.id) ?? 'locked'));
  const verifiedCount=verifiedLessons.length;
  const verifiedReviewIds=[...new Set(verifiedLessons.flatMap(l=>l.w))].filter(id=>learned.has(id));
  const complete=corpus.lessons.length>0&&verifiedCount===corpus.lessons.length;
  const nextSafe=evaluated.nextActiveLesson && !studyGate(corpus,evaluated.nextActiveLesson,learned,evaluated.statusByLesson)?evaluated.nextActiveLesson:null;
  const classify=(lesson:CompiledLesson):'review-required'|'prerequisite'|'available'=>structuralIds.has(lesson.id)?'review-required':studyGate(corpus,lesson,learned,evaluated.statusByLesson)||donorIssue(lesson)?'prerequisite':'available';
  const foundationFor=(lesson:CompiledLesson)=>classify(lesson)==='prerequisite'?(prerequisiteFoundation(corpus,[lesson],learned,evaluated.statusByLesson,mode)??(donorIssue(lesson)?donorFoundation(lesson):null)):null;
  const routeLabel=(lesson:CompiledLesson)=>donorIssue(lesson)&&!prerequisiteFoundation(corpus,[lesson],learned,evaluated.statusByLesson,mode)?'Học bài liên quan':'Học bài nền tảng';
  const lockMessage=(lesson:CompiledLesson)=>{
    const reason=evaluated.lockReasonByLesson.get(lesson.id)??(donorIssue(lesson)?QUIZ_DONOR_REQUIRED:null)??studyGate(corpus,lesson,learned,evaluated.statusByLesson)??'';
    const foundation=foundationFor(lesson);
    return foundation?`${reason} Có thể ${routeLabel(lesson).toLowerCase()} #${foundation.tu} (Vòng ${foundation.r}, Tầng ${foundation.t}).`:reason;
  };
  const resumeNotice=(blocked:CompiledLesson|null)=>{
    if(!blocked)return null;
    const kind=classify(blocked);
    if(kind==='available')return null;
    const foundation=foundationFor(blocked);
    const reason=evaluated.lockReasonByLesson.get(blocked.id)??(donorIssue(blocked)?QUIZ_DONOR_REQUIRED:null)??studyGate(corpus,blocked,learned,evaluated.statusByLesson)??'Bài chưa đủ điều kiện hiện tại.';
    const heading=kind==='review-required'?`Bài #${blocked.tu} đã lưu đang chờ kiểm định.`:`Bài #${blocked.tu} đã lưu cần xác thực nền tảng.`;
    const route=foundation?`Có thể ${routeLabel(blocked).toLowerCase()} #${foundation.tu} (Vòng ${foundation.r}, Tầng ${foundation.t}) để tiếp tục bài đã lưu.`:kind==='review-required'?'Chưa có đường học đã xác minh cho bài này; có thể học bài khác đủ điều kiện hoặc chờ kiểm định nội dung.':'Chưa có bài nền tảng đủ điều kiện đã được xác minh cho bài này.';
    return {kind,heading,reason,route,foundation};
  };
  return {kind:complete?'complete' as const:nextSafe?'ready' as const:structural.length||!corpus.lessons.length?'review-required' as const:'prerequisite' as const,nextSafe,structuralCount:structural.length,verifiedCount,verifiedReviewIds,classify,lockMessage,foundationFor,routeLabel,donorIssue,resumeNotice};
}
