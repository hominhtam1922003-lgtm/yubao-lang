/**
 * Tùy Chọn Học Tập & Trải Nghiệm Toàn Cục (`studyPrefs.ts`):
 * - Lưu cục bộ theo từng phạm vi tài khoản (`safeScopedGetItem/SetItem`), không làm phình Firestore doc.
 * - Quản lý: tốc độ đọc mặc định (0.8× / 0.92× / 1.0×), tự phát âm câu mới, rung phản hồi (Haptics),
 *   ẩn/hiện nút nổi Yubao AI, Tự động bật Đêm dịu (20:00–06:00, tôn trọng lựa chọn thủ công trong ngày),
 *   lịch nhắc học `.ics` (tải file để nhập vào Apple/Google Calendar), và danh sách từ đánh dấu sao ★.
 */
import { safeScopedGetItem, safeScopedSetItem } from './storageGuard';
import {
  applyBackdropEverywhere,
  getActiveBackdrop,
  normalizeBackdropId,
  type BackdropId,
} from './themeSync';

export type DefaultAudioRate = 0.8 | 0.92 | 1;

export interface StudyPrefs {
  defaultAudioRate: DefaultAudioRate;
  autoPlayQuestionAudio: boolean;
  hapticsEnabled: boolean;
  showFloatingAiOrb: boolean;
  autoNightMode: boolean;
  preferredLightBackdrop: Exclude<BackdropId, 'night'>;
  manualBackdropOverrideDate: string;
  reminderTimeHHMM: string;
  bookmarkedCardKeys: string[];
}

const STUDY_PREFS_KEY = 'yubao-study-prefs-v1';
export const STUDY_PREFS_CHANGE_EVENT = 'yubao:study-prefs-change';
const MAX_BOOKMARKS = 300;

const DEFAULT_STUDY_PREFS: StudyPrefs = {
  defaultAudioRate: 1,
  autoPlayQuestionAudio: true,
  hapticsEnabled: true,
  showFloatingAiOrb: false,
  autoNightMode: false,
  preferredLightBackdrop: 'default',
  manualBackdropOverrideDate: '',
  reminderTimeHHMM: '20:00',
  bookmarkedCardKeys: [],
};

function sanitizeAudioRate(raw: unknown): DefaultAudioRate {
  const n = Number(raw);
  if (n <= 0.84) return 0.8;
  if (n <= 0.96) return 0.92;
  return 1;
}

function sanitizeTimeHHMM(raw: unknown): string {
  const s = String(raw ?? '').trim();
  const m = /^(\d{2}):(\d{2})$/.exec(s);
  if (!m) return '20:00';
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return '20:00';
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function sanitizeLightBackdrop(raw: unknown): Exclude<BackdropId, 'night'> {
  const norm = normalizeBackdropId(typeof raw === 'string' ? raw : undefined);
  return norm === 'night' ? 'mist' : norm;
}

function localIsoDate(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getStudyPrefs(): StudyPrefs {
  try {
    const raw = safeScopedGetItem(STUDY_PREFS_KEY);
    if (!raw) return { ...DEFAULT_STUDY_PREFS, bookmarkedCardKeys: [] };
    const parsed = JSON.parse(raw) as Partial<StudyPrefs>;
    const bookmarks = Array.isArray(parsed.bookmarkedCardKeys)
      ? Array.from(
          new Set(
            parsed.bookmarkedCardKeys
              .filter((k): k is string => typeof k === 'string' && k.trim().length > 0)
              .map((k) => k.trim()),
          ),
        ).slice(0, MAX_BOOKMARKS)
      : [];
    return {
      defaultAudioRate: sanitizeAudioRate(parsed.defaultAudioRate ?? DEFAULT_STUDY_PREFS.defaultAudioRate),
      autoPlayQuestionAudio:
        typeof parsed.autoPlayQuestionAudio === 'boolean'
          ? parsed.autoPlayQuestionAudio
          : DEFAULT_STUDY_PREFS.autoPlayQuestionAudio,
      hapticsEnabled:
        typeof parsed.hapticsEnabled === 'boolean' ? parsed.hapticsEnabled : DEFAULT_STUDY_PREFS.hapticsEnabled,
      showFloatingAiOrb:
        typeof parsed.showFloatingAiOrb === 'boolean'
          ? parsed.showFloatingAiOrb
          : DEFAULT_STUDY_PREFS.showFloatingAiOrb,
      autoNightMode:
        typeof parsed.autoNightMode === 'boolean' ? parsed.autoNightMode : DEFAULT_STUDY_PREFS.autoNightMode,
      preferredLightBackdrop: sanitizeLightBackdrop(parsed.preferredLightBackdrop),
      manualBackdropOverrideDate:
        typeof parsed.manualBackdropOverrideDate === 'string' ? parsed.manualBackdropOverrideDate.slice(0, 10) : '',
      reminderTimeHHMM: sanitizeTimeHHMM(parsed.reminderTimeHHMM),
      bookmarkedCardKeys: bookmarks,
    };
  } catch {
    return { ...DEFAULT_STUDY_PREFS, bookmarkedCardKeys: [] };
  }
}

export function updateStudyPrefs(patch: Partial<StudyPrefs>): StudyPrefs {
  const cur = getStudyPrefs();
  const next: StudyPrefs = {
    ...cur,
    ...patch,
    defaultAudioRate:
      patch.defaultAudioRate !== undefined ? sanitizeAudioRate(patch.defaultAudioRate) : cur.defaultAudioRate,
    preferredLightBackdrop:
      patch.preferredLightBackdrop !== undefined
        ? sanitizeLightBackdrop(patch.preferredLightBackdrop)
        : cur.preferredLightBackdrop,
    reminderTimeHHMM:
      patch.reminderTimeHHMM !== undefined ? sanitizeTimeHHMM(patch.reminderTimeHHMM) : cur.reminderTimeHHMM,
    bookmarkedCardKeys:
      patch.bookmarkedCardKeys !== undefined
        ? Array.from(new Set(patch.bookmarkedCardKeys.filter(Boolean))).slice(0, MAX_BOOKMARKS)
        : cur.bookmarkedCardKeys,
  };
  safeScopedSetItem(STUDY_PREFS_KEY, JSON.stringify(next), 'studyPrefs:update');
  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(new CustomEvent(STUDY_PREFS_CHANGE_EVENT, { detail: next }));
    } catch {
      // ignore older test shims
    }
  }
  return next;
}

export function onStudyPrefsChange(fn: (prefs: StudyPrefs) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (ev: Event) => {
    const detail = (ev as CustomEvent<StudyPrefs>).detail;
    fn(detail ?? getStudyPrefs());
  };
  window.addEventListener(STUDY_PREFS_CHANGE_EVENT, handler);
  return () => window.removeEventListener(STUDY_PREFS_CHANGE_EVENT, handler);
}

/** Ghi nhận người dùng tự chọn nền thủ công để Auto Night không ghi đè mất lựa chọn trong ngày. */
export function recordManualBackdropChoice(backdrop: BackdropId, now = new Date()): void {
  const cur = getStudyPrefs();
  const patch: Partial<StudyPrefs> = {
    manualBackdropOverrideDate: localIsoDate(now),
  };
  if (backdrop !== 'night') {
    patch.preferredLightBackdrop = backdrop;
  }
  if (cur.autoNightMode || backdrop !== 'night') {
    updateStudyPrefs(patch);
  }
}

/** Áp nền Đêm dịu tự động trong khung 20:00–05:59 nếu người dùng bật `autoNightMode` và chưa chọn tay hôm nay. */
export function syncAutoNightBackdropIfEnabled(now = new Date()): BackdropId {
  const prefs = getStudyPrefs();
  const active = getActiveBackdrop();
  if (!prefs.autoNightMode) return active;
  const today = localIsoDate(now);
  if (prefs.manualBackdropOverrideDate === today) {
    return active;
  }
  const hour = now.getHours();
  const isNightHour = hour >= 20 || hour < 6;
  const target: BackdropId = isNightHour ? 'night' : prefs.preferredLightBackdrop;
  if (target !== active) {
    applyBackdropEverywhere(target);
  }
  return target;
}

export function isCardBookmarked(cardKey: string): boolean {
  if (!cardKey) return false;
  return getStudyPrefs().bookmarkedCardKeys.includes(cardKey.trim());
}

export function toggleBookmarkedCard(cardKey: string): boolean {
  const key = cardKey.trim();
  if (!key) return false;
  const cur = getStudyPrefs();
  const exists = cur.bookmarkedCardKeys.includes(key);
  const nextKeys = exists
    ? cur.bookmarkedCardKeys.filter((k) => k !== key)
    : [key, ...cur.bookmarkedCardKeys].slice(0, MAX_BOOKMARKS);
  updateStudyPrefs({ bookmarkedCardKeys: nextKeys });
  return !exists;
}

export function getBookmarkedCardKeys(): string[] {
  return getStudyPrefs().bookmarkedCardKeys;
}

function escapeIcsText(raw: string): string {
  return raw.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Sinh nội dung file lịch `.ics` lặp hàng ngày (chuẩn RFC 5545) để người dùng tự mở và nhập vào Apple/Google Calendar. */
export function buildDailyReminderIcsContent(hhmm: string, learnerName = 'Bạn', now = new Date()): string {
  const cleanTime = sanitizeTimeHHMM(hhmm);
  const [hhStr, mmStr] = cleanTime.split(':');
  const hh = Number(hhStr);
  const mm = Number(mmStr);
  const endTotalMin = hh * 60 + mm + 15;
  const endHh = Math.floor(endTotalMin / 60) % 24;
  const endMm = endTotalMin % 60;

  const y = now.getFullYear();
  const mo = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const stamp = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}${String(now.getUTCDate()).padStart(2, '0')}T${String(now.getUTCHours()).padStart(2, '0')}${String(now.getUTCMinutes()).padStart(2, '0')}${String(now.getUTCSeconds()).padStart(2, '0')}Z`;
  const dtStart = `${y}${mo}${d}T${String(hh).padStart(2, '0')}${String(mm).padStart(2, '0')}00`;
  const dtEnd = `${y}${mo}${d}T${String(endHh).padStart(2, '0')}${String(endMm).padStart(2, '0')}00`;
  const uid = `yubao-daily-study-${cleanTime.replace(':', '')}@yubao.online`;
  const cleanLearner = learnerName.trim().slice(0, 32) || 'Bạn';

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Yubao Lang//Daily Study Reminder//VI',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    'RRULE:FREQ=DAILY',
    `SUMMARY:${escapeIcsText(`Học 10 phút Yubao Lang cùng ${cleanLearner}`)}`,
    `DESCRIPTION:${escapeIcsText('Mở https://yubao.online để giữ chuỗi ngày học Tiếng Trung, Tiếng Anh hoặc Tiếng Nhật!')}`,
    'URL:https://yubao.online/#/path',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText('Đến giờ học Yubao Lang rồi!')}`,
    'TRIGGER:-PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

export function downloadDailyReminderIcs(hhmm: string, learnerName?: string): boolean {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return false;
  try {
    const ics = buildDailyReminderIcsContent(hhmm, learnerName);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `yubao-lich-hoc-${sanitizeTimeHHMM(hhmm).replace(':', '')}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    return true;
  } catch {
    return false;
  }
}
