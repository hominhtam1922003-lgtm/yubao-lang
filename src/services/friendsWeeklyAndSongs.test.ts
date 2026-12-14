// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { CURATED_SONGS, listSongsForLanguage } from '../data/songCatalog';
import {
  buildFriendInviteUrl,
  buildWeeklyFriendsRankings,
  clearRealFriendsForTests,
  computeAndSyncMyWeeklyWords,
  decodeFriendSnapshotCode,
  encodeFriendSnapshotCode,
  listRealFriends,
  removeRealFriend,
  upsertRealFriend,
  type FriendJourneySnapshot,
} from './friendsWeeklyService';

describe('SingLab Chinese hot Douyin/TikTok catalog expansion', () => {
  it('has 39 Chinese curated songs while keeping English (4) and Japanese (4) untouched', () => {
    const zh = CURATED_SONGS.filter((s) => s.lang === 'zh');
    const en = CURATED_SONGS.filter((s) => s.lang === 'en');
    const ja = CURATED_SONGS.filter((s) => s.lang === 'ja');

    expect(zh.length).toBe(39);
    expect(en.length).toBe(4);
    expect(ja.length).toBe(4);
    expect(listSongsForLanguage('zh', 'adult').length).toBeGreaterThanOrEqual(29);
  });

  it('every Chinese song has unique id, valid YouTube videoId, tone-marked Pinyin, meaningVi, and singGuideVi', () => {
    const zh = CURATED_SONGS.filter((s) => s.lang === 'zh');
    const ids = new Set<string>();
    const ytIds = new Set<string>();
    for (const song of zh) {
      expect(ids.has(song.id)).toBe(false);
      ids.add(song.id);
      expect(song.youtubeVideoId).toMatch(/^[A-Za-z0-9_-]{11}$/);
      ytIds.add(song.youtubeVideoId!);
      expect(song.lines.length).toBeGreaterThanOrEqual(4);
      expect(song.hookEndSec).toBeGreaterThan(song.hookStartSec);
      for (const line of song.lines) {
        expect(line.text.trim().length).toBeGreaterThan(0);
        expect(line.translationVi.trim().length).toBeGreaterThan(0);
        expect((line.singGuideVi ?? '').trim().length).toBeGreaterThan(0);
        expect((line.singingTipVi ?? '').trim().length).toBeGreaterThan(0);
        expect(line.tokens.length).toBeGreaterThanOrEqual(2);
        for (const tok of line.tokens) {
          expect(tok.text.trim().length).toBeGreaterThan(0);
          expect(tok.phonetic.trim().length).toBeGreaterThan(0);
          expect(tok.meaningVi.trim().length).toBeGreaterThan(0);
        }
      }
    }
    expect(ytIds.size).toBe(zh.length);
  });
});

describe('Friends journey comparison & weekly reset leaderboard', () => {
  beforeEach(() => {
    const map = new Map<string, string>();
    const store: Storage = {
      get length() {
        return map.size;
      },
      clear() {
        map.clear();
      },
      getItem(k: string) {
        return map.has(k) ? map.get(k)! : null;
      },
      key(i: number) {
        return Array.from(map.keys())[i] ?? null;
      },
      removeItem(k: string) {
        map.delete(k);
      },
      setItem(k: string, v: string) {
        map.set(k, String(v));
      },
    };
    Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true, writable: true });
    clearRealFriendsForTests();
  });

  const makeSnap = (over: Partial<FriendJourneySnapshot> = {}): FriendJourneySnapshot => ({
    id: 'friend-a',
    name: 'Linh',
    lang: 'zh',
    stage: 2,
    coveragePct: 48,
    totalWords: 185,
    weeklyWords: 32,
    weeklyXp: 240,
    streak: 6,
    weekKey: '2026-W50',
    updatedAtIso: '2026-12-14T10:00:00.000Z',
    ...over,
  });

  it('encodes and decodes friend snapshot code and full share URL cleanly', () => {
    const snap = makeSnap({ name: 'Hồ Minh Tâm', totalWords: 210, weeklyWords: 45, weeklyXp: 360 });
    const code = encodeFriendSnapshotCode(snap);
    expect(code.startsWith('YB1-')).toBe(true);

    const parsedDirect = decodeFriendSnapshotCode(code);
    expect(parsedDirect).not.toBeNull();
    expect(parsedDirect?.name).toBe('Hồ Minh Tâm');
    expect(parsedDirect?.totalWords).toBe(210);
    expect(parsedDirect?.weeklyWords).toBe(45);
    expect(parsedDirect?.weeklyXp).toBe(360);

    const url = buildFriendInviteUrl(snap);
    expect(url).toContain('#/leaderboard?friend=YB1-');
    const parsedFromUrl = decodeFriendSnapshotCode(url);
    expect(parsedFromUrl?.id).toBe(snap.id);
    expect(parsedFromUrl?.weeklyWords).toBe(45);
  });

  it('rejects adding own code and supports upsert + remove', () => {
    const me = makeSnap({ id: 'my-id', name: 'Tâm' });
    const selfRes = upsertRealFriend(me, 'my-id');
    expect(selfRes.ok).toBe(false);
    expect(selfRes.status).toBe('self');

    const friend = makeSnap({ id: 'fr-01', name: 'An Nhiên', weeklyWords: 28, weeklyXp: 190 });
    const addRes = upsertRealFriend(friend, 'my-id');
    expect(addRes.ok).toBe(true);
    expect(addRes.status).toBe('added');
    expect(listRealFriends()).toHaveLength(1);

    const updatedRes = upsertRealFriend(makeSnap({ id: 'fr-01', name: 'An Nhiên', weeklyWords: 40, weeklyXp: 290 }), 'my-id');
    expect(updatedRes.ok).toBe(true);
    expect(updatedRes.status).toBe('updated');
    expect(listRealFriends()[0]?.weeklyWords).toBe(40);

    removeRealFriend('fr-01');
    expect(listRealFriends()).toHaveLength(0);
  });

  it('resets weekly words and weekly XP to 0 automatically when a new ISO week starts while preserving total journey progress', () => {
    const oldWeekFriend = makeSnap({
      id: 'fr-old',
      name: 'Tuấn',
      weekKey: '2026-W49',
      totalWords: 320,
      coveragePct: 64,
      stage: 3,
      weeklyWords: 55,
      weeklyXp: 420,
    });
    upsertRealFriend(oldWeekFriend, 'my-id');

    const storedFriends = listRealFriends();
    expect(storedFriends).toHaveLength(1);

    const me = makeSnap({ id: 'my-id', name: 'Tâm', weekKey: '2026-W50', weeklyWords: 12, weeklyXp: 90, totalWords: 150 });
    const rankings = buildWeeklyFriendsRankings(me, storedFriends, '2026-W50');
    expect(rankings[0]?.isMe).toBe(true);
    expect(rankings[0]?.rank).toBe(1);
    expect(rankings[1]?.name).toBe('Tuấn');
    expect(rankings[1]?.effectiveWeeklyWords).toBe(0);
    expect(rankings[1]?.effectiveWeeklyXp).toBe(0);
    expect(rankings[1]?.isStaleWeek).toBe(true);
    expect(rankings[1]?.totalWords).toBe(320);
    expect(rankings[1]?.coveragePct).toBe(64);
    expect(rankings[1]?.stage).toBe(3);
  });

  it('tracks my weekly words delta within the same week and resets to 0 on week rollover', () => {
    expect(computeAndSyncMyWeeklyWords(100, '2026-W49')).toBe(0);
    expect(computeAndSyncMyWeeklyWords(118, '2026-W49')).toBe(18);
    expect(computeAndSyncMyWeeklyWords(118, '2026-W50')).toBe(0);
    expect(computeAndSyncMyWeeklyWords(125, '2026-W50')).toBe(7);
  });
});
