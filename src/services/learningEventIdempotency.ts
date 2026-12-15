/**
 * Lớp Chống Ghi Nhận Trùng Sự Kiện Học Tập & Phân Tầng Trạng Thái Kiến Thức (`learningEventIdempotency.ts` — Brain V2 Phase 1):
 * - 100% cục bộ, 0 dependency ngoài, 0 gọi mạng.
 * - Mỗi hành động học / trả lời / ôn thẻ mang một `eventId` ổn định; retry cùng `eventId` không bao giờ
 *   cộng XP hai lần, không cập nhật trùng BKT và không nhân đôi bản ghi lịch sử.
 * - Cô lập tuyệt đối theo `accountScope` (`safeScopedGetItem/SetItem` — DT2-075) + trần cứng 250 eventId gần nhất (< 10 KB).
 * - Tách bạch 5 trạng thái kiến thức: `exposed` | `taught` | `practiced` | `assessed` | `mastered`.
 */
import type { ActiveLanguage, SrsCardRecord } from './db';
import { getActiveAccountScope, safeScopedGetItem, safeScopedSetItem } from './storageGuard';
import { getTrustedNowIso } from './trustedClock';

export type LearningItemStage = 'exposed' | 'taught' | 'practiced' | 'assessed' | 'mastered';

export type LearningAnswerStatus = 'correct' | 'incorrect' | 'partial' | 'ungraded';

export interface ValidatedLearningEvent {
  eventId: string;
  languageCode: ActiveLanguage;
  skillId: string;
  itemId: string;
  activityType: string;
  occurredAt: string;
  answerStatus: LearningAnswerStatus;
  responseMs?: number;
  hintUsed: boolean;
  retryCount: number;
  isUntaught?: boolean;
  isSeenAnswerRetry?: boolean;
  isFlaggedContent?: boolean;
  isEligibleForLearningModel: boolean;
  isEligibleForReward: boolean;
}

const IDEMPOTENCY_STORAGE_KEY = 'yubao-brain-v2-event-ids-v1';
const MAX_LEDGER_ENTRIES = 250;

interface IdempotencyLedgerPayload {
  version: 1;
  /** Danh sách thứ tự thời gian `channel:eventId` (mới nhất ở cuối). */
  entries: string[];
  updatedAt: string;
}

const memoryLedgerByScope = new Map<string, string[]>();

function scopeLedgerKey(): string {
  return `${getActiveAccountScope()}::${IDEMPOTENCY_STORAGE_KEY}`;
}

function loadLedgerEntries(): string[] {
  const sk = scopeLedgerKey();
  try {
    const raw = safeScopedGetItem(IDEMPOTENCY_STORAGE_KEY);
    if (!raw) return [...(memoryLedgerByScope.get(sk) ?? [])];
    const parsed = JSON.parse(raw) as Partial<IdempotencyLedgerPayload>;
    if (!Array.isArray(parsed.entries)) return [];
    const list = parsed.entries.filter((x): x is string => typeof x === 'string' && x.length > 0).slice(-MAX_LEDGER_ENTRIES);
    memoryLedgerByScope.set(sk, list);
    return [...list];
  } catch {
    return [...(memoryLedgerByScope.get(sk) ?? [])];
  }
}

function saveLedgerEntries(entries: string[]): void {
  const sk = scopeLedgerKey();
  const capped = entries.slice(-MAX_LEDGER_ENTRIES);
  memoryLedgerByScope.set(sk, capped);
  const payload: IdempotencyLedgerPayload = {
    version: 1,
    entries: capped,
    updatedAt: getTrustedNowIso(),
  };
  safeScopedSetItem(IDEMPOTENCY_STORAGE_KEY, JSON.stringify(payload), 'brainV2:idempotency');
}

/** Tạo `eventId` duy nhất cho sự kiện học tập mới (ưu tiên `crypto.randomUUID`). */
export function createLearningEventId(prefix = 'ev'): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `${prefix}_${crypto.randomUUID()}`;
    }
  } catch {
    // fallback deterministically safe random
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Kiểm tra và đánh dấu `eventId` cho một kênh xử lý (`attempt` | `bkt` | `reward` | `review`).
 * Trả về `true` nếu đây là lần ĐẦU TIÊN thấy `eventId` trên kênh này (được phép xử lý),
 * và `false` nếu là sự kiện lặp lại (bỏ qua để chống cộng trùng XP/BKT).
 */
export function claimLearningEventId(channel: 'attempt' | 'bkt' | 'reward' | 'review', eventId?: string | null): boolean {
  const cleanId = String(eventId ?? '').trim();
  if (!cleanId) return true;
  const key = `${channel}:${cleanId}`;
  const entries = loadLedgerEntries();
  if (entries.includes(key)) return false;
  entries.push(key);
  saveLedgerEntries(entries);
  return true;
}

/** Kiểm tra chỉ đọc xem `eventId` đã được xử lý trên kênh này chưa. */
export function hasClaimedLearningEventId(channel: 'attempt' | 'bkt' | 'reward' | 'review', eventId?: string | null): boolean {
  const cleanId = String(eventId ?? '').trim();
  if (!cleanId) return false;
  return loadLedgerEntries().includes(`${channel}:${cleanId}`);
}

/** Xoá bộ đệm idempotency (dùng cho test & reset tiến độ). */
export function resetLearningEventIdempotency(): void {
  memoryLedgerByScope.clear();
  safeScopedSetItem(
    IDEMPOTENCY_STORAGE_KEY,
    JSON.stringify({ version: 1, entries: [], updatedAt: getTrustedNowIso() }),
    'brainV2:idempotencyReset',
  );
}

/**
 * Kiểm định chuẩn hoá một sự kiện học tập trước khi nạp vào BKT / FSRS / Reward (Spec §4.2):
 * - Câu `ungraded`, `isUntaught`, `isSeenAnswerRetry`, `isFlaggedContent` -> `isEligibleForLearningModel = false`.
 * - Chỉ `correct` sạch (không phải retry sau khi xem đáp án) mới có `isEligibleForReward = true`.
 */
export function validateLearningEvent(input: {
  eventId?: string;
  languageCode: ActiveLanguage;
  skillId: string;
  itemId: string;
  activityType: string;
  answerStatus: LearningAnswerStatus;
  responseMs?: number;
  hintUsed?: boolean;
  retryCount?: number;
  isUntaught?: boolean;
  isSeenAnswerRetry?: boolean;
  isFlaggedContent?: boolean;
  occurredAt?: string;
}): ValidatedLearningEvent {
  const eventId = (input.eventId ?? '').trim() || createLearningEventId('le');
  const isClean =
    input.answerStatus !== 'ungraded' &&
    !input.isUntaught &&
    !input.isSeenAnswerRetry &&
    !input.isFlaggedContent &&
    Boolean(input.itemId?.trim()) &&
    Boolean(input.skillId?.trim());
  const isEligibleForReward = isClean && input.answerStatus === 'correct' && (input.retryCount ?? 0) === 0;

  return {
    eventId,
    languageCode: input.languageCode,
    skillId: input.skillId.trim(),
    itemId: input.itemId.trim(),
    activityType: input.activityType.trim() || 'exercise',
    occurredAt: input.occurredAt || getTrustedNowIso(),
    answerStatus: input.answerStatus,
    responseMs: typeof input.responseMs === 'number' && Number.isFinite(input.responseMs) ? Math.max(0, Math.round(input.responseMs)) : undefined,
    hintUsed: Boolean(input.hintUsed),
    retryCount: Math.max(0, Math.floor(input.retryCount ?? 0)),
    isUntaught: Boolean(input.isUntaught),
    isSeenAnswerRetry: Boolean(input.isSeenAnswerRetry),
    isFlaggedContent: Boolean(input.isFlaggedContent),
    isEligibleForLearningModel: isClean,
    isEligibleForReward,
  };
}

/**
 * Phân tách rõ 5 trạng thái học tập của một mục từ (Spec §4.3):
 * - `exposed`: mới tiếp xúc qua truyện/nhạc/từ điển, chưa vào bài dạy chính thức.
 * - `taught`: nằm trong `taught_set` của bài học đã dạy, chưa có lượt kiểm tra lặp.
 * - `practiced`: có ít nhất 1 lượt ôn/luyện nhưng độ ổn định trí nhớ còn ngắn (< 3 ngày).
 * - `assessed`: đã vượt qua kiểm tra với `reps >= 2` và `stability >= 3` ngày.
 * - `mastered`: đạt chuẩn 5 lớp (`reps >= 2`, `stability >= 7` ngày, có vượt qua tự tạo câu hoặc độ bền >= 14 ngày).
 */
export function resolveLearningItemStage(opts: {
  inTaughtSet: boolean;
  card?: Pick<SrsCardRecord, 'card' | 'freeProductionPassedCount'> | null;
  exposedOnly?: boolean;
}): LearningItemStage {
  const c = opts.card;
  if (c && c.card) {
    const reps = Number(c.card.reps ?? 0);
    const stability = Number(c.card.stability ?? 0);
    const fpCount = Number(c.freeProductionPassedCount ?? 0);
    if (reps >= 2 && stability >= 7 && (fpCount >= 1 || stability >= 14)) return 'mastered';
    if (reps >= 2 && stability >= 3) return 'assessed';
    if (reps >= 1) return 'practiced';
  }
  if (opts.inTaughtSet) return 'taught';
  return opts.exposedOnly ? 'exposed' : 'exposed';
}
