/**
 * Trình nén sự kiện thô `attemptLog` sau 90 ngày (`attemptLogCompactor.ts`) — YL-146 (`D-05`, `YL-084`).
 *
 * Quy tắc `SPEC-BOT-LOI.md` Mục 3.2:
 * - Sự kiện thô trong `attemptLog` chỉ giữ tối đa 90 ngày (theo `trustedClock`).
 * - Sau 90 ngày: cộng dồn vào bảng tổng hợp theo tháng (`monthlyRollups`: `{ monthKey, lang, diagCode, attempts, wrong, untaughtCount }`,
 *   xoá sạch `chosen`, `promptPreview`, `itemId` chi tiết), rồi xoá vĩnh viễn bản ghi quá 90 ngày khỏi `attemptLog`.
 * - Trần an toàn phụ chống tràn quota (`YL-084`): nếu tổng số bản ghi trong 90 ngày > 15.000 dòng, nén sớm các bản ghi cũ nhất
 *   để giữ lại 10.000 dòng gần nhất.
 */

import { getDb, type ActiveLanguage, type AttemptLogRecord } from './db';
import { classifyAttemptErrorCode } from './errorClassifier';
import {
  getActiveAccountScope,
  safeScopedGetItem,
  safeScopedRemoveItem,
  safeScopedSetItem,
} from './storageGuard';
import { getTrustedIsoDate, getTrustedNowIso, getTrustedNowMs } from './trustedClock';

export const ATTEMPT_LOG_RETENTION_DAYS = 90;
export const ATTEMPT_LOG_HARD_CAP = 15_000;
export const ATTEMPT_LOG_PRUNE_TARGET = 10_000;
const MONTHLY_ROLLUPS_STORAGE_KEY = 'yubao-attempt-monthly-rollups-v1';
const LAST_COMPACTION_DAY_KEY = 'yubao-attempt-last-compaction-day-v1';
const MAX_MONTHLY_ROLLUPS = 240;

export interface MonthlyAttemptRollup {
  key: string;
  monthKey: string; // YYYY-MM
  lang: ActiveLanguage;
  diagCode: string;
  attempts: number;
  wrong: number;
  untaughtCount: number;
  updatedAt: string;
}

export interface CompactAttemptLogsResult {
  compactedCount: number;
  remainingCount: number;
  monthlyRollups: MonthlyAttemptRollup[];
}

function loadMonthlyRollupsMap(): Map<string, MonthlyAttemptRollup> {
  const map = new Map<string, MonthlyAttemptRollup>();
  const raw = safeScopedGetItem(MONTHLY_ROLLUPS_STORAGE_KEY);
  if (!raw) return map;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        if (item && typeof item.key === 'string' && typeof item.monthKey === 'string') {
          map.set(item.key, item as MonthlyAttemptRollup);
        }
      }
    }
  } catch {
    // ignore corrupt rollup JSON
  }
  return map;
}

function saveMonthlyRollupsMap(map: Map<string, MonthlyAttemptRollup>): MonthlyAttemptRollup[] {
  const list = Array.from(map.values()).sort((a, b) => a.key.localeCompare(b.key));
  safeScopedSetItem(MONTHLY_ROLLUPS_STORAGE_KEY, JSON.stringify(list), 'attemptLogCompactor:saveRollups');
  return list;
}

export function getMonthlyAttemptRollups(): MonthlyAttemptRollup[] {
  return Array.from(loadMonthlyRollupsMap().values()).sort((a, b) => a.key.localeCompare(b.key));
}

/** Gộp bảng tổng hợp lỗi theo tháng giữa 2 thiết bị (lấy max từng chỉ số lũy tích theo `(monthKey, lang, diagCode)`). */
export function mergeMonthlyAttemptRollups(
  a: readonly MonthlyAttemptRollup[] = [],
  b: readonly MonthlyAttemptRollup[] = [],
): MonthlyAttemptRollup[] {
  const byKey = new Map<string, MonthlyAttemptRollup>();
  for (const item of [...a, ...b]) {
    if (!item || typeof item.key !== 'string' || typeof item.monthKey !== 'string') continue;
    const prev = byKey.get(item.key);
    if (!prev) {
      byKey.set(item.key, { ...item });
      continue;
    }
    byKey.set(item.key, {
      ...prev,
      attempts: Math.max(prev.attempts, item.attempts),
      wrong: Math.max(prev.wrong, item.wrong),
      untaughtCount: Math.max(prev.untaughtCount, item.untaughtCount),
      updatedAt: item.updatedAt >= prev.updatedAt ? item.updatedAt : prev.updatedAt,
    });
  }
  return Array.from(byKey.values())
    .sort((x, y) => y.monthKey.localeCompare(x.monthKey) || x.key.localeCompare(y.key))
    .slice(0, MAX_MONTHLY_ROLLUPS);
}

export function importMonthlyAttemptRollups(
  rollups: readonly MonthlyAttemptRollup[] | undefined,
  opts?: { replace?: boolean },
): MonthlyAttemptRollup[] {
  if (opts?.replace) {
    if (!rollups || rollups.length === 0) {
      safeScopedRemoveItem(MONTHLY_ROLLUPS_STORAGE_KEY, 'attemptLogCompactor:importReplaceClear');
      return [];
    }
    const map = new Map<string, MonthlyAttemptRollup>();
    for (const r of rollups.slice(0, MAX_MONTHLY_ROLLUPS)) {
      if (r && typeof r.key === 'string') map.set(r.key, r);
    }
    return saveMonthlyRollupsMap(map);
  }
  if (!rollups || rollups.length === 0) return getMonthlyAttemptRollups();
  const merged = mergeMonthlyAttemptRollups(getMonthlyAttemptRollups(), rollups);
  const map = new Map<string, MonthlyAttemptRollup>(merged.map((r) => [r.key, r]));
  return saveMonthlyRollupsMap(map);
}

export function clearMonthlyAttemptRollups(): void {
  safeScopedRemoveItem(MONTHLY_ROLLUPS_STORAGE_KEY, 'attemptLogCompactor:clearRollups');
  safeScopedRemoveItem(LAST_COMPACTION_DAY_KEY, 'attemptLogCompactor:clearLastDay');
}

function monthKeyFromRecord(rec: AttemptLogRecord): string {
  if (typeof rec.dayKey === 'string' && /^\d{4}-\d{2}/.test(rec.dayKey)) {
    return rec.dayKey.slice(0, 7);
  }
  const d = new Date(rec.ts);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

/**
 * Nén và dọn các sự kiện `attemptLog` quá 90 ngày (và vượt trần 15.000 dòng) vào `monthlyRollups`,
 * xoá sạch mọi dữ liệu chi tiết (`chosen`, `promptPreview`, `itemId`) và giải phóng IndexedDB (`D-05`).
 */
export async function compactOldAttemptLogs(opts?: {
  scope?: string;
  nowMs?: number;
  retentionDays?: number;
  hardCap?: number;
  pruneTarget?: number;
}): Promise<CompactAttemptLogsResult> {
  const scope = opts?.scope ?? getActiveAccountScope();
  const nowMs = opts?.nowMs ?? getTrustedNowMs();
  const retentionDays = Math.max(1, opts?.retentionDays ?? ATTEMPT_LOG_RETENTION_DAYS);
  const hardCap = Math.max(100, opts?.hardCap ?? ATTEMPT_LOG_HARD_CAP);
  const pruneTarget = Math.min(hardCap, Math.max(50, opts?.pruneTarget ?? ATTEMPT_LOG_PRUNE_TARGET));
  const cutoffTs = nowMs - retentionDays * 86_400_000;

  const db = await getDb();
  const all = ((await db.getAll('attemptLog')) as AttemptLogRecord[])
    .filter((rec) => rec && rec.scope === scope)
    .sort((a, b) => a.ts - b.ts);

  const toCompact: AttemptLogRecord[] = [];
  const toKeep: AttemptLogRecord[] = [];

  for (const rec of all) {
    if (rec.ts < cutoffTs) {
      toCompact.push(rec);
    } else {
      toKeep.push(rec);
    }
  }

  // Giới hạn an toàn phụ chống tràn quota: > 15.000 dòng trong 90 ngày -> nén sớm các bản ghi cũ nhất giữ 10.000 dòng gần nhất
  if (toKeep.length > hardCap) {
    const overflowCount = toKeep.length - pruneTarget;
    toCompact.push(...toKeep.splice(0, overflowCount));
  }

  const rollups = loadMonthlyRollupsMap();
  const nowIso = getTrustedNowIso();

  for (const rec of toCompact) {
    const monthKey = monthKeyFromRecord(rec);
    const diagCode = rec.diagCode || classifyAttemptErrorCode(rec);
    const rollupKey = `rollup:${monthKey}:${rec.lang}:${diagCode}`;
    const cur = rollups.get(rollupKey) ?? {
      key: rollupKey,
      monthKey,
      lang: rec.lang,
      diagCode,
      attempts: 0,
      wrong: 0,
      untaughtCount: 0,
      updatedAt: nowIso,
    };

    if (rec.untaught || rec.diagTag === 'untaught-distractor') {
      cur.untaughtCount += 1;
    } else {
      cur.attempts += 1;
      if (!rec.correct) cur.wrong += 1;
    }
    cur.updatedAt = nowIso;
    rollups.set(rollupKey, cur);
  }

  const savedRollups = toCompact.length > 0 ? saveMonthlyRollupsMap(rollups) : getMonthlyAttemptRollups();

  for (const rec of toCompact) {
    await db.delete('attemptLog', rec.id);
  }

  return {
    compactedCount: toCompact.length,
    remainingCount: toKeep.length,
    monthlyRollups: savedRollups,
  };
}

let inFlightCompaction: Promise<CompactAttemptLogsResult | null> | null = null;
let inFlightCompactionKey: string | null = null;

/**
 * Kích hoạt tự nén nền tối đa 1 lần/ngày cho mỗi tài khoản (`YL-146` — `D-05`):
 * đảm bảo lịch sử > 90 ngày được gom vào `monthlyRollups` ngay cả khi người học không mở `#/profile`.
 */
export async function maybeRunDailyAttemptLogCompaction(opts?: {
  scope?: string;
  nowMs?: number;
  force?: boolean;
}): Promise<CompactAttemptLogsResult | null> {
  const scope = opts?.scope ?? getActiveAccountScope();
  const todayKey = opts?.nowMs ? new Date(opts.nowMs).toISOString().slice(0, 10) : getTrustedIsoDate();
  const runKey = `${scope}::${todayKey}`;

  if (inFlightCompaction) {
    if (inFlightCompactionKey === runKey) return inFlightCompaction;
    await inFlightCompaction.catch(() => null);
  }

  const lastDay = safeScopedGetItem(LAST_COMPACTION_DAY_KEY);
  if (!opts?.force && lastDay === todayKey) {
    return null;
  }

  inFlightCompactionKey = runKey;
  inFlightCompaction = (async () => {
    try {
      const res = await compactOldAttemptLogs({
        scope,
        nowMs: opts?.nowMs,
      });
      safeScopedSetItem(LAST_COMPACTION_DAY_KEY, todayKey, 'attemptLogCompactor:markDailyRun');
      return res;
    } catch {
      return null;
    } finally {
      inFlightCompaction = null;
      inFlightCompactionKey = null;
    }
  })();
  return inFlightCompaction;
}
