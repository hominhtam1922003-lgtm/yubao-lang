/**
 * Thẻ Cố Vấn Điểm Yếu & Luyện Tập Trúng Đích 1 Chạm (`WeaknessAdvisorCard.ts`):
 * - Hiển thị phân tích 4 kỹ năng (Nghe · Đọc · Viết · Nói), top 3 điểm hay sai nhất (`weaknessProfile`),
 *   các từ hay nhầm nhất (`mistakeBank`/`langProgressStore`) và 1 gợi ý hành động ưu tiên nhất.
 * - Tích hợp sẵn bộ chạy Drill đích danh 5 câu **100% nằm trong `taught_set`** qua `buildTargetedDiagnosticDrill`
 *   ngay trong thẻ (không làm gián đoạn luồng học, không rò từ chưa dạy!).
 * - Tự động ẩn/dịu nhẹ với nhóm tuổi mầm non `4-6` (không bới lỗi trẻ nhỏ).
 */

import type { LangVocabItem } from '../data/lang/langTypes';
import { audioService } from '../services/audioPlayer';
import {
  buildTargetedDiagnosticDrill,
  type TargetedDrillQuestion,
} from '../services/attemptLogService';
import { resolveDomLangForActiveLanguage } from '../services/cjkFontPolicy';
import type { ActiveLanguage, AgeBand } from '../services/db';
import {
  buildLearnerWeaknessReport,
  type LearnerWeaknessReport,
} from '../services/learningAdvisor';
import { speakChineseTts, speakLangText, stopLangSpeech } from '../services/langSpeech';
import type { WordItem } from '../types/curriculum';
import { escapeHtml } from '../utils/html';
import { UI_STROKE_ICONS } from './uiFlags';

export interface MountWeaknessAdvisorOptions {
  lang: ActiveLanguage;
  ageBand?: AgeBand;
  /** Chế độ hiển thị: 'compact' (trên Lộ trình / Hồ sơ) hoặc 'full' (trên màn Ôn tập). */
  variant?: 'compact' | 'full';
  /** Từ vựng đã dạy để sinh Drill 5 câu 100% trong taught_set. */
  taughtZhWords?: readonly WordItem[];
  taughtLangWords?: readonly LangVocabItem[];
  /** Cho phép truyền sẵn report (hữu ích khi test). */
  preloadedReport?: LearnerWeaknessReport;
}

export function mountWeaknessAdvisorCard(
  host: HTMLElement,
  opts: MountWeaknessAdvisorOptions,
): () => void {
  const { lang, ageBand = 'adult', variant = 'compact' } = opts;
  if (ageBand === '4-6') {
    host.innerHTML = '';
    return () => {};
  }

  let disposed = false;
  let report: LearnerWeaknessReport | null = opts.preloadedReport ?? null;
  let expanded = variant === 'full';
  let activeDrillCode: string | null = null;
  let drillQuestions: TargetedDrillQuestion[] = [];
  let drillIdx = 0;
  let drillCorrect = 0;
  let drillPicked: { wordId: string; isCorrect: boolean } | null = null;
  let drillDone = false;
  let drillNotice = '';

  const targetDomLang = resolveDomLangForActiveLanguage(lang);
  const targetClass = lang === 'zh' ? 'hanzi' : lang === 'ja' ? 'ja-text' : '';

  const playDrillPrompt = (q: TargetedDrillQuestion) => {
    const correctLabel = q.options.find((o) => o.isCorrect)?.label ?? q.answer;
    const speakText = q.promptTarget.includes('___')
      ? q.promptTarget.replace(/___+/g, correctLabel).trim()
      : q.promptTarget;
    if (!speakText) return;
    if (q.lang === 'zh') {
      speakChineseTts(speakText, 0.92);
    } else {
      speakLangText(q.lang, speakText, 0.94);
    }
  };

  const launchDrill = (diagCode: string) => {
    const questions = buildTargetedDiagnosticDrill({
      lang,
      targetDiagCode: diagCode,
      taughtZhWords: opts.taughtZhWords,
      taughtLangWords: opts.taughtLangWords,
      questionCount: 5,
    });
    if (questions.length === 0) {
      drillNotice = 'Hoàn thành ít nhất 1 bài trong lộ trình để mở khóa bài luyện đích danh (chỉ lấy từ bạn đã học).';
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
    if (disposed || !report) return;

    // Ẩn trên Lộ trình khi người dùng mới tinh chưa có bất kỳ dữ liệu lỗi/điểm yếu nào (tránh làm chật màn Path)
    if (variant === 'compact' && !report.hasDiagnosticData) {
      host.innerHTML = '';
      return;
    }

    // Chế độ chạy Drill 5 câu inline 100% trong taught_set
    if (activeDrillCode && drillQuestions.length > 0) {
      if (drillDone) {
        const pct = Math.round((drillCorrect / Math.max(1, drillQuestions.length)) * 100);
        host.innerHTML = `
          <section class="clay-card" data-weakness-advisor-card data-advisor-drill-done="1" style="padding:18px 20px;margin-bottom:18px;border-color:var(--ac-brand);background:var(--ac-brand-soft);">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
              <span class="yw-room-pill">Xong bài luyện trúng điểm yếu</span>
              <span style="font-size:13.5px;font-weight:800;color:var(--ac-brand-text);">Đúng ${drillCorrect}/${drillQuestions.length} (${pct}%)</span>
            </div>
            <div style="font-size:14px;color:var(--ac-ink);font-weight:700;margin-bottom:12px;">
              100% câu hỏi đều nằm trong vốn từ bạn đã học — điểm vấp này đã được củng cố!
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm btn-comm" data-adv-drill-retry>Luyện thêm 5 câu</button>
              <button type="button" class="btn btn-sm btn-soft" data-adv-drill-close>Quay lại phân tích</button>
            </div>
          </section>
        `;
        host.querySelector('[data-adv-drill-retry]')?.addEventListener('click', () => {
          if (activeDrillCode) launchDrill(activeDrillCode);
        });
        host.querySelector('[data-adv-drill-close]')?.addEventListener('click', () => {
          activeDrillCode = null;
          drillQuestions = [];
          drillDone = false;
          render();
        });
        return;
      }

      const cur = drillQuestions[drillIdx];
      host.innerHTML = `
        <section class="clay-card" data-weakness-advisor-card data-advisor-drill-active="${escapeHtml(activeDrillCode)}" style="padding:18px 20px;margin-bottom:18px;border:2px solid var(--ac-brand);">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
            <span class="yw-room-pill">Luyện điểm yếu · Câu ${drillIdx + 1}/${drillQuestions.length}</span>
            <button type="button" class="btn btn-sm btn-soft" data-adv-drill-close style="padding:4px 10px;font-size:12px;">Đóng</button>
          </div>
          <div style="font-size:15px;font-weight:800;color:var(--ac-ink);margin-bottom:10px;">${escapeHtml(cur.promptVi)}</div>
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
            <button type="button" class="btn btn-sm btn-listen" data-adv-drill-play>${UI_STROKE_ICONS.soundOn} Nghe mẫu</button>
            <span style="font-size:12px;color:var(--ac-muted);font-weight:700;">Chỉ dùng từ đã học (0 từ lạ)</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin-bottom:12px;">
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
                return `<button type="button" class="yw-option-btn ${cls}" data-adv-drill-opt="${escapeHtml(o.wordId)}" ${drillPicked ? 'disabled' : ''} style="padding:10px 12px;text-align:left;">
                  <div lang="${targetDomLang}" class="${targetClass}" style="font-size:16px;font-weight:800;color:var(--ac-ink);">${escapeHtml(o.label)}</div>
                  ${drillPicked && o.subLabel ? `<div style="font-size:12px;color:var(--ac-muted);margin-top:2px;">${escapeHtml(o.subLabel)}</div>` : ''}
                </button>`;
              })
              .join('')}
          </div>
          ${
            drillPicked
              ? `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:10px 12px;border-radius:12px;background:${drillPicked.isCorrect ? 'var(--ac-brand-soft)' : 'var(--ac-err-soft)'};">
                  <div style="font-size:13px;font-weight:700;color:var(--ac-ink);">
                    ${drillPicked.isCorrect ? 'Chính xác!' : `Đáp án đúng: ${escapeHtml(cur.answer)}${cur.promptPhonetic ? ` (${escapeHtml(cur.promptPhonetic)})` : ''}`}
                  </div>
                  <button type="button" class="btn btn-sm btn-comm" data-adv-drill-next>${drillIdx + 1 >= drillQuestions.length ? 'Xem kết quả →' : 'Câu tiếp →'}</button>
                </div>`
              : ''
          }
        </section>
      `;

      host.querySelector('[data-adv-drill-close]')?.addEventListener('click', () => {
        activeDrillCode = null;
        drillQuestions = [];
        render();
      });
      host.querySelector('[data-adv-drill-play]')?.addEventListener('click', () => playDrillPrompt(cur));
      host.querySelectorAll<HTMLElement>('[data-adv-drill-opt]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (drillPicked) return;
          const wid = btn.dataset.advDrillOpt ?? '';
          const opt = cur.options.find((o) => o.wordId === wid);
          const isCorrect = Boolean(opt?.isCorrect);
          if (isCorrect) drillCorrect += 1;
          drillPicked = { wordId: wid, isCorrect };
          render();
        });
      });
      host.querySelector('[data-adv-drill-next]')?.addEventListener('click', () => {
        if (drillIdx + 1 >= drillQuestions.length) {
          drillDone = true;
        } else {
          drillIdx += 1;
          drillPicked = null;
        }
        render();
      });
      return;
    }

    const rec = report.primaryRecommendation;
    const isKid = ageBand === '7-11';
    const hasTaughtPool =
      (lang === 'zh' && (opts.taughtZhWords?.length ?? 0) >= 2) ||
      (lang !== 'zh' && (opts.taughtLangWords?.length ?? 0) >= 2);

    const skillBarsHtml = `
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-top:12px;">
        ${report.skillScores
          .map((s) => {
            const isWeakest = s.skill === report!.weakestSkill.skill && report!.totalBrainAttempts >= 4;
            const barColor = s.score >= 70 ? '#10B981' : s.score >= 48 ? '#0EA5E9' : '#F59E0B';
            return `<div style="padding:10px 12px;border-radius:13px;background:var(--ac-surface-soft);border:1px solid ${isWeakest ? 'rgba(245,158,11,0.45)' : 'var(--ac-border)'};">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:5px;">
                <span style="font-size:12.5px;font-weight:800;color:var(--ac-ink);">${escapeHtml(s.labelVi)}</span>
                <span style="font-size:12px;font-weight:800;color:${barColor};">${s.score}%</span>
              </div>
              <div style="height:6px;border-radius:999px;background:rgba(15,23,42,0.08);overflow:hidden;">
                <div style="height:100%;width:${s.score}%;background:${barColor};border-radius:999px;"></div>
              </div>
              <div style="font-size:11px;color:var(--ac-muted);font-weight:600;margin-top:4px;">${escapeHtml(isWeakest ? 'Ưu tiên luyện thêm' : s.levelLabelVi)}</div>
            </div>`;
          })
          .join('')}
      </div>
    `;

    const weaknessesHtml =
      report.topWeaknesses.length > 0
        ? `<div style="display:flex;flex-direction:column;gap:8px;margin-top:12px;">
            ${report.topWeaknesses
              .map(
                (w) => `<div data-advisor-weakness-item="${escapeHtml(w.diagCode)}" style="padding:12px 14px;border-radius:14px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;">
                  <div style="flex:1;min-width:200px;">
                    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:3px;">
                      <span class="yw-room-pill" style="font-size:10.5px;padding:2px 8px;${w.status === 'persistent' ? 'background:var(--ac-err-soft);color:var(--ac-err);border-color:rgba(220,38,38,0.28);' : ''}">${escapeHtml(w.statusLabelVi)}</span>
                      <span style="font-size:11.5px;font-weight:700;color:var(--ac-muted);">Nhầm ${w.totalWrong} lần (${w.wrongRatePct}%)</span>
                    </div>
                    <div style="font-size:14px;font-weight:800;color:var(--ac-ink);">${escapeHtml(w.titleVi)}</div>
                    <div style="font-size:12.5px;color:var(--ac-ink-2);margin-top:3px;line-height:1.45;">${escapeHtml(w.tipVi)}</div>
                    ${
                      w.sampleWords.length > 0
                        ? `<div style="font-size:11.5px;color:var(--ac-muted);margin-top:4px;">Từ hay vấp: <strong lang="${targetDomLang}" class="${targetClass}">${escapeHtml(w.sampleWords.join(' · '))}</strong></div>`
                        : ''
                    }
                  </div>
                  <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                    ${
                      hasTaughtPool
                        ? `<button type="button" class="btn btn-sm btn-comm" data-adv-launch-drill="${escapeHtml(w.diagCode)}">Luyện 3 phút →</button>`
                        : ''
                    }
                    ${
                      w.labHref
                        ? `<a href="${escapeHtml(w.labHref)}" class="btn btn-sm btn-soft">${escapeHtml(w.labLabelVi ?? 'Phòng luyện')}</a>`
                        : ''
                    }
                  </div>
                </div>`,
              )
              .join('')}
          </div>`
        : '';

    const mistakesHtml =
      report.topMistakeWords.length > 0
        ? `<div style="margin-top:12px;padding:12px 14px;border-radius:14px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
              <strong style="font-size:13px;color:var(--ac-ink);">Từ hay nhầm gần đây (${report.totalMistakeCount} từ)</strong>
              <a href="${lang === 'zh' ? '#/duo/mistakes' : `#/${lang}/mistakes`}" style="font-size:12px;font-weight:800;color:var(--ac-brand-text);text-decoration:none;">Sửa hết lỗi sai →</a>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:6px;">
              ${report.topMistakeWords
                .map(
                  (m) => `<span style="display:inline-flex;align-items:center;gap:5px;padding:4px 10px;border-radius:999px;background:var(--ac-surface);border:1px solid var(--ac-border);font-size:12.5px;">
                    <strong lang="${targetDomLang}" class="${targetClass}" style="color:var(--ac-ink);">${escapeHtml(m.text)}</strong>
                    <span style="color:var(--ac-muted);">${escapeHtml(m.meaningVi)}</span>
                    <span style="font-size:11px;font-weight:800;color:var(--ac-err);">×${m.misses}</span>
                  </span>`,
                )
                .join('')}
            </div>
          </div>`
        : '';

    host.innerHTML = `
      <section class="clay-card" data-weakness-advisor-card data-advisor-lang="${lang}" style="padding:18px 20px;margin-bottom:18px;">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <div style="flex:1;min-width:220px;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:5px;">
              <span class="yw-room-pill is-sky">${escapeHtml(isKid ? 'Gợi ý luyện tập cho bé' : 'Phân tích điểm yếu & Gợi ý học')}</span>
              <span style="font-size:12px;font-weight:800;color:var(--ac-brand-text);">${escapeHtml(rec.badgeVi)}</span>
            </div>
            <h3 style="margin:0;font-size:16.5px;font-weight:800;color:var(--ac-ink);">${escapeHtml(rec.titleVi)}</h3>
            <p style="margin:4px 0 0;font-size:13px;color:var(--ac-ink-2);line-height:1.5;">${escapeHtml(rec.detailVi)}</p>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            ${
              rec.actionKind === 'drill' && rec.diagCode && hasTaughtPool
                ? `<button type="button" class="btn btn-sm btn-comm" data-adv-launch-drill="${escapeHtml(rec.diagCode)}">${escapeHtml(rec.ctaLabelVi)}</button>`
                : rec.href
                  ? `<a href="${escapeHtml(rec.href)}" class="btn btn-sm btn-comm">${escapeHtml(rec.ctaLabelVi)}</a>`
                  : ''
            }
            ${
              variant === 'compact'
                ? `<button type="button" class="btn btn-sm btn-soft" data-adv-toggle-detail aria-expanded="${expanded ? 'true' : 'false'}">${expanded ? 'Thu gọn' : 'Xem 4 kỹ năng'}</button>`
                : ''
            }
          </div>
        </div>
        ${
          drillNotice
            ? `<div style="margin-top:10px;padding:8px 12px;border-radius:11px;background:var(--ac-gold-soft);color:var(--ac-ink);font-size:12.5px;font-weight:700;">${escapeHtml(drillNotice)}</div>`
            : ''
        }
        ${expanded ? `${skillBarsHtml}${weaknessesHtml}${mistakesHtml}` : ''}
      </section>
    `;

    host.querySelector('[data-adv-toggle-detail]')?.addEventListener('click', () => {
      expanded = !expanded;
      render();
    });
    host.querySelectorAll<HTMLElement>('[data-adv-launch-drill]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const code = btn.dataset.advLaunchDrill;
        if (code) launchDrill(code);
      });
    });
  };

  if (report) {
    render();
  } else {
    void buildLearnerWeaknessReport(lang)
      .then((res) => {
        if (disposed) return;
        report = res;
        render();
      })
      .catch(() => {
        if (!disposed) host.innerHTML = '';
      });
  }

  return () => {
    disposed = true;
    audioService.stop();
    stopLangSpeech();
  };
}
