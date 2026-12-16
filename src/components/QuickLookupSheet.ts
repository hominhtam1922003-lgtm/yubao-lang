/**
 * Thẻ Tra Từ Nổi Đa Ngôn Ngữ (`QuickLookupSheet.ts`):
 * - Hiện popup nổi kiểu thẻ không ma sát khi chạm từ hoặc bôi đen bất kỳ đoạn câu ZH/EN/JA nào trong app.
 * - Hiển thị: Từ to · Pinyin màu thanh điệu / IPA / Furigana · Âm Hán–Việt · Nhãn Chặng/Bậc · Nghĩa Việt + đa âm `alt`
 *   · Tách chữ đơn · Hàng chip các từ trong đoạn đã chọn (bấm chip đổi từ ngay không cần bôi lại)
 *   · 3 nút hành động: Nghe chuẩn / Lưu ôn tập FSRS / Mở Từ điển.
 * - Cung cấp `installGlobalSelectionLookup()` chỉ kích hoạt trong vùng đọc/nghe/nhạc (KHÔNG kích hoạt trong bài kiểm tra).
 */
import { resolveEffectiveAgeBand, type AgeBand } from '../services/ageBandPolicy';
import { audioService } from '../services/audioPlayer';
import { getAuthState } from '../services/authService';
import type { ActiveLanguage } from '../services/db';
import {
  lookupHighlightedPassage,
  lookupSingleTerm,
  type PassageLookupResult,
} from '../services/dictionaryLookupService';
import {
  resolvePackagedAudioPath,
  speakChineseTts,
  speakLangText,
  stopLangSpeech,
} from '../services/langSpeech';
import { addCardToSrs, ensureSettings } from '../services/srsEngine';
import { formatHanziForDisplay } from '../utils/hanziScript';
import { escapeHtml } from '../utils/html';
import { colorizeTonePinyin } from '../utils/pinyinLookup';
import { UI_STROKE_ICONS } from './uiFlags';

const SHEET_ID = 'yubao-quick-lookup-sheet';
const FAB_ID = 'yubao-selection-lookup-fab';

let currentResult: PassageLookupResult | null = null;
let currentAgeBand: AgeBand = 'adult';
let savedTermsScope = '';
let savedTerms = new Set<string>();
let globalSelectionInstalled = false;
let sheetEscHandler: ((ev: KeyboardEvent) => void) | null = null;

function getScopedSavedSet(): Set<string> {
  const auth = getAuthState();
  const scope = auth.kind === 'signed-in' ? auth.user.uid : 'guest';
  if (scope !== savedTermsScope) {
    savedTermsScope = scope;
    savedTerms = new Set<string>();
  }
  return savedTerms;
}

function playLookupEntryAudio(term: string, lang: ActiveLanguage, audioPath?: string): void {
  stopLangSpeech();
  const resolved = (audioPath && audioPath.trim()) || resolvePackagedAudioPath(lang, term);
  if (resolved) {
    void audioService.playDetailed(resolved, { rate: 0.95 }).then((res) => {
      if (!res.ok && res.reason !== 'superseded' && res.reason !== 'autoplay-blocked') {
        if (lang === 'zh') speakChineseTts(term, 0.92);
        else speakLangText(lang, term, 0.92);
      }
    });
    return;
  }
  if (lang === 'zh') speakChineseTts(term, 0.92);
  else speakLangText(lang, term, 0.92);
}

export function closeQuickLookupSheet(): void {
  if (typeof document === 'undefined') return;
  if (sheetEscHandler) {
    document.removeEventListener('keydown', sheetEscHandler);
    sheetEscHandler = null;
  }
  document.getElementById(SHEET_ID)?.remove();
  currentResult = null;
}

function renderSheetDom(): void {
  if (typeof document === 'undefined' || !currentResult) return;
  const res = currentResult;
  const e = res.entry;
  const isZh = e.lang === 'zh';
  const scopedSaved = getScopedSavedSet();
  const saveKey = `${e.lang}:${e.term.toLowerCase()}`;
  const isSaved = scopedSaved.has(saveKey);
  const displayTerm = isZh ? formatHanziForDisplay(e.term) : e.term;

  let backdrop = document.getElementById(SHEET_ID);
  if (!backdrop) {
    backdrop = document.createElement('div');
    backdrop.id = SHEET_ID;
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-label', 'Tra từ nhanh Yubao');
    backdrop.setAttribute('data-quick-lookup-sheet', '1');
    backdrop.style.cssText =
      'position:fixed;inset:0;z-index:1200;background:rgba(15,23,42,0.42);backdrop-filter:blur(3px);display:flex;align-items:flex-end;justify-content:center;padding:14px;';
    backdrop.addEventListener('click', (ev) => {
      if (ev.target === backdrop) closeQuickLookupSheet();
    });
    document.body.appendChild(backdrop);
    if (!sheetEscHandler) {
      sheetEscHandler = (ev: KeyboardEvent) => {
        if (ev.key === 'Escape') closeQuickLookupSheet();
      };
      document.addEventListener('keydown', sheetEscHandler);
    }
  }

  const phoneticHtml = e.phonetic
    ? isZh
      ? `<span class="pinyin" style="font-size:16px;font-weight:800;">${colorizeTonePinyin(e.phonetic)}</span>`
      : `<span style="font-size:14.5px;font-weight:700;color:var(--ac-brand-text);">${escapeHtml(e.phonetic)}</span>`
    : '';

  const altHtml =
    e.altReadings && e.altReadings.length > 0
      ? `<div style="margin-top:6px;font-size:12.5px;color:var(--ac-muted);">Cách đọc khác: ${e.altReadings
          .slice(0, 3)
          .map((a) => `<strong>${escapeHtml(a.phonetic)}</strong> (${escapeHtml(a.meaningVi)})`)
          .join(' · ')}</div>`
      : '';

  const charsHtml =
    e.charBreakdown.length > 1 || (e.charBreakdown.length === 1 && !e.inDictionary)
      ? `<div style="margin-top:10px;padding:9px 11px;border-radius:12px;background:var(--ac-bg-soft);font-size:12.5px;color:var(--ac-ink-2);line-height:1.55;">
          <div style="font-size:11px;font-weight:800;color:var(--ac-muted);text-transform:uppercase;margin-bottom:4px;">Tách chữ đơn</div>
          ${e.charBreakdown
            .map((c) => {
              const bits = [
                `<strong class="hanzi" style="font-size:15px;color:var(--ac-ink);">${escapeHtml(isZh ? formatHanziForDisplay(c.char) : c.char)}</strong>`,
                c.hanViet ? `<span style="color:var(--ac-brand-text);font-weight:700;">${escapeHtml(c.hanViet)}</span>` : '',
                c.meaningVi ? `<span>${escapeHtml(c.meaningVi)}</span>` : c.phonetic ? `<span>(${escapeHtml(c.phonetic)})</span>` : '',
              ].filter(Boolean);
              return `<span style="margin-right:10px;display:inline-block;">${bits.join(' ')}</span>`;
            })
            .join('')}
        </div>`
      : '';

  const chipsHtml =
    res.tokens.length > 1
      ? `<div style="margin-top:12px;">
          <div style="font-size:11px;font-weight:800;color:var(--ac-muted);text-transform:uppercase;margin-bottom:6px;">Các từ trong đoạn đã chọn (${res.tokens.length})</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;max-height:84px;overflow-y:auto;">
            ${res.tokens
              .map((tok) => {
                const active = tok === res.activeToken;
                return `<button type="button" data-ql-chip="${escapeHtml(tok)}" class="chip" style="cursor:pointer;font-size:13.5px;font-weight:800;padding:4px 10px;border:1.5px solid ${active ? 'var(--ac-brand)' : 'var(--ac-border)'};background:${active ? 'var(--ac-brand-soft)' : 'var(--ac-bg-soft)'};color:${active ? 'var(--ac-brand-deep)' : 'var(--ac-ink)'};">${escapeHtml(isZh ? formatHanziForDisplay(tok) : tok)}</button>`;
              })
              .join('')}
          </div>
        </div>`
      : '';

  const dictHref = isZh ? `#/dictionary?q=${encodeURIComponent(e.term)}` : `#/${e.lang}/path`;

  backdrop.innerHTML = `
    <div class="clay-card" style="width:100%;max-width:520px;padding:18px 20px;border-radius:20px;background:var(--ac-surface);box-shadow:0 20px 44px rgba(15,23,42,0.28);max-height:86vh;overflow-y:auto;">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
        <div style="min-width:0;">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:4px;">
            <span class="yw-room-pill" style="font-size:11px;padding:2px 8px;">${escapeHtml(e.levelLabel)}</span>
            ${e.hanViet ? `<span class="chip" style="font-size:11px;font-weight:800;color:var(--ac-brand-text);">Hán–Việt: ${escapeHtml(e.hanViet)}</span>` : ''}
            ${e.pos ? `<span style="font-size:11.5px;color:var(--ac-muted);font-weight:700;">${escapeHtml(e.pos)}</span>` : ''}
          </div>
          <div style="display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;">
            <span class="${isZh ? 'hanzi' : ''}" style="font-size:30px;font-weight:900;color:var(--ac-ink);line-height:1.15;">${escapeHtml(displayTerm)}</span>
            ${e.traditional && e.traditional !== e.term ? `<span class="hanzi" style="font-size:16px;color:var(--ac-muted);">(${escapeHtml(e.traditional)})</span>` : ''}
            ${phoneticHtml}
          </div>
        </div>
        <button type="button" class="btn btn-sm btn-soft" data-ql-close aria-label="Đóng tra từ" style="min-width:34px;min-height:34px;padding:4px 8px;">✕</button>
      </div>

      <div style="margin-top:8px;font-size:15.5px;font-weight:700;color:var(--ac-ink);line-height:1.45;">
        ${escapeHtml(e.meaningVi)}
      </div>
      ${altHtml}
      ${charsHtml}
      ${chipsHtml}

      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px;">
        <button type="button" class="btn btn-sm btn-listen" data-ql-play ${e.ageBlocked ? 'disabled' : ''} style="flex:1;min-width:96px;">
          ${UI_STROKE_ICONS.soundOn} Nghe
        </button>
        <button type="button" class="btn btn-sm btn-comm" data-ql-save ${isSaved || e.ageBlocked ? 'disabled' : ''} style="flex:1;min-width:116px;">
          ${e.ageBlocked ? 'Đã lọc tuổi' : isSaved ? 'Đã lưu ôn tập' : '+ Lưu ôn tập'}
        </button>
        <a href="${escapeHtml(dictHref)}" class="btn btn-sm btn-soft" data-ql-open-dict style="min-width:104px;text-align:center;">
          ${isZh ? 'Mở Từ điển' : 'Về Lộ trình'}
        </a>
      </div>
    </div>
  `;

  backdrop.querySelector<HTMLButtonElement>('[data-ql-close]')?.addEventListener('click', closeQuickLookupSheet);
  backdrop.querySelector<HTMLButtonElement>('[data-ql-play]')?.addEventListener('click', () => {
    if (e.ageBlocked) return;
    playLookupEntryAudio(e.term, e.lang, e.audio);
  });
  backdrop.querySelector<HTMLButtonElement>('[data-ql-save]')?.addEventListener('click', async (ev) => {
    if (e.ageBlocked) return;
    const btn = ev.currentTarget as HTMLButtonElement;
    btn.disabled = true;
    await addCardToSrs({
      itemId: `ql-${e.lang}-${e.term}`,
      facet: 'vocab',
      hanzi: e.term,
      pinyin: e.phonetic || e.term,
      meaningVi: e.meaningVi,
      audio: e.audio,
      tags: ['quick-lookup', e.lang],
    }).catch(() => {});
    getScopedSavedSet().add(saveKey);
    btn.textContent = 'Đã lưu ôn tập';
  });
  backdrop.querySelector<HTMLAnchorElement>('[data-ql-open-dict]')?.addEventListener('click', () => {
    closeQuickLookupSheet();
  });
  backdrop.querySelectorAll<HTMLButtonElement>('[data-ql-chip]').forEach((chip) => {
    chip.addEventListener('click', async () => {
      const tok = chip.dataset.qlChip;
      if (!tok || !currentResult) return;
      const nextEntry = await lookupSingleTerm(tok, currentResult.lang, currentAgeBand);
      if (!currentResult) return;
      currentResult = { ...currentResult, activeToken: tok, entry: nextEntry };
      renderSheetDom();
      if (!nextEntry.ageBlocked) {
        playLookupEntryAudio(nextEntry.term, nextEntry.lang, nextEntry.audio);
      }
    });
  });
}

export async function openQuickLookupSheet(
  rawText: string,
  opts?: { langHint?: ActiveLanguage; preferredToken?: string; autoPlay?: boolean; ageBand?: AgeBand },
): Promise<void> {
  const band =
    opts?.ageBand ??
    (await ensureSettings()
      .then((s) => resolveEffectiveAgeBand(s))
      .catch(() => 'adult' as AgeBand));
  currentAgeBand = band;
  const result = await lookupHighlightedPassage(rawText, opts?.langHint, opts?.preferredToken, band);
  if (!result) return;
  currentResult = result;
  renderSheetDom();
  if (opts?.autoPlay && !result.entry.ageBlocked) {
    playLookupEntryAudio(result.entry.term, result.entry.lang, result.entry.audio);
  }
}

function hideSelectionFab(): void {
  if (typeof document === 'undefined') return;
  document.getElementById(FAB_ID)?.remove();
}

/**
 * Cài đặt nút nổi "Tra nhanh" khi người học bôi đen đoạn văn bên trong khu vực đọc/nghe/nhạc/AI Tutor.
 * Không kích hoạt trên ô nhập liệu hoặc bài tập kiểm tra (`[data-no-quick-lookup]`, `#/mock-test`, `#/duo`).
 */
export function installGlobalSelectionLookup(): void {
  if (globalSelectionInstalled || typeof document === 'undefined' || typeof window === 'undefined') return;
  globalSelectionInstalled = true;

  const allowedHashRe = /^#\/(?:stories|radio|songs|dictionary|ai-tutor|en\/stories|en\/radio|en\/songs|ja\/stories|ja\/radio|ja\/songs)(?:\/|\?|$)/i;

  const checkSelection = () => {
    if (!allowedHashRe.test(window.location.hash || '')) {
      hideSelectionFab();
      return;
    }
    const sel = window.getSelection?.();
    const text = sel?.toString().trim() ?? '';
    if (!text || text.length > 100 || !/[\u4e00-\u9fff\u3040-\u30ffA-Za-z]/.test(text)) {
      hideSelectionFab();
      return;
    }
    const anchorEl = sel?.anchorNode instanceof HTMLElement ? sel.anchorNode : sel?.anchorNode?.parentElement;
    if (!anchorEl || anchorEl.closest('input,textarea,button,a,[data-no-quick-lookup],#yubao-quick-lookup-sheet')) {
      hideSelectionFab();
      return;
    }
    let rect: DOMRect | null = null;
    try {
      if (sel && sel.rangeCount > 0) rect = sel.getRangeAt(0).getBoundingClientRect();
    } catch {
      rect = null;
    }
    if (!rect || (rect.width === 0 && rect.height === 0)) {
      hideSelectionFab();
      return;
    }

    let fab = document.getElementById(FAB_ID) as HTMLButtonElement | null;
    if (!fab) {
      fab = document.createElement('button');
      fab.id = FAB_ID;
      fab.type = 'button';
      fab.className = 'btn btn-sm btn-comm';
      fab.setAttribute('data-selection-lookup-fab', '1');
      fab.style.cssText =
        'position:fixed;z-index:1150;box-shadow:0 8px 20px rgba(15,23,42,0.22);padding:6px 12px;border-radius:999px;font-size:12.5px;';
      document.body.appendChild(fab);
    }
    const top = Math.max(12, rect.top - 44);
    const left = Math.max(12, Math.min(window.innerWidth - 150, rect.left + rect.width / 2 - 64));
    fab.style.top = `${top}px`;
    fab.style.left = `${left}px`;
    fab.textContent = 'Tra nhanh · Yubao';

    const langHint: ActiveLanguage = window.location.hash.startsWith('#/en/')
      ? 'en'
      : window.location.hash.startsWith('#/ja/')
        ? 'ja'
        : 'zh';

    fab.onclick = (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      hideSelectionFab();
      void openQuickLookupSheet(text, { langHint, autoPlay: true });
    };
  };

  document.addEventListener('mouseup', () => setTimeout(checkSelection, 20));
  document.addEventListener('touchend', () => setTimeout(checkSelection, 60));
  window.addEventListener('hashchange', () => {
    hideSelectionFab();
    closeQuickLookupSheet();
  });
}
