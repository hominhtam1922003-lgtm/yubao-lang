/**
 * Màn bóc câu theo âm tiết & thanh điệu (`SentenceToneBreakdown.ts` — YL-142 / SPEC-THANH-DIEU Mục 2.1–2.3):
 * - Dùng trực tiếp `alignSentenceSyllables()` từ `src/services/toneBreakdown.ts` (xử lý đủ 4 ngoại lệ & 4 quy tắc biến điệu).
 * - Hiển thị mặc định lớp **Chính tả chuẩn** (`citationPinyin`, vd `nǐ hǎo`), cho bật/tắt lớp **Đọc thực tế** (`surfacePinyin`, vd `ní hǎo`, `bú shì`, `yí gè`) theo `D-07`.
 * - Đường cao độ SVG Triệu Nguyên Nhậm (`ToneContourSvg.ts`) là tín hiệu thị giác chính (gồm cả nửa thanh 3 `'21'`).
 * - Hỗ trợ phát chuẩn `1,0×` và phát chậm **`0,75×` giữ cao độ** (`preservesPitch = true` + `webkitPreservesPitch = true` trên iOS Safari) kèm highlight tuần tự từng âm tiết!
 * - TUYỆT ĐỐI KHÔNG import `speechScore` hay `SpeechRecognition` (`D-07`).
 */
import { getAudioCdnOrigin } from '../config/audioCdn';
import { AUDIO_ASSET_VER } from '../config/releaseVersion';
import { audioService } from '../services/audioPlayer';
import { preloadLangAudioManifest, resolvePackagedAudioPath, speakChineseTts, stopLangSpeech } from '../services/langSpeech';
import {
  alignSentenceSyllables,
  type SandhiRuleId,
  type SentenceSyllableSlot,
} from '../services/toneBreakdown';
import { formatHanziForDisplay } from '../utils/hanziScript';
import { escapeHtml } from '../utils/html';
import { UI_STROKE_ICONS } from './uiFlags';
import { mountToneContourOverlay, type ReferenceF0ManifestEntry } from './ToneContourOverlay';
import { renderToneContourSvg } from './ToneContourSvg';

type F0ManifestMap = Record<string, ReferenceF0ManifestEntry>;
const f0ManifestCache = new Map<number, F0ManifestMap | null>();
const f0ManifestInflight = new Map<number, Promise<F0ManifestMap | null>>();

function normalizeAudioManifestKey(audioPath: string): string {
  return audioPath.trim().replace(/^\/+/, '');
}

async function fetchF0StageManifest(stage: number): Promise<F0ManifestMap | null> {
  if (f0ManifestCache.has(stage)) return f0ManifestCache.get(stage) ?? null;
  const inflight = f0ManifestInflight.get(stage);
  if (inflight) return inflight;

  const base =
    typeof import.meta !== 'undefined' &&
    typeof (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL === 'string'
      ? (import.meta as unknown as { env?: { BASE_URL?: string } }).env!.BASE_URL!
      : '/';
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  const url = `${cleanBase}audio/zh/f0-contours-s${stage}.json`;
  const req = (async () => {
    try {
      if (typeof fetch !== 'function') return null;
      const res = await fetch(url);
      if (!res.ok) return null;
      const json = (await res.json()) as F0ManifestMap;
      if (!json || typeof json !== 'object') return null;
      f0ManifestCache.set(stage, json);
      return json;
    } catch {
      return null;
    } finally {
      f0ManifestInflight.delete(stage);
    }
  })();
  f0ManifestInflight.set(stage, req);
  return req;
}

/**
 * Tra cứu contour F0 mẫu thực tế từ `public/audio/zh/f0-contours-s{1..4}.json` (YL-143) theo đường dẫn audio.
 * Tự động cache trong RAM theo stage; trả `null` an toàn nếu offline hoặc chưa có mục khớp.
 */
export async function loadReferenceF0ContourForAudio(
  audioPath: string | undefined,
): Promise<ReferenceF0ManifestEntry | null> {
  if (!audioPath) return null;
  const normKey = normalizeAudioManifestKey(audioPath);
  if (!normKey) return null;
  const fileName = normKey.split('/').pop() ?? normKey;

  for (const stage of [1, 2, 3, 4]) {
    const map = await fetchF0StageManifest(stage);
    if (!map) continue;
    const direct = map[normKey] ?? map[`audio/${fileName}`];
    if (direct && Array.isArray(direct.st) && direct.st.length > 0) {
      return direct;
    }
  }
  return null;
}

export function clearF0ManifestCacheForTests(): void {
  f0ManifestCache.clear();
  f0ManifestInflight.clear();
}

export interface SentenceToneBreakdownOptions {
  hanzi: string;
  pinyin: string;
  vi?: string;
  audio?: string;
  audioSlow?: string;
  /** Mặc định false (hiển thị chính tả chuẩn trước, người học bật lớp đọc thực tế khi cần theo D-07). */
  initialShowSurface?: boolean;
  /** Tuỳ chọn cho test kiểm tra cài đặt HTMLAudioElement preservesPitch. */
  createAudioElement?: (src: string) => HTMLAudioElement;
}

const SANDHI_BADGE_VI: Record<SandhiRuleId, { short: string; detail: string }> = {
  'tone3-pair': {
    short: '3+3 → 2+3',
    detail: 'Biến điệu Thanh 3 + Thanh 3: âm đứng trước nâng lên Thanh 2 khi nói (chính tả Pinyin vẫn viết dấu thanh 3).',
  },
  'bu-before-t4': {
    short: 'bù → bú',
    detail: 'Biến điệu chữ 不: đứng trước Thanh 4 nên đọc nâng lên Thanh 2 (bú).',
  },
  'yi-sandhi': {
    short: 'Biến điệu 一',
    detail: 'Biến điệu chữ 一: đọc yí (Thanh 2) trước Thanh 4 và đọc yì (Thanh 4) trước Thanh 1/2/3 (không áp dụng khi đếm số hoặc số thứ tự 第…).',
  },
  'half-third': {
    short: 'Nửa thanh 3 (21)',
    detail: 'Quy tắc 4 — Nửa thanh 3: Thanh 3 đứng trước Thanh 1/2/4/nhẹ chỉ cần hạ giọng xuống thấp ngắn (21), KHÔNG cần hất đuôi lên.',
  },
};

function resolveAudioSrc(path?: string): string | null {
  if (!path) return null;
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  const clean = path.replace(/^\/+/, '');
  if (/^audio\/.+\.mp3(?:[?#].*)?$/i.test(clean)) {
    const cdnOrigin = getAudioCdnOrigin();
    if (cdnOrigin) {
      const withVer = clean.includes('?') ? clean : `${clean}?v=${AUDIO_ASSET_VER}`;
      return `${cdnOrigin}/${withVer}`;
    }
  }
  const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  return `${base}${clean}`;
}

export function mountSentenceToneBreakdown(
  host: HTMLElement,
  opts: SentenceToneBreakdownOptions,
): () => void {
  const breakdown = alignSentenceSyllables(opts.hanzi, opts.pinyin, {
    vi: opts.vi,
    audio: opts.audio,
    audioSlow: opts.audioSlow,
  });
  void preloadLangAudioManifest('zh');

  let showSurface = Boolean(opts.initialShowSurface);
  let showF0Overlay = false;
  let resolvedRefContour: ReferenceF0ManifestEntry | null | undefined = undefined;
  let loadingRefContour = false;
  let disposed = false;
  let overlayCleanup: (() => void) | null = null;
  let activeSlotIdx: number | null = null;
  let selectedSlotIdx: number | null = null;
  let activeAudio: HTMLAudioElement | null = null;
  let sweepTimers: number[] = [];

  const clearPlayback = () => {
    for (const id of sweepTimers) window.clearTimeout(id);
    sweepTimers = [];
    if (activeAudio) {
      try {
        activeAudio.pause();
        activeAudio.currentTime = 0;
      } catch {
        // ignore
      }
      activeAudio = null;
    }
    audioService.stop();
    stopLangSpeech();
  };

  const highlightSlotsTemporarily = (slots: SentenceSyllableSlot[], rate: number) => {
    for (const id of sweepTimers) window.clearTimeout(id);
    sweepTimers = [];
    const hanziSlots = slots.filter((s) => !s.isNonHanzi);
    if (hanziSlots.length === 0) return;
    const msPerSyllable = Math.round(340 / Math.max(0.5, rate));
    hanziSlots.forEach((slot, i) => {
      const t = window.setTimeout(() => {
        activeSlotIdx = slot.index;
        render();
      }, i * msPerSyllable);
      sweepTimers.push(t);
    });
    const endTimer = window.setTimeout(() => {
      activeSlotIdx = null;
      render();
    }, hanziSlots.length * msPerSyllable + 220);
    sweepTimers.push(endTimer);
  };

  const playWithPreservedPitch = (rate: 1 | 0.75, singleSlot?: SentenceSyllableSlot) => {
    clearPlayback();
    const rawPath = singleSlot
      ? singleSlot.syllableAudio ?? resolvePackagedAudioPath('zh', singleSlot.text)
      : rate === 0.75 && breakdown.audioSlow
        ? breakdown.audioSlow
        : breakdown.audio ?? resolvePackagedAudioPath('zh', breakdown.hanzi);
    const src = resolveAudioSrc(rawPath);

    if (singleSlot) {
      selectedSlotIdx = singleSlot.index;
      activeSlotIdx = singleSlot.index;
      render();
    } else {
      highlightSlotsTemporarily(breakdown.slots, rate);
    }

    if (src) {
      try {
        const audio = opts.createAudioElement ? opts.createAudioElement(src) : new Audio(src);
        const effRate = rate === 0.75 && breakdown.audioSlow && rawPath === breakdown.audioSlow ? 1 : rate;
        audio.playbackRate = effRate;
        // Bắt buộc giữ cao độ F0 khi phát chậm 0.75x trên cả Chrome và iOS Safari (SPEC-THANH-DIEU Mục 2.2)
        const pitchAudio = audio as HTMLAudioElement & {
          preservesPitch?: boolean;
          mozPreservesPitch?: boolean;
          webkitPreservesPitch?: boolean;
        };
        pitchAudio.preservesPitch = true;
        pitchAudio.mozPreservesPitch = true;
        pitchAudio.webkitPreservesPitch = true;
        activeAudio = audio;
        const p = audio.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {
            speakChineseTts(singleSlot?.text ?? breakdown.hanzi, rate);
          });
        }
        return;
      } catch {
        // fallback TTS bên dưới khi môi trường không có audio thực
      }
    }
    speakChineseTts(singleSlot?.text ?? breakdown.hanzi, rate);
  };

  const render = () => {
    const selectedSlot =
      selectedSlotIdx !== null ? breakdown.slots.find((s) => s.index === selectedSlotIdx) ?? null : null;

    host.innerHTML = `
      <div data-sentence-tone-breakdown data-aligned="${breakdown.aligned ? '1' : '0'}" data-surface-mode="${showSurface ? 'surface' : 'citation'}" style="padding:16px;border-radius:16px;background:var(--ac-surface);border:1.5px solid var(--ac-border);text-align:left;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <div>
            <div style="font-size:14px;font-weight:800;color:var(--ac-ink);">Bóc câu theo từng âm tiết & đường cao độ</div>
            ${breakdown.vi ? `<div style="font-size:12.5px;color:var(--ac-muted);margin-top:2px;">Nghĩa: ${escapeHtml(breakdown.vi)}</div>` : ''}
          </div>
          <button type="button" class="btn btn-sm ${showSurface ? 'btn-comm' : 'btn-soft'}" data-stb-toggle-surface style="font-size:12px;">
            ${showSurface ? 'Đang xem: Đọc thực tế (biến điệu)' : 'Đang xem: Chính tả chuẩn · Bật đọc thực tế'}
          </button>
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
          <button type="button" class="btn btn-sm btn-listen" data-stb-play-normal>${UI_STROKE_ICONS.soundOn} Nghe chuẩn 1,0×</button>
          <button type="button" class="btn btn-sm btn-soft" data-stb-play-slow>Nghe chậm 0,75× (giữ cao độ)</button>
          <button type="button" class="btn btn-sm ${showF0Overlay ? 'btn-comm' : 'btn-soft'}" data-stb-toggle-overlay>${UI_STROKE_ICONS.mic} ${showF0Overlay ? 'Ẩn so đường cao độ F0' : 'So đường cao độ F0 (GĐ2)'}</button>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:stretch;margin-bottom:12px;">
          ${breakdown.slots
            .map((slot) => {
              if (slot.isNonHanzi) {
                return `<span data-tone-slot-nonhanzi="${slot.index}" style="align-self:flex-end;font-size:20px;font-weight:700;color:var(--ac-muted);padding:0 2px 8px;">${escapeHtml(slot.text)}</span>`;
              }
              const isActive = activeSlotIdx === slot.index;
              const isSelected = selectedSlotIdx === slot.index;
              const shownPy = showSurface ? slot.surfacePinyin : slot.citationPinyin;
              const toneChanged = slot.surfaceTone !== slot.citationTone && slot.surfaceTone !== null;
              const badge = slot.sandhiRule ? SANDHI_BADGE_VI[slot.sandhiRule] : null;
              return `
                <button type="button" data-tone-slot="${slot.index}" data-slot-active="${isActive ? '1' : '0'}" data-contour-shape="${slot.contourShape}" lang="zh-Hans" style="min-width:74px;padding:10px 8px;border-radius:14px;border:2px solid ${isActive || isSelected ? 'var(--ac-brand)' : slot.sandhiRule ? 'rgba(217,119,6,0.45)' : 'var(--ac-border)'};background:${isActive ? 'var(--ac-brand-soft)' : 'var(--ac-bg-soft)'};display:inline-flex;flex-direction:column;align-items:center;gap:4px;cursor:pointer;color:var(--ac-ink);">
                  <span style="display:inline-flex;align-items:center;justify-content:center;color:var(--ac-ink);">
                    ${renderToneContourSvg(slot.contourShape, { width: 44, height: 28, showColor: false })}
                  </span>
                  <span class="pinyin" data-slot-pinyin style="font-size:13.5px;font-weight:800;color:${showSurface && toneChanged ? 'var(--ac-gold-deep, #B45309)' : 'var(--ac-brand-text)'};">${escapeHtml(shownPy)}</span>
                  <span class="hanzi" style="font-size:24px;font-weight:800;line-height:1.15;">${escapeHtml(formatHanziForDisplay(slot.text))}</span>
                  <span style="font-size:10.5px;font-weight:700;color:var(--ac-muted);">
                    ${slot.surfaceTone === 5 ? 'Nhẹ' : slot.contourShape === '21' ? 'Nửa T3 (21)' : `Thanh ${slot.surfaceTone ?? ''}`}
                  </span>
                  ${badge ? `<span data-slot-sandhi-badge="${slot.sandhiRule}" style="font-size:10px;font-weight:800;padding:1px 6px;border-radius:999px;background:var(--ac-gold-soft);color:var(--ac-gold-deep, #B45309);">${escapeHtml(badge.short)}</span>` : ''}
                </button>
              `;
            })
            .join('')}
        </div>

        ${
          selectedSlot && !selectedSlot.isNonHanzi
            ? `<div data-stb-slot-detail style="padding:10px 12px;border-radius:12px;background:var(--ac-brand-soft);border:1px solid rgba(15,118,110,0.3);font-size:12.5px;color:var(--ac-ink);line-height:1.5;margin-bottom:8px;">
                <strong>Âm tiết "${escapeHtml(selectedSlot.text)}"</strong>: chính tả <code>${escapeHtml(selectedSlot.citationPinyin)}</code> · đọc thực tế <strong><code>${escapeHtml(selectedSlot.surfacePinyin)}</code></strong> (hình cao độ <code>${selectedSlot.contourShape}</code>).
                ${selectedSlot.sandhiRule ? `<div style="margin-top:3px;color:var(--ac-ink-2);">${escapeHtml(SANDHI_BADGE_VI[selectedSlot.sandhiRule].detail)}</div>` : ''}
              </div>`
            : ''
        }

        ${
          breakdown.sandhiRulesPresent.length > 0
            ? `<div data-stb-sandhi-notes style="display:flex;flex-direction:column;gap:4px;padding:10px 12px;border-radius:12px;background:var(--ac-gold-soft);border:1px solid rgba(217,119,6,0.35);font-size:12px;color:var(--ac-ink-2);line-height:1.45;">
                <strong style="color:var(--ac-gold-deep, #B45309);">Quy tắc biến điệu có trong câu này (${breakdown.sandhiRulesPresent.length}):</strong>
                ${breakdown.sandhiRulesPresent
                  .map((r) => `<div>• <strong>${escapeHtml(SANDHI_BADGE_VI[r].short)}:</strong> ${escapeHtml(SANDHI_BADGE_VI[r].detail)}</div>`)
                  .join('')}
              </div>`
            : `<div style="font-size:12px;color:var(--ac-muted);">Câu này giữ nguyên thanh điệu gốc — chạm từng ô âm tiết để nghe chậm giữ nguyên cao độ.</div>`
        }
        ${showF0Overlay ? `<div data-stb-overlay-host></div>` : ''}
      </div>
    `;

    overlayCleanup?.();
    overlayCleanup = null;
    if (showF0Overlay) {
      const ovHost = host.querySelector<HTMLElement>('[data-stb-overlay-host]');
      if (ovHost) {
        overlayCleanup = mountToneContourOverlay(ovHost, {
          hanzi: opts.hanzi,
          pinyin: opts.pinyin,
          audio: opts.audio,
          referenceContour: resolvedRefContour ?? null,
        });
      }
      if (opts.audio && resolvedRefContour === undefined && !loadingRefContour) {
        loadingRefContour = true;
        void loadReferenceF0ContourForAudio(opts.audio).then((entry) => {
          loadingRefContour = false;
          resolvedRefContour = entry;
          if (!disposed && showF0Overlay && entry) {
            render();
          }
        });
      }
    }

    host.querySelector('[data-stb-toggle-surface]')?.addEventListener('click', () => {
      showSurface = !showSurface;
      render();
    });
    host.querySelector('[data-stb-toggle-overlay]')?.addEventListener('click', () => {
      showF0Overlay = !showF0Overlay;
      render();
    });
    host.querySelector('[data-stb-play-normal]')?.addEventListener('click', () => {
      playWithPreservedPitch(1);
    });
    host.querySelector('[data-stb-play-slow]')?.addEventListener('click', () => {
      playWithPreservedPitch(0.75);
    });
    host.querySelectorAll<HTMLButtonElement>('[data-tone-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.toneSlot);
        const slot = breakdown.slots.find((s) => s.index === idx);
        if (slot) playWithPreservedPitch(0.75, slot);
      });
    });
  };

  render();
  return () => {
    disposed = true;
    overlayCleanup?.();
    overlayCleanup = null;
    clearPlayback();
    host.innerHTML = '';
  };
}

let activeBreakdownOverlay: HTMLElement | null = null;
let activeBreakdownCleanup: (() => void) | null = null;

export function closeSentenceToneBreakdownModal(): void {
  activeBreakdownCleanup?.();
  activeBreakdownCleanup = null;
  activeBreakdownOverlay?.remove();
  activeBreakdownOverlay = null;
}

/**
 * Mở hộp thoại "🔍 Bóc thanh câu này" từ `DuoLessonScreen`, `StoriesScreen`, hoặc `RadioScreen` (YL-142).
 */
export function openSentenceToneBreakdownModal(opts: SentenceToneBreakdownOptions): () => void {
  closeSentenceToneBreakdownModal();
  const overlay = document.createElement('div');
  overlay.className = 'yw-guidebook-modal';
  overlay.setAttribute('data-tone-breakdown-modal', '1');
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.style.cssText =
    'position:fixed;inset:0;z-index:1200;background:rgba(15,23,42,0.52);display:flex;align-items:center;justify-content:center;padding:16px;';
  overlay.innerHTML = `
    <div style="width:100%;max-width:640px;max-height:90dvh;overflow-y:auto;background:var(--ac-bg);border:1.5px solid var(--ac-border);border-radius:20px;padding:18px;box-shadow:0 24px 60px rgba(0,0,0,0.28);">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px;">
        <strong style="font-size:16px;color:var(--ac-ink);">Bóc thanh điệu từng âm tiết</strong>
        <button type="button" class="btn btn-sm btn-soft" data-stb-modal-close aria-label="Đóng">✕ Đóng</button>
      </div>
      <div data-stb-modal-host></div>
    </div>
  `;
  document.body.appendChild(overlay);
  activeBreakdownOverlay = overlay;

  const host = overlay.querySelector<HTMLElement>('[data-stb-modal-host]')!;
  activeBreakdownCleanup = mountSentenceToneBreakdown(host, opts);

  overlay.querySelector('[data-stb-modal-close]')?.addEventListener('click', closeSentenceToneBreakdownModal);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeSentenceToneBreakdownModal();
  });

  return closeSentenceToneBreakdownModal;
}
