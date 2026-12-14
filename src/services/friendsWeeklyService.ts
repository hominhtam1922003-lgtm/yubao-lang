/**
 * Dịch Vụ Kết Bạn, So Hành Trình & Bảng Xếp Hạng Tuần Thật (`friendsWeeklyService.ts`):
 * - 100% bạn bè thật qua mã kết bạn / link mời (`YB1-...`) — tuyệt đối KHÔNG tạo đối thủ giả hay XP mô phỏng (tuân thủ DT2-005).
 * - Theo dõi số chữ đã học & XP trong tuần theo `currentWeekKey()` (ISO week `YYYY-Www`), tự động reset về 0 mỗi 00:00 Thứ 2 đầu tuần mới.
 * - Hỗ trợ so sánh hành trình trực tiếp (Chặng · % Tiến trình · Số chữ tổng · Số chữ tuần · Chuỗi ngày) và gỡ bạn bè bất cứ lúc nào.
 */
import type { ActiveLanguage } from './db';
import { currentWeekKey } from './srsEngine';
import { safeScopedGetItem, safeScopedSetItem } from './storageGuard';

export interface FriendJourneySnapshot {
  id: string;
  name: string;
  lang: ActiveLanguage;
  stage: number;
  coveragePct: number;
  totalWords: number;
  weeklyWords: number;
  weeklyXp: number;
  streak: number;
  weekKey: string;
  updatedAtIso: string;
}

export interface WeeklyRankedParticipant extends FriendJourneySnapshot {
  rank: number;
  isMe: boolean;
  effectiveWeeklyWords: number;
  effectiveWeeklyXp: number;
  isStaleWeek: boolean;
}

const FRIENDS_STORAGE_KEY = 'yubao-real-friends-v1';
const WEEKLY_WORDS_BASELINE_KEY = 'yubao-weekly-words-baseline-v1';
const MAX_FRIENDS = 40;

function clampInt(n: unknown, min: number, max: number): number {
  const v = Number(n);
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, Math.round(v)));
}

function cleanFriendName(raw: unknown): string {
  const s = String(raw ?? '')
    .replace(/[<>{}[\]`\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 32);
  return s || 'Bạn học Yubao';
}

function normalizeLang(raw: unknown): ActiveLanguage {
  if (raw === 'en' || raw === 'ja' || raw === 'zh') return raw;
  return 'zh';
}

/**
 * Tính số chữ/từ mới học được TRONG TUẦN HIỆN TẠI bằng cách lưu mốc `totalWords` lúc bắt đầu tuần ISO `YYYY-Www`.
 * Sang Thứ 2 tuần mới (`weekKey` đổi) mốc tự động đặt lại để số chữ tuần reset sạch về 0!
 */
export function computeAndSyncMyWeeklyWords(totalWordsNow: number, weekKey = currentWeekKey()): number {
  const safeTotal = Math.max(0, Math.floor(totalWordsNow));
  try {
    const raw = safeScopedGetItem(WEEKLY_WORDS_BASELINE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { weekKey?: string; startWords?: number };
      if (parsed.weekKey === weekKey && typeof parsed.startWords === 'number' && Number.isFinite(parsed.startWords)) {
        const baseline = Math.min(parsed.startWords, safeTotal);
        if (baseline !== parsed.startWords) {
          safeScopedSetItem(
            WEEKLY_WORDS_BASELINE_KEY,
            JSON.stringify({ weekKey, startWords: baseline }),
            'friendsWeekly:adjustBaseline',
          );
        }
        return Math.max(0, safeTotal - baseline);
      }
    }
  } catch {
    // ignore corrupt baseline
  }
  safeScopedSetItem(
    WEEKLY_WORDS_BASELINE_KEY,
    JSON.stringify({ weekKey, startWords: safeTotal }),
    'friendsWeekly:initBaseline',
  );
  return 0;
}

function encodeBase64UrlUtf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function decodeBase64UrlUtf8(b64url: string): string {
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
  const bin = atob(b64 + pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

/** Mã hóa hồ sơ hành trình thành mã kết bạn gọn `YB1-...` để gửi qua Zalo/Messenger. */
export function encodeFriendSnapshotCode(snap: FriendJourneySnapshot): string {
  const compact = {
    i: snap.id.slice(0, 24),
    n: cleanFriendName(snap.name),
    l: normalizeLang(snap.lang),
    s: clampInt(snap.stage, 0, 4),
    p: clampInt(snap.coveragePct, 0, 100),
    t: clampInt(snap.totalWords, 0, 99999),
    w: clampInt(snap.weeklyWords, 0, 9999),
    x: clampInt(snap.weeklyXp, 0, 999999),
    k: clampInt(snap.streak, 0, 9999),
    wk: String(snap.weekKey || currentWeekKey()).slice(0, 12),
  };
  return `YB1-${encodeBase64UrlUtf8(JSON.stringify(compact))}`;
}

export function buildFriendInviteUrl(snap: FriendJourneySnapshot): string {
  const code = encodeFriendSnapshotCode(snap);
  return `https://yubao.online/#/leaderboard?friend=${encodeURIComponent(code)}`;
}

/** Giải mã mã kết bạn `YB1-...` hoặc link `https://yubao.online/#/leaderboard?friend=YB1-...`. */
export function decodeFriendSnapshotCode(rawInput: string): FriendJourneySnapshot | null {
  const trimmed = String(rawInput ?? '').trim();
  if (!trimmed || trimmed.length > 900) return null;

  let token = trimmed;
  const friendParamMatch = /[?&]friend=([^&#\s]+)/i.exec(trimmed);
  if (friendParamMatch?.[1]) {
    try {
      token = decodeURIComponent(friendParamMatch[1]).trim();
    } catch {
      token = friendParamMatch[1].trim();
    }
  }
  if (!token.startsWith('YB1-')) return null;

  try {
    const jsonText = decodeBase64UrlUtf8(token.slice(4));
    const parsed = JSON.parse(jsonText) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const id = String(parsed.i ?? '')
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 24);
    if (!id) return null;
    const wk = String(parsed.wk ?? '').trim();
    return {
      id,
      name: cleanFriendName(parsed.n),
      lang: normalizeLang(parsed.l),
      stage: clampInt(parsed.s, 0, 4),
      coveragePct: clampInt(parsed.p, 0, 100),
      totalWords: clampInt(parsed.t, 0, 99999),
      weeklyWords: clampInt(parsed.w, 0, 9999),
      weeklyXp: clampInt(parsed.x, 0, 999999),
      streak: clampInt(parsed.k, 0, 9999),
      weekKey: /^\d{4}-W\d{2}$/.test(wk) ? wk : currentWeekKey(),
      updatedAtIso: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function listRealFriends(): FriendJourneySnapshot[] {
  try {
    const raw = safeScopedGetItem(FRIENDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is FriendJourneySnapshot => Boolean(item && typeof item === 'object' && typeof item.id === 'string'))
      .slice(0, MAX_FRIENDS);
  } catch {
    return [];
  }
}

function saveRealFriends(list: FriendJourneySnapshot[]): void {
  safeScopedSetItem(FRIENDS_STORAGE_KEY, JSON.stringify(list.slice(0, MAX_FRIENDS)), 'friendsWeekly:saveFriends');
}

export function upsertRealFriend(
  friend: FriendJourneySnapshot,
  myId?: string,
): { ok: boolean; status: 'added' | 'updated' | 'self' | 'full'; friends: FriendJourneySnapshot[] } {
  const existing = listRealFriends();
  if (myId && friend.id === myId) {
    return { ok: false, status: 'self', friends: existing };
  }
  const idx = existing.findIndex((f) => f.id === friend.id);
  if (idx >= 0) {
    const next = [...existing];
    next[idx] = { ...friend, updatedAtIso: new Date().toISOString() };
    saveRealFriends(next);
    return { ok: true, status: 'updated', friends: next };
  }
  if (existing.length >= MAX_FRIENDS) {
    return { ok: false, status: 'full', friends: existing };
  }
  const next = [{ ...friend, updatedAtIso: new Date().toISOString() }, ...existing];
  saveRealFriends(next);
  return { ok: true, status: 'added', friends: next };
}

export function removeRealFriend(friendId: string): FriendJourneySnapshot[] {
  const next = listRealFriends().filter((f) => f.id !== friendId);
  saveRealFriends(next);
  return next;
}

export function clearRealFriendsForTests(): void {
  saveRealFriends([]);
}

/**
 * Xếp hạng tuần (tự reset số liệu tuần về 0 khi sang tuần mới `activeWeekKey`, giữ nguyên tổng tiến trình).
 */
export function buildWeeklyFriendsRankings(
  mySnap: FriendJourneySnapshot,
  friends: readonly FriendJourneySnapshot[],
  activeWeekKey = currentWeekKey(),
): WeeklyRankedParticipant[] {
  const mapEntry = (snap: FriendJourneySnapshot, isMe: boolean): Omit<WeeklyRankedParticipant, 'rank'> => {
    const sameWeek = snap.weekKey === activeWeekKey;
    return {
      ...snap,
      isMe,
      effectiveWeeklyWords: sameWeek ? Math.max(0, snap.weeklyWords) : 0,
      effectiveWeeklyXp: sameWeek ? Math.max(0, snap.weeklyXp) : 0,
      isStaleWeek: !sameWeek,
    };
  };

  const combined = [
    mapEntry(mySnap, true),
    ...friends.filter((f) => f.id !== mySnap.id).map((f) => mapEntry(f, false)),
  ];

  combined.sort((a, b) => {
    if (b.effectiveWeeklyXp !== a.effectiveWeeklyXp) return b.effectiveWeeklyXp - a.effectiveWeeklyXp;
    if (b.effectiveWeeklyWords !== a.effectiveWeeklyWords) return b.effectiveWeeklyWords - a.effectiveWeeklyWords;
    if (b.coveragePct !== a.coveragePct) return b.coveragePct - a.coveragePct;
    if (b.totalWords !== a.totalWords) return b.totalWords - a.totalWords;
    return a.isMe ? -1 : b.isMe ? 1 : a.name.localeCompare(b.name, 'vi');
  });

  return combined.map((item, i) => ({
    ...item,
    rank: i + 1,
  }));
}
