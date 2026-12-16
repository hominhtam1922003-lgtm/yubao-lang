/**
 * Phòng Nghe Bài Khóa & Trình Phát Karaoke 3 Dòng (`KaraokeListeningRoom.ts`):
 * - Hoạt động đồng nhất trên Web/PWA, Tauri Desktop, Android Capacitor và iOS Capacitor cho cả 3 ngôn ngữ (ZH/EN/JA).
 * - Ba chế độ nghe: Nghe liền · Nghe – nhại (chèn khoảng lặng tự động) · Chỉ tiếng đích.
 * - Màn Karaoke 3 dòng (câu trước mờ · câu hiện tại nổi kèm phiên âm/nghĩa Việt bật tắt · câu sau mờ),
 *   lặp câu, tốc độ 0.75×/0.85×/1×/1.25×, yêu thích câu, hẹn giờ tắt, đếm phút nghe hôm nay,
 *   Audio Lookahead N+1, điều khiển màn hình khóa Media Session & mở `QuickLookupSheet` tra từ ngay trong câu.
 */
import { audioService } from '../services/audioPlayer';
import {
  computeShadowingGapMs,
  getTodayListeningMinutes,
  isFavoriteSentence,
  recordListeningSeconds,
  toggleFavoriteSentence,
  type ListeningMode,
  type ListeningPlaylist,
  type ListeningSentenceItem,
  type SleepTimerOption,
} from '../services/listeningRoomService';
import {
  getJapaneseFuriganaEnabled,
  resolvePackagedAudioPath,
  speakChineseTts,
  speakLangText,
  stopLangSpeech,
} from '../services/langSpeech';
import {
  notifyNativeBackgroundMediaStart,
  notifyNativeBackgroundMediaStop,
} from '../services/nativeQuickLookup';
import { addCardToSrs } from '../services/srsEngine';
import { formatHanziForDisplay } from '../utils/hanziScript';
import { escapeHtml } from '../utils/html';
import { renderJapaneseRubyHtml } from '../utils/japaneseFurigana';
import { colorizeTonePinyin } from '../utils/pinyinLookup';
import { openQuickLookupSheet } from './QuickLookupSheet';
import { UI_STROKE_ICONS } from './uiFlags';

const OVERLAY_ID = 'yubao-karaoke-listening-room';
const SPEEDS = [0.75, 0.85, 1, 1.25] as const;
const SLEEP_OPTIONS: Array<{ value: SleepTimerOption; label: string }> = [
  { value: 0, label: 'Không' },
  { value: 10, label: '10p' },
  { value: 15, label: '15p' },
  { value: 30, label: '30p' },
  { value: -1, label: 'Hết bài' },
];

export function renderListeningRoomBannerHtml(opts: {
  playlist: ListeningPlaylist;
  buttonAttr?: string;
}): string {
  if (opts.playlist.items.length === 0) return '';
  const todayMin = getTodayListeningMinutes();
  const attr = opts.buttonAttr ?? 'data-open-listening-room';
  return `
    <section class="clay-card" data-listening-room-banner style="padding:14px 16px;margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;background:linear-gradient(135deg, var(--ac-surface) 0%, var(--ac-bg-soft) 100%);border:1.5px solid var(--ac-border);">
      <div style="min-width:210px;flex:1;">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
          <span class="yw-room-pill is-sky" style="font-size:11px;padding:2px 9px;">Phòng nghe Karaoke</span>
          <span style="font-size:12px;font-weight:700;color:var(--ac-muted);" data-listening-today-label>Nghe rảnh tay · Hôm nay ${todayMin} phút</span>
        </div>
        <div style="font-size:15px;font-weight:800;color:var(--ac-ink);">${escapeHtml(opts.playlist.title)}</div>
        <div style="font-size:12.5px;color:var(--ac-muted);margin-top:2px;">${escapeHtml(opts.playlist.subtitle)} · Nghe liền / Nghe – nhại / Chỉ tiếng đích</div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" class="btn btn-sm btn-listen" ${attr}="continuous">${UI_STROKE_ICONS.soundOn} Phát tất cả</button>
        <button type="button" class="btn btn-sm btn-soft" ${attr}="shadowing">Nghe – nhại</button>
      </div>
    </section>
  `;
}

let activeDispose: (() => void) | null = null;

export function closeKaraokeListeningRoom(): void {
  if (activeDispose) {
    const fn = activeDispose;
    activeDispose = null;
    fn();
  }
  if (typeof document !== 'undefined') {
    document.getElementById(OVERLAY_ID)?.remove();
  }
}

export function openKaraokeListeningRoom(
  playlist: ListeningPlaylist,
  opts?: { initialMode?: ListeningMode; startIndex?: number; onClose?: () => void },
): () => void {
  closeKaraokeListeningRoom();
  if (typeof document === 'undefined' || playlist.items.length === 0) return () => {};

  let idx = Math.max(0, Math.min(playlist.items.length - 1, opts?.startIndex ?? 0));
  let mode: ListeningMode = opts?.initialMode ?? 'continuous';
  let isPlaying = false;
  let speedIdx = 2; // 1.0x
  let repeatOne = false;
  let showPhonetic = true;
  let showVi = mode !== 'target-only';
  let sleepOption: SleepTimerOption = 0;
  let sleepDeadlineMs: number | null = null;
  let showPlaylistDrawer = false;
  let shadowingCountdownSec = 0;
  let savedSrsNotice = '';
  let playGen = 0;
  let disposed = false;

  let gapTimer: ReturnType<typeof setTimeout> | null = null;
  let shadowTickTimer: ReturnType<typeof setInterval> | null = null;
  let listenMinuteTicker: ReturnType<typeof setInterval> | null = null;
  let sleepCheckTimer: ReturnType<typeof setInterval> | null = null;

  const container = document.createElement('div');
  container.id = OVERLAY_ID;
  container.setAttribute('role', 'dialog');
  container.setAttribute('aria-modal', 'true');
  container.setAttribute('aria-label', 'Phòng nghe bài khóa kiểu Karaoke');
  container.setAttribute('data-karaoke-room', '1');
  container.style.cssText =
    'position:fixed;inset:0;z-index:1100;background:var(--ac-bg);display:flex;flex-direction:column;overflow:hidden;';
  document.body.appendChild(container);

  const clearTimers = () => {
    if (gapTimer !== null) {
      clearTimeout(gapTimer);
      gapTimer = null;
    }
    if (shadowTickTimer !== null) {
      clearInterval(shadowTickTimer);
      shadowTickTimer = null;
    }
    shadowingCountdownSec = 0;
  };

  const stopPlayback = () => {
    playGen += 1;
    isPlaying = false;
    clearTimers();
    stopLangSpeech();
    audioService.stop();
    audioService.setMediaSession({
      title: playlist.items[idx]?.target ?? playlist.title,
      artist: 'Yubao Lang · Phòng nghe',
      album: playlist.title,
      playbackState: 'paused',
    });
    notifyNativeBackgroundMediaStop();
  };

  const updateSleepTimer = (nextOpt: SleepTimerOption) => {
    sleepOption = nextOpt;
    if (nextOpt > 0) {
      sleepDeadlineMs = Date.now() + nextOpt * 60_000;
    } else {
      sleepDeadlineMs = null;
    }
  };

  const prefetchNext = (currentIdx: number) => {
    const nextItem = playlist.items[currentIdx + 1];
    if (!nextItem) return;
    const path = nextItem.audio || resolvePackagedAudioPath(nextItem.lang, nextItem.target);
    if (path) audioService.prefetch(path);
  };

  const formatSentenceHtml = (item: ListeningSentenceItem, isMain: boolean): string => {
    const size = isMain ? '26px' : '16px';
    if (item.lang === 'zh') {
      return `<div class="hanzi" lang="zh-Hans" style="font-size:${size};font-weight:${isMain ? 900 : 700};line-height:1.4;color:${isMain ? 'var(--ac-ink)' : 'var(--ac-muted)'};">${escapeHtml(formatHanziForDisplay(item.target))}</div>`;
    }
    if (item.lang === 'ja') {
      const furi = showPhonetic && getJapaneseFuriganaEnabled();
      return `<div lang="ja" style="font-size:${size};font-weight:${isMain ? 800 : 600};line-height:1.45;color:${isMain ? 'var(--ac-ink)' : 'var(--ac-muted)'};">${furi ? renderJapaneseRubyHtml(item.target) : escapeHtml(item.target)}</div>`;
    }
    return `<div lang="en" style="font-size:${isMain ? '23px' : '15px'};font-weight:${isMain ? 800 : 600};line-height:1.4;color:${isMain ? 'var(--ac-ink)' : 'var(--ac-muted)'};">${escapeHtml(item.target)}</div>`;
  };

  const renderPhoneticHtml = (item: ListeningSentenceItem): string => {
    if (!showPhonetic || !item.phonetic) return '';
    if (item.lang === 'zh') {
      return `<div class="pinyin" style="font-size:15.5px;margin-top:6px;">${colorizeTonePinyin(item.phonetic)}</div>`;
    }
    return `<div style="font-size:14px;font-weight:700;color:var(--ac-brand-text);margin-top:6px;">${escapeHtml(item.phonetic)}</div>`;
  };

  const updateShadowBadgeInPlace = () => {
    const badge = container.querySelector<HTMLElement>('[data-kr-shadow-badge]');
    if (!badge) return;
    if (shadowingCountdownSec > 0) {
      badge.style.display = 'inline-flex';
      badge.textContent = `Lượt bạn đọc nhại… ${shadowingCountdownSec}s`;
    } else {
      badge.style.display = 'none';
      badge.textContent = '';
    }
  };

  const advanceAfterCurrent = (gen: number, item: ListeningSentenceItem) => {
    if (disposed || gen !== playGen || !isPlaying) return;
    const rate = SPEEDS[speedIdx];
    const gapMs = mode === 'shadowing' ? computeShadowingGapMs(item.target, item.lang, rate) : 650;

    if (mode === 'shadowing') {
      shadowingCountdownSec = Math.max(1, Math.ceil(gapMs / 1000));
      updateShadowBadgeInPlace();
      const startedAt = Date.now();
      shadowTickTimer = setInterval(() => {
        if (disposed || gen !== playGen) {
          clearTimers();
          return;
        }
        const remain = Math.max(0, Math.ceil((gapMs - (Date.now() - startedAt)) / 1000));
        if (remain !== shadowingCountdownSec) {
          shadowingCountdownSec = remain;
          updateShadowBadgeInPlace();
        }
      }, 250);
    }

    gapTimer = setTimeout(() => {
      clearTimers();
      if (disposed || gen !== playGen || !isPlaying) return;

      if (sleepDeadlineMs !== null && Date.now() >= sleepDeadlineMs) {
        sleepOption = 0;
        sleepDeadlineMs = null;
        stopPlayback();
        render();
        return;
      }

      if (repeatOne) {
        playAtIndex(idx);
        return;
      }

      const nextIdx = idx + 1;
      if (nextIdx >= playlist.items.length) {
        stopPlayback();
        render();
        return;
      }
      if (sleepOption === -1 && playlist.items[nextIdx].topicId !== item.topicId) {
        sleepOption = 0;
        stopPlayback();
        render();
        return;
      }
      playAtIndex(nextIdx);
    }, gapMs);
  };

  const playAtIndex = (targetIdx: number) => {
    if (disposed) return;
    idx = Math.max(0, Math.min(playlist.items.length - 1, targetIdx));
    playGen += 1;
    const gen = playGen;
    clearTimers();
    stopLangSpeech();
    audioService.stop();
    isPlaying = true;
    savedSrsNotice = '';

    const item = playlist.items[idx];
    const rate = SPEEDS[speedIdx];
    prefetchNext(idx);

    audioService.setMediaSession({
      title: `${item.target}${showVi && item.vi ? ` — ${item.vi}` : ''}`,
      artist: `Yubao Lang · ${item.topicTitle}`,
      album: playlist.title,
      playbackState: 'playing',
      handlers: {
        play: () => {
          if (!isPlaying) playAtIndex(idx);
        },
        pause: () => {
          stopPlayback();
          render();
        },
        previoustrack: () => playAtIndex(Math.max(0, idx - 1)),
        nexttrack: () => playAtIndex(Math.min(playlist.items.length - 1, idx + 1)),
        stop: () => {
          stopPlayback();
          render();
        },
      },
    });
    notifyNativeBackgroundMediaStart(item.topicTitle, item.target);
    render();

    // Tránh làm chậm kép (0.75 × 0.75 = 0.56×): nếu đã chọn file audioSlow thu chậm sẵn thì phát ở tốc độ gốc 1.0×
    const usingSlowFile = rate <= 0.8 && Boolean(item.audioSlow);
    const audioPath =
      (usingSlowFile ? item.audioSlow : item.audio) ||
      resolvePackagedAudioPath(item.lang, item.target);
    const effectiveRate = usingSlowFile ? 1 : rate;

    if (audioPath) {
      void audioService
        .playDetailed(audioPath, {
          rate: effectiveRate,
          onEnd: () => advanceAfterCurrent(gen, item),
        })
        .then((res) => {
          if (disposed || gen !== playGen) return;
          if (!res.ok && res.reason !== 'superseded') {
            if (item.lang === 'zh') speakChineseTts(item.target, rate, () => advanceAfterCurrent(gen, item));
            else speakLangText(item.lang, item.target, rate, () => advanceAfterCurrent(gen, item));
          }
        });
      return;
    }

    if (item.lang === 'zh') speakChineseTts(item.target, rate, () => advanceAfterCurrent(gen, item));
    else speakLangText(item.lang, item.target, rate, () => advanceAfterCurrent(gen, item));
  };

  // Đếm phút nghe thực tế khi đang phát (cập nhật mỗi 5 giây)
  listenMinuteTicker = setInterval(() => {
    if (!disposed && isPlaying) {
      recordListeningSeconds(5);
      const lbl = container.querySelector<HTMLElement>('[data-kr-today-min]');
      if (lbl) lbl.textContent = `Hôm nay ${getTodayListeningMinutes()} phút`;
    }
  }, 5000);

  sleepCheckTimer = setInterval(() => {
    if (!disposed && isPlaying && sleepDeadlineMs !== null && Date.now() >= sleepDeadlineMs) {
      sleepOption = 0;
      sleepDeadlineMs = null;
      stopPlayback();
      render();
    }
  }, 3000);

  const render = () => {
    if (disposed) return;
    const prevItem = idx > 0 ? playlist.items[idx - 1] : null;
    const curItem = playlist.items[idx];
    const nextItem = idx + 1 < playlist.items.length ? playlist.items[idx + 1] : null;
    const isFav = isFavoriteSentence(curItem.id);
    const rate = SPEEDS[speedIdx];
    const pct = Math.round(((idx + 1) / Math.max(1, playlist.items.length)) * 100);
    const todayMin = getTodayListeningMinutes();
    const sleepLabel = SLEEP_OPTIONS.find((s) => s.value === sleepOption)?.label ?? 'Không';

    container.innerHTML = `
      <header style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 16px;border-bottom:1px solid var(--ac-border);background:var(--ac-surface);">
        <div style="display:flex;align-items:center;gap:10px;min-width:0;">
          <button type="button" class="btn btn-sm btn-soft" data-kr-close aria-label="Đóng phòng nghe">← Quay lại</button>
          <div style="min-width:0;">
            <div style="font-size:14.5px;font-weight:800;color:var(--ac-ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(curItem.topicTitle)}</div>
            <div style="font-size:12px;color:var(--ac-muted);" data-kr-today-min>Hôm nay ${todayMin} phút</div>
          </div>
        </div>
        <button type="button" class="btn btn-sm ${showPlaylistDrawer ? 'btn-comm' : 'btn-soft'}" data-kr-toggle-list>
          Danh sách (${idx + 1}/${playlist.items.length})
        </button>
      </header>

      <div style="display:flex;justify-content:center;gap:6px;padding:10px 14px;background:var(--ac-surface);border-bottom:1px solid var(--ac-border);flex-wrap:wrap;">
        <button type="button" class="btn btn-sm ${mode === 'continuous' ? 'btn-comm' : 'btn-soft'}" data-kr-mode="continuous">Nghe liền</button>
        <button type="button" class="btn btn-sm ${mode === 'shadowing' ? 'btn-comm' : 'btn-soft'}" data-kr-mode="shadowing">Nghe – nhại</button>
        <button type="button" class="btn btn-sm ${mode === 'target-only' ? 'btn-comm' : 'btn-soft'}" data-kr-mode="target-only">Chỉ tiếng đích</button>
      </div>

      <main style="flex:1;overflow-y:auto;padding:20px 16px;display:flex;flex-direction:column;justify-content:center;align-items:center;">
        ${
          showPlaylistDrawer
            ? `<div style="width:100%;max-width:680px;display:flex;flex-direction:column;gap:8px;align-self:stretch;margin:0 auto;">
                ${playlist.items
                  .map(
                    (it, i) => `
                  <button type="button" data-kr-jump="${i}" class="clay-card" style="text-align:left;padding:12px 14px;cursor:pointer;border:1.5px solid ${i === idx ? 'var(--ac-brand)' : 'var(--ac-border)'};background:${i === idx ? 'var(--ac-brand-soft)' : 'var(--ac-surface)'};">
                    <div style="display:flex;justify-content:space-between;gap:8px;font-size:11.5px;color:var(--ac-muted);margin-bottom:4px;">
                      <span>Câu ${i + 1} · ${escapeHtml(it.topicTitle)}</span>
                      ${isFavoriteSentence(it.id) ? '<span style="color:var(--ac-gold-deep);font-weight:800;">★ Yêu thích</span>' : ''}
                    </div>
                    <div style="font-size:15.5px;font-weight:800;color:var(--ac-ink);">${escapeHtml(it.lang === 'zh' ? formatHanziForDisplay(it.target) : it.target)}</div>
                    ${it.vi ? `<div style="font-size:12.5px;color:var(--ac-muted);margin-top:2px;">${escapeHtml(it.vi)}</div>` : ''}
                  </button>
                `,
                  )
                  .join('')}
              </div>`
            : `<div style="width:100%;max-width:660px;display:flex;flex-direction:column;gap:18px;text-align:center;">
                <div data-kr-prev-line style="min-height:46px;opacity:0.46;cursor:${prevItem ? 'pointer' : 'default'};padding:6px 12px;">
                  ${
                    prevItem
                      ? `${formatSentenceHtml(prevItem, false)}
                         ${showVi && prevItem.vi ? `<div style="font-size:12.5px;color:var(--ac-muted);margin-top:2px;">${escapeHtml(prevItem.vi)}</div>` : ''}`
                      : ''
                  }
                </div>

                <article class="clay-card" data-kr-active-line style="padding:24px 20px;border:2px solid var(--ac-brand);background:var(--ac-surface);box-shadow:0 12px 28px rgba(15,23,42,0.08);">
                  ${curItem.speaker ? `<div style="font-size:12px;font-weight:800;color:var(--ac-brand-text);margin-bottom:6px;text-transform:uppercase;">${escapeHtml(curItem.speaker)}</div>` : ''}
                  ${formatSentenceHtml(curItem, true)}
                  ${renderPhoneticHtml(curItem)}
                  ${showVi && curItem.vi ? `<div style="font-size:15.5px;color:var(--ac-ink-2);margin-top:10px;font-weight:600;">${escapeHtml(curItem.vi)}</div>` : ''}
                  <div data-kr-shadow-badge style="margin-top:12px;display:${shadowingCountdownSec > 0 ? 'inline-flex' : 'none'};align-items:center;gap:6px;padding:4px 12px;border-radius:999px;background:var(--ac-gold-soft);color:var(--ac-gold-deep);font-size:12.5px;font-weight:800;">${shadowingCountdownSec > 0 ? `Lượt bạn đọc nhại… ${shadowingCountdownSec}s` : ''}</div>
                  <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin-top:14px;">
                    <button type="button" class="btn btn-sm btn-soft" data-kr-lookup-line>Tra từ câu này</button>
                    <button type="button" class="btn btn-sm btn-soft" data-kr-save-srs ${savedSrsNotice ? 'disabled' : ''}>${savedSrsNotice ? escapeHtml(savedSrsNotice) : '+ Lưu câu FSRS'}</button>
                  </div>
                </article>

                <div data-kr-next-line style="min-height:46px;opacity:0.46;cursor:${nextItem ? 'pointer' : 'default'};padding:6px 12px;">
                  ${
                    nextItem
                      ? `${formatSentenceHtml(nextItem, false)}
                         ${showVi && nextItem.vi ? `<div style="font-size:12.5px;color:var(--ac-muted);margin-top:2px;">${escapeHtml(nextItem.vi)}</div>` : ''}`
                      : '<div style="font-size:12.5px;color:var(--ac-muted);">Hết danh sách phát</div>'
                  }
                </div>
              </div>`
        }
      </main>

      <footer style="padding:12px 16px 18px;border-top:1px solid var(--ac-border);background:var(--ac-surface);">
        <div style="max-width:660px;margin:0 auto;">
          <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;">
            <span style="font-size:12px;font-weight:800;color:var(--ac-muted);min-width:52px;">${idx + 1}/${playlist.items.length}</span>
            <div style="flex:1;height:6px;border-radius:999px;background:var(--ac-bg-soft);overflow:hidden;">
              <div style="width:${pct}%;height:100%;background:var(--ac-brand);transition:width 0.2s ease;"></div>
            </div>
          </div>

          <div style="display:flex;align-items:center;justify-content:center;gap:10px;margin-bottom:12px;">
            <button type="button" class="btn btn-sm ${isFav ? 'btn-comm' : 'btn-soft'}" data-kr-fav title="Yêu thích câu này">${isFav ? '★ Đã thích' : '☆ Thích'}</button>
            <button type="button" class="btn btn-sm btn-soft" data-kr-prev ${idx === 0 ? 'disabled' : ''}>⏮ Câu trước</button>
            <button type="button" class="btn btn-listen" data-kr-toggle-play style="min-width:118px;font-weight:800;">
              ${isPlaying ? '⏸ Tạm dừng' : '▶ Phát nghe'}
            </button>
            <button type="button" class="btn btn-sm btn-soft" data-kr-next ${idx >= playlist.items.length - 1 ? 'disabled' : ''}>Câu sau ⏭</button>
            <button type="button" class="btn btn-sm ${repeatOne ? 'btn-comm' : 'btn-soft'}" data-kr-repeat title="Lặp 1 câu">${repeatOne ? '↻ Lặp: Bật' : '↻ Lặp'}</button>
          </div>

          <div style="display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm btn-soft" data-kr-speed>Tốc độ: ${rate}×</button>
            <button type="button" class="btn btn-sm ${showPhonetic ? 'btn-comm' : 'btn-soft'}" data-kr-phonetic>Phiên âm: ${showPhonetic ? 'Bật' : 'Tắt'}</button>
            <button type="button" class="btn btn-sm ${showVi ? 'btn-comm' : 'btn-soft'}" data-kr-vi>Có tiếng Việt: ${showVi ? 'Bật' : 'Tắt'}</button>
            <button type="button" class="btn btn-sm ${sleepOption !== 0 ? 'btn-comm' : 'btn-soft'}" data-kr-sleep>Hẹn giờ: ${escapeHtml(sleepLabel)}</button>
          </div>
        </div>
      </footer>
    `;

    container.querySelector<HTMLButtonElement>('[data-kr-close]')?.addEventListener('click', closeKaraokeListeningRoom);
    container.querySelector<HTMLButtonElement>('[data-kr-toggle-list]')?.addEventListener('click', () => {
      showPlaylistDrawer = !showPlaylistDrawer;
      render();
    });
    container.querySelectorAll<HTMLButtonElement>('[data-kr-mode]').forEach((b) => {
      b.addEventListener('click', () => {
        const nextMode = b.dataset.krMode as ListeningMode;
        if (!nextMode) return;
        mode = nextMode;
        if (mode === 'target-only') showVi = false;
        else if (mode === 'continuous') showVi = true;
        render();
      });
    });
    container.querySelectorAll<HTMLButtonElement>('[data-kr-jump]').forEach((b) => {
      b.addEventListener('click', () => {
        const target = Number(b.dataset.krJump);
        showPlaylistDrawer = false;
        playAtIndex(target);
      });
    });
    container.querySelector<HTMLElement>('[data-kr-prev-line]')?.addEventListener('click', () => {
      if (prevItem) playAtIndex(idx - 1);
    });
    container.querySelector<HTMLElement>('[data-kr-next-line]')?.addEventListener('click', () => {
      if (nextItem) playAtIndex(idx + 1);
    });
    container.querySelector<HTMLButtonElement>('[data-kr-prev]')?.addEventListener('click', () => {
      if (idx > 0) playAtIndex(idx - 1);
    });
    container.querySelector<HTMLButtonElement>('[data-kr-next]')?.addEventListener('click', () => {
      if (idx + 1 < playlist.items.length) playAtIndex(idx + 1);
    });
    container.querySelector<HTMLButtonElement>('[data-kr-toggle-play]')?.addEventListener('click', () => {
      if (isPlaying) {
        stopPlayback();
        render();
      } else {
        playAtIndex(idx);
      }
    });
    container.querySelector<HTMLButtonElement>('[data-kr-repeat]')?.addEventListener('click', () => {
      repeatOne = !repeatOne;
      render();
    });
    container.querySelector<HTMLButtonElement>('[data-kr-fav]')?.addEventListener('click', () => {
      toggleFavoriteSentence(curItem);
      render();
    });
    container.querySelector<HTMLButtonElement>('[data-kr-speed]')?.addEventListener('click', () => {
      speedIdx = (speedIdx + 1) % SPEEDS.length;
      if (isPlaying) playAtIndex(idx);
      else render();
    });
    container.querySelector<HTMLButtonElement>('[data-kr-phonetic]')?.addEventListener('click', () => {
      showPhonetic = !showPhonetic;
      render();
    });
    container.querySelector<HTMLButtonElement>('[data-kr-vi]')?.addEventListener('click', () => {
      showVi = !showVi;
      render();
    });
    container.querySelector<HTMLButtonElement>('[data-kr-sleep]')?.addEventListener('click', () => {
      const curPos = SLEEP_OPTIONS.findIndex((s) => s.value === sleepOption);
      const nextOpt = SLEEP_OPTIONS[(curPos + 1) % SLEEP_OPTIONS.length].value;
      updateSleepTimer(nextOpt);
      render();
    });
    container.querySelector<HTMLButtonElement>('[data-kr-lookup-line]')?.addEventListener('click', () => {
      void openQuickLookupSheet(curItem.target, { langHint: curItem.lang, autoPlay: false });
    });
    container.querySelector<HTMLButtonElement>('[data-kr-save-srs]')?.addEventListener('click', async () => {
      await addCardToSrs({
        itemId: curItem.id,
        facet: 'vocab',
        hanzi: curItem.target,
        pinyin: curItem.phonetic || curItem.target,
        meaningVi: curItem.vi || curItem.topicTitle,
        audio: curItem.audio,
        tags: ['karaoke-room', curItem.lang],
      }).catch(() => {});
      savedSrsNotice = 'Đã lưu vào FSRS';
      render();
    });
  };

  const onKeyDown = (ev: KeyboardEvent) => {
    if (ev.key === 'Escape' && !document.getElementById('yubao-quick-lookup-sheet')) {
      closeKaraokeListeningRoom();
    }
  };
  document.addEventListener('keydown', onKeyDown);

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    document.removeEventListener('keydown', onKeyDown);
    stopPlayback();
    if (listenMinuteTicker !== null) clearInterval(listenMinuteTicker);
    if (sleepCheckTimer !== null) clearInterval(sleepCheckTimer);
    audioService.clearMediaSession();
    container.remove();
    opts?.onClose?.();
  };

  activeDispose = dispose;
  render();
  playAtIndex(idx);
  return dispose;
}
