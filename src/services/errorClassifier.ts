/**
 * Bộ phân loại lỗi 4 tầng & luật chẩn đoán chéo kỹ năng (`errorClassifier.ts`) — YL-145 (SPEC-BOT-LOI.md).
 *
 * Luật bất biến bắt buộc:
 * - D-01: Schema dùng chung 3 ngôn ngữ (`zh` / `en` / `ja`); ZH phân loại sâu đủ 6 trục, EN/JA phủ cơ bản ở GĐ1.
 * - D-03: Mọi giải thích sinh từ mẫu câu cố định không thuật ngữ học thuật (<= 25 từ, 0 LLM).
 * - D-04: CẤM TUYỆT ĐỐI suy mã lỗi thanh điệu (`*.tone.*`) từ Web Speech ASR (`low-asr-unverified`).
 * - YL-001/004/005/006: Bỏ qua 100% sự kiện `untaught`, `seenAnswerRetry`, `flaggedContent` khỏi lỗi người học.
 * - Ngưỡng xác nhận điểm yếu thật: `wrongCount >= 3` VÀ `>= 2` buổi học phân biệt (cách >= 30 phút hoặc khác `dayKey`)
 *   VÀ tỉ lệ sai `>= 40%` (hoặc tái sai sau khi đã đúng >= 2 lần ở buổi trước).
 */

import type { ActiveLanguage, AttemptConfidenceTier, AttemptLogRecord } from './db';
import {
  classifyDiagnosticCode,
  detectZhPhoneticRelation,
  type DistractorRelationTag,
} from './distractorDiagnostics';

export type ErrorSkill = 'listen' | 'read' | 'write' | 'speak';

export interface DiagCodeTemplate {
  code: string;
  titleVi: string;
  tipVi: string;
}

/** Bảng mẫu câu cố định tiếng Việt đời thường (<= 25 từ, không thuật ngữ học thuật, 0 LLM — D-03). */
export const DIAG_CODE_TEMPLATES: Readonly<Record<string, DiagCodeTemplate>> = {
  // ── Tiếng Trung: Thanh điệu nghe & biến điệu ──
  'zh.listen.tone.3->2': {
    code: 'zh.listen.tone.3->2',
    titleVi: 'Dễ nhầm Thanh 3 và Thanh 2 khi nghe',
    tipVi: 'Thanh 3 hạ giọng sâu ở đáy rồi mới nhích lên, còn Thanh 2 đi thẳng lên cao ngay từ đầu.',
  },
  'zh.listen.tone.2->3': {
    code: 'zh.listen.tone.2->3',
    titleVi: 'Dễ nhầm Thanh 2 và Thanh 3 khi nghe',
    tipVi: 'Nghe phần đầu âm tiết: Thanh 2 đi lên mượt ngay lập tức, còn Thanh 3 tụt trầm xuống thấp trước.',
  },
  'zh.listen.tone.2-3->3-2': {
    code: 'zh.listen.tone.2-3->3-2',
    titleVi: 'Dễ đảo ngược cặp Thanh 2–3 và Thanh 3–2',
    tipVi: 'Chú ý âm tiết đầu tiên: lên cao trước là 2–3, tụt trầm sâu trước rồi mới lên là 3–2.',
  },
  'zh.listen.tone.3-2->2-3': {
    code: 'zh.listen.tone.3-2->2-3',
    titleVi: 'Dễ đảo ngược cặp Thanh 3–2 và Thanh 2–3',
    tipVi: 'Trong cặp 3–2, chữ đầu chỉ hạ thấp gọn xuống đáy chứ không uốn lên, chữ sau vút cao hẳn.',
  },
  'zh.listen.tone.1->4': {
    code: 'zh.listen.tone.1->4',
    titleVi: 'Dễ nhầm Thanh 1 và Thanh 4 khi nghe',
    tipVi: 'Thanh 1 giữ cao đều kéo dài như hát một nốt, còn Thanh 4 rơi mạnh và dứt khoát từ trên xuống.',
  },
  'zh.listen.tone.4->1': {
    code: 'zh.listen.tone.4->1',
    titleVi: 'Dễ nhầm Thanh 4 và Thanh 1 khi nghe',
    tipVi: 'Thanh 4 rơi nhanh như tiếng gật dứt khoát, khác hẳn Thanh 1 cao phẳng không đổi độ cao.',
  },
  'zh.listen.tone': {
    code: 'zh.listen.tone',
    titleVi: 'Hay nhầm dấu thanh khi nghe tiếng Trung',
    tipVi: 'Nghe chậm lại từng âm tiết và để ý giọng đi ngang, đi lên, tụt trầm hay rơi dứt khoát.',
  },
  'zh.listen.sandhi.3+3': {
    code: 'zh.listen.sandhi.3+3',
    titleVi: 'Chưa quen biến điệu hai Thanh 3 đi liền nhau',
    tipVi: 'Khi hai Thanh 3 đứng cạnh nhau như 你好, chữ đầu đọc vút lên giống Thanh 2 cho dễ nói.',
  },
  'zh.listen.sandhi.bu': {
    code: 'zh.listen.sandhi.bu',
    titleVi: 'Chưa quen đổi thanh của chữ 不 (bù/bú)',
    tipVi: 'Chữ 不 đứng trước Thanh 4 sẽ đổi giọng lên thành bú, như trong 不是 (bú shì).',
  },
  'zh.listen.sandhi.yi': {
    code: 'zh.listen.sandhi.yi',
    titleVi: 'Chưa quen đổi thanh của chữ 一 (yī/yí/yì)',
    tipVi: 'Chữ 一 đứng trước Thanh 4 đọc yí, đứng trước Thanh 1/2/3 đọc yì, còn khi đếm số giữ nguyên yī.',
  },

  // ── Tiếng Trung: Âm đầu & vần ──
  'zh.listen.initial.zh-ch': {
    code: 'zh.listen.initial.zh-ch',
    titleVi: 'Dễ nhầm âm đầu cong lưỡi zh và ch',
    tipVi: 'Cả hai đều cong lưỡi, nhưng ch bật hơi mạnh ra trước miệng còn zh bật rất nhẹ.',
  },
  'zh.listen.initial.z-c': {
    code: 'zh.listen.initial.z-c',
    titleVi: 'Dễ nhầm âm đầu z và c',
    tipVi: 'Đặt đầu lưỡi sát mặt trong răng: c bật luồng hơi rõ ra tay, còn z giữ hơi êm hơn.',
  },
  'zh.listen.initial.n-l': {
    code: 'zh.listen.initial.n-l',
    titleVi: 'Dễ nhầm âm đầu n và l',
    tipVi: 'Âm n cho hơi thoát qua mũi nhẹ, còn âm l thả hơi hai bên lưỡi nghe trong và sáng hơn.',
  },
  'zh.listen.initial.j-q': {
    code: 'zh.listen.initial.j-q',
    titleVi: 'Dễ nhầm âm đầu j và q',
    tipVi: 'Âm q bật hơi mạnh hơn hẳn âm j; thử nghe luồng gió nhẹ ngay đầu chữ để phân biệt.',
  },
  'zh.listen.initial': {
    code: 'zh.listen.initial',
    titleVi: 'Hay nhầm phụ âm đầu khi nghe',
    tipVi: 'Chú ý xem đầu chữ có bật hơi mạnh hay cong lưỡi không trước khi chọn đáp án.',
  },
  'zh.listen.final.an-ang': {
    code: 'zh.listen.final.an-ang',
    titleVi: 'Dễ nhầm vần mũi trước an và mũi sau ang',
    tipVi: 'Vần an khép nhẹ ở đầu lưỡi, còn vần ang mở miệng rộng và ngân sâu ở cuống họng.',
  },
  'zh.listen.final.in-ing': {
    code: 'zh.listen.final.in-ing',
    titleVi: 'Dễ nhầm vần in và ing',
    tipVi: 'Vần in kết thúc gọn ở đầu lưỡi, còn ing vang kéo nhẹ ở phần sau khoang miệng.',
  },
  'zh.listen.final.u-v': {
    code: 'zh.listen.final.u-v',
    titleVi: 'Dễ nhầm vần u và ü',
    tipVi: 'Vần ü chu tròn môi nhỏ như thổi sáo nhưng lưỡi đẩy ra phía trước giống âm i.',
  },
  'zh.listen.final': {
    code: 'zh.listen.final',
    titleVi: 'Hay nhầm phần vần cuối âm tiết',
    tipVi: 'Lắng nghe đoạn đuôi chữ xem có ngân giọng mũi sau (-ng) hay khép gọn (-n) không.',
  },

  // ── Tiếng Trung: Mặt chữ, từ vựng, ngữ pháp, gõ thanh ──
  'zh.read.hanzi.lookalike': {
    code: 'zh.read.hanzi.lookalike',
    titleVi: 'Hay nhầm các chữ Hán nhìn na ná nhau',
    tipVi: 'Nhìn nhanh bộ thủ bên trái hoặc nét khác biệt duy nhất thay vì đoán theo dáng tổng thể.',
  },
  'zh.read.hanzi.homophone': {
    code: 'zh.read.hanzi.homophone',
    titleVi: 'Hay nhầm chữ đồng âm khác nghĩa',
    tipVi: 'Đừng chỉ đọc âm trong đầu — hãy đối chiếu mặt chữ và bộ thủ để chốt đúng nghĩa.',
  },
  'zh.read.hanzi.radical': {
    code: 'zh.read.hanzi.radical',
    titleVi: 'Dễ nhầm hai chữ có cùng bộ thủ',
    tipVi: 'Bộ thủ chỉ gợi nhóm nghĩa chung; hãy nhìn phần còn lại của chữ để nhận đúng từ.',
  },
  'zh.write.hanzi.stroke': {
    code: 'zh.write.hanzi.stroke',
    titleVi: 'Chưa quen thứ tự nét chữ Hán',
    tipVi: 'Nhớ quy tắc quen thuộc: viết ngang trước sổ sau, trên trước dưới sau, trái trước phải sau.',
  },
  'zh.read.vocab.near-synonym': {
    code: 'zh.read.vocab.near-synonym',
    titleVi: 'Hay nhầm các từ gần nghĩa tiếng Trung',
    tipVi: 'Ghi nhớ từ đi kèm ngữ cảnh ngắn của nó thay vì dịch một từ tiếng Việt đơn lẻ.',
  },
  'zh.read.vocab.same-topic': {
    code: 'zh.read.vocab.same-topic',
    titleVi: 'Hay nhầm các từ cùng chủ đề',
    tipVi: 'Tách từng từ theo hình ảnh quen thuộc hàng ngày để không bị trộn khi ôn nhanh.',
  },
  'zh.read.vocab.antonym': {
    code: 'zh.read.vocab.antonym',
    titleVi: 'Hay bấm nhầm sang từ trái nghĩa',
    tipVi: 'Đọc kỹ cả câu hỏi một giây trước khi chạm để tránh đảo ngược hai chiều ý nghĩa.',
  },
  'zh.write.grammar': {
    code: 'zh.write.grammar',
    titleVi: 'Chưa chắc trật tự câu hoặc hư từ tiếng Trung',
    tipVi: 'Giữ khung quen thuộc: Chủ ngữ + Thời gian/Nơi chốn + Hành động, rồi mới kiểm tra trợ từ.',
  },
  'zh.write.tone': {
    code: 'zh.write.tone',
    titleVi: 'Gõ sai dấu thanh Pinyin',
    tipVi: 'Nhẩm lại giọng nói của từ trong đầu rồi mới đặt số thanh 1–4 hoặc chọn dấu tương ứng.',
  },

  // ── Tiếng Anh (12 nhóm lỗi chẩn đoán sâu) ──
  'en.listen.phoneme.general': {
    code: 'en.listen.phoneme.general',
    titleVi: 'Hay nghe nhầm âm tiếng Anh gần giống nhau',
    tipVi: 'Nghe kỹ âm đuôi cuối từ và trọng âm chính trước khi chọn đáp án.',
  },
  'en.listen.final-consonant': {
    code: 'en.listen.final-consonant',
    titleVi: 'Dễ bỏ sót âm đuôi tiếng Anh (-s, -t, -d, -k)',
    tipVi: 'Chú ý bật nhẹ phụ âm cuối từ — chỉ mất âm đuôi là đổi sang từ khác nghĩa.',
  },
  'en.listen.vowel-length': {
    code: 'en.listen.vowel-length',
    titleVi: 'Hay nhầm nguyên âm ngắn và dài khi nghe',
    tipVi: 'Lắng nghe độ kéo dài của nguyên âm như ship (ngắn gọn) và sheep (kéo dài).',
  },
  'en.listen.word-stress': {
    code: 'en.listen.word-stress',
    titleVi: 'Hay nghe nhầm trọng âm chính của từ',
    tipVi: 'Tìm âm tiết đọc mạnh, cao và rõ nhất trong từ trước khi chốt đáp án.',
  },
  'en.read.vocab': {
    code: 'en.read.vocab',
    titleVi: 'Hay nhầm nghĩa giữa các từ tiếng Anh đã học',
    tipVi: 'Đọc lại cụm từ ngắn đi kèm để nhớ nghĩa trong tình huống thay vì học rời.',
  },
  'en.read.near-synonym': {
    code: 'en.read.near-synonym',
    titleVi: 'Hay nhầm các từ tiếng Anh gần nghĩa nhau',
    tipVi: 'Ghi nhớ từ theo ngữ cảnh đi kèm thay vì dịch một từ tiếng Việt đơn lẻ.',
  },
  'en.write.spelling.typo': {
    code: 'en.write.spelling.typo',
    titleVi: 'Hay gõ lệch chính tả tiếng Anh',
    tipVi: 'Chia từ dài thành từng cụm âm quen thuộc và kiểm tra chữ cái cuối trước khi nộp.',
  },
  'en.write.grammar': {
    code: 'en.write.grammar',
    titleVi: 'Chưa chắc cấu trúc câu tiếng Anh',
    tipVi: 'Kiểm tra chủ ngữ số ít/số nhiều và thứ tự động từ ngay trong khung câu mẫu.',
  },
  'en.write.grammar.tense': {
    code: 'en.write.grammar.tense',
    titleVi: 'Hay nhầm thì động từ (hiện tại / quá khứ)',
    tipVi: 'Nhìn dấu hiệu thời gian trong câu trước rồi mới chọn dạng động từ tương ứng.',
  },
  'en.write.grammar.s-es': {
    code: 'en.write.grammar.s-es',
    titleVi: 'Hay quên chia -s/-es với ngôi thứ ba số ít',
    tipVi: 'Khi chủ ngữ là he, she, it hoặc danh từ số ít, nhớ thêm -s/-es vào động từ.',
  },
  'en.write.grammar.article': {
    code: 'en.write.grammar.article',
    titleVi: 'Hay thiếu hoặc nhầm mạo từ a / an / the',
    tipVi: 'Danh từ đếm được số ít trong tiếng Anh luôn cần a, an, the hoặc từ sở hữu đi trước.',
  },
  'en.write.grammar.word-order': {
    code: 'en.write.grammar.word-order',
    titleVi: 'Hay đảo ngược trật tự từ Việt → Anh',
    tipVi: 'Trong tiếng Anh, tính từ đứng trước danh từ và giữ trật tự Chủ ngữ + Động từ + Tân ngữ.',
  },

  // ── Tiếng Nhật (12 nhóm lỗi chẩn đoán sâu) ──
  'ja.listen.long-vowel': {
    code: 'ja.listen.long-vowel',
    titleVi: 'Hay nhầm trường âm kéo dài khi nghe tiếng Nhật',
    tipVi: 'Đếm nhịp âm tiết: trường âm kéo dài gấp đôi nhịp thường (như おばさん và おばあさん).',
  },
  'ja.listen.geminate': {
    code: 'ja.listen.geminate',
    titleVi: 'Hay bỏ sót âm ngắt っ khi nghe tiếng Nhật',
    tipVi: 'Nghe khoảng ngắt khựng nhẹ một nhịp trước phụ âm sau để phân biệt có っ hay không.',
  },
  'ja.read.kana': {
    code: 'ja.read.kana',
    titleVi: 'Hay nhầm các chữ Kana có nét gần giống nhau',
    tipVi: 'Để ý dấu ten-ten (゛), maru (゜) và hướng cong của nét cuối để phân biệt nhanh.',
  },
  'ja.read.katakana': {
    code: 'ja.read.katakana',
    titleVi: 'Chưa đọc nhanh các chữ cứng Katakana',
    tipVi: 'Đọc chậm từng chữ Katakana thành âm gốc quen thuộc và chú ý gạch kéo dài ー.',
  },
  'ja.read.kanji.reading': {
    code: 'ja.read.kanji.reading',
    titleVi: 'Chưa chắc cách đọc chữ Kanji',
    tipVi: 'Gắn chữ Kanji với từ ghép quen thuộc đã học để nhớ cách đọc tự nhiên hơn.',
  },
  'ja.read.kanji.lookalike': {
    code: 'ja.read.kanji.lookalike',
    titleVi: 'Hay nhầm hai chữ Kanji có nét na ná nhau',
    tipVi: 'So kỹ bộ thủ bên trái và số nét khác biệt thay vì nhìn lướt tổng thể.',
  },
  'ja.read.grammar.particle': {
    code: 'ja.read.grammar.particle',
    titleVi: 'Hay nhầm trợ từ tiếng Nhật (は, が, を, に, で)',
    tipVi: 'Xác định vai trò của từ đứng ngay trước trợ từ: chủ đề, đối tượng hay nơi diễn ra.',
  },
  'ja.read.grammar.wa-ga': {
    code: 'ja.read.grammar.wa-ga',
    titleVi: 'Hay nhầm trợ từ chủ đề は và chủ ngữ が',
    tipVi: 'Dùng は để nêu chủ đề chung, còn dùng が để nhấn mạnh chủ thể hoặc trước 好き・あります.',
  },
  'ja.read.grammar.ni-de': {
    code: 'ja.read.grammar.ni-de',
    titleVi: 'Hay nhầm trợ từ địa điểm に và で',
    tipVi: 'Điểm đến và nơi tồn tại dùng に, còn nơi diễn ra hành động và phương tiện dùng で.',
  },
  'ja.read.grammar.wo': {
    code: 'ja.read.grammar.wo',
    titleVi: 'Hay thiếu hoặc nhầm trợ từ tân ngữ を',
    tipVi: 'Đặt を ngay sau vật chịu tác động trực tiếp của hành động rồi mới tới động từ cuối câu.',
  },
  'ja.write.verb-conjugation': {
    code: 'ja.write.verb-conjugation',
    titleVi: 'Chưa chắc chia đuôi động từ tiếng Nhật',
    tipVi: 'Kiểm tra câu đang ở hiện tại, phủ định hay quá khứ để chốt đúng ます / ません / ました.',
  },
  'ja.read.vocab': {
    code: 'ja.read.vocab',
    titleVi: 'Hay nhầm nghĩa từ vựng tiếng Nhật',
    tipVi: 'Đọc to âm Kana kèm nghĩa ngắn để nhớ chắc cặp âm và ý nghĩa.',
  },

  // ── Chẩn đoán chéo kỹ năng (dùng chung 3 ngôn ngữ) ──
  'listen.decode': {
    code: 'listen.decode',
    titleVi: 'Đọc hiểu rồi nhưng nghe chưa kịp bắt âm',
    tipVi: 'Bạn đã nhớ nghĩa khi nhìn chữ; hãy nghe lặp lại mẫu chậm rồi nghe tốc độ thường để tai bắt kịp.',
  },
  'vocab.unretained': {
    code: 'vocab.unretained',
    titleVi: 'Một số từ vừa học chưa kịp nhớ chắc',
    tipVi: 'Đừng lo — thẻ này đã được đưa lên đầu lịch ôn để gặp lại đúng lúc sắp quên.',
  },
  'write.production-gap': {
    code: 'write.production-gap',
    titleVi: 'Nhận ra khi chọn nhưng tự gõ/xếp câu còn ngập ngừng',
    tipVi: 'Đọc nhẩm trọn câu mẫu một lần trước khi tự ghép lại để chuyển từ hiểu sang dùng chủ động.',
  },
};

export function resolveDiagCodeTemplate(diagCode: string): DiagCodeTemplate {
  const clean = (diagCode || '').trim();
  if (DIAG_CODE_TEMPLATES[clean]) return DIAG_CODE_TEMPLATES[clean];

  // Tìm theo tiền tố 3 tầng (vd zh.listen.tone.1->3 -> zh.listen.tone)
  const parts = clean.split('.');
  if (parts.length >= 3) {
    const threeTier = `${parts[0]}.${parts[1]}.${parts[2]}`;
    if (DIAG_CODE_TEMPLATES[threeTier]) {
      return { ...DIAG_CODE_TEMPLATES[threeTier], code: clean };
    }
    const crossTwo = `${parts[1]}.${parts[2]}`;
    if (DIAG_CODE_TEMPLATES[crossTwo]) {
      return { ...DIAG_CODE_TEMPLATES[crossTwo], code: clean };
    }
  }
  if (parts.length >= 2 && DIAG_CODE_TEMPLATES[`${parts[1]}.${parts[2] ?? ''}`]) {
    return { ...DIAG_CODE_TEMPLATES[`${parts[1]}.${parts[2] ?? ''}`], code: clean };
  }

  return {
    code: clean || 'general.review.vocab.item',
    titleVi: 'Điểm cần luyện thêm từ buổi học vừa rồi',
    tipVi: 'Ôn lại nhanh 3 phút đúng các từ vừa vấp để nhớ chắc ngay trong hôm nay.',
  };
}

export function inferSkillFromKind(kind: string): ErrorSkill {
  const k = (kind || '').toLowerCase();
  if (
    k === 'listen-hanzi' ||
    k === 'listen-meaning' ||
    k === 'listen-target' ||
    k === 'listen-tap' ||
    k === 'tone-identify' ||
    k === 'tone-pair' ||
    k.startsWith('listen')
  ) {
    return 'listen';
  }
  if (k === 'quick-speak' || k.includes('speak') || k.includes('shadow')) return 'speak';
  if (
    k === 'word-bank' ||
    k === 'translate-to-target' ||
    k === 'stroke-mini' ||
    k.includes('write') ||
    k.includes('type') ||
    k.includes('pinyin-input')
  ) {
    return 'write';
  }
  return 'read';
}

export interface ClassifyAttemptInput {
  lang: ActiveLanguage;
  kind: string;
  skill?: ErrorSkill;
  diagTag?: DistractorRelationTag | string;
  diagCode?: string;
  detail?: string;
  chosen?: string;
  expected?: string;
  untaught?: boolean;
  flaggedContent?: boolean;
  confidenceTier?: AttemptConfidenceTier;
  grammarPoint?: string;
}

function normalizeDetailToken(raw?: string): string {
  return (raw || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9_>-]/g, '');
}

function detectZhSandhiGroup(expected?: string, detail?: string): string | null {
  const exp = (expected || '').trim();
  const det = (detail || '').toLowerCase();
  if (det.includes('3+3') || det.includes('sandhi-33')) return '3+3';
  if (det.includes('bu-sandhi') || /不/.test(exp)) {
    if (det.includes('bu')) return 'bu';
  }
  if (det.includes('yi-sandhi') || /一/.test(exp)) {
    if (det.includes('yi')) return 'yi';
  }
  return null;
}

/**
 * Suy mã lỗi chuẩn 4 tầng `<lang>.<skill>.<group>.<detail>` (SPEC-BOT-LOI Mục 2.2).
 * Cưỡng chế tuyệt đối:
 * - `untaught` -> `system.curriculum.untaught.distractor`
 * - `flaggedContent` -> `system.content.flagged.suspended`
 * - `skill === 'speak'` + `confidenceTier === 'low-asr-unverified'` -> `${lang}.speak.asr.raw-mismatch` (CẤM `*.tone.*` — D-04!)
 */
export function classifyAttemptErrorCode(input: ClassifyAttemptInput): string {
  if (input.untaught || input.diagTag === 'untaught-distractor') {
    return 'system.curriculum.untaught.distractor';
  }
  if (input.flaggedContent) {
    return 'system.content.flagged.suspended';
  }

  const skill: ErrorSkill = input.skill ?? inferSkillFromKind(input.kind);
  const tier: AttemptConfidenceTier =
    input.confidenceTier ?? (skill === 'speak' ? 'low-asr-unverified' : 'verified');

  // Luật D-04: CẤM TUYỆT ĐỐI suy mã lỗi thanh điệu từ Web Speech ASR ở mọi giai đoạn!
  if (skill === 'speak' && tier === 'low-asr-unverified') {
    return `${input.lang}.speak.asr.raw-mismatch`;
  }

  // Nếu caller truyền sẵn mã 4 tầng hợp lệ (và không vi phạm cấm ASR ở trên)
  const preExisting = (input.diagCode || '').trim();
  if (preExisting && preExisting.split('.').length === 4 && !preExisting.startsWith('system.')) {
    if (skill === 'speak' && tier !== 'f0-calibrated' && preExisting.includes('.tone.')) {
      return `${input.lang}.speak.asr.raw-mismatch`;
    }
    return preExisting;
  }

  const tag = (input.diagTag as DistractorRelationTag | undefined) ?? undefined;
  const detail = normalizeDetailToken(input.detail);

  // ── Tiếng Trung (6 trục sâu — D-01) ──
  if (input.lang === 'zh') {
    if (input.kind === 'stroke-mini') {
      return 'zh.write.hanzi.stroke';
    }
    const sandhi = detectZhSandhiGroup(input.expected, input.detail);
    if (sandhi && skill === 'listen') {
      return `zh.listen.sandhi.${sandhi}`;
    }

    if (tag === 'tone-only' || input.kind === 'tone-identify' || input.kind === 'tone-pair') {
      let toneDetail = detail;
      if (!toneDetail && input.expected && input.chosen) {
        const rel = detectZhPhoneticRelation(input.expected, input.chosen);
        if (rel?.tag === 'tone-only' && rel.detail) toneDetail = normalizeDetailToken(rel.detail);
      }
      if (skill === 'write') {
        return `zh.write.tone.${toneDetail || 'confusion'}`;
      }
      return `zh.listen.tone.${toneDetail || 'confusion'}`;
    }

    if (tag === 'initial-only') {
      return `zh.${skill}.initial.${detail || 'confusion'}`;
    }
    if (tag === 'final-only') {
      return `zh.${skill}.final.${detail || 'confusion'}`;
    }
    if (tag === 'lookalike-char') {
      return `zh.${skill === 'write' ? 'write' : 'read'}.hanzi.lookalike`;
    }
    if (tag === 'homophone') {
      return `zh.${skill === 'write' ? 'write' : 'read'}.hanzi.homophone`;
    }
    if (tag === 'same-radical') {
      return `zh.${skill === 'write' ? 'write' : 'read'}.hanzi.radical`;
    }
    if (tag === 'grammar-form' || input.grammarPoint) {
      const gp = normalizeDetailToken(input.grammarPoint || detail) || 'form';
      return `zh.${skill === 'listen' ? 'read' : 'write'}.grammar.${gp}`;
    }
    if (tag === 'near-synonym' || tag === 'same-topic' || tag === 'antonym') {
      return `zh.${skill}.vocab.${tag}`;
    }

    // Fallback cho cặp Pinyin gõ hoặc chọn có thể nhận diện quan hệ ngữ âm trực tiếp
    if (input.expected && input.chosen) {
      const rel = detectZhPhoneticRelation(input.expected, input.chosen);
      if (rel?.tag === 'tone-only') {
        return `zh.${skill === 'write' ? 'write' : 'listen'}.tone.${normalizeDetailToken(rel.detail) || 'confusion'}`;
      }
      if (rel?.tag === 'initial-only') {
        return `zh.${skill}.initial.${normalizeDetailToken(rel.detail) || 'confusion'}`;
      }
      if (rel?.tag === 'final-only') {
        return `zh.${skill}.final.${normalizeDetailToken(rel.detail) || 'confusion'}`;
      }
    }

    return classifyDiagnosticCode({
      lang: 'zh',
      kind: input.kind,
      diagTag: tag,
      detail: detail || undefined,
      untaught: input.untaught,
    });
  }

  // ── Tiếng Anh (12 nhóm lỗi chẩn đoán sâu) ──
  if (input.lang === 'en') {
    const exp = (input.expected ?? '').trim().toLowerCase();
    const cho = (input.chosen ?? '').trim().toLowerCase();
    if (skill === 'listen') {
      if (exp && cho && exp.length >= 3 && cho.length >= 3) {
        if (exp.slice(0, -1) === cho || cho.slice(0, -1) === exp || (exp.slice(0, 2) === cho.slice(0, 2) && exp.slice(-1) !== cho.slice(-1))) {
          return 'en.listen.final-consonant';
        }
        if (/(?:ee|ea|oo|i|u)/.test(exp) && /(?:ee|ea|oo|i|u)/.test(cho) && exp[0] === cho[0] && exp.slice(-1) === cho.slice(-1)) {
          return 'en.listen.vowel-length';
        }
        if (exp.length >= 6 && cho.length >= 6) {
          return 'en.listen.word-stress';
        }
      }
      return `en.listen.phoneme.${detail || 'general'}`;
    }
    if (skill === 'write' || tag === 'grammar-form' || input.kind === 'pattern-cloze') {
      if (exp && cho) {
        if (/\b(a|an|the)\b/.test(exp) !== /\b(a|an|the)\b/.test(cho) || (/^(a|an|the)$/.test(exp) && /^(a|an|the)$/.test(cho))) {
          return 'en.write.grammar.article';
        }
        if (exp.endsWith('s') && cho === exp.slice(0, -1) || (exp.endsWith('es') && cho === exp.slice(0, -2))) {
          return 'en.write.grammar.s-es';
        }
        if (/\b(was|were|did|went|had|will|would|am|is|are)\b/.test(exp) && /\b(was|were|did|went|had|will|would|am|is|are)\b/.test(cho) && exp !== cho) {
          return 'en.write.grammar.tense';
        }
        const expWords = exp.replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(Boolean);
        const choWords = cho.replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(Boolean);
        if (expWords.length >= 3 && choWords.length >= 3) {
          const overlap = choWords.filter((w) => expWords.includes(w)).length;
          if (overlap >= Math.ceil(expWords.length * 0.6)) {
            return 'en.write.grammar.word-order';
          }
        }
      }
      if (tag === 'grammar-form' || input.kind === 'word-bank' || input.kind === 'translate-to-target' || input.kind === 'pattern-cloze') {
        return `en.write.grammar.${detail || tag || 'form'}`;
      }
      return `en.write.spelling.${detail || 'typo'}`;
    }
    if (tag === 'near-synonym') {
      return 'en.read.near-synonym';
    }
    return `en.read.vocab.${tag || detail || 'same-stage'}`;
  }

  // ── Tiếng Nhật (12 nhóm lỗi chẩn đoán sâu) ──
  if (input.lang === 'ja') {
    const exp = (input.expected ?? '').trim();
    const cho = (input.chosen ?? '').trim();
    if (skill === 'listen') {
      if ((exp.includes('っ') || exp.includes('ッ')) !== (cho.includes('っ') || cho.includes('ッ'))) {
        return 'ja.listen.geminate';
      }
      if ((/[ーああいいううええおおおう]/.test(exp) && (exp.includes('ー') || /(?:ああ|いい|うう|ええ|おお|おう|えい)/.test(exp))) !== (cho.includes('ー') || /(?:ああ|いい|うう|ええ|おお|おう|えい)/.test(cho))) {
        return 'ja.listen.long-vowel';
      }
      return `ja.listen.decode.${tag || detail || 'general'}`;
    }
    if (tag === 'grammar-form' || input.grammarPoint === 'particle' || detail === 'particle' || input.kind === 'pattern-cloze') {
      if ((exp === 'は' && cho === 'が') || (exp === 'が' && cho === 'は') || (exp.includes('が') && cho.includes('は')) || (exp.includes('は') && cho.includes('が'))) {
        return 'ja.read.grammar.wa-ga';
      }
      if ((exp === 'に' && cho === 'で') || (exp === 'で' && cho === 'に') || (exp.includes('に') && cho.includes('で')) || (exp.includes('で') && cho.includes('に'))) {
        return 'ja.read.grammar.ni-de';
      }
      if (exp === 'を' || cho === 'を' || (exp.includes('を') && !cho.includes('を'))) {
        return 'ja.read.grammar.wo';
      }
      if (/(?:ます|ません|ました|て|ない)$/.test(exp) && /(?:ます|ません|ました|て|ない|る|う)$/.test(cho)) {
        return 'ja.write.verb-conjugation';
      }
      return 'ja.read.grammar.particle';
    }
    if (tag === 'lookalike-char' || tag === 'same-radical') {
      return 'ja.read.kanji.lookalike';
    }
    if (exp && /[\u4e00-\u9fff]/.test(exp) && (tag === 'homophone' || detail === 'kanji')) {
      return 'ja.read.kanji.reading';
    }
    if (exp && /^[\u30A0-\u30FFー]+$/.test(exp)) {
      return 'ja.read.katakana';
    }
    if (exp && /^[\u3040-\u309F]+$/.test(exp) && skill === 'read') {
      return `ja.read.kana.${tag || detail || 'confusion'}`;
    }
    if (skill === 'write') {
      if (/(?:ます|ません|ました|て|ない)$/.test(exp)) {
        return 'ja.write.verb-conjugation';
      }
      return `ja.write.grammar.${tag || detail || 'form'}`;
    }
    return `ja.read.vocab.${tag || detail || 'same-stage'}`;
  }

  return classifyDiagnosticCode({
    lang: input.lang,
    kind: input.kind,
    diagTag: tag,
    detail: detail || undefined,
    untaught: input.untaught,
  });
}

/**
 * Bất biến lọc sạch dữ liệu (YL-001/004/005/006 + D-04):
 * Chỉ giữ sự kiện đo thật năng lực người học; loại 100% `untaught`, `seenAnswerRetry`,
 * `flaggedContent`, và mọi sự kiện nói chưa hiệu chuẩn (`low-asr-unverified`).
 */
export function isCleanLearnerAttempt(rec: AttemptLogRecord): boolean {
  if (!rec) return false;
  if (rec.untaught) return false;
  if (rec.diagTag === 'untaught-distractor') return false;
  if (rec.diagCode?.startsWith('system.')) return false;
  if (rec.seenAnswerRetry) return false;
  if (rec.flaggedContent) return false;
  if (rec.skill === 'speak' && rec.confidenceTier === 'low-asr-unverified') return false;
  return true;
}

export type CrossSkillDiagnosisKind = 'listen-decode' | 'vocab-unretained' | 'production-gap';

export interface CrossSkillWordDiagnosis {
  wordId: string;
  lang: ActiveLanguage;
  kind: CrossSkillDiagnosisKind;
  diagCode: string;
  listenWrong: number;
  listenCorrect: number;
  readWrong: number;
  readCorrect: number;
  writeWrong: number;
  writeCorrect: number;
  latestWrongEvent: AttemptLogRecord;
}

const FOURTEEN_DAYS_MS = 14 * 86_400_000;

/**
 * Luật phân biệt chéo kỹ năng trên cửa sổ 14 ngày theo `wordId` (SPEC-BOT-LOI Mục 2.2.3):
 * - Sai `listen` NHƯNG đúng `read` (>= 1 lần) -> `${lang}.listen.decode.audio` (lỗi nghe giải mã).
 * - Sai cả `listen` lẫn `read` (và chưa đúng `read`) -> `${lang}.vocab.unretained` (chưa nhớ từ).
 * - Đúng trắc nghiệm (`read`/`listen` >= 1) NHƯNG sai `write` -> `${lang}.write.production-gap` (chưa sản xuất chủ động).
 */
export function classifyCrossSkillByWordId(
  events: readonly AttemptLogRecord[],
  opts?: { windowDays?: number; nowMs?: number },
): CrossSkillWordDiagnosis[] {
  const windowMs = Math.max(1, opts?.windowDays ?? 14) * 86_400_000;
  const maxEventTs = events.reduce((acc, e) => Math.max(acc, e.ts || 0), 0);
  const nowMs = opts?.nowMs ?? (maxEventTs > 0 ? maxEventTs : Date.now());
  const cutoffTs = nowMs - (Number.isFinite(windowMs) ? windowMs : FOURTEEN_DAYS_MS);

  const byWord = new Map<string, AttemptLogRecord[]>();
  for (const ev of events) {
    if (!isCleanLearnerAttempt(ev)) continue;
    if (!ev.wordId) continue;
    if (ev.ts < cutoffTs) continue;
    const key = `${ev.lang}::${ev.wordId}`;
    const arr = byWord.get(key) ?? [];
    arr.push(ev);
    byWord.set(key, arr);
  }

  const out: CrossSkillWordDiagnosis[] = [];
  for (const list of byWord.values()) {
    list.sort((a, b) => a.ts - b.ts);
    const lang = list[0].lang;
    const wordId = list[0].wordId!;
    let listenWrong = 0;
    let listenCorrect = 0;
    let readWrong = 0;
    let readCorrect = 0;
    let writeWrong = 0;
    let writeCorrect = 0;
    let latestListenWrong: AttemptLogRecord | null = null;
    let latestAnyWrong: AttemptLogRecord | null = null;
    let latestWriteWrong: AttemptLogRecord | null = null;

    for (const ev of list) {
      if (ev.skill === 'listen') {
        if (ev.correct) listenCorrect += 1;
        else {
          listenWrong += 1;
          latestListenWrong = ev;
          latestAnyWrong = ev;
        }
      } else if (ev.skill === 'read') {
        if (ev.correct) readCorrect += 1;
        else {
          readWrong += 1;
          latestAnyWrong = ev;
        }
      } else if (ev.skill === 'write') {
        if (ev.correct) writeCorrect += 1;
        else {
          writeWrong += 1;
          latestWriteWrong = ev;
          latestAnyWrong = ev;
        }
      }
    }

    if (listenWrong > 0 && readCorrect > 0 && latestListenWrong) {
      out.push({
        wordId,
        lang,
        kind: 'listen-decode',
        diagCode: `${lang}.listen.decode.audio`,
        listenWrong,
        listenCorrect,
        readWrong,
        readCorrect,
        writeWrong,
        writeCorrect,
        latestWrongEvent: latestListenWrong,
      });
    } else if (listenWrong > 0 && readWrong > 0 && readCorrect === 0 && latestAnyWrong) {
      out.push({
        wordId,
        lang,
        kind: 'vocab-unretained',
        diagCode: `${lang}.vocab.unretained.core`,
        listenWrong,
        listenCorrect,
        readWrong,
        readCorrect,
        writeWrong,
        writeCorrect,
        latestWrongEvent: latestAnyWrong,
      });
    }

    if ((readCorrect > 0 || listenCorrect > 0) && writeWrong > 0 && latestWriteWrong) {
      out.push({
        wordId,
        lang,
        kind: 'production-gap',
        diagCode: `${lang}.write.production-gap.active`,
        listenWrong,
        listenCorrect,
        readWrong,
        readCorrect,
        writeWrong,
        writeCorrect,
        latestWrongEvent: latestWriteWrong,
      });
    }
  }

  return out;
}

export const DISTINCT_SESSION_GAP_MS = 30 * 60_000; // 30 phút (SPEC-BOT-LOI Mục 2.2.4)
export const WEAKNESS_MIN_WRONG_COUNT = 3;
export const WEAKNESS_MIN_DISTINCT_SESSIONS = 2;
export const WEAKNESS_MIN_WRONG_RATE = 0.4;

export interface WeaknessConfirmationResult {
  confirmed: boolean;
  totalAttempts: number;
  wrongCount: number;
  wrongRate: number;
  distinctWrongSessions: number;
  relapsedAfterTwoClean: boolean;
}

/**
 * Đếm số buổi học phân biệt thực sự trong một tập sự kiện:
 * 2 bản ghi thuộc 2 buổi phân biệt chỉ khi khác `sessionId` VÀ (khác `dayKey` HOẶC cách nhau >= 30 phút).
 */
export function countDistinctSessionsWithGap(events: readonly AttemptLogRecord[]): number {
  if (events.length === 0) return 0;
  // Gom timestamp đại diện (sớm nhất) của mỗi sessionId
  const sessionFirst = new Map<string, { ts: number; dayKey: string }>();
  for (const ev of events) {
    const sid = ev.sessionId || `anon_${ev.dayKey}_${Math.floor(ev.ts / DISTINCT_SESSION_GAP_MS)}`;
    const prev = sessionFirst.get(sid);
    if (!prev || ev.ts < prev.ts) {
      sessionFirst.set(sid, { ts: ev.ts, dayKey: ev.dayKey });
    }
  }
  const ordered = Array.from(sessionFirst.values()).sort((a, b) => a.ts - b.ts);
  let count = 0;
  let lastAccepted: { ts: number; dayKey: string } | null = null;
  for (const cur of ordered) {
    if (!lastAccepted) {
      count += 1;
      lastAccepted = cur;
      continue;
    }
    const diffDay = cur.dayKey !== lastAccepted.dayKey;
    const diffGap = cur.ts - lastAccepted.ts >= DISTINCT_SESSION_GAP_MS;
    if (diffDay || diffGap) {
      count += 1;
      lastAccepted = cur;
    }
  }
  return count;
}

/**
 * Đánh giá ngưỡng "Điểm yếu thật" cho 1 `diagCode` (SPEC-BOT-LOI Mục 2.2.4):
 * - Bỏ qua 100% sự kiện bẩn (`untaught`, `seenAnswerRetry`, `flaggedContent`, `low-asr-unverified`).
 * - Đạt ngưỡng khi: `wrongCount >= 3` VÀ `distinctWrongSessions >= 2` (cách >= 30 phút hoặc khác ngày)
 *   VÀ (`wrongRate >= 0.40` HOẶC tái sai sau chuỗi >= 2 lần đúng ở buổi trước).
 */
export function evaluateWeaknessConfirmation(eventsForCode: readonly AttemptLogRecord[]): WeaknessConfirmationResult {
  const clean = eventsForCode.filter(isCleanLearnerAttempt).sort((a, b) => a.ts - b.ts);
  const totalAttempts = clean.length;
  const wrongEvents = clean.filter((e) => !e.correct);
  const wrongCount = wrongEvents.length;
  const wrongRate = totalAttempts > 0 ? Number((wrongCount / totalAttempts).toFixed(4)) : 0;
  const distinctWrongSessions = countDistinctSessionsWithGap(wrongEvents);

  // Kiểm tra tái sai sau khi đã có chuỗi >= 2 lần đúng ở buổi trước
  let relapsedAfterTwoClean = false;
  let correctRunBeforeLatest = 0;
  let lastCorrectSessionId: string | null = null;
  for (const ev of clean) {
    if (ev.correct) {
      correctRunBeforeLatest += 1;
      lastCorrectSessionId = ev.sessionId;
    } else {
      if (correctRunBeforeLatest >= 2 && lastCorrectSessionId && lastCorrectSessionId !== ev.sessionId) {
        relapsedAfterTwoClean = true;
      }
      correctRunBeforeLatest = 0;
    }
  }

  const confirmed =
    wrongCount >= WEAKNESS_MIN_WRONG_COUNT &&
    distinctWrongSessions >= WEAKNESS_MIN_DISTINCT_SESSIONS &&
    (wrongRate >= WEAKNESS_MIN_WRONG_RATE || relapsedAfterTwoClean);

  return {
    confirmed,
    totalAttempts,
    wrongCount,
    wrongRate,
    distinctWrongSessions,
    relapsedAfterTwoClean,
  };
}

export function isConfirmedWeakness(eventsForCode: readonly AttemptLogRecord[]): boolean {
  return evaluateWeaknessConfirmation(eventsForCode).confirmed;
}
