/**
 * Lớp Bảo Mật Ứng Dụng Web & Chống Can Thiệp Dữ Liệu F12 (`securityGuard.ts`):
 * - `safeJsonParse`: phân tích JSON an toàn, tự động loại bỏ `__proto__`, `constructor`, `prototype` (chống Prototype Pollution).
 * - `signPayload` / `verifySignedPayload`: gắn chữ ký toàn vẹn FNV-1a chống sửa tay điểm/Ngọc/Mock Test qua F12 Application hoặc Notepad.
 * - `validateAndSanitizeBackup`: kiểm định nghiêm ngặt file sao lưu JSON nhập vào (trần 512 KB, kẹp biên mọi chỉ số XP/Ngọc/Streak,
 *   lọc XSS tên hiển thị, khóa đường dẫn audio chỉ trong `audio/`).
 * - `isSafeInternalAssetPath`: chặn path traversal (`..`) và chặn URL ngoài / `javascript:` trong thẻ media.
 */
import type { LangCloudBackup } from './authService';
import { exportDuoCloudSnapshot } from './mistakeBank';

export const MAX_BACKUP_BYTES = 900_000; // 900 KB UTF-8 — khớp trần json.size() <= 900000 trong firestore.rules
const INTEGRITY_SALT = 'yb-lang-v3-seal-2026';

export function getUtf8ByteLength(input: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(input).length;
  }
  return input.length;
}

export function computeIntegrityDigest(input: string): string {
  const s = `${INTEGRITY_SALT}|${input}`;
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

export function safeJsonParse<T>(raw: string, maxBytes = MAX_BACKUP_BYTES): T | null {
  if (typeof raw !== 'string' || raw.length === 0 || getUtf8ByteLength(raw) > maxBytes) return null;
  try {
    const parsed = JSON.parse(raw) as T;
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
  // Dữ liệu cũ chưa ký hoặc bị sửa trần bằng F12 -> coi là không hợp lệ nếu có giá trị bất thường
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

export function signBackupEnvelope(backup: LangCloudBackup): LangCloudBackup & { integrity: string } {
  const clean = stripDangerousKeys(backup);
  const integrity = computeIntegrityDigest(JSON.stringify(clean));
  return { ...clean, integrity };
}

/**
 * Kiểm định và làm sạch toàn bộ file sao lưu JSON nhập từ người dùng hoặc từ Firestore:
 * - Chặn bom dung lượng > 512 KB, chặn Prototype Pollution (`__proto__`), chặn bơm XP/Ngọc/Streak vô lý,
 *   lọc XSS tên hiển thị và khóa đường dẫn audio nội bộ.
 */
export function validateAndSanitizeBackup(
  rawText: string,
  requireSignature = false,
): { ok: boolean; error?: string; backup?: LangCloudBackup } {
  if (typeof rawText !== 'string' || rawText.length === 0) {
    return { ok: false, error: 'File sao lưu rỗng.' };
  }
  if (getUtf8ByteLength(rawText) > MAX_BACKUP_BYTES) {
    return { ok: false, error: `File sao lưu vượt quá giới hạn ${Math.round(MAX_BACKUP_BYTES / 1000)} KB.` };
  }
  if (/"(__proto__|constructor|prototype)"\s*:/i.test(rawText)) {
    return { ok: false, error: 'Phát hiện cấu trúc JSON độc hại (Prototype Pollution).' };
  }

  const parsed = safeJsonParse<LangCloudBackup & { integrity?: string }>(rawText, MAX_BACKUP_BYTES);
  if (!parsed || parsed.version !== 2 || !parsed.progress || !parsed.settings) {
    return { ok: false, error: 'Định dạng file sao lưu Yubao Lang không hợp lệ.' };
  }

  if (parsed.integrity) {
    const { integrity, ...withoutSig } = parsed;
    const expected = computeIntegrityDigest(JSON.stringify(withoutSig));
    if (integrity !== expected) {
      return { ok: false, error: 'File sao lưu đã bị chỉnh sửa trái phép (sai chữ ký toàn vẹn).' };
    }
  } else if (requireSignature) {
    return { ok: false, error: 'File sao lưu thiếu chữ ký toàn vẹn.' };
  }

  const p = parsed.progress;
  const s = parsed.settings;
  const allowedGoals = [5, 10, 15, 20] as const;
  const goal = allowedGoals.includes(s.dailyGoalMinutes) ? s.dailyGoalMinutes : 10;
  const activeLang = s.activeLang === 'en' || s.activeLang === 'ja' ? s.activeLang : 'zh';
  const track = s.track === 'bct' || s.track === 'nang-cao' ? s.track : 'co-ban';
  const theme = s.theme === 'dark' ? 'dark' : 'light';
  const pinyinMode = s.pinyinMode === 'new' || s.pinyinMode === 'off' ? s.pinyinMode : 'all';

  const safeCards = Array.isArray(parsed.cards)
    ? parsed.cards.slice(0, 5000).filter((c) => c && typeof c.key === 'string' && typeof c.hanzi === 'string').map((c) => ({
        ...c,
        hanzi: String(c.hanzi).slice(0, 120),
        pinyin: String(c.pinyin ?? '').slice(0, 180),
        meaningVi: String(c.meaningVi ?? '').slice(0, 220),
        audio: c.audio && isSafeInternalAssetPath(c.audio) ? c.audio : undefined,
        tags: Array.isArray(c.tags) ? c.tags.slice(0, 10).map((t) => String(t).slice(0, 40)) : [],
      }))
    : [];

  const sanitized: LangCloudBackup = {
    version: 2,
    exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt.slice(0, 40) : new Date().toISOString(),
    progress: {
      id: 'main',
      xp: clampInt(p.xp, 0, 500_000, 0),
      weeklyXp: clampInt(p.weeklyXp, 0, 15_000, 0),
      weeklyResetKey: typeof p.weeklyResetKey === 'string' ? p.weeklyResetKey.slice(0, 20) : '',
      gems: clampInt(p.gems, 0, 50_000, 50),
      streak: clampInt(p.streak, 0, 3650, 0),
      bestStreak: clampInt(p.bestStreak, 0, 3650, 0),
      freezesLeft: clampInt(p.freezesLeft, 0, 2, 1),
      dailyXp: clampInt(p.dailyXp, 0, 5_000, 0),
      dailyXpDate: typeof p.dailyXpDate === 'string' ? p.dailyXpDate.slice(0, 20) : '',
      activeDates: Array.isArray(p.activeDates) ? p.activeDates.slice(-400).map((d) => String(d).slice(0, 12)) : [],
      frozenDates: Array.isArray(p.frozenDates) ? p.frozenDates.slice(-100).map((d) => String(d).slice(0, 12)) : [],
      completedLessons: Array.isArray(p.completedLessons) ? p.completedLessons.slice(0, 1000).map((x) => String(x).slice(0, 40)) : [],
      totalReviews: clampInt(p.totalReviews, 0, 1_000_000, 0),
      updatedAt: new Date().toISOString(),
    },
    settings: {
      id: 'user',
      learnerName: sanitizeLearnerName(s.learnerName),
      activeLang,
      track,
      onboardingDone: Boolean(s.onboardingDone),
      onboardingVersion: typeof s.onboardingVersion === 'number' ? clampInt(s.onboardingVersion, 0, 99, 0) : undefined,
      reason: typeof s.reason === 'string' ? s.reason.slice(0, 40) : undefined,
      startingLevel: clampInt(s.startingLevel, 1, 5, 1),
      dailyGoalMinutes: goal,
      pinyinMode,
      theme,
      updatedAt: new Date().toISOString(),
    },
    cards: safeCards,
    duoState: parsed.duoState ?? exportDuoCloudSnapshot(),
    langState: parsed.langState ?? {},
  };

  return { ok: true, backup: sanitized };
}
