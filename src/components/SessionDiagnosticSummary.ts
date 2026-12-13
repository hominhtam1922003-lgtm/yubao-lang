/**
 * Bảng chẩn đoán sau buổi học & Bộ chạy Drill đích danh 1 chạm (`SessionDiagnosticSummary.ts` — YL-145):
 *
 * Tuân thủ nghiêm ngặt `SPEC-BOT-LOI.md` Mục 2.3 & Mục 6:
 * 1. Đặt cạnh / phía trên `[data-yl153-free-prod-host]`, KHÔNG BAO GIỜ ghi đè `FreeProductionCard`.
 * 2. Dòng tổng quan: thời lượng, số câu lần đầu, tỉ lệ đúng lần đầu (tách riêng lượt làm lại sau xem đáp án).
 * 3. Khối "Điểm cần chú ý": TRẦN CỨNG `<= 3` điểm yếu (`D-03`), tên lỗi đời thường + ví dụ thật của người học
 *    + 1 câu mẹo cố định ≤ 25 từ (0 LLM). Nếu 0 điểm vấp → ẩn khối lỗi, khen ngắn gọn!
 * 4. Khối "Đã tiến bộ": tối đa 2 mục đã vượt qua ở buổi này.
 * 5. Nút Drill đích danh `"Luyện nhanh 3 phút đúng điểm vấp"` sinh 5–6 câu **100% trong `taught_set`** qua
 *    `buildTargetedDiagnosticDrill()` và chạy trực tiếp ngay trong bảng (không cần rời màn tổng kết).
 * 6. Lưu ý hành vi: tối đa 2 dòng phát hiện bằng luật số học thuần.
 */
import type { LangVocabItem } from '../data/lang/langTypes';
import { audioService } from '../services/audioPlayer';
import {
  buildTargetedDiagnosticDrill,
  MAX_SESSION_BEHAVIOR_HINTS,
  MAX_SESSION_IMPROVED_ITEMS,
  MAX_SESSION_SUMMARY_WEAKNESSES,
  type SessionDiagnosticSummary,
  type TargetedDrillQuestion,
} from '../services/attemptLogService';
import { resolveDomLangForActiveLanguage } from '../services/cjkFontPolicy';
import { speakChineseTts, speakLangText } from '../services/langSpeech';
import type { WordItem } from '../types/curriculum';
import { escapeHtml } from '../utils/html';
import { UI_STROKE_ICONS } from './uiFlags';

export interface MountSessionDiagnosticOptions {
  summary: SessionDiagnosticSummary;
  taughtZhWords?: readonly WordItem[];
  taughtLangWords?: readonly LangVocabItem[];
  isPreschool?: boolean;
  /** Callback tùy chọn (dùng trong test hoặc điều hướng ngoài) khi người học bấm nút Drill đích danh. */
  onStartTargetedDrill?: (diagCode: string, questions: TargetedDrillQuestion[]) => void;
}

function formatDurationCompact(durationMs: number): string {
  const sec = Math.max(1, Math.round(durationMs / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m > 0 ? `${m}p ${String(s).padStart(2, '0')}s` : `${s} giây`;
}

export function mountSessionDiagnosticSummary(
  host: HTMLElement,
  opts: MountSessionDiagnosticOptions,
): () => void {
  const { summary } = opts;
  const targetDomLang = resolveDomLangForActiveLanguage(summary.lang);
  const targetClass = summary.lang === 'zh' ? 'hanzi' : summary.lang === 'ja' ? 'ja-text' : '';

  const weaknesses = summary.weaknesses.slice(0, MAX_SESSION_SUMMARY_WEAKNESSES);
  const improved = summary.improvedItems.slice(0, MAX_SESSION_IMPROVED_ITEMS);
  const hints = summary.behaviorHints.slice(0, MAX_SESSION_BEHAVIOR_HINTS);

  // State cho bộ chạy Drill đích danh 5–6 câu inline
  let activeDrillCode: string | null = null;
  let drillQuestions: TargetedDrillQuestion[] = [];
  let drillIdx = 0;
  let drillCorrect = 0;
  let drillPicked: { wordId: string; isCorrect: boolean } | null = null;
  let drillDone = false;
  let drillNotice = '';

  const playDrillPrompt = (q: TargetedDrillQuestion) => {
    if (q.lang === 'zh') {
      speakChineseTts(q.promptTarget, 0.92);
    } else {
      speakLangText(q.lang, q.promptTarget, 0.94);
    }
  };

  const launchDrill = (diagCode: string) => {
    const questions = buildTargetedDiagnosticDrill({
      lang: summary.lang,
      targetDiagCode: diagCode,
      taughtZhWords: opts.taughtZhWords,
      taughtLangWords: opts.taughtLangWords,
      questionCount: 5,
    });
    opts.onStartTargetedDrill?.(diagCode, questions);
    if (questions.length === 0) {
      drillNotice = 'Bạn cần học thêm vài từ trong lộ trình để mở khóa bài luyện đích danh (chỉ lấy từ đã học).';
      render();
      return;
    }
    drillNotice = '';
    activeDrillCode = diagCode;
    drillQuestions = questions;
    drillIdx = 0;
    drillCorrect = 0;
    drillPicked = null;
    drillDone = false;
    render();
  };

  const render = () => {
    if (opts.isPreschool) {
      // Nhóm 4-6 tuổi: giữ thông điệp ngắn gọn, ấm áp, không bới lỗi
      host.innerHTML = `
        <section data-session-diagnostic-card data-preschool-diag="1" style="margin:0 0 18px;padding:14px 16px;border-radius:16px;background:var(--ac-brand-soft);border:1.5px solid rgba(15,118,110,0.3);text-align:left;">
          <div style="font-size:14px;font-weight:800;color:var(--ac-brand-text);">Bé đã nghe &amp; chọn rất chăm chỉ!</div>
          <div style="font-size:13px;color:var(--ac-ink-2);margin-top:4px;">Hoàn thành ${summary.firstTryAttempts} câu trong buổi này. Nghỉ một chút rồi chơi tiếp nhé!</div>
        </section>
      `;
      return;
    }

    // Chế độ chạy Drill đích danh 5–6 câu 100% trong taught_set
    if (activeDrillCode && drillQuestions.length > 0) {
      if (drillDone) {
        const pct = Math.round((drillCorrect / Math.max(1, drillQuestions.length)) * 100);
        host.innerHTML = `
          <section data-targeted-drill-panel data-targeted-drill-done="1" style="margin:0 0 18px;padding:18px;border-radius:18px;background:var(--ac-brand-soft);border:1.5px solid var(--ac-brand);text-align:left;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
              <span class="yw-room-pill">Hoàn thành Drill đích danh</span>
              <span style="font-size:13px;font-weight:800;color:var(--ac-brand-text);">Đúng ${drillCorrect}/${drillQuestions.length} (${pct}%)</span>
            </div>
            <div style="font-size:14px;color:var(--ac-ink);font-weight:700;margin-bottom:12px;">
              Toàn bộ ${drillQuestions.length} câu đều nằm trong vốn từ bạn đã học — điểm vấp này đã được củng cố!
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm btn-comm" data-drill-retry>Luyện thêm 5 câu nữa</button>
              <button type="button" class="btn btn-sm btn-soft" data-drill-back>Quay lại bảng tổng kết</button>
            </div>
          </section>
        `;
        host.querySelector('[data-drill-retry]')?.addEventListener('click', () => {
          if (activeDrillCode) launchDrill(activeDrillCode);
        });
        host.querySelector('[data-drill-back]')?.addEventListener('click', () => {
          activeDrillCode = null;
          drillQuestions = [];
          drillDone = false;
          render();
        });
        return;
      }

      const cur = drillQuestions[drillIdx];
      host.innerHTML = `
        <section data-targeted-drill-panel data-drill-code="${escapeHtml(activeDrillCode)}" data-drill-total="${drillQuestions.length}" style="margin:0 0 18px;padding:18px;border-radius:18px;background:var(--ac-surface);border:2px solid var(--ac-brand);text-align:left;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
            <span class="yw-room-pill">Luyện đích danh · Câu ${drillIdx + 1}/${drillQuestions.length}</span>
            <button type="button" class="btn btn-sm btn-soft" data-drill-back style="padding:4px 10px;font-size:12px;">Đóng</button>
          </div>
          <div style="font-size:15.5px;font-weight:800;color:var(--ac-ink);margin-bottom:10px;">${escapeHtml(cur.promptVi)}</div>
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
            <button type="button" class="btn btn-sm btn-listen" data-drill-play>${UI_STROKE_ICONS.soundOn} Nghe mẫu</button>
            <span style="font-size:12px;color:var(--ac-muted);font-weight:700;">100% từ trong phạm vi đã học</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;margin-bottom:12px;">
            ${cur.options
              .map((o) => {
                const isSelected = drillPicked?.wordId === o.wordId;
                const cls = drillPicked
                  ? o.isCorrect
                    ? 'is-correct'
                    : isSelected
                      ? 'is-wrong'
                      : ''
                  : '';
                return `
                  <button type="button" class="yw-match-card ${cls}" data-drill-opt="${escapeHtml(o.wordId)}" ${drillPicked ? 'disabled' : ''} style="padding:10px 12px;">
                    <span lang="${targetDomLang}" class="${targetClass}" style="font-size:17px;font-weight:800;">${escapeHtml(o.label)}</span>
                    ${drillPicked && o.subLabel ? `<span style="font-size:12px;color:var(--ac-muted);">${escapeHtml(o.subLabel)}</span>` : ''}
                  </button>
                `;
              })
              .join('')}
          </div>
          ${
            drillPicked
              ? `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 12px;border-radius:12px;background:${drillPicked.isCorrect ? 'var(--ac-brand-soft)' : 'var(--ac-err-soft)'};">
                  <span style="font-size:13px;font-weight:800;color:${drillPicked.isCorrect ? 'var(--ac-brand-text)' : 'var(--ac-err-deep)'};">
                    ${drillPicked.isCorrect ? 'Chính xác!' : `Đáp án đúng: ${escapeHtml(cur.answer)}${cur.promptPhonetic ? ` (<span class="${summary.lang === 'en' ? 'ipa-text' : summary.lang === 'ja' ? 'romaji-text' : 'pinyin'}">${escapeHtml(cur.promptPhonetic)}</span>)` : ''}`}
                  </span>
                  <button type="button" class="btn btn-sm btn-comm" data-drill-next>${drillIdx + 1 >= drillQuestions.length ? 'Hoàn thành Drill' : 'Câu tiếp →'}</button>
                </div>`
              : ''
          }
        </section>
      `;

      host.querySelector('[data-drill-back]')?.addEventListener('click', () => {
        activeDrillCode = null;
        drillQuestions = [];
        render();
      });
      host.querySelector('[data-drill-play]')?.addEventListener('click', () => playDrillPrompt(cur));
      host.querySelectorAll<HTMLButtonElement>('[data-drill-opt]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (drillPicked) return;
          const wid = btn.dataset.drillOpt ?? '';
          const opt = cur.options.find((o) => o.wordId === wid);
          const isCorrect = Boolean(opt?.isCorrect);
          if (isCorrect) {
            drillCorrect += 1;
            audioService.playSfx('ok');
          } else {
            audioService.playSfx('err');
          }
          drillPicked = { wordId: wid, isCorrect };
          render();
        });
      });
      host.querySelector('[data-drill-next]')?.addEventListener('click', () => {
        if (drillIdx + 1 >= drillQuestions.length) {
          drillDone = true;
          audioService.playSfx('cheer');
        } else {
          drillIdx += 1;
          drillPicked = null;
        }
        render();
      });
      return;
    }

    // Không có dữ kiện gì trong buổi (vd chỉ có bài chưa dạy / bỏ qua)
    if (
      summary.firstTryAttempts === 0 &&
      weaknesses.length === 0 &&
      improved.length === 0 &&
      hints.length === 0
    ) {
      host.innerHTML = '';
      return;
    }

    host.innerHTML = `
      <section data-session-diagnostic-card style="margin:0 0 18px;padding:18px;border-radius:18px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);text-align:left;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <div style="font-size:15px;font-weight:800;color:var(--ac-ink);">Nhìn lại buổi học vừa rồi</div>
          <div data-diag-overview style="font-size:12px;font-weight:700;color:var(--ac-muted);">
            Đúng lần đầu: <strong style="color:var(--ac-brand-text);">${summary.firstTryCorrect}/${summary.firstTryAttempts} (${summary.firstTryAccuracyPct}%)</strong>${summary.seenAnswerRetryCount > 0 ? ` · Làm lại sau xem đáp án: ${summary.seenAnswerRetryCount}` : ''}${summary.durationMs > 0 ? ` · ${formatDurationCompact(summary.durationMs)}` : ''}
          </div>
        </div>

        ${
          weaknesses.length > 0
            ? `<div data-diag-weaknesses style="margin-bottom:12px;">
                <div style="font-size:12.5px;font-weight:800;color:var(--ac-ink-2);text-transform:uppercase;letter-spacing:0.03em;margin-bottom:8px;">
                  Điểm cần chú ý (${weaknesses.length})
                </div>
                <div style="display:grid;gap:9px;">
                  ${weaknesses
                    .map(
                      (w) => `
                    <article data-diag-weakness-card="${escapeHtml(w.diagCode)}" style="padding:12px 14px;border-radius:14px;background:var(--ac-surface);border:1.5px solid ${w.confirmed ? 'rgba(217,119,6,0.5)' : 'var(--ac-border)'};">
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
                        <strong style="font-size:14px;color:var(--ac-ink);">${escapeHtml(w.titleVi)}</strong>
                        ${w.confirmed ? `<span style="font-size:11px;font-weight:800;color:var(--ac-gold-deep, #B45309);background:var(--ac-gold-soft);padding:2px 8px;border-radius:999px;">Lặp lại qua nhiều buổi</span>` : ''}
                      </div>
                      <div data-diag-example style="font-size:12.5px;color:var(--ac-ink-2);line-height:1.45;margin-bottom:4px;">
                        ${escapeHtml(w.example.summaryVi)}
                      </div>
                      <div data-diag-tip style="font-size:12.5px;color:var(--ac-brand-text);font-weight:700;line-height:1.45;margin-bottom:8px;">
                        Gợi ý: ${escapeHtml(w.tipVi)}
                      </div>
                      <button type="button" class="btn btn-sm btn-soft" data-diag-drill-btn="${escapeHtml(w.diagCode)}" style="font-size:12px;padding:5px 10px;">
                        Luyện nhanh điểm này (5 câu) →
                      </button>
                    </article>
                  `,
                    )
                    .join('')}
                </div>
              </div>`
            : `<div data-diag-clean-praise style="padding:11px 13px;border-radius:12px;background:var(--ac-brand-soft);border:1px solid rgba(15,118,110,0.3);font-size:13px;font-weight:700;color:var(--ac-brand-text);margin-bottom:10px;">
                Buổi này bạn giữ nhịp rất chắc — không có điểm vấp nào lặp lại!
              </div>`
        }

        ${
          improved.length > 0
            ? `<div data-diag-improved style="margin-bottom:12px;padding:10px 12px;border-radius:12px;background:var(--ac-brand-soft);border:1px solid rgba(15,118,110,0.28);">
                <div style="font-size:12px;font-weight:800;color:var(--ac-brand-text);margin-bottom:4px;">Đã tiến bộ rõ rệt</div>
                ${improved
                  .map(
                    (it) => `<div style="font-size:12.5px;color:var(--ac-ink);line-height:1.45;">• <strong>${escapeHtml(it.titleVi)}</strong> — đúng 100% lần đầu (${it.sessionCorrectCount} câu)</div>`,
                  )
                  .join('')}
              </div>`
            : ''
        }

        ${
          hints.length > 0
            ? `<div data-diag-behavior-hints style="margin-bottom:12px;padding:10px 12px;border-radius:12px;background:var(--ac-sky-soft, #F0F9FF);border:1px solid rgba(2,132,199,0.3);">
                <div style="font-size:12px;font-weight:800;color:var(--ac-sky-deep, #0369A1);margin-bottom:4px;">Gợi ý nhịp học</div>
                ${hints
                  .map((h) => `<div style="font-size:12.5px;color:var(--ac-ink-2);line-height:1.45;">• ${escapeHtml(h.messageVi)}</div>`)
                  .join('')}
              </div>`
            : ''
        }

        ${drillNotice ? `<div data-diag-drill-notice role="status" style="margin-bottom:10px;padding:9px 12px;border-radius:10px;background:var(--ac-gold-soft);border:1px solid var(--ac-gold);font-size:12.5px;color:var(--ac-ink);font-weight:700;">${escapeHtml(drillNotice)}</div>` : ''}

        ${
          summary.recommendedDrillCode && weaknesses.length > 0
            ? `<button type="button" class="btn btn-sm btn-comm" data-diag-primary-drill="${escapeHtml(summary.recommendedDrillCode)}" style="width:100%;">
                Luyện nhanh 3 phút đúng điểm vấp →
              </button>`
            : ''
        }
      </section>
    `;

    host.querySelector('[data-diag-primary-drill]')?.addEventListener('click', (e) => {
      const code = (e.currentTarget as HTMLElement).dataset.diagPrimaryDrill;
      if (code) launchDrill(code);
    });
    host.querySelectorAll<HTMLElement>('[data-diag-drill-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const code = btn.dataset.diagDrillBtn;
        if (code) launchDrill(code);
      });
    });
  };

  render();
  return () => {
    host.innerHTML = '';
  };
}
