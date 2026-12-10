import type { ActiveLanguage } from './db';
import { getVisualCueForMeaning } from './earlyLearnerAdapter';
import {
  classifyDifficultyBand,
  getAdaptiveSessionPlan,
  getLangBrainState,
  type BrainSkill,
  type DifficultyBand,
} from './yubaoBrain';

export type LearningStyle = 'auditory' | 'visual' | 'kinesthetic' | 'conversational';

export interface LearnerProfileSummary {
  lang: ActiveLanguage;
  learningStyle: LearningStyle;
  focusSkill: BrainSkill;
  band: DifficultyBand;
  recommendedTopic: string;
}

export interface AdaptiveLessonItem {
  id: string;
  prompt: string;
  target: string;
  pinyinOrReading?: string;
  meaningVi: string;
  exerciseKind: 'listen_pick' | 'visual_match' | 'build_sentence' | 'speak_shadow';
  illustrationSvg: string;
}

export interface AdaptiveLesson {
  id: string;
  lang: ActiveLanguage;
  title: string;
  rationaleVi: string;
  profile: LearnerProfileSummary;
  items: AdaptiveLessonItem[];
  createdAt: number;
}

const TOPIC_BY_BAND: Record<DifficultyBand, string[]> = {
  support: ['Chào hỏi cơ bản', 'Số đếm & Thời gian', 'Gia đình'],
  optimal: ['Đặt đồ ăn & Quán cà phê', 'Hỏi đường & Di chuyển', 'Mua sắm'],
  challenge: ['Thảo luận công việc', 'Kể chuyện & Cảm xúc', 'Tin tức & Quan điểm'],
};

const STYLE_EXERCISE: Record<LearningStyle, AdaptiveLessonItem['exerciseKind']> = {
  auditory: 'listen_pick',
  visual: 'visual_match',
  kinesthetic: 'build_sentence',
  conversational: 'speak_shadow',
};

const SAMPLE_BANK: Record<
  ActiveLanguage,
  Record<DifficultyBand, Array<{ prompt: string; target: string; reading: string; meaningVi: string }>>
> = {
  zh: {
    support: [
      { prompt: 'Chào buổi sáng', target: '早上好', reading: 'zǎo shang hǎo', meaningVi: 'Chào buổi sáng' },
      { prompt: 'Cảm ơn bạn rất nhiều', target: '非常感谢', reading: 'fēi cháng gǎn xiè', meaningVi: 'Cảm ơn rất nhiều' },
    ],
    optimal: [
      { prompt: 'Cho tôi một ly cà phê đá', target: '请给我一杯冰咖啡', reading: 'qǐng gěi wǒ yì bēi bīng kā fēi', meaningVi: 'Cho tôi một ly cà phê đá' },
      { prompt: 'Nhà ga ở đâu vậy?', target: '火车站在哪里？', reading: 'huǒ chē zhàn zài nǎ lǐ?', meaningVi: 'Nhà ga ở đâu vậy?' },
    ],
    challenge: [
      { prompt: 'Chúng ta hãy thống nhất kế hoạch tuần này', target: '我们把这周的计划确定一下', reading: 'wǒ men bǎ zhè zhōu de jì huà què dìng yí xià', meaningVi: 'Chốt kế hoạch tuần này nhé' },
      { prompt: 'Theo quan điểm của tôi, cách này hiệu quả hơn', target: '在我看来，这个方法更有效', reading: 'zài wǒ kàn lái, zhè ge fāng fǎ gèng yǒu xiào', meaningVi: 'Theo tôi, cách này hiệu quả hơn' },
    ],
  },
  en: {
    support: [
      { prompt: 'Nice to meet you', target: 'Nice to meet you', reading: '/naɪs tuː miːt juː/', meaningVi: 'Rất vui được gặp bạn' },
      { prompt: 'How are you today?', target: 'How are you today?', reading: '/haʊ ɑːr juː təˈdeɪ/', meaningVi: 'Hôm nay bạn thế nào?' },
    ],
    optimal: [
      { prompt: 'Could I have an iced coffee, please?', target: 'Could I have an iced coffee, please?', reading: '/kʊd aɪ hæv ən aɪst ˈkɔːfi, pliːz/', meaningVi: 'Cho tôi một ly cà phê đá nhé?' },
      { prompt: 'How do I get to the station?', target: 'How do I get to the station?', reading: '/haʊ duː aɪ ɡɛt tuː ðə ˈsteɪʃən/', meaningVi: 'Đi đến nhà ga bằng cách nào?' },
    ],
    challenge: [
      { prompt: 'Let us align on the project timeline', target: 'Let us align on the project timeline', reading: '/lɛt ʌs əˈlaɪn ɑːn ðə ˈprɑːdʒɛkt ˈtaɪmlaɪn/', meaningVi: 'Hãy thống nhất tiến độ dự án' },
      { prompt: 'From my perspective, this scales better', target: 'From my perspective, this scales better', reading: '/frʌm maɪ pərˈspɛktɪv, ðɪs skeɪlz ˈbɛtər/', meaningVi: 'Theo góc nhìn của tôi, cách này mở rộng tốt hơn' },
    ],
  },
  ja: {
    support: [
      { prompt: 'おはようございます', target: 'おはようございます', reading: 'ohayou gozaimasu', meaningVi: 'Chào buổi sáng' },
      { prompt: 'ありがとうございます', target: 'ありがとうございます', reading: 'arigatou gozaimasu', meaningVi: 'Cảm ơn rất nhiều' },
    ],
    optimal: [
      { prompt: 'アイスコーヒーを一つください', target: 'アイスコーヒーを一つください', reading: 'aisu koohii o hitotsu kudasai', meaningVi: 'Cho tôi một ly cà phê đá' },
      { prompt: '駅はどこですか', target: '駅はどこですか', reading: 'eki wa doko desu ka', meaningVi: 'Nhà ga ở đâu vậy?' },
    ],
    challenge: [
      { prompt: '今週のスケジュールを確認しましょう', target: '今週のスケジュールを確認しましょう', reading: 'konshuu no sukejuuru o kakunin shimashou', meaningVi: 'Hãy xác nhận lịch tuần này' },
      { prompt: '私の意見では、この方法が効果的です', target: '私の意見では、この方法が効果的です', reading: 'watashi no iken dewa, kono houhou ga koukateki desu', meaningVi: 'Theo ý kiến tôi, cách này hiệu quả' },
    ],
  },
};

export function buildTopicIllustrationSvg(topic: string, style: LearningStyle): string {
  const palette: Record<LearningStyle, { bg: string; accent: string }> = {
    auditory: { bg: '#E0F2FE', accent: '#0284C7' },
    visual: { bg: '#FEF3C7', accent: '#D97706' },
    kinesthetic: { bg: '#DCFCE7', accent: '#16A34A' },
    conversational: { bg: '#FCE7F3', accent: '#DB2777' },
  };
  const { bg, accent } = palette[style];
  const cue = getVisualCueForMeaning(topic, topic);
  const innerSvg = cue.svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  const safeLabel = topic.replace(/[<>&"']/g, '').slice(0, 24);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="96" viewBox="0 0 160 96" role="img" aria-label="${safeLabel}"><rect width="160" height="96" rx="14" fill="${bg}"/><rect x="12" y="16" width="64" height="64" rx="14" fill="${cue.bg}" stroke="${cue.accent}" stroke-opacity="0.35" stroke-width="1.5"/><svg x="20" y="24" width="48" height="48" viewBox="0 0 48 48">${innerSvg}</svg><text x="86" y="45" font-family="sans-serif" font-size="11" font-weight="700" fill="${accent}">${safeLabel.slice(0, 12)}</text><text x="86" y="63" font-family="sans-serif" font-size="10" font-weight="600" fill="#475569">${cue.labelVi.replace(/[<>&"']/g, '').slice(0, 14)}</text></svg>`;
}

export function inferLearnerProfile(lang: ActiveLanguage, preferredTopic?: string): LearnerProfileSummary {
  const state = getLangBrainState(lang);
  const plan = getAdaptiveSessionPlan(lang);
  const band = classifyDifficultyBand(state);

  // Chỉ xếp kỹ năng 'speak' làm thế mạnh conversational khi có lượt ASR chấm thật (chặn mìn speak_shadow từ tự xác nhận — DT2-080)
  const effectiveSpeakTheta = (state.verifiedSpeakAttempts ?? 0) > 0 ? state.theta.speak : Math.min(0, state.theta.speak);
  const entries: Array<[BrainSkill, number]> = [
    ['listen', state.theta.listen],
    ['read', state.theta.read],
    ['write', state.theta.write],
    ['speak', effectiveSpeakTheta],
  ];
  entries.sort((a, b) => b[1] - a[1]);
  const strongest = entries[0][0];

  const skillToStyle: Record<BrainSkill, LearningStyle> = {
    listen: 'auditory',
    read: 'visual',
    write: 'kinesthetic',
    speak: 'conversational',
  };

  const candidates = TOPIC_BY_BAND[band];
  const recommendedTopic = preferredTopic?.trim() || candidates[0];

  return {
    lang,
    learningStyle: skillToStyle[strongest],
    focusSkill: plan.weakestSkill,
    band,
    recommendedTopic,
  };
}

export function generateAdaptiveLesson(lang: ActiveLanguage, preferredTopic?: string): AdaptiveLesson {
  const profile = inferLearnerProfile(lang, preferredTopic);
  const bank = SAMPLE_BANK[lang][profile.band];
  const exerciseKind = STYLE_EXERCISE[profile.learningStyle];
  const svg = buildTopicIllustrationSvg(profile.recommendedTopic, profile.learningStyle);

  const items: AdaptiveLessonItem[] = bank.map((entry, idx) => ({
    id: `ai-${lang}-${profile.band}-${idx + 1}`,
    prompt: entry.prompt,
    target: entry.target,
    pinyinOrReading: entry.reading,
    meaningVi: entry.meaningVi,
    exerciseKind,
    illustrationSvg: svg,
  }));

  return {
    id: `lesson-${lang}-${Date.now()}`,
    lang,
    title: `${profile.recommendedTopic} (${profile.band})`,
    rationaleVi: `Tối ưu cho phong cách ${profile.learningStyle}, tập trung củng cố kỹ năng ${profile.focusSkill}.`,
    profile,
    items,
    createdAt: Date.now(),
  };
}
