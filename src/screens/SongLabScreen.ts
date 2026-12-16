/**
 * Yubao SingLab v21 — Học Ngoại Ngữ Qua Bài Hát (Apple Music Sing × Migaku 2-Column Lyric Theater):
 * - Bố cục 2 cột đáp ứng 4 thiết bị (39% Video cố định + Điều khiển | 61% Lời song ngữ Karaoke chạm tra từ).
 * - Đúng 2 chế độ tập trung:
 *   1. Nghe & Hát (đồng bộ mốc giây YouTube, lặp câu A–B, tốc độ 0.75×/0.85×/1.0×, chạm từng chữ nghe giọng chuẩn & lưu SRS).
 *   2. Điền từ điệp khúc kiểu LingoClip (+20 XP & đánh dấu hoàn thành bài hát).
 */

import { renderAppShell } from '../components/AppShell';
import { renderMediaHubNavHtml } from '../components/HubNav';
import { UI_STROKE_ICONS } from '../components/uiFlags';
import {
  findSongById,
  getCompletedSongIds,
  listPublicDomainChantsForLanguage,
  listSongsForLanguage,
  markSongCompleted,
  type SongLessonItem,
  type SongLyricLine,
  type SongLyricToken,
} from '../data/songCatalog';
import { resolveEffectiveAgeBand } from '../services/ageBandPolicy';
import { audioService } from '../services/audioPlayer';
import type { ActiveLanguage, SrsCardRecord } from '../services/db';
import { getLangHintsPreference, setLangHintsPreference } from '../services/hintPreferenceStore';
import {
  getEnglishAccent,
  getJapaneseFuriganaEnabled,
  preloadLangAudioManifest,
  resolvePackagedAudioPath,
  speakChineseTts,
  speakLangText,
  stopLangSpeech,
} from '../services/langSpeech';
import {
  addCardToSrs,
  ensureProgress,
  ensureSettings,
  getAllCards,
  isPlaceholderMeaningVi,
  recordStudyActivity,
} from '../services/srsEngine';
import {
  findActiveLineAndWord,
  gradeSingingAttempt,
  isYoutubeAdPlaying,
  matchSpokenSegment,
  parseLrcText,
  type SingingGradeResult,
} from '../services/songSyncEngine';
import { safeStorageGetItem, safeStorageSetItem } from '../services/storageGuard';
import { formatHanziForDisplay } from '../utils/hanziScript';
import { escapeHtml } from '../utils/html';
import { renderJapaneseRubyHtml } from '../utils/japaneseFurigana';
import { colorizeTonePinyin } from '../utils/pinyinLookup';

type SingTab = 'karaoke' | 'sing' | 'fill';

interface YtPlayerLike {
  playVideo?: () => void;
  pauseVideo?: () => void;
  seekTo?: (sec: number, allowSeekAhead?: boolean) => void;
  setPlaybackRate?: (rate: number) => void;
  setVolume?: (volume: number) => void;
  getVolume?: () => number;
  mute?: () => void;
  unMute?: () => void;
  isMuted?: () => boolean;
  getCurrentTime?: () => number;
  getPlayerState?: () => number;
  getVideoData?: () => { video_id?: string };
  destroy?: () => void;
}

interface YtNamespaceLike {
  Player?: new (
    el: HTMLElement | string,
    opts: {
      videoId: string;
      width?: string | number;
      height?: string | number;
      host?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (ev: { target: YtPlayerLike }) => void;
        onStateChange?: (ev: { target: YtPlayerLike; data?: number }) => void;
        onError?: (ev?: { data?: number }) => void;
      };
    },
  ) => YtPlayerLike;
}

function isIosOrIpadOs(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints ?? 0) > 1);
}

let ytApiLoadPromise: Promise<YtNamespaceLike | null> | null = null;

function loadYoutubeIframeApi(): Promise<YtNamespaceLike | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return Promise.resolve(null);
  const w = window as unknown as { YT?: YtNamespaceLike; onYouTubeIframeAPIReady?: () => void };
  if (w.YT?.Player) return Promise.resolve(w.YT);
  if (ytApiLoadPromise) return ytApiLoadPromise;
  ytApiLoadPromise = new Promise((resolve) => {
    const prevCb = w.onYouTubeIframeAPIReady;
    const timeout = window.setTimeout(() => {
      ytApiLoadPromise = null;
      resolve(w.YT?.Player ? w.YT : null);
    }, 6000);
    w.onYouTubeIframeAPIReady = () => {
      window.clearTimeout(timeout);
      prevCb?.();
      resolve(w.YT?.Player ? w.YT : null);
    };
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.onerror = () => {
      window.clearTimeout(timeout);
      ytApiLoadPromise = null;
      resolve(null);
    };
    document.head.appendChild(script);
  });
  return ytApiLoadPromise;
}

const LOOP_SVG =
  '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>';

function computeKnownPercentForSong(song: SongLessonItem, allCards: readonly SrsCardRecord[]): number {
  const knownTexts = new Set<string>();
  for (const c of allCards) {
    if (c.hanzi) knownTexts.add(c.hanzi.trim().toLowerCase());
  }
  const uniqueTokens = new Set<string>();
  let matched = 0;
  for (const line of song.lines) {
    for (const tok of line.tokens) {
      const k = tok.text.trim().toLowerCase();
      if (!k || uniqueTokens.has(k)) continue;
      uniqueTokens.add(k);
      if (knownTexts.has(k)) matched += 1;
    }
  }
  if (uniqueTokens.size === 0) return 0;
  return Math.round((matched / uniqueTokens.size) * 100);
}

interface FillBlankRound {
  line: SongLyricLine;
  targetToken: SongLyricToken;
  options: string[];
  picked: string | null;
  isCorrect: boolean | null;
}

function buildFillRounds(song: SongLessonItem): FillBlankRound[] {
  const allPool = Array.from(
    new Set(
      song.lines.flatMap((l) => l.tokens.filter((t) => t.text.trim().length > 0).map((t) => t.text.trim())),
    ),
  );
  const rounds: FillBlankRound[] = [];
  for (const line of song.lines) {
    const candidates = line.tokens.filter((t) => t.blankable && t.text.trim().length > 0);
    const chosen = candidates[0] ?? line.tokens.find((t) => t.text.trim().length >= 2) ?? line.tokens[0];
    if (!chosen) continue;
    const distractors = allPool
      .filter((txt) => txt.toLowerCase() !== chosen.text.trim().toLowerCase())
      .slice(0, 8);
    const pickedDistractors: string[] = [];
    for (let i = 0; i < distractors.length && pickedDistractors.length < 3; i++) {
      const idx = (i * 3 + rounds.length) % distractors.length;
      const cand = distractors[idx];
      if (cand && !pickedDistractors.includes(cand)) pickedDistractors.push(cand);
    }
    const opts = [chosen.text.trim(), ...pickedDistractors];
    const swapIdx = rounds.length % opts.length;
    [opts[0], opts[swapIdx]] = [opts[swapIdx], opts[0]];
    rounds.push({
      line,
      targetToken: chosen,
      options: opts,
      picked: null,
      isCorrect: null,
    });
  }
  return rounds.slice(0, 8);
}

function formatSecMMSS(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export async function renderSongLabScreen(
  root: HTMLElement,
  lang: ActiveLanguage,
  songId?: string,
): Promise<() => void> {
  const [progress, settings, allCards] = await Promise.all([
    ensureProgress(),
    ensureSettings(),
    getAllCards().catch(() => [] as SrsCardRecord[]),
    preloadLangAudioManifest(lang).catch(() => null),
  ]);
  const ageBand = resolveEffectiveAgeBand(settings);
  const body = renderAppShell({ root, lang, progress, settings });
  const baseHref = lang === 'zh' ? '#/songs' : `#/${lang}/songs`;

  let disposed = false;
  let hubStageFilter: 'all' | '1' | '2' = 'all';
  let hubMoodFilter: 'all' | 'hot' | 'ballad' | 'ost' | 'classic' = 'all';
  let hubSearchQuery = '';
  const fontSizeStorageKey = 'yubao-singlab-font-v1';
  const storedFontSize = safeStorageGetItem(fontSizeStorageKey);
  let lyricFontSize: 'sm' | 'md' | 'lg' =
    storedFontSize === 'sm' || storedFontSize === 'lg' ? storedFontSize : 'md';

  const activeSong: SongLessonItem | undefined = songId ? findSongById(songId, lang, ageBand) : undefined;
  let activeTab: SingTab = 'karaoke';
  let showPhonetics = lang === 'zh' ? true : getLangHintsPreference(lang) !== false;
  let showTranslation = true;
  let playbackRate: 0.75 | 0.85 | 1 = 1;
  let activeLineIdx = 0;
  let activeTokenIdx = -1;
  let activeLineProgress = 0;
  let loopCurrentLine = false;
  let videoError = '';
  let ytPlayer: YtPlayerLike | null = null;
  let ytRafId: number | null = null;
  let ytMountedForSongId: string | null = null;
  let clockAnchorYtSec = 0;
  let clockAnchorPerfMs = 0;
  let lastRawYtSec = -1;
  let lastIntroHint = '';
  const VISUAL_LEAD_SEC = 0.2;
  let studioShellMounted = false;
  let customLrcLines: SongLyricLine[] | null = null;
  let lrcPanelOpen = false;
  let syncToolsOpen = false;
  let singListening = false;
  let singTranscript = '';
  let singGrade: SingingGradeResult | null = null;
  let singMatchedNote = '';
  let singStartTs = 0;

  // Chế độ bảng 2 dòng gọn khớp video (mặc định) vs toàn bộ lời; âm lượng nhạc nền mặc định 45% tránh đùng đùng
  const viewModeStorageKey = 'yubao-singlab-view-v1';
  const savedViewMode = safeStorageGetItem(viewModeStorageKey);
  let lyricViewMode: 'stage2' | 'full' = savedViewMode === 'full' ? 'full' : 'stage2';

  const volumeStorageKey = 'yubao-singlab-vol-v1';
  const savedVolStr = safeStorageGetItem(volumeStorageKey);
  const savedVolRaw = savedVolStr !== null && savedVolStr.trim() !== '' ? Number(savedVolStr) : NaN;
  let musicVolume = Number.isFinite(savedVolRaw) && savedVolRaw >= 0 && savedVolRaw <= 100 ? Math.round(savedVolRaw) : 45;
  let musicMuted = false;
  const isAppleTouchDevice = isIosOrIpadOs();

  const applyYoutubeVolumeState = (player: YtPlayerLike | null = ytPlayer) => {
    if (!player) return;
    try {
      if (musicMuted || musicVolume === 0) {
        player.mute?.();
      } else {
        player.unMute?.();
        player.setVolume?.(musicVolume);
      }
    } catch {
      // ignore
    }
  };

  const pauseYoutubeForVoiceClarity = () => {
    try {
      if (ytPlayer?.getPlayerState?.() === 1) {
        ytPlayer.pauseVideo?.();
      }
    } catch {
      // ignore
    }
  };

  const syncOffsetStorageKey = (sid: string) => `yubao-singlab-offset-v1:${sid}`;
  let syncOffsetSec = activeSong ? Number(safeStorageGetItem(syncOffsetStorageKey(activeSong.id)) || 0) || 0 : 0;
  const getEffectiveLines = (song: SongLessonItem): SongLyricLine[] => customLrcLines ?? song.lines;

  let selectedToken: { token: SongLyricToken; line: SongLyricLine } | null = null;
  const savedSrsKeys = new Set<string>(allCards.map((c) => c.hanzi.trim().toLowerCase()));
  let srsToast = '';
  let customMeaningDraft = '';

  let fillRounds: FillBlankRound[] = activeSong ? buildFillRounds(activeSong) : [];
  let fillIdx = 0;
  let fillFinished = false;
  let fillXpAwarded = false;

  const stopYtSync = () => {
    if (ytRafId !== null) {
      window.cancelAnimationFrame(ytRafId);
      ytRafId = null;
    }
  };

  const destroyYtPlayer = () => {
    stopYtSync();
    if (ytPlayer) {
      try {
        ytPlayer.destroy?.();
      } catch {
        // ignore
      }
      ytPlayer = null;
    }
    ytMountedForSongId = null;
  };

  const speakTargetText = (text: string, rate = 0.92) => {
    stopLangSpeech();
    audioService.stop();
    const clean = text.trim();
    if (!clean) return;
    const packaged = resolvePackagedAudioPath(lang, clean);
    if (packaged) {
      void audioService.playDetailed(packaged, { rate }).then((res) => {
        if (!res.ok && res.reason !== 'superseded' && res.reason !== 'autoplay-blocked') {
          if (lang === 'zh') speakChineseTts(clean, rate);
          else speakLangText(lang, clean, rate);
        }
      });
      return;
    }
    if (lang === 'zh') speakChineseTts(clean, rate);
    else speakLangText(lang, clean, rate);
  };

  const seekVideoToLine = (line: SongLyricLine, autoPlay = true) => {
    if (!ytPlayer) return;
    try {
      const targetSec = Math.max(0, line.startSec - syncOffsetSec);
      clockAnchorYtSec = targetSec;
      clockAnchorPerfMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      lastRawYtSec = targetSec;
      ytPlayer.seekTo?.(targetSec, true);
      ytPlayer.setPlaybackRate?.(playbackRate);
      if (autoPlay) ytPlayer.playVideo?.();
    } catch {
      // ignore
    }
  };

  const formatTokenDisplayHtml = (tok: SongLyricToken): string => {
    if (lang === 'zh') return escapeHtml(formatHanziForDisplay(tok.text));
    if (lang === 'ja' && showPhonetics && getJapaneseFuriganaEnabled() && tok.reading && /[\u4E00-\u9FFF]/.test(tok.text)) {
      return renderJapaneseRubyHtml(tok.text, tok.reading);
    }
    return escapeHtml(tok.text);
  };

  const formatTokenSubHtml = (tok: SongLyricToken): string => {
    if (!showPhonetics) return '';
    const subSize = lyricFontSize === 'lg' ? '14px' : lyricFontSize === 'sm' ? '11px' : '12.5px';
    if (lang === 'zh') {
      return `<span class="pinyin" style="font-size:${subSize};line-height:1.25;">${colorizeTonePinyin(tok.phonetic)}</span>`;
    }
    if (lang === 'en') {
      const accentNote = getEnglishAccent() === 'en-GB' ? tok.phonetic.replace(/r\//g, '/') : tok.phonetic;
      return `<span class="ipa-text" style="font-size:${subSize};color:var(--ac-muted);">${escapeHtml(accentNote)}</span>`;
    }
    return `<span class="romaji-text" style="font-size:${subSize};color:var(--ac-muted);">${escapeHtml(tok.phonetic)}</span>`;
  };

  const updateActiveLineHighlightDom = (shouldScroll = false) => {
    const lines = body.querySelectorAll<HTMLElement>('[data-song-line-idx]');
    lines.forEach((el) => {
      const i = Number(el.dataset.songLineIdx);
      const isAct = i === activeLineIdx;
      el.classList.toggle('is-active', isAct);
      const fillBar = el.querySelector<HTMLElement>('[data-song-line-fill]');
      if (fillBar) {
        fillBar.style.width = isAct ? `${Math.round(activeLineProgress * 100)}%` : '0%';
      }
      el.querySelectorAll<HTMLElement>('[data-song-token]').forEach((tokBtn) => {
        const [, tiStr] = (tokBtn.dataset.songToken ?? '').split(':');
        const ti = Number(tiStr);
        tokBtn.classList.toggle('is-sung', isAct && activeTokenIdx >= 0 && ti < activeTokenIdx);
        tokBtn.classList.toggle('is-singing-now', isAct && activeTokenIdx >= 0 && ti === activeTokenIdx);
      });
      if (isAct && shouldScroll && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });
  };

  const syncControlBarState = (song: SongLessonItem) => {
    body.querySelectorAll<HTMLButtonElement>('[data-song-tab]').forEach((btn) => {
      const isAct = btn.dataset.songTab === activeTab;
      btn.classList.toggle('is-active', isAct);
      btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
    });
    body.querySelectorAll<HTMLButtonElement>('[data-song-rate]').forEach((btn) => {
      const r = Number(btn.dataset.songRate);
      const isAct = Math.abs(r - playbackRate) < 0.01;
      btn.classList.toggle('btn-comm', isAct);
      btn.classList.toggle('btn-soft', !isAct);
    });
    const loopBtn = body.querySelector<HTMLButtonElement>('[data-song-loop-toggle]');
    if (loopBtn) {
      loopBtn.classList.toggle('btn-comm', loopCurrentLine);
      loopBtn.classList.toggle('btn-soft', !loopCurrentLine);
      loopBtn.setAttribute('aria-pressed', loopCurrentLine ? 'true' : 'false');
      loopBtn.innerHTML = `${LOOP_SVG} <span>${loopCurrentLine ? `Đang lặp câu ${activeLineIdx + 1}` : 'Lặp câu'}</span>`;
    }
    const phBtn = body.querySelector<HTMLButtonElement>('[data-song-toggle-ph]');
    if (phBtn) {
      phBtn.classList.toggle('btn-comm', showPhonetics);
      phBtn.classList.toggle('btn-soft', !showPhonetics);
      phBtn.textContent =
        lang === 'zh'
          ? `Pinyin: ${showPhonetics ? 'Bật' : 'Tắt'}`
          : lang === 'en'
            ? `IPA: ${showPhonetics ? 'Bật' : 'Tắt'}`
            : `Furigana: ${showPhonetics ? 'Bật' : 'Tắt'}`;
    }
    const trBtn = body.querySelector<HTMLButtonElement>('[data-song-toggle-tr]');
    if (trBtn) {
      trBtn.classList.toggle('btn-comm', showTranslation);
      trBtn.classList.toggle('btn-soft', !showTranslation);
      trBtn.textContent = `Nghĩa Việt: ${showTranslation ? 'Bật' : 'Tắt'}`;
    }
    const curLines = getEffectiveLines(song);
    const curLine = curLines[activeLineIdx];
    const lineCounterEl = body.querySelector<HTMLElement>('[data-song-line-status]');
    if (lineCounterEl && curLine) {
      lineCounterEl.textContent = `Câu ${activeLineIdx + 1}/${curLines.length} · ${formatSecMMSS(curLine.startSec)}–${formatSecMMSS(curLine.endSec)}`;
    }
    const offsetLabel = body.querySelector<HTMLElement>('[data-song-offset-label]');
    if (offsetLabel) {
      offsetLabel.textContent = `${syncOffsetSec >= 0 ? '+' : ''}${syncOffsetSec.toFixed(1)}s`;
    }
    const muteBtn = body.querySelector<HTMLButtonElement>('[data-song-mute-toggle]');
    if (muteBtn) {
      const effectiveMuted = musicMuted || musicVolume === 0;
      muteBtn.classList.toggle('btn-comm', effectiveMuted);
      muteBtn.classList.toggle('btn-soft', !effectiveMuted);
      muteBtn.setAttribute('aria-pressed', effectiveMuted ? 'true' : 'false');
      muteBtn.textContent = effectiveMuted ? '🔇 Đang tắt nhạc' : '🔊 Tắt nhạc';
    }
    const volLabel = body.querySelector<HTMLElement>('[data-song-volume-label]');
    if (volLabel) {
      volLabel.textContent = musicMuted || musicVolume === 0 ? '0%' : `${musicVolume}%`;
    }
    const volSlider = body.querySelector<HTMLInputElement>('[data-song-volume-slider]');
    if (volSlider && Number(volSlider.value) !== (musicMuted ? 0 : musicVolume)) {
      volSlider.value = String(musicMuted ? 0 : musicVolume);
    }
  };

  const mountYoutubePlayer = async (song: SongLessonItem) => {
    if (!song.youtubeVideoId) return;
    if (ytMountedForSongId === song.id && ytPlayer) return;
    const host = body.querySelector<HTMLElement>('[data-yt-player-host]');
    if (!host) return;
    destroyYtPlayer();
    ytMountedForSongId = song.id;
    const yt = await loadYoutubeIframeApi();
    if (disposed || !host.isConnected) return;
    if (!yt?.Player) {
      host.innerHTML = `<iframe title="${escapeHtml(song.title)}" src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(song.youtubeVideoId)}?rel=0&modestbranding=1&playsinline=1" style="width:100%;height:100%;border:0;border-radius:14px;" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
      return;
    }
    host.innerHTML = '<div data-yt-mount style="width:100%;height:100%;"></div>';
    const mountEl = host.querySelector<HTMLElement>('[data-yt-mount]');
    if (!mountEl) return;
    try {
      ytPlayer = new yt.Player(mountEl, {
        videoId: song.youtubeVideoId,
        width: '100%',
        height: '100%',
        host: 'https://www.youtube-nocookie.com',
        playerVars: {
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
          enablejsapi: 1,
        },
        events: {
          onReady: (ev) => {
            if (disposed) return;
            try {
              ev.target.setPlaybackRate?.(playbackRate);
              applyYoutubeVolumeState(ev.target);
            } catch {
              // ignore
            }
          },
          onStateChange: (ev) => {
            if (disposed) return;
            if (ev.data === 1) {
              applyYoutubeVolumeState(ev.target);
            }
          },
          onError: () => {
            if (disposed) return;
            videoError = 'Video gốc tạm không phát nhúng được — bạn vẫn có thể bấm nghe giọng chuẩn từng câu ở cột lời bên phải.';
            const errSlot = body.querySelector<HTMLElement>('[data-song-video-error]');
            if (errSlot) {
              errSlot.style.display = 'block';
              errSlot.textContent = videoError;
            }
          },
        },
      });
      stopYtSync();
      const tickSync = () => {
        if (disposed) return;
        if (ytPlayer?.getCurrentTime) {
          let t = 0;
          let st = -1;
          try {
            t = ytPlayer.getCurrentTime() ?? 0;
            st = ytPlayer.getPlayerState?.() ?? -1;
          } catch {
            ytRafId = window.requestAnimationFrame(tickSync);
            return;
          }
          // Ad Guard + 60fps Monotonic Clock Interpolation (loại bỏ độ trễ 300-600ms của YouTube getCurrentTime)
          if (st === 1 && !isYoutubeAdPlaying(ytPlayer, song.youtubeVideoId)) {
            const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
            if (Math.abs(t - lastRawYtSec) > 0.001 || clockAnchorPerfMs === 0) {
              lastRawYtSec = t;
              clockAnchorYtSec = t;
              clockAnchorPerfMs = nowMs;
            }
            const interpDelta = Math.min(0.65, Math.max(0, ((nowMs - clockAnchorPerfMs) / 1000) * playbackRate));
            const smoothT = clockAnchorYtSec + interpDelta;

            const effLines = getEffectiveLines(song);
            const firstL = effLines[0];
            const curL = effLines[activeLineIdx];
            const adjT = Math.max(0, smoothT + VISUAL_LEAD_SEC + syncOffsetSec);

            const introEl = body.querySelector<HTMLElement>('[data-song-intro-status]');
            if (introEl && firstL) {
              const nextHint =
                adjT + 0.5 < firstL.startSec
                  ? `Đang dạo nhạc (${formatSecMMSS(smoothT)}) · Câu 1 vào ở ${formatSecMMSS(Math.max(0, firstL.startSec - syncOffsetSec))}`
                  : '';
              if (nextHint !== lastIntroHint) {
                lastIntroHint = nextHint;
                introEl.style.display = nextHint ? 'flex' : 'none';
                const txtNode = introEl.querySelector<HTMLElement>('[data-song-intro-text]');
                if (txtNode) txtNode.textContent = nextHint;
              }
            }

            if (loopCurrentLine && curL && adjT >= curL.endSec) {
              seekVideoToLine(curL, true);
            } else {
              const frame = findActiveLineAndWord(effLines, smoothT + VISUAL_LEAD_SEC, syncOffsetSec);
              const lineChanged = frame.lineIdx >= 0 && frame.lineIdx !== activeLineIdx;
              const tokenChanged = frame.activeTokenIdx !== activeTokenIdx;
              const progChanged = Math.abs(frame.lineProgress - activeLineProgress) >= 0.015;
              if (lineChanged) activeLineIdx = frame.lineIdx;
              if (frame.lineIdx >= 0) {
                activeTokenIdx = frame.activeTokenIdx;
                activeLineProgress = frame.lineProgress;
              }
              if (lineChanged || tokenChanged || progChanged) {
                if (lineChanged && lyricViewMode === 'stage2' && activeTab === 'karaoke') {
                  renderStudioRightColumn(song);
                } else {
                  updateActiveLineHighlightDom(lineChanged && lyricViewMode === 'full');
                  if (lineChanged) syncControlBarState(song);
                }
              }
            }
          } else {
            clockAnchorPerfMs = 0;
          }
        }
        ytRafId = window.requestAnimationFrame(tickSync);
      };
      ytRafId = window.requestAnimationFrame(tickSync);
    } catch {
      host.innerHTML = `<iframe title="${escapeHtml(song.title)}" src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(song.youtubeVideoId)}?rel=0&modestbranding=1&playsinline=1" style="width:100%;height:100%;border:0;border-radius:14px;" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
    }
  };

  const renderInspectorSlot = (song: SongLessonItem) => {
    const slot = body.querySelector<HTMLElement>('[data-song-inspector-slot]');
    if (!slot) return;
    if (!selectedToken) {
      slot.innerHTML = '';
      return;
    }
    const tok = selectedToken.token;
    const isSaved = savedSrsKeys.has(tok.text.trim().toLowerCase());
    const needsCustomVi = song.isCustom || isPlaceholderMeaningVi(tok.meaningVi);
    slot.innerHTML = `
      <div data-song-token-inspector style="padding:14px 16px;border-radius:16px;background:var(--ac-brand-soft);border:1.5px solid var(--ac-brand);">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
          <div>
            <div style="display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;">
              <span class="${lang === 'zh' ? 'hanzi' : lang === 'ja' ? 'ja-text' : ''}" style="font-size:24px;font-weight:800;color:var(--ac-ink);">${escapeHtml(lang === 'zh' ? formatHanziForDisplay(tok.text) : tok.text)}</span>
              <span class="${lang === 'zh' ? 'pinyin' : ''}" style="font-size:14px;font-weight:700;color:var(--ac-brand-text);">${lang === 'zh' ? colorizeTonePinyin(tok.phonetic) : escapeHtml(tok.phonetic)}</span>
            </div>
            ${
              needsCustomVi
                ? `<input type="text" data-song-custom-meaning value="${escapeHtml(customMeaningDraft)}" placeholder="Nhập nghĩa tiếng Việt ngắn..." style="margin-top:6px;width:100%;padding:6px 10px;border-radius:9px;border:1px solid var(--ac-border-strong);background:var(--ac-surface);color:var(--ac-ink);font-size:13px;" />`
                : `<div style="font-size:14.5px;font-weight:800;color:var(--ac-ink);margin-top:4px;">${escapeHtml(tok.meaningVi)}</div>`
            }
            ${tok.toneAlert ? `<div style="font-size:12px;color:var(--ac-warn);font-weight:700;margin-top:4px;">⚠ ${escapeHtml(tok.toneAlert)}</div>` : ''}
          </div>
          <button type="button" class="btn btn-sm btn-soft" data-song-close-inspector aria-label="Đóng" style="padding:3px 8px;min-height:26px;">✕</button>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px;">
          <button type="button" class="btn btn-sm btn-listen" data-song-speak-token="0.95">${UI_STROKE_ICONS.soundOn} Nghe chuẩn</button>
          <button type="button" class="btn btn-sm btn-soft" data-song-speak-token="0.72">Chậm 0.72×</button>
          <button type="button" class="btn btn-sm ${isSaved ? 'btn-soft' : 'btn-comm'}" data-song-save-srs ${isSaved ? 'disabled' : ''}>
            ${isSaved ? '✓ Đã lưu ôn tập' : '+ Lưu ôn tập'}
          </button>
        </div>
        ${srsToast ? `<div style="margin-top:6px;font-size:12px;font-weight:700;color:var(--ac-brand-text);">${escapeHtml(srsToast)}</div>` : ''}
      </div>
    `;
    slot.querySelector('[data-song-close-inspector]')?.addEventListener('click', () => {
      selectedToken = null;
      srsToast = '';
      renderInspectorSlot(song);
    });
    slot.querySelectorAll<HTMLButtonElement>('[data-song-speak-token]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!selectedToken) return;
        speakTargetText(selectedToken.token.text, Number(btn.dataset.songSpeakToken) || 0.9);
      });
    });
    slot.querySelector<HTMLInputElement>('[data-song-custom-meaning]')?.addEventListener('input', (e) => {
      customMeaningDraft = (e.target as HTMLInputElement).value;
    });
    slot.querySelector('[data-song-save-srs]')?.addEventListener('click', async () => {
      if (!selectedToken) return;
      const tObj = selectedToken.token;
      const meaning =
        song.isCustom || isPlaceholderMeaningVi(tObj.meaningVi) ? customMeaningDraft.trim() : tObj.meaningVi;
      if (!meaning || isPlaceholderMeaningVi(meaning)) {
        srsToast = 'Nhập ngắn gọn nghĩa tiếng Việt trước khi lưu nhé!';
        renderInspectorSlot(song);
        return;
      }
      try {
        await addCardToSrs({
          itemId: `song-${song.id}-${tObj.text.slice(0, 16)}`,
          facet: 'vocab',
          hanzi: tObj.text,
          pinyin: tObj.reading ? `${tObj.reading} · ${tObj.phonetic}` : tObj.phonetic,
          meaningVi: meaning,
          example: {
            hanzi: selectedToken.line.text,
            pinyin: '',
            vi: selectedToken.line.translationVi,
          },
          tags: [lang === 'zh' ? 'zh-song' : `${lang}-song`, 'singlab'],
        });
        savedSrsKeys.add(tObj.text.trim().toLowerCase());
        audioService.playSfx('ok');
        srsToast = 'Đã lưu vào kho Ôn tập thông minh!';
      } catch {
        srsToast = 'Chưa lưu được thẻ lúc này — bạn thử lại nhé.';
      }
      renderInspectorSlot(song);
    });
  };

  const renderStudioRightColumn = (song: SongLessonItem) => {
    const slot = body.querySelector<HTMLElement>('[data-song-dynamic-slot]');
    if (!slot) return;
    syncControlBarState(song);
    renderInspectorSlot(song);

    if (activeTab === 'karaoke') {
      const effLines = getEffectiveLines(song);
      const tokenFontPx =
        lang === 'en'
          ? lyricFontSize === 'lg'
            ? '20px'
            : lyricFontSize === 'sm'
              ? '15.5px'
              : '17.5px'
          : lyricFontSize === 'lg'
            ? '28px'
            : lyricFontSize === 'sm'
              ? '20px'
              : '24px';
      const trFontPx = lyricFontSize === 'lg' ? '15.5px' : lyricFontSize === 'sm' ? '12.5px' : '14px';
      const renderLineCardHtml = (line: SongLyricLine, idx: number, isStagePreview = false): string => {
        const isAct = idx === activeLineIdx;
        const cardClass = isStagePreview
          ? 'yc-lyric-line yc-stage2-next'
          : lyricViewMode === 'stage2'
            ? 'yc-lyric-line is-active yc-stage2-current'
            : `yc-lyric-line ${isAct ? 'is-active' : ''}`;
        return `
          <div class="${cardClass}" data-song-line-idx="${idx}">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
              <span style="font-size:11.5px;font-weight:800;color:${isStagePreview ? 'var(--ac-muted)' : 'var(--ac-brand-text)'};">
                ${isStagePreview ? `Tiếp theo · Câu ${idx + 1}` : `Đang hát · Câu ${idx + 1}/${effLines.length}`} · ${formatSecMMSS(line.startSec)} – ${formatSecMMSS(line.endSec)}
              </span>
              <div style="display:flex;gap:5px;">
                ${song.youtubeVideoId ? `<button type="button" class="btn btn-sm btn-soft" data-song-seek-line="${idx}" style="padding:2px 8px;min-height:24px;font-size:11px;">▶ Hát câu này</button>` : ''}
                <button type="button" class="btn btn-sm btn-soft" data-song-speak-line="${idx}" style="padding:2px 8px;min-height:24px;font-size:11px;">${UI_STROKE_ICONS.speaker} Đọc</button>
              </div>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:5px 7px;align-items:flex-end;">
              ${line.tokens
                .map((tok, tIdx) => {
                  const isSel = selectedToken?.token === tok;
                  const isSung = isAct && activeTokenIdx >= 0 && tIdx < activeTokenIdx;
                  const isNow = isAct && activeTokenIdx >= 0 && tIdx === activeTokenIdx;
                  return `
                    <button type="button" class="yc-lyric-word-btn ${isSel ? 'is-selected' : ''} ${isSung ? 'is-sung' : ''} ${isNow ? 'is-singing-now' : ''}" data-song-token="${idx}:${tIdx}">
                      ${formatTokenSubHtml(tok)}
                      <span class="${lang === 'zh' ? 'hanzi' : lang === 'ja' ? 'ja-text' : ''}" style="font-size:${isStagePreview ? '19px' : tokenFontPx};font-weight:800;color:var(--ac-ink);line-height:1.32;">${formatTokenDisplayHtml(tok)}</span>
                    </button>
                  `;
                })
                .join('')}
            </div>
            ${showTranslation ? `<div style="margin-top:6px;font-size:${isStagePreview ? '12.5px' : trFontPx};font-weight:600;color:var(--ac-ink-2);line-height:1.4;">${escapeHtml(line.translationVi)}</div>` : ''}
            ${!isStagePreview && isAct && lyricViewMode === 'full' && line.singGuideVi ? `<div style="margin-top:6px;font-size:12px;color:var(--ac-muted);font-weight:600;">Nhịp lấy hơi: ${escapeHtml(line.singGuideVi)}</div>` : ''}
            ${!isStagePreview && isAct && line.singingTipVi ? `<div style="margin-top:4px;font-size:11.5px;color:var(--ac-brand-text);font-weight:700;">Mẹo hát: ${escapeHtml(line.singingTipVi)}</div>` : ''}
            ${!isStagePreview ? `<div class="yc-lyric-progress-bar" aria-hidden="true"><div class="yc-lyric-progress-fill" data-song-line-fill style="width:${isAct ? Math.round(activeLineProgress * 100) : 0}%;"></div></div>` : ''}
          </div>
        `;
      };

      const safeCurIdx = Math.max(0, Math.min(effLines.length - 1, activeLineIdx));
      const curStageLine = effLines[safeCurIdx];
      const nextStageLine = effLines[safeCurIdx + 1];

      slot.innerHTML = `
        <div class="yc-song-lyrics-col is-font-${lyricFontSize} ${lyricViewMode === 'stage2' ? 'is-stage2' : ''}" data-song-lyrics-panel data-song-view-mode="${lyricViewMode}">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;flex-wrap:wrap;">
            <div style="display:inline-flex;align-items:center;gap:4px;padding:2px;border-radius:10px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);" role="group" aria-label="Chế độ hiển thị lời">
              <button type="button" class="btn btn-sm ${lyricViewMode === 'stage2' ? 'btn-comm' : 'btn-soft'}" data-song-view-toggle="stage2" style="padding:3px 10px;min-height:26px;font-size:11.5px;">Bảng 2 dòng (Gọn)</button>
              <button type="button" class="btn btn-sm ${lyricViewMode === 'full' ? 'btn-comm' : 'btn-soft'}" data-song-view-toggle="full" style="padding:3px 10px;min-height:26px;font-size:11.5px;">Toàn bộ (${effLines.length} câu)</button>
            </div>
            <div style="display:flex;align-items:center;gap:6px;">
              <div style="display:inline-flex;align-items:center;gap:3px;padding:2px;border-radius:10px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);" role="group" aria-label="Cỡ chữ lời bài hát">
                <button type="button" class="btn btn-sm ${lyricFontSize === 'sm' ? 'btn-comm' : 'btn-soft'}" data-song-font-size="sm" style="padding:2px 7px;min-height:24px;font-size:11px;">A-</button>
                <button type="button" class="btn btn-sm ${lyricFontSize === 'md' ? 'btn-comm' : 'btn-soft'}" data-song-font-size="md" style="padding:2px 7px;min-height:24px;font-size:11.5px;">A</button>
                <button type="button" class="btn btn-sm ${lyricFontSize === 'lg' ? 'btn-comm' : 'btn-soft'}" data-song-font-size="lg" style="padding:2px 7px;min-height:24px;font-size:12.5px;">A+</button>
              </div>
              <span data-song-line-status style="font-size:12px;font-weight:800;color:var(--ac-brand-text);">Câu ${safeCurIdx + 1}/${effLines.length}</span>
            </div>
          </div>
          <div data-song-intro-status style="display:${lastIntroHint ? 'flex' : 'none'};align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:8px 12px;margin-bottom:10px;border-radius:12px;background:var(--ac-brand-soft);border:1px solid var(--ac-brand);">
            <span data-song-intro-text style="font-size:12px;font-weight:800;color:var(--ac-brand-text);">${escapeHtml(lastIntroHint)}</span>
            <button type="button" class="btn btn-sm btn-comm" data-song-jump-first style="padding:3px 10px;min-height:26px;font-size:11.5px;">⏩ Vào thẳng Câu 1</button>
          </div>
          ${
            lyricViewMode === 'stage2'
              ? `
                <div class="yc-song-stage2" data-song-stage2-board>
                  ${curStageLine ? renderLineCardHtml(curStageLine, safeCurIdx, false) : ''}
                  ${
                    nextStageLine
                      ? renderLineCardHtml(nextStageLine, safeCurIdx + 1, true)
                      : `<div class="yc-lyric-line yc-stage2-next" data-song-jump-first style="text-align:center;padding:12px;cursor:pointer;">
                           <span style="font-size:13px;font-weight:800;color:var(--ac-brand-text);">↺ Hết đoạn điệp khúc · Chạm để hát lại từ Câu 1</span>
                         </div>`
                  }
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:6px;">
                    <button type="button" class="btn btn-sm btn-soft" data-stage2-prev ${safeCurIdx <= 0 ? 'disabled' : ''} style="padding:4px 10px;min-height:28px;font-size:12px;">← Câu trước</button>
                    <div style="display:flex;gap:5px;align-items:center;flex-wrap:wrap;justify-content:center;">
                      ${effLines
                        .map(
                          (_, di) =>
                            `<button type="button" data-stage2-dot="${di}" aria-label="Câu ${di + 1}" style="width:${di === safeCurIdx ? '18px' : '8px'};height:8px;border-radius:999px;border:none;padding:0;cursor:pointer;background:${di === safeCurIdx ? 'var(--ac-brand)' : 'var(--ac-border-strong)'};transition:width 0.15s ease;"></button>`,
                        )
                        .join('')}
                    </div>
                    <button type="button" class="btn btn-sm btn-soft" data-stage2-next ${safeCurIdx >= effLines.length - 1 ? 'disabled' : ''} style="padding:4px 10px;min-height:28px;font-size:12px;">Câu sau →</button>
                  </div>
                </div>
              `
              : effLines.map((line, idx) => renderLineCardHtml(line, idx, false)).join('')
          }
        </div>
      `;

      slot.querySelectorAll<HTMLButtonElement>('[data-song-view-toggle]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const mode = btn.dataset.songViewToggle === 'full' ? 'full' : 'stage2';
          if (mode === lyricViewMode) return;
          lyricViewMode = mode;
          safeStorageSetItem(viewModeStorageKey, mode, 'SongLab:viewMode');
          renderStudioRightColumn(song);
        });
      });
      slot.querySelector('[data-stage2-prev]')?.addEventListener('click', () => {
        if (activeLineIdx <= 0) return;
        activeLineIdx -= 1;
        const l = effLines[activeLineIdx];
        if (l && song.youtubeVideoId) seekVideoToLine(l, true);
        renderStudioRightColumn(song);
      });
      slot.querySelector('[data-stage2-next]')?.addEventListener('click', () => {
        if (activeLineIdx >= effLines.length - 1) return;
        activeLineIdx += 1;
        const l = effLines[activeLineIdx];
        if (l && song.youtubeVideoId) seekVideoToLine(l, true);
        renderStudioRightColumn(song);
      });
      slot.querySelectorAll<HTMLButtonElement>('[data-stage2-dot]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const di = Number(btn.dataset.stage2Dot) || 0;
          activeLineIdx = Math.max(0, Math.min(effLines.length - 1, di));
          const l = effLines[activeLineIdx];
          if (l && song.youtubeVideoId) seekVideoToLine(l, true);
          renderStudioRightColumn(song);
        });
      });
      slot.querySelectorAll<HTMLButtonElement>('[data-song-font-size]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const sz = btn.dataset.songFontSize as 'sm' | 'md' | 'lg';
          if (!sz || sz === lyricFontSize) return;
          lyricFontSize = sz;
          safeStorageSetItem(fontSizeStorageKey, sz, 'SongLab:fontSize');
          renderStudioRightColumn(song);
        });
      });
      slot.querySelectorAll<HTMLElement>('[data-song-jump-first]').forEach((el) => {
        el.addEventListener('click', () => {
          const first = effLines[0];
          if (!first) return;
          activeLineIdx = 0;
          seekVideoToLine(first, true);
          renderStudioRightColumn(song);
        });
      });
      slot.querySelectorAll<HTMLButtonElement>('[data-song-seek-line]').forEach((btn) => {
        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const i = Number(btn.dataset.songSeekLine) || 0;
          const l = effLines[i];
          if (!l) return;
          activeLineIdx = i;
          seekVideoToLine(l, true);
          renderStudioRightColumn(song);
        });
      });
      slot.querySelectorAll<HTMLButtonElement>('[data-song-speak-line]').forEach((btn) => {
        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const i = Number(btn.dataset.songSpeakLine) || 0;
          const l = effLines[i];
          if (!l) return;
          activeLineIdx = i;
          pauseYoutubeForVoiceClarity();
          speakTargetText(l.text, 0.9);
          renderStudioRightColumn(song);
        });
      });
      slot.querySelectorAll<HTMLButtonElement>('[data-song-token]').forEach((btn) => {
        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const [liStr, tiStr] = (btn.dataset.songToken ?? '').split(':');
          const l = effLines[Number(liStr)];
          const tok = l?.tokens[Number(tiStr)];
          if (!l || !tok) return;
          activeLineIdx = Number(liStr);
          selectedToken = { token: tok, line: l };
          srsToast = '';
          customMeaningDraft = '';
          pauseYoutubeForVoiceClarity();
          speakTargetText(tok.text, 0.88);
          renderStudioRightColumn(song);
        });
      });
      slot.querySelectorAll<HTMLElement>('[data-song-line-idx]').forEach((el) => {
        el.addEventListener('click', () => {
          const i = Number(el.dataset.songLineIdx) || 0;
          const l = effLines[i];
          if (!l) return;
          activeLineIdx = i;
          if (song.youtubeVideoId) seekVideoToLine(l, true);
          else speakTargetText(l.text, 0.9);
          renderStudioRightColumn(song);
        });
      });
      return;
    }

    // CHẾ ĐỘ 2: LUYỆN HÁT ĐÁP LỜI & CHẤM MIC (CALL-AND-RESPONSE — 0 VỌNG LOA, CHẤM 65/25/10)
    if (activeTab === 'sing') {
      const effLines = getEffectiveLines(song);
      const curL = effLines[activeLineIdx] ?? effLines[0];
      slot.innerHTML = `
        <section class="clay-card" data-song-sing-panel style="padding:20px;display:flex;flex-direction:column;gap:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="yw-room-pill">Luyện Hát Đáp Lời (Call-and-Response · 0 vọng loa)</span>
            <span style="font-size:12px;font-weight:700;color:var(--ac-muted);">Câu ${activeLineIdx + 1}/${effLines.length} · Chấm 65% lời không thanh + 25% nhịp + 10% cao độ</span>
          </div>
          ${
            curL
              ? `<div style="padding:16px;border-radius:14px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);text-align:center;">
                   <div class="${lang === 'zh' ? 'hanzi' : lang === 'ja' ? 'ja-text' : ''}" style="font-size:26px;font-weight:800;color:var(--ac-ink);line-height:1.45;">
                     ${escapeHtml(lang === 'zh' ? formatHanziForDisplay(curL.text) : curL.text)}
                   </div>
                   ${showPhonetics ? `<div class="pinyin" style="font-size:14px;margin-top:4px;">${curL.tokens.map((t) => (lang === 'zh' ? colorizeTonePinyin(t.phonetic) : escapeHtml(t.phonetic))).join(' ')}</div>` : ''}
                   ${curL.translationVi ? `<div style="font-size:13px;color:var(--ac-muted);margin-top:5px;">${escapeHtml(curL.translationVi)}</div>` : ''}
                   ${curL.singGuideVi ? `<div style="font-size:12px;color:var(--ac-brand-text);font-weight:700;margin-top:6px;">${escapeHtml(curL.singGuideVi)}</div>` : ''}
                   <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin-top:12px;">
                     <button type="button" class="btn btn-sm btn-soft" data-sing-prev ${activeLineIdx <= 0 ? 'disabled' : ''}>← Câu trước</button>
                     <button type="button" class="btn btn-sm btn-listen" data-sing-hear-sample>${UI_STROKE_ICONS.soundOn} Nghe mẫu câu này</button>
                     <button type="button" class="btn btn-sm btn-comm" data-sing-record-btn>${singListening ? '⏹ Đang nghe... bấm để chấm' : '🎤 Hát & Chấm điểm ngay'}</button>
                     <button type="button" class="btn btn-sm btn-soft" data-sing-next ${activeLineIdx >= effLines.length - 1 ? 'disabled' : ''}>Câu sau →</button>
                   </div>
                 </div>`
              : ''
          }
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <input type="text" data-sing-manual-input value="${escapeHtml(singTranscript)}" placeholder="Hoặc gõ/chỉnh lời vừa hát để kiểm tra AutoSegmentMatcher..." style="flex:1;min-width:200px;padding:9px 12px;border-radius:11px;border:1px solid var(--ac-border-strong);background:var(--ac-surface);color:var(--ac-ink);font-size:13.5px;" />
            <button type="button" class="btn btn-sm btn-soft" data-sing-grade-manual>Chấm câu này</button>
          </div>
          ${singMatchedNote ? `<div style="font-size:12.5px;font-weight:700;color:var(--ac-brand-text);">${escapeHtml(singMatchedNote)}</div>` : ''}
          ${
            singGrade
              ? `<div data-sing-grade-result style="padding:14px 16px;border-radius:14px;background:var(--ac-brand-soft);border:1.5px solid var(--ac-brand);">
                   <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
                     <strong style="font-size:18px;color:var(--ac-ink);">Điểm hát: ${singGrade.totalScore}/100</strong>
                     <span style="font-size:12.5px;font-weight:800;color:var(--ac-brand-text);">${escapeHtml(singGrade.verdictVi)}</span>
                   </div>
                   <div style="font-size:12.5px;color:var(--ac-ink-2);margin-top:6px;">
                     Lời không thanh điệu: <strong>${singGrade.lyricsScore}/65</strong> · Khớp nhịp: <strong>${singGrade.rhythmScore}/25</strong> · Ổn định cao độ: <strong>${singGrade.pitchBonus}/10</strong>
                   </div>
                   <div style="font-size:12px;color:var(--ac-muted);margin-top:4px;">${escapeHtml(singGrade.tipVi)}</div>
                 </div>`
              : ''
          }
        </section>
      `;

      const runGrade = (spoken: string, elapsedSec: number) => {
        const seg = matchSpokenSegment(spoken, effLines, lang);
        const targetLine = seg.matchedLine ?? curL;
        if (seg.matchedLineIdx >= 0 && seg.matchedLineIdx !== activeLineIdx) {
          activeLineIdx = seg.matchedLineIdx;
          singMatchedNote = `AutoSegmentMatcher: tự động nhận diện bạn đang hát Câu ${seg.matchedLineIdx + 1}/${effLines.length} (khớp ${Math.round(seg.confidence * 100)}%).`;
        } else {
          singMatchedNote = `Đang chấm khớp với Câu ${activeLineIdx + 1}/${effLines.length}.`;
        }
        if (targetLine) {
          singGrade = gradeSingingAttempt({
            lang,
            expectedText: targetLine.text,
            transcript: spoken,
            expectedDurationSec: Math.max(2, targetLine.endSec - targetLine.startSec),
            actualDurationSec: elapsedSec,
          });
        }
        renderStudioRightColumn(song);
      };

      slot.querySelector('[data-sing-prev]')?.addEventListener('click', () => {
        activeLineIdx = Math.max(0, activeLineIdx - 1);
        singGrade = null;
        renderStudioRightColumn(song);
      });
      slot.querySelector('[data-sing-next]')?.addEventListener('click', () => {
        activeLineIdx = Math.min(effLines.length - 1, activeLineIdx + 1);
        singGrade = null;
        renderStudioRightColumn(song);
      });
      slot.querySelector('[data-sing-hear-sample]')?.addEventListener('click', () => {
        if (curL) speakTargetText(curL.text, 0.85);
      });
      slot.querySelector('[data-sing-grade-manual]')?.addEventListener('click', () => {
        const inp = slot.querySelector<HTMLInputElement>('[data-sing-manual-input]');
        const val = inp?.value.trim() ?? '';
        singTranscript = val;
        if (!val) return;
        const expDur = curL ? Math.max(2, curL.endSec - curL.startSec) : 5;
        runGrade(val, expDur);
      });
      slot.querySelector('[data-sing-record-btn]')?.addEventListener('click', () => {
        // Call-and-Response: tạm dừng YouTube hoàn toàn trước khi mở mic để 0 vọng loa
        try {
          ytPlayer?.pauseVideo?.();
        } catch {}
        stopLangSpeech();
        const SR = (window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any }).SpeechRecognition
          || (window as unknown as { webkitSpeechRecognition?: new () => any }).webkitSpeechRecognition;
        if (!SR) {
          singMatchedNote = 'Trình duyệt này chưa hỗ trợ Web Speech — bạn có thể gõ nhanh lời vào ô trên để thử thuật toán chấm hát.';
          renderStudioRightColumn(song);
          return;
        }
        if (singListening) {
          singListening = false;
          renderStudioRightColumn(song);
          return;
        }
        singListening = true;
        singStartTs = Date.now();
        singMatchedNote = 'Đang thu âm (nhạc nền đã tự tắt để tránh vọng loa)...';
        renderStudioRightColumn(song);
        try {
          const rec = new SR();
          rec.lang = lang === 'zh' ? 'zh-CN' : lang === 'ja' ? 'ja-JP' : 'en-US';
          rec.interimResults = false;
          rec.maxAlternatives = 1;
          rec.onresult = (ev: any) => {
            const spoken = String(ev?.results?.[0]?.[0]?.transcript ?? '').trim();
            singListening = false;
            singTranscript = spoken;
            const elapsed = Math.max(1, (Date.now() - singStartTs) / 1000);
            runGrade(spoken, elapsed);
          };
          rec.onerror = () => {
            singListening = false;
            singMatchedNote = 'Chưa nghe rõ giọng hát — hãy hát sát micro hơn hoặc thử lại nhé.';
            renderStudioRightColumn(song);
          };
          rec.onend = () => {
            if (singListening) {
              singListening = false;
              renderStudioRightColumn(song);
            }
          };
          rec.start();
        } catch {
          singListening = false;
          renderStudioRightColumn(song);
        }
      });
      return;
    }

    // CHẾ ĐỘ 3: ĐIỀN TỪ ĐIỆP KHÚC (LINGOCLIP)
    const round = fillRounds[fillIdx];
    const correctTotal = fillRounds.filter((r) => r.isCorrect).length;
    if (fillFinished || !round) {
      slot.innerHTML = `
        <section class="clay-card" data-song-fill-done style="padding:28px 22px;text-align:center;">
          <span class="yw-room-pill" style="margin-bottom:8px;display:inline-flex;">Hoàn thành Điền từ điệp khúc</span>
          <h2 style="margin:6px 0;font-size:22px;font-weight:800;color:var(--ac-ink);">Đúng ${correctTotal}/${fillRounds.length} câu!</h2>
          <p style="margin:6px 0 18px;font-size:14px;color:var(--ac-muted);">
            ${fillXpAwarded ? 'Đã cộng +20 XP và đánh dấu hoàn thành bài hát này.' : 'Chơi lại để nhớ trọn điệp khúc hoặc quay lại chế độ Nghe & Hát.'}
          </p>
          <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm btn-soft" data-fill-restart>Làm lại</button>
            <button type="button" class="btn btn-sm btn-comm" data-song-back-karaoke>Về Nghe &amp; Hát →</button>
          </div>
        </section>
      `;
      slot.querySelector('[data-fill-restart]')?.addEventListener('click', () => {
        fillRounds = buildFillRounds(song);
        fillIdx = 0;
        fillFinished = false;
        renderStudioRightColumn(song);
      });
      slot.querySelector('[data-song-back-karaoke]')?.addEventListener('click', () => {
        activeTab = 'karaoke';
        renderStudioRightColumn(song);
      });
      return;
    }

    const blankedSentence = round.line.text.replace(round.targetToken.text, ' ______ ');
    slot.innerHTML = `
      <section class="clay-card" data-song-fill-card style="padding:22px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px;">
          <span class="yw-room-pill">Điền từ điệp khúc · Câu ${fillIdx + 1}/${fillRounds.length}</span>
          <span style="font-size:12.5px;font-weight:800;color:var(--ac-brand-text);">Đúng: ${correctTotal}</span>
        </div>
        <div style="padding:18px 16px;border-radius:16px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);text-align:center;margin-bottom:14px;">
          <div class="${lang === 'zh' ? 'hanzi' : lang === 'ja' ? 'ja-text' : ''}" style="font-size:23px;font-weight:800;color:var(--ac-ink);line-height:1.55;">
            ${escapeHtml(round.picked ? round.line.text : blankedSentence)}
          </div>
          <div style="font-size:13.5px;color:var(--ac-muted);margin-top:6px;">${escapeHtml(round.line.translationVi)}</div>
          <div style="margin-top:12px;display:flex;justify-content:center;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm btn-listen" data-fill-play="0.9">${UI_STROKE_ICONS.speaker} Nghe câu này</button>
            <button type="button" class="btn btn-sm btn-soft" data-fill-play="0.72">Nghe chậm 0.72×</button>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;">
          ${round.options
            .map((opt) => {
              const isCorrectOpt = opt === round.targetToken.text.trim();
              const isPicked = round.picked === opt;
              let styleExtra = '';
              if (round.picked) {
                if (isCorrectOpt) styleExtra = 'border-color:var(--ac-brand);background:var(--ac-brand-soft);color:var(--ac-brand-text);';
                else if (isPicked) styleExtra = 'border-color:var(--ac-err);background:var(--ac-err-soft);color:var(--ac-err-deep);';
              }
              return `<button type="button" class="yw-match-card" data-fill-opt="${escapeHtml(opt)}" ${round.picked ? 'disabled' : ''} style="padding:12px 14px;font-size:16px;font-weight:800;${styleExtra}">${escapeHtml(lang === 'zh' ? formatHanziForDisplay(opt) : opt)}</button>`;
            })
            .join('')}
        </div>
        ${
          round.picked
            ? `<div style="margin-top:14px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:11px 14px;border-radius:13px;background:${round.isCorrect ? 'var(--ac-brand-soft)' : 'var(--ac-err-soft)'};">
                <div style="font-size:13.5px;font-weight:800;color:${round.isCorrect ? 'var(--ac-brand-text)' : 'var(--ac-err-deep)'};">
                  ${round.isCorrect ? 'Chuẩn xác!' : `Đáp án đúng: ${escapeHtml(round.targetToken.text)} (${escapeHtml(round.targetToken.meaningVi)})`}
                </div>
                <button type="button" class="btn btn-sm btn-comm" data-fill-next>${fillIdx + 1 >= fillRounds.length ? 'Xem kết quả →' : 'Câu tiếp theo →'}</button>
              </div>`
            : ''
        }
      </section>
    `;

    slot.querySelectorAll<HTMLButtonElement>('[data-fill-play]').forEach((btn) => {
      btn.addEventListener('click', () => speakTargetText(round.line.text, Number(btn.dataset.fillPlay) || 0.9));
    });
    slot.querySelectorAll<HTMLButtonElement>('[data-fill-opt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (round.picked) return;
        const opt = btn.dataset.fillOpt ?? '';
        round.picked = opt;
        round.isCorrect = opt === round.targetToken.text.trim();
        audioService.playSfx(round.isCorrect ? 'ok' : 'err');
        renderStudioRightColumn(song);
      });
    });
    slot.querySelector('[data-fill-next]')?.addEventListener('click', async () => {
      if (fillIdx + 1 >= fillRounds.length) {
        fillFinished = true;
        if (!fillXpAwarded) {
          fillXpAwarded = true;
          markSongCompleted(song.id);
          await recordStudyActivity({
            xpEarned: 20,
            source: 'lab',
            activityKey: `song:${song.id}`,
          }).catch(() => {});
        }
      } else {
        fillIdx += 1;
      }
      renderStudioRightColumn(song);
    });
  };

  const renderSongStudio = (song: SongLessonItem) => {
    if (!studioShellMounted) {
      studioShellMounted = true;
      const knownPct = computeKnownPercentForSong(song, allCards);
      body.innerHTML = `
        <div data-song-studio="${escapeHtml(song.id)}">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px;">
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
              <a href="${baseHref}" class="btn btn-sm btn-soft">← Kho bài hát</a>
              <div>
                <h1 style="margin:0;font-size:20px;font-weight:900;color:var(--ac-ink);">${escapeHtml(song.title)}</h1>
                <div style="font-size:12.5px;color:var(--ac-muted);">${escapeHtml(song.artist)} · ${escapeHtml(song.trendBadge)} · Đã quen ${knownPct}% từ</div>
              </div>
            </div>
            <div class="yc-seg-tabs" role="tablist" aria-label="Chế độ học bài hát">
              <button type="button" role="tab" aria-selected="true" class="yc-seg-tab is-active" data-song-tab="karaoke">Nghe &amp; Hát</button>
              <button type="button" role="tab" aria-selected="false" class="yc-seg-tab" data-song-tab="sing">Chấm hát Mic</button>
              <button type="button" role="tab" aria-selected="false" class="yc-seg-tab" data-song-tab="fill">Điền từ điệp khúc</button>
            </div>
          </div>

          <div class="yc-song-theater">
            <div class="yc-song-player-col">
              <section class="clay-card" style="padding:14px;display:flex;flex-direction:column;gap:12px;">
                ${
                  song.youtubeVideoId
                    ? `<div class="yc-song-player-frame" data-yt-player-host></div>`
                    : `<div style="padding:18px;border-radius:14px;background:var(--ac-bg-soft);text-align:center;font-size:13px;color:var(--ac-muted);">Bài hát này luyện bằng giọng mẫu chuẩn từng câu ở bảng lời.</div>`
                }
                <div data-song-video-error style="display:none;font-size:12px;color:var(--ac-warn);font-weight:700;"></div>

                ${
                  song.youtubeVideoId
                    ? `<div class="yc-song-vol-bar" data-song-volume-bar>
                         <button type="button" class="btn btn-sm btn-soft" data-song-mute-toggle aria-pressed="false" style="padding:4px 9px;min-height:28px;font-size:11.5px;white-space:nowrap;">🔊 Tắt nhạc</button>
                         <input type="range" min="0" max="100" step="5" value="${musicVolume}" data-song-volume-slider aria-label="Âm lượng nhạc nền" style="flex:1;min-width:90px;accent-color:var(--ac-brand);cursor:pointer;" />
                         <span data-song-volume-label style="font-size:11.5px;font-weight:800;color:var(--ac-muted);min-width:34px;text-align:right;">${musicVolume}%</span>
                       </div>
                       ${
                         isAppleTouchDevice
                           ? `<div data-song-ios-vol-note style="font-size:11px;color:var(--ac-muted);line-height:1.4;margin-top:-6px;">iPadOS/iOS khóa kéo âm lượng YouTube trong Safari — bấm <strong>🔇 Tắt nhạc</strong> nhanh ở trên hoặc dùng nút âm lượng cạnh máy (chạm từng chữ sẽ tự tạm dừng nhạc để nghe giọng đọc rõ).</div>`
                           : ''
                       }`
                    : ''
                }

                <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                  ${song.youtubeVideoId ? `<button type="button" class="btn btn-sm btn-comm" data-song-jump-hook>▶ Hát từ câu 1</button>` : ''}
                  <button type="button" class="btn btn-sm btn-soft" data-song-loop-toggle aria-pressed="false">${LOOP_SVG} <span>Lặp câu</span></button>
                  <button type="button" class="btn btn-sm btn-soft" data-song-rate="0.75">0.75×</button>
                  <button type="button" class="btn btn-sm btn-soft" data-song-rate="0.85">0.85×</button>
                  <button type="button" class="btn btn-sm btn-comm" data-song-rate="1">1.0×</button>
                  <button type="button" class="btn btn-sm ${showPhonetics ? 'btn-comm' : 'btn-soft'}" data-song-toggle-ph></button>
                  <button type="button" class="btn btn-sm ${showTranslation ? 'btn-comm' : 'btn-soft'}" data-song-toggle-tr></button>
                  <button type="button" class="btn btn-sm btn-soft" data-song-toggle-sync-tools>⚙ Nhịp / LRC</button>
                </div>

                <div data-song-sync-tools style="display:none;gap:6px;flex-wrap:wrap;align-items:center;padding:8px 10px;border-radius:12px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);">
                  <button type="button" class="btn btn-sm btn-soft" data-song-offset-delta="0.5" title="Đẩy lời sớm hơn 0.5 giây">Lời sớm +0.5s</button>
                  <span data-song-offset-label style="font-size:11.5px;font-weight:800;color:var(--ac-muted);min-width:36px;text-align:center;">${syncOffsetSec >= 0 ? '+' : ''}${syncOffsetSec.toFixed(1)}s</span>
                  <button type="button" class="btn btn-sm btn-soft" data-song-offset-delta="-0.5" title="Lùi lời chậm hơn 0.5 giây">Lời trễ -0.5s</button>
                  ${song.youtubeVideoId ? `<button type="button" class="btn btn-sm btn-listen" data-song-snap-sync title="Bấm đúng lúc ca sĩ hát vào câu đang chọn để khớp cả bài">⚡ Khớp ngay</button>` : ''}
                  <button type="button" class="btn btn-sm btn-soft" data-song-toggle-lrc>Nhập LRC</button>
                </div>

                <div data-song-lrc-box style="display:none;padding:10px;border-radius:12px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);">
                  <div style="font-size:11.5px;font-weight:800;color:var(--ac-ink);margin-bottom:5px;">Dán lời chuẩn định dạng LRC ([mm:ss.xx]) để tự đồng bộ 60fps:</div>
                  <textarea data-song-lrc-textarea rows="3" placeholder="[00:14.00] 你问我爱你有多深&#10;[00:21.50] 我爱你有几分" style="width:100%;box-sizing:border-box;padding:7px 9px;border-radius:9px;border:1px solid var(--ac-border-strong);background:var(--ac-surface);color:var(--ac-ink);font-size:12px;font-family:monospace;"></textarea>
                  <div style="display:flex;gap:6px;margin-top:6px;">
                    <button type="button" class="btn btn-sm btn-comm" data-song-apply-lrc>Áp dụng LRC</button>
                    <button type="button" class="btn btn-sm btn-soft" data-song-reset-lrc>Khôi phục gốc</button>
                  </div>
                </div>

                <div data-song-inspector-slot></div>
              </section>
            </div>

            <div data-song-dynamic-slot></div>
          </div>
        </div>
      `;

      body.querySelectorAll<HTMLButtonElement>('[data-song-tab]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const next = btn.dataset.songTab as SingTab;
          if (!next || next === activeTab) return;
          activeTab = next;
          audioService.playSfx('tap');
          renderStudioRightColumn(song);
        });
      });
      body.querySelectorAll<HTMLButtonElement>('[data-song-rate]').forEach((btn) => {
        btn.addEventListener('click', () => {
          playbackRate = (Number(btn.dataset.songRate) || 1) as 0.75 | 0.85 | 1;
          try {
            ytPlayer?.setPlaybackRate?.(playbackRate);
          } catch {
            // ignore
          }
          syncControlBarState(song);
        });
      });
      body.querySelector('[data-song-loop-toggle]')?.addEventListener('click', () => {
        loopCurrentLine = !loopCurrentLine;
        audioService.playSfx('toggle');
        if (loopCurrentLine && song.lines[activeLineIdx]) {
          seekVideoToLine(song.lines[activeLineIdx], true);
        }
        syncControlBarState(song);
      });
      body.querySelector('[data-song-toggle-ph]')?.addEventListener('click', () => {
        showPhonetics = !showPhonetics;
        if (lang !== 'zh') setLangHintsPreference(lang, showPhonetics);
        audioService.playSfx('toggle');
        renderStudioRightColumn(song);
      });
      body.querySelector('[data-song-toggle-tr]')?.addEventListener('click', () => {
        showTranslation = !showTranslation;
        audioService.playSfx('toggle');
        renderStudioRightColumn(song);
      });
      body.querySelector('[data-song-mute-toggle]')?.addEventListener('click', () => {
        musicMuted = !musicMuted;
        if (!musicMuted && musicVolume === 0) musicVolume = 40;
        applyYoutubeVolumeState();
        syncControlBarState(song);
      });
      body.querySelector<HTMLInputElement>('[data-song-volume-slider]')?.addEventListener('input', (ev) => {
        const val = Math.max(0, Math.min(100, Number((ev.target as HTMLInputElement).value) || 0));
        musicVolume = val;
        musicMuted = val === 0;
        safeStorageSetItem(volumeStorageKey, String(val), 'SongLab:volume');
        applyYoutubeVolumeState();
        syncControlBarState(song);
      });
      body.querySelector('[data-song-toggle-sync-tools]')?.addEventListener('click', () => {
        syncToolsOpen = !syncToolsOpen;
        const box = body.querySelector<HTMLElement>('[data-song-sync-tools]');
        if (box) box.style.display = syncToolsOpen ? 'flex' : 'none';
      });
      body.querySelector('[data-song-jump-hook]')?.addEventListener('click', () => {
        const eff = getEffectiveLines(song);
        if (!eff[0]) return;
        activeLineIdx = 0;
        seekVideoToLine(eff[0], true);
        renderStudioRightColumn(song);
      });
      body.querySelector('[data-song-snap-sync]')?.addEventListener('click', () => {
        const eff = getEffectiveLines(song);
        const targetLine = eff[activeLineIdx] ?? eff[0];
        if (!targetLine || !ytPlayer?.getCurrentTime) return;
        try {
          const curYt = ytPlayer.getCurrentTime() ?? 0;
          syncOffsetSec = Math.max(-60, Math.min(60, Math.round((targetLine.startSec - curYt) * 10) / 10));
          safeStorageSetItem(syncOffsetStorageKey(song.id), String(syncOffsetSec), 'SongLab:offset');
          audioService.playSfx('ok');
          syncControlBarState(song);
        } catch {
          // ignore
        }
      });
      body.querySelectorAll<HTMLButtonElement>('[data-song-offset-delta]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const delta = Number(btn.dataset.songOffsetDelta) || 0;
          syncOffsetSec = Math.max(-60, Math.min(60, Math.round((syncOffsetSec + delta) * 10) / 10));
          safeStorageSetItem(syncOffsetStorageKey(song.id), String(syncOffsetSec), 'SongLab:offset');
          syncControlBarState(song);
        });
      });
      body.querySelector('[data-song-toggle-lrc]')?.addEventListener('click', () => {
        lrcPanelOpen = !lrcPanelOpen;
        const box = body.querySelector<HTMLElement>('[data-song-lrc-box]');
        if (box) box.style.display = lrcPanelOpen ? 'block' : 'none';
      });
      body.querySelector('[data-song-apply-lrc]')?.addEventListener('click', () => {
        const ta = body.querySelector<HTMLTextAreaElement>('[data-song-lrc-textarea]');
        const parsed = parseLrcText(ta?.value ?? '', lang);
        if (parsed.length > 0) {
          customLrcLines = parsed;
          activeLineIdx = 0;
          lrcPanelOpen = false;
          const box = body.querySelector<HTMLElement>('[data-song-lrc-box]');
          if (box) box.style.display = 'none';
          renderStudioRightColumn(song);
        }
      });
      body.querySelector('[data-song-reset-lrc]')?.addEventListener('click', () => {
        customLrcLines = null;
        activeLineIdx = 0;
        renderStudioRightColumn(song);
      });

      void mountYoutubePlayer(song);
    }
    renderStudioRightColumn(song);
  };

  const classifySongMood = (s: SongLessonItem): 'hot' | 'ballad' | 'ost' | 'classic' => {
    if (!s.youtubeVideoId) return 'classic';
    const hay = `${s.trendBadge} ${s.tempoLabel} ${s.focusSummaryVi}`.toLowerCase();
    if (/cổ phong|ost|nhạc phim|cổ trang|đồng dao/.test(hay)) return 'ost';
    if (/tiktok|douyin|viral|hot|trend/.test(hay)) return 'hot';
    if (/kinh điển|bất hủ|huyền thoại|classic/.test(hay)) return 'classic';
    return 'ballad';
  };

  const renderSongHub = () => {
    const completedSet = new Set(getCompletedSongIds());
    const allSongs = [...listSongsForLanguage(lang, ageBand), ...listPublicDomainChantsForLanguage(lang, ageBand)];
    const doneCount = allSongs.filter((s) => completedSet.has(s.id)).length;
    const q = hubSearchQuery.trim().toLowerCase();
    const filtered = allSongs.filter((s) => {
      if (hubStageFilter === '1' && s.levelStage !== 1) return false;
      if (hubStageFilter === '2' && s.levelStage < 2) return false;
      if (lang === 'zh' && hubMoodFilter !== 'all' && classifySongMood(s) !== hubMoodFilter) return false;
      if (q && !`${s.title} ${s.artist} ${s.titleVi ?? ''} ${s.trendBadge}`.toLowerCase().includes(q)) return false;
      return true;
    });

    body.innerHTML = `
      <div data-song-hub>
        ${renderMediaHubNavHtml(lang, 'songs', { hideSongs: ageBand === '4-6' })}

        <section class="clay-card yc-song-hub-toolbar">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px;">
            <div>
              <h1 style="margin:0;font-size:20px;font-weight:900;color:var(--ac-ink);">Kho bài hát Karaoke song ngữ (${allSongs.length} bài)</h1>
              <div style="font-size:12.5px;color:var(--ac-muted);margin-top:2px;">Đã hoàn thành ${doneCount}/${allSongs.length} bài · Chọn bài để hát theo video gốc, chạm từng chữ tra nghĩa &amp; điền từ điệp khúc.</div>
            </div>
            <div class="ac-search-wrap" style="max-width:300px;flex:1;min-width:210px;">
              <span class="ac-search-icon" aria-hidden="true">${UI_STROKE_ICONS.search}</span>
              <input type="search" data-song-search class="ac-search-input" value="${escapeHtml(hubSearchQuery)}" placeholder="Tìm tên bài hát, tên Việt, ca sĩ…" />
            </div>
          </div>

          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between;">
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm ${hubStageFilter === 'all' ? 'btn-comm' : 'btn-soft'}" data-song-stage-filter="all">Tất cả (${allSongs.length})</button>
              <button type="button" class="btn btn-sm ${hubStageFilter === '1' ? 'btn-comm' : 'btn-soft'}" data-song-stage-filter="1">Dễ hát (Chặng 1)</button>
              <button type="button" class="btn btn-sm ${hubStageFilter === '2' ? 'btn-comm' : 'btn-soft'}" data-song-stage-filter="2">Trung cấp (Chặng 2+)</button>
            </div>
            ${
              lang === 'zh'
                ? `<div style="display:flex;gap:5px;flex-wrap:wrap;" role="group" aria-label="Lọc thể loại nhạc">
                    <button type="button" class="btn btn-sm ${hubMoodFilter === 'all' ? 'btn-listen' : 'btn-soft'}" data-song-mood-filter="all">Mọi thể loại</button>
                    <button type="button" class="btn btn-sm ${hubMoodFilter === 'hot' ? 'btn-listen' : 'btn-soft'}" data-song-mood-filter="hot">Hot TikTok / Douyin</button>
                    <button type="button" class="btn btn-sm ${hubMoodFilter === 'ballad' ? 'btn-listen' : 'btn-soft'}" data-song-mood-filter="ballad">Ballad dễ hát</button>
                    <button type="button" class="btn btn-sm ${hubMoodFilter === 'ost' ? 'btn-listen' : 'btn-soft'}" data-song-mood-filter="ost">Cổ phong / OST</button>
                    <button type="button" class="btn btn-sm ${hubMoodFilter === 'classic' ? 'btn-listen' : 'btn-soft'}" data-song-mood-filter="classic">Kinh điển &amp; Offline</button>
                  </div>`
                : ''
            }
          </div>
        </section>

        <div class="yc-song-hub-grid">
          ${
            filtered.length === 0
              ? `<div class="clay-card" style="grid-column:1/-1;padding:32px;text-align:center;color:var(--ac-muted);">
                  Không tìm thấy bài hát phù hợp bộ lọc hiện tại. Thử đổi thể loại hoặc xoá từ khoá tìm kiếm nhé.
                </div>`
              : filtered
                  .map((s) => {
                    const isDone = completedSet.has(s.id);
                    const knownPct = computeKnownPercentForSong(s, allCards);
                    const thumbUrl = s.youtubeVideoId
                      ? `https://i.ytimg.com/vi/${encodeURIComponent(s.youtubeVideoId)}/hqdefault.jpg`
                      : '';
                    return `
                      <a href="${baseHref}/${encodeURIComponent(s.id)}" class="clay-card yc-song-card ${isDone ? 'is-done' : ''}" data-song-card="${escapeHtml(s.id)}">
                        <div class="yc-song-cover">
                          ${
                            thumbUrl
                              ? `<img class="yc-song-cover-img" src="${thumbUrl}" alt="${escapeHtml(s.title)}" loading="lazy" decoding="async" />`
                              : `<div class="yc-song-cover-fallback" aria-hidden="true">${escapeHtml(s.title.slice(0, 2))}</div>`
                          }
                          <div class="yc-song-cover-scrim" aria-hidden="true"></div>
                          <div class="yc-song-cover-top">
                            <span class="yc-song-cover-pill">${escapeHtml(s.trendBadge)}</span>
                            <span class="yc-song-cover-pill ${isDone ? 'is-done' : ''}">${isDone ? '✓ Đã học' : `${s.lines.length} câu`}</span>
                          </div>
                          <div class="yc-song-cover-bottom">
                            <span class="yc-song-cover-pill">${s.levelStage === 1 ? 'Dễ hát' : 'Trung cấp'} · ${s.bpm} BPM</span>
                            <span class="yc-song-play-dot" aria-hidden="true">▶</span>
                          </div>
                        </div>
                        <div class="yc-song-card-body">
                          <div class="yc-song-title-row">
                            <span class="${lang === 'zh' ? 'hanzi' : lang === 'ja' ? 'ja-text' : ''} yc-song-title">${escapeHtml(lang === 'zh' ? formatHanziForDisplay(s.title) : s.title)}</span>
                            ${s.titleVi ? `<span class="yc-song-title-vi">${escapeHtml(s.titleVi)}</span>` : ''}
                          </div>
                          <div class="yc-song-artist">${escapeHtml(s.artist)}</div>
                          <div class="yc-song-summary">${escapeHtml(s.focusSummaryVi)}</div>
                          <div class="yc-song-card-foot">
                            <div style="flex:1;min-width:110px;">
                              <div style="display:flex;justify-content:space-between;font-size:11.5px;font-weight:700;color:var(--ac-muted);margin-bottom:4px;">
                                <span>Độ quen từ</span>
                                <span style="color:var(--ac-brand-text);">${knownPct}%</span>
                              </div>
                              <div class="yc-song-known-bar" aria-hidden="true"><div class="yc-song-known-fill" style="width:${Math.max(4, knownPct)}%;"></div></div>
                            </div>
                            <span style="font-size:12.5px;font-weight:800;color:var(--ac-brand-text);white-space:nowrap;">Hát ngay →</span>
                          </div>
                        </div>
                      </a>
                    `;
                  })
                  .join('')
          }
        </div>
      </div>
    `;

    body.querySelectorAll<HTMLButtonElement>('[data-song-stage-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        hubStageFilter = (btn.dataset.songStageFilter as 'all' | '1' | '2') ?? 'all';
        renderSongHub();
      });
    });
    body.querySelectorAll<HTMLButtonElement>('[data-song-mood-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        hubMoodFilter = (btn.dataset.songMoodFilter as 'all' | 'hot' | 'ballad' | 'ost' | 'classic') ?? 'all';
        renderSongHub();
      });
    });
    body.querySelectorAll<HTMLImageElement>('.yc-song-cover-img').forEach((img) => {
      img.addEventListener('error', () => {
        if (img.src.includes('/hqdefault.jpg')) {
          img.src = img.src.replace('/hqdefault.jpg', '/mqdefault.jpg');
        } else {
          img.style.display = 'none';
        }
      });
    });
    const searchEl = body.querySelector<HTMLInputElement>('[data-song-search]');
    searchEl?.addEventListener('input', () => {
      hubSearchQuery = searchEl.value;
      renderSongHub();
      const refocused = body.querySelector<HTMLInputElement>('[data-song-search]');
      if (refocused) {
        refocused.focus();
        refocused.setSelectionRange(hubSearchQuery.length, hubSearchQuery.length);
      }
    });
  };

  if (activeSong) {
    renderSongStudio(activeSong);
  } else {
    renderSongHub();
  }

  return () => {
    disposed = true;
    destroyYtPlayer();
    audioService.stop();
    stopLangSpeech();
  };
}
