/**
 * Yubao SingLab — Học Ngoại Ngữ Qua Bài Hát Thực Chiến (`SongLabScreen.ts`):
 * - Nhúng trực tiếp video YouTube đã kiểm chứng phát mượt (player cố định không reload khi chạm chữ / đổi tab / bật Pinyin).
 * - 3 chế độ học liền mạch:
 *   1. Nghe & Hát Karaoke từng chữ (đồng bộ mốc giây, tốc độ 0.75×/0.85×/1.0×, lặp A–B từng câu, gõ nhịp BPM, chạm chữ tra Pinyin/IPA/nghĩa & lưu SRS)
 *   2. Hướng Dẫn Hát Từng Câu 4 bước (đọc chậm tách từng chữ nối tiếp, bản đồ lấy hơi | & ngân ~, phát lặp câu trên video gốc, thu giọng chấm phát âm)
 *   3. Luyện Tai Điền Từ kiểu LingoClip (+20 XP & đánh dấu hoàn thành)
 * - Kèm Xưởng Tự Thêm Bài Hát (BYO Song Studio): dán link YouTube + lời -> tự tách chữ & gắn Pinyin 4 thanh tức thì.
 */

import { renderAppShell } from '../components/AppShell';
import { UI_STROKE_ICONS } from '../components/uiFlags';
import {
  buildCustomSongFromInput,
  deleteCustomSong,
  findSongById,
  getCompletedSongIds,
  listSongsForLanguage,
  markSongCompleted,
  saveCustomSong,
  type SongLessonItem,
  type SongLyricLine,
  type SongLyricToken,
} from '../data/songCatalog';
import { isVoiceCloudAllowedForSettings, resolveEffectiveAgeBand } from '../services/ageBandPolicy';
import { audioService } from '../services/audioPlayer';
import type { ActiveLanguage, SrsCardRecord } from '../services/db';
import { getLangHintsPreference, setLangHintsPreference } from '../services/hintPreferenceStore';
import {
  getEnglishAccent,
  getJapaneseFuriganaEnabled,
  speakChineseTts,
  speakLangText,
  stopLangSpeech,
} from '../services/langSpeech';
import { recognizeLocalOrFallback } from '../services/localAsrEngine';
import {
  evaluatePhoneticPronunciation,
  renderPhoneticFeedbackHtml,
  type WeightedPhoneticScore,
} from '../services/phoneticScoringEngine';
import { createShadowRecorder, revokeRecordedAudio } from '../services/recorder';
import {
  getSpeechRecognitionCtor,
  isAppleTouchDevice,
  recognizeErrorMessage,
  startLiveSpeechCapture,
  type LiveSpeechCaptureHandle,
} from '../services/speechScore';
import {
  addCardToSrs,
  ensureProgress,
  ensureSettings,
  getAllCards,
  isPlaceholderMeaningVi,
  recordStudyActivity,
} from '../services/srsEngine';
import { formatHanziForDisplay } from '../utils/hanziScript';
import { escapeHtml } from '../utils/html';
import { renderJapaneseRubyHtml } from '../utils/japaneseFurigana';
import { colorizeTonePinyin } from '../utils/pinyinLookup';

type SingTab = 'karaoke' | 'coach' | 'fill';

interface YtPlayerLike {
  playVideo?: () => void;
  pauseVideo?: () => void;
  seekTo?: (sec: number, allowSeekAhead?: boolean) => void;
  setPlaybackRate?: (rate: number) => void;
  getCurrentTime?: () => number;
  getPlayerState?: () => number;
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
        onError?: (ev?: { data?: number }) => void;
      };
    },
  ) => YtPlayerLike;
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

const MUSIC_NOTE_SVG =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>';
const LOOP_SVG =
  '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>';
const SPARKLE_SVG =
  '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.9 5.3L19 10l-5.1 1.7L12 17l-1.9-5.3L5 10l5.1-1.7L12 3z"/></svg>';
const BEAT_SVG =
  '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v18"/><path d="M6 19h12"/><path d="M12 16l5-9"/></svg>';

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
  return rounds;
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
  ]);
  const ageBand = resolveEffectiveAgeBand(settings);
  const body = renderAppShell({ root, lang, progress, settings });
  const baseHref = lang === 'zh' ? '#/songs' : `#/${lang}/songs`;
  const langLabel = lang === 'zh' ? 'Tiếng Trung · Pinyin 4 thanh' : lang === 'en' ? 'Tiếng Anh · IPA & Nối âm' : 'Tiếng Nhật · Furigana & Mora';

  let disposed = false;
  let showByoComposer = false;
  let hubStageFilter: 'all' | '1' | '2' = 'all';
  let hubSearchQuery = '';
  let byoError = '';
  let byoTitle = '';
  let byoArtist = '';
  let byoYoutube = '';
  let byoLyrics = '';
  let byoStartSec = '0';

  const activeSong: SongLessonItem | undefined = songId ? findSongById(songId, lang, ageBand) : undefined;
  let activeTab: SingTab = 'karaoke';
  // Luôn ưu tiên bật Pinyin/IPA/Furigana mặc định khi học hát để người học đọc và hát theo được ngay
  let showPhonetics = lang === 'zh' ? true : getLangHintsPreference(lang) !== false;
  let showWordGloss = true;
  let playbackRate: 0.75 | 0.85 | 1 = 1;
  let activeLineIdx = 0;
  let loopCurrentLine = false;
  let shadowingMode = false;
  let shadowCountdownSec = 0;
  let shadowCountdownTimer: number | null = null;
  let videoError = '';
  let ytPlayer: YtPlayerLike | null = null;
  let ytSyncTimer: number | null = null;
  let ytMountedForSongId: string | null = null;
  let studioShellMounted = false;

  // Máy gõ nhịp Web Audio (BPM Metronome)
  let metronomeOn = false;
  let metronomeBeat = 0;
  let metronomeTimer: number | null = null;
  let metronomeCtx: AudioContext | null = null;

  // Chế độ đọc chậm tách từng chữ nối tiếp (Bước 1 trong Tab Hướng dẫn hát)
  let steppingWords = false;
  let steppingTokenIdx = -1;
  let stepWordTimer: number | null = null;

  // Thẻ giải nghĩa từ vừa chạm
  let selectedToken: { token: SongLyricToken; line: SongLyricLine } | null = null;
  const savedSrsKeys = new Set<string>(allCards.map((c) => c.hanzi.trim().toLowerCase()));
  let srsToast = '';
  let customMeaningDraft = '';

  // Chế độ Luyện đọc/hát từng câu (Tab 2)
  const recorder = createShadowRecorder();
  let isCapturingSpeech = false;
  let liveSpeechHandle: LiveSpeechCaptureHandle | null = null;
  let coachUsesRecorder = false;
  let preferLocalRecorderOnApple = false;
  let liveHeardText = '';
  let recordedUrl: string | null = null;
  let speechFeedback: { ok: boolean; heard: string; msgVi: string; phoneticScore?: WeightedPhoneticScore | null } | null = null;
  let playbackAudio: HTMLAudioElement | null = null;

  // Chế độ Điền từ LingoClip (Tab 3)
  let fillRounds: FillBlankRound[] = activeSong ? buildFillRounds(activeSong) : [];
  let fillIdx = 0;
  let fillFinished = false;
  let fillXpAwarded = false;

  const stopStepWords = () => {
    steppingWords = false;
    steppingTokenIdx = -1;
    if (stepWordTimer !== null) {
      window.clearTimeout(stepWordTimer);
      stepWordTimer = null;
    }
  };

  const playMetronomeClick = (accent: boolean) => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!metronomeCtx) metronomeCtx = new AudioCtx();
      if (metronomeCtx.state === 'suspended') void metronomeCtx.resume();
      const now = metronomeCtx.currentTime;
      const osc = metronomeCtx.createOscillator();
      const gain = metronomeCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(accent ? 880 : 620, now);
      gain.gain.setValueAtTime(accent ? 0.16 : 0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      osc.connect(gain);
      gain.connect(metronomeCtx.destination);
      osc.start(now);
      osc.stop(now + 0.06);
    } catch {
      // ignore AudioContext errors in restricted environments
    }
  };

  const updateMetronomeDotsDom = () => {
    body.querySelectorAll<HTMLElement>('[data-song-beat-dot]').forEach((dot) => {
      const idx = Number(dot.dataset.songBeatDot);
      const isOn = metronomeOn && idx === metronomeBeat;
      dot.style.background = isOn ? (idx === 0 ? '#0F766E' : '#0EA5E9') : 'rgba(15,23,42,0.14)';
      dot.style.transform = isOn ? 'scale(1.25)' : 'scale(1)';
    });
  };

  const stopMetronome = () => {
    metronomeOn = false;
    metronomeBeat = 0;
    if (metronomeTimer !== null) {
      window.clearInterval(metronomeTimer);
      metronomeTimer = null;
    }
    updateMetronomeDotsDom();
  };

  const startMetronome = (bpm: number) => {
    stopMetronome();
    metronomeOn = true;
    const effBpm = Math.max(45, Math.min(200, Math.round((bpm || 90) * playbackRate)));
    const intervalMs = Math.round(60_000 / effBpm);
    metronomeBeat = 0;
    playMetronomeClick(true);
    updateMetronomeDotsDom();
    metronomeTimer = window.setInterval(() => {
      if (disposed || !metronomeOn) return;
      metronomeBeat = (metronomeBeat + 1) % 4;
      playMetronomeClick(metronomeBeat === 0);
      updateMetronomeDotsDom();
    }, intervalMs);
  };

  const updateShadowBannerDom = () => {
    const banner = body.querySelector<HTMLElement>('[data-song-shadow-banner]');
    if (!banner) return;
    if (shadowingMode && shadowCountdownSec > 0 && activeSong) {
      banner.hidden = false;
      banner.textContent = `🎤 Nhịp đọc đuổi Câu ${activeLineIdx + 1}/${activeSong.lines.length} — hát to theo lời ngay! Tự phát câu tiếp sau ${shadowCountdownSec}s…`;
    } else if (shadowingMode) {
      banner.hidden = false;
      banner.textContent = '🎤 Chế độ Đọc đuổi 2 nhịp đang bật — video tự dừng cuối mỗi câu để bạn hát lại rồi mới chạy tiếp.';
    } else {
      banner.hidden = true;
      banner.textContent = '';
    }
  };

  const stopShadowPause = () => {
    shadowCountdownSec = 0;
    if (shadowCountdownTimer !== null) {
      window.clearInterval(shadowCountdownTimer);
      shadowCountdownTimer = null;
    }
    updateShadowBannerDom();
  };

  const stopPlayerSync = () => {
    stopShadowPause();
    if (ytSyncTimer !== null) {
      window.clearInterval(ytSyncTimer);
      ytSyncTimer = null;
    }
  };

  const destroyYtPlayer = () => {
    stopPlayerSync();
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

  const stopMicAndPlayback = () => {
    stopStepWords();
    if (liveSpeechHandle) {
      try {
        liveSpeechHandle.abort();
      } catch {
        // ignore
      }
      liveSpeechHandle = null;
    }
    if (isCapturingSpeech || coachUsesRecorder || recorder.activePipeline !== 'none') {
      isCapturingSpeech = false;
      const hadRec = coachUsesRecorder;
      coachUsesRecorder = false;
      if (hadRec || recorder.activePipeline !== 'none') {
        void recorder
          .stop()
          .then((u) => {
            if (u) revokeRecordedAudio(u);
          })
          .catch(() => null);
      }
    }
    if (playbackAudio) {
      try {
        playbackAudio.pause();
      } catch {
        // ignore
      }
      playbackAudio = null;
    }
  };

  const speakTargetText = (text: string, rate = 0.9) => {
    audioService.stop();
    stopLangSpeech();
    if (ytPlayer) {
      try {
        ytPlayer.pauseVideo?.();
      } catch {
        // ignore
      }
    }
    if (lang === 'zh') {
      speakChineseTts(text, rate);
    } else {
      speakLangText(lang, text, rate);
    }
  };

  const formatTokenDisplayHtml = (tok: SongLyricToken): string => {
    const raw = lang === 'zh' ? formatHanziForDisplay(tok.text) : tok.text;
    if (lang === 'ja' && showPhonetics && tok.reading && /[\u4E00-\u9FFF]/.test(raw) && getJapaneseFuriganaEnabled()) {
      return renderJapaneseRubyHtml(raw, tok.reading);
    }
    return escapeHtml(raw);
  };

  const formatTokenSubHtml = (tok: SongLyricToken): string => {
    if (!showPhonetics || !tok.phonetic) return '';
    if (lang === 'zh') {
      return `<span class="pinyin" style="font-size:12px;font-weight:700;display:block;line-height:1.25;">${colorizeTonePinyin(tok.phonetic)}</span>`;
    }
    if (lang === 'en') {
      return `<span class="ipa-text" style="font-size:11.5px;color:var(--ac-brand-text);font-weight:700;display:block;line-height:1.25;">${escapeHtml(tok.phonetic)}</span>`;
    }
    return `<span class="romaji-text" style="font-size:11.5px;color:var(--ac-brand-text);font-weight:700;display:block;line-height:1.25;">${escapeHtml(tok.phonetic)}</span>`;
  };

  const seekVideoToLine = (line: SongLyricLine, autoPlay = true) => {
    if (!ytPlayer) return;
    try {
      audioService.stop();
      stopLangSpeech();
      ytPlayer.setPlaybackRate?.(playbackRate);
      ytPlayer.seekTo?.(line.startSec, true);
      if (autoPlay) ytPlayer.playVideo?.();
    } catch {
      // ignore
    }
  };

  const updateActiveLineHighlightDom = (currentTimeSec?: number) => {
    if (!activeSong) return;
    body.querySelectorAll<HTMLElement>('[data-song-line-idx]').forEach((el) => {
      const idx = Number(el.dataset.songLineIdx);
      const isCur = idx === activeLineIdx;
      el.style.borderColor = isCur ? 'var(--ac-brand)' : 'var(--ac-border)';
      el.style.background = isCur ? 'var(--ac-brand-soft)' : 'var(--ac-surface)';
      const bar = el.querySelector<HTMLElement>('[data-song-line-progress]');
      if (bar) {
        const line = activeSong.lines[idx];
        if (isCur && line && typeof currentTimeSec === 'number' && currentTimeSec >= line.startSec) {
          const pct = Math.max(0, Math.min(100, ((currentTimeSec - line.startSec) / Math.max(1, line.endSec - line.startSec)) * 100));
          bar.style.width = `${pct.toFixed(1)}%`;
        } else {
          bar.style.width = '0%';
        }
      }
    });
  };

  const mountDirectYoutubeIframeFallback = (hostEl: HTMLElement, song: SongLessonItem) => {
    if (!song.youtubeVideoId) return;
    const vid = encodeURIComponent(song.youtubeVideoId);
    const startSec = Math.max(0, Math.floor(song.hookStartSec));
    hostEl.innerHTML = `<iframe
      data-song-yt-direct-iframe
      src="https://www.youtube.com/embed/${vid}?start=${startSec}&rel=0&playsinline=1"
      title="${escapeHtml(song.title)}"
      width="100%"
      height="100%"
      frameborder="0"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
      referrerpolicy="strict-origin-when-cross-origin"
      allowfullscreen
      style="width:100%;height:100%;border:0;display:block;"
    ></iframe>`;
  };

  const mountYoutubeEmbedIfNeeded = async (song: SongLessonItem) => {
    if (!song.youtubeVideoId) return;
    if (ytMountedForSongId === song.id && ytPlayer) return;
    const hostEl = body.querySelector<HTMLElement>('[data-song-yt-host]');
    if (!hostEl) return;

    ytMountedForSongId = song.id;
    const yt = await loadYoutubeIframeApi();
    if (disposed || ytMountedForSongId !== song.id || !hostEl.isConnected) return;
    if (!yt?.Player) {
      // Fallback sang iframe nhúng trực tiếp để video vẫn xem & phát được ngay cả khi trình duyệt chặn script iframe_api
      mountDirectYoutubeIframeFallback(hostEl, song);
      const statusEl = body.querySelector<HTMLElement>('[data-song-yt-status]');
      if (statusEl) {
        statusEl.textContent = `Đang dùng trình phát nhúng trực tiếp (${formatSecMMSS(song.hookStartSec)} – ${formatSecMMSS(song.hookEndSec)})`;
      }
      return;
    }

    hostEl.innerHTML = '<div data-song-yt-inner style="width:100%;height:100%;"></div>';
    const inner = hostEl.querySelector<HTMLElement>('[data-song-yt-inner]')!;
    const pageOrigin =
      typeof window !== 'undefined' && /^https?:\/\//i.test(window.location.origin)
        ? window.location.origin
        : '';
    ytPlayer = new yt.Player(inner, {
      videoId: song.youtubeVideoId,
      width: '100%',
      height: '100%',
      host: 'https://www.youtube-nocookie.com',
      playerVars: {
        start: Math.floor(song.hookStartSec),
        rel: 0,
        modestbranding: 1,
        playsinline: 1,
        enablejsapi: 1,
        ...(pageOrigin ? { origin: pageOrigin } : {}),
      },
      events: {
        onReady: (ev) => {
          if (disposed) return;
          videoError = '';
          const statusEl = body.querySelector<HTMLElement>('[data-song-yt-status]');
          if (statusEl) statusEl.textContent = `Sẵn sàng phát điệp khúc (${formatSecMMSS(song.hookStartSec)} – ${formatSecMMSS(song.hookEndSec)})`;
          try {
            ev.target.setPlaybackRate?.(playbackRate);
          } catch {
            // ignore
          }
          stopPlayerSync();
          ytSyncTimer = window.setInterval(() => {
            if (disposed || !ytPlayer || !activeSong) return;
            const t = ytPlayer.getCurrentTime?.() ?? -1;
            const state = ytPlayer.getPlayerState?.() ?? -1;
            if (state !== 1 || t < 0) return;
            const curLine = activeSong.lines[activeLineIdx];
            if (loopCurrentLine && curLine && t >= curLine.endSec) {
              ytPlayer.seekTo?.(curLine.startSec, true);
              return;
            }
            if (shadowingMode && curLine && t >= curLine.endSec && shadowCountdownTimer === null) {
              try {
                ytPlayer.pauseVideo?.();
              } catch {
                // ignore
              }
              const pauseSec = Math.max(3, Math.min(7, Math.ceil(curLine.endSec - curLine.startSec)));
              shadowCountdownSec = pauseSec;
              updateShadowBannerDom();
              shadowCountdownTimer = window.setInterval(() => {
                if (disposed || !shadowingMode || !activeSong) {
                  stopShadowPause();
                  return;
                }
                shadowCountdownSec -= 1;
                if (shadowCountdownSec <= 0) {
                  stopShadowPause();
                  const nextIdx = (activeLineIdx + 1) % activeSong.lines.length;
                  activeLineIdx = nextIdx;
                  const nextLine = activeSong.lines[nextIdx];
                  if (nextLine) seekVideoToLine(nextLine, true);
                  updateActiveLineHighlightDom(nextLine?.startSec);
                  return;
                }
                updateShadowBannerDom();
              }, 1000);
              return;
            }
            const foundIdx = activeSong.lines.findIndex((l) => t >= l.startSec && t < l.endSec);
            if (foundIdx >= 0 && foundIdx !== activeLineIdx && !loopCurrentLine) {
              activeLineIdx = foundIdx;
            }
            updateActiveLineHighlightDom(t);
          }, 220);
        },
        onError: () => {
          if (disposed) return;
          // Thử fallback sang iframe youtube.com trực tiếp trước khi báo lỗi
          mountDirectYoutubeIframeFallback(hostEl, song);
          videoError = 'Đã chuyển sang trình phát nhúng dự phòng — nếu vẫn bị chặn ở mạng này, hãy bấm "Mở YouTube ↗" hoặc dùng giọng đọc chuẩn + gõ nhịp bên dưới!';
          const errSlot = body.querySelector<HTMLElement>('[data-song-yt-error]');
          if (errSlot) {
            errSlot.textContent = videoError;
            errSlot.hidden = false;
          }
        },
      },
    });
  };

  const renderSongHub = () => {
    const songs = listSongsForLanguage(lang, ageBand);
    const completedIds = new Set(getCompletedSongIds());
    const stage1Count = songs.filter((s) => s.levelStage === 1).length;
    const stage2Count = songs.filter((s) => s.levelStage >= 2).length;

    const filterSongList = (): SongLessonItem[] => {
      const q = hubSearchQuery.trim().toLowerCase();
      return songs.filter((s) => {
        if (hubStageFilter === '1' && s.levelStage !== 1) return false;
        if (hubStageFilter === '2' && s.levelStage < 2) return false;
        if (!q) return true;
        const hay = `${s.title} ${s.titleVi} ${s.artist} ${s.trendBadge} ${s.focusSummaryVi}`.toLowerCase();
        return hay.includes(q);
      });
    };

    const renderSongCardsHtml = (list: SongLessonItem[]): string => {
      if (list.length === 0) {
        return `<div class="clay-card" style="grid-column:1/-1;padding:24px;text-align:center;color:var(--ac-muted);font-size:13.5px;font-weight:700;">Không tìm thấy bài hát phù hợp — thử từ khóa khác hoặc bấm "Tất cả".</div>`;
      }
      return list
        .map((s) => {
          const knownPct = computeKnownPercentForSong(s, allCards);
          const done = completedIds.has(s.id);
          const thumbUrl = s.youtubeVideoId ? `https://i.ytimg.com/vi/${encodeURIComponent(s.youtubeVideoId)}/hqdefault.jpg` : '';
          return `
            <article class="clay-card" data-song-card="${escapeHtml(s.id)}" style="padding:0;overflow:hidden;display:flex;flex-direction:column;justify-content:space-between;">
              <div>
                ${
                  thumbUrl
                    ? `<a href="${escapeHtml(`${baseHref}/${s.id}`)}" style="display:block;position:relative;aspect-ratio:16/9;background:#0F172A;overflow:hidden;text-decoration:none;">
                        <img src="${escapeHtml(thumbUrl)}" alt="${escapeHtml(s.title)}" loading="lazy" style="width:100%;height:100%;object-fit:cover;display:block;" />
                        <span style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(15,23,42,0.06) 35%,rgba(15,23,42,0.72) 100%);"></span>
                        <span style="position:absolute;top:10px;left:10px;padding:3px 9px;border-radius:999px;background:rgba(15,118,110,0.92);color:#FFFFFF;font-size:11px;font-weight:800;">Video phát trực tiếp ✓</span>
                        <span style="position:absolute;bottom:10px;left:10px;padding:3px 9px;border-radius:999px;background:rgba(15,23,42,0.78);color:#FFFFFF;font-size:11px;font-weight:700;">${escapeHtml(s.tempoLabel)}</span>
                        <span style="position:absolute;bottom:10px;right:10px;width:34px;height:34px;border-radius:999px;background:#FFFFFF;color:#0F766E;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(0,0,0,0.28);">${UI_STROKE_ICONS.play}</span>
                      </a>`
                    : ''
                }
                <div style="padding:14px 16px 8px;">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
                    <span class="yw-room-pill" style="font-size:11px;padding:2px 9px;">${escapeHtml(s.trendBadge)}</span>
                    <span style="font-size:11.5px;font-weight:800;color:${done ? '#047857' : 'var(--ac-muted)'};">
                      ${done ? 'Đã hoàn thành ✓' : `Chặng ${s.levelStage}`}
                    </span>
                  </div>
                  <h2 style="margin:0;font-size:18px;font-weight:800;color:var(--ac-ink);">${escapeHtml(lang === 'zh' ? formatHanziForDisplay(s.title) : s.title)}</h2>
                  <div style="font-size:13px;font-weight:700;color:var(--ac-brand-text);margin-top:2px;">${escapeHtml(s.titleVi)} · ${escapeHtml(s.artist)}</div>
                  <p style="margin:7px 0 0;font-size:12.5px;color:var(--ac-muted);line-height:1.48;">${escapeHtml(s.focusSummaryVi)}</p>
                </div>
              </div>
              <div style="padding:8px 16px 16px;display:flex;flex-direction:column;gap:8px;">
                <div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;font-weight:700;color:var(--ac-ink-2);">
                  <span>${s.lines.length} câu điệp khúc · ${formatSecMMSS(s.hookStartSec)}–${formatSecMMSS(s.hookEndSec)}</span>
                  <span>${knownPct > 0 ? `Quen ~${knownPct}% từ` : 'Dễ bắt đầu'}</span>
                </div>
                <div style="display:flex;gap:8px;align-items:center;">
                  <a href="${escapeHtml(`${baseHref}/${s.id}`)}" class="btn btn-sm btn-comm" data-song-open="${escapeHtml(s.id)}" style="flex:1;justify-content:center;">Vào phòng tập hát →</a>
                  ${
                    s.isCustom
                      ? `<button type="button" class="btn btn-sm btn-soft" data-song-delete-custom="${escapeHtml(s.id)}" aria-label="Xóa bài tự thêm" style="color:var(--ac-err-deep);">Xóa</button>`
                      : ''
                  }
                </div>
              </div>
            </article>
          `;
        })
        .join('');
    };

    const filteredSongs = filterSongList();

    body.innerHTML = `
      <div data-song-hub-screen style="max-width:940px;margin:0 auto;">
        <section class="clay-card" style="padding:20px 22px;margin-bottom:16px;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
            <div style="flex:1;min-width:220px;">
              <div style="display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border-radius:999px;background:var(--ac-brand-soft);color:var(--ac-brand-text);font-size:11.5px;font-weight:800;margin-bottom:6px;">
                ${MUSIC_NOTE_SVG} <span>Yubao SingLab · ${escapeHtml(langLabel)} · ${songs.length} bài</span>
              </div>
              <h1 style="margin:0;font-size:23px;font-weight:800;color:var(--ac-ink);">Học Ngoại Ngữ &amp; Tập Hát Qua Bài Hát Thực Chiến</h1>
              <p style="margin:6px 0 0;font-size:13.5px;color:var(--ac-muted);line-height:1.55;">
                100% bài hát đã kiểm chứng nhúng phát trực tiếp kèm <strong>${lang === 'zh' ? 'Pinyin 4 thanh' : lang === 'en' ? 'IPA & dấu nối âm ‿' : 'Furigana & Romaji'}</strong>, hướng dẫn ngắt nhịp · lấy hơi · khẩu hình từng câu, chế độ đọc đuổi 2 nhịp và chấm phát âm.
              </p>
            </div>
            <button type="button" class="btn btn-sm ${showByoComposer ? 'btn-soft' : 'btn-comm'}" data-song-toggle-byo>
              ${SPARKLE_SVG} <span>${showByoComposer ? 'Thu gọn khung tự nhập' : '+ Thêm bài hát bạn thích'}</span>
            </button>
          </div>

          ${
            songs.length > 5
              ? `<div style="margin-top:14px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                  <input type="search" data-song-hub-search value="${escapeHtml(hubSearchQuery)}" placeholder="Tìm bài hot Douyin, TikTok, ca sĩ..." style="flex:1;min-width:210px;padding:8px 12px;border-radius:11px;border:1.5px solid var(--ac-border);background:var(--ac-surface);color:var(--ac-ink);font-size:13px;font-weight:600;" />
                  <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    <button type="button" class="btn btn-sm ${hubStageFilter === 'all' ? 'btn-comm' : 'btn-soft'}" data-song-stage-filter="all">Tất cả (${songs.length})</button>
                    <button type="button" class="btn btn-sm ${hubStageFilter === '1' ? 'btn-comm' : 'btn-soft'}" data-song-stage-filter="1">Dễ hát · Chặng 1 (${stage1Count})</button>
                    ${stage2Count > 0 ? `<button type="button" class="btn btn-sm ${hubStageFilter === '2' ? 'btn-comm' : 'btn-soft'}" data-song-stage-filter="2">Nâng cao · Chặng 2 (${stage2Count})</button>` : ''}
                  </div>
                </div>`
              : ''
          }

          ${
            showByoComposer
              ? `<form data-song-byo-form style="margin-top:16px;padding:16px;border-radius:16px;background:var(--ac-surface-soft);border:1.5px solid var(--ac-brand);display:grid;gap:10px;">
                  <div style="font-size:14px;font-weight:800;color:var(--ac-ink);">Tự tạo bài tập hát từ bất kỳ bài nào (lưu riêng trên máy bạn)</div>
                  <div style="font-size:12.5px;color:var(--ac-muted);line-height:1.45;">
                    Dán lời điệp khúc (${lang === 'zh' ? 'tự động gắn Pinyin 4 màu thanh điệu ngay lập tức!' : lang === 'en' ? 'tự tách từng từ luyện đọc chậm & điền từ!' : 'tự tách cụm Kana/Kanji luyện đọc từng nhịp!'}) kèm link YouTube nếu có.
                  </div>
                  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;">
                    <input type="text" data-byo-title required maxlength="80" value="${escapeHtml(byoTitle)}" placeholder="Tên bài hát (vd: Điệp khúc yêu thích)" style="padding:10px 12px;border-radius:11px;border:1.5px solid var(--ac-border);background:var(--ac-surface);color:var(--ac-ink);font-size:13.5px;font-weight:600;" />
                    <input type="text" data-byo-artist maxlength="60" value="${escapeHtml(byoArtist)}" placeholder="Ca sĩ (tuỳ chọn)" style="padding:10px 12px;border-radius:11px;border:1.5px solid var(--ac-border);background:var(--ac-surface);color:var(--ac-ink);font-size:13.5px;font-weight:600;" />
                  </div>
                  <div style="display:grid;grid-template-columns:2fr 1fr;gap:10px;">
                    <input type="url" data-byo-yt value="${escapeHtml(byoYoutube)}" placeholder="Link YouTube (tuỳ chọn, vd https://youtu.be/...)" style="padding:10px 12px;border-radius:11px;border:1.5px solid var(--ac-border);background:var(--ac-surface);color:var(--ac-ink);font-size:13px;" />
                    <input type="number" data-byo-start min="0" max="600" value="${escapeHtml(byoStartSec)}" placeholder="Giây bắt đầu điệp khúc" style="padding:10px 12px;border-radius:11px;border:1.5px solid var(--ac-border);background:var(--ac-surface);color:var(--ac-ink);font-size:13px;" />
                  </div>
                  <textarea data-byo-lyrics rows="4" required placeholder="${escapeHtml(
                    lang === 'zh'
                      ? 'Dán mỗi câu hát 1 dòng (tối đa 16 dòng), ví dụ:\n你问我爱你有多深\n月亮代表我的心'
                      : lang === 'en'
                        ? 'Paste 1 lyric line per row (max 16 lines), e.g.:\nSo darling, darling, stand by me\nOh, stand by me'
                        : 'Dán mỗi câu hát tiếng Nhật 1 dòng (tối đa 16 dòng), ví dụ:\nほら あなたにとって大事な人ほど',
                  )}" style="padding:10px 12px;border-radius:12px;border:1.5px solid var(--ac-border);background:var(--ac-surface);color:var(--ac-ink);font-size:14px;line-height:1.5;">${escapeHtml(byoLyrics)}</textarea>
                  ${byoError ? `<div style="font-size:12.5px;font-weight:700;color:var(--ac-err-deep);">${escapeHtml(byoError)}</div>` : ''}
                  <div style="display:flex;justify-content:flex-end;gap:8px;">
                    <button type="submit" class="btn btn-sm btn-comm" data-byo-submit>Tạo bài học từng chữ ngay →</button>
                  </div>
                </form>`
              : ''
          }
        </section>

        <div data-song-hub-grid style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:14px;">
          ${renderSongCardsHtml(filteredSongs)}
        </div>
      </div>
    `;

    const bindCustomDeleteButtons = () => {
      body.querySelectorAll<HTMLButtonElement>('[data-song-delete-custom]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.songDeleteCustom;
          if (!id) return;
          deleteCustomSong(id);
          render();
        });
      });
    };
    bindCustomDeleteButtons();

    body.querySelector<HTMLInputElement>('[data-song-hub-search]')?.addEventListener('input', (ev) => {
      hubSearchQuery = (ev.target as HTMLInputElement).value;
      const grid = body.querySelector<HTMLElement>('[data-song-hub-grid]');
      if (grid) {
        grid.innerHTML = renderSongCardsHtml(filterSongList());
        bindCustomDeleteButtons();
      }
    });

    body.querySelectorAll<HTMLButtonElement>('[data-song-stage-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.songStageFilter as 'all' | '1' | '2';
        if (!next || next === hubStageFilter) return;
        hubStageFilter = next;
        audioService.playSfx('tap');
        render();
      });
    });

    body.querySelector('[data-song-toggle-byo]')?.addEventListener('click', () => {
      audioService.playSfx('tap');
      showByoComposer = !showByoComposer;
      byoError = '';
      render();
    });

    body.querySelector<HTMLFormElement>('[data-song-byo-form]')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      byoTitle = body.querySelector<HTMLInputElement>('[data-byo-title]')?.value ?? '';
      byoArtist = body.querySelector<HTMLInputElement>('[data-byo-artist]')?.value ?? '';
      byoYoutube = body.querySelector<HTMLInputElement>('[data-byo-yt]')?.value ?? '';
      byoLyrics = body.querySelector<HTMLTextAreaElement>('[data-byo-lyrics]')?.value ?? '';
      byoStartSec = body.querySelector<HTMLInputElement>('[data-byo-start]')?.value ?? '0';
      const built = buildCustomSongFromInput({
        lang,
        title: byoTitle,
        artist: byoArtist,
        youtubeUrl: byoYoutube,
        rawLyrics: byoLyrics,
        hookStartSec: Number(byoStartSec) || 0,
      });
      if (!built) {
        byoError = 'Hãy nhập tên bài hát và ít nhất 1 dòng lời bài hát nhé!';
        render();
        return;
      }
      saveCustomSong(built);
      audioService.playSfx('ok');
      showByoComposer = false;
      window.location.hash = `${baseHref}/${built.id}`;
    });
  };

  const renderStudioDynamicSlot = (song: SongLessonItem) => {
    const slot = body.querySelector<HTMLElement>('[data-song-dynamic-slot]');
    if (!slot) return;
    const curLine = song.lines[activeLineIdx] ?? song.lines[0];

    // Cập nhật trạng thái active của tab bar & thanh điều khiển player mà KHÔNG đụng vào iframe YouTube!
    body.querySelectorAll<HTMLButtonElement>('[data-song-tab]').forEach((b) => {
      const isAct = b.dataset.songTab === activeTab;
      b.className = `btn btn-sm ${isAct ? 'btn-comm' : 'btn-soft'}`;
    });
    body.querySelectorAll<HTMLButtonElement>('[data-song-rate]').forEach((b) => {
      const isAct = Number(b.dataset.songRate) === playbackRate;
      b.className = `btn btn-sm ${isAct ? 'btn-comm' : 'btn-soft'}`;
    });
    const loopBtn = body.querySelector<HTMLButtonElement>('[data-song-toggle-loop]');
    if (loopBtn) {
      loopBtn.className = `btn btn-sm ${loopCurrentLine ? 'btn-write' : 'btn-soft'}`;
      loopBtn.innerHTML = `${LOOP_SVG} <span>${loopCurrentLine ? `Đang lặp Câu ${activeLineIdx + 1}` : 'Lặp câu này'}</span>`;
    }
    const shadowBtn = body.querySelector<HTMLButtonElement>('[data-song-shadow-mode]');
    if (shadowBtn) {
      shadowBtn.className = `btn btn-sm ${shadowingMode ? 'btn-comm' : 'btn-soft'}`;
      shadowBtn.textContent = shadowingMode ? 'Đọc đuổi 2 nhịp: Bật' : 'Đọc đuổi 2 nhịp';
    }
    updateShadowBannerDom();
    const metroBtn = body.querySelector<HTMLButtonElement>('[data-song-metronome]');
    if (metroBtn) {
      metroBtn.className = `btn btn-sm ${metronomeOn ? 'btn-comm' : 'btn-soft'}`;
      const effBpm = Math.round((song.bpm || 90) * playbackRate);
      metroBtn.innerHTML = `${BEAT_SVG} <span>${metronomeOn ? `Đang gõ ${effBpm} BPM` : `Gõ nhịp ${effBpm} BPM`}</span>`;
    }
    const phonBtn = body.querySelector<HTMLButtonElement>('[data-song-toggle-phonetics]');
    if (phonBtn) {
      phonBtn.className = `btn btn-sm ${showPhonetics ? 'btn-listen' : 'btn-soft'}`;
      phonBtn.textContent = `${lang === 'zh' ? 'Pinyin' : lang === 'en' ? 'IPA' : 'Furigana/Romaji'}: ${showPhonetics ? 'Bật' : 'Tắt'}`;
    }
    const glossBtn = body.querySelector<HTMLButtonElement>('[data-song-toggle-gloss]');
    if (glossBtn) {
      glossBtn.textContent = `Nghĩa từng chữ: ${showWordGloss ? 'Hiện' : 'Ẩn'}`;
    }

    const ytSection = body.querySelector<HTMLElement>('[data-song-yt-card]');
    if (ytSection) {
      // Giữ video hiển thị mượt ở cả Tab 1 (Karaoke) và Tab 2 (Hướng dẫn hát), chỉ ẩn khi làm bài Điền từ
      ytSection.style.display = activeTab === 'fill' ? 'none' : '';
    }

    const tokenInspectorHtml = selectedToken
      ? (() => {
          const tok = selectedToken.token;
          const isSaved = savedSrsKeys.has(tok.text.trim().toLowerCase());
          const needsCustomMeaning = isPlaceholderMeaningVi(tok.meaningVi) || song.isCustom;
          return `
            <section class="clay-card" data-song-word-inspector style="padding:14px 16px;margin-bottom:14px;border:2px solid var(--ac-brand);background:var(--ac-surface);">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;">
                <div style="flex:1;min-width:200px;">
                  <div style="display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;">
                    <span class="${lang === 'zh' ? 'hanzi' : lang === 'ja' ? 'ja-text' : ''}" style="font-size:24px;font-weight:800;color:var(--ac-ink);">${formatTokenDisplayHtml(tok)}</span>
                    ${tok.phonetic ? `<span style="font-size:15px;font-weight:800;color:var(--ac-brand-text);">${lang === 'zh' ? colorizeTonePinyin(tok.phonetic) : escapeHtml(tok.phonetic)}</span>` : ''}
                  </div>
                  <div style="font-size:14px;font-weight:700;color:var(--ac-ink-2);margin-top:3px;">${escapeHtml(tok.meaningVi)}</div>
                  ${
                    tok.toneAlert
                      ? `<div style="margin-top:6px;padding:6px 10px;border-radius:10px;background:var(--ac-gold-soft);font-size:12px;font-weight:700;color:var(--ac-ink);">Lưu ý thanh điệu khi nói: ${escapeHtml(tok.toneAlert)}</div>`
                      : ''
                  }
                  ${
                    needsCustomMeaning && !isSaved
                      ? `<input type="text" data-song-custom-meaning value="${escapeHtml(customMeaningDraft)}" placeholder="Nhập nghĩa tiếng Việt để lưu vào kho Ôn tập SRS..." style="margin-top:8px;width:100%;max-width:340px;padding:7px 10px;border-radius:10px;border:1.5px solid var(--ac-border);background:var(--ac-surface-soft);font-size:12.5px;" />`
                      : ''
                  }
                </div>
                <div style="display:flex;gap:7px;flex-wrap:wrap;align-items:center;">
                  <button type="button" class="btn btn-sm btn-listen" data-song-speak-token="0.9">${UI_STROKE_ICONS.speaker} <span>Nghe chuẩn</span></button>
                  <button type="button" class="btn btn-sm btn-soft" data-song-speak-token="0.7">Chậm 0.7×</button>
                  <button type="button" class="btn btn-sm ${isSaved ? 'btn-soft' : 'btn-comm'}" data-song-save-srs ${isSaved ? 'disabled' : ''}>
                    ${isSaved ? 'Đã lưu SRS ✓' : '+ Lưu Ôn tập SRS'}
                  </button>
                  <button type="button" class="btn btn-sm btn-soft" data-song-close-inspector aria-label="Đóng">✕</button>
                </div>
              </div>
              ${srsToast ? `<div style="margin-top:8px;font-size:12.5px;font-weight:700;color:var(--ac-brand-text);">${escapeHtml(srsToast)}</div>` : ''}
            </section>
          `;
        })()
      : '';

    let tabBodyHtml = '';
    if (activeTab === 'karaoke') {
      tabBodyHtml = `
        <div style="display:grid;gap:14px;">
          ${tokenInspectorHtml}

          <section class="clay-card" style="padding:16px 18px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
              <div style="font-size:12.5px;font-weight:800;color:var(--ac-muted);">
                Chạm từng chữ để nghe phát âm &amp; lưu SRS · Bấm "Hát đoạn này" để tua video đúng câu
              </div>
              <span style="font-size:11.5px;font-weight:700;color:var(--ac-brand-text);">
                Ký hiệu: <strong>|</strong> = lấy hơi · <strong>~</strong> = ngân nhẹ
              </span>
            </div>
            <div style="display:grid;gap:10px;">
              ${song.lines
                .map((line, idx) => {
                  const isActive = idx === activeLineIdx;
                  return `
                    <div data-song-line-idx="${idx}" style="position:relative;overflow:hidden;padding:13px 15px;border-radius:15px;border:1.5px solid ${isActive ? 'var(--ac-brand)' : 'var(--ac-border)'};background:${isActive ? 'var(--ac-brand-soft)' : 'var(--ac-surface)'};transition:all 140ms ease;">
                      <div style="position:absolute;left:0;top:0;height:3px;width:100%;background:rgba(15,23,42,0.06);">
                        <div data-song-line-progress style="height:100%;width:0%;background:linear-gradient(90deg,#0EA5E9,#10B981);transition:width 200ms linear;"></div>
                      </div>
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:9px;flex-wrap:wrap;">
                        <span style="font-size:12px;font-weight:800;color:var(--ac-brand-text);">
                          Câu ${idx + 1}/${song.lines.length} · ${formatSecMMSS(line.startSec)}–${formatSecMMSS(line.endSec)}
                        </span>
                        <div style="display:flex;gap:6px;flex-wrap:wrap;">
                          ${
                            song.youtubeVideoId
                              ? `<button type="button" class="btn btn-sm btn-comm" data-song-seek-line="${idx}" style="padding:3px 10px;font-size:11.5px;">${UI_STROKE_ICONS.play} <span>Hát đoạn này</span></button>`
                              : ''
                          }
                          <button type="button" class="btn btn-sm btn-listen" data-song-speak-line="${idx}" style="padding:3px 9px;font-size:11.5px;">${UI_STROKE_ICONS.speaker} <span>Đọc chuẩn</span></button>
                          <button type="button" class="btn btn-sm btn-soft" data-song-speak-line-slow="${idx}" style="padding:3px 9px;font-size:11.5px;">Chậm 0.72×</button>
                          <button type="button" class="btn btn-sm btn-soft" data-song-open-coach="${idx}" style="padding:3px 9px;font-size:11.5px;">Hướng dẫn hát →</button>
                        </div>
                      </div>
                      <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:flex-end;">
                        ${line.tokens
                          .map((tok, tIdx) => {
                            const selected = selectedToken?.token === tok;
                            return `
                              <button type="button" data-song-token="${idx}:${tIdx}" style="display:inline-flex;flex-direction:column;align-items:center;padding:6px 10px;border-radius:11px;border:1.5px solid ${selected ? 'var(--ac-brand)' : tok.toneAlert ? 'rgba(217,119,6,0.45)' : 'rgba(15,23,42,0.09)'};background:${selected ? '#FFFFFF' : 'rgba(255,255,255,0.88)'};cursor:pointer;text-align:center;transition:transform 80ms ease;">
                                <span class="${lang === 'zh' ? 'hanzi' : lang === 'ja' ? 'ja-text' : ''}" style="font-size:${lang === 'en' ? '16px' : '19px'};font-weight:800;color:var(--ac-ink);line-height:1.35;">${formatTokenDisplayHtml(tok)}${tok.linkNext ? '<span style="color:#0284C7;font-weight:900;margin-left:2px;">‿</span>' : ''}</span>
                                ${formatTokenSubHtml(tok)}
                                ${showWordGloss && !song.isCustom ? `<span style="font-size:10.5px;color:var(--ac-muted);margin-top:2px;max-width:118px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(tok.meaningVi)}</span>` : ''}
                              </button>
                            `;
                          })
                          .join('')}
                      </div>
                      <div style="margin-top:9px;font-size:13.5px;font-weight:700;color:var(--ac-ink-2);">${escapeHtml(line.translationVi)}</div>
                      ${
                        line.singGuideVi
                          ? `<div style="margin-top:6px;padding:7px 10px;border-radius:10px;background:rgba(14,165,233,0.09);border:1px solid rgba(14,165,233,0.22);font-size:12px;font-weight:700;color:#0369A1;line-height:1.45;">
                              Nhịp &amp; lấy hơi: ${escapeHtml(line.singGuideVi)}
                            </div>`
                          : ''
                      }
                      <div style="margin-top:5px;font-size:12px;color:var(--ac-muted);line-height:1.45;">Khẩu hình &amp; mẹo hát: ${escapeHtml(line.singingTipVi)}</div>
                    </div>
                  `;
                })
                .join('')}
            </div>
          </section>
        </div>
      `;
    } else if (activeTab === 'coach' && curLine) {
      const toneAlerts = curLine.tokens.filter((t) => Boolean(t.toneAlert));
      const linkedPairs: string[] = [];
      curLine.tokens.forEach((t, i) => {
        if (t.linkNext && curLine.tokens[i + 1]) {
          linkedPairs.push(`${t.text} ‿ ${curLine.tokens[i + 1].text}`);
        }
      });

      tabBodyHtml = `
        <div style="display:grid;gap:14px;">
          ${tokenInspectorHtml}
          <section class="clay-card" data-song-coach-card style="padding:20px 22px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
              <span class="yw-room-pill">Hướng dẫn hát từng câu · Câu ${activeLineIdx + 1}/${song.lines.length} (${formatSecMMSS(curLine.startSec)}–${formatSecMMSS(curLine.endSec)})</span>
              <div style="display:flex;gap:6px;">
                <button type="button" class="btn btn-sm btn-soft" data-coach-prev ${activeLineIdx <= 0 ? 'disabled' : ''}>← Câu trước</button>
                <button type="button" class="btn btn-sm btn-soft" data-coach-next ${activeLineIdx >= song.lines.length - 1 ? 'disabled' : ''}>Câu sau →</button>
              </div>
            </div>

            <!-- Khối lời lớn có Pinyin/IPA/Furigana tô sáng từng chữ khi đọc nối tiếp -->
            <div style="padding:16px;border-radius:16px;background:var(--ac-surface-soft);border:1.5px solid var(--ac-border);margin-bottom:14px;">
              <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end;margin-bottom:10px;">
                ${curLine.tokens
                  .map((tok, tIdx) => {
                    const isStepped = steppingWords && steppingTokenIdx === tIdx;
                    return `
                      <button type="button" data-song-token="${activeLineIdx}:${tIdx}" data-coach-tok-idx="${tIdx}" style="display:inline-flex;flex-direction:column;align-items:center;padding:8px 12px;border-radius:13px;border:2px solid ${isStepped ? '#0EA5E9' : tok.toneAlert ? '#D97706' : 'rgba(15,23,42,0.1)'};background:${isStepped ? '#E0F2FE' : '#FFFFFF'};transform:${isStepped ? 'translateY(-2px)' : 'none'};cursor:pointer;transition:all 120ms ease;">
                        <span class="${lang === 'zh' ? 'hanzi' : lang === 'ja' ? 'ja-text' : ''}" style="font-size:${lang === 'en' ? '18px' : '23px'};font-weight:800;color:var(--ac-ink);">${formatTokenDisplayHtml(tok)}${tok.linkNext ? '<span style="color:#0284C7;margin-left:2px;">‿</span>' : ''}</span>
                        ${formatTokenSubHtml(tok)}
                        ${!song.isCustom ? `<span style="font-size:11px;color:var(--ac-muted);margin-top:2px;">${escapeHtml(tok.meaningVi)}</span>` : ''}
                      </button>
                    `;
                  })
                  .join('')}
              </div>
              <div style="font-size:14.5px;font-weight:700;color:var(--ac-ink);">${escapeHtml(curLine.translationVi)}</div>

              <!-- Bản đồ hướng dẫn hát thực chiến -->
              <div data-song-sing-guide style="margin-top:10px;display:grid;gap:7px;">
                ${
                  curLine.singGuideVi
                    ? `<div style="padding:9px 12px;border-radius:11px;background:rgba(14,165,233,0.1);border:1px solid rgba(14,165,233,0.28);font-size:13px;font-weight:700;color:#0369A1;line-height:1.5;">
                        <strong>Nhịp phách, ngắt hơi (|) &amp; ngân (~):</strong> ${escapeHtml(curLine.singGuideVi)}
                      </div>`
                    : ''
                }
                <div style="padding:9px 12px;border-radius:11px;background:var(--ac-brand-soft);font-size:12.5px;font-weight:700;color:var(--ac-brand-text);line-height:1.5;">
                  <strong>Khẩu hình &amp; cách hát chuẩn:</strong> ${escapeHtml(curLine.singingTipVi)}
                </div>
                ${
                  toneAlerts.length > 0
                    ? `<div style="padding:8px 12px;border-radius:11px;background:var(--ac-gold-soft);border:1px solid rgba(217,119,6,0.3);font-size:12px;font-weight:700;color:#92400E;line-height:1.45;">
                        <strong>Lưu ý biến điệu / thanh điệu:</strong> ${toneAlerts.map((t) => `${escapeHtml(t.text)} (${escapeHtml(t.phonetic)}): ${escapeHtml(t.toneAlert ?? '')}`).join(' · ')}
                      </div>`
                    : ''
                }
                ${
                  linkedPairs.length > 0
                    ? `<div style="padding:8px 12px;border-radius:11px;background:rgba(37,99,235,0.08);border:1px solid rgba(37,99,235,0.22);font-size:12px;font-weight:700;color:#1D4ED8;line-height:1.45;">
                        <strong>Chỗ nối âm mượt:</strong> ${linkedPairs.map((p) => escapeHtml(p)).join(' · ')}
                      </div>`
                    : ''
                }
              </div>
            </div>

            <!-- 3 bước luyện tập liền mạch -->
            <div style="display:grid;gap:10px;margin-bottom:14px;">
              <div style="padding:12px 14px;border-radius:14px;background:var(--ac-surface);border:1.5px solid var(--ac-border);display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
                <div>
                  <div style="font-size:13px;font-weight:800;color:var(--ac-ink);">Bước 1 · Tách từng chữ nghe chậm trước khi hát</div>
                  <div style="font-size:12px;color:var(--ac-muted);">Nghe rõ từng âm tiết để thuộc mặt chữ và thanh điệu trước khi ghép nhịp.</div>
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-sm ${steppingWords ? 'btn-write' : 'btn-listen'}" data-coach-step-words>
                    ${steppingWords ? UI_STROKE_ICONS.stop : UI_STROKE_ICONS.speaker} <span>${steppingWords ? 'Dừng tách chữ' : 'Đọc chậm từng chữ'}</span>
                  </button>
                  <button type="button" class="btn btn-sm btn-soft" data-song-speak-line-slow="${activeLineIdx}">Cả câu 0.72×</button>
                  <button type="button" class="btn btn-sm btn-soft" data-song-speak-line="${activeLineIdx}">Cả câu chuẩn</button>
                </div>
              </div>

              ${
                song.youtubeVideoId
                  ? `<div style="padding:12px 14px;border-radius:14px;background:var(--ac-surface);border:1.5px solid var(--ac-border);display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
                      <div>
                        <div style="font-size:13px;font-weight:800;color:var(--ac-ink);">Bước 2 · Hát khớp nhịp theo video gốc (${formatSecMMSS(curLine.startSec)}–${formatSecMMSS(curLine.endSec)})</div>
                        <div style="font-size:12px;color:var(--ac-muted);">Tự tua video phía trên về đúng câu này và lặp đi lặp lại ở tốc độ ${playbackRate}×.</div>
                      </div>
                      <div style="display:flex;gap:6px;flex-wrap:wrap;">
                        <button type="button" class="btn btn-sm btn-comm" data-coach-loop-yt>${UI_STROKE_ICONS.play} <span>Phát lặp câu này trên Video</span></button>
                      </div>
                    </div>`
                  : ''
              }
            </div>

            <!-- Bước 3: Thu giọng & chấm phát âm từng âm tiết -->
            <div style="padding:14px 16px;border-radius:16px;background:var(--ac-surface-soft);border:1.5px solid ${isCapturingSpeech ? 'var(--ac-brand)' : 'var(--ac-border)'};display:flex;flex-direction:column;gap:10px;">
              <div style="font-size:13px;font-weight:800;color:var(--ac-ink);">Bước 3 · Hát / đọc lại để máy chấm phát âm &amp; nghe lại giọng mình</div>
              <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
                <button type="button" class="btn ${isCapturingSpeech ? 'btn-write' : 'btn-comm'}" data-song-ptt style="min-height:46px;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;">
                  ${isCapturingSpeech ? UI_STROKE_ICONS.stop : UI_STROKE_ICONS.mic}
                  <span>${isCapturingSpeech ? 'Đang thu… Bấm lại để chấm điểm' : 'Bấm để đọc / hát theo & chấm lỗi'}</span>
                </button>
                ${
                  recordedUrl
                    ? `<button type="button" class="btn btn-sm btn-soft" data-song-play-rec>${UI_STROKE_ICONS.play} <span>Nghe lại giọng mình</span></button>`
                    : ''
                }
              </div>
              ${
                liveHeardText && isCapturingSpeech
                  ? `<div data-song-live-heard style="font-size:13.5px;font-weight:700;color:var(--ac-brand-text);">Đang nghe được: “${escapeHtml(liveHeardText)}”</div>`
                  : ''
              }
              ${
                speechFeedback
                  ? speechFeedback.phoneticScore
                    ? `<div data-song-speech-feedback>${renderPhoneticFeedbackHtml(speechFeedback.phoneticScore, lang)}</div>`
                    : `<div data-song-speech-feedback style="padding:10px 12px;border-radius:12px;background:${speechFeedback.ok ? 'var(--ac-brand-soft)' : 'var(--ac-gold-soft)'};border:1.5px solid ${speechFeedback.ok ? 'var(--ac-brand)' : '#D97706'};font-size:13px;font-weight:700;color:var(--ac-ink);">
                        <div>${escapeHtml(speechFeedback.msgVi)}</div>
                        ${speechFeedback.heard ? `<div style="font-size:12px;color:var(--ac-muted);margin-top:3px;">Máy nghe được: “${escapeHtml(speechFeedback.heard)}”</div>` : ''}
                      </div>`
                  : ''
              }
            </div>
          </section>
        </div>
      `;
    } else if (activeTab === 'fill') {
      const round = fillRounds[fillIdx];
      const correctTotal = fillRounds.filter((r) => r.isCorrect).length;
      if (fillFinished || !round) {
        tabBodyHtml = `
          <section class="clay-card" data-song-fill-done style="padding:28px 22px;text-align:center;">
            <span class="yw-room-pill" style="margin-bottom:8px;display:inline-flex;">Hoàn thành Luyện tai theo bài hát</span>
            <h2 style="margin:6px 0;font-size:22px;font-weight:800;color:var(--ac-ink);">Đúng ${correctTotal}/${fillRounds.length} câu điệp khúc!</h2>
            <p style="margin:6px 0 18px;font-size:14px;color:var(--ac-muted);">
              ${fillXpAwarded ? 'Đã cộng +20 XP và đánh dấu hoàn thành bài hát này.' : 'Bạn có thể chơi lại để ghi nhớ lời sâu hơn hoặc chuyển sang tab Hướng dẫn hát từng câu!'}
            </p>
            <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm btn-soft" data-fill-restart>Làm lại điền từ</button>
              <button type="button" class="btn btn-sm btn-comm" data-song-tab-inline="coach">Sang Hướng dẫn hát từng câu →</button>
            </div>
          </section>
        `;
      } else {
        const blankedSentence = round.line.text.replace(round.targetToken.text, ' ______ ');
        tabBodyHtml = `
          <section class="clay-card" data-song-fill-card style="padding:20px 22px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px;">
              <span class="yw-room-pill">Điền từ LingoClip · Câu ${fillIdx + 1}/${fillRounds.length}</span>
              <span style="font-size:12.5px;font-weight:800;color:var(--ac-brand-text);">Đúng: ${correctTotal}</span>
            </div>
            <div style="padding:18px 16px;border-radius:16px;background:var(--ac-surface-soft);border:1.5px solid var(--ac-border);text-align:center;margin-bottom:14px;">
              <div class="${lang === 'zh' ? 'hanzi' : lang === 'ja' ? 'ja-text' : ''}" style="font-size:22px;font-weight:800;color:var(--ac-ink);line-height:1.55;">
                ${escapeHtml(round.picked ? round.line.text : blankedSentence)}
              </div>
              <div style="font-size:13.5px;color:var(--ac-muted);margin-top:6px;">${escapeHtml(round.line.translationVi)}</div>
              <div style="margin-top:12px;display:flex;justify-content:center;gap:8px;flex-wrap:wrap;">
                <button type="button" class="btn btn-sm btn-listen" data-fill-play="0.9">${UI_STROKE_ICONS.speaker} <span>Nghe câu này</span></button>
                <button type="button" class="btn btn-sm btn-soft" data-fill-play="0.72">Nghe chậm 0.72×</button>
              </div>
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;">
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
      }
    }

    slot.innerHTML = tabBodyHtml;

    // Bind inline tab jump
    slot.querySelectorAll<HTMLButtonElement>('[data-song-tab-inline]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextTab = btn.dataset.songTabInline as SingTab;
        if (!nextTab) return;
        audioService.playSfx('tap');
        stopMicAndPlayback();
        activeTab = nextTab;
        renderStudioDynamicSlot(song);
      });
    });

    // Bind line speak / seek / open coach
    slot.querySelectorAll<HTMLButtonElement>('[data-song-speak-line]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.songSpeakLine) || 0;
        const l = song.lines[i];
        if (!l) return;
        stopStepWords();
        activeLineIdx = i;
        updateActiveLineHighlightDom();
        speakTargetText(l.text, 0.92);
      });
    });
    slot.querySelectorAll<HTMLButtonElement>('[data-song-speak-line-slow]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.songSpeakLineSlow) || 0;
        const l = song.lines[i];
        if (!l) return;
        stopStepWords();
        activeLineIdx = i;
        updateActiveLineHighlightDom();
        speakTargetText(l.text, 0.72);
      });
    });
    slot.querySelectorAll<HTMLButtonElement>('[data-song-seek-line]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.songSeekLine) || 0;
        const l = song.lines[i];
        if (!l) return;
        stopStepWords();
        activeLineIdx = i;
        seekVideoToLine(l, true);
        renderStudioDynamicSlot(song);
      });
    });
    slot.querySelectorAll<HTMLButtonElement>('[data-song-open-coach]').forEach((btn) => {
      btn.addEventListener('click', () => {
        stopStepWords();
        activeLineIdx = Number(btn.dataset.songOpenCoach) || 0;
        activeTab = 'coach';
        speechFeedback = null;
        renderStudioDynamicSlot(song);
      });
    });

    // Bind token tap-to-inspect & SRS save
    slot.querySelectorAll<HTMLButtonElement>('[data-song-token]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [liStr, tiStr] = (btn.dataset.songToken ?? '').split(':');
        const l = song.lines[Number(liStr)];
        const tok = l?.tokens[Number(tiStr)];
        if (!l || !tok) return;
        stopStepWords();
        activeLineIdx = Number(liStr);
        selectedToken = { token: tok, line: l };
        srsToast = '';
        customMeaningDraft = '';
        speakTargetText(tok.text, 0.88);
        renderStudioDynamicSlot(song);
      });
    });
    slot.querySelector('[data-song-close-inspector]')?.addEventListener('click', () => {
      selectedToken = null;
      srsToast = '';
      renderStudioDynamicSlot(song);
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
      const tok = selectedToken.token;
      const meaning =
        song.isCustom || isPlaceholderMeaningVi(tok.meaningVi)
          ? customMeaningDraft.trim()
          : tok.meaningVi;
      if (!meaning || isPlaceholderMeaningVi(meaning)) {
        srsToast = 'Hãy nhập ngắn gọn nghĩa tiếng Việt trước khi lưu vào kho Ôn tập nhé!';
        renderStudioDynamicSlot(song);
        return;
      }
      try {
        await addCardToSrs({
          itemId: `song-${song.id}-${tok.text.slice(0, 16)}`,
          facet: 'vocab',
          hanzi: tok.text,
          pinyin: tok.reading ? `${tok.reading} · ${tok.phonetic}` : tok.phonetic,
          meaningVi: meaning,
          example: {
            hanzi: selectedToken.line.text,
            pinyin: '',
            vi: selectedToken.line.translationVi,
          },
          tags: [lang === 'zh' ? 'zh-song' : `${lang}-song`, 'singlab'],
        });
        savedSrsKeys.add(tok.text.trim().toLowerCase());
        audioService.playSfx('ok');
        srsToast = 'Đã lưu vào kho Ôn tập thông minh!';
        renderStudioDynamicSlot(song);
      } catch {
        srsToast = 'Chưa lưu được thẻ lúc này — bạn thử lại nhé.';
        renderStudioDynamicSlot(song);
      }
    });

    // Bind Tab 2 Coach navigation, step-words, video loop & Push-to-Talk
    slot.querySelector('[data-coach-prev]')?.addEventListener('click', () => {
      if (activeLineIdx <= 0) return;
      stopMicAndPlayback();
      activeLineIdx -= 1;
      speechFeedback = null;
      renderStudioDynamicSlot(song);
    });
    slot.querySelector('[data-coach-next]')?.addEventListener('click', () => {
      if (activeLineIdx >= song.lines.length - 1) return;
      stopMicAndPlayback();
      activeLineIdx += 1;
      speechFeedback = null;
      renderStudioDynamicSlot(song);
    });
    slot.querySelector('[data-coach-loop-yt]')?.addEventListener('click', () => {
      if (!curLine) return;
      stopStepWords();
      loopCurrentLine = true;
      seekVideoToLine(curLine, true);
      renderStudioDynamicSlot(song);
    });
    slot.querySelector('[data-coach-step-words]')?.addEventListener('click', () => {
      if (!curLine) return;
      if (steppingWords) {
        stopStepWords();
        stopLangSpeech();
        renderStudioDynamicSlot(song);
        return;
      }
      steppingWords = true;
      steppingTokenIdx = 0;
      const runStep = (idx: number) => {
        if (disposed || !steppingWords || !curLine) return;
        if (idx >= curLine.tokens.length) {
          stopStepWords();
          renderStudioDynamicSlot(song);
          return;
        }
        steppingTokenIdx = idx;
        renderStudioDynamicSlot(song);
        const tok = curLine.tokens[idx];
        speakTargetText(tok.text, 0.72);
        const delayMs = Math.max(950, Math.min(2200, tok.text.length * 320 + 650));
        stepWordTimer = window.setTimeout(() => runStep(idx + 1), delayMs);
      };
      runStep(0);
    });

    const buildLineExpectedReading = (line: SongLyricLine): string | undefined => {
      if (lang === 'zh') {
        const py = line.tokens.map((t) => t.phonetic).filter(Boolean).join(' ').trim();
        return py || undefined;
      }
      if (lang === 'ja') {
        const rd = line.tokens.map((t) => (t.reading || t.text || '').trim()).join('').trim();
        return rd || undefined;
      }
      return undefined;
    };

    const applyCoachSpeechResult = (
      heard: string,
      recUrl: string | null,
      errKind?: Parameters<typeof recognizeErrorMessage>[0],
      extra?: {
        alternatives?: Array<{ text: string; confidence?: number }>;
        confidence?: number;
        hadUnknownToken?: boolean;
        pcm16k?: Float32Array;
      },
    ) => {
      if (!curLine) return;
      if (heard) {
        const evaluated = evaluatePhoneticPronunciation({
          lang,
          expected: curLine.text,
          expectedReading: buildLineExpectedReading(curLine),
          transcript: heard,
          alternatives: extra?.alternatives,
          confidence: extra?.confidence,
          hadUnknownToken: extra?.hadUnknownToken,
          ageBand: settings.ageBand,
          pcm16k: extra?.pcm16k,
        });
        const ok = evaluated.verdict === 'passed';
        audioService.playSfx(ok ? 'ok' : 'err');
        speechFeedback = {
          ok,
          heard: evaluated.heardTranscript || heard,
          msgVi: evaluated.reasonVi,
          phoneticScore: evaluated,
        };
      } else {
        speechFeedback = {
          ok: Boolean(recUrl),
          heard: '',
          msgVi: recUrl
            ? 'Đã thu xong giọng hát của bạn — bấm "Nghe lại giọng mình" để đối chiếu với bản mẫu!'
            : errKind
              ? recognizeErrorMessage(errKind)
              : 'Chưa thu được âm thanh rõ — bạn kiểm tra micro rồi thử lại nhé.',
          phoneticScore: null,
        };
      }
      renderStudioDynamicSlot(song);
    };

    const finishCoachCapture = async () => {
      if (!isCapturingSpeech || !curLine) return;
      isCapturingSpeech = false;
      const handle = liveSpeechHandle;
      const usedRec = coachUsesRecorder;
      liveSpeechHandle = null;
      coachUsesRecorder = false;
      const [recUrl, liveRes] = await Promise.all([
        usedRec ? recorder.stop().catch(() => null) : Promise.resolve(null),
        handle ? handle.stopAndFlush(1000).catch(() => null) : Promise.resolve(null),
      ]);
      if (disposed) {
        if (recUrl) revokeRecordedAudio(recUrl);
        return;
      }
      if (recUrl) {
        if (recordedUrl) revokeRecordedAudio(recordedUrl);
        recordedUrl = recUrl;
      }
      const pcm16k = usedRec ? recorder.getLastPcm16k?.() ?? undefined : undefined;
      const liveTranscript = liveRes?.transcript?.trim() ?? '';
      if (liveTranscript) {
        applyCoachSpeechResult(liveTranscript, recUrl, liveRes?.errorKind, {
          alternatives: liveRes?.alternatives,
          confidence: liveRes?.alternatives[0]?.confidence ?? 0.72,
          pcm16k,
        });
        return;
      }
      if (pcm16k && pcm16k.length >= 320) {
        try {
          const localRes = await recognizeLocalOrFallback({
            lang,
            target: curLine.text,
            targetReading: buildLineExpectedReading(curLine),
            lessonWords: song.lines.map((l) => l.text),
            pcm16k,
            settings,
            skipCloudWebSpeech: true,
          });
          if (disposed) return;
          if (localRes.transcript.trim()) {
            applyCoachSpeechResult(localRes.transcript.trim(), recUrl, undefined, {
              alternatives: localRes.alternatives,
              confidence: localRes.confidence,
              hadUnknownToken: localRes.hadUnknownToken,
              pcm16k,
            });
            return;
          }
        } catch {
          // rơi mềm về hiển thị bản thu tự nghe
        }
      }
      applyCoachSpeechResult('', recUrl, liveRes?.errorKind);
    };

    const startCoachCapture = async () => {
      if (isCapturingSpeech || !curLine) return;
      stopStepWords();
      stopMetronome();
      audioService.stop();
      stopLangSpeech();
      if (ytPlayer) {
        try {
          ytPlayer.pauseVideo?.();
        } catch {
          // ignore
        }
      }
      if (playbackAudio) {
        try {
          playbackAudio.pause();
        } catch {
          // ignore
        }
        playbackAudio = null;
      }
      speechFeedback = null;
      liveHeardText = '';
      isCapturingSpeech = true;
      const appleTouch = isAppleTouchDevice();
      const cloudAllowed = isVoiceCloudAllowedForSettings(settings);
      if (cloudAllowed && getSpeechRecognitionCtor() && !(appleTouch && preferLocalRecorderOnApple)) {
        let handle: LiveSpeechCaptureHandle | null = null;
        handle = startLiveSpeechCapture({
          lang: lang === 'zh' ? 'zh-CN' : lang === 'en' ? getEnglishAccent() : 'ja-JP',
          continuous: !appleTouch,
          maxDurationMs: appleTouch ? 14000 : undefined,
          onInterim: (heard) => {
            if (!isCapturingSpeech) return;
            liveHeardText = heard;
            const el = slot.querySelector<HTMLElement>('[data-song-live-heard]');
            if (el) el.textContent = `Đang nghe được: “${heard}”`;
          },
          onAutoEnd: appleTouch
            ? (liveRes) => {
                if (disposed || !isCapturingSpeech || liveSpeechHandle !== handle) return;
                isCapturingSpeech = false;
                liveSpeechHandle = null;
                coachUsesRecorder = false;
                if (
                  !liveRes.transcript.trim() &&
                  recorder.supported &&
                  (liveRes.errorKind === 'service-not-allowed' ||
                    liveRes.errorKind === 'audio-capture' ||
                    liveRes.errorKind === 'timeout')
                ) {
                  preferLocalRecorderOnApple = true;
                }
                applyCoachSpeechResult(liveRes.transcript.trim(), null, liveRes.errorKind ?? 'no-speech');
              }
            : undefined,
        });
        liveSpeechHandle = handle;
      }
      if (!appleTouch || !liveSpeechHandle) {
        coachUsesRecorder = await recorder.start().catch(() => false);
      } else {
        coachUsesRecorder = false;
      }
      if (disposed) {
        stopMicAndPlayback();
        return;
      }
      renderStudioDynamicSlot(song);
    };

    const pttBtn = slot.querySelector<HTMLButtonElement>('[data-song-ptt]');
    if (pttBtn) {
      pttBtn.addEventListener('contextmenu', (ev) => ev.preventDefault());
      pttBtn.addEventListener('click', () => {
        if (isCapturingSpeech) {
          void finishCoachCapture();
        } else {
          void startCoachCapture();
        }
      });
    }

    slot.querySelector('[data-song-play-rec]')?.addEventListener('click', () => {
      if (!recordedUrl) return;
      if (playbackAudio) {
        try {
          playbackAudio.pause();
        } catch {
          // ignore
        }
      }
      playbackAudio = new Audio(recordedUrl);
      playbackAudio.setAttribute?.('playsinline', '');
      void playbackAudio.play().catch(() => {});
    });

    // Bind Tab 3 LingoClip Fill-in-the-blank
    slot.querySelectorAll<HTMLButtonElement>('[data-fill-play]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const round = fillRounds[fillIdx];
        if (!round) return;
        speakTargetText(round.line.text, Number(btn.dataset.fillPlay) || 0.9);
      });
    });
    slot.querySelectorAll<HTMLButtonElement>('[data-fill-opt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const round = fillRounds[fillIdx];
        if (!round || round.picked) return;
        const val = btn.dataset.fillOpt ?? '';
        round.picked = val;
        round.isCorrect = val === round.targetToken.text.trim();
        audioService.playSfx(round.isCorrect ? 'ok' : 'err');
        renderStudioDynamicSlot(song);
      });
    });
    slot.querySelector('[data-fill-next]')?.addEventListener('click', async () => {
      if (fillIdx + 1 >= fillRounds.length) {
        fillFinished = true;
        const okCount = fillRounds.filter((r) => r.isCorrect).length;
        if (okCount > 0 && !fillXpAwarded) {
          fillXpAwarded = true;
          markSongCompleted(song.id);
          await recordStudyActivity({
            xpEarned: 20,
            source: 'lesson',
            activityKey: `singlab:${song.id}:${new Date().toISOString().slice(0, 10)}`,
          }).catch(() => {});
        }
        audioService.playSfx('cheer');
      } else {
        fillIdx += 1;
      }
      renderStudioDynamicSlot(song);
    });
    slot.querySelector('[data-fill-restart]')?.addEventListener('click', () => {
      fillRounds = buildFillRounds(song);
      fillIdx = 0;
      fillFinished = false;
      renderStudioDynamicSlot(song);
    });
  };

  const mountSongStudioShell = (song: SongLessonItem) => {
    const ytExternalUrl = song.youtubeVideoId
      ? `https://www.youtube.com/watch?v=${encodeURIComponent(song.youtubeVideoId)}&t=${Math.floor(song.hookStartSec)}s`
      : '';
    const effBpm = Math.round((song.bpm || 90) * playbackRate);

    body.innerHTML = `
      <div data-song-studio-screen="${escapeHtml(song.id)}" style="max-width:940px;margin:0 auto;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
          <a href="${escapeHtml(baseHref)}" class="btn btn-sm btn-soft">← Danh sách bài hát</a>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm btn-comm" data-song-tab="karaoke">1. Nghe &amp; Karaoke</button>
            <button type="button" class="btn btn-sm btn-soft" data-song-tab="coach">2. Hướng dẫn hát từng câu</button>
            <button type="button" class="btn btn-sm btn-soft" data-song-tab="fill">3. Điền từ LingoClip</button>
          </div>
        </div>

        <section class="clay-card" style="padding:14px 18px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <div>
            <div style="font-size:19px;font-weight:800;color:var(--ac-ink);">${escapeHtml(lang === 'zh' ? formatHanziForDisplay(song.title) : song.title)} <span style="font-size:13.5px;font-weight:700;color:var(--ac-brand-text);">· ${escapeHtml(song.titleVi)}</span></div>
            <div style="font-size:12.5px;color:var(--ac-muted);margin-top:2px;">${escapeHtml(song.artist)} · ${escapeHtml(song.tempoLabel)} · ${escapeHtml(song.trendBadge)}</div>
          </div>
          <span class="yw-room-pill">Chặng ${song.levelStage}</span>
        </section>

        <!-- Khối trình phát YouTube nhúng cố định (KHÔNG bị reload khi đổi tab/chạm chữ) -->
        <section class="clay-card" data-song-yt-card style="padding:14px 16px;margin-bottom:14px;">
          ${
            song.youtubeVideoId
              ? `<div data-song-yt-host style="width:100%;aspect-ratio:16/9;max-height:330px;border-radius:14px;overflow:hidden;background:#0F172A;display:flex;align-items:center;justify-content:center;color:#CBD5E1;font-size:13px;font-weight:700;">Đang nạp trình phát bài hát…</div>
                 <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-top:8px;">
                   <span data-song-yt-status style="font-size:12px;font-weight:700;color:var(--ac-muted);">Điệp khúc ${formatSecMMSS(song.hookStartSec)} – ${formatSecMMSS(song.hookEndSec)}</span>
                   <div style="display:flex;align-items:center;gap:8px;">
                     <button type="button" class="btn btn-sm btn-comm" data-song-play-hook style="padding:4px 11px;font-size:12px;">${UI_STROKE_ICONS.play} <span>Phát từ đầu điệp khúc</span></button>
                     <a href="${escapeHtml(ytExternalUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-soft" style="padding:4px 10px;font-size:12px;">Mở YouTube ↗</a>
                   </div>
                 </div>
                 <div data-song-yt-error hidden style="margin-top:8px;padding:8px 10px;border-radius:10px;background:var(--ac-gold-soft);font-size:12.5px;font-weight:700;color:#92400E;"></div>`
              : ''
          }
          <div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--ac-border);display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <span style="font-size:12px;font-weight:800;color:var(--ac-muted);">Tốc độ:</span>
              ${([0.75, 0.85, 1] as const)
                .map(
                  (r) =>
                    `<button type="button" class="btn btn-sm ${playbackRate === r ? 'btn-comm' : 'btn-soft'}" data-song-rate="${r}" style="padding:4px 10px;font-size:12px;">${r}×</button>`,
                )
                .join('')}
              <button type="button" class="btn btn-sm btn-soft" data-song-toggle-loop style="padding:4px 10px;font-size:12px;">${LOOP_SVG} <span>Lặp câu này</span></button>
              <button type="button" class="btn btn-sm btn-soft" data-song-shadow-mode style="padding:4px 10px;font-size:12px;">Đọc đuổi 2 nhịp</button>
              <button type="button" class="btn btn-sm btn-soft" data-song-metronome style="padding:4px 10px;font-size:12px;">${BEAT_SVG} <span>Gõ nhịp ${effBpm} BPM</span></button>
              <span style="display:inline-flex;align-items:center;gap:4px;margin-left:2px;" aria-hidden="true">
                ${[0, 1, 2, 3].map((b) => `<span data-song-beat-dot="${b}" style="width:7px;height:7px;border-radius:999px;background:rgba(15,23,42,0.14);transition:transform 90ms ease,background 90ms ease;"></span>`).join('')}
              </span>
            </div>
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm ${showPhonetics ? 'btn-listen' : 'btn-soft'}" data-song-toggle-phonetics style="padding:4px 10px;font-size:12px;">
                ${lang === 'zh' ? 'Pinyin' : lang === 'en' ? 'IPA' : 'Furigana/Romaji'}: ${showPhonetics ? 'Bật' : 'Tắt'}
              </button>
              <button type="button" class="btn btn-sm btn-soft" data-song-toggle-gloss style="padding:4px 10px;font-size:12px;">
                Nghĩa từng chữ: ${showWordGloss ? 'Hiện' : 'Ẩn'}
              </button>
            </div>
          </div>
          <div data-song-shadow-banner hidden style="margin-top:8px;padding:8px 12px;border-radius:10px;background:var(--ac-brand-soft);border:1.5px solid var(--ac-brand);color:var(--ac-brand-text);font-size:12.5px;font-weight:800;"></div>
        </section>

        <div data-song-dynamic-slot></div>
      </div>
    `;

    // Bind persistent studio controls (chạy 1 lần duy nhất, không làm reload video!)
    body.querySelectorAll<HTMLButtonElement>('[data-song-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextTab = btn.dataset.songTab as SingTab;
        if (!nextTab || nextTab === activeTab) return;
        audioService.playSfx('tap');
        stopMicAndPlayback();
        if (nextTab === 'fill' && ytPlayer) {
          try {
            ytPlayer.pauseVideo?.();
          } catch {
            // ignore
          }
        }
        activeTab = nextTab;
        if (nextTab === 'fill' && fillRounds.length === 0) {
          fillRounds = buildFillRounds(song);
          fillIdx = 0;
          fillFinished = false;
        }
        renderStudioDynamicSlot(song);
      });
    });

    body.querySelector('[data-song-play-hook]')?.addEventListener('click', () => {
      audioService.playSfx('tap');
      activeLineIdx = 0;
      loopCurrentLine = false;
      const firstLine = song.lines[0];
      if (firstLine) seekVideoToLine(firstLine, true);
      renderStudioDynamicSlot(song);
    });

    body.querySelectorAll<HTMLButtonElement>('[data-song-rate]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playbackRate = (Number(btn.dataset.songRate) || 1) as 0.75 | 0.85 | 1;
        try {
          ytPlayer?.setPlaybackRate?.(playbackRate);
        } catch {
          // ignore
        }
        if (metronomeOn) startMetronome(song.bpm);
        renderStudioDynamicSlot(song);
      });
    });

    body.querySelector('[data-song-toggle-loop]')?.addEventListener('click', () => {
      loopCurrentLine = !loopCurrentLine;
      if (loopCurrentLine) {
        shadowingMode = false;
        stopShadowPause();
      }
      audioService.playSfx('toggle');
      if (loopCurrentLine && song.lines[activeLineIdx]) {
        seekVideoToLine(song.lines[activeLineIdx], true);
      }
      renderStudioDynamicSlot(song);
    });

    body.querySelector('[data-song-shadow-mode]')?.addEventListener('click', () => {
      shadowingMode = !shadowingMode;
      audioService.playSfx('toggle');
      if (shadowingMode) {
        loopCurrentLine = false;
        stopShadowPause();
        const curLine = song.lines[activeLineIdx];
        if (curLine) seekVideoToLine(curLine, true);
      } else {
        stopShadowPause();
      }
      renderStudioDynamicSlot(song);
    });

    body.querySelector('[data-song-metronome]')?.addEventListener('click', () => {
      audioService.playSfx('toggle');
      if (metronomeOn) stopMetronome();
      else startMetronome(song.bpm);
      renderStudioDynamicSlot(song);
    });

    body.querySelector('[data-song-toggle-phonetics]')?.addEventListener('click', () => {
      showPhonetics = !showPhonetics;
      if (lang !== 'zh') setLangHintsPreference(lang, showPhonetics);
      audioService.playSfx('toggle');
      renderStudioDynamicSlot(song);
    });

    body.querySelector('[data-song-toggle-gloss]')?.addEventListener('click', () => {
      showWordGloss = !showWordGloss;
      audioService.playSfx('toggle');
      renderStudioDynamicSlot(song);
    });

    studioShellMounted = true;
    renderStudioDynamicSlot(song);
    if (song.youtubeVideoId) {
      void mountYoutubeEmbedIfNeeded(song);
    }
  };

  const render = () => {
    if (disposed) return;
    if (activeSong) {
      if (!studioShellMounted) {
        mountSongStudioShell(activeSong);
      } else {
        renderStudioDynamicSlot(activeSong);
      }
    } else {
      studioShellMounted = false;
      renderSongHub();
    }
  };

  render();

  return () => {
    disposed = true;
    stopMetronome();
    if (metronomeCtx) {
      try {
        void metronomeCtx.close();
      } catch {
        // ignore
      }
      metronomeCtx = null;
    }
    destroyYtPlayer();
    stopMicAndPlayback();
    audioService.stop();
    stopLangSpeech();
    if (recordedUrl) {
      revokeRecordedAudio(recordedUrl);
      recordedUrl = null;
    }
  };
}
