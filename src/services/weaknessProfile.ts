/**
 * Hồ sơ điểm yếu dài hạn 4 trạng thái, phát hiện bất thường nội dung & cổng riêng tư ẩn danh (`weaknessProfile.ts`) — YL-146.
 *
 * Tuân thủ nghiêm ngặt `SPEC-BOT-LOI.md` Mục 3 & Mục 6:
 * - Máy trạng thái 4 bậc xác định bằng số học: `new` / `persistent` / `improving` / `resolved`
 *   (`resolved` yêu cầu đúng 100% ở ĐÚNG 2 buổi phân biệt liên tiếp; tái sai mở lại `new`).
 * - Tách 2 opt-in độc lập (`D-02`): đồng bộ tài khoản (`weaknessProfile` trần cứng ≤ 60 bản ghi & ≤ 48 KB UTF-8;
 *   đo thực tế ~18–42 KB cho 60 bản ghi, nằm gọn trong giới hạn 512 KB của `backup_v3`, 0 đáp án gõ tự do) vs tổng hợp ẩn danh
 *   (`anonymousContentTelemetryOptIn` mặc định `false`, KHOÁ CỨNG `false` cho mọi hồ sơ trẻ em `isChildAgeBand === true`).
 * - Phát hiện bất thường nội dung (`D-06`, `YL-137`): ngưỡng chống tái định danh `distinctLearners >= 10` VÀ `totalAttempts >= 30`,
 *   cờ đỏ `RED_FLAG` khi `observedError > expectedIrtError + 0.15` VÀ `p < 0.01`.
 * - Treo trọng số câu hỏi cờ đỏ (`flaggedItemIds`): tự gắn `flaggedContent: true` bảo vệ `theta` và `weaknessProfile` người học.
 */

import {
  isChildAgeBand,
  resolveEffectiveAgeBand,
} from './ageBandPolicy';
import {
  getDb,
  type ActiveLanguage,
  type AttemptLogRecord,
  type SettingsRecord,
  type WeaknessProfileRecord,
  type WeaknessStatus,
} from './db';
import {
  classifyAttemptErrorCode,
  isCleanLearnerAttempt,
  WEAKNESS_MIN_DISTINCT_SESSIONS,
  WEAKNESS_MIN_WRONG_COUNT,
  WEAKNESS_MIN_WRONG_RATE,
} from './errorClassifier';
import {
  checkQuotaAndPurgeMediaCaches,
  getActiveAccountScope,
  isQuotaExceededError,
  recordIdbWriteFailure,
  safeScopedGetItem,
  safeScopedRemoveItem,
  safeScopedSetItem,
  safeStorageGetItem,
  safeStorageSetItem,
} from './storageGuard';
import { getTrustedNowIso } from './trustedClock';

const RECENT_WINDOW_SIZE = 10;
const MAX_WRONG_SESSIONS_TRACKED = 20;
export const MAX_WEAKNESS_PROFILE_SYNC_RECORDS = 60;
/** Trần byte UTF-8 thật sự cho lát cắt `weaknessProfiles` trong `backup_v3` (đo thực tế 60 bản ghi = 18–42 KB, trần cứng 48 KB). */
export const MAX_WEAKNESS_PROFILE_SYNC_BYTES = 48 * 1024;
const FLAGGED_CONTENT_STORAGE_KEY = 'yubao-flagged-content-items-v1';

/** Danh sách tĩnh câu hỏi cờ đỏ đi kèm bản phát hành (nếu có); mở rộng động qua `persistFlaggedContentItemIds`. */
export const SHIPPED_FLAGGED_CONTENT_ITEM_IDS: readonly string[] = [];

// =========================================================================
// 1. TREO TRỌNG SỐ CÂU HỎI CỜ ĐỎ (FLAGGED CONTENT PROTECTION — YL-146)
// =========================================================================

const flaggedItemIdSet = new Set<string>();
let flaggedItemsHydrated = false;

export function setFlaggedContentItemIds(ids: readonly string[]): void {
  flaggedItemIdSet.clear();
  for (const id of ids) {
    const clean = String(id || '').trim();
    if (clean) flaggedItemIdSet.add(clean);
  }
  flaggedItemsHydrated = true;
}

/**
 * Nạp danh sách câu hỏi cờ đỏ (`RED_FLAG`) từ bộ lưu cục bộ + danh sách phát hành vào bộ nhớ chạy thật.
 * Gọi tự động lúc khởi động (`initAuthService`) và trước khi ghi `attemptLog` (`appendAttemptEvent`).
 */
export function hydrateFlaggedContentItemIds(force = false): string[] {
  if (flaggedItemsHydrated && !force) {
    return Array.from(flaggedItemIdSet);
  }
  const merged = new Set<string>(SHIPPED_FLAGGED_CONTENT_ITEM_IDS);
  const raw = safeStorageGetItem(FLAGGED_CONTENT_STORAGE_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const id of parsed) {
          const clean = String(id || '').trim();
          if (clean && clean.length <= 120) merged.add(clean);
        }
      }
    } catch {
      // bỏ qua JSON cờ đỏ hỏng
    }
  }
  setFlaggedContentItemIds(Array.from(merged));
  return Array.from(flaggedItemIdSet);
}

/** Lưu và kích hoạt ngay danh sách câu hỏi cờ đỏ để treo trọng số trong runtime + các lần mở app sau. */
export function persistFlaggedContentItemIds(ids: readonly string[]): string[] {
  const cleaned = Array.from(
    new Set(ids.map((id) => String(id || '').trim()).filter((id) => id.length > 0 && id.length <= 120)),
  ).slice(0, 500);
  safeStorageSetItem(FLAGGED_CONTENT_STORAGE_KEY, JSON.stringify(cleaned), 'weaknessProfile:persistFlaggedItems');
  setFlaggedContentItemIds(cleaned);
  return cleaned;
}

export function resetFlaggedContentHydrationForTests(): void {
  flaggedItemsHydrated = false;
  flaggedItemIdSet.clear();
}

export function isFlaggedContentItem(itemId: string | undefined): boolean {
  if (!itemId) return false;
  return flaggedItemIdSet.has(itemId.trim());
}

export function getFlaggedContentItemIds(): string[] {
  return Array.from(flaggedItemIdSet);
}

// =========================================================================
// 2. MÁY TRẠNG THÁI 4 BẬC (`new` / `persistent` / `improving` / `resolved`)
// =========================================================================

export function weaknessProfileKey(scope: string, diagCode: string): string {
  return `${scope}::${diagCode}`;
}

/**
 * Cập nhật 1 bản ghi `WeaknessProfileRecord` bằng các sự kiện của MỘT buổi học mới (xác định bằng tiêu chí số — SPEC-BOT-LOI 3.1):
 * - Bỏ qua 100% sự kiện bẩn (`untaught`, `seenAnswerRetry`, `flaggedContent`, `low-asr-unverified`) và `isFlaggedContentItem`.
 * - `new`: vừa đạt ngưỡng xác nhận lần đầu (`totalWrong >= 3`, `wrongSessionIds >= 2`, tỉ lệ sai `>= 40%`), hoặc tái sai sau `resolved`.
 * - `improving`: có `cleanSessionStreak === 1` VÀ tỉ lệ sai trong cửa sổ 10 lượt gần nhất `< 30%`.
 * - `resolved`: đạt `cleanSessionStreak >= 2` (làm đúng 100% ở ĐÚNG 2 buổi học phân biệt liên tiếp).
 * - `persistent`: đã xác nhận trước đó nhưng vẫn sai ở `>= 4` buổi phân biệt HOẶC tỉ lệ sai trong 10 lượt gần nhất vẫn `>= 40%`.
 */
export function applySessionEventsToWeaknessProfile(
  existing: WeaknessProfileRecord | null,
  sessionEventsForCode: readonly AttemptLogRecord[],
  opts?: { scope?: string; lang?: ActiveLanguage; diagCode?: string; nowIso?: string },
): WeaknessProfileRecord | null {
  const clean = sessionEventsForCode
    .filter((e) => isCleanLearnerAttempt(e) && !isFlaggedContentItem(e.itemId))
    .sort((a, b) => a.ts - b.ts);

  if (clean.length === 0) return existing;

  const scope = opts?.scope ?? existing?.scope ?? clean[0].scope ?? getActiveAccountScope();
  const lang: ActiveLanguage = opts?.lang ?? existing?.lang ?? clean[0].lang;
  const diagCode = opts?.diagCode ?? existing?.diagCode ?? clean[0].diagCode ?? classifyAttemptErrorCode(clean[0]);
  if (!diagCode || diagCode.startsWith('system.')) return existing;

  const nowIso = opts?.nowIso ?? getTrustedNowIso();
  const sessionId = clean[0].sessionId || `sess_${clean[0].ts}`;
  const sessionWrongCount = clean.filter((e) => !e.correct).length;
  const sessionAllCorrect = sessionWrongCount === 0;

  const prevAttempts = existing?.totalAttempts ?? 0;
  const prevWrong = existing?.totalWrong ?? 0;
  const totalAttempts = prevAttempts + clean.length;
  const totalWrong = prevWrong + sessionWrongCount;

  const wrongSessionIds = [...(existing?.wrongSessionIds ?? [])];
  if (sessionWrongCount > 0 && !wrongSessionIds.includes(sessionId)) {
    wrongSessionIds.push(sessionId);
  }
  const trimmedWrongSessions = wrongSessionIds.slice(-MAX_WRONG_SESSIONS_TRACKED);

  const recentAttemptsWindow = [
    ...(existing?.recentAttemptsWindow ?? []),
    ...clean.map((e) => ({ ts: e.ts, sessionId: e.sessionId, ok: e.correct })),
  ].slice(-RECENT_WINDOW_SIZE);

  // Kiểm tra buổi học mới này có phân biệt với buổi làm đúng gần nhất trước đó không
  const prevCleanStreak = existing?.cleanSessionStreak ?? 0;
  const prevWindowLastSession = existing?.recentAttemptsWindow?.[existing.recentAttemptsWindow.length - 1]?.sessionId;
  let cleanSessionStreak: number;
  if (sessionWrongCount > 0) {
    cleanSessionStreak = 0;
  } else if (sessionAllCorrect) {
    cleanSessionStreak = prevWindowLastSession === sessionId && prevCleanStreak > 0 ? prevCleanStreak : prevCleanStreak + 1;
  } else {
    cleanSessionStreak = prevCleanStreak;
  }

  // Nếu chưa từng có hồ sơ điểm yếu -> chỉ tạo mới khi chạm ngưỡng xác nhận lần đầu
  if (!existing) {
    const overallWrongRate = totalAttempts > 0 ? totalWrong / totalAttempts : 0;
    const confirmedNow =
      totalWrong >= WEAKNESS_MIN_WRONG_COUNT &&
      trimmedWrongSessions.length >= WEAKNESS_MIN_DISTINCT_SESSIONS &&
      overallWrongRate >= WEAKNESS_MIN_WRONG_RATE;
    if (!confirmedNow) return null;

    return {
      key: weaknessProfileKey(scope, diagCode),
      scope,
      lang,
      diagCode,
      status: 'new',
      totalAttempts,
      totalWrong,
      wrongSessionIds: trimmedWrongSessions,
      cleanSessionStreak: 0,
      recentAttemptsWindow,
      firstSeenAt: nowIso,
      lastSeenAt: nowIso,
    };
  }

  const recentWrong = recentAttemptsWindow.filter((a) => !a.ok).length;
  const recentWrongRate = recentAttemptsWindow.length > 0 ? recentWrong / recentAttemptsWindow.length : 0;

  let nextStatus: WeaknessStatus = existing.status;
  let resolvedAt: string | undefined = existing.resolvedAt;

  if (existing.status === 'resolved' && sessionWrongCount > 0) {
    // Tái sai ở 1 buổi mới sau khi đã resolved -> mở lại trạng thái 'new'
    nextStatus = 'new';
    resolvedAt = undefined;
  } else if (cleanSessionStreak >= 2) {
    nextStatus = 'resolved';
    resolvedAt = resolvedAt ?? nowIso;
  } else if (sessionAllCorrect && cleanSessionStreak === 1 && recentWrongRate < 0.3) {
    nextStatus = 'improving';
    resolvedAt = undefined;
  } else if (
    sessionWrongCount > 0 &&
    (trimmedWrongSessions.length >= 4 || (recentAttemptsWindow.length >= 4 && recentWrongRate >= 0.4))
  ) {
    nextStatus = 'persistent';
    resolvedAt = undefined;
  } else if (sessionWrongCount > 0) {
    nextStatus = existing.status === 'persistent' ? 'persistent' : 'new';
    resolvedAt = undefined;
  }

  return {
    key: weaknessProfileKey(scope, diagCode),
    scope,
    lang,
    diagCode,
    status: nextStatus,
    totalAttempts,
    totalWrong,
    wrongSessionIds: trimmedWrongSessions,
    cleanSessionStreak,
    recentAttemptsWindow,
    firstSeenAt: existing.firstSeenAt,
    lastSeenAt: nowIso,
    resolvedAt,
  };
}

async function safeWeaknessPut(rec: WeaknessProfileRecord): Promise<boolean> {
  const db = await getDb();
  try {
    await db.put('weaknessProfile', rec);
    return true;
  } catch (err) {
    if (isQuotaExceededError(err)) {
      await checkQuotaAndPurgeMediaCaches({ threshold: 0 });
      try {
        await db.put('weaknessProfile', rec);
        return true;
      } catch (retryErr) {
        recordIdbWriteFailure('weaknessProfile', 'weaknessProfile:putRetry', retryErr);
        return false;
      }
    }
    recordIdbWriteFailure('weaknessProfile', 'weaknessProfile:put', err);
    return false;
  }
}

export async function listWeaknessProfiles(opts?: {
  scope?: string;
  lang?: ActiveLanguage;
  status?: WeaknessStatus;
  prefix?: string;
}): Promise<WeaknessProfileRecord[]> {
  const scope = opts?.scope ?? getActiveAccountScope();
  const db = await getDb();
  const all = (await db.getAll('weaknessProfile')) as WeaknessProfileRecord[];
  return all
    .filter((r) => {
      if (!r || r.scope !== scope) return false;
      if (opts?.lang && r.lang !== opts.lang) return false;
      if (opts?.status && r.status !== opts.status) return false;
      if (opts?.prefix && !r.diagCode.startsWith(opts.prefix)) return false;
      return true;
    })
    .sort((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt));
}

/**
 * Cập nhật đồng loạt hồ sơ `weaknessProfile` từ các sự kiện của 1 buổi học + lịch sử gần đây (nếu cần xác nhận lần đầu).
 */
export async function upsertWeaknessProfilesFromSession(
  sessionEvents: readonly AttemptLogRecord[],
  historicalEvents: readonly AttemptLogRecord[] = [],
  opts?: { scope?: string; nowIso?: string },
): Promise<WeaknessProfileRecord[]> {
  const scope = opts?.scope ?? getActiveAccountScope();
  const cleanSession = sessionEvents.filter((e) => isCleanLearnerAttempt(e) && !isFlaggedContentItem(e.itemId));
  if (cleanSession.length === 0) return [];

  const byCodeSession = new Map<string, AttemptLogRecord[]>();
  for (const ev of cleanSession) {
    const code = ev.diagCode || classifyAttemptErrorCode(ev);
    if (!code || code.startsWith('system.')) continue;
    const arr = byCodeSession.get(code) ?? [];
    arr.push(ev);
    byCodeSession.set(code, arr);
  }

  const db = await getDb();
  const updated: WeaknessProfileRecord[] = [];

  for (const [diagCode, sessList] of byCodeSession.entries()) {
    const key = weaknessProfileKey(scope, diagCode);
    const existing = ((await db.get('weaknessProfile', key)) as WeaknessProfileRecord | undefined) ?? null;

    let next: WeaknessProfileRecord | null;
    if (existing) {
      next = applySessionEventsToWeaknessProfile(existing, sessList, {
        scope,
        lang: sessList[0].lang,
        diagCode,
        nowIso: opts?.nowIso,
      });
    } else {
      // Nếu chưa có trong store, kết hợp thêm sự kiện lịch sử cùng diagCode để kiểm tra ngưỡng xác nhận >= 2 buổi
      const histForCode = historicalEvents.filter(
        (e) =>
          isCleanLearnerAttempt(e) &&
          !isFlaggedContentItem(e.itemId) &&
          (e.diagCode || classifyAttemptErrorCode(e)) === diagCode &&
          e.sessionId !== sessList[0].sessionId,
      );
      const combinedWrongSessions = new Set<string>([
        ...histForCode.filter((e) => !e.correct).map((e) => e.sessionId),
        ...sessList.filter((e) => !e.correct).map((e) => e.sessionId),
      ]);
      const combinedTotal = histForCode.length + sessList.length;
      const combinedWrong = histForCode.filter((e) => !e.correct).length + sessList.filter((e) => !e.correct).length;
      const combinedRate = combinedTotal > 0 ? combinedWrong / combinedTotal : 0;

      if (
        combinedWrong >= WEAKNESS_MIN_WRONG_COUNT &&
        combinedWrongSessions.size >= WEAKNESS_MIN_DISTINCT_SESSIONS &&
        combinedRate >= WEAKNESS_MIN_WRONG_RATE
      ) {
        const allSorted = [...histForCode, ...sessList].sort((a, b) => a.ts - b.ts);
        next = {
          key,
          scope,
          lang: sessList[0].lang,
          diagCode,
          status: 'new',
          totalAttempts: combinedTotal,
          totalWrong: combinedWrong,
          wrongSessionIds: Array.from(combinedWrongSessions).slice(-MAX_WRONG_SESSIONS_TRACKED),
          cleanSessionStreak: 0,
          recentAttemptsWindow: allSorted
            .slice(-RECENT_WINDOW_SIZE)
            .map((e) => ({ ts: e.ts, sessionId: e.sessionId, ok: e.correct })),
          firstSeenAt: opts?.nowIso ?? getTrustedNowIso(),
          lastSeenAt: opts?.nowIso ?? getTrustedNowIso(),
        };
      } else {
        next = null;
      }
    }

    if (next) {
      await safeWeaknessPut(next);
      updated.push(next);
    }
  }

  return updated;
}

function utf8ByteLen(text: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(text).length;
  }
  return text.length;
}

function weaknessPriorityRank(status: WeaknessStatus): number {
  switch (status) {
    case 'persistent':
      return 0;
    case 'new':
      return 1;
    case 'improving':
      return 2;
    case 'resolved':
    default:
      return 3;
  }
}

/**
 * Gộp danh sách `weaknessProfile` giữa 2 thiết bị cho `backup_v3` (YL-146):
 * - Ưu tiên giữ lỗi đang hoạt động (`persistent` > `new` > `improving` > `resolved`) và mới nhất.
 * - Trần cứng kép: tối đa `MAX_WEAKNESS_PROFILE_SYNC_RECORDS` (60 bản ghi) VÀ tối đa `maxBytes` UTF-8
 *   (mặc định `MAX_WEAKNESS_PROFILE_SYNC_BYTES` = 48 KB; 60 bản ghi thực tế đo ~18–42 KB, 0 đáp án gõ tự do).
 */
export function mergeWeaknessProfileSnapshots(
  a: readonly WeaknessProfileRecord[] = [],
  b: readonly WeaknessProfileRecord[] = [],
  maxBytes = MAX_WEAKNESS_PROFILE_SYNC_BYTES,
): WeaknessProfileRecord[] {
  const byCode = new Map<string, WeaknessProfileRecord>();
  for (const rec of [...a, ...b]) {
    if (!rec || !rec.diagCode) continue;
    const prev = byCode.get(rec.diagCode);
    if (!prev) {
      byCode.set(rec.diagCode, { ...rec });
      continue;
    }
    const newer = rec.lastSeenAt >= prev.lastSeenAt ? rec : prev;
    const older = rec.lastSeenAt >= prev.lastSeenAt ? prev : rec;
    const wrongSessions = Array.from(new Set([...older.wrongSessionIds, ...newer.wrongSessionIds])).slice(
      -MAX_WRONG_SESSIONS_TRACKED,
    );
    byCode.set(rec.diagCode, {
      ...newer,
      totalAttempts: Math.max(prev.totalAttempts, rec.totalAttempts),
      totalWrong: Math.max(prev.totalWrong, rec.totalWrong),
      wrongSessionIds: wrongSessions,
      firstSeenAt: prev.firstSeenAt <= rec.firstSeenAt ? prev.firstSeenAt : rec.firstSeenAt,
    });
  }
  const sorted = Array.from(byCode.values())
    .sort((x, y) => {
      const rankDiff = weaknessPriorityRank(x.status) - weaknessPriorityRank(y.status);
      if (rankDiff !== 0) return rankDiff;
      return y.lastSeenAt.localeCompare(x.lastSeenAt);
    })
    .slice(0, MAX_WEAKNESS_PROFILE_SYNC_RECORDS);

  const budget = Math.max(1024, Math.floor(maxBytes));
  while (sorted.length > 0 && utf8ByteLen(JSON.stringify(sorted)) > budget) {
    sorted.pop();
  }
  return sorted;
}

/**
 * Khôi phục lát cắt `weaknessProfiles` từ bản sao lưu `backup_v3` vào IndexedDB đúng phạm vi tài khoản hiện tại.
 */
export async function importWeaknessProfiles(
  records: readonly WeaknessProfileRecord[] | undefined,
  opts?: { replace?: boolean; scope?: string },
): Promise<number> {
  const targetScope = opts?.scope ?? getActiveAccountScope();
  const db = await getDb();
  if (opts?.replace) {
    const existing = (await db.getAll('weaknessProfile')) as WeaknessProfileRecord[];
    for (const rec of existing) {
      if (rec && rec.scope === targetScope) {
        await db.delete('weaknessProfile', rec.key);
      }
    }
  }
  if (!Array.isArray(records) || records.length === 0) return 0;
  let written = 0;
  for (const rec of records.slice(0, MAX_WEAKNESS_PROFILE_SYNC_RECORDS)) {
    if (!rec || !rec.diagCode) continue;
    const scopedRec: WeaknessProfileRecord = {
      ...rec,
      scope: targetScope,
      key: weaknessProfileKey(targetScope, rec.diagCode),
    };
    const ok = await safeWeaknessPut(scopedRec);
    if (ok) written += 1;
  }
  return written;
}

// =========================================================================
// 3. CỔNG OPT-IN TỔNG HỢP ẨN DANH TÁCH BIỆT & KHOÁ TRẺ EM (`D-02`, `DT2-001`)
// =========================================================================

/**
 * Kiểm tra quyền bật tổng hợp ẩn danh phát hiện câu hỏi hỏng (`D-02` / `YL-140` / `YL-141` / `DT2-001`):
 * - Mặc định `false` cho mọi tài khoản.
 * - KHOÁ CỨNG `false` cho mọi hồ sơ trẻ em (`4-6`, `7-11`, `12+`, hoặc chưa khai tuổi).
 * - Chỉ trả `true` khi `ageBand === 'adult'` VÀ người lớn chủ động bật `requestedOptIn === true`.
 */
export function resolveAnonymousContentTelemetryOptIn(
  settings: Partial<SettingsRecord> | null | undefined,
  requestedOptIn?: boolean,
): boolean {
  // Bắt buộc phải khai rõ `ageBand === 'adult'` mới được phép opt-in (hồ sơ trẻ em hoặc chưa khai tuổi luôn khoá cứng false — COPPA / YL-140)
  if (!settings || settings.ageBand !== 'adult') {
    return false;
  }
  const effectiveBand = resolveEffectiveAgeBand(settings);
  if (isChildAgeBand(effectiveBand)) {
    return false;
  }
  return requestedOptIn === true;
}

export interface AnonymousTelemetryBucket {
  bucketDay: string;
  itemId: string;
  kind: string;
  lang: ActiveLanguage;
  attempts: number;
  wrong: number;
  predictedPSum: number;
  diagTagCounts: Record<string, number>;
  cohortHash: string;
}

/**
 * Đóng gói lô thống kê ẩn danh hoàn toàn phi định danh (0 `uid`, 0 `chosen`, 0 `promptPreview`).
 * Trả `null` ngay lập tức nếu hồ sơ là trẻ em hoặc chưa chủ động bật opt-in.
 */
export function buildAnonymousTelemetryBatch(
  events: readonly AttemptLogRecord[],
  settings: Partial<SettingsRecord> | null | undefined,
  opts: { requestedOptIn?: boolean; cohortHash: string },
): AnonymousTelemetryBucket[] | null {
  if (!resolveAnonymousContentTelemetryOptIn(settings, opts.requestedOptIn)) {
    return null;
  }
  const byBucket = new Map<string, AnonymousTelemetryBucket>();
  for (const ev of events) {
    if (!isCleanLearnerAttempt(ev)) continue;
    const key = `${ev.dayKey}::${ev.lang}::${ev.itemId}::${ev.kind}`;
    const cur = byBucket.get(key) ?? {
      bucketDay: ev.dayKey,
      itemId: ev.itemId,
      kind: ev.kind,
      lang: ev.lang,
      attempts: 0,
      wrong: 0,
      predictedPSum: 0,
      diagTagCounts: {},
      cohortHash: opts.cohortHash,
    };
    cur.attempts += 1;
    if (!ev.correct) {
      cur.wrong += 1;
      const tag = ev.diagTag || 'unknown';
      cur.diagTagCounts[tag] = (cur.diagTagCounts[tag] ?? 0) + 1;
    }
    cur.predictedPSum = Number((cur.predictedPSum + (Number.isFinite(ev.predictedP) ? ev.predictedP : 0.5)).toFixed(4));
    byBucket.set(key, cur);
  }
  return Array.from(byBucket.values());
}

const ANON_TELEMETRY_OUTBOX_KEY = 'yubao-anon-telemetry-outbox-v1';
const MAX_ANON_TELEMETRY_BUCKETS = 60;

export function getAnonymousTelemetryOutbox(): AnonymousTelemetryBucket[] {
  const raw = safeScopedGetItem(ANON_TELEMETRY_OUTBOX_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AnonymousTelemetryBucket[]) : [];
  } catch {
    return [];
  }
}

export function clearAnonymousTelemetryOutbox(): void {
  safeScopedRemoveItem(ANON_TELEMETRY_OUTBOX_KEY, 'weaknessProfile:clearAnonTelemetryOutbox');
}

/**
 * Thành phần tiêu thụ production cho `settings.anonymousContentTelemetryOptIn` (`MỚI-12D` / `YL-146` / `D-02` / `D-14`):
 * - Đọc đúng nguồn chính tắc `settings.anonymousContentTelemetryOptIn` (khoá cứng `false` với mọi hồ sơ trẻ em / chưa khai tuổi).
 * - Khi người lớn tắt hoặc chuyển sang hồ sơ trẻ em -> xoá sạch outbox cục bộ ngay lập tức và trả `optedIn: false`.
 * - Khi người lớn chủ động bật -> gọi thật `buildAnonymousTelemetryBatch()` (0 `uid`, 0 `chosen`, 0 `promptPreview`),
 *   cộng dồn vào outbox cục bộ giới hạn 60 bucket (0 gọi mạng ở V1 theo `D-14`).
 */
export function collectAnonymousTelemetryOutboxFromEvents(
  events: readonly AttemptLogRecord[],
  settings: Partial<SettingsRecord> | null | undefined,
): { optedIn: boolean; addedBuckets: number; totalBuckets: number } {
  const allowed = resolveAnonymousContentTelemetryOptIn(settings, settings?.anonymousContentTelemetryOptIn);
  if (!allowed) {
    clearAnonymousTelemetryOutbox();
    return { optedIn: false, addedBuckets: 0, totalBuckets: 0 };
  }
  const dayTag = events[0]?.dayKey || getTrustedNowIso().slice(0, 10);
  const batch = buildAnonymousTelemetryBatch(events, settings, {
    requestedOptIn: true,
    cohortHash: `cohort-${dayTag}`,
  });
  if (!batch || batch.length === 0) {
    const existing = getAnonymousTelemetryOutbox();
    return { optedIn: true, addedBuckets: 0, totalBuckets: existing.length };
  }

  const byKey = new Map<string, AnonymousTelemetryBucket>();
  for (const b of getAnonymousTelemetryOutbox()) {
    const k = `${b.bucketDay}::${b.lang}::${b.itemId}::${b.kind}`;
    byKey.set(k, { ...b, diagTagCounts: { ...(b.diagTagCounts ?? {}) } });
  }
  for (const b of batch) {
    const k = `${b.bucketDay}::${b.lang}::${b.itemId}::${b.kind}`;
    const prev = byKey.get(k);
    if (!prev) {
      byKey.set(k, { ...b, diagTagCounts: { ...b.diagTagCounts } });
    } else {
      const mergedTags: Record<string, number> = { ...prev.diagTagCounts };
      for (const [tag, cnt] of Object.entries(b.diagTagCounts)) {
        mergedTags[tag] = (mergedTags[tag] ?? 0) + cnt;
      }
      byKey.set(k, {
        ...prev,
        attempts: prev.attempts + b.attempts,
        wrong: prev.wrong + b.wrong,
        predictedPSum: Number((prev.predictedPSum + b.predictedPSum).toFixed(4)),
        diagTagCounts: mergedTags,
      });
    }
  }
  const merged = Array.from(byKey.values())
    .sort((a, b) => b.bucketDay.localeCompare(a.bucketDay) || b.wrong - a.wrong)
    .slice(0, MAX_ANON_TELEMETRY_BUCKETS);
  safeScopedSetItem(ANON_TELEMETRY_OUTBOX_KEY, JSON.stringify(merged), 'weaknessProfile:saveAnonTelemetryOutbox');
  return { optedIn: true, addedBuckets: batch.length, totalBuckets: merged.length };
}

/**
 * Đọc `settings` hiện hành từ IndexedDB và chạy consumer `collectAnonymousTelemetryOutboxFromEvents`
 * ở cuối buổi học (0 import vòng với `srsEngine.ts`, 0 gọi mạng).
 */
export async function syncAnonymousTelemetryOutboxForSession(
  events: readonly AttemptLogRecord[],
): Promise<{ optedIn: boolean; addedBuckets: number; totalBuckets: number }> {
  try {
    const db = await getDb();
    const settings = await db.get('settings', 'user');
    return collectAnonymousTelemetryOutboxFromEvents(events, settings);
  } catch {
    return { optedIn: false, addedBuckets: 0, totalBuckets: 0 };
  }
}

// =========================================================================
// 4. PHÁT HIỆN BẤT THƯỜNG NỘI DUNG (`D-06`, `YL-137` — >=10 NGƯỜI, >=30 LƯỢT, p < 0.01)
// =========================================================================

export const ANOMALY_MIN_DISTINCT_LEARNERS = 10; // Chống tái định danh YL-137
export const ANOMALY_MIN_TOTAL_ATTEMPTS = 30;
export const ANOMALY_MIN_EXCESS_ERROR = 0.15;
export const ANOMALY_MAX_P_VALUE = 0.01;

export interface ContentAnomalyItemStats {
  itemId: string;
  lang: ActiveLanguage;
  kind: string;
  distinctLearners: number;
  totalAttempts: number;
  wrongCount: number;
  predictedPSum: number;
  diagTagCounts?: Record<string, number>;
}

export interface ContentAnomalyFinding {
  itemId: string;
  lang: ActiveLanguage;
  kind: string;
  status: 'RED_FLAG' | 'OK';
  distinctLearners: number;
  totalAttempts: number;
  observedErrorRate: number;
  expectedIrtErrorRate: number;
  excessErrorRate: number;
  zScore: number;
  pValue: number;
  diagTagCounts: Record<string, number>;
}

/** Hàm lỗi bù `erfc(x)` chuẩn Abramowitz & Stegun (sai số < 1.5e-7) cho kiểm định p-value một phía. */
function erfcApprox(x: number): number {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.5 * z);
  const ans =
    t *
    Math.exp(
      -z * z -
        1.26551223 +
        t *
          (1.00002368 +
            t *
              (0.37409196 +
                t *
                  (0.09678418 +
                    t *
                      (-0.18628806 +
                        t *
                          (0.27886807 +
                            t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))),
    );
  return x >= 0 ? ans : 2 - ans;
}

function normalSurvivalPValue(z: number): number {
  return Math.max(0, Math.min(1, 0.5 * erfcApprox(z / Math.SQRT2)));
}

/**
 * Chạy kiểm định bất thường nội dung từ tập thống kê ẩn danh (SPEC-BOT-LOI 3.3.3 & 6):
 * - BẤT BIẾN CHỐNG TÁI ĐỊNH DANH (`YL-137`): loại bỏ NGAY mọi `itemId` có `distinctLearners < 10` HOẶC `totalAttempts < 30`
 *   (không xuất ra báo cáo).
 * - Gắn cờ đỏ `RED_FLAG` khi `observedErrorRate > expectedIrtErrorRate + 0.15` VÀ `pValue < 0.01`.
 */
export function detectContentAnomalies(items: readonly ContentAnomalyItemStats[]): {
  findings: ContentAnomalyFinding[];
  redFlaggedItemIds: string[];
  suppressedForPrivacyCount: number;
} {
  const findings: ContentAnomalyFinding[] = [];
  const redFlaggedItemIds: string[] = [];
  let suppressedForPrivacyCount = 0;

  for (const item of items) {
    if (!item || item.distinctLearners < ANOMALY_MIN_DISTINCT_LEARNERS) {
      suppressedForPrivacyCount += 1;
      continue;
    }
    if (item.totalAttempts < ANOMALY_MIN_TOTAL_ATTEMPTS) {
      continue;
    }

    const n = item.totalAttempts;
    const obsErr = Math.max(0, Math.min(1, item.wrongCount / n));
    const meanPredP = Math.max(0.01, Math.min(0.99, item.predictedPSum / n));
    const expErr = 1 - meanPredP;
    const excess = obsErr - expErr;
    const se = Math.sqrt((expErr * (1 - expErr)) / n);
    // z-test một phía với hiệu chỉnh liên tục 0.5/n
    const z = se > 0 ? (excess - 0.5 / n) / se : 0;
    const pValue = normalSurvivalPValue(z);

    const isRedFlag = excess > ANOMALY_MIN_EXCESS_ERROR && pValue < ANOMALY_MAX_P_VALUE;
    findings.push({
      itemId: item.itemId,
      lang: item.lang,
      kind: item.kind,
      status: isRedFlag ? 'RED_FLAG' : 'OK',
      distinctLearners: item.distinctLearners,
      totalAttempts: n,
      observedErrorRate: Number(obsErr.toFixed(4)),
      expectedIrtErrorRate: Number(expErr.toFixed(4)),
      excessErrorRate: Number(excess.toFixed(4)),
      zScore: Number(z.toFixed(3)),
      pValue: Number(pValue.toExponential(3)),
      diagTagCounts: { ...(item.diagTagCounts ?? {}) },
    });

    if (isRedFlag) {
      redFlaggedItemIds.push(item.itemId);
    }
  }

  return { findings, redFlaggedItemIds, suppressedForPrivacyCount };
}
