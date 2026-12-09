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
  safeScopedSetItem,
} from './storageGuard';
import { getTrustedNowIso, getTrustedNowMs } from './trustedClock';

export const ATTEMPT_LOG_RETENTION_DAYS = 90;
export const ATTEMPT_LOG_HARD_CAP = 15_000;
export const ATTEMPT_LOG_PRUNE_TARGET = 10_000;
const MONTHLY_ROLLUPS_STORAGE_KEY = 'yubao-attempt-monthly-rollups-v1';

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
