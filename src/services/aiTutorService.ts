/**
 * Phòng Hội Thoại Thực Chiến & Giải Thích Lỗi Sai Sâu (`aiTutorService.ts`):
 * - Chạy 100% bằng kho giải thích bẫy ngữ pháp `.ybc` đã kiểm duyệt + bộ phân tích đối chiếu
 *   Việt–Trung/Anh/Nhật + kịch bản hội thoại đóng gói sẵn (0 call AI live, 0đ vận hành, < 5ms).
 */
import type { ActiveLanguage } from './db';
import {
  checkAndRecordTutorRateLimit,
  detectSplitTurnSmuggling,
  GUARDRAIL_REFUSAL_VI,
  inspectTutorMessage,
  MAX_TURNS_PER_SCENARIO,
  recordSecurityStrike,
} from './aiGuardrail';
import { matchPrebakedTrapExplanation } from './prebakedTraps';
import { levenshtein } from './translationGrader';

export function getGeminiEngineSummary(): { active: boolean; mode: 'prebaked-offline' } {
  return {
    active: false,
    mode: 'prebaked-offline',
  };
}

export interface AiScenario {
  id: string;
  lang: ActiveLanguage;
  level: string;
  titleVi: string;
  roleVi: string;
  npcName: string;
  openingTarget: string;
  openingReading?: string;
  openingVi: string;
  turns: Array<{
    keywords: string[];
    npcTarget: string;
    npcReading?: string;
    npcVi: string;
    suggestions: Array<{ target: string; reading?: string; vi: string }>;
  }>;
}

export const AI_SCENARIOS: AiScenario[] = [
  // TIẾNG TRUNG
  {
    id: 'zh-cafe',
    lang: 'zh',
    level: 'HSK 1–2',
    titleVi: 'Gọi trà sữa tại Thượng Hải',
    roleVi: 'Nhân viên quán trà sữa thân thiện',
    npcName: 'Tiểu Mỹ (小美)',
    openingTarget: '你好！欢迎光临，请问你想喝点什么？',
    openingReading: 'Nǐ hǎo! Huān yíng guāng lín, qǐng wèn nǐ xiǎng hē diǎn shén me?',
    openingVi: 'Xin chào! Chào mừng quý khách, bạn muốn uống gì ạ?',
    turns: [
      {
        keywords: ['茶', '奶茶', '咖啡', '水', '要', '喝', 'cha', 'kafei'],
        npcTarget: '好的！请问要冰的还是热的？要少糖吗？',
        npcReading: 'Hǎo de! Qǐng wèn yào bīng de hái shi rè de? Yào shǎo táng ma?',
        npcVi: 'Dạ được ạ! Bạn dùng đá hay nóng? Có lấy ít đường không ạ?',
        suggestions: [
          { target: '我要一杯冰奶茶，少糖。', reading: 'Wǒ yào yī bēi bīng nǎi chá, shǎo táng.', vi: 'Cho tôi một ly trà sữa đá, ít đường.' },
          { target: '我要热的咖啡，谢谢。', reading: 'Wǒ yào rè de kā fēi, xiè xie.', vi: 'Tôi lấy cà phê nóng, cảm ơn.' },
        ],
      },
      {
        keywords: ['冰', '热', '糖', '多', '少', '块', '钱', 'bing', 're'],
        npcTarget: '一共二十五块钱，支持手机支付。请稍等两分钟！',
        npcReading: 'Yī gòng èr shí wǔ kuài qián, zhī chí shǒu jī zhī fù. Qǐng shāo děng liǎng fēn zhōng!',
        npcVi: 'Tổng cộng 25 tệ, có hỗ trợ thanh toán điện thoại. Vui lòng đợi 2 phút ạ!',
        suggestions: [
          { target: '好的，我用手机付钱。谢谢你！', reading: 'Hǎo de, wǒ yòng shǒu jī fù qián. Xiè xie nǐ!', vi: 'Được, tôi trả bằng điện thoại. Cảm ơn bạn!' },
        ],
      },
    ],
  },
  {
    id: 'zh-interview',
    lang: 'zh',
    level: 'HSK 3–4',
    titleVi: 'Phỏng vấn làm việc công ty Trung Quốc',
    roleVi: 'Trưởng phòng Nhân sự',
    npcName: 'Giám đốc Vương (王经理)',
    openingTarget: '你好！请先简单介绍一下你自己吧。',
    openingReading: 'Nǐ hǎo! Qǐng xiān jiǎn dān jiè shào yī xià nǐ zì jǐ ba.',
    openingVi: 'Chào bạn! Trước hết hãy giới thiệu ngắn gọn về bản thân bạn nhé.',
    turns: [
      {
        keywords: ['叫', '越南', '工作', '学习', '年', '我'],
        npcTarget: '很不错！你为什么想加入我们公司呢？',
        npcReading: 'Hěn bù cuò! Nǐ wèi shén me xiǎng jiā rù wǒ men gōng sī ne?',
        npcVi: 'Rất tốt! Tại sao bạn muốn gia nhập công ty chúng tôi?',
        suggestions: [
          { target: '因为贵公司发展很快，我希望在这里不断进步。', reading: 'Yīn wèi guì gōng sī fā zhǎn hěn kuài, wǒ xī wàng zài zhè lǐ bù duàn jìn bù.', vi: 'Vì quý công ty phát triển nhanh, tôi mong không ngừng tiến bộ tại đây.' },
        ],
      },
      {
        keywords: ['因为', '希望', '喜欢', '发展', '学习', '团队'],
        npcTarget: '非常感谢你的回答！下周我们会通知你面试结果。',
        npcReading: 'Fēi cháng gǎn xiè nǐ de huí dá! Xià zhōu wǒ men huì tōng zhī nǐ miàn shì jié guǒ.',
        npcVi: 'Cảm ơn câu trả lời của bạn rất nhiều! Tuần sau chúng tôi sẽ báo kết quả phỏng vấn.',
        suggestions: [
          { target: '谢谢王经理，期待您的好消息！', reading: 'Xiè xie Wáng jīng lǐ, qī dài nín de hǎo xiāo xi!', vi: 'Cảm ơn Giám đốc Vương, mong nhận tin vui từ anh!' },
        ],
      },
    ],
  },
  // TIẾNG ANH
  {
    id: 'en-cafe',
    lang: 'en',
    level: 'CEFR A1–A2',
    titleVi: 'Gọi đồ uống ở quán cà phê London',
    roleVi: 'Barista thân thiện',
    npcName: 'Emma',
    openingTarget: 'Hi there! Welcome in. What can I get started for you today?',
    openingVi: 'Chào bạn! Mời vào. Hôm nay mình có thể pha món gì cho bạn?',
    turns: [
      {
        keywords: ['coffee', 'latte', 'tea', 'water', 'like', 'want', 'please', 'cup'],
        npcTarget: 'Great choice! Would you like that hot or iced, and for here or to go?',
        npcVi: 'Lựa chọn tuyệt vời! Bạn muốn uống nóng hay đá, và dùng tại quán hay mang đi?',
        suggestions: [
          { target: "I'd like an iced latte to go, please.", vi: 'Cho tôi một ly latte đá mang đi nhé.' },
          { target: 'Hot green tea for here, please.', vi: 'Trà xanh nóng uống tại quán nhé.' },
        ],
      },
      {
        keywords: ['hot', 'iced', 'here', 'go', 'card', 'pay', 'thanks'],
        npcTarget: 'Perfect! That will be four pounds fifty. You can tap your card right here.',
        npcVi: 'Chuẩn luôn! Tổng là 4.5 bảng. Bạn chạm thẻ ngay đây nhé.',
        suggestions: [
          { target: 'Sure, here you go. Thank you so much!', vi: 'Vâng, của bạn đây. Cảm ơn nhiều nhé!' },
        ],
      },
    ],
  },
  {
    id: 'en-interview',
    lang: 'en',
    level: 'CEFR B1–B2',
    titleVi: 'Phỏng vấn vị trí Quốc tế',
    roleVi: 'Hiring Manager',
    npcName: 'David',
    openingTarget: 'Thanks for joining us today! Could you tell me a bit about your background and strengths?',
    openingVi: 'Cảm ơn bạn đã tham gia hôm nay! Bạn có thể chia sẻ một chút về kinh nghiệm và thế mạnh của mình không?',
    turns: [
      {
        keywords: ['experience', 'work', 'team', 'learn', 'skill', 'years', 'am', 'have'],
        npcTarget: 'That sounds impressive. How do you handle tight deadlines when working with a team?',
        npcVi: 'Nghe rất ấn tượng. Bạn xử lý thế nào khi nhóm gặp hạn chót gấp?',
        suggestions: [
          { target: 'I prioritize key tasks early and communicate clearly with my teammates.', vi: 'Tôi ưu tiên việc quan trọng sớm và trao đổi rõ ràng với đồng đội.' },
        ],
      },
      {
        keywords: ['plan', 'team', 'priority', 'communicate', 'focus', 'deadline'],
        npcTarget: 'Wonderful mindset! Do you have any questions for us about the role?',
        npcVi: 'Tư duy tuyệt vời! Bạn có câu hỏi nào dành cho chúng tôi về vị trí này không?',
        suggestions: [
          { target: 'What does success look like in the first three months?', vi: 'Thành công trong 3 tháng đầu ở vị trí này được đánh giá ra sao ạ?' },
        ],
      },
    ],
  },
  // TIẾNG NHẬT
  {
    id: 'ja-ramen',
    lang: 'ja',
    level: 'JLPT N5–N4',
    titleVi: 'Gọi món ở quán Ramen Kyoto',
    roleVi: 'Chủ quán Ramen niềm nở',
    npcName: 'Chủ quán Kenji (けんじ)',
    openingTarget: 'いらっしゃいませ！ご注文はお決まりですか。',
    openingReading: 'いらっしゃいませ！ごちゅうもんはおきまりですか。',
    openingVi: 'Kính chào quý khách! Quý khách đã chọn được món chưa ạ?',
    turns: [
      {
        keywords: ['ラーメン', 'お茶', '水', 'ください', 'おねがい', 'raamen', 'kudasai', 'ocha'],
        npcTarget: 'かしこまりました！麺の硬さは普通にしますか。飲み物はいかがですか。',
        npcReading: 'かしこまりました！めんのかたさはふつうにしますか。のみものはいかがですか。',
        npcVi: 'Dạ rõ ạ! Độ dai sợi mì để mức bình thường nhé? Quý khách có dùng đồ uống gì không?',
        suggestions: [
          { target: 'はい、普通でお願いします。冷たいお茶もください。', reading: 'はい、ふつうでおねがいします。つめたいおちゃもください。', vi: 'Vâng, để bình thường ạ. Cho tôi thêm trà lạnh nữa.' },
        ],
      },
      {
        keywords: ['はい', '普通', 'お茶', '水', 'ありがとう', 'おいしい', 'hai', 'arigatou'],
        npcTarget: 'お待たせしました！熱いので気をつけて、どうぞ召し上がってください。',
        npcReading: 'おまたせしました！あついのできをつけて、どうぞめしあがってください。',
        npcVi: 'Xin lỗi để quý khách đợi lâu! Mì nóng nên cẩn thận, xin mời quý khách dùng bữa ạ.',
        suggestions: [
          { target: 'ありがとうございます！いただきます！', reading: 'ありがとうございます！いただきます！', vi: 'Cảm ơn nhiều ạ! Xin phép dùng bữa!' },
        ],
      },
    ],
  },
  {
    id: 'ja-interview',
    lang: 'ja',
    level: 'JLPT N4–N3',
    titleVi: 'Phỏng vấn công ty Nhật Bản (Keigo)',
    roleVi: 'Trưởng phòng Nhân sự Tokyo',
    npcName: 'Cô Sakura (さくら)',
    openingTarget: '本日はお越しいただきありがとうございます。簡単に自己紹介をお願いします。',
    openingReading: 'ほんじつはおこしいただきありがとうございます。かんたんにじこしょうかいをおねがいします。',
    openingVi: 'Cảm ơn bạn đã tới hôm nay. Xin hãy tự giới thiệu ngắn gọn về bản thân.',
    turns: [
      {
        keywords: ['申します', 'ベトナム', '勉強', '仕事', 'よろしく', 'moushimasu', 'desu', 'です'],
        npcTarget: 'ありがとうございます。将来の目標を教えていただけますか。',
        npcReading: 'ありがとうございます。しょうらいのもくひょうをおしえていただけますか。',
        npcVi: 'Cảm ơn bạn. Bạn có thể chia sẻ mục tiêu tương lai của mình không?',
        suggestions: [
          { target: 'ベトナムと日本の架け橋として活躍したいです。', reading: 'ベトナムとにほんのかけはしとしてかつやくしたいです。', vi: 'Em muốn tỏa sáng như cầu nối giữa Việt Nam và Nhật Bản.' },
        ],
      },
      {
        keywords: ['日本', '目標', '活躍', '頑張', '努力', 'たい', 'ます'],
        npcTarget: '素晴らしい熱意ですね！ぜひ一緒に働けるのを楽しみにしています。',
        npcReading: 'すばらしいねついですね！ぜひいっしょにはたらけるのをたのしみにしています。',
        npcVi: 'Nhiệt huyết tuyệt vời quá! Rất mong có cơ hội làm việc cùng bạn.',
        suggestions: [
          { target: 'ありがとうございます！よろしくお願いいたします。', reading: 'ありがとうございます！よろしくおねがいいたします。', vi: 'Em cảm ơn rất nhiều ạ! Rất mong nhận được sự chỉ bảo.' },
        ],
      },
    ],
  },
];

/**
 * Bộ Giải thích lỗi sai sâu (Explain My Answer) — chạy ngay không cần mạng/API,
 * và tự nâng cấp gọi Gemini 2.5 Flash nếu có API key.
 */
export function explainUserAnswerLocal(opts: {
  lang: ActiveLanguage;
  userRaw: string;
  expectedTarget: string;
  meaningVi?: string;
  pickedMeaningVi?: string;
  pickedPhonetic?: string;
  expectedReading?: string;
  expectedPhonetic?: string;
  expectedHanViet?: string;
  expectedExample?: { target: string; vi: string };
}): { headlineVi: string; bulletsVi: string[] } {
  const {
    lang,
    userRaw,
    expectedTarget,
    meaningVi,
    pickedMeaningVi,
    pickedPhonetic,
    expectedReading,
    expectedPhonetic,
    expectedHanViet,
    expectedExample,
  } = opts;
  const u = userRaw.trim();
  const e = expectedTarget.trim();
  const bullets: string[] = [];

  if (!u) {
    return {
      headlineVi: 'Bạn chưa nhập câu trả lời',
      bulletsVi: [`Đáp án chuẩn là: "${e}"${meaningVi ? ` (${meaningVi})` : ''}.`],
    };
  }

  const hasVietnameseDiacritics = /[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđ]/i.test(u);
  const looksLikeInternalId = /^(en|ja|zh)-[a-z0-9-]+$/i.test(u);
  const isPickedChoiceLabel = Boolean(pickedMeaningVi || hasVietnameseDiacritics || looksLikeInternalId);

  if (u.toLowerCase() !== e.toLowerCase() && (pickedMeaningVi || pickedPhonetic)) {
    const shownPicked = looksLikeInternalId && pickedMeaningVi ? pickedMeaningVi : u;
    bullets.push(
      `Nhầm đáp án: bạn vừa chọn "${shownPicked}"${pickedPhonetic ? ` (${pickedPhonetic})` : ''}${pickedMeaningVi && shownPicked !== pickedMeaningVi ? ` — nghĩa là "${pickedMeaningVi}"` : ''}, trong khi đáp án đúng là "${e}"${meaningVi ? ` (${meaningVi})` : ''}.`,
    );
  }

  if (lang === 'en') {
    const uToks = u.toLowerCase().replace(/[^a-z0-9'\s]/g, '').split(/\s+/).filter(Boolean);
    const eToks = e.toLowerCase().replace(/[^a-z0-9'\s]/g, '').split(/\s+/).filter(Boolean);
    // Cụm J (56): Chỉ so từng từ khi cả hai vế đều là câu tiếng Anh thực sự (không chạy trên nghĩa tiếng Việt hay ID đáp án!)
    if (!isPickedChoiceLabel && eToks.length >= 2 && uToks.length >= 1) {
      const missing = eToks.filter((t) => !uToks.includes(t));
      const extra = uToks.filter((t) => !eToks.includes(t));
      if (missing.length > 0) bullets.push(`Từ bị thiếu so với câu chuẩn: ${missing.map((x) => `"${x}"`).join(', ')}.`);
      if (extra.length > 0) bullets.push(`Từ thừa hoặc khác mẫu: ${extra.map((x) => `"${x}"`).join(', ')}.`);
      if (/\bdespite of\b/i.test(u)) bullets.push('Sau "Despite" không dùng "of" (nói "Despite + N/V-ing").');
      if (/\b(am|is|are)\b/.test(e.toLowerCase()) && !/\b(am|is|are|'m|'s|'re)\b/.test(u.toLowerCase())) {
        bullets.push('Bẫy Việt→Anh: thiếu động từ to-be (am / is / are) trước tính từ hoặc danh từ.');
      }
      if (missing.length === 0 && extra.length === 0 && uToks.join(' ') !== eToks.join(' ')) {
        bullets.push('Bạn đã dùng đủ từ, nhưng sai trật tự từ trong câu tiếng Anh (chú ý vị trí tính từ đứng trước danh từ hoặc trợ động từ trong câu hỏi).');
      }
    }
  } else if (lang === 'ja') {
    if (!isPickedChoiceLabel) {
      const particles = ['は', 'が', 'を', 'に', 'で', 'へ', 'と', 'の', 'か'];
      const expP = particles.filter((p) => e.includes(p));
      const gotP = particles.filter((p) => u.includes(p));
      const missP = expP.filter((p) => !gotP.includes(p));
      if (missP.length > 0) bullets.push(`Thiếu trợ từ quan trọng trong câu Nhật: ${missP.join(' · ')}.`);
      if (e.includes('が好き') && u.includes('を好き')) bullets.push('Trước 好き (thích) phải dùng trợ từ が, không dùng を.');
      if (e.includes('で') && u.includes('に') && !e.includes('に')) {
        bullets.push('Phương tiện di chuyển và địa điểm diễn ra hành động dùng で (không dùng に).');
      }
      if (e.endsWith('ですか。') || e.endsWith('ですか')) {
        if (!u.includes('か')) bullets.push('Câu hỏi lịch sự tiếng Nhật cần thêm trợ từ か ở cuối câu.');
      }
    }
  } else {
    const userHasHanzi = /[\u4e00-\u9fff]/.test(u);
    const expectedHasSentence = e.replace(/\s+/g, '').length >= 4;
    if (userHasHanzi) {
      const dist = levenshtein(u.replace(/\s+/g, ''), e.replace(/\s+/g, ''));
      if (e.includes('吗') && !u.includes('吗')) bullets.push('Câu hỏi Có/Không tiếng Trung cần thêm trợ từ 吗 (ma) ở cuối câu.');
      if (e.includes('的') && !u.includes('的')) bullets.push('Thiếu trợ từ định ngữ/sở hữu 的 (de) — tiếng Trung đặt bổ ngữ TRƯỚC danh từ.');
      if (e.includes('了') && !u.includes('了')) bullets.push('Thiếu trợ từ 了 (le) biểu thị hành động đã hoàn thành hoặc trạng thái thay đổi.');
      if (dist > 0 && expectedHasSentence && bullets.length === 0) {
        bullets.push(`Câu bạn nhập lệch ${dist} ký tự so với câu chuẩn "${e}". Chú ý thứ tự chủ ngữ → thời gian → địa điểm → hành động.`);
      }
    }
  }

  if (expectedPhonetic || expectedReading || expectedHanViet) {
    const parts = [
      expectedReading && expectedReading !== e ? `đọc Hiragana: ${expectedReading}` : '',
      expectedPhonetic ? `phiên âm: ${expectedPhonetic}` : '',
      expectedHanViet ? `Hán–Việt: ${expectedHanViet}` : '',
    ].filter(Boolean);
    if (parts.length > 0) {
      bullets.push(`Cấu tạo đáp án đúng "${e}": ${parts.join(' · ')}.`);
    }
  }

  if (expectedExample?.target && expectedExample?.vi) {
    bullets.push(`Câu ví dụ thực tế: "${expectedExample.target}" — ${expectedExample.vi}`);
  }

  if (bullets.length === 0) {
    bullets.push(`Bạn vừa chọn/nhập "${u}", trong khi đáp án đúng cho nghĩa "${meaningVi || 'đề bài'}" là "${e}".`);
    bullets.push(
      lang === 'ja'
        ? 'Mẹo nhớ: bấm "Nghe mẫu" 2 lần và đọc to thành tiếng từng nhịp chữ cái để não gắn âm với mặt chữ.'
        : lang === 'en'
          ? 'Mẹo nhớ: chú ý trọng âm chính và âm cuối của từ, đọc to cả cụm để tạo phản xạ.'
          : 'Mẹo nhớ: phân biệt thanh điệu và bộ thủ chính để không nhầm với từ gần âm.',
    );
  }

  return {
    headlineVi: 'Phân tích chi tiết lỗi sai cho bạn',
    bulletsVi: bullets,
  };
}

const explainCache = new Map<string, { headlineVi: string; bulletsVi: string[]; viaGemini: boolean }>();

export async function explainAnswerWithAi(opts: {
  lang: ActiveLanguage;
  userRaw: string;
  expectedTarget: string;
  meaningVi?: string;
  pickedMeaningVi?: string;
  pickedPhonetic?: string;
  expectedReading?: string;
  expectedPhonetic?: string;
  expectedHanViet?: string;
  expectedExample?: { target: string; vi: string };
}): Promise<{ headlineVi: string; bulletsVi: string[]; viaGemini: boolean }> {
  const local = explainUserAnswerLocal(opts);
  const cacheKey = `${opts.lang}|${opts.userRaw.trim().toLowerCase()}|${opts.expectedTarget.trim().toLowerCase()}`;
  const cached = explainCache.get(cacheKey);
  if (cached) return cached;

  // Tầng 1 (< 2ms, 0đ): khớp kho bẫy ngữ pháp Việt→Trung/Anh/Nhật đã kiểm duyệt & niêm phong `.ybc`
  const prebaked = await matchPrebakedTrapExplanation({
    lang: opts.lang,
    userRaw: opts.userRaw,
    expectedTarget: opts.expectedTarget,
  });
  if (prebaked) {
    const out = { headlineVi: prebaked.headlineVi, bulletsVi: prebaked.bulletsVi, viaGemini: false };
    explainCache.set(cacheKey, out);
    return out;
  }

  // Tầng 2 (< 1ms, 0đ): đối chiếu ngữ pháp/trật tự từ cục bộ
  const out = { ...local, viaGemini: false };
  explainCache.set(cacheKey, out);
  return out;
}

export interface AiChatReply {
  npcTarget: string;
  npcReading?: string;
  npcVi: string;
  correctionVi: string;
  suggestions: Array<{ target: string; reading?: string; vi: string }>;
  viaGemini: boolean;
  blocked?: boolean;
}

export async function generateAiRoleplayTurn(opts: {
  scenario: AiScenario;
  turnIndex: number;
  userMessage: string;
  history: Array<{ role: 'npc' | 'user'; text: string }>;
  skipRateLimit?: boolean;
}): Promise<AiChatReply> {
  const { scenario, turnIndex, userMessage, history, skipRateLimit = false } = opts;

  if (turnIndex >= MAX_TURNS_PER_SCENARIO) {
    return {
      npcTarget: '',
      npcVi: `Bạn đã hoàn thành trọn vẹn ${MAX_TURNS_PER_SCENARIO} lượt hội thoại của tình huống này! Hãy bấm "Làm mới" hoặc chọn tình huống khác để tiếp tục luyện tập.`,
      correctionVi: `Đã hoàn tất ${MAX_TURNS_PER_SCENARIO} lượt của tình huống — bấm Làm mới hoặc đổi tình huống mới nhé!`,
      suggestions: [],
      viaGemini: false,
      blocked: true,
    };
  }

  // Lớp 1 & 2: Chặn spam / file / persona / lạc đề / Unicode bypass / tách payload nhiều lượt (tốn 0 token!)
  const contentCheck = inspectTutorMessage(userMessage);
  const recentUserTexts = history.filter((h) => h.role === 'user').map((h) => h.text);
  const splitCheck = contentCheck.allowed ? detectSplitTurnSmuggling(recentUserTexts, userMessage) : contentCheck;
  const finalCheck = contentCheck.allowed ? splitCheck : contentCheck;

  if (!finalCheck.allowed) {
    let msg = finalCheck.messageVi ?? GUARDRAIL_REFUSAL_VI;
    if (
      finalCheck.reason === 'injection' ||
      finalCheck.reason === 'off-topic' ||
      finalCheck.reason === 'obfuscated' ||
      finalCheck.reason === 'file-blocked' ||
      finalCheck.reason === 'deception-structure' ||
      finalCheck.reason === 'split-smuggling'
    ) {
      const strike = recordSecurityStrike();
      if (strike.lockSeconds > 0) {
        const lbl = strike.lockSeconds >= 60 ? `${Math.ceil(strike.lockSeconds / 60)} phút` : `${strike.lockSeconds} giây`;
        msg = `${msg} (Cảnh báo lần ${strike.strikes}: tạm khóa AI ${lbl}.)`;
      }
    }
    return {
      npcTarget: scenario.openingTarget,
      npcReading: scenario.openingReading,
      npcVi: msg,
      correctionVi: msg,
      suggestions: scenario.turns[0]?.suggestions ?? [],
      viaGemini: false,
      blocked: true,
    };
  }

  if (!skipRateLimit) {
    const rateCheck = checkAndRecordTutorRateLimit(userMessage);
    if (!rateCheck.allowed) {
      return {
        npcTarget: '',
        npcVi: rateCheck.messageVi ?? 'Vui lòng chờ giây lát trước khi gửi lượt tiếp theo.',
        correctionVi: rateCheck.messageVi ?? 'Vui lòng chờ giây lát.',
        suggestions: [],
        viaGemini: false,
        blocked: true,
      };
    }
  }

  // 100% Hội thoại đóng gói sẵn & chấm ngữ pháp đối chiếu cục bộ (< 5ms, 0 call AI live)
  const step = scenario.turns[Math.min(turnIndex, scenario.turns.length - 1)];
  const low = userMessage.toLowerCase();
  const matchedKw = step.keywords.some((k) => low.includes(k.toLowerCase()));
  const tooShort = userMessage.trim().length < 3;

  const trapMatch = await matchPrebakedTrapExplanation({
    lang: scenario.lang,
    userRaw: userMessage,
    expectedTarget: step.suggestions[0]?.target ?? '',
  });

  let correctionVi = matchedKw
    ? 'Rất tự nhiên! Bạn đã dùng đúng từ khóa ngữ cảnh và diễn đạt rõ ràng.'
    : 'Ý hiểu tốt! Bạn có thể thêm từ khóa tình huống hoặc thử mẫu câu gợi ý bên dưới để nghe tự nhiên hơn như người bản xứ.';

  if (tooShort) {
    correctionVi = 'Câu hơi ngắn — hãy thử nói nguyên câu đầy đủ chủ ngữ và động từ nhé!';
  } else if (trapMatch) {
    correctionVi = `${trapMatch.headlineVi}: ${trapMatch.bulletsVi[0]}`;
  } else if (scenario.lang === 'ja' && !/[。ですかますねよ！!]/.test(userMessage) && userMessage.length > 4) {
    correctionVi = 'Mẹo lịch sự: thêm です hoặc ます ở cuối câu sẽ nghe trang trọng, chuẩn Nhật hơn.';
  }

  return {
    npcTarget: step.npcTarget,
    npcReading: step.npcReading,
    npcVi: step.npcVi,
    correctionVi,
    suggestions: step.suggestions,
    viaGemini: false,
  };
}
