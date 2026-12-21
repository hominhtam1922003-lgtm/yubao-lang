/**
 * Lớp Kiểm Định Định Dạng & Toàn Vẹn Dữ Liệu Phía Client (`securityGuard.ts`):
 * - `safeJsonParse`: phân tích JSON an toàn, tự động loại bỏ `__proto__`, `constructor`, `prototype` (chống Prototype Pollution).
 * - `computeIntegrityDigest` / `wrapSignedStore` / `unwrapSignedStore` / `signBackupEnvelope`:
 *   mã kiểm tra toàn vẹn (integrity checksum FNV-1a phía client) nhằm phát hiện file hỏng hoặc sửa tay vô ý trên
 *   điểm Thi thử (`yubao-mock-best-v1`) và gói sao lưu JSON (KHÔNG phải chữ ký mật mã chống giả mạo trước kẻ đọc mã nguồn F12,
 *   và KHÔNG bao phủ Ngọc/XP trong IndexedDB — bảo vệ chống gian lận thật cần xác thực phía server có khóa bí mật riêng).
 * - `validateAndSanitizeBackup`: kiểm định file sao lưu JSON (trần 512 KB = 524.288 ký tự khớp `string.size()` trong `firestore.rules`,
 *   kẹp biên chỉ số XP/Ngọc/Streak, lọc XSS tên hiển thị, khóa đường dẫn audio nội bộ).
 * - `isSafeInternalAssetPath`: chặn path traversal (`..`) và chặn URL ngoài / `javascript:` trong thẻ media.
 */
import type { LangCloudBackup } from './authService';
import type { MonthlyAttemptRollup } from './attemptLogCompactor';
import type { AgeBand, CurrencyLedger, CurriculumTrack, SettingsFieldKey, WeaknessProfileRecord, WeaknessStatus } from './db';
import { isValidFsrsWeightVector } from './fsrsOptimizer';
import { MAX_SESSION_LIMIT_MINUTES, MIN_SESSION_LIMIT_MINUTES, normalizeAgeBand } from './ageBandPolicy';
import {
  sortAndCapLangMistakes,
  type DailyQuestCloudSnapshot,
  type DailyQuestDayProgress,
  type DailyQuestId,
} from './langProgressStore';
import { sortAndCapZhMistakes, type DuoCloudSnapshot } from './mistakeBank';
import type { PyramidCloudSnapshot, PyramidTier } from './pyramidCurriculumEngine';
import type { LangBrainState, YubaoBrainStore } from './yubaoBrain';

/** 512 KB tính theo ký tự (524.288 ký tự) — khớp trực tiếp `request.resource.data.json.size() <= 524288` trong `firestore.rules`. */
export const MAX_BACKUP_BYTES = 512 * 1024;
/** Trần an toàn tính theo byte UTF-8 (dưới giới hạn cứng 1 MiB = 1.048.576 byte của 1 document Firestore). */
export const MAX_FIRESTORE_DOC_UTF8_BYTES = 950_000;
/**
 * Trần số dư hợp lệ cho người học dài hạn (DT2-059):
 * Đủ rộng để KHÔNG cắt số dư thật (vd 600.000 XP / 60.000 Ngọc), nhưng vẫn chặn tuyệt đối số dư vô lý (10^9).
 */
export const MAX_VALID_XP = 5_000_000;
export const MAX_VALID_GEMS = 500_000;
export const MAX_VALID_WEEKLY_XP = 100_000;
export const MAX_VALID_DAILY_XP = 20_000;
export const MAX_VALID_TOTAL_REVIEWS = 5_000_000;
const INTEGRITY_CHECKSUM_SALT = 'yb-lang-v3-seal-2026';

export function getUtf8ByteLength(input: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(input).length;
  }
  return input.length;
}

/**
 * Tính mã kiểm tra toàn vẹn (integrity checksum) phía client bằng FNV-1a kép.
 * Lưu ý bảo mật (DT2-072): salt nằm trong mã nguồn client nên chỉ dùng để phát hiện dữ liệu hỏng / sửa tay vô ý,
 * KHÔNG thay thế HMAC phía server cho mục đích chống gian lận.
 */
export function computeIntegrityDigest(input: string): string {
  const s = `${INTEGRITY_CHECKSUM_SALT}|${input}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(36)}-${(h2 >>> 0).toString(36)}`;
}

export function stripDangerousKeys<T>(val: T): T {
  if (val instanceof Date) {
    return new Date(val.getTime()) as unknown as T;
  }
  if (Array.isArray(val)) {
    return val.map((item) => stripDangerousKeys(item)) as unknown as T;
  }
  if (val && typeof val === 'object') {
    const clean: Record<string, unknown> = Object.create(null);
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      clean[k] = stripDangerousKeys(v);
    }
    return { ...clean } as T;
  }
  return val;
}

export function safeJsonParse<T>(raw: string, maxChars = MAX_BACKUP_BYTES): T | null {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > maxChars) return null;
  try {
    const parsed = JSON.parse(raw) as T;
    if (
      !raw.includes('__proto__') &&
      !raw.includes('"constructor"') &&
      !raw.includes('"prototype"')
    ) {
      return parsed;
    }
    return stripDangerousKeys(parsed);
  } catch {
    return null;
  }
}

export function wrapSignedStore<T>(namespace: string, data: T): string {
  const body = JSON.stringify(data);
  const sig = computeIntegrityDigest(`${namespace}:${body}`);
  return JSON.stringify({ d: data, s: sig });
}

export function unwrapSignedStore<T>(namespace: string, raw: string | null): { ok: boolean; tampered: boolean; data: T | null } {
  if (!raw) return { ok: false, tampered: false, data: null };
  const parsed = safeJsonParse<{ d?: T; s?: string }>(raw, 65_536);
  if (!parsed || typeof parsed !== 'object') return { ok: false, tampered: true, data: null };
  if (typeof parsed.s === 'string' && 'd' in parsed) {
    const expected = computeIntegrityDigest(`${namespace}:${JSON.stringify(parsed.d)}`);
    if (parsed.s !== expected) {
      return { ok: false, tampered: true, data: null };
    }
    return { ok: true, tampered: false, data: parsed.d as T };
  }
  // Dữ liệu cũ chưa có mã kiểm tra toàn vẹn hoặc bị sửa trần không khớp checksum -> báo không hợp lệ
  return { ok: false, tampered: true, data: null };
}

export function isSafeInternalAssetPath(relPath: string): boolean {
  if (typeof relPath !== 'string') return false;
  const trimmed = relPath.trim();
  if (!trimmed || trimmed.length > 600) return false;
  if (trimmed.includes('..') || trimmed.includes('\\') || /^(https?:|javascript:|data:|vbscript:|file:)/i.test(trimmed)) {
    return false;
  }
  if (/^\/?api\/tts\?lang=(zh|en|ja)&text=[a-zA-Z0-9%._~+\-!'()*]+$/.test(trimmed)) {
    return true;
  }
  return /^\/?(audio|strokes|content|icons)\/[a-zA-Z0-9._\-\/%]+$/.test(trimmed);
}

export function sanitizeLearnerName(raw: unknown): string {
  const clean = String(raw ?? 'Bạn mới')
    .replace(/[<>"'`\\]/g, '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 40);
  return clean || 'Bạn mới';
}

function clampInt(val: unknown, min: number, max: number, fallback = 0): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function clampIntTracked(
  val: unknown,
  min: number,
  max: number,
  fallback: number,
  fieldName: string,
  clampedFields: string[],
): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  const rounded = Math.round(n);
  if (rounded > max || rounded < min) {
    clampedFields.push(fieldName);
  }
  return Math.max(min, Math.min(max, rounded));
}

export function signBackupEnvelope(backup: LangCloudBackup): LangCloudBackup & { integrity: string } {
  const clean = stripDangerousKeys(backup);
  const integrity = computeIntegrityDigest(JSON.stringify(clean));
  return { ...clean, integrity };
}

function sanitizeCounterMap(
  raw: unknown,
  maxVal: number,
  fieldName?: string,
  clampedFields?: string[],
): Record<string, number> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: Record<string, number> = {};
  let count = 0;
  let clampedHere = false;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (count >= 64) break;
    const cleanKey = String(k).slice(0, 80);
    const n = Number(v);
    if (!cleanKey || !Number.isFinite(n) || n < 0) continue;
    const rounded = Math.round(n);
    if (rounded > maxVal) clampedHere = true;
    out[cleanKey] = Math.min(maxVal, rounded);
    count += 1;
  }
  if (clampedHere && fieldName && clampedFields) {
    clampedFields.push(fieldName);
  }
  return count > 0 ? out : undefined;
}

function sanitizeLedger(
  raw: unknown,
  maxVal: number,
  fieldName?: string,
  clampedFields?: string[],
): CurrencyLedger | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const r = raw as Partial<CurrencyLedger>;
  const initial = fieldName && clampedFields
    ? clampIntTracked(r.initial, 0, maxVal, 0, `${fieldName}.initial`, clampedFields)
    : clampInt(r.initial, 0, maxVal, 0);
  const earned = sanitizeCounterMap(r.earned, maxVal, fieldName ? `${fieldName}.earned` : undefined, clampedFields) ?? {};
  const spent = sanitizeCounterMap(r.spent, maxVal, fieldName ? `${fieldName}.spent` : undefined, clampedFields) ?? {};
  return { initial, earned, spent };
}

const VALID_DAILY_QUEST_IDS = new Set<DailyQuestId>(['xp', 'lesson', 'mastery']);

function sanitizeDailyQuests(raw: unknown): DailyQuestCloudSnapshot | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const r = raw as Partial<DailyQuestCloudSnapshot>;
  const cleanIds = (arr: unknown): DailyQuestId[] => {
    if (!Array.isArray(arr)) return [];
    return Array.from(
      new Set(arr.filter((x): x is DailyQuestId => typeof x === 'string' && VALID_DAILY_QUEST_IDS.has(x as DailyQuestId))),
    );
  };
  const claimedByDate: Record<string, DailyQuestId[]> = {};
  if (r.claimedByDate && typeof r.claimedByDate === 'object' && !Array.isArray(r.claimedByDate)) {
    for (const [d, ids] of Object.entries(r.claimedByDate).slice(-14)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) continue;
      const list = cleanIds(ids);
      if (list.length > 0) claimedByDate[d] = list;
    }
  }
  const progressByDate: Record<string, DailyQuestDayProgress> = {};
  if (r.progressByDate && typeof r.progressByDate === 'object' && !Array.isArray(r.progressByDate)) {
    for (const [d, p] of Object.entries(r.progressByDate).slice(-14)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !p || typeof p !== 'object') continue;
      progressByDate[d] = {
        lessonsDone: clampInt((p as DailyQuestDayProgress).lessonsDone, 0, 100, 0),
        highAccCount: clampInt((p as DailyQuestDayProgress).highAccCount, 0, 100, 0),
        symbolsPracticed: clampInt((p as DailyQuestDayProgress).symbolsPracticed, 0, 500, 0),
      };
    }
  }
  const date = typeof r.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : '';
  return {
    date,
    lessonsDone: clampInt(r.lessonsDone, 0, 100, 0),
    highAccCount: clampInt(r.highAccCount, 0, 100, 0),
    symbolsPracticed: clampInt(r.symbolsPracticed, 0, 500, 0),
    claimedIds: cleanIds(r.claimedIds),
    claimedByDate: Object.keys(claimedByDate).length > 0 ? claimedByDate : undefined,
    progressByDate: Object.keys(progressByDate).length > 0 ? progressByDate : undefined,
  };
}

function sanitizePyramidState(raw: unknown): PyramidCloudSnapshot | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const src = raw as Partial<PyramidCloudSnapshot>;
  const masteredWords = Array.isArray(src.masteredWords)
    ? Array.from(new Set(src.masteredWords.filter((s): s is string => typeof s === 'string' && s.trim().length > 0 && s.length <= 16))).slice(0, 6000)
    : [];
  const verifiedChars = Array.isArray(src.verifiedChars)
    ? Array.from(new Set(src.verifiedChars.filter((s): s is string => typeof s === 'string' && s.trim().length === 1))).slice(0, 2000)
    : [];
  const unlockedTiers: PyramidTier[] = [1];
  if (Array.isArray(src.unlockedTiers)) {
    for (const n of src.unlockedTiers) {
      if ((n === 2 || n === 3 || n === 4) && !unlockedTiers.includes(n)) unlockedTiers.push(n);
    }
  }
  unlockedTiers.sort();
  return { masteredWords, verifiedChars, unlockedTiers };
}

function sanitizeTenBandDoneUnits(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return Array.from(new Set(raw.filter((s): s is string => typeof s === 'string' && /^b([1-9]|10):u\d{1,4}$/.test(s)))).slice(0, 3000);
}

function sanitizeBrainState(raw: unknown): YubaoBrainStore | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const src = raw as Partial<YubaoBrainStore>;
  const sanitizeOne = (entry: Partial<LangBrainState> | undefined): LangBrainState => {
    const attempts = clampInt(entry?.attempts, 0, 1_000_000, 0);
    const correct = Math.min(attempts, clampInt(entry?.correct, 0, 1_000_000, 0));
    const streakCorrect = Math.min(attempts, clampInt(entry?.streakCorrect, 0, 200, 0));
    const streakMiss = streakCorrect > 0 ? 0 : Math.min(attempts, clampInt(entry?.streakMiss, 0, 100, 0));
    const clampTheta = (v: unknown) => {
      const n = Number(v);
      return Number.isFinite(n) ? Number(Math.max(-2.5, Math.min(2.5, n)).toFixed(4)) : 0;
    };
    return {
      theta: {
        listen: clampTheta(entry?.theta?.listen),
        read: clampTheta(entry?.theta?.read),
        write: clampTheta(entry?.theta?.write),
        speak: clampTheta(entry?.theta?.speak),
      },
      attempts,
      correct,
      streakCorrect,
      streakMiss,
      selfConfirmedSpeakCount: clampInt(entry?.selfConfirmedSpeakCount, 0, 1_000_000, 0),
      verifiedSpeakAttempts: Math.min(attempts, clampInt(entry?.verifiedSpeakAttempts, 0, 1_000_000, 0)),
      updatedAt:
        typeof entry?.updatedAt === 'string' && Number.isFinite(Date.parse(entry.updatedAt))
          ? entry.updatedAt.slice(0, 40)
          : new Date().toISOString(),
    };
  };
  return {
    zh: sanitizeOne(src.zh),
    en: sanitizeOne(src.en),
    ja: sanitizeOne(src.ja),
  };
}

const VALID_WEAKNESS_STATUSES = new Set<WeaknessStatus>(['new', 'persistent', 'improving', 'resolved']);

function sanitizeWeaknessProfiles(raw: unknown): WeaknessProfileRecord[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: WeaknessProfileRecord[] = [];
  for (const item of raw.slice(0, 60)) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Partial<WeaknessProfileRecord>;
    if (typeof r.diagCode !== 'string' || !r.diagCode.trim()) continue;
    const lang = r.lang === 'zh' || r.lang === 'en' || r.lang === 'ja' ? r.lang : null;
    if (!lang) continue;
    const status: WeaknessStatus = VALID_WEAKNESS_STATUSES.has(r.status as WeaknessStatus) ? (r.status as WeaknessStatus) : 'new';
    const totalAttempts = clampInt(r.totalAttempts, 0, 1_000_000, 0);
    const totalWrong = Math.min(totalAttempts, clampInt(r.totalWrong, 0, 1_000_000, 0));
    const wrongSessionIds = Array.isArray(r.wrongSessionIds)
      ? Array.from(new Set(r.wrongSessionIds.map((x) => String(x).slice(0, 64)).filter(Boolean))).slice(-20)
      : [];
    const recentAttemptsWindow = Array.isArray(r.recentAttemptsWindow)
      ? r.recentAttemptsWindow
          .slice(-10)
          .filter((w) => w && typeof w === 'object')
          .map((w) => ({
            ts: clampInt((w as { ts?: unknown }).ts, 0, Number.MAX_SAFE_INTEGER, 0),
            sessionId: String((w as { sessionId?: unknown }).sessionId ?? '').slice(0, 64),
            ok: Boolean((w as { ok?: unknown }).ok),
          }))
      : [];
    const nowIso = new Date().toISOString();
    out.push({
      key: typeof r.key === 'string' && r.key.trim() ? r.key.slice(0, 140) : `guest::${r.diagCode.slice(0, 80)}`,
      scope: typeof r.scope === 'string' && r.scope.trim() ? r.scope.slice(0, 64) : 'guest',
      lang,
      diagCode: r.diagCode.trim().slice(0, 80),
      status,
      totalAttempts,
      totalWrong,
      wrongSessionIds,
      cleanSessionStreak: clampInt(r.cleanSessionStreak, 0, 1000, 0),
      recentAttemptsWindow,
      firstSeenAt: typeof r.firstSeenAt === 'string' && Number.isFinite(Date.parse(r.firstSeenAt)) ? r.firstSeenAt.slice(0, 40) : nowIso,
      lastSeenAt: typeof r.lastSeenAt === 'string' && Number.isFinite(Date.parse(r.lastSeenAt)) ? r.lastSeenAt.slice(0, 40) : nowIso,
      ...(typeof r.resolvedAt === 'string' && Number.isFinite(Date.parse(r.resolvedAt)) ? { resolvedAt: r.resolvedAt.slice(0, 40) } : {}),
    });
  }
  return out.length > 0 ? out : undefined;
}

function sanitizeMonthlyAttemptRollups(raw: unknown): MonthlyAttemptRollup[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: MonthlyAttemptRollup[] = [];
  for (const item of raw.slice(0, 240)) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Partial<MonthlyAttemptRollup>;
    if (typeof r.monthKey !== 'string' || !/^\d{4}-\d{2}$/.test(r.monthKey)) continue;
    if (typeof r.diagCode !== 'string' || !r.diagCode.trim()) continue;
    const lang = r.lang === 'zh' || r.lang === 'en' || r.lang === 'ja' ? r.lang : null;
    if (!lang) continue;
    const diagCode = r.diagCode.trim().slice(0, 80);
    const attempts = clampInt(r.attempts, 0, 10_000_000, 0);
    const wrong = Math.min(attempts, clampInt(r.wrong, 0, 10_000_000, 0));
    out.push({
      key: `rollup:${r.monthKey}:${lang}:${diagCode}`,
      monthKey: r.monthKey,
      lang,
      diagCode,
      attempts,
      wrong,
      untaughtCount: clampInt(r.untaughtCount, 0, 10_000_000, 0),
      updatedAt:
        typeof r.updatedAt === 'string' && Number.isFinite(Date.parse(r.updatedAt))
          ? r.updatedAt.slice(0, 40)
          : new Date().toISOString(),
    });
  }
  return out.length > 0 ? out : undefined;
}

function emptyDuoSnapshot(): DuoCloudSnapshot {
  return {
    mistakes: [],
    matchBest: { bestScore: 0, bestPairs: 0, totalRuns: 0, updatedAt: '' },
    completedUnitIds: [],
    completedNodeKeys: [],
    legendaryUnitKeys: [],
    masteredHanzi: [],
    completedRadicals: [],
    claimedChests: [],
  };
}

export type BackupValidationErrorCode =
  | 'empty'
  | 'payload-too-large'
  | 'prototype-pollution'
  | 'schema-version-unsupported'
  | 'invalid-format'
  | 'invalid-integrity'
  | 'missing-integrity';

/**
 * Kiểm định và làm sạch toàn bộ file sao lưu JSON nhập từ người dùng hoặc từ Firestore:
 * - Chặn vượt trần 512 KB (524.288 ký tự, khớp `json.size()` trong `firestore.rules`), chặn Prototype Pollution (`__proto__`),
 *   từ chối rõ phiên bản schema mới hơn (`version > 2`) để bản app cũ không ghi đè cloud (DT2-058),
 *   ghi nhận danh sách `coercedFields` khi trường lạ phải ép mặc định, và giữ nguyên `updatedAt` gốc thay vì dập giờ hiện tại.
 * - Mã `integrity` là checksum toàn vẹn phía client (phát hiện file hỏng / sửa tay vô ý, KHÔNG phải chữ ký mật mã chống giả mạo).
 */
export function validateAndSanitizeBackup(
  rawText: string,
  requireIntegrityChecksum = false,
): {
  ok: boolean;
  code?: BackupValidationErrorCode;
  error?: string;
  warning?: string;
  coercedFields?: string[];
  /** Danh sách trường số dư vượt ngưỡng hợp lệ và đã bị cắt kẹp biên (DT2-059). */
  clampedFields?: string[];
  /** Cờ "bản đọc bị cắt" — đường đồng bộ cloud PHẢI từ chối ghi ngược giá trị đã cắt lên đám mây (DT2-059). */
  wasClamped?: boolean;
  integrityStatus?: 'valid' | 'missing' | 'invalid';
  /** Khi nhập/đồng bộ bản sao lưu schema thế hệ cũ (vd v1 -> v2), ghi rõ nguồn để kiểm chứng migration (YL-082). */
  migratedFromVersion?: number;
  backup?: LangCloudBackup;
} {
  if (typeof rawText !== 'string' || rawText.length === 0) {
    return {
      ok: false,
      code: 'empty',
      error: 'Tệp sao lưu đang trống, chưa có dữ liệu học bên trong. Bạn hãy chọn lại tệp sao lưu khác nhé.',
      integrityStatus: 'invalid',
    };
  }
  if (rawText.length > MAX_BACKUP_BYTES) {
    return {
      ok: false,
      code: 'payload-too-large',
      error:
        'Tệp sao lưu hơi lớn (tối đa 512 KB). Dữ liệu đang học trên máy vẫn an toàn — bạn kiểm tra lại xem đã chọn đúng tệp sao lưu chưa nhé.',
      integrityStatus: 'invalid',
    };
  }
  if (/"(__proto__|constructor|prototype)"\s*:/i.test(rawText)) {
    return {
      ok: false,
      code: 'prototype-pollution',
      error:
        'Tệp này có nội dung lạ nên ứng dụng không mở để giữ an toàn cho máy. Dữ liệu đang học vẫn còn nguyên — bạn hãy chọn tệp sao lưu chính chủ của Yubao Lang nhé.',
      integrityStatus: 'invalid',
    };
  }

  const parsed = safeJsonParse<LangCloudBackup & { version?: number; integrity?: string }>(rawText, MAX_BACKUP_BYTES);
  if (!parsed || typeof parsed !== 'object') {
    return {
      ok: false,
      code: 'invalid-format',
      error:
        'Tệp này chưa đúng định dạng sao lưu của Yubao Lang. Dữ liệu trên máy vẫn an toàn — bạn chọn lại tệp sao lưu đã xuất từ ứng dụng nhé.',
      integrityStatus: 'invalid',
    };
  }
  const rawVersion: unknown = parsed.version;
  if (typeof rawVersion === 'number' && rawVersion > 2) {
    return {
      ok: false,
      code: 'schema-version-unsupported',
      error: `Tệp sao lưu này được tạo từ phiên bản ứng dụng mới hơn (v${rawVersion}). Dữ liệu trên máy vẫn an toàn — bạn hãy cập nhật ứng dụng rồi nhập lại nhé.`,
      integrityStatus: 'invalid',
    };
  }
  const sourceVersion = rawVersion === 1 ? 1 : rawVersion === 2 ? 2 : null;
  if (sourceVersion === null || !parsed.progress || !parsed.settings) {
    return {
      ok: false,
      code: 'invalid-format',
      error:
        'Tệp này chưa đúng định dạng sao lưu của Yubao Lang. Dữ liệu trên máy vẫn an toàn — bạn chọn lại tệp sao lưu đã xuất từ ứng dụng nhé.',
      integrityStatus: 'invalid',
    };
  }
  const migratedFromVersion = sourceVersion < 2 ? sourceVersion : undefined;

  let integrityStatus: 'valid' | 'missing' | 'invalid' = 'missing';
  let warning: string | undefined;
  if (typeof parsed.integrity === 'string' && parsed.integrity.length > 0) {
    const { integrity, ...withoutSig } = parsed;
    const expected = computeIntegrityDigest(JSON.stringify(withoutSig));
    if (integrity !== expected) {
      return {
        ok: false,
        code: 'invalid-integrity',
        error:
          'Tệp sao lưu có dấu hiệu bị hỏng hoặc đã chỉnh sửa (mã kiểm tra toàn vẹn không khớp). Dữ liệu đang học trên máy vẫn an toàn — bạn chọn lại tệp sao lưu khác nhé.',
        integrityStatus: 'invalid',
      };
    }
    integrityStatus = 'valid';
  } else if (requireIntegrityChecksum) {
    return {
      ok: false,
      code: 'missing-integrity',
      error:
        'Tệp sao lưu này thiếu mã kiểm tra toàn vẹn nên ứng dụng tạm không nhập vào để bảo vệ tiến độ đang học. Bạn hãy chọn tệp vừa xuất gần đây nhất nhé.',
      integrityStatus: 'missing',
    };
  } else {
    warning =
      'Bản sao lưu này thuộc định dạng cũ nên chưa có mã kiểm tra toàn vẹn. Ứng dụng đã kiểm tra an toàn và giữ nguyên tiến độ học cho bạn.';
  }

  const p = parsed.progress;
  const s = parsed.settings;
  const coercedFields: string[] = [];

  const allowedGoals = [5, 10, 15, 20, 30, 45, 60] as const;
  const goalKnown = allowedGoals.includes(s.dailyGoalMinutes);
  if (s.dailyGoalMinutes !== undefined && !goalKnown) coercedFields.push('dailyGoalMinutes');
  const goal = goalKnown ? s.dailyGoalMinutes : 10;

  const langKnown = s.activeLang === 'zh' || s.activeLang === 'en' || s.activeLang === 'ja';
  if (s.activeLang !== undefined && !langKnown) coercedFields.push('activeLang');
  const activeLang = s.activeLang === 'en' || s.activeLang === 'ja' ? s.activeLang : 'zh';

  const trackKnown = s.track === 'co-ban' || s.track === 'bct' || s.track === 'nang-cao';
  if (s.track !== undefined && !trackKnown) coercedFields.push('track');
  const track = s.track === 'bct' || s.track === 'nang-cao' ? s.track : 'co-ban';

  const themeKnown = s.theme === 'light' || s.theme === 'dark';
  if (s.theme !== undefined && !themeKnown) coercedFields.push('theme');
  const theme = s.theme === 'dark' ? 'dark' : 'light';

  const pinyinKnown = s.pinyinMode === 'all' || s.pinyinMode === 'new' || s.pinyinMode === 'off';
  if (s.pinyinMode !== undefined && !pinyinKnown) coercedFields.push('pinyinMode');
  const pinyinMode = s.pinyinMode === 'new' || s.pinyinMode === 'off' ? s.pinyinMode : 'all';

  // Band tuổi (DT2-001): hồ sơ cũ không có trường này vẫn hợp lệ (không đưa vào coercedFields);
  // giá trị lạ không nhận diện được mới ghi nhận chuẩn hóa về mặc định an toàn.
  let safeAgeBand: AgeBand | undefined = undefined;
  if (s.ageBand !== undefined) {
    const normalized = normalizeAgeBand(s.ageBand);
    if (normalized) {
      safeAgeBand = normalized;
    } else {
      coercedFields.push('ageBand');
      safeAgeBand = undefined;
    }
  }
  const safeSessionLimitMinutes =
    typeof s.sessionLimitMinutes === 'number' &&
    Number.isFinite(s.sessionLimitMinutes) &&
    s.sessionLimitMinutes >= MIN_SESSION_LIMIT_MINUTES
      ? clampInt(s.sessionLimitMinutes, MIN_SESSION_LIMIT_MINUTES, MAX_SESSION_LIMIT_MINUTES, 15)
      : undefined;
  const safeLockedTracks: CurriculumTrack[] | undefined = Array.isArray(s.lockedTracks)
    ? Array.from(
        new Set(
          s.lockedTracks.filter((t): t is CurriculumTrack => t === 'bct' || t === 'nang-cao'),
        ),
      )
    : undefined;
  const safeVoiceCloudAllowed =
    typeof s.voiceCloudAllowed === 'boolean' ? s.voiceCloudAllowed : undefined;
  const safePrivacyPolicyVersion =
    typeof s.privacyPolicyVersion === 'string' && s.privacyPolicyVersion.trim().length > 0
      ? s.privacyPolicyVersion.trim().slice(0, 32)
      : undefined;
  const safePrivacyConsentAt =
    typeof s.privacyConsentAt === 'string' && Number.isFinite(Date.parse(s.privacyConsentAt))
      ? s.privacyConsentAt.slice(0, 40)
      : undefined;
  // Khoá cứng fail-closed cho YL-146 / D-02: chỉ người lớn (`ageBand === 'adult'`) mới được phép giữ `true`!
  const safeAnonymousContentTelemetryOptIn =
    typeof s.anonymousContentTelemetryOptIn === 'boolean'
      ? safeAgeBand === 'adult' && s.anonymousContentTelemetryOptIn === true
      : undefined;
  const safeCustomFsrsWeights = isValidFsrsWeightVector(s.customFsrsWeights)
    ? s.customFsrsWeights.map((v) => Number(v.toFixed(4)))
    : undefined;
  const rawCal = s.fsrsCalibrationReport;
  const safeFsrsCalibrationReport =
    rawCal &&
    typeof rawCal === 'object' &&
    typeof rawCal.trainedAt === 'string' &&
    Number.isFinite(Date.parse(rawCal.trainedAt)) &&
    typeof rawCal.version === 'number' &&
    Number.isFinite(rawCal.version)
      ? {
          trainedAt: rawCal.trainedAt.slice(0, 40),
          version: clampInt(rawCal.version, 0, 10_000, 0),
          accepted: Boolean(rawCal.accepted),
          sampleCount: clampInt(rawCal.sampleCount, 0, 5_000_000, 0),
          logLossDefault: Number(Math.max(0, Math.min(20, Number(rawCal.logLossDefault) || 0)).toFixed(5)),
          logLossOptimized: Number(Math.max(0, Math.min(20, Number(rawCal.logLossOptimized) || 0)).toFixed(5)),
          rmseDefault: Number(Math.max(0, Math.min(5, Number(rawCal.rmseDefault) || 0)).toFixed(5)),
          rmseOptimized: Number(Math.max(0, Math.min(5, Number(rawCal.rmseOptimized) || 0)).toFixed(5)),
          predictedRetention: Number(Math.max(0, Math.min(1, Number(rawCal.predictedRetention) || 0)).toFixed(4)),
          observedRetention: Number(Math.max(0, Math.min(1, Number(rawCal.observedRetention) || 0)).toFixed(4)),
        }
      : undefined;

  const sanitizeUnitCompletedAt = (raw: unknown): Record<string, string> | undefined => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
    const out: Record<string, string> = {};
    let count = 0;
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      if (count >= 400) break;
      const cleanKey = String(k).trim().slice(0, 64);
      if (!cleanKey || typeof v !== 'string' || !Number.isFinite(Date.parse(v))) continue;
      out[cleanKey] = v.slice(0, 40);
      count += 1;
    }
    return count > 0 ? out : undefined;
  };
  const sanitizeRetentionCheckDone = (
    raw: unknown,
  ): Record<string, { checkedAt: string; correct: number; total: number }> | undefined => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
    const out: Record<string, { checkedAt: string; correct: number; total: number }> = {};
    let count = 0;
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      if (count >= 400) break;
      const cleanKey = String(k).trim().slice(0, 64);
      if (!cleanKey || !v || typeof v !== 'object') continue;
      const rec = v as { checkedAt?: unknown; correct?: unknown; total?: unknown };
      if (typeof rec.checkedAt !== 'string' || !Number.isFinite(Date.parse(rec.checkedAt))) continue;
      const total = clampInt(rec.total, 0, 100, 0);
      const correct = Math.min(total, clampInt(rec.correct, 0, 100, 0));
      out[cleanKey] = { checkedAt: rec.checkedAt.slice(0, 40), correct, total };
      count += 1;
    }
    return count > 0 ? out : undefined;
  };

  if (!parsed.duoState || typeof parsed.duoState !== 'object') {
    coercedFields.push('duoState');
  }

  if (coercedFields.length > 0) {
    const cWarn =
      'Một vài cài đặt trong tệp sao lưu chưa khớp nên ứng dụng đã tự điều chỉnh cho phù hợp với bản hiện tại.';
    warning = warning ? `${warning} ${cWarn}` : cWarn;
  }

  const safeFieldUpdatedAt: Partial<Record<SettingsFieldKey, string>> | undefined =
    s.fieldUpdatedAt && typeof s.fieldUpdatedAt === 'object'
      ? Object.fromEntries(
          Object.entries(s.fieldUpdatedAt)
            .filter(([, v]) => typeof v === 'string' && v.length <= 40)
            .slice(0, 20),
        )
      : undefined;

  const reviveCardDate = (raw: unknown): Date | undefined => {
    if (raw instanceof Date && Number.isFinite(raw.getTime())) return new Date(raw.getTime());
    if (typeof raw === 'string' || typeof raw === 'number') {
      const d = new Date(raw);
      if (Number.isFinite(d.getTime())) return d;
    }
    return undefined;
  };

  const safeCards = Array.isArray(parsed.cards)
    ? parsed.cards
        .slice(0, 5000)
        .filter((c) => c && typeof c.key === 'string' && typeof c.hanzi === 'string')
        .map((c) => {
          const rawCard = c.card && typeof c.card === 'object' ? c.card : undefined;
          const due = reviveCardDate(rawCard?.due);
          const lastReview = reviveCardDate(rawCard?.last_review);
          return {
            ...c,
            ...(rawCard
              ? {
                  card: {
                    ...rawCard,
                    ...(due ? { due } : {}),
                    ...(lastReview ? { last_review: lastReview } : {}),
                  },
                }
              : {}),
            hanzi: String(c.hanzi).slice(0, 120),
            pinyin: String(c.pinyin ?? '').slice(0, 180),
            meaningVi: String(c.meaningVi ?? '').slice(0, 220),
            audio: c.audio && isSafeInternalAssetPath(c.audio) ? c.audio : undefined,
            tags: Array.isArray(c.tags) ? c.tags.slice(0, 10).map((t) => String(t).slice(0, 40)) : [],
            ...(typeof c.freeProductionPassedCount === 'number' && Number.isFinite(c.freeProductionPassedCount)
              ? { freeProductionPassedCount: clampInt(c.freeProductionPassedCount, 0, 10_000, 0) }
              : {}),
          };
        })
    : [];

  const fallbackTs = typeof parsed.exportedAt === 'string' ? parsed.exportedAt.slice(0, 40) : new Date().toISOString();
  const clampedFields: string[] = [];

  const sanitized: LangCloudBackup = {
    version: 2,
    exportedAt: fallbackTs,
    progress: {
      id: 'main',
      xp: clampIntTracked(p.xp, 0, MAX_VALID_XP, 0, 'xp', clampedFields),
      weeklyXp: clampIntTracked(p.weeklyXp, 0, MAX_VALID_WEEKLY_XP, 0, 'weeklyXp', clampedFields),
      weeklyResetKey: typeof p.weeklyResetKey === 'string' ? p.weeklyResetKey.slice(0, 20) : '',
      gems: clampIntTracked(p.gems, 0, MAX_VALID_GEMS, 50, 'gems', clampedFields),
      streak: clampInt(p.streak, 0, 3650, 0),
      bestStreak: clampInt(p.bestStreak, 0, 3650, 0),
      freezesLeft: clampInt(p.freezesLeft, 0, 2, 1),
      dailyXp: clampIntTracked(p.dailyXp, 0, MAX_VALID_DAILY_XP, 0, 'dailyXp', clampedFields),
      dailyXpDate: typeof p.dailyXpDate === 'string' ? p.dailyXpDate.slice(0, 20) : '',
      activeDates: Array.isArray(p.activeDates) ? p.activeDates.slice(-400).map((d) => String(d).slice(0, 12)) : [],
      frozenDates: Array.isArray(p.frozenDates) ? p.frozenDates.slice(-100).map((d) => String(d).slice(0, 12)) : [],
      completedLessons: Array.isArray(p.completedLessons) ? p.completedLessons.slice(0, 1000).map((x) => String(x).slice(0, 40)) : [],
      totalReviews: clampIntTracked(p.totalReviews, 0, MAX_VALID_TOTAL_REVIEWS, 0, 'totalReviews', clampedFields),
      updatedAt: typeof p.updatedAt === 'string' && p.updatedAt.length > 0 ? p.updatedAt.slice(0, 40) : fallbackTs,
      deviceId: typeof p.deviceId === 'string' ? p.deviceId.slice(0, 64) : undefined,
      xpByDevice: sanitizeCounterMap(p.xpByDevice, MAX_VALID_XP, 'xpByDevice', clampedFields),
      dailyXpByDevice: sanitizeCounterMap(p.dailyXpByDevice, MAX_VALID_DAILY_XP, 'dailyXpByDevice', clampedFields),
      weeklyXpByDevice: sanitizeCounterMap(p.weeklyXpByDevice, MAX_VALID_WEEKLY_XP, 'weeklyXpByDevice', clampedFields),
      totalReviewsByDevice: sanitizeCounterMap(p.totalReviewsByDevice, MAX_VALID_TOTAL_REVIEWS, 'totalReviewsByDevice', clampedFields),
      gemsLedger: sanitizeLedger(p.gemsLedger, MAX_VALID_GEMS, 'gemsLedger', clampedFields),
      gemsUpdatedAt: typeof p.gemsUpdatedAt === 'string' ? p.gemsUpdatedAt.slice(0, 40) : undefined,
      freezesLedger: sanitizeLedger(p.freezesLedger, 100),
      freezesUpdatedAt: typeof p.freezesUpdatedAt === 'string' ? p.freezesUpdatedAt.slice(0, 40) : undefined,
      dailyActivityDate: typeof p.dailyActivityDate === 'string' ? p.dailyActivityDate.slice(0, 20) : undefined,
      dailyActivityCounts: sanitizeCounterMap(p.dailyActivityCounts, 100),
      dailyActivityXpEarned: p.dailyActivityXpEarned !== undefined ? clampInt(p.dailyActivityXpEarned, 0, MAX_VALID_DAILY_XP, 0) : undefined,
      dailyActivityGemsEarned: p.dailyActivityGemsEarned !== undefined ? clampInt(p.dailyActivityGemsEarned, 0, 5_000, 0) : undefined,
      dailyReviewXpEarned: p.dailyReviewXpEarned !== undefined ? clampInt(p.dailyReviewXpEarned, 0, MAX_VALID_DAILY_XP, 0) : undefined,
      dailyRecoverHeartCount: p.dailyRecoverHeartCount !== undefined ? clampInt(p.dailyRecoverHeartCount, 0, 50, 0) : undefined,
      dailyExamRewardCount: p.dailyExamRewardCount !== undefined ? clampInt(p.dailyExamRewardCount, 0, 50, 0) : undefined,
      claimedOneTimeRewards: Array.isArray(p.claimedOneTimeRewards)
        ? p.claimedOneTimeRewards.slice(0, 100).map((x) => String(x).slice(0, 64))
        : undefined,
      purchasedPasses: Array.isArray(p.purchasedPasses)
        ? p.purchasedPasses.slice(0, 200).map((x) => String(x).slice(0, 64))
        : undefined,
      lastBoostShopDate: typeof p.lastBoostShopDate === 'string' ? p.lastBoostShopDate.slice(0, 20) : undefined,
      unitCompletedAt: sanitizeUnitCompletedAt(p.unitCompletedAt),
      retentionCheckDone: sanitizeRetentionCheckDone(p.retentionCheckDone),
      resetTombstoneAt:
        typeof p.resetTombstoneAt === 'string' && Number.isFinite(Date.parse(p.resetTombstoneAt))
          ? p.resetTombstoneAt.slice(0, 40)
          : undefined,
    },
    settings: {
      id: 'user',
      learnerName: sanitizeLearnerName(s.learnerName),
      activeLang,
      track,
      ...(safeAgeBand !== undefined ? { ageBand: safeAgeBand } : {}),
      ...(safeSessionLimitMinutes !== undefined ? { sessionLimitMinutes: safeSessionLimitMinutes } : {}),
      ...(safeLockedTracks !== undefined && safeLockedTracks.length > 0 ? { lockedTracks: safeLockedTracks } : {}),
      ...(safeVoiceCloudAllowed !== undefined ? { voiceCloudAllowed: safeVoiceCloudAllowed } : {}),
      ...(safePrivacyPolicyVersion !== undefined ? { privacyPolicyVersion: safePrivacyPolicyVersion } : {}),
      ...(safePrivacyConsentAt !== undefined ? { privacyConsentAt: safePrivacyConsentAt } : {}),
      ...(safeAnonymousContentTelemetryOptIn !== undefined
        ? { anonymousContentTelemetryOptIn: safeAnonymousContentTelemetryOptIn }
        : {}),
      ...(safeCustomFsrsWeights ? { customFsrsWeights: safeCustomFsrsWeights } : {}),
      ...(safeFsrsCalibrationReport ? { fsrsCalibrationReport: safeFsrsCalibrationReport } : {}),
      onboardingDone: Boolean(s.onboardingDone),
      onboardingVersion: typeof s.onboardingVersion === 'number' ? clampInt(s.onboardingVersion, 0, 99, 0) : undefined,
      reason: typeof s.reason === 'string' ? s.reason.slice(0, 40) : undefined,
      startingLevel: clampInt(s.startingLevel, 1, 5, 1),
      dailyGoalMinutes: goal,
      pinyinMode,
      theme,
      updatedAt: typeof s.updatedAt === 'string' && s.updatedAt.length > 0 ? s.updatedAt.slice(0, 40) : fallbackTs,
      fieldUpdatedAt: safeFieldUpdatedAt,
    },
    cards: safeCards,
    duoState:
      parsed.duoState && typeof parsed.duoState === 'object'
        ? {
            ...parsed.duoState,
            mistakes: Array.isArray(parsed.duoState.mistakes) ? sortAndCapZhMistakes(parsed.duoState.mistakes, 80) : [],
          }
        : emptyDuoSnapshot(),
    langState:
      parsed.langState && typeof parsed.langState === 'object'
        ? {
            ...(parsed.langState.en
              ? {
                  en: {
                    ...parsed.langState.en,
                    mistakes: Array.isArray(parsed.langState.en.mistakes)
                      ? sortAndCapLangMistakes(parsed.langState.en.mistakes, 60)
                      : [],
                  },
                }
              : {}),
            ...(parsed.langState.ja
              ? {
                  ja: {
                    ...parsed.langState.ja,
                    mistakes: Array.isArray(parsed.langState.ja.mistakes)
                      ? sortAndCapLangMistakes(parsed.langState.ja.mistakes, 60)
                      : [],
                  },
                }
              : {}),
          }
        : {},
    dailyQuests: sanitizeDailyQuests(parsed.dailyQuests),
    brainState: sanitizeBrainState(parsed.brainState),
    weaknessProfiles: sanitizeWeaknessProfiles(parsed.weaknessProfiles),
    monthlyAttemptRollups: sanitizeMonthlyAttemptRollups(parsed.monthlyAttemptRollups),
    ...(parsed.pyramidState ? { pyramidState: sanitizePyramidState(parsed.pyramidState) } : {}),
    ...(parsed.tenBandDoneUnits ? { tenBandDoneUnits: sanitizeTenBandDoneUnits(parsed.tenBandDoneUnits) } : {}),
  };

  const wasClamped = clampedFields.length > 0;
  if (wasClamped) {
    const clampWarn =
      'Một vài chỉ số trong bản sao lưu hơi bất thường nên ứng dụng đã tự điều chỉnh về mức an toàn và tạm không ghi ngược lên đám mây.';
    warning = warning ? `${warning} ${clampWarn}` : clampWarn;
  }

  return {
    ok: true,
    backup: sanitized,
    integrityStatus,
    migratedFromVersion,
    warning,
    coercedFields: coercedFields.length > 0 ? coercedFields : undefined,
    clampedFields: wasClamped ? clampedFields : undefined,
    wasClamped,
  };
}

const FORBIDDEN_CLOUD_PRIVACY_KEYS = new Set([
  'rawTypedAnswer',
  'typedAnswer',
  'attemptLog',
  'attemptLogs',
  'rawAttemptEvents',
  'promptPreview',
  'pcm',
  'pcmBuffer',
  'wavBlob',
  'audioBlob',
  'recordedAudio',
]);

/**
 * Kiểm định riêng tư payload `backup_v3` trước khi gửi lên Firestore (`D-02` & `YL-135` & `YL-156`):
 * đảm bảo 0 chuỗi đáp án gõ tự do nguyên văn, 0 mảng `attemptLog` thô, 0 dữ liệu âm thanh PCM/WAV.
 */
export function auditCloudBackupPrivacy(backup: LangCloudBackup | Record<string, unknown>): {
  ok: boolean;
  forbiddenKeysFound: string[];
} {
  const found: string[] = [];
  const walk = (node: unknown, pathPrefix: string, depth: number): void => {
    if (depth > 8 || node === null || node === undefined || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (let i = 0; i < Math.min(node.length, 200); i++) {
        walk(node[i], `${pathPrefix}[${i}]`, depth + 1);
      }
      return;
    }
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
      const nextPath = pathPrefix ? `${pathPrefix}.${k}` : k;
      if (FORBIDDEN_CLOUD_PRIVACY_KEYS.has(k)) {
        found.push(nextPath);
      }
      walk(v, nextPath, depth + 1);
    }
  };
  walk(backup, '', 0);
  return { ok: found.length === 0, forbiddenKeysFound: found };
}
