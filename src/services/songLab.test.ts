// @vitest-environment happy-dom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildCustomSongFromInput,
  CURATED_SONGS,
  deleteCustomSong,
  extractYoutubeVideoId,
  listSongsForLanguage,
  loadCustomSongs,
  saveCustomSong,
} from '../data/songCatalog';
import { renderSongLabScreen } from '../screens/SongLabScreen';
import { clearAllDbStores, resetDbHandle } from './db';
import { getAllCards, saveSettings } from './srsEngine';

function installMemoryStorage() {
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
  Object.defineProperty(window, 'localStorage', { value: store, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'sessionStorage', { value: store, configurable: true, writable: true });
  Object.defineProperty(window, 'sessionStorage', { value: store, configurable: true, writable: true });
}

describe('Yubao SingLab — Học ngoại ngữ qua lời bài hát hot Douyin / TikTok', () => {
  beforeEach(async () => {
    resetDbHandle();
    installMemoryStorage();
    await clearAllDbStores();
    await saveSettings({ activeLang: 'zh', ageBand: 'adult', onboardingDone: true });
  });

  afterEach(() => {
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  it('1. Curated catalog covers ZH/EN/JA (37 hooks: 29 ZH + 4 EN + 4 JA), has verified YT IDs + BPM + Pinyin/IPA/Romaji + sing guides, and hides for 4-6', () => {
    expect(CURATED_SONGS.length).toBe(37);
    expect(listSongsForLanguage('zh', 'adult').length).toBe(29);
    expect(listSongsForLanguage('en', 'adult').length).toBe(4);
    expect(listSongsForLanguage('ja', 'adult').length).toBe(4);
    expect(listSongsForLanguage('zh', '4-6')).toEqual([]);
    expect(listSongsForLanguage('en', '4-6')).toEqual([]);
    expect(listSongsForLanguage('ja', '4-6')).toEqual([]);
    for (const song of CURATED_SONGS) {
      expect(song.youtubeVideoId).toMatch(/^[A-Za-z0-9_-]{11}$/);
      expect(song.bpm).toBeGreaterThanOrEqual(55);
      expect(song.lines.length).toBeGreaterThanOrEqual(4);
      for (const line of song.lines) {
        expect(line.singGuideVi && line.singGuideVi.length > 10).toBe(true);
        for (const tok of line.tokens) {
          expect(tok.phonetic.trim().length).toBeGreaterThan(0);
        }
      }
    }
  });

  it('2. extractYoutubeVideoId safely parses watch/shorts/youtu.be URLs and rejects invalid input', () => {
    expect(extractYoutubeVideoId('https://www.youtube.com/watch?v=aCgP8BFjrw4&t=46s')).toBe('aCgP8BFjrw4');
    expect(extractYoutubeVideoId('https://youtu.be/2Vv-BfVoq4g?si=abc')).toBe('2Vv-BfVoq4g');
    expect(extractYoutubeVideoId('https://youtube.com/shorts/ZRtdQ81jPUQ')).toBe('ZRtdQ81jPUQ');
    expect(extractYoutubeVideoId('javascript:alert(1)')).toBeUndefined();
    expect(extractYoutubeVideoId('https://evil.example.com/foo')).toBeUndefined();
  });

  it('3. BYO Custom Song Studio auto-generates 4-tone Pinyin for ZH and persists cleanly', () => {
    const built = buildCustomSongFromInput({
      lang: 'zh',
      title: 'Điệp khúc tự học',
      artist: 'Douyin',
      youtubeUrl: 'https://youtu.be/bv_cEeDlop0',
      rawLyrics: '月亮代表我的心\n你问我爱你有多深',
      hookStartSec: 15,
    });
    expect(built).not.toBeNull();
    expect(built!.youtubeVideoId).toBe('bv_cEeDlop0');
    expect(built!.lines.length).toBe(2);
    // Tự sinh Pinyin có dấu thanh cho từng chữ Hán
    expect(built!.lines[0].tokens[0].text).toBe('月');
    expect(built!.lines[0].tokens[0].phonetic).toContain('yuè');

    saveCustomSong(built!);
    expect(loadCustomSongs('zh').some((s) => s.id === built!.id)).toBe(true);
    deleteCustomSong(built!.id);
    expect(loadCustomSongs('zh').some((s) => s.id === built!.id)).toBe(false);
  });

  it('4. SongLabScreen renders Hub, Karaoke word tap + SRS save, Coach tab, and LingoClip Fill tab', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);

    // Hub view
    const cleanupHub = await renderSongLabScreen(root, 'zh');
    expect(root.querySelector('[data-song-hub-screen]')).not.toBeNull();
    expect(root.querySelector('[data-song-card="zh-re-ai-105"]')).not.toBeNull();
    cleanupHub();

    // Studio view for Super Idol
    const cleanupStudio = await renderSongLabScreen(root, 'zh', 'zh-re-ai-105');
    try {
      expect(root.querySelector('[data-song-studio-screen="zh-re-ai-105"]')).not.toBeNull();

      // Tap a word token ("笑容") -> opens inspector -> save to SRS FSRS
      root.querySelector<HTMLButtonElement>('[data-song-token="0:2"]')?.click();
      expect(root.querySelector('[data-song-word-inspector]')).not.toBeNull();
      root.querySelector<HTMLButtonElement>('[data-song-save-srs]')?.click();
      await new Promise((r) => setTimeout(r, 30));
      const cards = await getAllCards();
      expect(cards.some((c) => c.hanzi === '笑容')).toBe(true);

      // Persistent YT host stays mounted across karaoke -> coach switch
      const ytHostBefore = root.querySelector('[data-song-yt-host]');
      expect(ytHostBefore).not.toBeNull();
      expect(root.querySelector('[data-song-metronome]')).not.toBeNull();

      // Switch to Tab 2 (Coach)
      root.querySelector<HTMLButtonElement>('[data-song-tab="coach"]')?.click();
      expect(root.querySelector('[data-song-coach-card]')).not.toBeNull();
      expect(root.querySelector('[data-song-sing-guide]')).not.toBeNull();
      expect(root.querySelector('[data-coach-step-words]')).not.toBeNull();
      expect(root.querySelector('[data-song-ptt]')).not.toBeNull();
      expect(root.querySelector('[data-song-yt-host]')).toBe(ytHostBefore);

      // Switch to Tab 3 (LingoClip Fill) & answer Round 1
      root.querySelector<HTMLButtonElement>('[data-song-tab="fill"]')?.click();
      expect(root.querySelector('[data-song-fill-card]')).not.toBeNull();
      const firstOpt = root.querySelector<HTMLButtonElement>('[data-fill-opt]');
      expect(firstOpt).not.toBeNull();
      firstOpt!.click();
      expect(root.querySelector('[data-fill-next]')).not.toBeNull();
    } finally {
      cleanupStudio();
    }
  });
});
