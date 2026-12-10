import { renderLangAppShell } from '../components/LangShell';
import { openConfirmActionModal } from '../components/ConfirmActionModal';
import { openParentGateModal } from '../components/ParentGateModal';
import { getFoundationCourse } from '../data/foundationCourse';
import type { LangCode, LangUnit, LangVocabItem } from '../data/lang/langTypes';
import { audioService } from '../services/audioPlayer';
import { triggerBackgroundSync } from '../services/authService';
import {
  getCompletedFoundationNumbers,
  getFoundationGateState,
  getFoundationRoute,
  skipFoundationStage,
} from '../services/foundationProgress';
import {
  buildLangMicroLessons,
  groupLangMicroLessons,
  loadLangCourse,
  loadLangProgress,
  loadLangStageWords,
  mergeUnitWords,
  type LangMicroLesson,
} from '../services/langCourseEngine';
import {
  getAgeBandPolicy,
  getAllAgeBandPolicies,
  getEffectiveSessionLimitMinutes,
  normalizeAgeBand,
  resolveEffectiveAgeBand,
} from '../services/ageBandPolicy';
import type { ActiveLanguage } from '../services/db';
import { filterLangWordsForAgeBand, isUnitAllowedForAgeBand } from '../services/ageContentGate';
import {
  adaptExplanationForAgeBand,
  adaptInstructionForAgeBand,
  renderLearnMoreDetailsHtml,
} from '../services/childCopyAdapter';
import { saveLangActiveStage, tryClaimLangChest } from '../services/langProgressStore';
import { speakLangText, stopLangSpeech } from '../services/langSpeech';
import { activateXpBoost } from '../services/mistakeBank';
import { earnGems, ensureProgress, ensureSettings, saveSettings } from '../services/srsEngine';
import { escapeHtml } from '../utils/html';
import { renderJapaneseRubyHtml } from '../utils/japaneseFurigana';
import { matchesAccentInsensitive } from '../utils/vietnameseSearch';
import { getStageUnlockStatus, showViewportLockedToast } from '../services/stageUnlockPolicy';
import { switchAgeBandSafely } from '../services/parentProfileStore';

const NODE_SVG = {
  star: '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
  lab: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>',
  story: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>',
  radio: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9"/><path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5"/><circle cx="12" cy="12" r="2"/><path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5"/><path d="M19.1 4.9C23 8.8 23 15.1 19.1 19"/></svg>',
  chest: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="8" width="18" height="12" rx="2"/><path d="M12 8v12"/><path d="M3 12h18"/><path d="M7 8a2.5 2.5 0 0 1 5 0 2.5 2.5 0 0 1 5 0"/></svg>',
  crown: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 18h20L20 7l-4.5 4.5L12 5l-3.5 6.5L4 7 2 18z"/></svg>',
  check: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
  book: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
  lock: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
};

function renderMilestoneRing(fraction: number, color: string): string {
  const r = 24;
  const circ = 2 * Math.PI * r;
  const clamped = Math.max(0.06, Math.min(1, fraction));
  return `
    <svg class="yb-ring-svg" viewBox="0 0 54 54" aria-hidden="true">
      <circle cx="27" cy="27" r="${r}" fill="none" stroke="var(--ac-border)" stroke-width="3.5" />
      <circle cx="27" cy="27" r="${r}" fill="none" stroke="${color}" stroke-width="3.5" stroke-linecap="round"
        stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${(circ * (1 - clamped)).toFixed(1)}" />
    </svg>
  `;
}

export async function renderLangPathScreen(root: HTMLElement, lang: LangCode): Promise<() => void> {
  const [progress, settings, course] = await Promise.all([ensureProgress(), ensureSettings(), loadLangCourse(lang)]);
  const initLp = loadLangProgress(lang);
  const activeBand = resolveEffectiveAgeBand(settings);
  const bandPolicy = getAgeBandPolicy(activeBand);
  const sessionLimitMin = getEffectiveSessionLimitMinutes(settings);
  // D12: Không kế thừa `settings.startingLevel` (cấp tiếng Trung) sang EN/JA khiến lộ trình mới mở nhảy thẳng Chặng 4.
  // Khi ngôn ngữ này chưa chọn chặng hoặc chưa xếp lớp riêng -> luôn mặc định mở Chặng 1.
  const savedLangStage = initLp.lastActiveStage ?? initLp.placedStage;
  let activeStage: 1 | 2 | 3 | 4 =
    savedLangStage === 2 || savedLangStage === 3 || savedLangStage === 4 ? savedLangStage : 1;
  let stageExtraWords: LangVocabItem[] = filterLangWordsForAgeBand(await loadLangStageWords(lang, activeStage), activeBand);
  let toastMsg = '';
  let searchQuery = '';
  let openPopoverKey: string | null = null;
  let popoverStepChoice = new Map<string, number>();
  let guidebookEl: HTMLElement | null = null;

  let guidebookEscHandler: ((e: KeyboardEvent) => void) | null = null;
  const closeGuidebook = () => {
    if (guidebookEscHandler) {
      document.removeEventListener('keydown', guidebookEscHandler);
      guidebookEscHandler = null;
    }
    guidebookEl?.remove();
    guidebookEl = null;
  };

  const openGuidebook = (unit: LangUnit, isUnitLocked = false) => {
    closeGuidebook();
    if (isUnitLocked) {
      const modal = document.createElement('div');
      modal.className = 'yw-guidebook-modal';
      modal.innerHTML = `
        <div class="yw-guidebook-card" data-gb-locked-preview style="max-width:480px;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:14px;">
            <div>
              <div style="font-size:12px;font-weight:800;color:${course.accentText};text-transform:uppercase;">Sổ tay đang khoá theo tiến độ</div>
              <h2 style="margin:4px 0 0;font-size:20px;color:var(--ac-ink);">${escapeHtml(unit.title)}</h2>
              <div style="font-size:13.5px;color:var(--ac-muted);margin-top:2px;">${escapeHtml(unit.subtitle)}</div>
            </div>
            <button type="button" class="btn btn-sm btn-soft" data-gb-close>Đóng</button>
          </div>
          <div style="padding:12px 14px;border-radius:12px;background:var(--ac-gold-soft);border:1.5px solid var(--ac-gold);color:var(--ac-ink);font-size:13.5px;line-height:1.55;">
            🔒 Từ vựng và nghĩa chi tiết của chủ đề này sẽ mở sau khi bạn hoàn thành Chặng 0 (hoặc bấm Bỏ qua Chặng 0) để không làm lộ đáp án trước khi học.
          </div>
        </div>
      `;
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeGuidebook();
      });
      guidebookEscHandler = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          closeGuidebook();
        }
      };
      document.addEventListener('keydown', guidebookEscHandler);
      modal.querySelector('[data-gb-close]')?.addEventListener('click', closeGuidebook);
      document.body.appendChild(modal);
      guidebookEl = modal;
      return;
    }
    const g = unit.grammar;
    const allUnitWords = mergeUnitWords(unit, stageExtraWords);
    let showAllWords = false;
    const modal = document.createElement('div');
    modal.className = 'yw-guidebook-modal';
    const renderModal = () => {
      const displayWords = showAllWords ? allUnitWords : allUnitWords.slice(0, 18);
      modal.innerHTML = `
      <div class="yw-guidebook-card">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:18px;padding-bottom:14px;border-bottom:1.5px solid var(--ac-border);">
          <div>
            <div style="font-size:12px;font-weight:800;color:${course.accentText};text-transform:uppercase;letter-spacing:0.05em;margin-bottom:4px;">Sổ tay Chủ đề ${unit.id} · ${escapeHtml(unit.levelBadge)}</div>
            <h2 style="margin:0;font-size:22px;color:var(--ac-ink);">${escapeHtml(unit.title)}</h2>
            <div style="font-size:14px;color:var(--ac-muted);margin-top:2px;">${escapeHtml(unit.subtitle)}</div>
          </div>
          <button type="button" class="btn btn-sm btn-soft" data-gb-close>Đóng</button>
        </div>

        ${(() => {
          const gTitle = adaptExplanationForAgeBand(g.title, activeBand);
          const gExplain = adaptExplanationForAgeBand(g.explainVi, activeBand);
          const gVs = adaptExplanationForAgeBand(g.vsVietnameseVi, activeBand);
          const gMistake = adaptExplanationForAgeBand(g.commonMistakeVi, activeBand);
          const deeper = gExplain.deeperVi ?? gMistake.deeperVi ?? gVs.deeperVi;
          return `<div style="padding:16px;border-radius:16px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);margin-bottom:18px;">
          <div style="font-weight:800;font-size:16px;color:var(--ac-ink);">${escapeHtml(gTitle.simpleVi)}</div>
          <div style="font-weight:700;font-size:14.5px;margin:6px 0;color:${course.accentText};">${escapeHtml(g.formula)}</div>
          <div style="font-size:14.5px;line-height:1.55;color:var(--ac-ink-2);">${escapeHtml(gExplain.simpleVi)}</div>
          <div style="margin-top:10px;padding:10px 12px;border-radius:11px;background:var(--ac-surface);border-left:3.5px solid ${course.accentColor};font-size:13.5px;color:var(--ac-ink-2);">
            <strong>So sánh Việt–${lang === 'en' ? 'Anh' : 'Nhật'}:</strong> ${escapeHtml(gVs.simpleVi)}
          </div>
          <div style="margin-top:8px;padding:10px 12px;border-radius:11px;background:var(--ac-err-soft);border-left:3.5px solid var(--ac-err);font-size:13.5px;color:var(--ac-ink-2);">
            <strong>Lỗi hay gặp:</strong> ${escapeHtml(gMistake.simpleVi)}
          </div>
          ${renderLearnMoreDetailsHtml(deeper, activeBand, escapeHtml)}
          <div style="margin-top:10px;padding:10px 14px;border-radius:11px;background:var(--ac-surface);border:1.5px solid var(--ac-border);">
            ${lang === 'ja' && g.example.reading && g.example.reading !== g.example.target && /[\u4E00-\u9FFF]/.test(g.example.target) ? `<div style="font-size:13px;color:var(--ac-muted);font-weight:600;">${escapeHtml(g.example.reading)}</div>` : ''}
            <div style="font-size:19px;font-weight:800;color:var(--ac-ink);margin:2px 0;">${escapeHtml(g.example.target)}</div>
            <div style="font-size:13.5px;color:var(--ac-muted);">${escapeHtml(g.example.vi)}</div>
          </div>
        </div>`;
        })()}

        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;flex-wrap:wrap;">
          <h3 style="margin:0;font-size:16px;color:var(--ac-ink);">Kho từ vựng Chủ đề (${allUnitWords.length} từ — chạm để nghe)</h3>
          ${
            allUnitWords.length > 18
              ? `<button type="button" class="btn btn-sm btn-soft" data-gb-toggle>${showAllWords ? 'Thu gọn 18 từ đầu' : `Xem đủ ${allUnitWords.length} từ`}</button>`
              : ''
          }
        </div>
        <div data-vocab-status role="status" style="display:none;margin-bottom:10px;padding:8px 12px;border-radius:11px;background:var(--ac-brand-soft);border:1px solid var(--ac-brand);color:var(--ac-brand-text);font-size:13px;font-weight:700;"></div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(195px,1fr));gap:10px;margin-bottom:20px;">
          ${displayWords
            .map(
              (w) => `
              <button type="button" class="yw-match-card" data-gb-speak="${escapeHtml(w.text)}" data-gb-phonetic="${escapeHtml(w.phonetic)}" data-gb-vi="${escapeHtml(w.meaningVi)}" aria-pressed="false" style="min-height:78px;padding:10px 12px;text-align:left;align-items:flex-start;">
                <span lang="${lang === 'ja' ? 'ja' : 'en'}" class="${lang === 'ja' ? 'ja-text' : ''}" style="font-size:19px;font-weight:800;color:var(--ac-ink);line-height:1.7;">${lang === 'ja' && w.reading ? renderJapaneseRubyHtml(w.text, w.reading) : escapeHtml(w.text)}</span>
                <span class="${lang === 'en' ? 'ipa-text' : 'romaji-text'}" style="font-size:12px;color:var(--ac-muted);font-weight:600;">${escapeHtml(w.phonetic)}${w.hanViet ? ` · Hán–Việt: ${escapeHtml(w.hanViet)}` : ''}</span>
                <span style="font-size:13px;color:var(--ac-ink-2);font-weight:600;">${escapeHtml(w.meaningVi)}</span>
              </button>
            `,
            )
            .join('')}
        </div>

        <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;">
          <a href="#/${lang}/lesson/${unit.id}/1" class="btn btn-comm" style="background:${course.accentColor};border-color:${course.accentColor};border-bottom-color:${course.accentDeep};">Bắt đầu học →</a>
          <a href="#/${lang}/legendary/${unit.id}" class="btn btn-write">Thử Huyền Thoại</a>
        </div>
      </div>
    `;
      modal.querySelector('[data-gb-close]')?.addEventListener('click', closeGuidebook);
      modal.querySelector('[data-gb-toggle]')?.addEventListener('click', () => {
        showAllWords = !showAllWords;
        renderModal();
      });
      const gbStatus = modal.querySelector<HTMLElement>('[data-vocab-status]');
      const gbCards = Array.from(modal.querySelectorAll<HTMLElement>('[data-gb-speak]'));
      gbCards.forEach((b) => {
        b.addEventListener('click', () => {
          gbCards.forEach((other) => {
            other.classList.remove('is-selected');
            other.setAttribute('aria-pressed', 'false');
            other.removeAttribute('data-vocab-active');
          });
          b.classList.add('is-selected');
          b.setAttribute('aria-pressed', 'true');
          b.setAttribute('data-vocab-active', '1');
          const txt = b.dataset.gbSpeak ?? '';
          const ph = b.dataset.gbPhonetic ?? '';
          const vi = b.dataset.gbVi ?? '';
          if (gbStatus) {
            gbStatus.style.display = 'block';
            gbStatus.textContent = `🔊 Đang nghe: ${txt}${ph ? ` (${ph})` : ''}${vi ? ` — ${vi}` : ''}`;
          }
          speakLangText(lang, txt, 0.95);
        });
      });
    };
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeGuidebook();
    });
    guidebookEscHandler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeGuidebook();
      }
    };
    document.addEventListener('keydown', guidebookEscHandler);
    renderModal();
    document.body.appendChild(modal);
    guidebookEl = modal;
  };

  const body = renderLangAppShell({ root, lang, progress, settings });

  const render = () => {
    const lp = loadLangProgress(lang);
    const doneSet = new Set(lp.completedSteps);
    const legSet = new Set(lp.legendaryUnits);
    const chestSet = new Set(lp.claimedChests);
    if (activeBand === '4-6') activeStage = 1;
    const stageUnits = course.units.filter(
      (u) => u.stage === activeStage && isUnitAllowedForAgeBand(lang, activeStage, u.id, activeBand),
    );
    const stageAllWords = stageUnits.flatMap((u) => filterLangWordsForAgeBand(mergeUnitWords(u, stageExtraWords), activeBand));
    const totalStageWords = stageAllWords.length;
    const trimmedQ = searchQuery.trim();
    const searchHits =
      trimmedQ.length >= 2
        ? stageAllWords
            .filter(
              (w) =>
                matchesAccentInsensitive(w.text, trimmedQ) ||
                matchesAccentInsensitive(w.reading, trimmedQ) ||
                matchesAccentInsensitive(w.phonetic, trimmedQ) ||
                matchesAccentInsensitive(w.meaningVi, trimmedQ) ||
                matchesAccentInsensitive(w.hanViet, trimmedQ),
            )
            .slice(0, 12)
        : [];
    const f0Course = getFoundationCourse(lang);
    const f0Gate = getFoundationGateState(lang, settings.startingLevel ?? 1);
    const stageUnlock = getStageUnlockStatus(lang, settings, progress);
    if (!stageUnlock.isStageUnlocked(activeStage)) {
      activeStage = stageUnlock.maxUnlockedStage;
    }
    const f0DoneSet = new Set(getCompletedFoundationNumbers(lang));
    const f0Pct = Math.round((f0Gate.doneCount / Math.max(1, f0Gate.totalCount)) * 100);
    let assignedCurrent = !f0Gate.mainPathUnlocked;

    const f0SectionHtml =
      activeStage === 1 && activeBand !== '4-6'
        ? `
          <section class="yw-path-unit" data-lang-stage0>
            <div class="yw-path-unit-header" style="background:${lang === 'en' ? 'linear-gradient(135deg,#1D4ED8,#0284C7)' : 'linear-gradient(135deg,#BE123C,#9333EA)'};border-bottom-color:${course.accentDeep};">
              <div style="flex:1;min-width:220px;">
                <div style="font-size:12px;font-weight:800;opacity:0.94;letter-spacing:0.05em;text-transform:uppercase;">
                  Chặng 0 · Nền tảng nhập môn · ${f0Gate.doneCount}/${f0Gate.totalCount} bài ${f0Gate.allDone ? '· Đã tốt nghiệp' : f0Gate.skipped ? '· Đã bỏ qua · Mở tự do để ôn lại' : '· Mở khóa tuần tự'}
                </div>
                <h2 style="margin:3px 0 3px;font-size:21px;font-weight:800;color:#FFFFFF;">${escapeHtml(f0Course.stageTitleVi)}</h2>
                <div style="font-size:13.5px;opacity:0.95;">${escapeHtml(f0Course.stageSubtitleVi)}</div>
                <div style="margin-top:10px;height:7px;max-width:240px;border-radius:999px;background:rgba(255,255,255,0.28);overflow:hidden;">
                  <div data-f0-progress-bar data-f0-pct="${f0Pct}" style="height:100%;width:${f0Pct}%;background:#FFFFFF;border-radius:999px;"></div>
                </div>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
                ${
                  !f0Gate.mainPathUnlocked
                    ? `<button type="button" class="ac-guidebook-btn" data-lang-skip-f0 style="background:rgba(255,255,255,0.18);color:#FFFFFF;border-color:rgba(255,255,255,0.45);">
                        <span>${escapeHtml(f0Course.skipLabelVi)} →</span>
                      </button>`
                    : `<a href="#/${lang}/${lang === 'en' ? 'phonics' : 'kana'}" class="ac-guidebook-btn"><span>${lang === 'en' ? 'Bảng 44 IPA' : 'Bảng Kana'}</span></a>`
                }
              </div>
            </div>

            <div class="yb-milestone-grid">
              ${f0Course.lessons
                .map((fl) => {
                  const isDone = f0DoneSet.has(fl.lessonNum);
                  const isUnlocked = f0Gate.isLessonUnlocked(fl.lessonNum);
                  const isCurrentF0 = !isDone && isUnlocked && f0Gate.nextLessonNum === fl.lessonNum;
                  const stateCls = isCurrentF0 ? 'is-current' : isDone ? 'is-done' : '';
                  const glyph = isDone ? NODE_SVG.check : isUnlocked ? NODE_SVG.lab : NODE_SVG.lock;
                  const badgeText = isDone
                    ? 'XONG'
                    : f0Gate.skipped
                      ? 'ÔN TỰ DO'
                      : isCurrentF0
                        ? 'BẮT ĐẦU'
                        : !isUnlocked
                          ? 'KHÓA'
                          : '';
                  const inner = `
                    <div class="yb-milestone-ring-wrap">
                      ${renderMilestoneRing(isDone ? 1 : isCurrentF0 ? 0.25 : 0.06, isUnlocked ? course.accentColor : '#94A3B8')}
                      <div class="yb-milestone-icon">${glyph}</div>
                    </div>
                    <div style="flex:1;min-width:0;">
                      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                        <span style="font-size:15px;font-weight:800;color:var(--ac-ink);">Bài 0.${fl.lessonNum} · ${escapeHtml(fl.shortLabelVi)}</span>
                        ${badgeText ? `<span class="yw-room-pill" style="padding:1px 7px;font-size:10px;${!isUnlocked ? 'background:var(--ac-bg-soft);color:var(--ac-muted);border-color:var(--ac-border);' : ''}">${escapeHtml(badgeText)}</span>` : ''}
                      </div>
                      <div style="font-size:12.5px;color:var(--ac-muted);font-weight:600;margin-top:2px;">${escapeHtml(fl.subtitleVi)}</div>
                    </div>
                    <span style="font-size:16px;font-weight:800;color:var(--ac-muted);flex:none;">${isUnlocked ? '›' : ''}</span>
                  `;
                  return isUnlocked
                    ? `<a href="${escapeHtml(getFoundationRoute(lang, fl.lessonNum))}" class="yb-milestone-card ${stateCls}">${inner}</a>`
                    : `<button type="button" class="yb-milestone-card" data-lang-locked-msg="Hoàn thành Bài 0.${fl.lessonNum - 1} trước (hoặc bấm Bỏ qua Chặng 0 ở trên) để mở Bài 0.${fl.lessonNum}." style="opacity:0.65;text-align:left;">${inner}</button>`;
                })
                .join('')}
            </div>
          </section>
        `
        : '';

    const unitBannerBg =
      lang === 'en'
        ? activeStage === 1
          ? '#2563EB'
          : activeStage === 2
            ? '#0284C7'
            : activeStage === 3
              ? '#4F46E5'
              : '#1E3A8A'
        : activeStage === 1
          ? '#E11D48'
          : activeStage === 2
            ? '#DB2777'
            : activeStage === 3
              ? '#9333EA'
              : '#B45309';

    const unitBannerLip =
      lang === 'en'
        ? activeStage === 1
          ? '#1D4ED8'
          : activeStage === 2
            ? '#0369A1'
            : activeStage === 3
              ? '#3730A3'
              : '#172554'
        : activeStage === 1
          ? '#BE123C'
          : activeStage === 2
            ? '#9D174D'
            : activeStage === 3
              ? '#6B21A8'
              : '#78350F';

    body.innerHTML = `
      <div class="ac-path-controls">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:8px;">
          <div class="ac-segment" role="tablist" aria-label="Đổi ngôn ngữ học" data-path-lang-switcher>
            <button type="button" role="tab" aria-selected="false" class="ac-segment-btn" data-path-switch-lang="zh">中 Hoa</button>
            <button type="button" role="tab" aria-selected="${lang === 'en'}" class="ac-segment-btn ${lang === 'en' ? 'is-active' : ''}" data-path-switch-lang="en">EN Anh</button>
            <button type="button" role="tab" aria-selected="${lang === 'ja'}" class="ac-segment-btn ${lang === 'ja' ? 'is-active' : ''}" data-path-switch-lang="ja">日 Nhật</button>
          </div>
          <div class="ac-segment" role="tablist" aria-label="Đổi nhóm tuổi" data-path-age-switcher>
            ${getAllAgeBandPolicies()
              .map(
                (p) => `
              <button type="button" role="tab" aria-selected="${activeBand === p.band}" class="ac-segment-btn ${activeBand === p.band ? 'is-active' : ''}" data-path-switch-age="${p.band}">
                ${escapeHtml(p.shortLabelVi)}
              </button>
            `,
              )
              .join('')}
          </div>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <div>
            <h1 style="margin:0;font-size:21px;font-weight:800;color:var(--ac-ink);">${escapeHtml(course.schoolNameVi)}</h1>
            <div style="font-size:13px;color:var(--ac-muted);font-weight:600;" data-path-band-meta>${escapeHtml(bandPolicy.shortLabelVi)} · Phiên ${sessionLimitMin}p · ${stageUnits.length} chủ đề · ${totalStageWords} từ & câu giao tiếp</div>
          </div>
          ${
            activeBand === '4-6'
              ? ''
              : `<a href="#/${lang}/${lang === 'en' ? 'phonics' : 'kana'}" class="btn btn-sm btn-soft">
            ${lang === 'en' ? 'Phòng 44 âm IPA →' : 'Bảng Hiragana & Katakana →'}
          </a>`
          }
        </div>

        <div class="ac-stage-bar" role="tablist" aria-label="Chọn Chặng học">
          ${course.stages
            .filter((st) => activeBand !== '4-6' || st.id === 1)
            .map((st) => {
              const stNum = st.id as 1 | 2 | 3 | 4;
              const unlocked = stageUnlock.isStageUnlocked(stNum);
              return `
              <button type="button" role="tab" aria-selected="${st.id === activeStage}" aria-disabled="${!unlocked}" ${!unlocked ? 'data-stage-locked="1"' : ''} class="ac-stage-tab ${st.id === activeStage ? 'is-active' : ''}" data-lang-stage="${st.id}" style="${!unlocked ? 'opacity:0.6;' : ''}">
                ${!unlocked ? '🔒 ' : ''}${escapeHtml(st.shortLabel)}
              </button>
            `;
            })
            .join('')}
        </div>

        <div style="position:relative;">
          <input type="search" data-lang-search value="${escapeHtml(searchQuery)}" placeholder="Tra nhanh ${totalStageWords} từ trong Cấp ${activeStage} (${lang === 'en' ? 'từ Anh, IPA hoặc nghĩa Việt' : 'Kanji, Hiragana, Romaji, Hán–Việt hoặc nghĩa Việt'})…" style="width:100%;box-sizing:border-box;padding:10px 14px;border-radius:13px;border:2px solid var(--ac-border);background:var(--ac-surface);color:var(--ac-ink);font-size:13.5px;font-weight:600;" />
          ${
            trimmedQ.length >= 2
              ? `<div class="clay-card" style="margin-top:8px;padding:12px;">
                  ${
                    searchHits.length === 0
                      ? `<div style="font-size:13px;color:var(--ac-muted);">Không thấy từ khớp “${escapeHtml(searchQuery)}” trong Cấp ${activeStage}. Thử chuyển tab Cấp độ khác nhé.</div>`
                      : `<div style="font-size:12px;font-weight:700;color:var(--ac-muted);margin-bottom:8px;">Tìm thấy ${searchHits.length} kết quả (chạm để nghe phát âm):</div>
                         <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:8px;">
                           ${searchHits
                             .map(
                               (w) => `
                             <button type="button" class="yw-match-card" data-search-speak="${escapeHtml(w.text)}" style="min-height:66px;padding:8px 10px;align-items:flex-start;text-align:left;">
                               <span style="font-size:16px;font-weight:800;color:var(--ac-ink);">${escapeHtml(w.text)} ${lang === 'ja' && w.reading && w.reading !== w.text && /[\u4E00-\u9FFF]/.test(w.text) ? `<small style="color:${course.accentText};font-weight:700;">(${escapeHtml(w.reading)})</small>` : ''}</span>
                               <span class="${lang === 'en' ? 'ipa-text' : 'romaji-text'}" style="font-size:11.5px;color:var(--ac-muted);">${escapeHtml(w.phonetic)}${w.hanViet ? ` · Hán–Việt: ${escapeHtml(w.hanViet)}` : ''}</span>
                               <span style="font-size:12.5px;color:var(--ac-ink-2);font-weight:600;">${escapeHtml(w.meaningVi)}</span>
                             </button>
                           `,
                             )
                             .join('')}
                         </div>`
                  }
                 </div>`
              : ''
          }
        </div>
      </div>

      ${(() => {
        const lv = settings.startingLevel ?? 1;
        // Cụm J (62) + Lỗi 131: Banner hiển thị đúng số từ/bài thực tế của chặng đang xem (không ghi "4 từ/bài" ở Chặng 3–4)
        const lvName =
          activeStage >= 3
            ? `Chặng ${activeStage} (5–6 từ/bài · Nâng cao dần theo tiến độ)`
            : activeStage === 2
              ? 'Chặng 2 · Cơ bản (5 từ/bài · Bật gợi ý)'
              : lv <= 1
                ? 'Nhập môn (4 từ/bài · Bật gợi ý)'
                : lv === 2
                  ? 'Cơ bản (5 từ/bài · Bật gợi ý)'
                  : lv === 3
                    ? 'Giao tiếp (Đủ dạng bài)'
                    : lv === 4
                      ? 'Đọc hiểu (Nâng dần độ khó)'
                      : 'Chuyên sâu (Tối giản gợi ý)';
        const reasonMeta: Record<string, { label: string; cta: string; href: string }> = {
          career: { label: 'Mục tiêu Sự nghiệp · Ưu tiên giao tiếp công sở', cta: 'Kiểm tra tổng hợp →', href: `#/${lang}/mock-test` },
          exam: { label: 'Mục tiêu Luyện kiểm tra · Ôn đều 4 kỹ năng', cta: 'Vào Kiểm tra tổng hợp →', href: `#/${lang}/mock-test` },
          travel: { label: 'Mục tiêu Du lịch · Ưu tiên nghe nói tình huống', cta: 'Mở Radio & Nhập vai →', href: `#/${lang}/radio` },
          culture: { label: 'Mục tiêu Phim ảnh & Văn hóa · Ưu tiên đọc hiểu', cta: 'Mở Truyện tương tác →', href: `#/${lang}/stories` },
          brain: { label: 'Mục tiêu Thói quen mỗi ngày · Nhẹ nhàng cùng FSRS', cta: 'Mở Ôn tập FSRS →', href: '#/review' },
        };
        const r = reasonMeta[settings.reason ?? 'brain'] ?? reasonMeta.brain;
        return `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:11px 14px;border-radius:14px;background:var(--ac-surface);border:1.5px solid var(--ac-border);margin-bottom:14px;font-size:13px;">
          <div><strong style="color:${course.accentText};">${escapeHtml(adaptInstructionForAgeBand(lvName, activeBand))}</strong> <span style="color:var(--ac-muted);">· ${escapeHtml(adaptInstructionForAgeBand(r.label, activeBand))}</span></div>
          <a href="${r.href}" style="font-weight:800;color:${course.accentText};text-decoration:none;white-space:nowrap;">${escapeHtml(r.cta)}</a>
        </div>`;
      })()}

      ${
        toastMsg
          ? `<div style="padding:11px 15px;border-radius:14px;background:var(--ac-brand-soft);border:1.5px solid var(--ac-brand);color:var(--ac-brand-text);font-weight:700;font-size:13.5px;margin-bottom:16px;">${escapeHtml(toastMsg)}</div>`
          : ''
      }

      <div>
        ${f0SectionHtml}
        ${stageUnits
          .map((u) => {
            const mergedWords = filterLangWordsForAgeBand(mergeUnitWords(u, stageExtraWords), activeBand);
            // Cụm K (87): Không hiển thị vỏ chủ đề 0 từ sau khi lọc theo độ tuổi
            if (mergedWords.length === 0) return '';
            const filteredUnit = { ...u, words: filterLangWordsForAgeBand(u.words, activeBand) };
            const micros = buildLangMicroLessons(filteredUnit, stageExtraWords, lang);
            const displayUnitTitle =
              activeBand === '4-6' && lang === 'en' && u.id === 4
                ? 'Số đếm & Màu sắc vui'
                : activeBand === '4-6' && lang === 'ja' && u.id === 2
                  ? 'Trái cây & Đồ ăn ngon'
                  : activeBand === '4-6' && lang === 'ja' && u.id === 3
                    ? 'Số đếm & Đồ vật quanh bé'
                    : u.title;
            const displayUnitSub =
              activeBand === '4-6' && lang === 'en' && u.id === 4
                ? 'Nghe & chạm chọn số 1–10 và các màu sắc quanh bé'
                : activeBand === '4-6' && lang === 'ja' && u.id === 2
                  ? 'Nghe & chạm chọn trái cây, sữa và món ăn quen thuộc'
                  : activeBand === '4-6' && lang === 'ja' && u.id === 3
                    ? 'Đếm số 1–10 và nhận biết đồ vật thân quen quanh bé'
                    : u.subtitle;
            const groups = groupLangMicroLessons(micros);
            const coreGroupDone = groups[0]
              ? groups[0].lessons.every((m) => doneSet.has(`u${u.id}:s${m.stepIndex}`))
              : false;

            const lessonNodes = groups.map((grp) => {
              const gDone = grp.lessons.filter((m) => doneSet.has(`u${u.id}:s${m.stepIndex}`)).length;
              const gNext = grp.lessons.find((m) => !doneSet.has(`u${u.id}:s${m.stepIndex}`)) ?? grp.lessons[0];
              const gAllDone = gDone >= grp.lessons.length;
              const gWordsCount = grp.lessons.reduce((s, m) => s + m.words.length, 0);
              const firstStep = grp.lessons[0]?.stepIndex ?? 1;
              const lastStep = grp.lessons[grp.lessons.length - 1]?.stepIndex ?? firstStep;
              return {
                key: `u${u.id}:grp:${grp.key}`,
                iconSvg: NODE_SVG.star,
                label: grp.titleVi,
                // Lỗi 145: Thống nhất mẫu số tổng phần của chủ đề (`Phần A–B / tổng N phần`) giữa Lộ trình và màn hoàn thành
                sub: gAllDone
                  ? `Xong Phần ${firstStep}–${lastStep}/${micros.length} (${gWordsCount} từ)`
                  : `Phần ${firstStep}–${lastStep}/${micros.length} · đã xong ${gDone}/${grp.lessons.length}`,
                href: `#/${lang}/lesson/${u.id}/${gNext?.stepIndex ?? 1}`,
                done: gAllDone,
                stepsDone: gDone,
                stepsTotal: grp.lessons.length,
                unitTotalSteps: micros.length,
                isPrimary: true,
                unitId: u.id,
                groupLessons: grp.lessons,
                defaultStep: gNext?.stepIndex ?? grp.lessons[0]?.stepIndex ?? 1,
              };
            });

            const nodes: Array<{
              key: string;
              iconSvg: string;
              label: string;
              sub: string;
              href?: string;
              done: boolean;
              stepsDone?: number;
              stepsTotal?: number;
              unitTotalSteps?: number;
              isPrimary?: boolean;
              chestUnitId?: number;
              chestUnlocked?: boolean;
              isLegendary?: boolean;
              unitId?: number;
              groupLessons?: LangMicroLesson[];
              defaultStep?: number;
            }> = [
              ...lessonNodes,
              ...(activeBand === '4-6'
                ? []
                : [
                    {
                      key: `u${u.id}:lab`,
                      iconSvg: NODE_SVG.lab,
                      label: lang === 'en' ? 'Phát âm IPA' : 'Kana & Kanji',
                      sub: lang === 'en' ? 'Luyện 44 âm chuẩn' : 'Bảng chữ & 100 Kanji',
                      href: `#/${lang}/${lang === 'en' ? 'phonics' : 'kanji'}`,
                      done: doneSet.has(`u${u.id}:lab`),
                      isPrimary: true,
                    },
                  ]),
              {
                key: `u${u.id}:story`,
                iconSvg: NODE_SVG.story,
                label: 'Truyện tương tác',
                sub: 'Đọc & chạm tra từ',
                href: `#/${lang}/stories/${u.id}`,
                done: doneSet.has(`u${u.id}:story`),
              },
              {
                key: `u${u.id}:radio`,
                iconSvg: NODE_SVG.radio,
                label: 'Radio & Nhập vai',
                sub: 'Nghe 2 tốc độ & đối đáp',
                href: `#/${lang}/radio/${u.id}`,
                done: doneSet.has(`u${u.id}:radio`),
              },
              {
                key: `u${u.id}:chest`,
                iconSvg: NODE_SVG.chest,
                label: chestSet.has(u.id) ? 'Đã nhận thưởng' : 'Rương Ngọc & Boost ×2',
                sub: chestSet.has(u.id) ? '+25 Ngọc' : 'Xong 1 mục để mở',
                chestUnitId: u.id,
                chestUnlocked: (coreGroupDone ? 1 : 0) + (doneSet.has(`u${u.id}:story`) ? 1 : 0) + (doneSet.has(`u${u.id}:radio`) ? 1 : 0) >= 1 && !chestSet.has(u.id),
                done: chestSet.has(u.id),
              },
              {
                key: `u${u.id}:leg`,
                iconSvg: NODE_SVG.crown,
                label: 'Huyền Thoại',
                sub: lang === 'en' ? 'Ẩn phiên âm IPA' : 'Ẩn Furigana & Romaji',
                href: `#/${lang}/legendary/${u.id}`,
                done: legSet.has(u.id),
                isLegendary: true,
              },
            ];

            const doneCount = nodes.filter((n) => n.done).length;
            const unitPct = Math.round((doneCount / nodes.length) * 100);

            return `
              <section class="yw-path-unit">
                <div class="yw-path-unit-header" style="background:${unitBannerBg};border-bottom-color:${unitBannerLip};">
                  <div style="flex:1;min-width:220px;">
                    <div style="font-size:12px;font-weight:800;opacity:0.92;letter-spacing:0.05em;text-transform:uppercase;">
                      ${escapeHtml(u.levelBadge)} · Chủ đề ${u.id} · ${mergedWords.length} từ · ${doneCount}/${nodes.length} mục
                    </div>
                    <h2 style="margin:3px 0 3px;font-size:21px;font-weight:800;color:#FFFFFF;">${escapeHtml(displayUnitTitle)}</h2>
                    <div style="font-size:13.5px;opacity:0.94;">${escapeHtml(displayUnitSub)}</div>
                    <div style="margin-top:10px;height:7px;max-width:240px;border-radius:999px;background:rgba(255,255,255,0.28);overflow:hidden;">
                      <div style="height:100%;width:${unitPct}%;background:#FFFFFF;border-radius:999px;"></div>
                    </div>
                  </div>
                  <button type="button" class="ac-guidebook-btn" data-open-lang-gb="${u.id}">
                    ${NODE_SVG.book}
                    <span>Sổ tay</span>
                  </button>
                </div>

                <div class="yb-milestone-grid">
                  ${nodes
                    .map((n) => {
                      let isCurrent = false;
                      if (!assignedCurrent && !n.done && !n.chestUnitId && !n.isLegendary) {
                        isCurrent = true;
                        assignedCurrent = true;
                      }
                      const stateCls = isCurrent
                        ? 'is-current'
                        : n.done
                          ? 'is-done'
                          : n.isLegendary
                            ? 'is-boss'
                            : '';
                      const isLockedByF0 = activeBand !== '4-6' && activeStage === 1 && !f0Gate.mainPathUnlocked;
                      const glyph = isLockedByF0
                        ? NODE_SVG.lock
                        : n.done
                          ? n.isLegendary
                            ? NODE_SVG.crown
                            : NODE_SVG.check
                          : n.iconSvg;
                      const ringFrac = isLockedByF0
                        ? 0.04
                        : n.done
                          ? 1
                          : typeof n.stepsTotal === 'number' && n.stepsTotal > 0
                            ? (n.stepsDone ?? 0) / n.stepsTotal
                            : isCurrent
                              ? 0.16
                              : 0.06;
                      const unitAllDone = doneCount >= nodes.length && nodes.length > 0;
                      const badgeText = isLockedByF0
                        ? 'SAU CHẶNG 0'
                        : isCurrent
                          ? typeof n.stepsTotal === 'number' && (n.stepsDone ?? 0) > 0
                            ? `TIẾP · ${n.stepsDone}/${n.stepsTotal}`
                            : 'ĐANG HỌC'
                          : n.chestUnlocked
                            ? 'MỞ RƯƠNG'
                            : n.done
                              ? unitAllDone
                                ? 'XONG'
                                : 'ĐÃ HỌC'
                              : '';

                      const hasPopover = !isLockedByF0 && Boolean(n.groupLessons && n.groupLessons.length > 0 && n.unitId);
                      const isPopOpen = hasPopover && openPopoverKey === n.key;
                      const chosenStepIdx = popoverStepChoice.get(n.key) ?? n.defaultStep ?? 1;
                      const chosenMicro = n.groupLessons?.find((m) => m.stepIndex === chosenStepIdx) ?? n.groupLessons?.[0];
                      // Bug 146: Khớp 100% danh sách từ xem trước với đúng tập từ bài học sẽ dạy (4-6: tối đa 3 từ; còn lại: tối đa 6 từ)
                      const previewMicroWords = chosenMicro
                        ? chosenMicro.words.slice(0, activeBand === '4-6' ? 3 : 6)
                        : [];

                      const cardInner = `
                        <div class="yb-milestone-ring-wrap">
                          ${renderMilestoneRing(ringFrac, isLockedByF0 ? '#94A3B8' : n.isLegendary ? '#7C3AED' : course.accentColor)}
                          <div class="yb-milestone-icon">${glyph}</div>
                        </div>
                        <div style="flex:1;min-width:0;">
                          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                            <span style="font-size:15px;font-weight:800;color:var(--ac-ink);">${escapeHtml(n.label)}</span>
                            ${badgeText ? `<span class="yw-room-pill ${n.isLegendary ? 'is-legendary' : ''}" style="padding:1px 7px;font-size:10px;${isLockedByF0 ? 'background:var(--ac-bg-soft);color:var(--ac-muted);border-color:var(--ac-border);' : ''}">${escapeHtml(badgeText)}</span>` : ''}
                          </div>
                          ${n.sub ? `<div style="font-size:12.5px;color:var(--ac-muted);font-weight:600;margin-top:2px;">${escapeHtml(n.sub)}</div>` : ''}
                        </div>
                        <span style="font-size:16px;font-weight:800;color:var(--ac-muted);flex:none;">${isLockedByF0 ? '' : isPopOpen ? '▾' : '›'}</span>
                      `;

                      const cardHtml = isLockedByF0
                        ? `<button type="button" class="yb-milestone-card" data-lang-locked-msg="Hoàn thành Chặng 0 ở trên (hoặc bấm nút Bỏ qua Chặng 0) để mở khóa Chủ đề ${u.id}!" style="opacity:0.65;text-align:left;">${cardInner}</button>`
                        : n.chestUnitId
                          ? `<button type="button" class="yb-milestone-card ${n.chestUnlocked ? 'is-current' : n.done ? 'is-done' : ''}" data-lang-chest="${n.chestUnitId}" ${n.chestUnlocked ? '' : 'disabled'}>${cardInner}</button>`
                          : hasPopover
                            ? `<button type="button" class="yb-milestone-card ${stateCls}" data-toggle-pop="${escapeHtml(n.key)}" aria-expanded="${isPopOpen}">${cardInner}</button>`
                            : `<a href="${escapeHtml(n.href ?? `#/${lang}/path`)}" class="yb-milestone-card ${stateCls}">${cardInner}</a>`;

                      const unitTotalDenom = n.unitTotalSteps ?? n.groupLessons?.length ?? 1;
                      const popoverHtml =
                        isPopOpen && n.groupLessons && chosenMicro && n.unitId
                          ? `<div class="clay-card yb-popover-drawer" style="padding:16px 18px;border-color:${course.accentColor};box-shadow:0 10px 26px rgba(15,23,42,0.08);">
                               <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
                                 <strong style="font-size:15.5px;color:var(--ac-ink);">${escapeHtml(n.label)} · Phần ${chosenMicro.stepIndex}/${unitTotalDenom}</strong>
                                 <button type="button" class="btn btn-sm btn-soft" data-close-pop style="padding:3px 9px;font-size:12px;">✕</button>
                               </div>
                               <div style="font-size:12.5px;color:var(--ac-muted);margin-bottom:10px;">Từ sẽ học trong Phần ${chosenMicro.stepIndex}/${unitTotalDenom} (${previewMicroWords.length} từ — chạm từng từ để nghe trước):</div>
                               <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">
                                 ${n.groupLessons
                                   .map((m, mIdx) => {
                                     const mDone = doneSet.has(`u${n.unitId}:s${m.stepIndex}`);
                                     const prevLesson = mIdx > 0 ? n.groupLessons![mIdx - 1] : null;
                                     const prevDone = !prevLesson || doneSet.has(`u${n.unitId}:s${prevLesson.stepIndex}`);
                                     const isSequentialLocked = !mDone && !prevDone;
                                     const active = m.stepIndex === chosenMicro.stepIndex;
                                     return `<button type="button" class="btn btn-sm ${active ? 'btn-comm' : 'btn-soft'}" data-pop-step="${escapeHtml(n.key)}|${m.stepIndex}" ${isSequentialLocked ? 'disabled title="Hoàn thành phần trước để mở tuần tự"' : ''} style="padding:4px 10px;font-size:12px;${isSequentialLocked ? 'opacity:0.5;' : ''}">${mDone ? '✓ ' : isSequentialLocked ? '🔒 ' : ''}Phần ${m.stepIndex}</button>`;
                                   })
                                   .join('')}
                               </div>
                               <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px;">
                                 ${previewMicroWords
                                   .map(
                                     (w) => `
                                     <button type="button" class="btn btn-sm btn-soft" data-search-speak="${escapeHtml(w.text)}" style="padding:4px 9px;font-size:12px;">
                                       <strong>${escapeHtml(w.text)}</strong> <span style="color:var(--ac-muted);">· ${escapeHtml(w.meaningVi)}</span>
                                     </button>
                                   `,
                                   )
                                   .join('')}
                               </div>
                               <a href="#/${lang}/lesson/${n.unitId}/${chosenMicro.stepIndex}" class="btn btn-comm" style="width:100%;box-sizing:border-box;background:${course.accentColor};border-color:${course.accentColor};border-bottom-color:${course.accentDeep};">
                                 ${doneSet.has(`u${n.unitId}:s${chosenMicro.stepIndex}`) ? `Ôn lại Phần ${chosenMicro.stepIndex}/${unitTotalDenom} (nhận XP theo độ chính xác)` : `Bắt đầu Phần ${chosenMicro.stepIndex}/${unitTotalDenom} (thưởng XP theo độ chính xác) →`}
                               </a>
                             </div>`
                          : '';

                      return `${cardHtml}${popoverHtml}`;
                    })
                    .join('')}
                </div>
              </section>
            `;
          })
          .join('')}
      </div>
    `;

    body.querySelectorAll<HTMLElement>('[data-path-switch-lang]').forEach((b) => {
      b.addEventListener('click', () => {
        const nextLang = b.dataset.pathSwitchLang as ActiveLanguage | undefined;
        if (!nextLang || nextLang === lang) return;
        const targetHref = nextLang === 'zh' ? '#/path' : `#/${nextLang}/path`;
        void saveSettings({ activeLang: nextLang }).catch(() => {});
        void triggerBackgroundSync(`LangPath:switchLang:${nextLang}`);
        if (window.location.hash !== targetHref) {
          window.location.hash = targetHref;
        } else {
          window.dispatchEvent(new HashChangeEvent('hashchange'));
        }
      });
    });

    body.querySelectorAll<HTMLElement>('[data-path-switch-age]').forEach((b) => {
      b.addEventListener('click', () => {
        const nextBand = normalizeAgeBand(b.dataset.pathSwitchAge);
        if (!nextBand || nextBand === activeBand) return;
        openParentGateModal({
          actionLabelVi: `đổi nhóm tuổi hồ sơ sang "${getAgeBandPolicy(nextBand).labelVi}"`,
          requireFresh: true,
          onPass: async () => {
            await switchAgeBandSafely(nextBand).catch(() => {});
            void triggerBackgroundSync(`LangPath:switchAge:${nextBand}`);
            window.dispatchEvent(new HashChangeEvent('hashchange'));
          },
        });
      });
    });

    body.querySelectorAll<HTMLElement>('[data-lang-stage]').forEach((b) => {
      b.addEventListener('click', async () => {
        const targetStage = (Number(b.dataset.langStage) || 1) as 1 | 2 | 3 | 4;
        if (!stageUnlock.isStageUnlocked(targetStage)) {
          const msg = stageUnlock.lockReasonVi(targetStage);
          toastMsg = msg;
          showViewportLockedToast(msg, b);
          return;
        }
        activeStage = targetStage;
        saveLangActiveStage(lang, activeStage);
        openPopoverKey = null;
        stageExtraWords = filterLangWordsForAgeBand(await loadLangStageWords(lang, activeStage), activeBand);
        render();
      });
    });

    const searchInput = body.querySelector<HTMLInputElement>('[data-lang-search]');
    searchInput?.addEventListener('input', (e) => {
      searchQuery = (e.target as HTMLInputElement).value;
      const pos = searchInput.selectionStart ?? searchQuery.length;
      render();
      const refocused = body.querySelector<HTMLInputElement>('[data-lang-search]');
      if (refocused) {
        refocused.focus();
        refocused.setSelectionRange(pos, pos);
      }
    });

    const searchSpeakCards = Array.from(body.querySelectorAll<HTMLElement>('[data-search-speak]'));
    searchSpeakCards.forEach((b) => {
      b.addEventListener('click', () => {
        searchSpeakCards.forEach((other) => {
          other.classList.remove('is-selected');
          other.setAttribute('aria-pressed', 'false');
          other.removeAttribute('data-vocab-active');
        });
        b.classList.add('is-selected');
        b.setAttribute('aria-pressed', 'true');
        b.setAttribute('data-vocab-active', '1');
        speakLangText(lang, b.dataset.searchSpeak ?? '', 0.95);
      });
    });

    body.querySelectorAll<HTMLElement>('[data-toggle-pop]').forEach((b) => {
      b.addEventListener('click', () => {
        const k = b.dataset.togglePop ?? '';
        openPopoverKey = openPopoverKey === k ? null : k;
        render();
      });
    });

    body.querySelector('[data-close-pop]')?.addEventListener('click', () => {
      openPopoverKey = null;
      render();
    });

    body.querySelectorAll<HTMLElement>('[data-pop-step]').forEach((b) => {
      b.addEventListener('click', () => {
        const [k, s] = (b.dataset.popStep ?? '').split('|');
        if (k && s) {
          popoverStepChoice.set(k, Number(s) || 1);
          render();
        }
      });
    });

    body.querySelectorAll<HTMLElement>('[data-open-lang-gb]').forEach((b) => {
      b.addEventListener('click', () => {
        const uid = Number(b.dataset.openLangGb);
        const unit = course.units.find((x) => x.id === uid);
        const lockedByF0 = activeBand !== '4-6' && activeStage === 1 && !f0Gate.mainPathUnlocked;
        if (unit) openGuidebook(unit, lockedByF0);
      });
    });

    body.querySelector('[data-lang-skip-f0]')?.addEventListener('click', () => {
      // Cụm L (101): Xác nhận trước khi bỏ qua Chặng 0 tránh chạm nhầm nhảy Chặng 1
      openConfirmActionModal({
        modalKey: 'skip-f0',
        titleVi: 'Bỏ qua Chặng 0 Nhập môn và mở ngay Chặng 1?',
        bodyVi:
          'Toàn bộ Chặng 1 sẽ mở khóa ngay. Các bài Chặng 0 chưa làm sẽ chuyển sang trạng thái "Ôn tự do" để bạn mở lại bất cứ lúc nào.',
        confirmLabelVi: 'Xác nhận bỏ qua',
        cancelLabelVi: 'Ở lại Chặng 0',
        onConfirm: () => {
          skipFoundationStage(lang);
          void triggerBackgroundSync(`LangPath:${lang}:skipF0`);
          toastMsg = 'Đã bỏ qua Chặng 0 — Toàn bộ Chặng 1 đã mở khóa! Các bài Chặng 0 vẫn mở tự do để ôn lại.';
          render();
        },
      });
    });

    body.querySelectorAll<HTMLElement>('[data-lang-locked-msg]').forEach((b) => {
      b.addEventListener('click', () => {
        const msg = b.dataset.langLockedMsg ?? 'Hoàn thành Chặng 0 trước hoặc bấm Bỏ qua để mở khóa.';
        toastMsg = msg;
        showViewportLockedToast(msg, b);
      });
    });

    body.querySelectorAll<HTMLElement>('[data-lang-chest]').forEach((b) => {
      b.addEventListener('click', async () => {
        const uid = Number(b.dataset.langChest);
        if (!uid) return;
        // Kiểm tra tươi & chốt nhận rương nguyên tử (chống nhận trùng từ tab thứ 2 / render cũ — DT2-073 H200/H201)
        if (!tryClaimLangChest(lang, uid)) {
          toastMsg = 'Rương thưởng này đã được nhận rồi.';
          render();
          return;
        }
        activateXpBoost(15, { source: 'legendary' });
        await earnGems(25);
        void triggerBackgroundSync(`LangPath:${lang}:claimChest`);
        audioService.playSfx('coin');
        toastMsg = 'Đã mở Rương Thưởng: +25 Ngọc và kích hoạt XP Boost ×2 trong 15 phút.';
        render();
      });
    });
  };

  render();

  return () => {
    closeGuidebook();
    stopLangSpeech();
  };
}
