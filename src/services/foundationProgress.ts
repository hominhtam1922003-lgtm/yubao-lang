/**
 * Quản lý tiến độ Chặng 0 Nhập môn & Cơ chế Mở khóa tuần tự + Bỏ qua (`foundationProgress.ts`):
 * - Lưu trực tiếp vào `completedNodeKeys` (Tiếng Trung) & `completedSteps` (Anh/Nhật)
 *   nên tự động đồng bộ 2 chiều lên Firebase Cloud mà không đổi schema!
 * - Người mới (`startingLevel <= 1` và chưa có tiến độ chính): đi tuần tự Bài 0.1 -> 0.2 -> 0.3 -> 0.4 -> Mở khóa Chủ đề 1.
 * - Luôn có nút "Tôi đã biết, bỏ qua Chặng 0" để mở khóa ngay lập tức nếu người học muốn nhảy thẳng vào Chủ đề 1.
 */

import type { ActiveLanguage } from './db';
import { getFoundationCourse } from '../data/foundationCourse';
import { loadLangProgress, markLangStepDone } from './langProgressStore';
import { getDuoCompletedNodeKeys, getDuoCompletedUnitIds, markDuoNodeCompleted } from './mistakeBank';

export function foundationStepKey(lang: ActiveLanguage, lessonNum: number): string {
  // Cụm K (97): Tách khoá bài nền tảng theo từng ngôn ngữ (`zh:f0:1`, `en:f0:1`, `ja:f0:1`), không dùng chung theo vị trí
  return `${lang}:f0:${lessonNum}`;
}

export function foundationSkippedKey(lang: ActiveLanguage): string {
  return `${lang}:f0:skipped`;
}

export function getCompletedFoundationNumbers(lang: ActiveLanguage): number[] {
  const course = getFoundationCourse(lang);
  const set =
    lang === 'zh'
      ? new Set(getDuoCompletedNodeKeys())
      : new Set(loadLangProgress(lang).completedSteps);
  return course.lessons
    .map((l) => l.lessonNum)
    .filter((n) => set.has(foundationStepKey(lang, n)) || (lang !== 'zh' && set.has(`f0:${n}`)));
}

export function isFoundationLessonDone(lang: ActiveLanguage, lessonNum: number): boolean {
  return getCompletedFoundationNumbers(lang).includes(lessonNum);
}

export function isFoundationSkipped(lang: ActiveLanguage): boolean {
  const set =
    lang === 'zh'
      ? new Set(getDuoCompletedNodeKeys())
      : new Set(loadLangProgress(lang).completedSteps);
  return set.has(foundationSkippedKey(lang)) || (lang !== 'zh' && set.has('f0:skipped'));
}

export function markFoundationLessonDone(lang: ActiveLanguage, lessonNum: number): void {
  const key = foundationStepKey(lang, lessonNum);
  if (lang === 'zh') {
    markDuoNodeCompleted(key);
  } else {
    markLangStepDone(lang, key);
  }
}

export function skipFoundationStage(lang: ActiveLanguage): void {
  const key = foundationSkippedKey(lang);
  if (lang === 'zh') {
    markDuoNodeCompleted(key);
  } else {
    markLangStepDone(lang, key);
  }
}

export function hasAnyMainCourseProgress(lang: ActiveLanguage, completedZhLessonsCount = 0): boolean {
  if (lang === 'zh') {
    if (completedZhLessonsCount > 0) return true;
    if (getDuoCompletedUnitIds().length > 0) return true;
    return getDuoCompletedNodeKeys().some((k) => !k.startsWith('zh:f0:'));
  }
  const lp = loadLangProgress(lang);
  return (
    lp.legendaryUnits.length > 0 ||
    (lp.placedStage ?? 1) > 1 ||
    lp.completedSteps.some((k) => !k.startsWith('f0:') && !k.startsWith(`${lang}:f0:`))
  );
}

export interface FoundationGateState {
  doneCount: number;
  totalCount: number;
  allDone: boolean;
  skipped: boolean;
  /** True khi người học ĐƯỢC mở khóa Chặng 1+ (xong Chặng 0, đã bấm bỏ qua, chọn trình độ >= 2, hoặc đã có tiến độ cũ). */
  mainPathUnlocked: boolean;
  /** Bài Chặng 0 tiếp theo cần học (1..4), hoặc null nếu đã xong hết. */
  nextLessonNum: number | null;
  /** Kiểm tra 1 bài cụ thể trong Chặng 0 có đang mở khóa hay không (tuần tự cho người mới, mở hết nếu đã vượt qua). */
  isLessonUnlocked: (lessonNum: number) => boolean;
}

export function getFoundationGateState(
  lang: ActiveLanguage,
  startingLevel = 1,
  completedZhLessonsCount = 0,
): FoundationGateState {
  const course = getFoundationCourse(lang);
  const totalCount = course.lessons.length;
  const doneNums = getCompletedFoundationNumbers(lang);
  const doneSet = new Set(doneNums);
  const allDone = doneNums.length >= totalCount;
  const skipped = isFoundationSkipped(lang);
  const alreadyExperienced = startingLevel >= 2 || hasAnyMainCourseProgress(lang, completedZhLessonsCount);
  const mainPathUnlocked = allDone || skipped || alreadyExperienced;
  const nextLesson = course.lessons.find((l) => !doneSet.has(l.lessonNum));

  return {
    doneCount: doneNums.length,
    totalCount,
    allDone,
    skipped,
    mainPathUnlocked,
    nextLessonNum: nextLesson ? nextLesson.lessonNum : null,
    isLessonUnlocked: (lessonNum: number) => {
      // Cụm H (47): Chặng 0 mở tuần tự từng bài (0.1 → 0.2 → 0.3 → 0.4); chỉ mở toàn bộ khi đã bỏ qua hoặc đã ở trình độ >= 2 / xong hết Chặng 0
      if (allDone || skipped || alreadyExperienced) return true;
      if (lessonNum <= 1) return true;
      return doneSet.has(lessonNum - 1);
    },
  };
}

export function getFoundationRoute(lang: ActiveLanguage, lessonNum = 1): string {
  return lang === 'zh' ? `#/duo/foundation/${lessonNum}` : `#/${lang}/foundation/${lessonNum}`;
}
