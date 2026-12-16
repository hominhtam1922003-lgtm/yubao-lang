import { renderLangAppShell } from '../components/LangShell';
import { renderLangFlagSvg, UI_STROKE_ICONS } from '../components/uiFlags';
import { openConfirmActionModal } from '../components/ConfirmActionModal';
import { mountWeaknessAdvisorCard } from '../components/WeaknessAdvisorCard';
import { openParentGateModal } from '../components/ParentGateModal';
import { formatEnIpaForAccent } from '../data/lang/englishIpaData';
import { getFoundationCourse } from '../data/foundationCourse';
import type { LangCode, LangUnit, LangVocabItem } from '../data/lang/langTypes';
import { audioService } from '../services/audioPlayer';
import { isGuestMode, triggerBackgroundSync } from '../services/authService';
import { openAuthModalWithComplianceGate } from '../services/childComplianceGuard';
import { withContentFallback } from '../services/contentLoader';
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
  isTopicAllowedForPreschool,
  normalizeAgeBand,
  resolveEffectiveAgeBand,
} from '../services/ageBandPolicy';
import { CURRENT_ONBOARDING_VERSION, type ActiveLanguage } from '../services/db';
import { safeSessionSetItem } from '../services/storageGuard';
import { filterLangWordsForAgeBand, isUnitAllowedForAgeBand } from '../services/ageContentGate';
import {
  adaptExplanationForAgeBand,
  adaptInstructionForAgeBand,
  renderLearnMoreDetailsHtml,
} from '../services/childCopyAdapter';
import {
  renderConceptVisualBadgeHtml,
  renderVisualCueTileHtml,
} from '../services/earlyLearnerAdapter';
import { getLangHintsPreference } from '../services/hintPreferenceStore';
import { saveLangActiveStage, tryClaimLangChest } from '../services/langProgressStore';
import { getEnglishAccent, getJapaneseFuriganaEnabled, speakLangText, stopLangSpeech } from '../services/langSpeech';
import { activateXpBoost, getXpBoostRemainingSec } from '../services/mistakeBank';
import { earnGems, ensureProgress, ensureSettings, saveSettings } from '../services/srsEngine';
import { escapeHtml } from '../utils/html';
import { renderJapaneseRubyHtml } from '../utils/japaneseFurigana';
import { findFuzzySuggestions, matchesAccentInsensitive } from '../utils/vietnameseSearch';
import {
  evaluateTopicSequenceLock,
  getPassedTestOutTopics,
  getStageUnlockStatus,
  markTopicTestOutPassed,
  showViewportLockedToast,
} from '../services/stageUnlockPolicy';
import {
  getAccessibilityPrefs,
  getSilentModeRemainingMin,
  isSilentModeActive,
  setFontScale,
  toggleSilentMode30Min,
} from '../services/accessibilityPrefs';
import { buildDailySessionPlan, renderDailyPlanCardHtml } from '../services/learnerIntentPlanner';
import { getMistakeCount } from '../services/mistakeBank';
import { switchAgeBandSafely } from '../services/parentProfileStore';

const NODE_SVG = {
  star: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
  layers: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>',
  target: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/></svg>',
  lab: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>',
  kanaBrush: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16"/><path d="M12 3v4"/><path d="M7 11c0 5 3 9 10 10"/><path d="M16 10c-2 4-5 7-11 9"/></svg>',
  story: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>',
  radio: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9"/><path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5"/><circle cx="12" cy="12" r="2"/><path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5"/><path d="M19.1 4.9C23 8.8 23 15.1 19.1 19"/></svg>',
  chest: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="8" width="18" height="12" rx="2"/><path d="M12 8v12"/><path d="M3 12h18"/><path d="M7 8a2.5 2.5 0 0 1 5 0 2.5 2.5 0 0 1 5 0"/></svg>',
  crown: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 18h20L20 7l-4.5 4.5L12 5l-3.5 6.5L4 7 2 18z"/></svg>',
  check: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
  book: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
  lock: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
  speaker: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>',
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

export function getDisplayUnitMeta(lang: LangCode, unit: LangUnit, activeBand: string): {
  title: string;
  subtitle: string;
  grammarOverride?: LangUnit['grammar'];
} {
  if (activeBand === '4-6' && lang === 'en' && unit.id === 1) {
    return {
      title: 'Chào hỏi & Làm quen',
      subtitle: 'Nghe & chạm chọn lời chào, cảm ơn và tạm biệt thân quen',
      grammarOverride: {
        title: 'Chào hỏi bạn bè mỗi ngày',
        formula: 'Hello · Good morning · Thank you · Goodbye',
        explainVi: 'Bé nghe và làm quen các lời chào vui vẻ khi gặp gỡ, cảm ơn và tạm biệt bạn bè.',
        vsVietnameseVi: 'Mỗi lời chào tiếng Anh ngắn gọn, bé chạm thẻ nghe to rồi nhắc lại theo nhịp nhé.',
        commonMistakeVi: 'Nghe kỹ âm đầu để phân biệt Hello (xin chào) và Goodbye (tạm biệt) nhé!',
        example: { target: 'Hello! Good morning!', vi: 'Xin chào! Chào buổi sáng!' },
      },
    };
  }
  if (activeBand === '4-6' && lang === 'en' && unit.id === 2) {
    return {
      title: 'Trái cây & Đồ ăn ngon',
      subtitle: 'Nghe & chạm chọn trái cây, sữa và món ăn quen thuộc',
      grammarOverride: {
        title: 'Gọi tên trái cây & đồ ăn quanh bé',
        formula: 'a / an + Tên món ăn',
        explainVi: 'Bé nghe và gọi tên các loại trái cây, nước uống và món ăn quen thuộc mỗi ngày.',
        vsVietnameseVi: 'Tiếng Anh dùng "a" hoặc "an" trước một quả hay một món ăn (an apple = một quả táo).',
        commonMistakeVi: 'Nghe kỹ âm đầu của từ để chọn đúng tranh nhé!',
        example: { target: 'An apple, please!', vi: 'Cho bé một quả táo nhé!' },
      },
    };
  }
  if (activeBand === '4-6' && lang === 'en' && unit.id === 3) {
    return {
      title: 'Gia đình & Ngôi nhà của bé',
      subtitle: 'Nghe & chạm chọn người thân, thú cưng và đồ dùng trong nhà',
      grammarOverride: {
        title: 'Gọi tên người thân & đồ vật quanh bé',
        formula: 'My + Người thân / Đồ vật',
        explainVi: 'Bé nghe và nhận biết bố, mẹ, anh chị em cùng các con vật, đồ vật thân quen trong nhà.',
        vsVietnameseVi: 'Tiếng Anh dùng "my" trước tên người thân hoặc đồ vật để nói "của bé" (my mom = mẹ của bé).',
        commonMistakeVi: 'Nghe kỹ từng tranh để phân biệt mom (mẹ), dad (bố), cat (mèo), dog (chó) nhé!',
        example: { target: 'This is my mom.', vi: 'Đây là mẹ của bé.' },
      },
    };
  }
  if (activeBand === '4-6' && lang === 'en' && unit.id === 4) {
    return {
      title: 'Số đếm & Màu sắc vui',
      subtitle: 'Nghe & chạm chọn số 1–10 và các màu sắc quanh bé',
      grammarOverride: {
        title: 'Đếm số 1–10 & gọi tên màu sắc',
        formula: 'Số đếm + Màu sắc + Đồ vật',
        explainVi: 'Bé đếm từ 1 đến 10 và gọi tên các màu sắc rực rỡ quanh mình.',
        vsVietnameseVi: 'Tiếng Anh đặt màu sắc trước tên đồ vật: red apple (quả táo đỏ), blue ball (quả bóng xanh).',
        commonMistakeVi: 'Đọc chậm từng con số và ghép đúng màu sắc trên hình nhé!',
        example: { target: 'Two red apples.', vi: 'Hai quả táo đỏ.' },
      },
    };
  }
  if (activeBand === '4-6' && lang === 'ja' && unit.id === 1) {
    return {
      title: 'Chào hỏi & Làm quen',
      subtitle: 'Nghe & chạm chọn lời chào lễ phép, cảm ơn và giới thiệu thân quen',
      grammarOverride: {
        title: 'Chào hỏi lễ phép mỗi ngày',
        formula: 'おはよう · こんにちは · ありがとう',
        explainVi: 'Bé nghe các lời chào buổi sáng, buổi trưa, lời cảm ơn và tạm biệt trong tiếng Nhật.',
        vsVietnameseVi: 'Mỗi tiếng Nhật đọc đều nhịp và rõ âm, bé chạm thẻ nghe chậm rồi nói theo nhé.',
        commonMistakeVi: 'Phân biệt おはよう (chào buổi sáng) và こんにちは (xin chào ban ngày) nhé!',
        example: { target: 'こんにちは！', reading: 'こんにちは！', vi: 'Xin chào!' },
      },
    };
  }
  if (activeBand === '4-6' && lang === 'ja' && unit.id === 2) {
    return {
      title: 'Trái cây & Đồ ăn ngon',
      subtitle: 'Nghe & chạm chọn trái cây, sữa và món ăn quen thuộc',
      grammarOverride: {
        title: 'Nói món trái cây & đồ ăn bé thích',
        formula: 'Tên món + が すき です (ga suki desu)',
        explainVi: 'Bé nghe tên trái cây, sữa và món ăn quen thuộc rồi chạm hình tương ứng.',
        vsVietnameseVi: 'Trong tiếng Nhật, tên món ăn đứng trước từ "thích" (すき).',
        commonMistakeVi: 'Nghe kỹ từng âm tiết đều nhau để phân biệt tên các loại quả nhé!',
        example: { target: 'りんご が すき です。', reading: 'りんご が すき です。', vi: 'Bé thích quả táo.' },
      },
    };
  }
  if (activeBand === '4-6' && lang === 'ja' && unit.id === 3) {
    return {
      title: 'Số đếm & Đồ vật quanh bé',
      subtitle: 'Đếm số 1–10 và nhận biết đồ vật thân quen quanh bé',
      grammarOverride: {
        title: 'Đếm số 1–10 quanh bé',
        formula: 'いち (1) · に (2) · さん (3) · し (4) · ご (5)',
        explainVi: 'Bé tập nghe và đếm các số quen thuộc từ 1 đến 10 cùng đồ vật quanh mình.',
        vsVietnameseVi: 'Mỗi con số tiếng Nhật có âm ngắn gọn, đọc rõ từng nhịp một.',
        commonMistakeVi: 'Nghe chậm để phân biệt いち (1), に (2), さん (3) nhé!',
        example: { target: 'いち、に、さん！', reading: 'いち、に、さん！', vi: 'Một, hai, ba!' },
      },
    };
  }
  return { title: unit.title, subtitle: unit.subtitle };
}

export async function renderLangPathScreen(root: HTMLElement, lang: LangCode): Promise<() => void> {
  const [progress, settings, course] = await Promise.all([ensureProgress(), ensureSettings(), loadLangCourse(lang)]);
  const initLp = loadLangProgress(lang);
  const activeBand = resolveEffectiveAgeBand(settings);
  const bandPolicy = getAgeBandPolicy(activeBand);
  const sessionLimitMin = getEffectiveSessionLimitMinutes(settings);
  // Wave 15 (#8 & #19): Kẹp activeStage hợp lệ TRƯỚC khi nạp loadLangStageWords để tổng số từ mầm non Anh (17↔78) và tab Nhật không bao giờ lệch theo trạng thái cũ!
  const initStageUnlock = getStageUnlockStatus(lang, settings, progress);
  const langStageSessionKey = `yubao-lang-active-stage-v1:${lang}`;
  let sessionStage = 0;
  try {
    sessionStage = Number(typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(langStageSessionKey) : 0) || 0;
  } catch {
    sessionStage = 0;
  }
  const savedLangStage =
    sessionStage >= 1 && sessionStage <= 4
      ? (sessionStage as 1 | 2 | 3 | 4)
      : initLp.lastActiveStage ?? initLp.placedStage;
  let activeStage: 1 | 2 | 3 | 4 =
    activeBand === '4-6'
      ? 1
      : savedLangStage === 2 || savedLangStage === 3 || savedLangStage === 4
        ? savedLangStage
        : 1;
  if (!initStageUnlock.isStageUnlocked(activeStage)) {
    activeStage = initStageUnlock.maxUnlockedStage;
  }
  const hasAllowedUnitInStage = (stId: 1 | 2 | 3 | 4) =>
    course.units.some((u) => u.stage === stId && isUnitAllowedForAgeBand(lang, stId, u.id, activeBand));
  if (!hasAllowedUnitInStage(activeStage)) {
    activeStage =
      (([1, 2, 3, 4] as const).find((s) => initStageUnlock.isStageUnlocked(s) && hasAllowedUnitInStage(s)) ?? 1) as 1 | 2 | 3 | 4;
  }
  let stageExtraWords: LangVocabItem[] = filterLangWordsForAgeBand(await loadLangStageWords(lang, activeStage), activeBand);
  let toastMsg = '';
  let searchQuery = '';
  let filtersOpen = false;
  let openPopoverKey: string | null = null;
  let popoverStepChoice = new Map<string, number>();
  let guidebookEl: HTMLElement | null = null;
  let cleanupAdvisorCard: (() => void) | null = null;
  let stageSwitchSeq = 0;
  let disposed = false;

  let guidebookEscHandler: ((e: KeyboardEvent) => void) | null = null;
  const closeGuidebook = () => {
    if (guidebookEscHandler) {
      document.removeEventListener('keydown', guidebookEscHandler);
      guidebookEscHandler = null;
    }
    guidebookEl?.remove();
    guidebookEl = null;
  };

  const openGuidebook = (unit: LangUnit, isUnitLocked = false, displayUnitSeq?: number) => {
    closeGuidebook();
    const displayMeta = getDisplayUnitMeta(lang, unit, activeBand);
    const seqLabel = displayUnitSeq ?? unit.id;
    const enAccent = getEnglishAccent();
    if (isUnitLocked) {
      const modal = document.createElement('div');
      modal.className = 'yw-guidebook-modal';
      modal.innerHTML = `
        <div class="yw-guidebook-card" data-gb-locked-preview style="max-width:480px;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:14px;">
            <div>
              <div style="font-size:12px;font-weight:800;color:${course.accentText};text-transform:uppercase;">Sổ tay đang khoá theo tiến độ</div>
              <h2 style="margin:4px 0 0;font-size:20px;color:var(--ac-ink);">${escapeHtml(displayMeta.title)}</h2>
              <div style="font-size:13.5px;color:var(--ac-muted);margin-top:2px;">${escapeHtml(displayMeta.subtitle)}</div>
            </div>
            <button type="button" class="btn btn-sm btn-soft" data-gb-close>Đóng</button>
          </div>
          <div style="padding:12px 14px;border-radius:12px;background:var(--ac-gold-soft);border:1.5px solid var(--ac-gold);color:var(--ac-ink);font-size:13.5px;line-height:1.55;display:flex;align-items:flex-start;gap:9px;">
            <span style="color:var(--ac-gold-deep);flex:none;margin-top:2px;">${NODE_SVG.lock}</span>
            <span>Từ vựng và nghĩa chi tiết của chủ đề này sẽ mở sau khi bạn hoàn thành Chặng 0 (hoặc bấm Bỏ qua Chặng 0) để không làm lộ đáp án trước khi học.</span>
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
    const g = displayMeta.grammarOverride ?? unit.grammar;
    const allUnitWords = filterLangWordsForAgeBand(mergeUnitWords(unit, stageExtraWords), activeBand);
    const DISCOURSE_CONNECTOR_WORDS = new Set([
      'nevertheless', 'furthermore', 'meanwhile', 'however', 'moreover', 'therefore',
      'consequently', 'nonetheless', 'additionally', 'otherwise', 'instead', 'although',
    ]);
    const isConnectorWord = (w: LangVocabItem) =>
      lang === 'en' && DISCOURSE_CONNECTOR_WORDS.has(w.text.trim().toLowerCase());
    const topicCoreWords = allUnitWords.filter((w) => !isConnectorWord(w));
    const connectorWords = allUnitWords.filter((w) => isConnectorWord(w));
    let showAllWords = false;
    const modal = document.createElement('div');
    modal.className = 'yw-guidebook-modal';
    const showJaFuri = lang !== 'ja' || getJapaneseFuriganaEnabled();
    const showHints = getLangHintsPreference(lang);
    const renderWordCardsHtml = (list: LangVocabItem[]) =>
      list
        .map((w) => {
          const displayPhonetic = lang === 'en' ? formatEnIpaForAccent(w.phonetic, enAccent, w.text) : w.phonetic;
          const visualHtml =
            activeBand === '4-6'
              ? renderVisualCueTileHtml(w.meaningVi, w.text, 46)
              : renderConceptVisualBadgeHtml(w.meaningVi, w.text, 38, w.pos ?? '');
          return `
              <button type="button" class="yw-match-card" data-gb-speak="${escapeHtml(w.text)}" data-gb-phonetic="${escapeHtml(showHints ? displayPhonetic : '')}" data-gb-vi="${escapeHtml(w.meaningVi)}" aria-pressed="false" style="min-height:84px;padding:10px 12px;text-align:left;align-items:flex-start;">
                <div style="display:flex;align-items:center;gap:10px;width:100%;">
                  ${visualHtml}
                  <div style="display:flex;flex-direction:column;min-width:0;flex:1;">
                    <span lang="${lang === 'ja' ? 'ja' : 'en'}" class="${lang === 'ja' ? 'ja-text' : ''}" style="font-size:16.5px;font-weight:800;color:var(--ac-ink);line-height:1.45;word-break:normal;overflow-wrap:normal;">${lang === 'ja' && showJaFuri && w.reading ? renderJapaneseRubyHtml(w.text, w.reading) : escapeHtml(w.text)}</span>
                    ${showHints ? `<span class="${lang === 'en' ? 'ipa-text' : 'romaji-text'}" style="font-size:12px;color:var(--ac-muted);font-weight:600;">${escapeHtml(displayPhonetic)}${w.hanViet ? ` · Hán–Việt: ${escapeHtml(w.hanViet)}` : ''}</span>` : ''}
                  </div>
                  <span data-card-speaker aria-hidden="true" style="width:26px;height:26px;border-radius:8px;flex-shrink:0;display:inline-flex;align-items:center;justify-content:center;background:var(--ac-brand-soft);color:${course.accentText};">${NODE_SVG.speaker}</span>
                </div>
                <span style="font-size:13px;color:var(--ac-ink-2);font-weight:600;margin-top:4px;">${escapeHtml(w.meaningVi)}</span>
              </button>
            `;
        })
        .join('');
    const renderModal = () => {
      const displayWords = showAllWords ? topicCoreWords : topicCoreWords.slice(0, 18);
      modal.innerHTML = `
      <div class="yw-guidebook-card">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:18px;padding-bottom:14px;border-bottom:1.5px solid var(--ac-border);">
          <div>
            <div style="font-size:12px;font-weight:800;color:${course.accentText};text-transform:uppercase;letter-spacing:0.05em;margin-bottom:4px;">Sổ tay Chủ đề ${seqLabel} · ${escapeHtml(unit.levelBadge)}</div>
            <h2 style="margin:0;font-size:22px;color:var(--ac-ink);">${escapeHtml(displayMeta.title)}</h2>
            <div style="font-size:14px;color:var(--ac-muted);margin-top:2px;">${escapeHtml(displayMeta.subtitle)}</div>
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
            <div lang="${lang === 'ja' ? 'ja' : 'en'}" class="${lang === 'ja' ? 'ja-text' : ''}" style="font-size:19px;font-weight:800;color:var(--ac-ink);margin:2px 0;line-height:1.8;">${lang === 'ja' && showJaFuri && g.example.reading ? renderJapaneseRubyHtml(g.example.target, g.example.reading) : escapeHtml(g.example.target)}</div>
            <div style="font-size:13.5px;color:var(--ac-muted);">${escapeHtml(g.example.vi)}</div>
          </div>
        </div>`;
        })()}

        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;flex-wrap:wrap;">
          <h3 style="margin:0;font-size:16px;color:var(--ac-ink);">Kho từ vựng Chủ đề (${allUnitWords.length} từ — chạm để nghe)</h3>
          ${
            topicCoreWords.length > 18
              ? `<button type="button" class="btn btn-sm btn-soft" data-gb-toggle>${showAllWords ? 'Thu gọn 18 từ đầu' : `Xem đủ ${topicCoreWords.length} từ chủ đề`}</button>`
              : ''
          }
        </div>
        <div data-vocab-status role="status" style="display:none;margin-bottom:10px;padding:8px 12px;border-radius:11px;background:var(--ac-brand-soft);border:1px solid var(--ac-brand);color:var(--ac-brand-text);font-size:13px;font-weight:700;"></div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(215px,1fr));gap:10px;margin-bottom:${connectorWords.length > 0 ? '14px' : '20px'};">
          ${renderWordCardsHtml(displayWords)}
        </div>
        ${
          connectorWords.length > 0
            ? `<div data-gb-connectors style="margin-bottom:20px;padding:12px 14px;border-radius:14px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);">
                 <div style="font-size:13.5px;font-weight:800;color:var(--ac-ink);margin-bottom:8px;">Từ nối & chuyển ý ôn kèm (${connectorWords.length} từ — tách riêng khỏi từ vựng chủ đề)</div>
                 <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(215px,1fr));gap:10px;">
                   ${renderWordCardsHtml(connectorWords)}
                 </div>
               </div>`
            : ''
        }

        <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;">
          <a href="#/${lang}/lesson/${unit.id}/1" class="btn btn-comm" style="background:${course.accentColor};border-color:${course.accentColor};border-bottom-color:${course.accentDeep};">Bắt đầu học →</a>
          ${activeBand === '4-6' ? '' : `<a href="#/${lang}/legendary/${unit.id}" class="btn btn-write">Thử Huyền Thoại</a>`}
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
            gbStatus.textContent = `Đang nghe: ${txt}${ph ? ` (${ph})` : ''}${vi ? ` — ${vi}` : ''}`;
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
  let isComposingSearch = false;
  const eligibleLangChestUnitIds = new Set<number>();

  const render = () => {
    const lp = loadLangProgress(lang);
    const doneSet = new Set(lp.completedSteps);
    const legSet = new Set(lp.legendaryUnits);
    const stageUnlock = getStageUnlockStatus(lang, settings, progress);
    // Wave 14 (GỐC 5): Kẹp activeStage TRƯỚC khi lọc stageUnits/stageAllWords để tab đang chọn luôn khớp 100% nội dung bên dưới!
    if (activeBand === '4-6') activeStage = 1;
    if (!stageUnlock.isStageUnlocked(activeStage)) {
      activeStage = stageUnlock.maxUnlockedStage;
    }
    eligibleLangChestUnitIds.clear();
    const enAccent = getEnglishAccent();
    const stageUnits = course.units.filter(
      (u) =>
        u.stage === activeStage &&
        isUnitAllowedForAgeBand(lang, activeStage, u.id, activeBand) &&
        filterLangWordsForAgeBand(mergeUnitWords(u, stageExtraWords), activeBand).length > 0,
    );
    // Wave 15 (#19): Khử trùng ID để tổng số từ trên tiêu đề, thẻ chủ đề và ô tra nhanh dùng đúng 1 nguồn duy nhất
    const stageWordMap = new Map<string, LangVocabItem>();
    for (const u of stageUnits) {
      for (const w of filterLangWordsForAgeBand(mergeUnitWords(u, stageExtraWords), activeBand)) {
        if (!stageWordMap.has(w.id)) stageWordMap.set(w.id, w);
      }
    }
    const stageAllWords = Array.from(stageWordMap.values());
    const totalStageWords = stageAllWords.length;
    const f0Course = getFoundationCourse(lang);
    const langPlacedLevel = (lp.placedStage ?? 1) >= 2 ? 3 : 1;
    const f0Gate = getFoundationGateState(lang, langPlacedLevel);
    const f0DoneSet = new Set(getCompletedFoundationNumbers(lang));
    const f0Pct = Math.round((f0Gate.doneCount / Math.max(1, f0Gate.totalCount)) * 100);
    let assignedCurrent = activeBand !== '4-6' && activeStage === 1 && !f0Gate.mainPathUnlocked;

    const f0SectionHtml =
      activeStage === 1 && activeBand !== '4-6'
        ? `
          <section class="yw-path-unit" data-lang-stage0>
            <div class="yw-path-unit-header is-hero-f0" style="background:linear-gradient(135deg,#0E7C66,#095C4C);border-bottom-color:#074C3F;">
              <div style="flex:1;min-width:220px;">
                <div style="font-size:12px;font-weight:800;opacity:0.94;letter-spacing:0.05em;text-transform:uppercase;">
                  Chặng 0 · Nền tảng · ${f0Gate.doneCount}/${f0Gate.totalCount} bài ${f0Gate.allDone ? '· Hoàn thành' : f0Gate.skipped ? '· Mở tự do để ôn lại' : ''}
                </div>
                <h2 style="margin:3px 0 3px;font-size:21px;font-weight:800;color:#FFFFFF;">${escapeHtml(f0Course.stageTitleVi)}</h2>
                <div style="font-size:13.5px;opacity:0.92;">${escapeHtml(f0Course.stageSubtitleVi)}</div>
                <div style="margin-top:10px;height:7px;max-width:240px;border-radius:999px;background:var(--ac-bg-soft,#E2E8F0);overflow:hidden;">
                  <div data-f0-progress-bar data-f0-pct="${f0Pct}" style="height:100%;width:${f0Pct}%;background:var(--ac-brand,#0F766E);border-radius:999px;"></div>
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

            <div class="yb-milestone-grid is-cols-2">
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
                      ${renderMilestoneRing(isDone ? 1 : isCurrentF0 ? 0.25 : 0.06, isUnlocked ? 'var(--ac-brand)' : '#94A3B8')}
                      <div class="yb-milestone-icon">${glyph}</div>
                    </div>
                    <div style="flex:1;min-width:0;">
                      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                        <span style="font-size:15px;font-weight:800;color:var(--ac-ink);">Bài 0.${fl.lessonNum} · ${escapeHtml(fl.shortLabelVi)}</span>
                        ${badgeText ? `<span class="yw-room-pill ${isCurrentF0 ? 'is-active-badge' : ''}" style="padding:1px 7px;font-size:10px;${!isUnlocked ? 'background:var(--ac-bg-soft);color:var(--ac-muted);border-color:var(--ac-border);' : ''}">${escapeHtml(badgeText)}</span>` : ''}
                      </div>
                      <div style="font-size:12.5px;color:var(--ac-muted);font-weight:600;margin-top:2px;">${escapeHtml(fl.subtitleVi)}</div>
                    </div>
                    <span class="yb-milestone-arrow">${isUnlocked ? UI_STROKE_ICONS.chevronRight : ''}</span>
                  `;
                  return isUnlocked
                    ? `<a href="${escapeHtml(getFoundationRoute(lang, fl.lessonNum))}" class="yb-milestone-card ${stateCls}">${inner}</a>`
                    : `<button type="button" class="yb-milestone-card is-locked" data-lang-locked-msg="Hoàn thành Bài 0.${fl.lessonNum - 1} trước (hoặc bấm Bỏ qua Chặng 0 ở trên) để mở Bài 0.${fl.lessonNum}." style="text-align:left;">${inner}</button>`;
                })
                .join('')}
            </div>
          </section>
        `
        : '';

    // Hệ thiết kế 1 màu nhấn duy nhất #0E7C66 cho cả Anh & Nhật (sáng & tối đều rõ nét, không chữ đỏ trên nền tối)
    const unitBannerBg =
      activeStage === 1
        ? '#0E7C66'
        : activeStage === 2
          ? '#0B6B58'
          : activeStage === 3
            ? '#0A5E4E'
            : '#084F42';

    const unitBannerLip =
      activeStage === 1
        ? '#095C4C'
        : activeStage === 2
          ? '#074C3F'
          : activeStage === 3
            ? '#064236'
            : '#05362D';

    body.innerHTML = `
      <div class="ac-path-controls">
        <div class="ac-stage-bar" role="tablist" aria-label="Chọn Chặng học">
          ${course.stages
            .filter((st) => activeBand !== '4-6' || st.id === 1)
            .map((st) => {
              const stNum = st.id as 1 | 2 | 3 | 4;
              const unlocked = stageUnlock.isStageUnlocked(stNum);
              return `
              <button type="button" role="tab" aria-selected="${st.id === activeStage}" aria-disabled="${!unlocked}" ${!unlocked ? 'data-stage-locked="1"' : ''} class="ac-stage-tab ${st.id === activeStage ? 'is-active' : ''}" data-lang-stage="${st.id}" style="${!unlocked ? 'opacity:0.65;' : ''}">
                <span>${escapeHtml(st.shortLabel)}</span>${!unlocked ? UI_STROKE_ICONS.lock : ''}
              </button>
            `;
            })
            .join('')}
          ${
            activeBand === '12+' || activeBand === 'adult'
              ? `<a href="#/exam-hall/${lang}/1" class="ac-stage-tab is-pro-link is-exam-accent"><span>Phòng Thi Thực Tế</span></a>
                 <a href="#/${lang}/songs" class="ac-stage-tab is-pro-link"><span>SingLab 60fps</span></a>`
              : ''
          }
        </div>

        <div class="ac-path-toolbar">
          <div class="ac-search-wrap">
            <span class="ac-search-icon" aria-hidden="true">${UI_STROKE_ICONS.search}</span>
            <input type="search" data-lang-search class="ac-search-input" value="${escapeHtml(searchQuery)}" placeholder="Tra nhanh Chặng ${activeStage}: ${lang === 'en' ? 'từ Anh, IPA, nghĩa…' : 'Kanji, Kana, Romaji, nghĩa…'}" />
          </div>
          ${
            activeBand === '4-6'
              ? ''
              : `<a href="#/${lang}/${lang === 'en' ? 'phonics' : 'kana'}" class="btn btn-sm btn-soft yb-nowrap">
            ${lang === 'en' ? 'Phòng 44 âm IPA →' : 'Bảng Kana →'}
          </a>`
          }
          ${
            activeBand !== '4-6'
              ? (() => {
                  const silentOn = isSilentModeActive();
                  const remMin = silentOn ? getSilentModeRemainingMin() : 0;
                  return `<button type="button" class="yc-silent-pill ${silentOn ? 'is-active' : ''}" data-toggle-silent-30m aria-pressed="${silentOn ? 'true' : 'false'}" title="Tắt câu nghe loa to & nói micro trong 30 phút (văn phòng / xe buýt / đêm khuya)">
                    <span>${silentOn ? `Im lặng · ${remMin}p` : 'Im lặng 30p'}</span>
                  </button>`;
                })()
              : ''
          }
          <button type="button" class="btn btn-sm btn-soft ac-filter-toggle-btn" data-path-filters-toggle aria-expanded="${filtersOpen ? 'true' : 'false'}">
            ${UI_STROKE_ICONS.sliders}
            <span>${escapeHtml(bandPolicy.shortLabelVi)} · ${activeBand === 'adult' ? `${settings.dailyGoalMinutes || sessionLimitMin}p/ngày` : `${sessionLimitMin}p`}</span>
            <span class="ac-rail-chevron">${UI_STROKE_ICONS.chevronDown}</span>
          </button>
        </div>

        <div class="ac-path-filters-panel ${filtersOpen ? '' : 'is-collapsed'}" data-path-filters-panel>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
            <div class="ac-segment" role="tablist" aria-label="Đổi ngôn ngữ học" data-path-lang-switcher>
              <button type="button" role="tab" aria-selected="false" class="ac-segment-btn" data-path-switch-lang="zh">${renderLangFlagSvg('zh')}<span>Hoa</span></button>
              <button type="button" role="tab" aria-selected="${lang === 'en'}" class="ac-segment-btn ${lang === 'en' ? 'is-active' : ''}" data-path-switch-lang="en">${renderLangFlagSvg('en')}<span>Anh</span></button>
              <button type="button" role="tab" aria-selected="${lang === 'ja'}" class="ac-segment-btn ${lang === 'ja' ? 'is-active' : ''}" data-path-switch-lang="ja">${renderLangFlagSvg('ja')}<span>Nhật</span></button>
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

          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
            <h1 style="margin:0;font-size:17px;font-weight:800;color:var(--ac-ink);">${escapeHtml(course.schoolNameVi)}</h1>
            <div style="font-size:12.5px;color:var(--ac-muted);font-weight:700;" data-path-band-meta>${escapeHtml(bandPolicy.shortLabelVi)} · Phiên ${sessionLimitMin}p · ${stageUnits.length} chủ đề · ${totalStageWords} từ & câu giao tiếp</div>
          </div>

          ${(() => {
            const placedSt = lp.placedStage ?? 1;
            // Cụm J (62) + Lỗi 131 + Wave 14 (GỐC 1 & 6): Banner theo đúng placedStage EN/JA (không dùng startingLevel ZH) và sạch nhãn FSRS
            const lvName =
              activeBand === '4-6'
                ? 'Mầm non (2–3 từ/bài · Nghe & chạm hình)'
                : activeStage >= 3
                  ? `Chặng ${activeStage} (5–6 từ/bài · Nâng cao dần theo tiến độ)`
                  : activeStage === 2
                    ? 'Chặng 2 · Cơ bản (5–6 từ/bài · Bật gợi ý)'
                    : placedSt <= 1
                      ? 'Nhập môn (5–6 từ/bài · Bật gợi ý)'
                      : 'Cơ bản (5–6 từ/bài · Bật gợi ý)';
            const reasonMeta: Record<string, { label: string; cta: string; href: string }> = {
              hsk_full: { label: lang === 'en' ? 'Lộ trình toàn diện 4 kỹ năng từ cơ bản đến chuyên sâu' : 'Lộ trình toàn diện 4 kỹ năng từ cơ bản đến chuyên sâu', cta: 'Kiểm tra →', href: `#/${lang}/mock-test` },
              work_business: { label: 'Ưu tiên giao tiếp công sở & kinh doanh', cta: 'Kiểm tra →', href: `#/${lang}/mock-test` },
              travel_crash: { label: 'Cấp tốc 14 ngày · Ưu tiên nghe nói tình huống', cta: 'Radio →', href: `#/${lang}/radio` },
              daily_life: { label: 'Giao tiếp đời sống · Truyện & SingLab', cta: 'Học qua nhạc →', href: '#/songs' },
              study_abroad: { label: 'Du học & học thuật · Đọc & viết chuẩn', cta: 'Kiểm tra →', href: `#/${lang}/mock-test` },
              career: { label: 'Ưu tiên giao tiếp công sở', cta: 'Kiểm tra →', href: `#/${lang}/mock-test` },
              exam: { label: 'Ôn đều 4 kỹ năng', cta: 'Kiểm tra →', href: `#/${lang}/mock-test` },
              travel: { label: 'Ưu tiên nghe nói tình huống', cta: 'Radio →', href: `#/${lang}/radio` },
              culture: { label: 'Ưu tiên đọc hiểu', cta: 'Truyện →', href: `#/${lang}/stories` },
              brain: { label: 'Ôn tập nhẹ nhàng mỗi ngày', cta: 'Ôn tập →', href: '#/review' },
            };
            const goalKey = settings.learningGoal ?? settings.reason ?? 'brain';
            const r = activeBand === '4-6'
              ? { label: 'Học qua hình ảnh và âm thanh mỗi ngày', cta: 'Truyện tranh →', href: `#/${lang}/stories` }
              : (reasonMeta[goalKey] ?? reasonMeta.brain);
            const a11yLarge = getAccessibilityPrefs().fontScale === 'large';
            return `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:9px 12px;border-radius:12px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);font-size:12.5px;">
              <div><strong style="color:var(--ac-brand-text);">${escapeHtml(adaptInstructionForAgeBand(lvName, activeBand))}</strong> <span style="color:var(--ac-muted);">· ${escapeHtml(adaptInstructionForAgeBand(r.label, activeBand))}</span></div>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                ${
                  activeBand !== '4-6'
                    ? `<button type="button" class="btn btn-sm ${a11yLarge ? 'btn-comm' : 'btn-soft'}" data-toggle-large-font aria-pressed="${a11yLarge ? 'true' : 'false'}" style="padding:4px 10px;font-size:11.5px;min-height:28px;">${a11yLarge ? 'Chữ lớn 55+: BẬT' : 'Chữ lớn 55+'}</button>`
                    : ''
                }
                <a href="${r.href}" style="font-weight:800;color:var(--ac-brand-text);text-decoration:none;white-space:nowrap;">${escapeHtml(r.cta)}</a>
              </div>
            </div>`;
          })()}
        </div>

        <div data-lang-search-results></div>
      </div>

      ${
        toastMsg
          ? `<div style="padding:11px 15px;border-radius:14px;background:var(--ac-brand-soft);border:1.5px solid var(--ac-brand);color:var(--ac-brand-text);font-weight:700;font-size:13.5px;margin-bottom:16px;">${escapeHtml(toastMsg)}</div>`
          : ''
      }

      ${(() => {
        const needsF0 = activeBand !== '4-6' && activeStage === 1 && !f0Gate.mainPathUnlocked;
        const f0Next = f0Gate.nextLessonNum ?? 1;
        let nextTitle =
          lang === 'en'
            ? `Chặng 0 · Bài 0.${f0Next} Làm quen 44 âm IPA`
            : `Chặng 0 · Bài 0.${f0Next} Làm quen bảng Kana`;
        let nextSub =
          lang === 'en'
            ? 'Nắm âm cốt lõi trước khi bước vào Chặng 1 Tiếng Anh.'
            : 'Nắm chữ mềm Hiragana nền tảng trước khi bước vào Chặng 1 Tiếng Nhật.';
        let nextHref = getFoundationRoute(lang, f0Next);
        const hasAnyProgress = doneSet.size > 0 || legSet.size > 0;
        if (!needsF0) {
          let foundNext = false;
          for (const u of stageUnits) {
            const fu = { ...u, words: filterLangWordsForAgeBand(u.words, activeBand) };
            const uMicros = buildLangMicroLessons(fu, stageExtraWords, lang, { ageBand: activeBand });
            const nextStep = uMicros.find((m) => !doneSet.has(`u${u.id}:s${m.stepIndex}`));
            if (nextStep) {
              const dm = getDisplayUnitMeta(lang, u, activeBand);
              nextTitle = `Chủ đề ${u.id}: ${dm.title} · Phần ${nextStep.stepIndex}/${uMicros.length}`;
              nextSub = hasAnyProgress
                ? `Tiếp tục ngay tại ${nextStep.groupTitleVi} (${nextStep.words.length} từ trọng tâm).`
                : `Điểm bắt đầu phù hợp trình độ bạn đã chọn (${nextStep.words.length} từ đầu tiên).`;
              nextHref = `#/${lang}/lesson/${u.id}/${nextStep.stepIndex}`;
              foundNext = true;
              break;
            }
          }
          if (!foundNext) {
            const firstUnit = stageUnits[0];
            if (activeBand === '4-6') {
              const dm = firstUnit ? getDisplayUnitMeta(lang, firstUnit, activeBand) : null;
              nextTitle = firstUnit && dm ? `Ôn vui Chủ đề ${firstUnit.id}: ${dm.title}` : 'Ôn tập nghe - chạm vui';
              nextSub = 'Bé đã hoàn thành các bài của chặng này — có thể chơi lại bài vui ngay.';
              nextHref = firstUnit ? `#/${lang}/lesson/${firstUnit.id}/1` : `#/${lang}/path`;
            } else {
              nextTitle = `Bạn đã hoàn thành Chặng ${activeStage}!`;
              nextSub = 'Hãy ôn thẻ SRS đến hạn hoặc làm bài kiểm tra tổng hợp để củng cố kiến thức.';
              nextHref = '#/review';
            }
          }
        }
        const guestBanner =
          isGuestMode() && hasAnyProgress && activeBand !== '4-6'
            ? `<div data-path-guest-warning class="yc-guest-strip">
                <span>Đang học chế độ Khách — đăng nhập để đồng bộ tiến độ giữa Điện thoại, iPad &amp; PC.</span>
                <button type="button" class="btn btn-sm btn-soft" data-path-guest-login style="white-space:nowrap;border-color:var(--ac-brand);color:var(--ac-brand-text);padding:4px 12px;min-height:30px;">Đăng nhập</button>
              </div>`
            : '';
        const dailyPlanHtml =
          activeBand !== '4-6'
            ? renderDailyPlanCardHtml(
                buildDailySessionPlan({
                  lang,
                  dailyGoalMinutes: settings.dailyGoalMinutes ?? 10,
                  learningGoal: settings.learningGoal,
                  reason: settings.reason,
                  dueCardsCount: 0,
                  mistakeCount: getMistakeCount(),
                  nextLessonTitle: nextTitle,
                  nextLessonHref: nextHref,
                  isSilentMode: isSilentModeActive(),
                  isPreschool: false,
                }),
              )
            : '';
        return `<section class="clay-card yc-hero-card" data-path-next-action-card>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;">
            <div style="flex:1;min-width:210px;">
              <div style="font-size:11.5px;font-weight:800;color:var(--ac-brand-text);text-transform:uppercase;letter-spacing:0.04em;">${hasAnyProgress ? 'Tiếp tục lộ trình' : 'Bắt đầu ngay'}</div>
              <div style="font-size:16.5px;font-weight:800;color:var(--ac-ink);margin-top:2px;">${escapeHtml(nextTitle)}</div>
              <div style="font-size:12.5px;color:var(--ac-muted);margin-top:2px;">${escapeHtml(nextSub)}</div>
            </div>
            <a href="${escapeHtml(nextHref)}" class="btn btn-comm" data-path-resume-cta style="padding:10px 20px;font-size:14px;">${hasAnyProgress ? 'Tiếp tục học →' : 'Bắt đầu học →'}</a>
          </div>
          ${guestBanner}
        </section>${dailyPlanHtml}`;
      })()}

      <div>
        ${f0SectionHtml}
        ${stageUnits
          .map((u, unitIdx) => {
            const mergedWords = filterLangWordsForAgeBand(mergeUnitWords(u, stageExtraWords), activeBand);
            if (mergedWords.length === 0) return '';
            const filteredUnit = { ...u, words: filterLangWordsForAgeBand(u.words, activeBand) };
            const micros = buildLangMicroLessons(filteredUnit, stageExtraWords, lang, { ageBand: activeBand });
            const displayMeta = getDisplayUnitMeta(lang, u, activeBand);
            const displayUnitTitle = displayMeta.title;
            const displayUnitSub = displayMeta.subtitle;
            const displayUnitSeq = activeBand === '4-6' || activeBand === '7-11' ? unitIdx + 1 : u.id;
            const groups = groupLangMicroLessons(micros);

            const lessonNodes = groups.map((grp, grpIdx) => {
              const gDone = grp.lessons.filter((m) => doneSet.has(`u${u.id}:s${m.stepIndex}`)).length;
              const gNext = grp.lessons.find((m) => !doneSet.has(`u${u.id}:s${m.stepIndex}`)) ?? grp.lessons[0];
              const gAllDone = gDone >= grp.lessons.length;
              const gWordsCount = grp.lessons.reduce((s, m) => s + m.words.length, 0);
              const firstStep = grp.lessons[0]?.stepIndex ?? 1;
              const lastStep = grp.lessons[grp.lessons.length - 1]?.stepIndex ?? firstStep;
              const grpIcon = grpIdx === 0 ? NODE_SVG.star : grpIdx === 1 ? NODE_SVG.layers : NODE_SVG.target;
              return {
                key: `u${u.id}:grp:${grp.key}`,
                iconSvg: grpIcon,
                label: grp.key === 'expand' ? `${grp.titleVi} (Tùy chọn)` : grp.titleVi,
                // Lỗi 145: Thống nhất mẫu số tổng phần của chủ đề (`Phần A–B / tổng N phần`) giữa Lộ trình và màn hoàn thành
                sub: gAllDone
                  ? `Xong Phần ${firstStep}–${lastStep}/${micros.length} (${gWordsCount} từ)`
                  : grp.key === 'expand'
                    ? `Nâng cao tùy chọn · Phần ${firstStep}–${lastStep}/${micros.length} (${gDone}/${grp.lessons.length})`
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
                      iconSvg: lang === 'en' ? NODE_SVG.lab : NODE_SVG.kanaBrush,
                      label: lang === 'en' ? 'Phát âm IPA' : 'Kana & Kanji',
                      sub: lang === 'en' ? 'Luyện 44 âm chuẩn' : 'Bảng chữ & 100 Kanji',
                      href: `#/${lang}/${lang === 'en' ? 'phonics' : 'kanji'}`,
                      done: doneSet.has(`u${u.id}:lab`),
                      isPrimary: true,
                    },
                  ]),
              ...(activeBand !== '4-6' || isTopicAllowedForPreschool(lang, u.id, 'story')
                ? [
                    {
                      key: `u${u.id}:story`,
                      iconSvg: NODE_SVG.story,
                      label: 'Truyện tương tác',
                      sub: 'Đọc & chạm tra từ',
                      href: `#/${lang}/stories/${u.id}`,
                      done: doneSet.has(`u${u.id}:story`),
                    },
                  ]
                : []),
              ...(activeBand !== '4-6' || isTopicAllowedForPreschool(lang, u.id, 'radio')
                ? [
                    {
                      key: `u${u.id}:radio`,
                      iconSvg: NODE_SVG.radio,
                      label: 'Radio & Nhập vai',
                      sub: 'Nghe 2 tốc độ & đối đáp',
                      href: `#/${lang}/radio/${u.id}`,
                      done: doneSet.has(`u${u.id}:radio`),
                    },
                  ]
                : []),
              ...(activeBand === '4-6'
                ? []
                : [
                    {
                      key: `u${u.id}:leg`,
                      iconSvg: NODE_SVG.crown,
                      label: 'Huyền Thoại',
                      sub: lang === 'en' ? 'Ẩn phiên âm IPA' : 'Ẩn Furigana & Romaji',
                      href: `#/${lang}/legendary/${u.id}`,
                      done: legSet.has(u.id),
                      isLegendary: true,
                    },
                  ]),
            ];

            const doneCount = nodes.filter((n) => n.done).length;
            const unitPct = Math.round((doneCount / nodes.length) * 100);
            const isUnitLockedByF0 = activeBand !== '4-6' && activeStage === 1 && !f0Gate.mainPathUnlocked;
            const prevUnit = unitIdx > 0 ? stageUnits[unitIdx - 1] : null;
            const prevUnitMicros = prevUnit
              ? buildLangMicroLessons({ ...prevUnit, words: filterLangWordsForAgeBand(prevUnit.words, activeBand) }, stageExtraWords, lang, { ageBand: activeBand })
              : [];
            const prevCoreMicros = prevUnitMicros.filter((m) => m.groupKey === 'core' || m.groupKey === 'dialogue');
            const prevCoreDoneCount = prevUnit
              ? prevCoreMicros.filter((m) => doneSet.has(`u${prevUnit.id}:s${m.stepIndex}`)).length
              : 0;
            const passedTestOutSet = getPassedTestOutTopics(lang);
            const seqLock = evaluateTopicSequenceLock({
              lang,
              topicId: u.id,
              topicIdx: unitIdx,
              displayTopicNum: displayUnitSeq,
              prevCoreDone: prevCoreDoneCount,
              prevCoreTotal: Math.max(1, prevCoreMicros.length),
              currentDoneCount: doneCount,
              startingLevel: Math.max(lp.placedStage ?? 1, settings.startingLevel ?? 1),
              isPreschool: activeBand === '4-6',
              isLockedByF0: isUnitLockedByF0,
              passedTestOutSet,
            });
            const showSeqTip = seqLock.locked;

            // Tách rõ 2 tầng: Lưới cốt lõi tự khớp 1/2/3 cột (0 lỗ trống) & Khu Luyện tập 1 hàng 3 cột đều tăm tắp
            const coreNodes = nodes.filter((n) => n.isPrimary);
            const practiceNodes = nodes.filter((n) => !n.isPrimary);
            const coreColsCls = coreNodes.length <= 1 ? 'is-cols-1' : coreNodes.length === 3 ? 'is-cols-3' : 'is-cols-2';
            const dockColsCls = practiceNodes.length <= 1 ? 'is-dock-1' : practiceNodes.length === 2 ? 'is-dock-2' : '';

            const renderLangNodeCard = (n: (typeof nodes)[number]) => {
              let isCurrent = false;
              if (!assignedCurrent && !seqLock.locked && !n.done && !n.chestUnitId && !n.isLegendary) {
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
              const isHardLocked = isUnitLockedByF0;
              const isSoftLocked = !isUnitLockedByF0 && seqLock.locked;
              const glyph = isHardLocked || isSoftLocked
                ? NODE_SVG.lock
                : n.isLegendary
                  ? NODE_SVG.crown
                  : n.iconSvg;
              const doneBadgeHtml =
                n.done && !isHardLocked
                  ? `<span class="yw-path-node-done-badge" data-node-done-badge aria-hidden="true">${NODE_SVG.check}</span>`
                  : '';
              const ringFrac = isHardLocked || isSoftLocked
                ? 0.04
                : n.done
                  ? 1
                  : typeof n.stepsTotal === 'number' && n.stepsTotal > 0
                    ? (n.stepsDone ?? 0) / n.stepsTotal
                    : isCurrent
                      ? 0.16
                      : 0.06;
              const unitAllDone = doneCount >= nodes.length && nodes.length > 0;
              const badgeText = isHardLocked
                ? 'SAU CHẶNG 0'
                : isSoftLocked
                  ? 'THEO LỘ TRÌNH'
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

              const hasPopover = !isHardLocked && !isSoftLocked && Boolean(n.groupLessons && n.groupLessons.length > 0 && n.unitId);
              const isPopOpen = hasPopover && openPopoverKey === n.key;
              const chosenStepIdx = popoverStepChoice.get(n.key) ?? n.defaultStep ?? 1;
              const chosenMicro = n.groupLessons?.find((m) => m.stepIndex === chosenStepIdx) ?? n.groupLessons?.[0];
              const previewMicroWords = chosenMicro
                ? chosenMicro.words.slice(0, activeBand === '4-6' ? 3 : 6)
                : [];

              const cardInner = `
                <div class="yb-milestone-ring-wrap">
                  ${renderMilestoneRing(ringFrac, isHardLocked || isSoftLocked ? '#94A3B8' : 'var(--ac-brand)')}
                  <div class="yb-milestone-icon">${glyph}</div>
                  ${doneBadgeHtml}
                </div>
                <div style="flex:1;min-width:0;">
                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                    <span style="font-size:15px;font-weight:800;color:var(--ac-ink);">${escapeHtml(n.label)}</span>
                    ${badgeText ? `<span class="yw-room-pill ${n.isLegendary ? 'is-legendary' : ''}" style="padding:1px 7px;font-size:10px;${isHardLocked || isSoftLocked ? 'background:var(--ac-bg-soft);color:var(--ac-muted);border-color:var(--ac-border);' : ''}">${escapeHtml(badgeText)}</span>` : ''}
                  </div>
                  ${n.sub ? `<div style="font-size:12.5px;color:var(--ac-muted);font-weight:600;margin-top:2px;">${escapeHtml(n.sub)}</div>` : ''}
                </div>
                <span class="yb-milestone-arrow">${isHardLocked ? '' : isPopOpen ? UI_STROKE_ICONS.chevronDown : UI_STROKE_ICONS.chevronRight}</span>
              `;

              const cardHtml = isHardLocked
                ? `<button type="button" class="yb-milestone-card is-locked" data-lang-locked-msg="Hoàn thành Chặng 0 ở trên (hoặc bấm nút Bỏ qua Chặng 0) để mở khóa Chủ đề ${u.id}!" style="text-align:left;">${cardInner}</button>`
                : isSoftLocked
                  ? `<button type="button" class="yb-milestone-card is-seq-locked" data-lang-locked-msg="${escapeHtml(seqLock.reasonVi)}" data-seq-topic-id="${u.id}" style="text-align:left;">${cardInner}</button>`
                  : n.chestUnitId
                    ? `<button type="button" class="yb-milestone-card ${n.chestUnlocked ? 'is-current' : n.done ? 'is-done' : ''}" data-lang-chest="${n.chestUnitId}" ${n.chestUnlocked ? '' : 'disabled'}>${cardInner}</button>`
                    : hasPopover
                      ? `<button type="button" class="yb-milestone-card ${stateCls}" data-toggle-pop="${escapeHtml(n.key)}" aria-expanded="${isPopOpen}">${cardInner}</button>`
                      : `<a href="${escapeHtml(n.href ?? `#/${lang}/path`)}" class="yb-milestone-card ${stateCls}">${cardInner}</a>`;

              const unitTotalDenom = n.unitTotalSteps ?? n.groupLessons?.length ?? 1;
              const popoverHtml =
                isPopOpen && n.groupLessons && chosenMicro && n.unitId
                  ? `<div class="clay-card yb-popover-drawer" style="padding:16px 18px;border-color:var(--ac-brand);box-shadow:0 10px 26px rgba(15,23,42,0.08);">
                       <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
                         <strong style="font-size:15.5px;color:var(--ac-ink);">${escapeHtml(n.label)} · Phần ${chosenMicro.stepIndex}/${unitTotalDenom}</strong>
                         <button type="button" class="btn btn-sm btn-soft" data-close-pop style="padding:4px 10px;min-height:34px;" aria-label="Đóng">${UI_STROKE_ICONS.close}</button>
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
                             return `<button type="button" class="btn btn-sm ${active ? 'btn-comm' : 'btn-soft'}" data-pop-step="${escapeHtml(n.key)}|${m.stepIndex}" ${isSequentialLocked ? 'disabled title="Hoàn thành phần trước để mở tuần tự"' : ''} style="padding:4px 10px;font-size:12px;min-height:36px;${isSequentialLocked ? 'opacity:0.55;' : ''}">${mDone ? UI_STROKE_ICONS.check : ''}<span>Phần ${m.stepIndex}${isSequentialLocked ? ' (Khoá)' : ''}</span></button>`;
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
                       <a href="#/${lang}/lesson/${n.unitId}/${chosenMicro.stepIndex}" class="btn btn-comm" style="width:100%;box-sizing:border-box;">
                         ${doneSet.has(`u${n.unitId}:s${chosenMicro.stepIndex}`) ? `Ôn lại Phần ${chosenMicro.stepIndex}/${unitTotalDenom} (nhận XP theo độ chính xác)` : `Bắt đầu Phần ${chosenMicro.stepIndex}/${unitTotalDenom} (thưởng XP theo độ chính xác) →`}
                       </a>
                     </div>`
                  : '';

              return `${cardHtml}${popoverHtml}`;
            };

            return `
              <section class="yw-path-unit" data-topic-section="${u.id}">
                <div class="yw-path-unit-header ${isUnitLockedByF0 ? 'is-locked-unit' : ''}" ${isUnitLockedByF0 ? '' : `style="background:${unitBannerBg};border-bottom-color:${unitBannerLip};"`}>
                  <div style="flex:1;min-width:220px;">
                    <div style="font-size:12px;font-weight:800;opacity:0.92;letter-spacing:0.05em;text-transform:uppercase;">
                      Chặng ${u.stage} · Chủ đề ${displayUnitSeq} · ${mergedWords.length} từ · ${doneCount}/${nodes.length}${seqLock.passedTestOut ? ' · Đã vượt cấp' : ''}
                    </div>
                    <h2 style="margin:3px 0 3px;font-size:21px;font-weight:800;color:#FFFFFF;">${escapeHtml(displayUnitTitle)}</h2>
                    <div style="font-size:13.5px;opacity:0.94;">${escapeHtml(displayUnitSub)}</div>
                    <div style="margin-top:10px;height:7px;max-width:240px;border-radius:999px;background:var(--ac-bg-soft,#E2E8F0);overflow:hidden;">
                      <div style="height:100%;width:${unitPct}%;background:var(--ac-brand,#0F766E);border-radius:999px;"></div>
                    </div>
                  </div>
                  <button type="button" class="ac-guidebook-btn" data-open-lang-gb="${u.id}" data-open-lang-gb-seq="${displayUnitSeq}">
                    ${NODE_SVG.book}
                    <span>Sổ tay</span>
                  </button>
                </div>

                ${
                  showSeqTip
                    ? `<div class="yc-seq-lock-bar" data-seq-lock-bar="${u.id}">
                        <span>🔒 <strong>Học tuần tự:</strong> ${escapeHtml(seqLock.reasonVi)}</span>
                        <button type="button" class="btn btn-sm btn-soft" data-topic-testout="${u.id}" data-topic-testout-title="${escapeHtml(displayUnitTitle)}" style="white-space:nowrap;border-color:var(--ac-brand);color:var(--ac-brand-text);padding:4px 11px;min-height:30px;">Thi vượt cấp (Test Out) →</button>
                      </div>`
                    : ''
                }

                <div class="yb-milestone-grid ${coreColsCls}">
                  ${coreNodes.map(renderLangNodeCard).join('')}
                </div>

                ${
                  practiceNodes.length > 0
                    ? `<div class="yb-practice-section">
                        <div class="yb-practice-label">
                          <span>Luyện tập &amp; Ứng dụng</span>
                          <span>${practiceNodes.filter((p) => p.done).length}/${practiceNodes.length} hoàn thành</span>
                        </div>
                        <div class="yb-practice-dock ${dockColsCls}">
                          ${practiceNodes.map(renderLangNodeCard).join('')}
                        </div>
                      </div>`
                    : ''
                }
              </section>
            `;
          })
          .join('')}
        ${
          stageUnits.length === 0
            ? `<section class="clay-card" data-path-empty-stage style="padding:22px;text-align:center;margin-bottom:18px;">
                <h3 style="margin:0 0 6px;font-size:17px;color:var(--ac-ink);">Chặng ${activeStage} chưa có bài phù hợp nhóm tuổi này</h3>
                <p style="margin:0 0 12px;font-size:13.5px;color:var(--ac-muted);">Hãy quay về Chặng 1 để học các bài phù hợp độ tuổi của bạn nhé.</p>
                <button type="button" class="btn btn-sm btn-comm" data-lang-stage="1">Về Chặng 1 →</button>
              </section>`
            : ''
        }
      </div>
    `;

    body.querySelector<HTMLButtonElement>('[data-path-filters-toggle]')?.addEventListener('click', (ev) => {
      const btn = ev.currentTarget as HTMLButtonElement;
      const panel = body.querySelector<HTMLElement>('[data-path-filters-panel]');
      if (!panel) return;
      filtersOpen = !filtersOpen;
      panel.classList.toggle('is-collapsed', !filtersOpen);
      btn.setAttribute('aria-expanded', filtersOpen ? 'true' : 'false');
    });

    body.querySelector<HTMLButtonElement>('[data-toggle-silent-30m]')?.addEventListener('click', () => {
      toggleSilentMode30Min();
      toastMsg = isSilentModeActive()
        ? 'Đã bật Chế độ Im lặng 30 phút — tạm bỏ qua bài bắt nói micro & nghe mù loa to.'
        : 'Đã tắt Chế độ Im lặng — mở lại đầy đủ bài nghe & nói micro.';
      render();
    });

    body.querySelector<HTMLButtonElement>('[data-toggle-large-font]')?.addEventListener('click', () => {
      const cur = getAccessibilityPrefs().fontScale;
      const next = setFontScale(cur === 'large' ? 'normal' : 'large');
      toastMsg = next.fontScale === 'large'
        ? 'Đã bật Chế độ Chữ lớn 55+ (cỡ chữ & vùng chạm mở rộng).'
        : 'Đã đưa cỡ chữ về chuẩn mặc định.';
      render();
    });

    body.querySelectorAll<HTMLButtonElement>('[data-topic-testout]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const uid = Number(btn.dataset.topicTestout);
        const title = btn.dataset.topicTestoutTitle || `Chủ đề ${uid}`;
        if (!Number.isInteger(uid) || uid <= 0) return;
        openConfirmActionModal({
          modalKey: `${lang}-testout-${uid}`,
          titleVi: `Mở khóa vượt cấp: ${title}?`,
          bodyVi:
            'Nếu bạn đã vững kiến thức chủ đề trước, hãy xác nhận mở khóa Chủ đề này để vào học hoặc thử thách Huyền Thoại ngay.',
          confirmLabelVi: 'Mở khóa & Vào học ngay',
          cancelLabelVi: 'Học tiếp theo thứ tự',
          onConfirm: () => {
            markTopicTestOutPassed(lang, uid);
            toastMsg = `Đã mở khóa vượt cấp ${title}.`;
            render();
          },
        });
      });
    });

    body.querySelectorAll<HTMLElement>('[data-path-switch-lang]').forEach((b) => {
      b.addEventListener('click', async () => {
        const nextLang = b.dataset.pathSwitchLang as ActiveLanguage | undefined;
        if (!nextLang || nextLang === lang) return;
        const targetHref = nextLang === 'zh' ? '#/path' : `#/${nextLang}/path`;
        safeSessionSetItem('yubao-explicit-school-switch', '1');
        const liveSettings = await ensureSettings().catch(() => settings);
        const patch: Partial<typeof settings> = { activeLang: nextLang };
        if (!liveSettings.onboardingDone || (liveSettings.onboardingVersion ?? 0) < CURRENT_ONBOARDING_VERSION) {
          patch.onboardingDone = true;
          patch.onboardingVersion = CURRENT_ONBOARDING_VERSION;
        }
        await saveSettings(patch, { isNavigation: true }).catch(() => {});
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
            try {
              if (typeof sessionStorage !== 'undefined' && activeBand !== '4-6' && nextBand !== '4-6') {
                sessionStorage.setItem(langStageSessionKey, String(activeStage));
              }
            } catch {
              // ignore
            }
            await switchAgeBandSafely(nextBand).catch(() => {});
            void triggerBackgroundSync(`LangPath:switchAge:${nextBand}`);
            window.dispatchEvent(new HashChangeEvent('hashchange'));
          },
        });
      });
    });

    body.querySelectorAll<HTMLElement>('[role="tablist"]').forEach((list) => {
      list.addEventListener('keydown', (ev) => {
        if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft') return;
        const tabs = Array.from(list.querySelectorAll<HTMLElement>('[role="tab"]'));
        const curIdx = tabs.indexOf(document.activeElement as HTMLElement);
        if (curIdx < 0 || tabs.length < 2) return;
        ev.preventDefault();
        const nextIdx = (curIdx + (ev.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
        tabs[nextIdx]?.focus();
        tabs[nextIdx]?.click();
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
        const mySeq = ++stageSwitchSeq;
        activeStage = targetStage;
        saveLangActiveStage(lang, activeStage);
        try {
          if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(langStageSessionKey, String(activeStage));
        } catch {
          // ignore
        }
        openPopoverKey = null;
        const loadedExtra = filterLangWordsForAgeBand(await loadLangStageWords(lang, activeStage), activeBand);
        if (disposed || mySeq !== stageSwitchSeq) return;
        stageExtraWords = loadedExtra;
        render();
      });
    });

    // Wave 14 (GỐC 7 & 8): Tìm kiếm không phá vỡ input (hết hỏng IME tiếng Việt "cà phê" -> "c`à ph^ê"), hỗ trợ IPA, dùng ruby cho Nhật
    const searchInput = body.querySelector<HTMLInputElement>('[data-lang-search]');
    const searchResultsEl = body.querySelector<HTMLElement>('[data-lang-search-results]');
    const bindSearchSpeak = (scope: ParentNode) => {
      const cards = Array.from(scope.querySelectorAll<HTMLElement>('[data-search-speak]'));
      cards.forEach((b) => {
        b.addEventListener('click', () => {
          cards.forEach((other) => {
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
    };
    let extraLangSearchCache: LangVocabItem[] | null = null;
    let extraLangSearchLoading = false;
    const ensureLangExtraSearchWords = () => {
      if (extraLangSearchCache !== null || extraLangSearchLoading || activeBand === '4-6') return;
      extraLangSearchLoading = true;
      const otherStages = ([1, 2, 3, 4] as const).filter((s) => s !== activeStage);
      void Promise.all(
        otherStages.map((s) =>
          withContentFallback('LangPathScreen:search', `content/${lang}/stage-${s}/words.json`, loadLangStageWords(lang, s), [] as LangVocabItem[]),
        ),
      ).then(
        (chunks) => {
          const seen = new Set(stageAllWords.map((w) => w.id));
          const out: LangVocabItem[] = [];
          for (const list of chunks) {
            for (const w of filterLangWordsForAgeBand(list, activeBand)) {
              if (!seen.has(w.id)) {
                seen.add(w.id);
                out.push(w);
              }
            }
          }
          extraLangSearchCache = out;
          extraLangSearchLoading = false;
          if (searchQuery.trim().length >= 1) renderLangSearchResults();
        },
      );
    };
    const renderLangSearchResults = () => {
      if (!searchResultsEl) return;
      const trimmed = searchQuery.trim();
      const minLen = lang === 'ja' && /[\u3040-\u30FF\u4E00-\u9FFF]/.test(trimmed) ? 1 : 2;
      if (trimmed.length < minLen) {
        searchResultsEl.innerHTML = '';
        return;
      }
      const matchWord = (w: LangVocabItem): boolean => {
        const displayPh = lang === 'en' ? formatEnIpaForAccent(w.phonetic, enAccent, w.text) : w.phonetic;
        return (
          matchesAccentInsensitive(w.text, trimmed) ||
          matchesAccentInsensitive(w.reading, trimmed) ||
          matchesAccentInsensitive(w.phonetic, trimmed) ||
          matchesAccentInsensitive(displayPh, trimmed) ||
          matchesAccentInsensitive(w.meaningVi, trimmed) ||
          matchesAccentInsensitive(w.hanViet, trimmed) ||
          matchesAccentInsensitive(w.example?.target, trimmed) ||
          matchesAccentInsensitive(w.example?.reading, trimmed)
        );
      };
      let hits = stageAllWords.filter(matchWord).slice(0, 12);
      if (hits.length === 0) {
        const allAllowedWords: LangVocabItem[] = [];
        const seenIds = new Set<string>();
        for (const u of course.units) {
          if (!isUnitAllowedForAgeBand(lang, u.stage, u.id, activeBand)) continue;
          for (const w of filterLangWordsForAgeBand(u.words, activeBand)) {
            if (!seenIds.has(w.id)) {
              seenIds.add(w.id);
              allAllowedWords.push(w);
            }
          }
        }
        hits = allAllowedWords.filter(matchWord).slice(0, 12);
        if (hits.length === 0) {
          const cachedExtra = extraLangSearchCache as LangVocabItem[] | null;
          if (cachedExtra) {
            hits = cachedExtra.filter(matchWord).slice(0, 12);
          } else {
            ensureLangExtraSearchWords();
          }
        }
      }
      const showJaFuri = lang !== 'ja' || getJapaneseFuriganaEnabled();
      const showHints = getLangHintsPreference(lang);
      const unlockedStagesCount = ([1, 2, 3, 4] as const).filter((s) => stageUnlock.isStageUnlocked(s)).length;
      const fuzzy =
        hits.length === 0
          ? findFuzzySuggestions(
              trimmed,
              stageAllWords,
              (w) => [w.text, w.reading, w.phonetic, w.meaningVi, w.hanViet],
              4,
            )
          : [];
      searchResultsEl.innerHTML = `<div class="clay-card" style="margin-top:8px;padding:12px;">
        ${
          hits.length === 0
            ? `<div data-lang-search-empty style="font-size:13px;color:var(--ac-muted);">
                 <div>Không thấy từ khớp “${escapeHtml(trimmed)}” trong Chặng ${activeStage}. ${unlockedStagesCount > 1 ? 'Thử chuyển tab Chặng khác đã mở hoặc rút gọn từ khóa nhé.' : 'Thử gõ từ ngắn hơn (nghĩa Việt không dấu, từ gốc hoặc phiên âm).'}</div>
                 ${
                   fuzzy.length > 0
                     ? `<div data-search-fuzzy-box style="margin-top:8px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                          <span style="font-size:12px;font-weight:800;color:var(--ac-ink);">Có phải bạn muốn tìm:</span>
                          ${fuzzy
                            .map(
                              (w) => `<button type="button" class="btn btn-sm btn-soft" data-lang-search-suggest="${escapeHtml(w.text)}" style="padding:3px 9px;font-size:12px;">${escapeHtml(w.text)} · ${escapeHtml(w.meaningVi)}</button>`,
                            )
                            .join('')}
                        </div>`
                     : ''
                 }
               </div>`
            : `<div style="font-size:12px;font-weight:700;color:var(--ac-muted);margin-bottom:8px;">Tìm thấy ${hits.length} kết quả (chạm để nghe phát âm):</div>
               <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:8px;">
                 ${hits
                   .map((w) => {
                     const displayPhonetic = lang === 'en' ? formatEnIpaForAccent(w.phonetic, enAccent, w.text) : w.phonetic;
                     const visualHtml =
                       activeBand === '4-6'
                         ? renderVisualCueTileHtml(w.meaningVi, w.text, 40)
                         : renderConceptVisualBadgeHtml(w.meaningVi, w.text, 34, w.pos ?? '');
                     return `
                   <button type="button" class="yw-match-card" data-search-speak="${escapeHtml(w.text)}" style="min-height:72px;padding:8px 10px;align-items:flex-start;text-align:left;">
                     <div style="display:flex;align-items:center;gap:8px;width:100%;">
                       ${visualHtml}
                       <div style="display:flex;flex-direction:column;min-width:0;flex:1;">
                         <span lang="${lang === 'ja' ? 'ja' : 'en'}" class="${lang === 'ja' ? 'ja-text' : ''}" style="font-size:16px;font-weight:800;color:var(--ac-ink);line-height:1.5;">${lang === 'ja' && showJaFuri && w.reading ? renderJapaneseRubyHtml(w.text, w.reading) : escapeHtml(w.text)}</span>
                         ${showHints ? `<span class="${lang === 'en' ? 'ipa-text' : 'romaji-text'}" style="font-size:11.5px;color:var(--ac-muted);">${escapeHtml(displayPhonetic)}${w.hanViet ? ` · Hán–Việt: ${escapeHtml(w.hanViet)}` : ''}</span>` : ''}
                       </div>
                       <span data-card-speaker aria-hidden="true" style="width:24px;height:24px;border-radius:7px;flex-shrink:0;display:inline-flex;align-items:center;justify-content:center;background:var(--ac-brand-soft);color:${course.accentText};">${NODE_SVG.speaker}</span>
                     </div>
                     <span style="font-size:12.5px;color:var(--ac-ink-2);font-weight:600;margin-top:3px;">${escapeHtml(w.meaningVi)}</span>
                   </button>
                 `;
                   })
                   .join('')}
               </div>`
        }
      </div>`;
      searchResultsEl.querySelectorAll<HTMLButtonElement>('[data-lang-search-suggest]').forEach((sb) => {
        sb.addEventListener('click', () => {
          searchQuery = sb.dataset.langSearchSuggest ?? '';
          if (searchInput) searchInput.value = searchQuery;
          renderLangSearchResults();
        });
      });
      bindSearchSpeak(searchResultsEl);
    };
    renderLangSearchResults();
    searchInput?.addEventListener('compositionstart', () => {
      isComposingSearch = true;
    });
    searchInput?.addEventListener('compositionend', (e) => {
      isComposingSearch = false;
      searchQuery = (e.target as HTMLInputElement).value;
      renderLangSearchResults();
    });
    searchInput?.addEventListener('input', (e) => {
      if (isComposingSearch || (e as InputEvent).isComposing) return;
      searchQuery = (e.target as HTMLInputElement).value;
      renderLangSearchResults();
    });

    body.querySelectorAll<HTMLElement>('.yb-popover-drawer').forEach((drawer) => bindSearchSpeak(drawer));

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
        const seq = Number(b.dataset.openLangGbSeq) || uid;
        const unit = course.units.find((x) => x.id === uid);
        const lockedByF0 = activeBand !== '4-6' && activeStage === 1 && !f0Gate.mainPathUnlocked;
        if (unit) openGuidebook(unit, lockedByF0, seq);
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
      b.addEventListener('click', () => {
        const uid = Number(b.dataset.langChest);
        if (!uid) return;
        if (!eligibleLangChestUnitIds.has(uid)) {
          toastMsg = 'Hoàn thành chặng từ nền tảng của chủ đề này để mở rương nhé.';
          render();
          return;
        }
        // Part 4: Xác nhận trước khi mở Rương thưởng
        openConfirmActionModal({
          modalKey: `open-lang-chest-${lang}-${uid}`,
          titleVi: 'Mở Rương Ngọc & Boost ×2?',
          bodyVi: 'Bạn sẽ nhận ngay +25 Ngọc học tập và kích hoạt XP Boost ×2 trong 15 phút cho tài khoản này.',
          confirmLabelVi: 'Mở rương ngay (+25 Ngọc)',
          cancelLabelVi: 'Để sau',
          onConfirm: async () => {
            // Kiểm tra tươi & chốt nhận rương nguyên tử (chống nhận trùng từ tab thứ 2 / render cũ — DT2-073 H200/H201)
            if (!tryClaimLangChest(lang, uid)) {
              toastMsg = 'Rương thưởng này đã được nhận rồi.';
              render();
              return;
            }
            const boostBefore = getXpBoostRemainingSec();
            activateXpBoost(15, { source: 'legendary' });
            const boostAfter = getXpBoostRemainingSec();
            await earnGems(25);
            void triggerBackgroundSync(`LangPath:${lang}:claimChest`);
            audioService.playSfx('coin');
            toastMsg =
              boostAfter > 0
                ? boostBefore > 0
                  ? `Đã mở Rương Thưởng: +25 Ngọc và gia hạn XP Boost ×2 (còn ${Math.ceil(boostAfter / 60)} phút).`
                  : 'Đã mở Rương Thưởng: +25 Ngọc và kích hoạt XP Boost ×2 trong 15 phút.'
                : 'Đã mở Rương Thưởng: +25 Ngọc (XP Boost ×2 hôm nay đã dùng hết giới hạn).';
            render();
          },
        });
      });
    });

    body.querySelector('[data-path-guest-login]')?.addEventListener('click', () => {
      openAuthModalWithComplianceGate(settings, {
        initialTab: 'google',
        titleVi: 'Đăng nhập & đồng bộ tiến độ học',
        subtitleVi: 'Giữ an toàn toàn bộ tiến trình trên Điện thoại · iPad · Laptop.',
        onSuccess: () => {
          window.dispatchEvent(new HashChangeEvent('hashchange'));
        },
      });
    });

    // Mount thẻ Phân tích điểm yếu & Gợi ý học (quét toàn bộ các chủ đề đã hoàn thành ở mọi chặng để không bị rỗng ở Chặng 2+)
    cleanupAdvisorCard?.();
    cleanupAdvisorCard = null;
    const advSlot = body.querySelector<HTMLElement>('[data-weakness-advisor-slot]');
    if (advSlot && activeBand !== '4-6') {
      const taughtLangForAdvisor: LangVocabItem[] = [];
      const seenAdv = new Set<string>();
      for (const u of course.units) {
        if (!isUnitAllowedForAgeBand(lang, u.stage, u.id, activeBand)) continue;
        const filteredU = { ...u, words: filterLangWordsForAgeBand(u.words, activeBand) };
        const extraForUnit = u.stage === activeStage ? stageExtraWords : [];
        const uMicros = buildLangMicroLessons(filteredU, extraForUnit, lang, { ageBand: activeBand });
        for (const ml of uMicros) {
          if (doneSet.has(`u${u.id}:s${ml.stepIndex}`) || legSet.has(u.id)) {
            for (const w of ml.words) {
              if (!seenAdv.has(w.id)) {
                seenAdv.add(w.id);
                taughtLangForAdvisor.push(w);
              }
            }
          }
        }
      }
      cleanupAdvisorCard = mountWeaknessAdvisorCard(advSlot, {
        lang,
        ageBand: activeBand,
        variant: 'compact',
        taughtLangWords: taughtLangForAdvisor,
      });
    }
  };

  render();

  return () => {
    disposed = true;
    stageSwitchSeq += 1;
    cleanupAdvisorCard?.();
    closeGuidebook();
    stopLangSpeech();
  };
}
