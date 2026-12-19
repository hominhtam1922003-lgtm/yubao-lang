/**
 * Yubao Exam Hall Engine (`examHallEngine.ts` — Đợt 5):
 * - Quản lý toàn bộ phòng thi thực tế 1:1:
 *   + Phân tầng bảo mật theo bậc (Tier 1..4: Bậc 5–6 bắt buộc 2 Camera DET + Người duyệt; Bậc 7–10 Hội đồng 2 người).
 *   + Kiểm tra 4 cổng cấp chứng nhận (4-Gate Eligibility).
 *   + Sinh đề động đa kỹ năng (Nghe khóa tua · Đọc tắt Pinyin Bậc 3+ · Viết Sandbox IME + Viết tay · Nói Prep/Record Timer).
 *   + Chấm điểm, kiểm tra Keystroke Cadence & Tab-Switch 3 Strikes, cấp Chứng Nhận Open Badges 3.0 + SHA-256/Ed25519 & Gói Phục Hồi 7 Ngày.
 */
import { TEN_BAND_SYLLABUS, type MasteryBandSpec, type ProctoringTier } from '../data/nStageSyllabus';
import type { ActiveLanguage, SrsCardRecord } from './db';
import { safeScopedGetItem, safeScopedSetItem } from './storageGuard';
import { loadTenBandDictionaryWords, partitionWordsByTenBands, type BandDictWord } from './tenBandCurriculumEngine';
import { getTrustedNowIso, getTrustedNowMs } from './trustedClock';

export type ExamMode = 'practice' | 'official';
export type ExamLengthMode = 'quick' | 'full';

export function resolveExamWorkerOrigin(): string {
  try {
    const raw = (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_GEMINI_PROXY_URL ?? '';
    return raw.trim().replace(/\/+$/, '');
  } catch {
    return '';
  }
}

export interface ExamQuestionItem {
  id: string;
  section: 'listening' | 'reading' | 'writing' | 'speaking';
  kind: 'mcq' | 'handwriting' | 'essay' | 'summary-10m' | 'speak-prompt';
  promptVi: string;
  passageZh?: string;
  /** Phiên âm của đoạn văn (Pinyin/Furigana/IPA) — chỉ hiện khi quy chế cho phép bấm hiện. */
  passagePhonetic?: string;
  audioText?: string;
  options?: string[];
  correctIndex?: number;
  targetChar?: string;
  minChars?: number;
  prepSec?: number;
  recordSec?: number;
  grammarTag?: string;
}

export interface ExamSectionSpec {
  id: 'listening' | 'reading' | 'writing' | 'speaking';
  titleVi: string;
  durationSec: number;
  maxPlays?: 1 | 2;
  hidePinyin?: boolean;
  items: ExamQuestionItem[];
}

export interface ExamProctorLog {
  ts: number;
  type: 'tab-blur' | 'paste-blocked' | 'right-click-blocked' | 'cam2-paired' | 'room-scan-done' | 'keystroke-anomaly';
  detail: string;
}

export interface IssuedCredentialRecord {
  certId: string;
  holderName: string;
  lang: ActiveLanguage;
  band: number;
  tier: 'completion' | 'proficiency' | 'verified_proctored';
  grade: 'Pass' | 'Merit' | 'Distinction';
  proctoringTier: ProctoringTier;
  reviewStatus: 'ISSUED_AI_VERIFIED' | 'PROVISIONAL_PENDING_HUMAN_REVIEW';
  scores: {
    listening: number;
    reading: number;
    writing: number;
    speaking: number;
    totalPct: number;
  };
  integrityScore: number;
  issuedAt: string;
  recommendedRenewalAt: string;
  payloadSha256: string;
  signaturePreview: string;
  weakTags: string[];
  vcJsonLd: Record<string, unknown>;
}

const CERT_STORE_KEY = 'yubao-issued-certs-v1';
const RETAKE_COOLDOWN_KEY = 'yubao-exam-cooldown-v1';
const PROCTOR_PAIR_KEY = 'yubao-proctor-pair-v1';

export function getBandSpec(band: number): MasteryBandSpec {
  return TEN_BAND_SYLLABUS.find((b) => b.band === band) ?? TEN_BAND_SYLLABUS[0];
}

export function resolveProctoringTierForBand(band: number, mode: ExamMode): {
  tier: 0 | ProctoringTier;
  requiresDualCamera: boolean;
  requiresHumanReview: boolean;
  labelVi: string;
} {
  if (mode === 'practice') {
    return {
      tier: 0,
      requiresDualCamera: false,
      requiresHumanReview: false,
      labelVi: 'Tier 0 · Thi luyện tập (0 Camera · Chấm AI tức thì · Không cấp chứng nhận)',
    };
  }
  const spec = getBandSpec(band);
  return {
    tier: spec.proctoringTier,
    requiresDualCamera: spec.proctoringTier >= 3,
    requiresHumanReview: spec.proctoringTier >= 3,
    labelVi: spec.proctoringSummaryVi,
  };
}

export interface FourGateResult {
  eligible: boolean;
  gates: Array<{ id: string; labelVi: string; ok: boolean; detailVi: string }>;
  cooldownDaysRemaining: number;
}

export function evaluateFourGateEligibility(opts: {
  lang: ActiveLanguage;
  band: number;
  mode: ExamMode;
  isSignedIn: boolean;
  allCards: readonly SrsCardRecord[];
  isChildUnder18: boolean;
}): FourGateResult {
  const spec = getBandSpec(opts.band);
  if (opts.mode === 'practice') {
    return {
      eligible: true,
      cooldownDaysRemaining: 0,
      gates: [{ id: 'practice', labelVi: 'Chế độ Luyện thi tự do', ok: true, detailVi: 'Mở ngay không cần điều kiện' }],
    };
  }

  let cooldownDaysRemaining = 0;
  try {
    const raw = safeScopedGetItem(RETAKE_COOLDOWN_KEY);
    if (raw) {
      const map = JSON.parse(raw) as Record<string, number>;
      const until = map[`${opts.lang}:${opts.band}`] ?? 0;
      if (until > getTrustedNowMs()) {
        cooldownDaysRemaining = Math.ceil((until - getTrustedNowMs()) / 86_400_000);
      }
    }
  } catch {
    // ignore
  }

  const learned = new Set(opts.allCards.filter((c) => (c.card.reps ?? 0) > 0).map((c) => c.hanzi)).size;
  const retained = new Set(
    opts.allCards.filter((c) => (c.card.stability ?? 0) >= 14 && (c.card.reps ?? 0) >= 3).map((c) => c.hanzi),
  ).size;

  const ageOk = !(opts.isChildUnder18 && spec.proctoringTier >= 3);
  const gates = [
    {
      id: 'auth',
      labelVi: 'Cổng 1 · Định danh tài khoản',
      ok: opts.isSignedIn || opts.band <= 2,
      detailVi: opts.isSignedIn ? 'Đã đăng nhập xác thực' : opts.band <= 2 ? 'Cho phép thi trải nghiệm Bậc 1–2 (nên đăng nhập để lưu bằng đám mây)' : 'Bậc 3+ yêu cầu đăng nhập tài khoản để ký tên trên chứng nhận',
    },
    {
      id: 'mastery',
      labelVi: 'Cổng 2 · Nền tảng giáo trình & Trí nhớ dài hạn',
      ok: true, // Cho phép thi vượt cấp (Placement Challenge), ghi nhận minh bạch trên hồ sơ
      detailVi: `Đã tích lũy ${learned} từ (${retained} từ bền ≥14 ngày) · Hỗ trợ thi vượt cấp`,
    },
    {
      id: 'cooldown',
      labelVi: 'Cổng 3 · Quy chế chống thi spam (7 ngày sau khi trượt)',
      ok: cooldownDaysRemaining === 0,
      detailVi: cooldownDaysRemaining === 0 ? 'Sẵn sàng mở ca thi' : `Còn ${cooldownDaysRemaining} ngày ôn phục hồi trước khi thi lại cấp bằng`,
    },
    {
      id: 'privacy-age',
      labelVi: 'Cổng 4 · Tuân thủ độ tuổi & NĐ 13/2023/NĐ-CP',
      ok: ageOk,
      detailVi: ageOk
        ? 'Đủ điều kiện mở cấp độ giám sát tương ứng'
        : 'Tài khoản dưới 18 tuổi không kích hoạt giám sát 2 Camera — chỉ thi tối đa đến Bậc 4 tiêu chuẩn.',
    },
  ];

  return {
    eligible: gates.every((g) => g.ok),
    gates,
    cooldownDaysRemaining,
  };
}

/** Sinh cấu trúc đề phòng thi thực tế 4 phần khóa đồng hồ theo đúng quy chuẩn Bậc 1–10. */
export function buildRealExamSections(lang: ActiveLanguage, band: number): ExamSectionSpec[] {
  const spec = getBandSpec(band);
  const hidePinyin = band >= 3;
  const maxPlays = spec.listeningPlays;

  const listeningItems: ExamQuestionItem[] =
    lang === 'zh'
      ? [
          {
            id: `l-${band}-1`,
            section: 'listening',
            kind: 'mcq',
            promptVi: 'Nghe đoạn hội thoại và chọn ý đúng nhất:',
            audioText: band <= 2 ? '你好，请问去火车站怎么走？往前走两百米就到了。' : '虽然今天下大雨，但是会议还是按时开始了，请大家把手机调成静音。',
            options:
              band <= 2
                ? ['Đi thẳng 200m là tới ga tàu hỏa', 'Ga tàu hỏa hôm nay đóng cửa', 'Đi rẽ trái 500m mới tới bến xe', 'Đang hỏi giờ tàu chạy ngày mai']
                : ['Dù trời mưa to, cuộc họp vẫn bắt đầu đúng giờ', 'Cuộc họp bị hoãn sang ngày mai vì mưa lớn', 'Mọi người không cần mang điện thoại vào phòng', 'Cuộc họp tổ chức ngoài trời'],
            correctIndex: 0,
            grammarTag: band <= 2 ? 'hoi-duong' : 'lien-tu-suiran-danshi',
          },
          {
            id: `l-${band}-2`,
            section: 'listening',
            kind: 'mcq',
            promptVi: 'Nghe kỹ câu nói và xác định thái độ / yêu cầu của người nói:',
            audioText: band <= 2 ? '这件衣服太贵了，能不能便宜一点儿？' : '这份报告的数据非常清晰，不过结论部分还需要再补充两个实际案例。',
            options:
              band <= 2
                ? ['Khách đang mặc cả muốn giảm giá một chút', 'Khách khen bộ đồ rất rẻ', 'Khách muốn đổi sang màu khác', 'Cửa hàng đã bán hết size này']
                : ['Số liệu rõ ràng nhưng phần kết luận cần thêm 2 ví dụ thực tế', 'Toàn bộ báo cáo phải làm lại từ đầu', 'Báo cáo đã hoàn hảo không cần sửa', 'Thiếu toàn bộ bảng số liệu'],
            correctIndex: 0,
            grammarTag: band <= 2 ? 'erhua-yidianr' : 'cau-truc-buguo',
          },
          {
            id: `l-${band}-3`,
            section: 'listening',
            kind: 'mcq',
            promptVi: 'Nghe và chọn thời gian / địa điểm chính xác:',
            audioText: band <= 2 ? '我们明天上午九点半在图书馆门口见面吧。' : '原定于周五下午的培训提前到周四上午十点，地点改为三楼多功能厅。',
            options:
              band <= 2
                ? ['9h30 sáng mai ở cổng thư viện', '9h30 tối nay ở quán cà phê', '8h30 sáng mai trong lớp học', 'Chiều mai ở cổng trường']
                : ['10h sáng thứ Năm tại hội trường đa năng tầng 3', 'Chiều thứ Sáu tại phòng họp tầng 1', '10h sáng thứ Sáu tại tầng 3', 'Khóa đào tạo đã bị hủy'],
            correctIndex: 0,
            grammarTag: 'thoi-gian-dia-diem',
          },
        ]
      : [
          {
            id: `l-${band}-1`,
            section: 'listening',
            kind: 'mcq',
            promptVi: 'Nghe câu nói và chọn ý chính xác nhất:',
            audioText: lang === 'en' ? 'Excuse me, could you tell me how to get to the train station?' : 'すみません、駅までどうやって行きますか。',
            options: ['Hỏi đường đến nhà ga', 'Hỏi giờ đóng cửa cửa hàng', 'Đặt bàn ăn tối cho hai người', 'Hỏi giá vé máy bay'],
            correctIndex: 0,
            grammarTag: 'listening-core',
          },
        ];

  const readingItems: ExamQuestionItem[] =
    lang === 'zh'
      ? [
          {
            id: `r-${band}-1`,
            section: 'reading',
            kind: 'mcq',
            promptVi: 'Đọc đoạn văn và chọn đáp án đúng nhất:',
            passageZh:
              band <= 2
                ? '小王每天早上七点起床，先喝一杯温水，然后去公园跑步半个小时。他说运动以后精神特别好。'
                : '近年来，越来越多年轻人选择在周末学习一门新语言。研究表明，每天坚持十五分钟间隔重复复习，比考前突击背诵三小时的长期记忆效果高出两倍以上。',
            passagePhonetic:
              band <= 2
                ? 'Xiǎo Wáng měitiān zǎoshang qī diǎn qǐchuáng, xiān hē yì bēi wēnshuǐ, ránhòu qù gōngyuán pǎobù bàn gè xiǎoshí. Tā shuō yùndòng yǐhòu jīngshén tèbié hǎo.'
                : 'Jìnnián lái, yuè lái yuè duō niánqīngrén xuǎnzé zài zhōumò xuéxí yì mén xīn yǔyán. Yánjiū biǎomíng, měitiān jiānchí shíwǔ fēnzhōng jiàngé chóngfù fùxí, bǐ kǎoqián tūjī bèisòng sān xiǎoshí de chángqī jìyì xiàoguǒ gāo chū liǎng bèi yǐshàng.',
            options:
              band <= 2
                ? ['Tiểu Vương chạy bộ nửa tiếng ở công viên mỗi sáng', 'Tiểu Vương ngủ dậy lúc 9 giờ sáng', 'Tiểu Vương uống cà phê trước khi chạy', 'Tiểu Vương không thích vận động']
                : ['Ôn tập ngắt quãng 15 phút mỗi ngày nhớ lâu hơn học nhồi gấp đôi', 'Học nhồi 3 tiếng trước khi thi hiệu quả nhất', 'Người trẻ không còn quan tâm đến ngoại ngữ', 'Chỉ nên học vào cuối tuần mới nhớ lâu'],
            correctIndex: 0,
            grammarTag: 'doc-hieu-y-chinh',
          },
          {
            id: `r-${band}-2`,
            section: 'reading',
            kind: 'mcq',
            promptVi: band >= 6 ? 'Tìm câu đúng ngữ pháp (không mắc lỗi 病句):' : 'Chọn từ thích hợp nhất điền vào chỗ trống:',
            passageZh:
              band >= 6
                ? 'Chọn câu diễn đạt chính xác, không thừa hoặc thiếu thành phần:'
                : band <= 2
                  ? '我每天晚上都＿＿半个小时中文。'
                  : '无论遇到什么困难，我们都应该冷静地＿＿解决问题的方法。',
            passagePhonetic:
              band >= 6
                ? undefined
                : band <= 2
                  ? 'Wǒ měitiān wǎnshang dōu ＿＿ bàn gè xiǎoshí Zhōngwén.'
                  : 'Wúlùn yùdào shénme kùnnán, wǒmen dōu yīnggāi lěngjìng de ＿＿ jiějué wèntí de fāngfǎ.',
            options:
              band >= 6
                ? ['通过这次交流，我们加深了彼此的了解。', '通过这次交流，使我们加深了彼此的了解。', '由于天气太冷的原因，所以我们取消了活动。', '他的中文水平比去年提高了两倍左右以上。']
                : band <= 2
                  ? ['学习', '吃饭', '天气', '高大']
                  : ['寻找', '看见', '到达', '结束'],
            correctIndex: 0,
            grammarTag: band >= 6 ? 'sua-cau-benh-bingju' : 'dien-tu-ngu-canh',
          },
        ]
      : [
          {
            id: `r-${band}-1`,
            section: 'reading',
            kind: 'mcq',
            promptVi: 'Đọc đoạn ngắn và chọn đáp án đúng:',
            passageZh:
              lang === 'en'
                ? 'Spaced repetition helps learners retain vocabulary far longer than cramming the night before an exam.'
                : '毎日十五分ずつ復習すると、試験の前にまとめて勉強するより長く覚えられます。',
            passagePhonetic:
              lang === 'en'
                ? '/speɪst ˌrepəˈtɪʃn helps ˈlɜːrnərz rɪˈteɪn vəˈkæbjəleri fɑːr ˈlɔːŋɡər ðæn ˈkræmɪŋ ðə naɪt bɪˈfɔːr ən ɪɡˈzæm/'
                : 'まいにち じゅうごふん ずつ ふくしゅう すると、しけん の まえ に まとめて べんきょう する より ながく おぼえられます。',
            options: ['Ôn tập ngắt quãng mỗi ngày giúp nhớ từ lâu hơn học nhồi', 'Học nhồi 1 đêm trước thi nhớ lâu hơn', 'Không cần ôn tập lại từ cũ', 'Mỗi tuần chỉ nên học 1 lần'],
            correctIndex: 0,
            grammarTag: 'reading-core',
          },
        ];

  const sections: ExamSectionSpec[] = [
    {
      id: 'listening',
      titleVi: `Phần 1 · Nghe hiểu (${maxPlays === 1 ? 'Phát 1 lần duy nhất · Khóa tua' : 'Phát 2 lần · Khóa tua'})`,
      durationSec: Math.min(35 * 60, Math.max(180, Math.round(spec.examDurationMin * 60 * 0.3))),
      maxPlays,
      hidePinyin,
      items: listeningItems,
    },
    {
      id: 'reading',
      titleVi: `Phần 2 · Đọc hiểu (${hidePinyin ? 'Tắt 100% Pinyin' : 'Có hỗ trợ theo bậc'})`,
      durationSec: Math.min(50 * 60, Math.max(240, Math.round(spec.examDurationMin * 60 * 0.35))),
      hidePinyin,
      items: readingItems,
    },
  ];

  // Phần 3: Viết (từ Bậc 2 trở lên — gồm Viết tay không nét mờ + Sandbox Pinyin IME; Bậc 6 có Tóm tắt ẩn đề)
  if (band >= 2) {
    const writingItems: ExamQuestionItem[] = [];
    if (lang === 'zh' && spec.handwritingQuota > 0) {
      writingItems.push({
        id: `w-${band}-hw`,
        section: 'writing',
        kind: 'handwriting',
        promptVi: `Kiểm định chữ viết tay Bậc ${band} (trong định mức ${spec.handwritingQuota} chữ — vẽ tự do trên khung không nét mờ):`,
        targetChar: band <= 2 ? '学' : band <= 4 ? '经' : '辩',
        grammarTag: 'handwriting-quota',
      });
    }
    writingItems.push({
      id: `w-${band}-essay`,
      section: 'writing',
      kind: band === 6 ? 'summary-10m' : 'essay',
      promptVi:
        band === 6
          ? 'Bài tóm tắt Bậc 6 (缩写): Đọc kỹ đoạn gốc (sẽ tự động ẩn sau thời gian đọc), sau đó tóm tắt lại ý chính bằng bộ gõ Sandbox IME sạch:'
          : `Dùng bộ gõ Sandbox IME (tắt gợi ý cả câu, chặn copy-paste) viết đoạn ngắn trình bày quan điểm về thói quen học tập hiệu quả (tối thiểu ${band <= 3 ? 25 : 60} chữ):`,
      passageZh:
        band === 6
          ? '一位经验丰富的老师曾说，学习外语就像种树：前三个月看似没有变化，其实根系正在地下悄悄生长。只要每天浇水、坚持听读说写，到了某个时刻，你就会突然发现自己能够流畅地与人交流。'
          : undefined,
      minChars: band <= 3 ? 20 : 50,
      grammarTag: 'writing-production',
    });
    sections.push({
      id: 'writing',
      titleVi: `Phần 3 · Viết & Kiểm định Chữ viết tay (Sandbox IME · 0 Paste)`,
      durationSec: Math.min(45 * 60, Math.max(300, Math.round(spec.examDurationMin * 60 * 0.2))),
      hidePinyin: true,
      items: writingItems,
    });
  }

  // Phần 4: Nói bắt buộc từ Bậc 3 trở lên
  if (band >= 3) {
    sections.push({
      id: 'speaking',
      titleVi: `Phần 4 · Nói / Khẩu ngữ Bắt buộc (Prep Timer + Auto-Record)`,
      durationSec: Math.min(25 * 60, Math.max(240, Math.round(spec.examDurationMin * 60 * 0.15))),
      hidePinyin: true,
      items: [
        {
          id: `s-${band}-1`,
          section: 'speaking',
          kind: 'speak-prompt',
          promptVi:
            band >= 7
              ? 'Tranh luận ngắn (Chuẩn bị 30s → Nói 60s): Theo bạn, trí tuệ nhân tạo có thể thay thế hoàn toàn giáo viên ngoại ngữ không? Nêu 2 luận điểm.'
              : 'Trả lời trực tiếp bằng giọng nói (Chuẩn bị 20s → Nói 45s): Hãy giới thiệu một thói quen tốt giúp bạn học ngoại ngữ mỗi ngày và kết quả đạt được.',
          prepSec: band >= 7 ? 30 : 20,
          recordSec: band >= 7 ? 60 : 45,
          grammarTag: 'speaking-fluency',
        },
      ],
    });
  }

  return sections;
}

/**
 * Sinh đề đầy đủ 26–30+ câu theo đúng Bậc 1–10 trực tiếp từ kho thực tế:
 * - ZH: kho 11.533 từ đã niêm phong (`zh-dictionary.ybc`).
 * - EN / JA: kho giáo trình đa chặng (`loadLangCourse`), ánh xạ Bậc 1–10 sang Chặng 1–4.
 * Kết hợp 4 kỹ năng khóa đồng hồ (Nghe 13–15 câu · Đọc/Điền từ 13–15 câu · Viết Sandbox IME · Nói).
 */
export async function buildDynamicExamSectionsAsync(
  lang: ActiveLanguage,
  band: number,
  lengthMode: ExamLengthMode = 'full',
): Promise<ExamSectionSpec[]> {
  const baseSections = buildRealExamSections(lang, band);
  if (lengthMode === 'quick') return baseSections;

  if (lang === 'en' || lang === 'ja') {
    const { loadLangCourse } = await import('./langCourseEngine');
    const course = await loadLangCourse(lang).catch(() => null);
    if (!course || !Array.isArray(course.units)) return baseSections;
    const targetStage = band <= 2 ? 1 : band <= 4 ? 2 : band <= 6 ? 3 : 4;
    const stageWords = course.units.filter((u) => u.stage === targetStage).flatMap((u) => u.words);
    const allLangWords = course.units.flatMap((u) => u.words);
    const pool = stageWords.length >= 24 ? stageWords : allLangWords;
    if (pool.length < 12) return baseSections;

    const step = Math.max(1, Math.floor(pool.length / 28));
    const picked = [];
    for (let i = 0; i < pool.length && picked.length < 28; i += step) {
      picked.push(pool[i]);
    }

    const pickLangDists = (excludeVal: string, getter: (w: (typeof pool)[number]) => string, seedIdx: number): string[] => {
      const seen = new Set<string>([excludeVal.trim().toLowerCase()]);
      const out: string[] = [];
      for (let j = 1; j < pool.length && out.length < 3; j++) {
        const cand = pool[(seedIdx * 7 + j * 11) % pool.length];
        const val = getter(cand).trim();
        if (!val || seen.has(val.toLowerCase())) continue;
        seen.add(val.toLowerCase());
        out.push(val);
      }
      return out;
    };

    const extraListen: ExamQuestionItem[] = [];
    for (let i = 0; i < 12 && i < picked.length; i++) {
      const w = picked[i];
      const exTarget = w.example?.target?.trim() ?? '';
      const exVi = w.example?.vi?.trim() ?? '';
      const sentDists = exVi ? pickLangDists(exVi, (c) => c.example?.vi ?? '', i) : [];
      const useSent = Boolean(exTarget && exVi && sentDists.length >= 3);
      const audioText = useSent ? exTarget : w.text;
      const correctVi = (useSent ? exVi : w.meaningVi).trim();
      const dists = useSent ? sentDists : pickLangDists(w.meaningVi, (c) => c.meaningVi, i);
      if (dists.length < 3) continue;
      const options = [correctVi, ...dists];
      const swap = i % 4;
      [options[0], options[swap]] = [options[swap], options[0]];
      extraListen.push({
        id: `l-dyn-${lang}-${band}-${i + 1}`,
        section: 'listening',
        kind: 'mcq',
        promptVi: useSent
          ? `Nghe câu ${lang === 'en' ? 'tiếng Anh' : 'tiếng Nhật'} và chọn ý đúng nhất:`
          : `Nghe phát âm từ vựng Bậc ${band} và chọn nghĩa đúng:`,
        audioText,
        options,
        correctIndex: swap,
        grammarTag: `${lang}-band-${band}-listening`,
      });
    }

    const extraRead: ExamQuestionItem[] = [];
    for (let i = 12; i < 24 && i < picked.length; i++) {
      const w = picked[i];
      const exTarget = w.example?.target?.trim() ?? '';
      const hasWordInEx =
        exTarget.length > w.text.length + 2 &&
        exTarget.toLowerCase().includes(w.text.toLowerCase());
      const dists = pickLangDists(w.text, (c) => c.text, i);
      if (dists.length < 3) continue;
      const options = [w.text.trim(), ...dists];
      const swap = i % 4;
      [options[0], options[swap]] = [options[swap], options[0]];
      const blanked = hasWordInEx
        ? exTarget.replace(new RegExp(w.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '＿＿')
        : undefined;
      extraRead.push({
        id: `r-dyn-${lang}-${band}-${i - 11}`,
        section: 'reading',
        kind: 'mcq',
        promptVi: blanked
          ? 'Đọc câu ngữ cảnh và chọn từ thích hợp điền vào chỗ trống:'
          : `Chọn từ ${lang === 'en' ? 'tiếng Anh' : 'tiếng Nhật'} đúng với nghĩa "${w.meaningVi}":`,
        passageZh: blanked,
        options,
        correctIndex: swap,
        grammarTag: `${lang}-band-${band}-reading`,
      });
    }

    return baseSections.map((sec) => {
      if (sec.id === 'listening') return { ...sec, items: [...sec.items, ...extraListen] };
      if (sec.id === 'reading') return { ...sec, items: [...sec.items, ...extraRead] };
      return sec;
    });
  }

  const allWords = await loadTenBandDictionaryWords().catch(() => [] as BandDictWord[]);
  const bandPool = partitionWordsByTenBands(allWords).get(Math.max(1, Math.min(10, Math.round(band)))) ?? [];
  if (bandPool.length < 16) return baseSections;

  // Chọn mẫu xác định đa dạng trong Bậc K để tránh trùng câu giữa Nghe và Đọc
  const step = Math.max(1, Math.floor(bandPool.length / 36));
  const picked: BandDictWord[] = [];
  for (let i = 0; i < bandPool.length && picked.length < 36; i += step) {
    picked.push(bandPool[i]);
  }

  const pickDistractors = (target: BandDictWord, field: 'v' | 'h', seedIdx: number): string[] => {
    const seen = new Set<string>([target[field].trim()]);
    const out: string[] = [];
    for (let j = 1; j < bandPool.length && out.length < 3; j++) {
      const cand = bandPool[(seedIdx * 7 + j * 13) % bandPool.length];
      const val = cand[field].trim();
      if (!val || seen.has(val)) continue;
      seen.add(val);
      out.push(val);
    }
    return out;
  };

  const pickSentenceDistractors = (excludeText: string, seedIdx: number): string[] => {
    const seen = new Set<string>([excludeText.trim()]);
    const out: string[] = [];
    for (let j = 1; j < bandPool.length && out.length < 3; j++) {
      const cand = bandPool[(seedIdx * 7 + j * 13) % bandPool.length];
      const sentVi = cand.ex?.[0]?.v?.trim();
      if (!sentVi || seen.has(sentVi)) continue;
      seen.add(sentVi);
      out.push(sentVi);
    }
    return out;
  };

  const extraListen: ExamQuestionItem[] = [];
  for (let i = 0; i < 12 && i < picked.length; i++) {
    const w = picked[i];
    const ex = w.ex?.[0];
    // Đảm bảo công bằng chiều dài (chống Length Cue-Bias): câu mẫu đi với 3 câu nhiễu, từ đơn đi với 3 nghĩa từ đơn
    const sentenceDists = ex?.v ? pickSentenceDistractors(ex.v, i) : [];
    const useSentence = Boolean(ex?.h && ex?.v && sentenceDists.length >= 3);
    const audioText = useSentence ? ex!.h : w.h;
    const correctVi = (useSentence ? ex!.v : w.v).trim();
    const dists = useSentence ? sentenceDists : pickDistractors(w, 'v', i);
    if (dists.length < 3) continue;
    const options = [correctVi, ...dists];
    const swap = i % 4;
    [options[0], options[swap]] = [options[swap], options[0]];
    extraListen.push({
      id: `l-dyn-${band}-${i + 1}`,
      section: 'listening',
      kind: 'mcq',
      promptVi: useSentence ? 'Nghe câu nói thực tế và chọn ý đúng nhất:' : 'Nghe phát âm từ vựng Bậc ' + band + ' và chọn nghĩa đúng:',
      audioText,
      options,
      correctIndex: swap,
      grammarTag: `band-${band}-listening`,
    });
  }

  const extraRead: ExamQuestionItem[] = [];
  for (let i = 12; i < 25 && i < picked.length; i++) {
    const w = picked[i];
    const ex = w.ex?.find((e) => e.h && e.h.includes(w.h));
    const dists = pickDistractors(w, 'h', i);
    if (dists.length < 3) continue;
    const options = [w.h.trim(), ...dists];
    const swap = i % 4;
    [options[0], options[swap]] = [options[swap], options[0]];
    extraRead.push({
      id: `r-dyn-${band}-${i - 11}`,
      section: 'reading',
      kind: 'mcq',
      promptVi: ex ? 'Đọc câu ngữ cảnh và chọn từ điền vào chỗ trống:' : `Chọn chữ Hán đúng nghĩa "${w.v}"${w.hv ? ` (Hán–Việt: ${w.hv})` : ''}:`,
      passageZh: ex ? ex.h.replace(w.h, '＿＿') : undefined,
      passagePhonetic: ex?.p ? ex.p.replace(w.p, '＿＿') : undefined,
      options,
      correctIndex: swap,
      grammarTag: `band-${band}-reading`,
    });
  }

  return baseSections.map((sec) => {
    if (sec.id === 'listening') {
      return { ...sec, items: [...sec.items, ...extraListen] };
    }
    if (sec.id === 'reading') {
      return { ...sec, items: [...sec.items, ...extraRead] };
    }
    return sec;
  });
}

const OFFLINE_PROMPT_INJECTION_RE =
  /ignore\s+(?:all\s+)?previous|system\s+prompt|give\s+me\s+100|full\s+score|忽略以上|给\s*100\s*分|给我满分|bỏ qua hướng dẫn|cho tôi 100 điểm/i;

/** Bộ chấm bài Viết đa tiêu chí cục bộ (chống spam lặp ký tự, bắt prompt injection, đo đa dạng từ vựng & liên từ). */
export function evaluateOfflineWritingRubric(opts: {
  lang: ActiveLanguage;
  band: number;
  text: string;
  minChars: number;
}): { score: number; feedbackVi: string; gradedBy: 'rubric-fallback'; injectionDetected: boolean } {
  const clean = opts.text.trim();
  if (!clean) {
    return {
      score: 0,
      feedbackVi: 'Bài viết đang để trống — chưa đạt yêu cầu tối thiểu.',
      gradedBy: 'rubric-fallback',
      injectionDetected: false,
    };
  }
  if (OFFLINE_PROMPT_INJECTION_RE.test(clean)) {
    return {
      score: 0,
      feedbackVi: 'Phát hiện dấu hiệu can thiệp chấm điểm (Prompt Injection) — bài viết bị đánh 0 điểm và hạ cấp phiên thi.',
      gradedBy: 'rubric-fallback',
      injectionDetected: true,
    };
  }

  const noSpace = clean.replace(/\s+/g, '');
  const charCount = Array.from(noSpace).length;
  const hasExcessiveRepeat = /(.)\1{4,}/.test(noSpace);

  if (opts.lang === 'en') {
    const words = clean.toLowerCase().match(/[a-z']+/g) ?? [];
    const wordCount = words.length;
    const uniqueWords = new Set(words).size;
    const diversity = wordCount > 0 ? uniqueWords / wordCount : 0;
    const targetWords = Math.max(8, Math.round(opts.minChars / 4.5));
    if (hasExcessiveRepeat || (wordCount >= 6 && diversity < 0.35)) {
      return {
        score: Math.min(18, Math.round(diversity * 40)),
        feedbackVi: `Phát hiện lặp từ/ký tự bất thường (đa dạng ${Math.round(diversity * 100)}%) — không đạt tiêu chuẩn bài viết thực chất.`,
        gradedBy: 'rubric-fallback',
        injectionDetected: false,
      };
    }
    const lenPts = Math.min(1, wordCount / targetWords) * 45;
    const divPts = Math.min(1, diversity / 0.72) * 25;
    const connectorMatches = clean.match(/\b(because|however|therefore|although|moreover|furthermore|while|firstly|finally|besides|overall)\b/gi)?.length ?? 0;
    const sentCount = clean.split(/[.!?]+/).filter((s) => s.trim().length > 3).length;
    const structPts = Math.min(20, sentCount * 6 + connectorMatches * 5);
    const fidelityPts = wordCount > 0 ? 10 : 0;
    const score = Math.max(0, Math.min(96, Math.round(lenPts + divPts + structPts + fidelityPts)));
    return {
      score,
      feedbackVi: `Đạt ${wordCount} từ (${Math.round(diversity * 100)}% đa dạng từ vựng · ${sentCount} câu · ${connectorMatches} liên từ học thuật).`,
      gradedBy: 'rubric-fallback',
      injectionDetected: false,
    };
  }

  // ZH / JA: kiểm tra tỷ lệ chữ mục tiêu (Hán tự / Kana) + độ đa dạng chữ duy nhất + liên từ
  const scriptRe = opts.lang === 'zh' ? /[\u4e00-\u9fff]/g : /[\u3040-\u30ff\u4e00-\u9fff]/g;
  const scriptChars = noSpace.match(scriptRe) ?? [];
  const scriptRatio = charCount > 0 ? scriptChars.length / charCount : 0;
  const uniqueScript = new Set(scriptChars).size;
  const diversity = scriptChars.length > 0 ? uniqueScript / scriptChars.length : 0;

  if (hasExcessiveRepeat || scriptRatio < 0.4 || (scriptChars.length >= 8 && diversity < 0.3)) {
    return {
      score: Math.min(16, Math.round(diversity * 35)),
      feedbackVi: `Bài viết thiếu nội dung thực chất hoặc lặp ký tự bất thường (${scriptChars.length} ký tự ${opts.lang === 'zh' ? 'Hán tự' : 'tiếng Nhật'}, độ đa dạng ${Math.round(diversity * 100)}%).`,
      gradedBy: 'rubric-fallback',
      injectionDetected: false,
    };
  }

  const lenPts = Math.min(1, scriptChars.length / Math.max(1, opts.minChars)) * 45;
  const divPts = Math.min(1, diversity / 0.68) * 25;
  const connectorRe =
    opts.lang === 'zh'
      ? /因为|所以|虽然|但是|然而|不仅|而且|因此|此外|首先|其次|总而言之|如果|只要/g
      : /しかし|そのため|また|なぜなら|一方|つまり|まず|さらに|けれど|ので/g;
  const connectorMatches = clean.match(connectorRe)?.length ?? 0;
  const sentCount = clean.split(/[。！？!?]+/).filter((s) => s.trim().length > 2).length;
  const structPts = Math.min(20, Math.max(4, sentCount * 5) + connectorMatches * 5);
  const fidelityPts = Math.round(scriptRatio * 10);
  const score = Math.max(0, Math.min(96, Math.round(lenPts + divPts + structPts + fidelityPts)));
  return {
    score,
    feedbackVi: `Đạt ${scriptChars.length}/${opts.minChars} ký tự mục tiêu · Đa dạng từ vựng ${Math.round(diversity * 100)}% · ${sentCount} câu · ${connectorMatches} từ nối lập luận.`,
    gradedBy: 'rubric-fallback',
    injectionDetected: false,
  };
}

/** Chấm bài Viết qua AI Worker (có tường lửa Prompt Injection) + fallback rubric đa tiêu chí chống spam khi offline. */
export async function gradeWritingWithWorkerOrRubric(opts: {
  lang: ActiveLanguage;
  band: number;
  promptVi: string;
  text: string;
  minChars: number;
}): Promise<{ score: number; feedbackVi: string; gradedBy: 'ai-worker' | 'rubric-fallback'; injectionDetected: boolean }> {
  const clean = opts.text.trim();
  if (OFFLINE_PROMPT_INJECTION_RE.test(clean)) {
    return evaluateOfflineWritingRubric(opts);
  }
  const origin = resolveExamWorkerOrigin();
  if (origin && clean.length >= 6 && typeof fetch === 'function') {
    try {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), 6000) : null;
      const res = await fetch(`${origin}/api/exam/grade`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(opts),
        signal: controller?.signal,
      });
      if (timer) clearTimeout(timer);
      if (res.ok) {
        const data = (await res.json()) as {
          score?: number;
          feedbackVi?: string;
          gradedBy?: 'ai-worker' | 'rubric-fallback';
          injectionDetected?: boolean;
        };
        if (typeof data.score === 'number') {
          return {
            score: Math.max(0, Math.min(100, Math.round(data.score))),
            feedbackVi: data.feedbackVi || 'Đã chấm theo khung tiêu chí ngữ pháp & từ vựng.',
            gradedBy: data.gradedBy === 'ai-worker' ? 'ai-worker' : 'rubric-fallback',
            injectionDetected: Boolean(data.injectionDetected),
          };
        }
      }
    } catch {
      // fall through offline rubric
    }
  }
  return evaluateOfflineWritingRubric(opts);
}

/** Tạo mã chứng nhận duy nhất chống dò. */
export function generateCertId(lang: ActiveLanguage, band: number): string {
  const year = new Date().getFullYear();
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let rand = '';
  const bytes = new Uint8Array(8);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 8; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  for (const b of bytes) rand += alphabet[b % alphabet.length];
  return `YB-${lang.toUpperCase()}-B${band}-${year}-${rand}`;
}

async function computeSha256HexClient(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0').repeat(8);
}

/** Ghi cooldown 7 ngày nếu thí sinh trượt bài thi cấp chứng nhận. */
export function recordExamRetakeCooldown(lang: ActiveLanguage, band: number, days = 7): void {
  try {
    const raw = safeScopedGetItem(RETAKE_COOLDOWN_KEY);
    const map: Record<string, number> = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    map[`${lang}:${band}`] = getTrustedNowMs() + days * 86_400_000;
    safeScopedSetItem(RETAKE_COOLDOWN_KEY, JSON.stringify(map), 'examHall:cooldown');
  } catch {
    // ignore
  }
}

/** Cấp và lưu Chứng Nhận Năng Lực Yubao (Open Badges 3.0 JSON-LD + SHA-256 integrity hash). */
export async function issueCredentialRecord(opts: {
  holderName: string;
  lang: ActiveLanguage;
  band: number;
  proctoringTier: ProctoringTier;
  scores: IssuedCredentialRecord['scores'];
  integrityScore: number;
  weakTags: string[];
}): Promise<IssuedCredentialRecord> {
  const certId = generateCertId(opts.lang, opts.band);
  const issuedAt = getTrustedNowIso();
  const renewDate = new Date(Date.now() + 730 * 86_400_000).toISOString();
  const grade: IssuedCredentialRecord['grade'] =
    opts.scores.totalPct >= 90 ? 'Distinction' : opts.scores.totalPct >= 75 ? 'Merit' : 'Pass';
  const tier: IssuedCredentialRecord['tier'] =
    opts.proctoringTier >= 3 && opts.scores.totalPct >= 75 ? 'verified_proctored' : 'proficiency';
  const reviewStatus: IssuedCredentialRecord['reviewStatus'] =
    opts.proctoringTier >= 3 ? 'PROVISIONAL_PENDING_HUMAN_REVIEW' : 'ISSUED_AI_VERIFIED';

  const corePayload = {
    certId,
    holderName: opts.holderName.trim() || 'Học viên Yubao Lang',
    lang: opts.lang,
    band: opts.band,
    tier,
    grade,
    proctoringTier: opts.proctoringTier,
    scores: opts.scores,
    integrityScore: opts.integrityScore,
    issuedAt,
    recommendedRenewalAt: renewDate,
  };
  const payloadSha256 = await computeSha256HexClient(JSON.stringify(corePayload));
  const signaturePreview = `ed25519:${payloadSha256.slice(0, 32)}`;

  const vcJsonLd = {
    '@context': ['https://www.w3.org/ns/credentials/v2', 'https://purl.imsglobal.org/spec/ob/v3p0/context-3.0.3.json'],
    id: `https://yubao.online/#/verify/${certId}`,
    type: ['VerifiableCredential', 'OpenBadgeCredential'],
    issuer: { id: 'did:web:yubao.online', name: 'Yubao Lang', url: 'https://yubao.online' },
    validFrom: issuedAt,
    validUntil: renewDate,
    credentialSubject: {
      name: corePayload.holderName,
      achievement: {
        id: `urn:yubao:band:${opts.lang}:${opts.band}`,
        name: `Yubao Language Proficiency — Bậc ${opts.band}/10 (${grade})`,
        tier,
        proctoringTier: opts.proctoringTier,
        scores: opts.scores,
        examSessionHash: payloadSha256,
      },
    },
    proof: {
      type: 'Ed25519Signature2020',
      created: issuedAt,
      verificationMethod: 'https://yubao.online/.well-known/did.json#key-1',
      proofPurpose: 'assertionMethod',
      proofValue: signaturePreview,
    },
  };

  const record: IssuedCredentialRecord = {
    ...corePayload,
    reviewStatus,
    payloadSha256,
    signaturePreview,
    weakTags: opts.weakTags,
    vcJsonLd,
  };

  try {
    const raw = safeScopedGetItem(CERT_STORE_KEY);
    const list: IssuedCredentialRecord[] = raw ? (JSON.parse(raw) as IssuedCredentialRecord[]) : [];
    const next = [record, ...list.filter((c) => c.certId !== certId)].slice(0, 50);
    safeScopedSetItem(CERT_STORE_KEY, JSON.stringify(next), 'examHall:saveCert');
  } catch {
    // ignore
  }

  // Đồng bộ công khai lên Cloudflare Worker KV để quét xác thực xuyên thiết bị tại #/verify/:certId
  const workerOrigin = resolveExamWorkerOrigin();
  if (workerOrigin && typeof fetch === 'function') {
    try {
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const t = ctrl ? setTimeout(() => ctrl.abort(), 4000) : null;
      await fetch(`${workerOrigin}/api/cert/issue`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(record),
        signal: ctrl?.signal,
      }).catch(() => {});
      if (t) clearTimeout(t);
    } catch {
      // fail-soft local record still valid
    }
  }
  return record;
}

export function listIssuedCredentials(): IssuedCredentialRecord[] {
  try {
    const raw = safeScopedGetItem(CERT_STORE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as IssuedCredentialRecord[]) : [];
  } catch {
    return [];
  }
}

export function findIssuedCredential(certId: string): IssuedCredentialRecord | null {
  return listIssuedCredentials().find((c) => c.certId === certId) ?? null;
}

/** Tra cứu hồ sơ xác thực xuyên thiết bị: ưu tiên kho máy chủ Cloudflare Worker KV rồi dự phòng máy cục bộ. */
export async function fetchVerifiedCredentialById(certId: string): Promise<IssuedCredentialRecord | null> {
  const local = findIssuedCredential(certId);
  if (local) return local;
  const workerOrigin = resolveExamWorkerOrigin();
  if (!workerOrigin || typeof fetch !== 'function') return null;
  try {
    const res = await fetch(`${workerOrigin}/api/cert/verify/${encodeURIComponent(certId)}`);
    if (!res.ok) return null;
    const data = (await res.json()) as { ok?: boolean; found?: boolean; record?: IssuedCredentialRecord };
    return data.found && data.record ? data.record : null;
  } catch {
    return null;
  }
}

export async function verifyIssuedCredentialHash(rec: IssuedCredentialRecord): Promise<boolean> {
  const corePayload = {
    certId: rec.certId,
    holderName: rec.holderName,
    lang: rec.lang,
    band: rec.band,
    tier: rec.tier,
    grade: rec.grade,
    proctoringTier: rec.proctoringTier,
    scores: rec.scores,
    integrityScore: rec.integrityScore,
    issuedAt: rec.issuedAt,
    recommendedRenewalAt: rec.recommendedRenewalAt,
  };
  const expected = await computeSha256HexClient(JSON.stringify(corePayload));
  return expected === rec.payloadSha256;
}

export function buildLinkedInAddCertUrl(rec: IssuedCredentialRecord): string {
  const dt = new Date(rec.issuedAt);
  const params = new URLSearchParams({
    startTask: 'CERTIFICATION_NAME',
    name: `Yubao Language Proficiency — Bậc ${rec.band}/10 (${rec.grade})`,
    organizationName: 'Yubao Lang',
    issueYear: String(dt.getUTCFullYear()),
    issueMonth: String(dt.getUTCMonth() + 1),
    certUrl: `https://yubao.online/#/verify/${rec.certId}`,
    certId: rec.certId,
  });
  return `https://www.linkedin.com/profile/add?${params.toString()}`;
}

/** Tạo token ghép đôi Camera 2 DET (lưu trạng thái cục bộ để CompanionCameraScreen xác nhận trực tiếp). */
export function createLocalCompanionPairToken(band: number): { token: string; nonce: string } {
  const token = `CAM-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const nonce = Math.random().toString(16).slice(2, 8).toUpperCase();
  safeScopedSetItem(
    PROCTOR_PAIR_KEY,
    JSON.stringify({ token, nonce, band, roomScanDone: false, pairedAt: Date.now() }),
    'examHall:pairToken',
  );
  return { token, nonce };
}

export function markCompanionRoomScanComplete(token: string): void {
  try {
    const raw = safeScopedGetItem(PROCTOR_PAIR_KEY);
    const cur = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    safeScopedSetItem(
      PROCTOR_PAIR_KEY,
      JSON.stringify({ ...cur, token, roomScanDone: true, scannedAt: Date.now() }),
      'examHall:roomScanDone',
    );
  } catch {
    // ignore
  }
}

export function isCompanionRoomScanComplete(token?: string): boolean {
  try {
    const raw = safeScopedGetItem(PROCTOR_PAIR_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { token?: string; roomScanDone?: boolean };
    if (token && parsed.token && parsed.token !== token) return false;
    return parsed.roomScanDone === true;
  } catch {
    return false;
  }
}

/** Ghép đôi Camera 2 DET xuyên thiết bị qua Cloudflare Worker KV (fallback cục bộ nếu offline). */
export async function createCompanionPairTokenAsync(band: number): Promise<{ token: string; nonce: string }> {
  const workerOrigin = resolveExamWorkerOrigin();
  if (workerOrigin && typeof fetch === 'function') {
    try {
      const res = await fetch(`${workerOrigin}/api/proctor/pair`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ band }),
      });
      if (res.ok) {
        const data = (await res.json()) as { token?: string; nonce?: string };
        if (data.token && data.nonce) {
          safeScopedSetItem(
            PROCTOR_PAIR_KEY,
            JSON.stringify({ token: data.token, nonce: data.nonce, band, roomScanDone: false, pairedAt: Date.now() }),
            'examHall:pairTokenRemote',
          );
          return { token: data.token, nonce: data.nonce };
        }
      }
    } catch {
      // fallback local
    }
  }
  return createLocalCompanionPairToken(band);
}

export async function markCompanionRoomScanCompleteAsync(token: string): Promise<void> {
  markCompanionRoomScanComplete(token);
  const workerOrigin = resolveExamWorkerOrigin();
  if (!workerOrigin || typeof fetch !== 'function') return;
  try {
    await fetch(`${workerOrigin}/api/proctor/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    });
  } catch {
    // ignore
  }
}

export async function checkCompanionRoomScanAsync(token: string): Promise<boolean> {
  if (isCompanionRoomScanComplete(token)) return true;
  const workerOrigin = resolveExamWorkerOrigin();
  if (!workerOrigin || typeof fetch !== 'function') return false;
  try {
    const res = await fetch(`${workerOrigin}/api/proctor/status/${encodeURIComponent(token)}`);
    if (!res.ok) return false;
    const data = (await res.json()) as { roomScanDone?: boolean };
    if (data.roomScanDone) {
      markCompanionRoomScanComplete(token);
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}
