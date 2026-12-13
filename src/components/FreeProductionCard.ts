/**
 * Thẻ Bài Tập Tự Tạo Câu — Free Production UI (`FreeProductionCard.ts` — YL-132 / YL-153):
 * - Nối trực tiếp vào bộ chấm 2 tầng `gradeFreeProduction` (`freeProductionGrader.ts`) và
 *   bộ đếm thành thạo 5 lớp `recordFreeProductionPass` (`srsEngine.ts`).
 * - Hỗ trợ đủ 3 ngôn ngữ (ZH / EN / JA), chặn sao chép câu ví dụ (>= 85%),
 *   tự khoá Tầng 2 AI với mọi hồ sơ trẻ em (`isChildAgeBand`), và hiển thị `charDiff` khi có lỗi chữ Hán.
 */

import type { AgeBand, ActiveLanguage } from '../services/db';
import {
  gradeFreeProduction,
  type FreeProductionAiVerdict,
  type FreeProductionGradeResult,
  type FreeProductionPrompt,
} from '../services/freeProductionGrader';
import { recordFreeProductionPass } from '../services/srsEngine';
import { escapeHtml } from '../utils/html';

export function buildFreeProductionPromptFromWord(opts: {
  id: string;
  lang: ActiveLanguage;
  targetWord: string;
  targetPinyinOrReading?: string;
  acceptedTargetVariants?: string[];
  grammarId?: string;
  grammarMustMatchRe?: string;
  forbiddenExampleSentences?: string[];
  minCharsOrWords?: number;
  promptVi?: string;
}): FreeProductionPrompt {
  const defaultMin = opts.lang === 'ja' ? 6 : 5;
  const langName = opts.lang === 'zh' ? 'tiếng Trung' : opts.lang === 'en' ? 'tiếng Anh' : 'tiếng Nhật';
  return {
    id: opts.id,
    lang: opts.lang,
    targetWord: opts.targetWord,
    targetPinyinOrReading: opts.targetPinyinOrReading,
    acceptedTargetVariants: opts.acceptedTargetVariants,
    grammarId: opts.grammarId,
    grammarMustMatchRe: opts.grammarMustMatchRe,
    forbiddenExampleSentences: opts.forbiddenExampleSentences ?? [],
    minCharsOrWords: opts.minCharsOrWords ?? defaultMin,
    promptVi:
      opts.promptVi ??
      `Hãy tự đặt 1 câu ${langName} có dùng "${opts.targetWord}" theo hoàn cảnh của riêng bạn (không chép lại câu mẫu).`,
  };
}

export interface MountFreeProductionCardOptions {
  prompt: FreeProductionPrompt;
  /** ID mục từ để cộng mốc `freeProductionPassedCount` trong FSRS (tiêu chí Mastered 5 lớp). */
  itemIdForSrs?: string;
  ageBand?: AgeBand;
  online?: boolean;
  /** YL-152 / YL-153: hiển thị ngữ cảnh GrammarSpotlight & khoá nút "Hoàn thành ngữ pháp" tới khi đạt >= 1 câu. */
  grammarTitle?: string;
  grammarFormula?: string;
  requireGrammarCompleteButton?: boolean;
  /** Thẻ từ đã học bấm để chèn nhanh (giúp người chưa cài bộ gõ tiếng Trung/Nhật vẫn đặt câu mượt mà). */
  suggestedChips?: Array<{ text: string; sub?: string }>;
  /** Thu gọn thành thử thách tùy chọn cho người mới hoàn toàn ở những bài đầu tiên (Chặng 1 bài 1–2). */
  collapsedBeginnerMode?: boolean;
  onGrammarCompleted?: () => void;
  aiVerifier?: (userInput: string, prompt: FreeProductionPrompt) => Promise<FreeProductionAiVerdict | null>;
  onPassed?: (res: FreeProductionGradeResult, userInput: string) => void;
}

export function mountFreeProductionCard(
  container: HTMLElement,
  opts: MountFreeProductionCardOptions,
): () => void {
  let draftText = '';
  let busy = false;
  let passed = false;
  let grammarCompleted = false;
  let lastResult: FreeProductionGradeResult | null = null;
  let beginnerExpanded = !opts.collapsedBeginnerMode;
  let disposed = false;

  const placeholder =
    opts.prompt.lang === 'zh'
      ? `Chạm thẻ từ đã học ở trên hoặc gõ chữ Hán / Pinyin (≥ ${opts.prompt.minCharsOrWords} chữ/âm) có "${opts.prompt.targetWord}"…`
      : opts.prompt.lang === 'en'
        ? `Viết 1 câu tiếng Anh ≥ ${opts.prompt.minCharsOrWords} từ có chứa "${opts.prompt.targetWord}"…`
        : `Chạm thẻ từ ở trên hoặc viết câu tiếng Nhật ≥ ${opts.prompt.minCharsOrWords} ký tự có "${opts.prompt.targetWord}"…`;

  const renderCharDiffHtml = (res: FreeProductionGradeResult): string => {
    if (!res.charDiff || res.charDiff.items.length === 0) return '';
    return `
      <div data-fp-char-diff style="display:flex;gap:4px;flex-wrap:wrap;margin-top:8px;">
        ${res.charDiff.items
          .map((c) => {
            const bg = c.status === 'correct' ? '#DCFCE7' : c.status === 'missing' ? '#FEF3C7' : '#FEE2E2';
            const color = c.status === 'correct' ? '#166534' : c.status === 'missing' ? '#92400E' : '#991B1B';
            const label =
              c.status === 'correct'
                ? (c.expected ?? c.got ?? '')
                : c.status === 'missing'
                  ? `[thiếu: ${c.expected ?? '?'}]`
                  : c.status === 'extra'
                    ? `[thừa: ${c.got ?? '?'}]`
                    : `${c.got ?? '?'}→${c.expected ?? '?'}`;
            return `<span style="padding:2px 7px;border-radius:8px;background:${bg};color:${color};font-weight:800;font-size:14px;">${escapeHtml(label)}</span>`;
          })
          .join('')}
      </div>
    `;
  };

  const render = () => {
    if (disposed) return;
    if (!beginnerExpanded) {
      container.innerHTML = `
        <section data-free-production-card="${escapeHtml(opts.prompt.id)}" data-fp-beginner-collapsed="1" style="margin-top:14px;padding:14px 16px;border-radius:16px;background:var(--ac-surface-soft);border:1.5px dashed var(--ac-border-strong);text-align:left;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <div style="flex:1;min-width:200px;">
            <div style="font-size:13px;font-weight:800;color:var(--ac-ink);">Thử thách thêm (Tùy chọn) · Tập ghép câu với “${escapeHtml(opts.prompt.targetWord)}”</div>
            <div style="font-size:12px;color:var(--ac-muted);margin-top:2px;">Mới học bài đầu chưa cần tự viết câu — bạn có thể sang bài tiếp theo ngay, hoặc bấm mở nếu muốn thử chạm ghép câu.</div>
          </div>
          <button type="button" class="btn btn-sm btn-soft" data-fp-expand-beginner>Mở thử thách tùy chọn</button>
        </section>
      `;
      container.querySelector('[data-fp-expand-beginner]')?.addEventListener('click', () => {
        beginnerExpanded = true;
        render();
      });
      return;
    }
    const showGrammarGate = Boolean(opts.requireGrammarCompleteButton || opts.grammarTitle);
    const chips = (opts.suggestedChips ?? []).slice(0, 8);
    container.innerHTML = `
      <section data-free-production-card="${escapeHtml(opts.prompt.id)}" data-fp-passed="${passed ? '1' : '0'}" style="margin-top:16px;padding:18px;border-radius:16px;background:var(--ac-bg-soft);border:1.5px solid ${passed ? 'var(--ac-brand)' : 'var(--ac-border)'};text-align:left;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
          <span class="yw-room-pill" style="font-size:11.5px;">Tự tạo câu · Free Production</span>
          <span style="font-size:12px;font-weight:700;color:var(--ac-muted);">
            Từ đích: <strong style="color:var(--ac-ink);">${escapeHtml(opts.prompt.targetWord)}</strong>
            ${opts.prompt.targetPinyinOrReading ? ` (${escapeHtml(opts.prompt.targetPinyinOrReading)})` : ''}
          </span>
        </div>
        ${
          opts.grammarTitle
            ? `<div data-fp-grammar-context style="margin-bottom:8px;padding:7px 10px;border-radius:10px;background:var(--ac-sky-soft, #E0F2FE);font-size:12.5px;color:var(--ac-sky-deep, #0369A1);font-weight:700;">
                Ngữ pháp đích: ${escapeHtml(opts.grammarTitle)}${opts.grammarFormula ? ` · <code>${escapeHtml(opts.grammarFormula)}</code>` : ''}
              </div>`
            : ''
        }
        <div style="font-size:14px;font-weight:700;color:var(--ac-ink);margin-bottom:8px;line-height:1.5;">
          ${escapeHtml(opts.prompt.promptVi)}
        </div>
        ${
          chips.length > 0 && !passed
            ? `<div data-fp-word-chips style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:10px;">
                <span style="font-size:11.5px;font-weight:700;color:var(--ac-muted);">Chạm chèn từ đã học:</span>
                ${chips
                  .map(
                    (c) => `<button type="button" class="btn btn-sm btn-soft" data-fp-chip="${escapeHtml(c.text)}" ${busy ? 'disabled' : ''} style="padding:3px 9px;font-size:12.5px;">${escapeHtml(c.text)}${c.sub ? ` <span style="opacity:0.7;font-size:11px;">(${escapeHtml(c.sub)})</span>` : ''}</button>`,
                  )
                  .join('')}
              </div>`
            : ''
        }
        <textarea
          data-fp-input
          rows="2"
          maxlength="180"
          placeholder="${escapeHtml(placeholder)}"
          ${busy || passed ? 'disabled' : ''}
          style="width:100%;box-sizing:border-box;padding:11px 13px;border-radius:12px;border:2px solid var(--ac-border-strong);background:var(--ac-surface);color:var(--ac-ink);font-size:15px;font-weight:600;margin-bottom:10px;"
        >${escapeHtml(draftText)}</textarea>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <span data-fp-char-count style="font-size:12px;color:var(--ac-muted);font-weight:600;">${draftText.trim().length}/180 ký tự</span>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button
              type="button"
              class="btn btn-sm ${passed ? 'btn-soft' : 'btn-comm'}"
              data-fp-submit
              ${busy || passed || !draftText.trim() ? 'disabled' : ''}
            >
              ${passed ? 'Đã đạt Tự tạo câu ✓' : busy ? 'Đang chấm câu…' : 'Chấm câu tự tạo'}
            </button>
            ${
              showGrammarGate
                ? `<button
                    type="button"
                    class="btn btn-sm ${grammarCompleted ? 'btn-soft' : 'btn-comm'}"
                    data-fp-grammar-complete
                    ${!passed || grammarCompleted ? 'disabled' : ''}
                  >
                    ${grammarCompleted ? 'Đã hoàn thành ngữ pháp ✓' : 'Hoàn thành ngữ pháp'}
                  </button>`
                : ''
            }
          </div>
        </div>
        ${
          lastResult
            ? `<div data-fp-feedback="${lastResult.ok ? 'ok' : 'err'}" data-fp-layer-used="${lastResult.layerUsed}" data-fp-reasons="${escapeHtml(lastResult.reasons.join(','))}" style="margin-top:12px;padding:11px 13px;border-radius:12px;background:${lastResult.ok ? 'var(--ac-brand-soft)' : 'var(--ac-err-soft)'};border:1.5px solid ${lastResult.ok ? 'var(--ac-brand)' : 'var(--ac-err)'};color:${lastResult.ok ? 'var(--ac-brand-text)' : 'var(--ac-err-deep)'};font-size:13.5px;font-weight:700;line-height:1.5;">
                <div>${escapeHtml(lastResult.hintVi)}</div>
                ${lastResult.suggestedCorrection ? `<div style="margin-top:5px;font-size:12.5px;color:var(--ac-ink);">Gợi ý diễn đạt tự nhiên hơn: <strong>${escapeHtml(lastResult.suggestedCorrection)}</strong></div>` : ''}
                ${renderCharDiffHtml(lastResult)}
              </div>`
            : ''
        }
      </section>
    `;

    const inputEl = container.querySelector<HTMLTextAreaElement>('[data-fp-input]');
    const submitBtn = container.querySelector<HTMLButtonElement>('[data-fp-submit]');
    const countEl = container.querySelector<HTMLElement>('[data-fp-char-count]');
    const grammarBtn = container.querySelector<HTMLButtonElement>('[data-fp-grammar-complete]');

    grammarBtn?.addEventListener('click', () => {
      if (!passed || grammarCompleted) return;
      grammarCompleted = true;
      opts.onGrammarCompleted?.();
      render();
    });

    container.querySelectorAll<HTMLButtonElement>('[data-fp-chip]').forEach((chipBtn) => {
      chipBtn.addEventListener('click', () => {
        if (busy || passed) return;
        const word = chipBtn.dataset.fpChip ?? '';
        if (!word) return;
        const curVal = inputEl ? inputEl.value : draftText;
        const start = inputEl?.selectionStart ?? curVal.length;
        const end = inputEl?.selectionEnd ?? curVal.length;
        const before = curVal.slice(0, start);
        const after = curVal.slice(end);
        const leadSep = opts.prompt.lang === 'en' && before.length > 0 && !/\s$/.test(before) ? ' ' : '';
        const trailSep = opts.prompt.lang === 'en' && after.length > 0 && !/^\s/.test(after) ? ' ' : '';
        const inserted = `${leadSep}${word}${trailSep}`;
        draftText = `${before}${inserted}${after}`.slice(0, 180);
        if (inputEl) {
          inputEl.value = draftText;
          inputEl.focus();
          const nextPos = Math.min(draftText.length, before.length + inserted.length);
          try {
            inputEl.setSelectionRange(nextPos, nextPos);
          } catch {
            // ignore
          }
        }
        if (countEl) countEl.textContent = `${draftText.trim().length}/180 ký tự`;
        if (submitBtn) submitBtn.disabled = busy || passed || !draftText.trim();
      });
    });

    inputEl?.addEventListener('input', () => {
      draftText = inputEl.value;
      if (countEl) countEl.textContent = `${draftText.trim().length}/180 ký tự`;
      if (submitBtn) submitBtn.disabled = busy || passed || !draftText.trim();
    });

    submitBtn?.addEventListener('click', async () => {
      if (busy || passed || !draftText.trim()) return;
      busy = true;
      render();
      try {
        const res = await gradeFreeProduction(draftText, opts.prompt, {
          ageBand: opts.ageBand,
          online: opts.online,
          aiVerifier: opts.aiVerifier,
        });
        if (disposed) return;
        lastResult = res;
        busy = false;
        if (res.ok) {
          passed = true;
          if (opts.itemIdForSrs) {
            await recordFreeProductionPass(opts.itemIdForSrs, 'vocab').catch(() => null);
          }
          opts.onPassed?.(res, draftText.trim());
        }
        render();
      } catch {
        if (disposed) return;
        busy = false;
        lastResult = {
          ok: false,
          layerUsed: 'local-rules',
          reasons: [],
          hintVi: 'Chưa chấm được câu lúc này — bạn thử bấm lại nhé!',
        };
        render();
      }
    });
  };

  render();
  return () => {
    disposed = true;
  };
}
