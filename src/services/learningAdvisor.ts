/**
 * Cố vấn Phân tích Điểm yếu & Gợi ý Học cá nhân hóa (`learningAdvisor.ts`):
 * Hợp nhất toàn bộ 4 nguồn dữ liệu học tập cục bộ của người học (0 LLM, < 5ms):
 * 1. `weaknessProfile.ts` (`listWeaknessProfiles` — hồ sơ điểm yếu bền vững 4 trạng thái)
 * 2. `mistakeBank.ts` / `langProgressStore.ts` (ngân hàng từ sai nhiều nhất)
 * 3. `yubaoBrain.ts` (`theta` 4 kỹ năng Nghe · Đọc · Viết · Nói & kế hoạch thích ứng)
 * 4. `srsEngine.ts` (số thẻ FSRS đến hạn & sắp quên)
 *
 * Xuất ra báo cáo gọn, trực quan để hiển thị ngay trên Lộ trình (Path), Ôn tập (Review) và Hồ sơ (Profile),
 * kèm hành động 1 chạm ("Luyện 3 phút đúng điểm vấp" / "Sửa từ sai" / "Ôn FSRS" / "Vào Phòng Luyện Âm").
 */

import { isFeatureEnabled } from '../config/featureFlags';
import { rankLearningCandidates, type LearningCandidateInput } from './candidateRanker';
import type { ActiveLanguage, WeaknessProfileRecord, WeaknessStatus } from './db';
import { resolveDiagCodeTemplate } from './errorClassifier';
import { loadLangProgress } from './langProgressStore';
import { listMistakes } from './mistakeBank';
import { listWeakBktSkills, type SkillBktRecord } from './skillBktEngine';
import { filterDueCards, getAllCards } from './srsEngine';
import { listWeaknessProfiles } from './weaknessProfile';
import { getLangBrainState, type BrainSkill } from './yubaoBrain';

export interface SkillScoreItem {
  skill: BrainSkill;
  labelVi: string;
  score: number; // 0..100
  theta: number;
  levelLabelVi: string;
}

export interface AdvisorWeaknessItem {
  diagCode: string;
  status: WeaknessStatus;
  statusLabelVi: string;
  titleVi: string;
  tipVi: string;
  totalWrong: number;
  totalAttempts: number;
  wrongRatePct: number;
  labHref?: string;
  labLabelVi?: string;
  sampleWords: string[];
}

export interface AdvisorMistakeWord {
  id: string;
  text: string;
  sub: string;
  meaningVi: string;
  misses: number;
}

export interface AdvisorRecommendation {
  actionKind: 'drill' | 'mistakes' | 'review' | 'lab' | 'continue';
  badgeVi: string;
  titleVi: string;
  detailVi: string;
  ctaLabelVi: string;
  href?: string;
  diagCode?: string;
  /** Lý do xếp hạng minh bạch từ Brain V2 `candidateRanker` (tuỳ chọn). */
  reasonVi?: string;
}

export interface LearnerWeaknessReport {
  lang: ActiveLanguage;
  hasDiagnosticData: boolean;
  totalBrainAttempts: number;
  skillScores: SkillScoreItem[];
  weakestSkill: SkillScoreItem;
  topWeaknesses: AdvisorWeaknessItem[];
  /** Kỹ năng yếu theo mô hình BKT (Brain V2 — chỉ dùng làm tín hiệu bổ sung). */
  bktWeakSkills?: SkillBktRecord[];
  resolvedCount: number;
  topMistakeWords: AdvisorMistakeWord[];
  totalMistakeCount: number;
  dueFsrsCount: number;
  primaryRecommendation: AdvisorRecommendation;
}

const SKILL_LABEL_VI: Record<BrainSkill, string> = {
  listen: 'Nghe',
  read: 'Đọc',
  write: 'Viết / Ghép câu',
  speak: 'Nói',
};

const STATUS_LABEL_VI: Record<WeaknessStatus, string> = {
  persistent: 'Lặp lại nhiều buổi',
  new: 'Mới phát hiện',
  improving: 'Đang tiến bộ',
  resolved: 'Đã khắc phục',
};

function thetaToScore(theta: number): number {
  const safe = Number.isFinite(theta) ? theta : 0;
  return Math.round(Math.max(12, Math.min(98, 52 + safe * 18)));
}

function scoreToLevelLabel(score: number): string {
  if (score >= 76) return 'Vững';
  if (score >= 58) return 'Khá';
  if (score >= 42) return 'Đang lên';
  return 'Cần luyện thêm';
}

export function resolveLabLinkForDiagCode(
  lang: ActiveLanguage,
  diagCode: string,
): { href: string; labelVi: string } | undefined {
  const code = diagCode.toLowerCase();
  if (lang === 'zh') {
    if (code.includes('.tone') || code.includes('.sandhi') || code.includes('.initial') || code.includes('.final')) {
      return { href: '#/pinyin-lab', labelVi: 'Phòng Pinyin & Thanh điệu' };
    }
    if (code.includes('.hanzi')) {
      return { href: '#/hanzi-lab', labelVi: 'Xưởng Hán tự & Bộ thủ' };
    }
    return { href: '#/duo/mistakes', labelVi: 'Phòng Sửa Lỗi Sai' };
  }
  if (lang === 'en') {
    if (code.includes('.listen.') || code.includes('phoneme') || code.includes('vowel') || code.includes('consonant') || code.includes('stress')) {
      return { href: '#/en/phonics', labelVi: 'Phòng 44 âm IPA' };
    }
    return { href: '#/en/mistakes', labelVi: 'Phòng Sửa Lỗi Tiếng Anh' };
  }
  // ja
  if (code.includes('.kana') || code.includes('.katakana')) {
    return { href: '#/ja/kana', labelVi: 'Bảng Kana & Chia thể' };
  }
  if (code.includes('.kanji')) {
    return { href: '#/ja/kanji', labelVi: '100 Kanji nền tảng' };
  }
  if (code.includes('.listen.')) {
    return { href: '#/ja/radio', labelVi: 'Radio Luyện Tai Tiếng Nhật' };
  }
  return { href: '#/ja/mistakes', labelVi: 'Phòng Sửa Lỗi Tiếng Nhật' };
}

function statusPriority(status: WeaknessStatus): number {
  if (status === 'persistent') return 0;
  if (status === 'new') return 1;
  if (status === 'improving') return 2;
  return 3;
}

function mapProfileToItem(lang: ActiveLanguage, p: WeaknessProfileRecord): AdvisorWeaknessItem {
  const tpl = resolveDiagCodeTemplate(p.diagCode);
  const wrongRatePct = p.totalAttempts > 0 ? Math.round((p.totalWrong / p.totalAttempts) * 100) : 0;
  const lab = resolveLabLinkForDiagCode(lang, p.diagCode);
  return {
    diagCode: p.diagCode,
    status: p.status,
    statusLabelVi: STATUS_LABEL_VI[p.status] ?? 'Cần chú ý',
    titleVi: tpl.titleVi,
    tipVi: tpl.tipVi,
    totalWrong: p.totalWrong,
    totalAttempts: p.totalAttempts,
    wrongRatePct,
    labHref: lab?.href,
    labLabelVi: lab?.labelVi,
    sampleWords: [],
  };
}

export async function buildLearnerWeaknessReport(
  lang: ActiveLanguage,
  opts?: { maxWeaknesses?: number; maxMistakeWords?: number },
): Promise<LearnerWeaknessReport> {
  const maxWeaknesses = opts?.maxWeaknesses ?? 3;
  const maxMistakeWords = opts?.maxMistakeWords ?? 5;

  const brain = getLangBrainState(lang);
  const skills: BrainSkill[] = ['listen', 'read', 'write', 'speak'];
  const skillScores: SkillScoreItem[] = skills.map((skill) => {
    const theta = brain.theta[skill] ?? 0;
    const score = thetaToScore(theta);
    return {
      skill,
      labelVi: SKILL_LABEL_VI[skill],
      score,
      theta,
      levelLabelVi: scoreToLevelLabel(score),
    };
  });
  const weakestSkill = [...skillScores].sort((a, b) => a.score - b.score)[0] ?? skillScores[0];

  let allProfiles: WeaknessProfileRecord[] = [];
  try {
    allProfiles = await listWeaknessProfiles({ lang });
  } catch {
    allProfiles = [];
  }
  const activeProfiles = allProfiles
    .filter((p) => p.status !== 'resolved')
    .sort((a, b) => {
      const sp = statusPriority(a.status) - statusPriority(b.status);
      if (sp !== 0) return sp;
      if (b.totalWrong !== a.totalWrong) return b.totalWrong - a.totalWrong;
      return b.lastSeenAt.localeCompare(a.lastSeenAt);
    });
  const resolvedCount = allProfiles.filter((p) => p.status === 'resolved').length;
  const topWeaknesses = activeProfiles.slice(0, maxWeaknesses).map((p) => mapProfileToItem(lang, p));

  let topMistakeWords: AdvisorMistakeWord[] = [];
  let totalMistakeCount = 0;
  if (lang === 'zh') {
    const zhMistakes = listMistakes();
    totalMistakeCount = zhMistakes.length;
    topMistakeWords = [...zhMistakes]
      .sort((a, b) => b.misses - a.misses)
      .slice(0, maxMistakeWords)
      .map((m) => ({
        id: m.id,
        text: m.hanzi,
        sub: m.pinyin,
        meaningVi: m.meaningVi,
        misses: m.misses,
      }));
  } else {
    const lp = loadLangProgress(lang);
    const list = lp.mistakes ?? [];
    totalMistakeCount = list.length;
    topMistakeWords = [...list]
      .sort((a, b) => b.misses - a.misses)
      .slice(0, maxMistakeWords)
      .map((m) => ({
        id: m.id,
        text: m.text,
        sub: m.phonetic,
        meaningVi: m.meaningVi,
        misses: m.misses,
      }));
  }

  let dueFsrsCount = 0;
  try {
    const allCards = await getAllCards();
    const langCards = allCards.filter((c) => {
      if (lang === 'en') return c.tags.some((t) => t.startsWith('en-'));
      if (lang === 'ja') return c.tags.some((t) => t.startsWith('ja-'));
      return !c.tags.some((t) => t.startsWith('en-') || t.startsWith('ja-'));
    });
    dueFsrsCount = filterDueCards(langCards, 'due').length;
  } catch {
    dueFsrsCount = 0;
  }

  const bktWeakSkills = isFeatureEnabled('brainBktMastery')
    ? listWeakBktSkills(lang, { maxCount: 3, maxMastery: 0.68, minSamples: 3 })
    : [];

  // Xây tập ứng viên hoạt động hôm nay & xếp hạng minh bạch bằng Brain V2 `candidateRanker`
  const leadWeakness = topWeaknesses[0];
  const mistakesHref = lang === 'zh' ? '#/duo/mistakes' : `#/${lang}/mistakes`;
  const labHref =
    weakestSkill.skill === 'listen'
      ? lang === 'zh'
        ? '#/radio'
        : `#/${lang}/radio`
      : weakestSkill.skill === 'read'
        ? lang === 'zh'
          ? '#/stories'
          : `#/${lang}/stories`
        : lang === 'zh'
          ? '#/pinyin-lab'
          : lang === 'en'
            ? '#/en/phonics'
            : '#/ja/kanji';

  const recByKind: Partial<Record<AdvisorRecommendation['actionKind'], AdvisorRecommendation>> = {};
  const candidates: LearningCandidateInput[] = [];

  if (leadWeakness && (leadWeakness.status === 'persistent' || leadWeakness.totalWrong >= 3)) {
    const drillRec: AdvisorRecommendation = {
      actionKind: 'drill',
      badgeVi: leadWeakness.status === 'persistent' ? 'Ưu tiên số 1 · Hay vấp nhiều buổi' : 'Gợi ý luyện đúng điểm vấp',
      titleVi: leadWeakness.titleVi,
      detailVi: `${leadWeakness.tipVi} (Nhầm ${leadWeakness.totalWrong} lần · ${leadWeakness.wrongRatePct}%)`,
      ctaLabelVi: 'Luyện 3 phút đúng điểm yếu →',
      diagCode: leadWeakness.diagCode,
      href: leadWeakness.labHref,
    };
    recByKind.drill = drillRec;
    candidates.push({
      id: `drill:${leadWeakness.diagCode}`,
      languageCode: lang,
      actionKind: 'drill',
      titleVi: drillRec.titleVi,
      estimatedMinutes: 3,
      factors: {
        dueUrgency: leadWeakness.status === 'persistent' ? 0.85 : 0.72,
        skillWeakness: Math.min(1, 0.65 + leadWeakness.wrongRatePct / 200),
        errorRecurrence: leadWeakness.status === 'persistent' ? 1 : Math.min(0.95, 0.55 + leadWeakness.totalWrong / 6),
        curriculumGain: 0.78,
        coverageBalance: 0.72,
        fatigueCost: 0.22,
        timeMismatch: 0.05,
      },
    });
  }

  if (totalMistakeCount >= 3) {
    const mistakeRec: AdvisorRecommendation = {
      actionKind: 'mistakes',
      badgeVi: `Có ${totalMistakeCount} từ từng nhầm`,
      titleVi: 'Gỡ nhanh các từ bạn vừa nhầm trước khi học bài mới',
      detailVi: `Làm đúng 2 lần mỗi từ để xóa sạch khỏi danh sách hay nhầm (${topMistakeWords
        .slice(0, 3)
        .map((m) => m.text)
        .join(' · ')}).`,
      ctaLabelVi: 'Vào Phòng Sửa Lỗi →',
      href: mistakesHref,
    };
    recByKind.mistakes = mistakeRec;
    candidates.push({
      id: `mistakes:${lang}`,
      languageCode: lang,
      actionKind: 'mistakes',
      titleVi: mistakeRec.titleVi,
      estimatedMinutes: 3,
      factors: {
        dueUrgency: Math.min(1, 0.5 + totalMistakeCount / 10),
        skillWeakness: Math.min(1, 0.58 + totalMistakeCount / 12),
        errorRecurrence: Math.min(1, 0.55 + totalMistakeCount / 8),
        curriculumGain: 0.72,
        coverageBalance: 0.66,
        fatigueCost: 0.2,
        timeMismatch: 0.05,
      },
    });
  }

  if (dueFsrsCount >= 4) {
    const reviewRec: AdvisorRecommendation = {
      actionKind: 'review',
      badgeVi: `${dueFsrsCount} thẻ đến hạn ôn hôm nay`,
      titleVi: 'Ôn lại đúng lúc sắp quên để nhớ dài hạn',
      detailVi: 'Mất khoảng 2–3 phút ôn thẻ thông minh để giữ trí nhớ luôn sắc nét trước khi mở chủ đề kế tiếp.',
      ctaLabelVi: 'Ôn thẻ đến hạn →',
      href: '#/review',
    };
    recByKind.review = reviewRec;
    candidates.push({
      id: `review:${lang}`,
      languageCode: lang,
      actionKind: 'review',
      titleVi: reviewRec.titleVi,
      estimatedMinutes: 3,
      factors: {
        dueUrgency: Math.min(1, 0.52 + dueFsrsCount / 16),
        skillWeakness: 0.45,
        errorRecurrence: 0.35,
        curriculumGain: 0.66,
        coverageBalance: 0.6,
        fatigueCost: 0.18,
        timeMismatch: 0.05,
      },
    });
  }

  const leadBktWeak = bktWeakSkills.find((s) => s.sampleCount >= 5 && s.masteryProbability < 0.45);
  if ((brain.attempts >= 8 && weakestSkill.score < 48) || leadBktWeak) {
    const labRec: AdvisorRecommendation = {
      actionKind: 'lab',
      badgeVi: `Kỹ năng cần củng cố: ${weakestSkill.labelVi}`,
      titleVi: `Tăng tốc kỹ năng ${weakestSkill.labelVi} (${weakestSkill.score}/100)`,
      detailVi: `Trong 4 kỹ năng hiện tại, ${weakestSkill.labelVi} đang thấp nhất — luyện 3 phút sẽ giúp các bài sau nhẹ hơn rõ rệt.`,
      ctaLabelVi: `Luyện ${weakestSkill.labelVi} ngay →`,
      href: labHref,
    };
    recByKind.lab = labRec;
    const bktWeakBoost = leadBktWeak ? 1 - leadBktWeak.masteryProbability : 0;
    candidates.push({
      id: `lab:${weakestSkill.skill}`,
      languageCode: lang,
      actionKind: 'lab',
      titleVi: labRec.titleVi,
      estimatedMinutes: 3,
      factors: {
        dueUrgency: 0.3,
        skillWeakness: Math.max(0.45, 1 - weakestSkill.score / 100, bktWeakBoost),
        errorRecurrence: 0.35,
        curriculumGain: 0.62,
        coverageBalance: 0.85,
        fatigueCost: 0.25,
        timeMismatch: 0.08,
      },
    });
  }

  const continueRec: AdvisorRecommendation = {
    actionKind: 'continue',
    badgeVi: resolvedCount > 0 ? `Đã khắc phục ${resolvedCount} điểm yếu` : 'Nhịp học đang rất ổn',
    titleVi: 'Sẵn sàng học tiếp bài kế tiếp trong lộ trình',
    detailVi:
      'Chưa ghi nhận điểm vấp lặp lại nào. Hãy tiếp tục bài tiếp theo — hệ thống sẽ tự nhắc lại từ cũ theo chu kỳ xoắn ốc.',
    ctaLabelVi: 'Tiếp tục lộ trình →',
    href: lang === 'zh' ? '#/path' : `#/${lang}/path`,
  };
  recByKind.continue = continueRec;
  candidates.push({
    id: `continue:${lang}`,
    languageCode: lang,
    actionKind: 'continue',
    titleVi: continueRec.titleVi,
    estimatedMinutes: 5,
    factors: {
      dueUrgency: 0.15,
      skillWeakness: 0.2,
      errorRecurrence: 0.1,
      curriculumGain: 0.85,
      coverageBalance: 0.75,
      fatigueCost: 0.2,
      timeMismatch: 0.05,
    },
  });

  let primaryRecommendation: AdvisorRecommendation;
  if (isFeatureEnabled('brainCandidateRanker')) {
    const ranking = rankLearningCandidates(candidates, { activeLanguage: lang, availableMinutes: 10 });
    const winner = ranking.ranked[0];
    const picked = (winner && recByKind[winner.actionKind]) || continueRec;
    primaryRecommendation = winner ? { ...picked, reasonVi: winner.reasonVi } : picked;
  } else {
    primaryRecommendation =
      recByKind.drill ?? recByKind.mistakes ?? recByKind.review ?? recByKind.lab ?? continueRec;
  }

  const hasDiagnosticData =
    topWeaknesses.length > 0 ||
    bktWeakSkills.length > 0 ||
    totalMistakeCount > 0 ||
    dueFsrsCount > 0 ||
    brain.attempts >= 5 ||
    resolvedCount > 0;

  return {
    lang,
    hasDiagnosticData,
    totalBrainAttempts: brain.attempts,
    skillScores,
    weakestSkill,
    topWeaknesses,
    bktWeakSkills,
    resolvedCount,
    topMistakeWords,
    totalMistakeCount,
    dueFsrsCount,
    primaryRecommendation,
  };
}
