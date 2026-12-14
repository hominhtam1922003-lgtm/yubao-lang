/**
 * Yubao SingLab — Học Ngoại Ngữ Qua Lời Bài Hát Hot Douyin / TikTok (`SongLabScreen.ts`):
 * - 3 chế độ học liền mạch trong 1 chạm:
 *   1. Nghe & Hát Karaoke từng chữ (nhúng YouTube IFrame chính thức + tốc độ 0.75×/0.85×/1.0× + lặp A–B + chạm chữ tra nghĩa & lưu SRS)
 *   2. Dạy Từng Chữ & Cách Hát (tách từng câu, đối chiếu Đọc chuẩn thanh điệu vs Hát theo nhịp, Push-to-Talk đọc/hát theo & nghe lại giọng mình)
 *   3. Luyện Tai Điền Từ kiểu LingoClip (nghe câu hát chọn từ bị che + cộng XP & lưu hoàn thành)
 * - Kèm Xưởng Tự Thêm Bài Hát (BYO Song Studio): dán link YouTube + lời bài hát mới bất kỳ -> tách chữ & gắn Pinyin 4 thanh tức thì!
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
        onError?: () => void;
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
    // Xáo trộn ổn định theo id dòng
    const pickedDistractors: string[] = [];
    for (let i = 0; i < distractors.length && pickedDistractors.length < 3; i++) {
      const idx = (i * 3 + rounds.length) % distractors.length;
      const cand = distractors[idx];
      if (cand && !pickedDistractors.includes(cand)) pickedDistractors.push(cand);
    }
    const opts = [chosen.text.trim(), ...pickedDistractors];
    // Đảo vị trí đáp án đúng theo chỉ số vòng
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
  const langLabel = lang === 'zh' ? 'Tiếng Trung · Hot Douyin' : lang === 'en' ? 'Tiếng Anh · Hot TikTok' : 'Tiếng Nhật · J-Pop & Anime';

  let disposed = false;
  let showByoComposer = false;
  let byoError = '';
  let byoTitle = '';
  let byoArtist = '';
  let byoYoutube = '';
  let byoLyrics = '';
  let byoStartSec = '0';

  // Trạng thái trong màn học 1 bài hát
  let activeSong: SongLessonItem | undefined = songId ? findSongById(songId, lang, ageBand) : undefined;
  let activeTab: SingTab = 'karaoke';
  let showPhonetics = lang === 'zh' ? settings.pinyinMode !== 'off' : getLangHintsPreference(lang);
  let showWordGloss = true;
  let playbackRate: 0.75 | 0.85 | 1 = 1;
  let activeLineIdx = 0;
  let loopCurrentLine = false;
  let videoLoaded = false;
  let videoError = '';
  let ytPlayer: YtPlayerLike | null = null;
  let ytSyncTimer: number | null = null;

  // Thẻ giải nghĩa từ vừa chạm
  let selectedToken: { token: SongLyricToken; line: SongLyricLine } | null = null;
  let savedSrsKeys = new Set<string>(allCards.map((c) => c.hanzi.trim().toLowerCase()));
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

  const stopPlayerSync = () => {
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
    videoLoaded = false;
  };

  const stopMicAndPlayback = () => {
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
    if (lang === 'zh') return `<span class="pinyin" style="font-size:11.5px;display:block;line-height:1.25;">${colorizeTonePinyin(tok.phonetic)}</span>`;
    if (lang === 'en') return `<span class="ipa-text" style="font-size:11px;color:var(--ac-muted);display:block;line-height:1.25;">${escapeHtml(tok.phonetic)}</span>`;
    return `<span class="romaji-text" style="font-size:11px;color:var(--ac-muted);display:block;line-height:1.25;">${escapeHtml(tok.phonetic)}</span>`;
  };

  const seekVideoToLine = (line: SongLyricLine, autoPlay = true) => {
    if (!ytPlayer) return;
    try {
      ytPlayer.setPlaybackRate?.(playbackRate);
      ytPlayer.seekTo?.(line.startSec, true);
      if (autoPlay) ytPlayer.playVideo?.();
    } catch {
      // ignore
    }
  };

  const mountYoutubeEmbedIfNeeded = async () => {
    if (!activeSong?.youtubeVideoId || !videoLoaded) return;
    const hostEl = body.querySelector<HTMLElement>('[data-song-yt-host]');
    if (!hostEl) return;
    const yt = await loadYoutubeIframeApi();
    if (disposed || !activeSong?.youtubeVideoId || !hostEl.isConnected) return;
    if (!yt?.Player) {
      videoError = 'Không tải được trình phát YouTube lúc này — bạn vẫn có thể học trọn vẹn bằng chế độ Đọc chuẩn từng chữ bên dưới!';
      render();
      return;
    }
    hostEl.innerHTML = '<div data-song-yt-inner style="width:100%;height:100%;"></div>';
    const inner = hostEl.querySelector<HTMLElement>('[data-song-yt-inner]')!;
    ytPlayer = new yt.Player(inner, {
      videoId: activeSong.youtubeVideoId,
      width: '100%',
      height: '100%',
      host: 'https://www.youtube-nocookie.com',
      playerVars: {
        start: Math.floor(activeSong.hookStartSec),
        rel: 0,
        modestbranding: 1,
        playsinline: 1,
      },
      events: {
        onReady: (ev) => {
          if (disposed) return;
          try {
            ev.target.setPlaybackRate?.(playbackRate);
            ev.target.seekTo?.(activeSong!.lines[activeLineIdx]?.startSec ?? activeSong!.hookStartSec, true);
            ev.target.playVideo?.();
          } catch {
            // ignore
          }
          stopPlayerSync();
          ytSyncTimer = window.setInterval(() => {
            if (disposed || !ytPlayer || !activeSong) return;
            const t = ytPlayer.getCurrentTime?.() ?? -1;
            const state = ytPlayer.getPlayerState?.() ?? -1;
            if (state !== 1 || t < 0) return; // 1 = playing
            const curLine = activeSong.lines[activeLineIdx];
            if (loopCurrentLine && curLine && t >= curLine.endSec) {
              ytPlayer.seekTo?.(curLine.startSec, true);
              return;
            }
            const foundIdx = activeSong.lines.findIndex((l) => t >= l.startSec && t < l.endSec);
            if (foundIdx >= 0 && foundIdx !== activeLineIdx) {
              activeLineIdx = foundIdx;
              body.querySelectorAll<HTMLElement>('[data-song-line-idx]').forEach((el) => {
                const isCur = Number(el.dataset.songLineIdx) === activeLineIdx;
                el.style.borderColor = isCur ? 'var(--ac-brand)' : 'var(--ac-border)';
                el.style.background = isCur ? 'var(--ac-brand-soft)' : 'var(--ac-surface)';
              });
            }
          }, 250);
        },
        onError: () => {
          if (disposed) return;
          videoError = 'Video gốc đang giới hạn nhúng tại vùng này — chuyển sang Nghe đọc chuẩn từng chữ của Yubao Lang nhé!';
          destroyYtPlayer();
          render();
        },
      },
    });
  };

  const renderSongHub = () => {
    const songs = listSongsForLanguage(lang, ageBand);
    const completedIds = new Set(getCompletedSongIds());

    body.innerHTML = `
      <div data-song-hub-screen style="max-width:920px;margin:0 auto;">
        <section class="clay-card" style="padding:20px 22px;margin-bottom:16px;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
            <div style="flex:1;min-width:220px;">
              <div style="display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border-radius:999px;background:var(--ac-brand-soft);color:var(--ac-brand-text);font-size:11.5px;font-weight:800;margin-bottom:6px;">
                ${MUSIC_NOTE_SVG} <span>Yubao SingLab · ${escapeHtml(langLabel)}</span>
              </div>
              <h1 style="margin:0;font-size:23px;font-weight:800;color:var(--ac-ink);">Học Qua Lời Bài Hát Hot Douyin &amp; TikTok</h1>
              <p style="margin:6px 0 0;font-size:13.5px;color:var(--ac-muted);line-height:1.55;">
                Học từng đoạn điệp khúc 30 giây nổi tiếng nhất: <strong>chạm từng chữ xem nghĩa &amp; lưu thẻ Ôn tập</strong>, nghe đọc chuẩn thanh điệu/nối âm, rồi hát theo nhịp với tốc độ 0.75× và chấm phát âm Push-to-Talk.
              </p>
            </div>
            <button type="button" class="btn btn-sm ${showByoComposer ? 'btn-soft' : 'btn-comm'}" data-song-toggle-byo>
              ${SPARKLE_SVG} <span>${showByoComposer ? 'Thu gọn khung tự nhập' : '+ Học bài hát yêu thích của bạn'}</span>
            </button>
          </div>

          ${
            showByoComposer
              ? `<form data-song-byo-form style="margin-top:16px;padding:16px;border-radius:16px;background:var(--ac-surface-soft);border:1.5px solid var(--ac-brand);display:grid;gap:10px;">
                  <div style="font-size:14px;font-weight:800;color:var(--ac-ink);">Tạo bài học tức thì từ bất kỳ bài hát hot mới nào (lưu riêng trên máy bạn)</div>
                  <div style="font-size:12.5px;color:var(--ac-muted);line-height:1.45;">
                    Dán lời điệp khúc (${lang === 'zh' ? 'tự động gắn Pinyin 4 màu thanh điệu ngay lập tức!' : lang === 'en' ? 'tự tách từng từ luyện đọc chậm & điền từ!' : 'tự tách cụm Kana/Kanji luyện đọc từng nhịp!'}) kèm link YouTube nếu có.
                  </div>
                  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;">
                    <input type="text" data-byo-title required maxlength="80" value="${escapeHtml(byoTitle)}" placeholder="Tên bài hát (vd: Điệp khúc hot mới nhất)" style="padding:10px 12px;border-radius:11px;border:1.5px solid var(--ac-border);background:var(--ac-surface);color:var(--ac-ink);font-size:13.5px;font-weight:600;" />
                    <input type="text" data-byo-artist maxlength="60" value="${escapeHtml(byoArtist)}" placeholder="Ca sĩ (tuỳ chọn)" style="padding:10px 12px;border-radius:11px;border:1.5px solid var(--ac-border);background:var(--ac-surface);color:var(--ac-ink);font-size:13.5px;font-weight:600;" />
                  </div>
                  <div style="display:grid;grid-template-columns:2fr 1fr;gap:10px;">
                    <input type="url" data-byo-yt value="${escapeHtml(byoYoutube)}" placeholder="Link YouTube chính thức (tuỳ chọn, vd https://youtu.be/...)" style="padding:10px 12px;border-radius:11px;border:1.5px solid var(--ac-border);background:var(--ac-surface);color:var(--ac-ink);font-size:13px;" />
                    <input type="number" data-byo-start min="0" max="600" value="${escapeHtml(byoStartSec)}" placeholder="Giây bắt đầu điệp khúc" style="padding:10px 12px;border-radius:11px;border:1.5px solid var(--ac-border);background:var(--ac-surface);color:var(--ac-ink);font-size:13px;" />
                  </div>
                  <textarea data-byo-lyrics rows="4" required placeholder="${escapeHtml(
                    lang === 'zh'
                      ? 'Dán mỗi câu hát 1 dòng (tối đa 16 dòng), ví dụ:\n你问我爱你有多深\n月亮代表我的心'
                      : lang === 'en'
                        ? 'Paste 1 lyric line per row (max 16 lines), e.g.:\nYou can count on me like one, two, three\nI will be there'
                        : 'Dán mỗi câu hát tiếng Nhật 1 dòng (tối đa 16 dòng), ví dụ:\nいつまでも一緒にいたい',
                  )}" style="padding:10px 12px;border-radius:12px;border:1.5px solid var(--ac-border);background:var(--ac-surface);color:var(--ac-ink);font-size:14px;line-height:1.5;">${escapeHtml(byoLyrics)}</textarea>
                  ${byoError ? `<div style="font-size:12.5px;font-weight:700;color:var(--ac-err-deep);">${escapeHtml(byoError)}</div>` : ''}
                  <div style="display:flex;justify-content:flex-end;gap:8px;">
                    <button type="submit" class="btn btn-sm btn-comm" data-byo-submit>Tạo bài học từng chữ ngay →</button>
                  </div>
                </form>`
              : ''
          }
        </section>

        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(275px,1fr));gap:14px;">
          ${songs
            .map((s) => {
              const knownPct = computeKnownPercentForSong(s, allCards);
              const done = completedIds.has(s.id);
              return `
                <article class="clay-card" data-song-card="${escapeHtml(s.id)}" style="padding:16px 18px;display:flex;flex-direction:column;justify-content:space-between;gap:12px;">
                  <div>
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
                      <span class="yw-room-pill" style="font-size:11px;padding:2px 9px;">${escapeHtml(s.trendBadge)}</span>
                      <span style="font-size:11.5px;font-weight:800;color:${done ? '#047857' : 'var(--ac-muted)'};">
                        ${done ? 'Đã hoàn thành ✓' : `Chặng ${s.levelStage} · ${escapeHtml(s.tempoLabel)}`}
                      </span>
                    </div>
                    <h2 style="margin:0;font-size:18px;font-weight:800;color:var(--ac-ink);">${escapeHtml(lang === 'zh' ? formatHanziForDisplay(s.title) : s.title)}</h2>
                    <div style="font-size:13px;font-weight:700;color:var(--ac-brand-text);margin-top:2px;">${escapeHtml(s.titleVi)} · ${escapeHtml(s.artist)}</div>
                    <p style="margin:8px 0 0;font-size:12.5px;color:var(--ac-muted);line-height:1.48;">${escapeHtml(s.focusSummaryVi)}</p>
                  </div>
                  <div style="display:flex;flex-direction:column;gap:8px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;font-weight:700;color:var(--ac-ink-2);">
                      <span>${s.lines.length} câu điệp khúc</span>
                      <span>${knownPct > 0 ? `Bạn đã quen ~${knownPct}% từ` : 'Phù hợp luyện mới'}</span>
                    </div>
                    <div style="display:flex;gap:8px;align-items:center;">
                      <a href="${escapeHtml(`${baseHref}/${s.id}`)}" class="btn btn-sm btn-comm" data-song-open="${escapeHtml(s.id)}" style="flex:1;justify-content:center;">Học từng chữ &amp; hát →</a>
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
            .join('')}
        </div>
      </div>
    `;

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

    body.querySelectorAll<HTMLButtonElement>('[data-song-delete-custom]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.songDeleteCustom;
        if (!id) return;
        deleteCustomSong(id);
        render();
      });
    });
  };

  const renderSongStudio = (song: SongLessonItem) => {
    const curLine = song.lines[activeLineIdx] ?? song.lines[0];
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
                    ${tok.phonetic ? `<span style="font-size:14px;font-weight:700;color:var(--ac-brand-text);">${lang === 'zh' ? colorizeTonePinyin(tok.phonetic) : escapeHtml(tok.phonetic)}</span>` : ''}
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
          ${
            song.youtubeVideoId
              ? `<section class="clay-card" style="padding:14px 16px;">
                  ${
                    videoLoaded
                      ? `<div data-song-yt-host style="width:100%;aspect-ratio:16/9;max-height:340px;border-radius:14px;overflow:hidden;background:#0F172A;"></div>`
                      : `<div style="padding:22px 16px;border-radius:14px;background:var(--ac-surface-soft);border:1.5px dashed var(--ac-border);text-align:center;display:flex;flex-direction:column;align-items:center;gap:10px;">
                          <div style="font-size:14px;font-weight:800;color:var(--ac-ink);">Phát đoạn điệp khúc chính thức qua YouTube Player (${song.hookStartSec}s – ${song.hookEndSec}s)</div>
                          <div style="font-size:12.5px;color:var(--ac-muted);max-width:460px;">Tự đồng bộ dòng hát theo thời gian thực, hỗ trợ chỉnh tốc độ 0.75× và lặp từng câu A–B. Hoặc chạm trực tiếp vào bất kỳ câu/chữ nào bên dưới để nghe giọng đọc chuẩn không cần video.</div>
                          <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">
                            <button type="button" class="btn btn-sm btn-comm" data-song-load-yt>${UI_STROKE_ICONS.play} <span>Mở Video &amp; Hát theo</span></button>
                            <button type="button" class="btn btn-sm btn-listen" data-song-speak-line="${activeLineIdx}">${UI_STROKE_ICONS.speaker} <span>Nghe đọc chuẩn Câu ${activeLineIdx + 1}</span></button>
                          </div>
                        </div>`
                  }
                  ${videoError ? `<div style="margin-top:8px;font-size:12.5px;font-weight:700;color:#B45309;">${escapeHtml(videoError)}</div>` : ''}
                  <div style="margin-top:10px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                      <span style="font-size:12px;font-weight:800;color:var(--ac-muted);">Tốc độ:</span>
                      ${([0.75, 0.85, 1] as const)
                        .map(
                          (r) =>
                            `<button type="button" class="btn btn-sm ${playbackRate === r ? 'btn-comm' : 'btn-soft'}" data-song-rate="${r}" style="padding:4px 10px;font-size:12px;">${r}×</button>`,
                        )
                        .join('')}
                      <button type="button" class="btn btn-sm ${loopCurrentLine ? 'btn-write' : 'btn-soft'}" data-song-toggle-loop style="padding:4px 10px;font-size:12px;">
                        ${LOOP_SVG} <span>${loopCurrentLine ? 'Đang lặp Câu ' + (activeLineIdx + 1) : 'Lặp câu này'}</span>
                      </button>
                    </div>
                    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                      <button type="button" class="btn btn-sm ${showPhonetics ? 'btn-listen' : 'btn-soft'}" data-song-toggle-phonetics style="padding:4px 10px;font-size:12px;">
                        ${lang === 'zh' ? 'Pinyin' : lang === 'en' ? 'IPA' : 'Furigana/Romaji'}: ${showPhonetics ? 'Bật' : 'Tắt'}
                      </button>
                      <button type="button" class="btn btn-sm ${showWordGloss ? 'btn-soft' : 'btn-soft'}" data-song-toggle-gloss style="padding:4px 10px;font-size:12px;">
                        Nghĩa từng chữ: ${showWordGloss ? 'Hiện' : 'Ẩn'}
                      </button>
                    </div>
                  </div>
                </section>`
              : `<div style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-sm ${showPhonetics ? 'btn-listen' : 'btn-soft'}" data-song-toggle-phonetics style="padding:4px 10px;font-size:12px;">
                    ${lang === 'zh' ? 'Pinyin' : lang === 'en' ? 'IPA' : 'Furigana'}: ${showPhonetics ? 'Bật' : 'Tắt'}
                  </button>
                  <button type="button" class="btn btn-sm btn-soft" data-song-toggle-gloss style="padding:4px 10px;font-size:12px;">
                    Nghĩa từng chữ: ${showWordGloss ? 'Hiện' : 'Ẩn'}
                  </button>
                </div>`
          }

          ${tokenInspectorHtml}

          <section class="clay-card" style="padding:16px 18px;">
            <div style="font-size:12.5px;font-weight:800;color:var(--ac-muted);margin-bottom:10px;">
              Chạm từng chữ để nghe phát âm chuẩn &amp; lưu vào Ôn tập SRS · Bấm loa đầu dòng để nghe đọc cả câu
            </div>
            <div style="display:grid;gap:10px;">
              ${song.lines
                .map((line, idx) => {
                  const isActive = idx === activeLineIdx;
                  return `
                    <div data-song-line-idx="${idx}" style="padding:12px 14px;border-radius:15px;border:1.5px solid ${isActive ? 'var(--ac-brand)' : 'var(--ac-border)'};background:${isActive ? 'var(--ac-brand-soft)' : 'var(--ac-surface)'};transition:all 140ms ease;">
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap;">
                        <span style="font-size:11.5px;font-weight:800;color:var(--ac-brand-text);">Câu ${idx + 1}/${song.lines.length}</span>
                        <div style="display:flex;gap:6px;flex-wrap:wrap;">
                          <button type="button" class="btn btn-sm btn-listen" data-song-speak-line="${idx}" style="padding:3px 9px;font-size:11.5px;">${UI_STROKE_ICONS.speaker} <span>Đọc chuẩn</span></button>
                          <button type="button" class="btn btn-sm btn-soft" data-song-speak-line-slow="${idx}" style="padding:3px 9px;font-size:11.5px;">Chậm 0.72×</button>
                          ${videoLoaded ? `<button type="button" class="btn btn-sm btn-soft" data-song-seek-line="${idx}" style="padding:3px 9px;font-size:11.5px;">${UI_STROKE_ICONS.play} <span>Hát đoạn này</span></button>` : ''}
                          <button type="button" class="btn btn-sm btn-soft" data-song-open-coach="${idx}" style="padding:3px 9px;font-size:11.5px;">Tập hát câu này →</button>
                        </div>
                      </div>
                      <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:flex-end;">
                        ${line.tokens
                          .map((tok, tIdx) => {
                            const selected = selectedToken?.token === tok;
                            return `
                              <button type="button" data-song-token="${idx}:${tIdx}" style="display:inline-flex;flex-direction:column;align-items:center;padding:5px 9px;border-radius:11px;border:1.5px solid ${selected ? 'var(--ac-brand)' : 'rgba(15,23,42,0.09)'};background:${selected ? '#FFFFFF' : 'rgba(255,255,255,0.82)'};cursor:pointer;text-align:center;transition:transform 80ms ease;">
                                <span class="${lang === 'zh' ? 'hanzi' : lang === 'ja' ? 'ja-text' : ''}" style="font-size:${lang === 'en' ? '15.5px' : '18px'};font-weight:800;color:var(--ac-ink);line-height:1.35;">${formatTokenDisplayHtml(tok)}${tok.linkNext ? '<span style="color:#0284C7;font-weight:900;margin-left:2px;">‿</span>' : ''}</span>
                                ${formatTokenSubHtml(tok)}
                                ${showWordGloss && !song.isCustom ? `<span style="font-size:10.5px;color:var(--ac-muted);margin-top:2px;max-width:110px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(tok.meaningVi)}</span>` : ''}
                              </button>
                            `;
                          })
                          .join('')}
                      </div>
                      <div style="margin-top:8px;font-size:13px;font-weight:700;color:var(--ac-ink-2);">${escapeHtml(line.translationVi)}</div>
                      <div style="margin-top:4px;font-size:12px;color:var(--ac-muted);line-height:1.45;">Mẹo hát: ${escapeHtml(line.singingTipVi)}</div>
                    </div>
                  `;
                })
                .join('')}
            </div>
          </section>
        </div>
      `;
    } else if (activeTab === 'coach' && curLine) {
      tabBodyHtml = `
        <div style="display:grid;gap:14px;">
          ${tokenInspectorHtml}
          <section class="clay-card" data-song-coach-card style="padding:20px 22px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
              <span class="yw-room-pill">Huấn luyện từng chữ · Câu ${activeLineIdx + 1}/${song.lines.length}</span>
              <div style="display:flex;gap:6px;">
                <button type="button" class="btn btn-sm btn-soft" data-coach-prev ${activeLineIdx <= 0 ? 'disabled' : ''}>← Câu trước</button>
                <button type="button" class="btn btn-sm btn-soft" data-coach-next ${activeLineIdx >= song.lines.length - 1 ? 'disabled' : ''}>Câu sau →</button>
              </div>
            </div>

            <div style="padding:16px;border-radius:16px;background:var(--ac-surface-soft);border:1.5px solid var(--ac-border);margin-bottom:14px;">
              <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end;margin-bottom:10px;">
                ${curLine.tokens
                  .map(
                    (tok, tIdx) => `
                  <button type="button" data-song-token="${activeLineIdx}:${tIdx}" style="display:inline-flex;flex-direction:column;align-items:center;padding:7px 11px;border-radius:12px;border:1.5px solid ${tok.toneAlert ? '#D97706' : 'rgba(15,23,42,0.1)'};background:#FFFFFF;cursor:pointer;">
                    <span class="${lang === 'zh' ? 'hanzi' : lang === 'ja' ? 'ja-text' : ''}" style="font-size:${lang === 'en' ? '18px' : '22px'};font-weight:800;color:var(--ac-ink);">${formatTokenDisplayHtml(tok)}${tok.linkNext ? '<span style="color:#0284C7;margin-left:2px;">‿</span>' : ''}</span>
                    ${formatTokenSubHtml(tok)}
                    ${!song.isCustom ? `<span style="font-size:11px;color:var(--ac-muted);margin-top:2px;">${escapeHtml(tok.meaningVi)}</span>` : ''}
                  </button>
                `,
                  )
                  .join('')}
              </div>
              <div style="font-size:14.5px;font-weight:700;color:var(--ac-ink);">${escapeHtml(curLine.translationVi)}</div>
              <div style="margin-top:6px;padding:8px 11px;border-radius:11px;background:var(--ac-brand-soft);font-size:12.5px;font-weight:700;color:var(--ac-brand-text);line-height:1.45;">
                Mẹo phát âm &amp; hát: ${escapeHtml(curLine.singingTipVi)}
              </div>
            </div>

            <!-- Bước 1: Nghe mẫu chuẩn -> Bước 2: Đè giữ đọc/hát theo -->
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px;">
              <button type="button" class="btn btn-sm btn-listen" data-song-speak-line="${activeLineIdx}">${UI_STROKE_ICONS.speaker} <span>1. Nghe đọc chuẩn</span></button>
              <button type="button" class="btn btn-sm btn-soft" data-song-speak-line-slow="${activeLineIdx}">Nghe chậm 0.72×</button>
              ${
                song.youtubeVideoId
                  ? `<button type="button" class="btn btn-sm btn-soft" data-coach-play-yt>${UI_STROKE_ICONS.play} <span>Nghe bản hát YouTube</span></button>`
                  : ''
              }
            </div>

            <div style="padding:14px 16px;border-radius:16px;background:var(--ac-surface-soft);border:1.5px solid ${isCapturingSpeech ? 'var(--ac-brand)' : 'var(--ac-border)'};display:flex;flex-direction:column;gap:10px;">
              <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
                <button type="button" class="btn ${isCapturingSpeech ? 'btn-write' : 'btn-comm'}" data-song-ptt style="min-height:46px;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;">
                  ${isCapturingSpeech ? UI_STROKE_ICONS.stop : UI_STROKE_ICONS.mic}
                  <span>${isCapturingSpeech ? 'Đang thu… Bấm hoặc thả để chấm' : '2. Bấm (hoặc giữ) để đọc / hát theo'}</span>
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
              ${fillXpAwarded ? 'Đã cộng +20 XP và đánh dấu hoàn thành bài hát này.' : 'Bạn có thể chơi lại để ghi nhớ lời sâu hơn hoặc chuyển sang tab Tập hát từng câu!'}
            </p>
            <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm btn-soft" data-fill-restart>Làm lại điền từ</button>
              <button type="button" class="btn btn-sm btn-comm" data-song-tab="coach">Sang Tập hát từng câu →</button>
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

    body.innerHTML = `
      <div data-song-studio-screen="${escapeHtml(song.id)}" style="max-width:920px;margin:0 auto;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
          <a href="${escapeHtml(baseHref)}" class="btn btn-sm btn-soft">← Danh sách bài hát</a>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm ${activeTab === 'karaoke' ? 'btn-comm' : 'btn-soft'}" data-song-tab="karaoke">1. Nghe &amp; Karaoke</button>
            <button type="button" class="btn btn-sm ${activeTab === 'coach' ? 'btn-comm' : 'btn-soft'}" data-song-tab="coach">2. Dạy từng chữ &amp; Hát</button>
            <button type="button" class="btn btn-sm ${activeTab === 'fill' ? 'btn-comm' : 'btn-soft'}" data-song-tab="fill">3. Điền từ LingoClip</button>
          </div>
        </div>

        <section class="clay-card" style="padding:14px 18px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <div>
            <div style="font-size:19px;font-weight:800;color:var(--ac-ink);">${escapeHtml(lang === 'zh' ? formatHanziForDisplay(song.title) : song.title)} <span style="font-size:13.5px;font-weight:700;color:var(--ac-brand-text);">· ${escapeHtml(song.titleVi)}</span></div>
            <div style="font-size:12.5px;color:var(--ac-muted);margin-top:2px;">${escapeHtml(song.artist)} · ${escapeHtml(song.tempoLabel)} · ${escapeHtml(song.trendBadge)}</div>
          </div>
          <span class="yw-room-pill">Chặng ${song.levelStage}</span>
        </section>

        ${tabBodyHtml}
      </div>
    `;

    // Bind tab switching
    body.querySelectorAll<HTMLButtonElement>('[data-song-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextTab = btn.dataset.songTab as SingTab;
        if (!nextTab || nextTab === activeTab) return;
        audioService.playSfx('tap');
        stopMicAndPlayback();
        if (nextTab !== 'karaoke') destroyYtPlayer();
        activeTab = nextTab;
        if (nextTab === 'fill' && fillRounds.length === 0) {
          fillRounds = buildFillRounds(song);
          fillIdx = 0;
          fillFinished = false;
        }
        render();
      });
    });

    // Bind YouTube player controls
    body.querySelector('[data-song-load-yt]')?.addEventListener('click', () => {
      audioService.playSfx('tap');
      videoError = '';
      videoLoaded = true;
      render();
      void mountYoutubeEmbedIfNeeded();
    });
    body.querySelectorAll<HTMLButtonElement>('[data-song-rate]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playbackRate = (Number(btn.dataset.songRate) || 1) as 0.75 | 0.85 | 1;
        try {
          ytPlayer?.setPlaybackRate?.(playbackRate);
        } catch {
          // ignore
        }
        render();
      });
    });
    body.querySelector('[data-song-toggle-loop]')?.addEventListener('click', () => {
      loopCurrentLine = !loopCurrentLine;
      audioService.playSfx('toggle');
      render();
    });
    body.querySelector('[data-song-toggle-phonetics]')?.addEventListener('click', () => {
      showPhonetics = !showPhonetics;
      if (lang !== 'zh') setLangHintsPreference(lang, showPhonetics);
      audioService.playSfx('toggle');
      render();
    });
    body.querySelector('[data-song-toggle-gloss]')?.addEventListener('click', () => {
      showWordGloss = !showWordGloss;
      audioService.playSfx('toggle');
      render();
    });

    // Bind line speak / seek / open coach
    body.querySelectorAll<HTMLButtonElement>('[data-song-speak-line]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.songSpeakLine) || 0;
        const l = song.lines[i];
        if (!l) return;
        activeLineIdx = i;
        speakTargetText(l.text, 0.92);
      });
    });
    body.querySelectorAll<HTMLButtonElement>('[data-song-speak-line-slow]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.songSpeakLineSlow) || 0;
        const l = song.lines[i];
        if (!l) return;
        activeLineIdx = i;
        speakTargetText(l.text, 0.72);
      });
    });
    body.querySelectorAll<HTMLButtonElement>('[data-song-seek-line]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.songSeekLine) || 0;
        const l = song.lines[i];
        if (!l) return;
        activeLineIdx = i;
        seekVideoToLine(l, true);
        render();
      });
    });
    body.querySelectorAll<HTMLButtonElement>('[data-song-open-coach]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeLineIdx = Number(btn.dataset.songOpenCoach) || 0;
        destroyYtPlayer();
        activeTab = 'coach';
        speechFeedback = null;
        render();
      });
    });

    // Bind token tap-to-inspect & SRS save
    body.querySelectorAll<HTMLButtonElement>('[data-song-token]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [liStr, tiStr] = (btn.dataset.songToken ?? '').split(':');
        const l = song.lines[Number(liStr)];
        const tok = l?.tokens[Number(tiStr)];
        if (!l || !tok) return;
        activeLineIdx = Number(liStr);
        selectedToken = { token: tok, line: l };
        srsToast = '';
        customMeaningDraft = '';
        speakTargetText(tok.text, 0.88);
        render();
      });
    });
    body.querySelector('[data-song-close-inspector]')?.addEventListener('click', () => {
      selectedToken = null;
      srsToast = '';
      render();
    });
    body.querySelectorAll<HTMLButtonElement>('[data-song-speak-token]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!selectedToken) return;
        speakTargetText(selectedToken.token.text, Number(btn.dataset.songSpeakToken) || 0.9);
      });
    });
    body.querySelector<HTMLInputElement>('[data-song-custom-meaning]')?.addEventListener('input', (e) => {
      customMeaningDraft = (e.target as HTMLInputElement).value;
    });
    body.querySelector('[data-song-save-srs]')?.addEventListener('click', async () => {
      if (!selectedToken) return;
      const tok = selectedToken.token;
      const meaning =
        song.isCustom || isPlaceholderMeaningVi(tok.meaningVi)
          ? customMeaningDraft.trim()
          : tok.meaningVi;
      if (!meaning || isPlaceholderMeaningVi(meaning)) {
        srsToast = 'Hãy nhập ngắn gọn nghĩa tiếng Việt trước khi lưu vào kho Ôn tập nhé!';
        render();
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
        srsToast = 'Đã lưu vào kho Ôn tập thông minh FSRS!';
        render();
      } catch {
        srsToast = 'Chưa lưu được thẻ lúc này — bạn thử lại nhé.';
        render();
      }
    });

    // Bind Tab 2 Coach navigation & Push-to-Talk
    body.querySelector('[data-coach-prev]')?.addEventListener('click', () => {
      if (activeLineIdx <= 0) return;
      stopMicAndPlayback();
      activeLineIdx -= 1;
      speechFeedback = null;
      render();
    });
    body.querySelector('[data-coach-next]')?.addEventListener('click', () => {
      if (activeLineIdx >= song.lines.length - 1) return;
      stopMicAndPlayback();
      activeLineIdx += 1;
      speechFeedback = null;
      render();
    });
    body.querySelector('[data-coach-play-yt]')?.addEventListener('click', () => {
      activeTab = 'karaoke';
      videoLoaded = true;
      loopCurrentLine = true;
      render();
      void mountYoutubeEmbedIfNeeded();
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
      render();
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
      // Nếu Web Speech không có chữ (vd iPad tắt Dictation hoặc trẻ em tắt cloud) nhưng đã thu được PCM -> chấm cục bộ Vosk/Whisper!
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
      audioService.stop();
      stopLangSpeech();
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
            const el = body.querySelector<HTMLElement>('[data-song-live-heard]');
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
      // Trên iPad/iPhone: KHÔNG mở recorder.start() song song với webkitSpeechRecognition để tránh xung đột AVAudioSession
      if (!appleTouch || !liveSpeechHandle) {
        coachUsesRecorder = await recorder.start().catch(() => false);
      } else {
        coachUsesRecorder = false;
      }
      if (disposed) {
        stopMicAndPlayback();
        return;
      }
      render();
    };

    const pttBtn = body.querySelector<HTMLButtonElement>('[data-song-ptt]');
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

    body.querySelector('[data-song-play-rec]')?.addEventListener('click', () => {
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
    body.querySelectorAll<HTMLButtonElement>('[data-fill-play]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const round = fillRounds[fillIdx];
        if (!round) return;
        speakTargetText(round.line.text, Number(btn.dataset.fillPlay) || 0.9);
      });
    });
    body.querySelectorAll<HTMLButtonElement>('[data-fill-opt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const round = fillRounds[fillIdx];
        if (!round || round.picked) return;
        const val = btn.dataset.fillOpt ?? '';
        round.picked = val;
        round.isCorrect = val === round.targetToken.text.trim();
        audioService.playSfx(round.isCorrect ? 'ok' : 'err');
        render();
      });
    });
    body.querySelector('[data-fill-next]')?.addEventListener('click', async () => {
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
      render();
    });
    body.querySelector('[data-fill-restart]')?.addEventListener('click', () => {
      fillRounds = buildFillRounds(song);
      fillIdx = 0;
      fillFinished = false;
      render();
    });

    if (videoLoaded && activeTab === 'karaoke' && !ytPlayer) {
      void mountYoutubeEmbedIfNeeded();
    }
  };

  const render = () => {
    if (disposed) return;
    if (activeSong) {
      renderSongStudio(activeSong);
    } else {
      renderSongHub();
    }
  };

  render();

  return () => {
    disposed = true;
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
