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
import { formatHanziForDisplay } from '../utils/hanziScript';
import { escapeHtml } from '../utils/html';
import { renderJapaneseRubyHtml } from '../utils/japaneseFurigana';
import { colorizeTonePinyin } from '../utils/pinyinLookup';

type SingTab = 'karaoke' | 'fill';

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
  let hubSearchQuery = '';

  const activeSong: SongLessonItem | undefined = songId ? findSongById(songId, lang, ageBand) : undefined;
  let activeTab: SingTab = 'karaoke';
  let showPhonetics = lang === 'zh' ? true : getLangHintsPreference(lang) !== false;
  let showTranslation = true;
  let playbackRate: 0.75 | 0.85 | 1 = 1;
  let activeLineIdx = 0;
  let loopCurrentLine = false;
  let videoError = '';
  let ytPlayer: YtPlayerLike | null = null;
  let ytSyncTimer: number | null = null;
  let ytMountedForSongId: string | null = null;
  let studioShellMounted = false;

  let selectedToken: { token: SongLyricToken; line: SongLyricLine } | null = null;
  const savedSrsKeys = new Set<string>(allCards.map((c) => c.hanzi.trim().toLowerCase()));
  let srsToast = '';
  let customMeaningDraft = '';

  let fillRounds: FillBlankRound[] = activeSong ? buildFillRounds(activeSong) : [];
  let fillIdx = 0;
  let fillFinished = false;
  let fillXpAwarded = false;

  const stopYtSync = () => {
    if (ytSyncTimer !== null) {
      window.clearInterval(ytSyncTimer);
      ytSyncTimer = null;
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
      ytPlayer.seekTo?.(Math.max(0, line.startSec), true);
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
    if (lang === 'zh') {
      return `<span class="pinyin" style="font-size:11.5px;line-height:1.2;">${colorizeTonePinyin(tok.phonetic)}</span>`;
    }
    if (lang === 'en') {
      const accentNote = getEnglishAccent() === 'en-GB' ? tok.phonetic.replace(/r\//g, '/') : tok.phonetic;
      return `<span class="ipa-text" style="font-size:11px;color:var(--ac-muted);">${escapeHtml(accentNote)}</span>`;
    }
    return `<span class="romaji-text" style="font-size:11px;color:var(--ac-muted);">${escapeHtml(tok.phonetic)}</span>`;
  };

  const updateActiveLineHighlightDom = () => {
    const lines = body.querySelectorAll<HTMLElement>('[data-song-line-idx]');
    lines.forEach((el) => {
      const i = Number(el.dataset.songLineIdx);
      const isAct = i === activeLineIdx;
      el.classList.toggle('is-active', isAct);
      if (isAct && typeof el.scrollIntoView === 'function') {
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
    const curLine = song.lines[activeLineIdx];
    const lineCounterEl = body.querySelector<HTMLElement>('[data-song-line-status]');
    if (lineCounterEl && curLine) {
      lineCounterEl.textContent = `Câu ${activeLineIdx + 1}/${song.lines.length} · ${formatSecMMSS(curLine.startSec)}–${formatSecMMSS(curLine.endSec)}`;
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
            } catch {
              // ignore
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
      ytSyncTimer = window.setInterval(() => {
        if (disposed || !ytPlayer?.getCurrentTime) return;
        let t = 0;
        let st = -1;
        try {
          t = ytPlayer.getCurrentTime() ?? 0;
          st = ytPlayer.getPlayerState?.() ?? -1;
        } catch {
          return;
        }
        if (st !== 1) return;
        const curL = song.lines[activeLineIdx];
        if (loopCurrentLine && curL && t >= curL.endSec) {
          ytPlayer.seekTo?.(curL.startSec, true);
          return;
        }
        const matchedIdx = song.lines.findIndex((l) => t >= l.startSec && t < l.endSec);
        if (matchedIdx >= 0 && matchedIdx !== activeLineIdx) {
          activeLineIdx = matchedIdx;
          updateActiveLineHighlightDom();
          syncControlBarState(song);
        }
      }, 250);
    } catch {
      host.innerHTML = `<iframe title="${escapeHtml(song.title)}" src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(song.youtubeVideoId)}?rel=0&modestbranding=1&playsinline=1" style="width:100%;height:100%;border:0;border-radius:14px;" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
    }
  };

  const renderInspectorSlot = (song: SongLessonItem) => {
    const slot = body.querySelector<HTMLElement>('[data-song-inspector-slot]');
    if (!slot) return;
    if (!selectedToken) {
      slot.innerHTML = `
        <div style="padding:12px 14px;border-radius:14px;background:var(--ac-bg-soft);border:1px dashed var(--ac-border);font-size:12.5px;color:var(--ac-muted);line-height:1.5;">
          Chạm vào bất kỳ chữ nào trong lời bài hát để nghe phát âm chuẩn &amp; lưu ngay vào kho Ôn tập.
        </div>
      `;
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
            ${tok.toneAlert ? `<div style="font-size:12px;color:#92400E;font-weight:700;margin-top:4px;">⚠ ${escapeHtml(tok.toneAlert)}</div>` : ''}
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
      slot.innerHTML = `
        <div class="yc-song-lyrics-col" data-song-lyrics-panel>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px;flex-wrap:wrap;">
            <span style="font-size:12.5px;font-weight:800;color:var(--ac-muted);">Lời bài hát song ngữ · Chạm câu để tua · Chạm chữ để tra</span>
            <span data-song-line-status style="font-size:12px;font-weight:800;color:var(--ac-brand-text);">Câu ${activeLineIdx + 1}/${song.lines.length}</span>
          </div>
          ${song.lines
            .map((line, idx) => {
              const isAct = idx === activeLineIdx;
              return `
                <div class="yc-lyric-line ${isAct ? 'is-active' : ''}" data-song-line-idx="${idx}">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
                    <span style="font-size:11.5px;font-weight:800;color:var(--ac-muted);">${formatSecMMSS(line.startSec)} – ${formatSecMMSS(line.endSec)}</span>
                    <div style="display:flex;gap:5px;">
                      ${song.youtubeVideoId ? `<button type="button" class="btn btn-sm btn-soft" data-song-seek-line="${idx}" style="padding:2px 8px;min-height:26px;font-size:11px;">▶ Hát đoạn này</button>` : ''}
                      <button type="button" class="btn btn-sm btn-soft" data-song-speak-line="${idx}" style="padding:2px 8px;min-height:26px;font-size:11px;">${UI_STROKE_ICONS.speaker} Đọc</button>
                    </div>
                  </div>
                  <div style="display:flex;flex-wrap:wrap;gap:3px;align-items:flex-end;">
                    ${line.tokens
                      .map((tok, tIdx) => {
                        const isSel = selectedToken?.token === tok;
                        return `
                          <button type="button" class="yc-lyric-word-btn ${isSel ? 'is-selected' : ''}" data-song-token="${idx}:${tIdx}">
                            ${formatTokenSubHtml(tok)}
                            <span class="${lang === 'zh' ? 'hanzi' : lang === 'ja' ? 'ja-text' : ''}" style="font-size:${lang === 'en' ? '17px' : '21px'};font-weight:800;color:var(--ac-ink);line-height:1.3;">${formatTokenDisplayHtml(tok)}</span>
                          </button>
                        `;
                      })
                      .join('')}
                  </div>
                  ${showTranslation ? `<div style="margin-top:6px;font-size:13.5px;font-weight:600;color:var(--ac-ink-2);">${escapeHtml(line.translationVi)}</div>` : ''}
                  ${isAct && line.singingTipVi ? `<div style="margin-top:5px;font-size:12px;color:var(--ac-brand-text);font-weight:700;">💡 ${escapeHtml(line.singingTipVi)}</div>` : ''}
                </div>
              `;
            })
            .join('')}
        </div>
      `;

      slot.querySelectorAll<HTMLButtonElement>('[data-song-seek-line]').forEach((btn) => {
        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const i = Number(btn.dataset.songSeekLine) || 0;
          const l = song.lines[i];
          if (!l) return;
          activeLineIdx = i;
          seekVideoToLine(l, true);
          updateActiveLineHighlightDom();
          syncControlBarState(song);
        });
      });
      slot.querySelectorAll<HTMLButtonElement>('[data-song-speak-line]').forEach((btn) => {
        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const i = Number(btn.dataset.songSpeakLine) || 0;
          const l = song.lines[i];
          if (!l) return;
          activeLineIdx = i;
          updateActiveLineHighlightDom();
          syncControlBarState(song);
          speakTargetText(l.text, 0.9);
        });
      });
      slot.querySelectorAll<HTMLButtonElement>('[data-song-token]').forEach((btn) => {
        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const [liStr, tiStr] = (btn.dataset.songToken ?? '').split(':');
          const l = song.lines[Number(liStr)];
          const tok = l?.tokens[Number(tiStr)];
          if (!l || !tok) return;
          activeLineIdx = Number(liStr);
          selectedToken = { token: tok, line: l };
          srsToast = '';
          customMeaningDraft = '';
          speakTargetText(tok.text, 0.88);
          renderStudioRightColumn(song);
        });
      });
      slot.querySelectorAll<HTMLElement>('[data-song-line-idx]').forEach((el) => {
        el.addEventListener('click', () => {
          const i = Number(el.dataset.songLineIdx) || 0;
          const l = song.lines[i];
          if (!l) return;
          activeLineIdx = i;
          if (song.youtubeVideoId) seekVideoToLine(l, true);
          else speakTargetText(l.text, 0.9);
          updateActiveLineHighlightDom();
          syncControlBarState(song);
        });
      });
      return;
    }

    // CHẾ ĐỘ 2: ĐIỀN TỪ ĐIỆP KHÚC (LINGOCLIP)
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
              <button type="button" role="tab" aria-selected="false" class="yc-seg-tab" data-song-tab="fill">Điền từ điệp khúc</button>
            </div>
          </div>

          <div class="yc-song-theater">
            <div class="yc-song-player-col">
              <section class="clay-card" style="padding:14px;display:flex;flex-direction:column;gap:12px;">
                ${
                  song.youtubeVideoId
                    ? `<div style="position:relative;width:100%;aspect-ratio:16/9;border-radius:14px;overflow:hidden;background:#0F172A;" data-yt-player-host></div>`
                    : `<div style="padding:20px;border-radius:14px;background:var(--ac-bg-soft);text-align:center;font-size:13px;color:var(--ac-muted);">Bài hát này luyện bằng giọng mẫu chuẩn từng câu ở cột lời bên phải.</div>`
                }
                <div data-song-video-error style="display:none;font-size:12px;color:#B45309;font-weight:700;"></div>

                <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                  <button type="button" class="btn btn-sm btn-soft" data-song-loop-toggle aria-pressed="false">${LOOP_SVG} <span>Lặp câu</span></button>
                  <button type="button" class="btn btn-sm btn-soft" data-song-rate="0.75">0.75×</button>
                  <button type="button" class="btn btn-sm btn-soft" data-song-rate="0.85">0.85×</button>
                  <button type="button" class="btn btn-sm btn-comm" data-song-rate="1">1.0×</button>
                </div>

                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-sm ${showPhonetics ? 'btn-comm' : 'btn-soft'}" data-song-toggle-ph></button>
                  <button type="button" class="btn btn-sm ${showTranslation ? 'btn-comm' : 'btn-soft'}" data-song-toggle-tr></button>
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

      void mountYoutubePlayer(song);
    }
    renderStudioRightColumn(song);
  };

  const renderSongHub = () => {
    const completedSet = new Set(getCompletedSongIds());
    const allSongs = listSongsForLanguage(lang, ageBand);
    const q = hubSearchQuery.trim().toLowerCase();
    const filtered = allSongs.filter((s) => {
      if (hubStageFilter === '1' && s.levelStage !== 1) return false;
      if (hubStageFilter === '2' && s.levelStage < 2) return false;
      if (q && !`${s.title} ${s.artist} ${s.titleVi ?? ''}`.toLowerCase().includes(q)) return false;
      return true;
    });

    body.innerHTML = `
      <div data-song-hub>
        ${renderMediaHubNavHtml(lang, 'songs', { hideSongs: ageBand === '4-6' })}

        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between;margin-bottom:14px;">
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm ${hubStageFilter === 'all' ? 'btn-comm' : 'btn-soft'}" data-song-stage-filter="all">Tất cả (${allSongs.length})</button>
            <button type="button" class="btn btn-sm ${hubStageFilter === '1' ? 'btn-comm' : 'btn-soft'}" data-song-stage-filter="1">Dễ hát (Chặng 1)</button>
            <button type="button" class="btn btn-sm ${hubStageFilter === '2' ? 'btn-comm' : 'btn-soft'}" data-song-stage-filter="2">Trung cấp (Chặng 2+)</button>
          </div>
          <div class="ac-search-wrap" style="max-width:280px;flex:1;min-width:200px;">
            <span class="ac-search-icon" aria-hidden="true">${UI_STROKE_ICONS.search}</span>
            <input type="search" data-song-search class="ac-search-input" value="${escapeHtml(hubSearchQuery)}" placeholder="Tìm tên bài hát, ca sĩ…" />
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:14px;">
          ${
            filtered.length === 0
              ? `<div class="clay-card" style="grid-column:1/-1;padding:28px;text-align:center;color:var(--ac-muted);">
                  Không tìm thấy bài hát phù hợp bộ lọc hiện tại.
                </div>`
              : filtered
                  .map((s) => {
                    const isDone = completedSet.has(s.id);
                    const knownPct = computeKnownPercentForSong(s, allCards);
                    return `
                      <a href="${baseHref}/${encodeURIComponent(s.id)}" class="clay-card" data-song-card="${escapeHtml(s.id)}" style="padding:18px;text-decoration:none;color:inherit;display:flex;flex-direction:column;gap:8px;border:1.5px solid ${isDone ? 'var(--ac-brand)' : 'var(--ac-border)'};">
                        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                          <span class="yw-room-pill" style="font-size:11px;">${escapeHtml(s.trendBadge)}</span>
                          <span style="font-size:11.5px;font-weight:800;color:${isDone ? 'var(--ac-brand-text)' : 'var(--ac-muted)'};">${isDone ? '✓ Đã học' : `Quen ${knownPct}% từ`}</span>
                        </div>
                        <div style="font-size:17px;font-weight:900;color:var(--ac-ink);line-height:1.3;">${escapeHtml(s.title)}</div>
                        <div style="font-size:13px;color:var(--ac-muted);font-weight:600;">${escapeHtml(s.artist)}${s.titleVi ? ` · ${escapeHtml(s.titleVi)}` : ''}</div>
                        <div style="font-size:12.5px;color:var(--ac-ink-2);line-height:1.45;flex:1;">${escapeHtml(s.focusSummaryVi)}</div>
                        <div style="margin-top:4px;font-size:13px;font-weight:800;color:var(--ac-brand-text);">Mở rạp hát lời song ngữ →</div>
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
