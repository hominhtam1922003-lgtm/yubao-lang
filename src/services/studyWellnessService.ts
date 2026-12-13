/**
 * Bộ theo dõi sức khỏe học tập 2 giờ (`studyWellnessService.ts`):
 * - Tích lũy thời gian học chủ động trong ngày (chỉ đếm khi tab đang hiển thị `visibilityState === 'visible'`),
 *   lưu bền theo ngày trong `localStorage` để chuyển màn hình hay tải lại trang không mất mốc.
 * - Cứ mỗi 120 phút (2 giờ) học tích lũy → kích hoạt nhắc nhở nghỉ mắt, massage thái dương & giãn cơ cổ vai gáy.
 * - Hỗ trợ: "Nhắc sau 30 phút" (snooze) và "Đã nghỉ, học tiếp" (đặt mốc tiếp theo +2 giờ).
 */

import { safeStorageGetItem, safeStorageSetItem } from './storageGuard';
import { getTrustedIsoDate } from './trustedClock';

export const WELLNESS_INTERVAL_SEC = 120 * 60; // 2 giờ = 7.200 giây
export const WELLNESS_SNOOZE_SEC = 30 * 60; // 30 phút = 1.800 giây
const WELLNESS_STORAGE_KEY = 'yubao-study-wellness-v1';

export interface StudyWellnessState {
  dateIso: string;
  activeSeconds: number;
  nextRemindAtSec: number;
  remindersShownToday: number;
}

function createFreshState(dateIso: string): StudyWellnessState {
  return {
    dateIso,
    activeSeconds: 0,
    nextRemindAtSec: WELLNESS_INTERVAL_SEC,
    remindersShownToday: 0,
  };
}

export function loadStudyWellnessState(): StudyWellnessState {
  const today = getTrustedIsoDate();
  try {
    const raw = safeStorageGetItem(WELLNESS_STORAGE_KEY);
    if (!raw) return createFreshState(today);
    const parsed = JSON.parse(raw) as Partial<StudyWellnessState>;
    if (parsed.dateIso !== today) return createFreshState(today);
    const activeSeconds =
      typeof parsed.activeSeconds === 'number' && Number.isFinite(parsed.activeSeconds) && parsed.activeSeconds >= 0
        ? Math.floor(parsed.activeSeconds)
        : 0;
    const nextRemindAtSec =
      typeof parsed.nextRemindAtSec === 'number' && Number.isFinite(parsed.nextRemindAtSec) && parsed.nextRemindAtSec > 0
        ? Math.floor(parsed.nextRemindAtSec)
        : WELLNESS_INTERVAL_SEC;
    const remindersShownToday =
      typeof parsed.remindersShownToday === 'number' && Number.isFinite(parsed.remindersShownToday) && parsed.remindersShownToday >= 0
        ? Math.floor(parsed.remindersShownToday)
        : 0;
    return { dateIso: today, activeSeconds, nextRemindAtSec, remindersShownToday };
  } catch {
    return createFreshState(today);
  }
}

export function saveStudyWellnessState(st: StudyWellnessState): void {
  safeStorageSetItem(WELLNESS_STORAGE_KEY, JSON.stringify(st), 'studyWellnessService:save');
}

/** Cộng thêm số giây học tích cực và kiểm tra xem đã chạm mốc nhắc nghỉ 2 giờ chưa. */
export function advanceStudyWellnessSeconds(
  deltaSec: number,
  opts?: { maxDeltaSec?: number },
): {
  state: StudyWellnessState;
  shouldRemind: boolean;
} {
  const st = loadStudyWellnessState();
  const cap = opts?.maxDeltaSec ?? 300;
  const add = Math.max(0, Math.min(cap, Math.floor(deltaSec)));
  if (add > 0) {
    st.activeSeconds += add;
    saveStudyWellnessState(st);
  }
  return {
    state: st,
    shouldRemind: st.activeSeconds >= st.nextRemindAtSec,
  };
}

/** Đánh dấu người học đã nghỉ ngơi → đặt mốc nhắc tiếp theo sau +2 giờ nữa. */
export function markWellnessBreakCompleted(): StudyWellnessState {
  const st = loadStudyWellnessState();
  st.remindersShownToday += 1;
  st.nextRemindAtSec = st.activeSeconds + WELLNESS_INTERVAL_SEC;
  saveStudyWellnessState(st);
  return st;
}

/** Hoãn nhắc 30 phút nếu người học đang dở bài quan trọng. */
export function snoozeWellnessBreak(snoozeSec = WELLNESS_SNOOZE_SEC): StudyWellnessState {
  const st = loadStudyWellnessState();
  st.nextRemindAtSec = st.activeSeconds + Math.max(60, Math.floor(snoozeSec));
  saveStudyWellnessState(st);
  return st;
}

export function resetStudyWellnessForTests(): void {
  saveStudyWellnessState(createFreshState(getTrustedIsoDate()));
}
