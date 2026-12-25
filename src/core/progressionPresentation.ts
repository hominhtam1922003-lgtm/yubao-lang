import type { CompiledCorpus, CompiledLesson, LockMode } from './types';
import type { EvaluatedTreeState, ProgressSnapshot } from './worldStore';
import { exactComponents, masteredAtoms, studyGate } from './lessonIntegrity';

/** Presentation only: the learning gate remains authoritative and unchanged. */
export function hasStructuralLessonIssue(corpus: CompiledCorpus, lesson: CompiledLesson): boolean {
  return !lesson.w.length || lesson.w.some(id => !corpus.atoms[id] || corpus.atoms[id].t !== lesson.t || exactComponents(corpus, id) === null);
}

export function describeCurriculumStatus(corpus: CompiledCorpus, progress: ProgressSnapshot, evaluated: EvaluatedTreeState, mode: LockMode) {
  const learned = masteredAtoms(progress);
  const structural = corpus.lessons.filter(l => hasStructuralLessonIssue(corpus, l));
  const structuralIds = new Set(structural.map(l => l.id));
  const isVerified = (l: CompiledLesson) => !structuralIds.has(l.id) && l.w.every(id => learned.has(id)) &&
    ['verified', 'due'].includes(evaluated.statusByLesson.get(l.id) ?? 'locked');
  const verifiedLessons = corpus.lessons.filter(isVerified);
  const verifiedCount = verifiedLessons.length;
  const verifiedReviewIds = [...new Set(verifiedLessons.flatMap(l => l.w))];
  const complete = corpus.lessons.length > 0 && verifiedCount === corpus.lessons.length;
  const nextSafe = evaluated.nextActiveLesson && !studyGate(corpus, evaluated.nextActiveLesson, learned, evaluated.statusByLesson) ? evaluated.nextActiveLesson : null;
  const waitingFor = (lesson: CompiledLesson) => structural.find(s => mode === 'ring-wave'
    ? s.r < lesson.r || (s.r === lesson.r && s.t < lesson.t)
    : s.t < lesson.t);
  const classify = (lesson: CompiledLesson): 'review-required' | 'prerequisite' | 'available' => {
    if (structuralIds.has(lesson.id)) return 'review-required';
    if (!studyGate(corpus, lesson, learned, evaluated.statusByLesson)) return 'available';
    // Only existing stage order is reflected; this does not make any new lesson eligible.
    return waitingFor(lesson) ? 'review-required' : 'prerequisite';
  };
  return {
    kind: complete ? 'complete' as const : nextSafe ? 'ready' as const : structural.length || !corpus.lessons.length ? 'review-required' as const : 'prerequisite' as const,
    nextSafe, structuralCount: structural.length, verifiedCount, verifiedReviewIds,
    classify,
    lockMessage: (lesson: CompiledLesson) => classify(lesson) === 'review-required'
      ? 'Bài hoặc nền tảng bắt buộc đang chờ kiểm định cấu thành. Tiến độ đã xác thực được giữ nguyên; không cần làm lại.'
      : nextSafe ? `Hoàn thành bài #${nextSafe.tu} (Vòng ${nextSafe.r}, Tầng ${nextSafe.t}) theo thứ tự trước khi mở bài này.`
      : 'Cần xác thực các bài nền tảng theo thứ tự. Hãy ôn lại các từ đã học; không bỏ qua bài hoặc tự mở khóa.',
  };
}
