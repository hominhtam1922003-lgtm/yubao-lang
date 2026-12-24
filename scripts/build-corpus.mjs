/**
 * Build-time World Tree Corpus Compiler (`scripts/build-corpus.mjs`):
 * Đọc trực tiếp kho 11.533 mục từ thật từ `yubao-lang/public/data/zh-dictionary.json` + `content/radicals.json`,
 * thực thi Thuật toán 1 (Bao đóng 100% 1.463 chữ đơn khuyết + vệ sinh 24 nghĩa cụt + 32 slang an toàn)
 * và Thuật toán 2 (O(N*deg) Warnsdorff Kernel-Bridge Walk nối cầu bài k -> k+1),
 * xuất `public/data/zh-world-compiled.json` cho ứng dụng 3D nạp tức thì (< 15ms).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pinyin } from 'pinyin-pro';
import { CURATED_EXPANSION_PACK } from './extra-vocab-pack.mjs';

const YUBAO_ROOT = 'C:/Users/USER/OneDrive/Documents/GitHub/yubao-lang';
const OUT_DIR = path.resolve(process.cwd(), 'public/data');
fs.mkdirSync(OUT_DIR, { recursive: true });

const dictRaw = JSON.parse(fs.readFileSync(path.join(YUBAO_ROOT, 'public/data/zh-dictionary.json'), 'utf8'));
const radRaw = JSON.parse(fs.readFileSync(path.join(YUBAO_ROOT, 'content/radicals.json'), 'utf8'));

const CJK_RE = /[\u4e00-\u9fff]/g;
const TRUNC_TAIL_RE =
  /;\s*(?:cũng đọc là|hoặc đọc là|cũng viết là|cũng gọi là|biến thể của|tiếng Đài Loan đọc là|xem thêm|viết tắt của|còn gọi là)\s*$/i;
const CEDICT_CL_RE = /;\s*(?:LT|Lượng từ|CL)\s*:[^;]+/gi;
const INLINE_CEDICT_META_RE =
  /\((?:LT|CL|Lượng từ)\s*:[^)]*\)|\((?:hình thức kết hợp|dạng kết hợp|văn học)[^)]*\)/gi;
const SENSITIVE_CLAUSE_RE =
  /(?:^|;\s*)[^;]*(?:tiếng lóng|gái mại dâm|đồng tính|tình dục|khỏa thân|mại dâm|ma túy|tự sát|cưỡng hiếp|thô tục)[^;]*/gi;

const RING1_PRIORITY_WORDS = new Set([
  '你好', '早上好', '晚上好', '晚安', '越南', '我们', '你们', '他们', '她们',
  '谢谢你', '不好意思', '没关系', '对不起', '不客气', '请问', '中国', '汉语',
  '中文', '学习', '工作', '朋友', '老师', '学生', '手机', '电脑', '咖啡', '奶茶',
  '喝水', '喝茶', '吃饭', '加油', '太棒了', '别客气', '等一下',
]);

function sanitizeExample(rawEx) {
  if (!rawEx || !rawEx.h) return undefined;
  const h = String(rawEx.h).replace(/玉宝/g, '小明');
  const p = String(rawEx.p || '').replace(/Yù\s*bǎo/gi, 'Xiǎo Míng').replace(/Yubao/gi, 'Xiǎo Míng');
  const v = String(rawEx.v || '').replace(/Yubao/gi, 'Tiểu Minh').replace(/Ngọc Bảo/gi, 'Tiểu Minh');
  // If audio belonged to the old "Yubao" sentence, omit stale mp3 so Web Speech reads the updated clean sentence
  const changed = h !== String(rawEx.h);
  const a = changed ? '' : String(rawEx.a || '');
  return [h, p, v, a];
}

// Curated natural example sentences so 100% of Ring 1 (HSK 1) atoms have clear context + Pinyin + Vietnamese
const RING1_CURATED_EXAMPLES = {
  棒: ['你今天表现真棒！', 'nǐ jīn tiān biǎo xiàn zhēn bàng!', 'Hôm nay bạn thể hiện thật xuất sắc!'],
  木: ['这张桌子是木头做的。', 'zhè zhāng zhuō zi shì mù tou zuò de.', 'Chiếc bàn này được làm bằng gỗ.'],
  晚安: ['时间不早了，早点休息，晚安！', 'shí jiān bù zǎo le, zǎo diǎn xiū xi, wǎn ān!', 'Trễ rồi, nghỉ sớm nhé, chúc ngủ ngon!'],
  小姐: ['请问王小姐在办公室吗？', 'qǐng wèn Wáng xiǎo jie zài bàn gōng shì ma?', 'Xin hỏi cô Vương có ở văn phòng không?'],
  学院: ['他在语言学院学习汉语。', 'tā zài yǔ yán xué yuàn xué xí hàn yǔ.', 'Anh ấy học tiếng Trung ở học viện ngôn ngữ.'],
  网友: ['我们是网上认识的好网友。', 'wǒ men shì wǎng shàng rèn shi de hǎo wǎng yǒu.', 'Chúng tôi là bạn tốt quen qua mạng.'],
  火车站: ['请问去火车站坐几路车？', 'qǐng wèn qù huǒ chē zhàn zuò jǐ lù chē?', 'Xin hỏi đi ra nhà ga tàu hỏa bắt xe buýt số mấy?'],
  喝水: ['天气很热，记得多喝水。', 'tiān qì hěn rè, jì de duō hē shuǐ.', 'Trời nóng lắm, nhớ uống nhiều nước nhé.'],
  喝茶: ['爷爷每天早上都喜欢喝茶。', 'yé ye měi tiān zǎo shang dōu xǐ huan hē chá.', 'Ông nội mỗi sáng đều thích uống trà.'],
  早安: ['早安！祝你今天开心顺利。', 'zǎo ān! zhù nǐ jīn tiān kāi xīn shùn lì.', 'Chào buổi sáng! Chúc bạn hôm nay vui vẻ suôn sẻ.'],
  多少钱: ['请问这本词典多少钱？', 'qǐng wèn zhè běn cí diǎn duō shao qián?', 'Xin hỏi quyển từ điển này bao nhiêu tiền?'],
  没问题: ['放心吧，这件事交给我，没问题！', 'fàng xīn ba, zhè jiàn shì jiāo gěi wǒ, méi wèn tí!', 'Yên tâm đi, việc này giao cho tôi, không vấn đề gì!'],
  太好了: ['明天不用加班，太好了！', 'míng tiān bú yòng jiā bān, tài hǎo le!', 'Ngày mai không phải tăng ca, tuyệt quá!'],
  越南语: ['我的母语是越南语，现在在学汉语。', 'wǒ de mǔ yǔ shì yuè nán yǔ, xiàn zài zài xué hàn yǔ.', 'Tiếng mẹ đẻ của tôi là tiếng Việt, hiện đang học tiếng Trung.'],
  越南人: ['我是越南人，很高兴认识你。', 'wǒ shì yuè nán rén, hěn gāo xìng rèn shi nǐ.', 'Tôi là người Việt Nam, rất vui được làm quen với bạn.'],
  太棒了: ['你的中文发音越来越标准，太棒了！', 'nǐ de zhōng wén fā yīn yuè lái yuè biāo zhǔn, tài bàng le!', 'Phát âm tiếng Trung của bạn ngày càng chuẩn, tuyệt vời quá!'],
  真好看: ['你今天穿的这件衣服真好看！', 'nǐ jīn tiān chuān de zhè jiàn yī fu zhēn hǎo kàn!', 'Bộ đồ hôm nay bạn mặc đẹp thật đấy!'],
  真好吃: ['河内的河粉真好吃！', 'Hé nèi de hé fěn zhēn hǎo chī!', 'Phở Hà Nội ngon thật đấy!'],
  别客气: ['我们是朋友，别客气，随便坐。', 'wǒ men shì péng you, bié kè qi, suí biàn zuò.', 'Chúng ta là bạn bè, đừng khách sáo, cứ ngồi tự nhiên.'],
  走吧: ['大家都准备好了，我们走吧！', 'dà jiā dōu zhǔn bèi hǎo le, wǒ men zǒu ba!', 'Mọi người đều chuẩn bị xong rồi, chúng ta đi thôi nào!'],
  等一下: ['请等一下，我拿一下书包。', 'qǐng děng yí xià, wǒ ná yí xià shū bāo.', 'Đợi một chút nhé, tôi lấy cái cặp sách.'],
  生日快乐: ['祝你生日快乐，天天开心！', 'zhù nǐ shēng rì kuài lè, tiān tiān kāi xīn!', 'Chúc bạn sinh nhật vui vẻ, mỗi ngày đều hạnh phúc!'],
  新年快乐: ['祝大家新年快乐，万事如意！', 'zhù dà jiā xīn nián kuài lè, wàn shì rú yì!', 'Chúc mọi người năm mới vui vẻ, vạn sự như ý!'],
  一杯茶: ['请喝一杯茶，休息一下吧。', 'qǐng hē yì bēi chá, xiū xi yí xià ba.', 'Mời uống một tách trà, nghỉ ngơi một lát nhé.'],
  一本书: ['我每个月都会读一本书。', 'wǒ měi ge yuè dōu huì dú yì běn shū.', 'Mỗi tháng tôi đều đọc một quyển sách.'],
  两个人: ['我们两个人一起去图书馆学习。', 'wǒ men liǎng gè rén yì qǐ qù tú shū guǎn xué xí.', 'Hai người chúng tôi cùng đi thư viện học bài.'],
};

const extractCjk = (s) => String(s || '').match(CJK_RE) ?? [];
const hskToRing = (tag) => {
  const t = String(tag || '').trim();
  if (t === 'HSK 1' || t === 'HSK 3.0-1') return 1;
  if (t === 'HSK 2' || t === 'HSK 3.0-2') return 2;
  if (t === 'HSK 3' || t === 'HSK 3.0-3') return 3;
  if (t === 'HSK 4' || t === 'HSK 3.0-4') return 4;
  if (t === 'HSK 5' || t === 'HSK 3.0-5') return 5;
  if (t === 'HSK 6' || t === 'HSK 3.0-6') return 6;
  return 7;
};

function sanitizeMeaning(raw) {
  let s = String(raw || '').trim();
  const wasTrunc = TRUNC_TAIL_RE.test(s);
  if (wasTrunc) s = s.replace(TRUNC_TAIL_RE, '').trim();
  s = s
    .replace(CEDICT_CL_RE, '')
    .replace(INLINE_CEDICT_META_RE, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([;,])/g, '$1')
    .replace(/;\s*;/g, ';')
    .replace(/^[;,\s]+|[;,\s]+$/g, '');
  const hadSens = SENSITIVE_CLAUSE_RE.test(s);
  SENSITIVE_CLAUSE_RE.lastIndex = 0;
  let safe = hadSens
    ? s.replace(SENSITIVE_CLAUSE_RE, '').replace(/^[;,\s]+|[;,\s]+$/g, '').replace(/;\s*;/g, ';').trim()
    : s;
  if (!safe) safe = s;
  return { safe, wasTrunc, hadSens };
}

function primaryGloss(v) {
  return (
    String(v || '')
      .split(/[;,]/)
      .map((p) => p.replace(/\([^)]*\)/g, '').trim())
      .find((p) => p.length > 0)
      ?.toLowerCase() ?? ''
  );
}

// 1. Radical lookup & Vietnamese radical meanings from content/radicals.json
const radicalByChar = new Map();
const radMeanings = {};
for (const [ch, info] of Object.entries(radRaw.characters ?? {})) {
  if (info?.radical) radicalByChar.set(ch, info.radical);
}
for (const [rk, rv] of Object.entries(radRaw.radicals ?? {})) {
  if (rv?.meaning) radMeanings[rk] = String(rv.meaning).trim();
  if (rv && Array.isArray(rv.chars)) {
    for (const ch of rv.chars) if (!radicalByChar.has(ch)) radicalByChar.set(ch, rk);
  }
}

// Curated visual/component mnemonics for the foundational pictograph-first beginner ladder
const VISUAL_MNEMONICS = {
  一: 'Một nét ngang duy nhất tượng trưng cho số 1 — nhìn một lần là nhớ mãi.',
  二: 'Hai nét ngang xếp song song (nét trên ngắn, nét dưới dài) tượng trưng cho số 2.',
  三: 'Ba nét ngang xếp tầng tượng trưng cho số 3 (trời · người · đất).',
  人: 'Hai nét phẩy và mác tựa vào nhau như hình đôi chân người đang bước đi.',
  大: 'Chữ 人 (người) dang rộng hai cánh tay bằng nét ngang — biểu thị sự to lớn.',
  小: 'Nét sổ móc ở giữa tách hai chấm nhỏ sang hai bên — biểu thị sự nhỏ bé.',
  日: 'Hình ô cửa sổ có tia nắng ở giữa — tượng trưng cho mặt trời và một ngày.',
  月: 'Hình vầng trăng khuyết có hai vệt mây mảnh vắt ngang — mặt trăng và tháng.',
  山: 'Ba đỉnh núi cao nhô lên trên mặt đất — nhìn hình là thấy ngay ngọn núi.',
  水: 'Dòng nước chảy ở giữa với các tia nước bắn sang hai bên.',
  火: 'Hai chấm tia lửa bắn lên quanh chữ 人 — ngọn lửa đang bùng cháy.',
  木: 'Thân cây thẳng, cành xòe ngang và rễ đâm xuống hai bên — cây cối, gỗ.',
  口: 'Khung hình vuông mở rộng giống hệt hình cái miệng đang nói.',
  手: 'Bàn tay xòe các ngón cầm nắm — xuất hiện trong rất nhiều động từ chỉ hành động.',
  心: 'Hình trái tim cong nâng ba chấm nhịp đập — trái tim, tấm lòng, cảm xúc.',
  女: 'Dáng người phụ nữ ngồi dịu dàng, thanh thoát.',
  子: 'Hình em bé quấn tã đang giơ hai tay lên.',
  好: 'Chữ hội ý kinh điển: Phụ nữ (女) ôm em bé (子) = Tốt đẹp, hạnh phúc, khỏe mạnh!',
  四: 'Khung vuông (囗) khép kín bao quanh đôi nét bên trong — số 4.',
  五: 'Nét đan chéo gọn giữa hai thanh ngang — số 5 (ngũ).',
  六: 'Mái nhà có chóp chấm phía trên và hai chân mở dưới — số 6 (lục).',
  七: 'Nét ngang cắt qua nét sổ cong gập như góc số 7.',
  八: 'Hai nét mở rộng tỏa ra hai phía — số 8 (bát, biểu tượng phát đạt).',
  九: 'Nét phẩy xuyên qua nét cong móc vươn lên — số 9 (cửu).',
  十: 'Nét ngang và nét sổ cắt nhau thành dấu cộng (+) tròn đầy — số 10.',
  我: 'Như bàn tay cầm cây giáo bảo vệ chính mình — đại từ ngôi thứ nhất: tôi, mình.',
  你: 'Bộ nhân đứng (亻 chỉ người) ghép với 尔 — người đối diện trước mặt: bạn.',
  他: 'Bộ nhân đứng (亻 chỉ người) ghép với 也 — người thứ ba: anh ấy.',
  她: 'Đổi bộ nhân đứng thành bộ nữ (女) — người thứ ba là nữ: cô ấy.',
  们: 'Bộ nhân đứng (亻) + 门 (cửa) — chỉ nhóm người cùng một nhà: hậu tố số nhiều (我们 = chúng tôi, 你们 = các bạn).',
  什: 'Bộ nhân đứng (亻) + 十 (mười) — ghép trong 什么 (cái gì).',
  么: 'Hình sợi tơ nhỏ rút gọn — âm nhẹ nối cuối trong 什么 (gì), 怎么 (sao).',
  现: 'Bộ ngọc (王) + 见 (thấy) — viên ngọc hiện ra trước mắt: hiện tại (现在).',
  果: 'Mặt trời / quả tròn (田) treo trên ngọn cây (木) — trái cây, kết quả (苹果 · 结果).',
  候: 'Bộ nhân đứng (亻) quan sát thời khắc — lúc, thời gian (时候 · 气候).',
  工: 'Hình chiếc thước thợ mộc nối trời và đất — công việc, lao động (工作 · 工人).',
  作: 'Bộ nhân đứng (亻) đứng lên làm việc — làm, sáng tác (工作 · 作业).',
  怎: 'Chữ 乍 đứng trên trái tim (心) — trong lòng băn khoăn hỏi "làm sao?" (怎么).',
  喜: 'Trống rộn ràng đặt trên miệng cười (口) — vui mừng, yêu thích (喜欢).',
  欢: 'Bàn tay (又) + miệng mở reo (欠) — hoan hỉ, chào đón (喜欢 · 欢迎).',
  今: 'Mái che (人) giữ lấy khoảnh khắc hiện tại — hôm nay, hiện nay (今天 · 今年).',
  觉: 'Học hỏi nhìn thấy (见) điều mới — cảm giác (觉得) hoặc giấc ngủ (睡觉).',
  孩: 'Bộ tử (子 em bé) + 亥 — đứa trẻ, con nhỏ (孩子 · 女孩).',
  样: 'Bộ mộc (木) + 羊 — khuôn mẫu gỗ: kiểu dáng, giống như (样子 · 怎么样).',
  朋: 'Hai vầng trăng (月 + 月) sóng đôi bên nhau — bạn bè thân thiết (朋友).',
  友: 'Hai bàn tay (又) nắm chặt lấy nhau — tình hữu nghị, bạn bè (朋友 · 友好).',
  校: 'Bộ mộc (木) + 交 — ngôi nhà gỗ nơi thầy trò gặp gỡ: trường học (学校).',
  身: 'Hình dáng thân người đứng nghiêng — thân thể, bản thân (身体 · 身边).',
  认: 'Bộ ngôn (讠 lời nói) + 人 (người) — gọi tên nhận ra người quen (认识).',
  识: 'Bộ ngôn (讠) + 只 — nói ra hiểu biết của mình: quen biết, kiến thức (认识).',
  钟: 'Bộ kim (钅 kim loại) + 中 — chiếc chuông đồng ngân vang báo giờ (点钟 · 分钟).',
  明: 'Mặt trời (日) sánh đôi cùng mặt trăng (月) — sáng rực rỡ, ngày mai (明天 · 明白).',
  谢: 'Bộ ngôn (讠 lời nói) + 射 — gửi lời biết ơn chân thành: cảm ơn (谢谢).',
  影: 'Mặt trời chiếu khung cảnh (景) đổ ba vệt bóng (彡) — hình bóng, phim ảnh (电影).',
  昨: 'Bộ nhật (日 ngày) + 乍 — ngày vừa mới trôi qua: hôm qua (昨天).',
  生: 'Mầm non nhú thẳng lên khỏi mặt đất (土) — sinh ra, cuộc sống, học sinh (生活 · 学生).',
  医: 'Chiếc hộp đựng mũi tên (矢) chữa vết thương — y tế, bác sĩ (医生 · 医院).',
  儿: 'Hình hai chân em bé chập chững bước — đứa trẻ, con (儿子 · 女儿).',
  视: 'Bộ thị (礻) + 见 (nhìn) — quan sát, màn hình nhìn thấy (电视 · 视频).',
  午: 'Hình chiếc chày đứng thẳng giữa trời trưa — buổi trưa (中午 · 上午 · 下午).',
  习: 'Đôi cánh chim non vỗ đi vỗ lại để tập bay — luyện tập, học tập (学习 · 复习).',
  师: 'Người cầm cờ dẫn dắt đám đông — thầy giáo, sư phụ (老师 · 师傅).',
  机: 'Bộ mộc (木) + 几 — cơ cấu khung gỗ xưa, nay chỉ máy móc (手机 · 飞机).',
  安: 'Người phụ nữ (女) ở yên ấm dưới mái nhà (宀) — bình an, yên tâm (安全 · 早安).',
  漂: 'Bộ chấm thủy (氵) + 票 — bồng bềnh trên nước, ghép 漂亮 nghĩa là xinh đẹp.',
  亮: 'Ngọn đèn treo trên lầu cao (高 rút gọn) — sáng sủa, rực rỡ (漂亮 · 月亮).',
  兴: 'Bốn bàn tay cùng nâng lên reo mừng — hứng khởi, vui vẻ (高兴 · 兴趣).',
  脑: 'Bộ nguyệt (月 chỉ cơ thể) — cơ quan trung tâm suy nghĩ: bộ não, máy tính (电脑).',
  客: 'Mỗi người (各) bước vào dưới mái nhà (宀) — vị khách đến thăm (客人 · 不客气).',
  场: 'Bộ thổ (土 đất) + 扬 — bãi đất rộng tụ họp: quảng trường, sân bãi (商场 · 机场).',
  房: 'Cánh cửa (户) bao bọc không gian vuông (方) — căn phòng, ngôi nhà (房间 · 房子).',
  衣: 'Hình cổ áo và hai vạt áo buông xuống — quần áo, y phục (衣服 · 大衣).',
  服: 'Bộ nguyệt (月 thân người) mặc đồ vừa vặn — phục trang, phục vụ (衣服 · 服务).',
  气: 'Ba làn hơi nước bốc lên không trung — không khí, hơi thở, thời tiết (天气 · 客气).',
  同: 'Mọi miệng (口) cất tiếng chung một mái khung — giống nhau, cùng nhau (同学 · 同意).',
  星: 'Ánh sáng mặt trời (日) sinh ra (生) muôn vì sao đêm — ngôi sao, tuần lễ (星期).',
  期: 'Hẹn nhau theo chu kỳ mặt trăng (月) — kỳ hạn, thứ ngày trong tuần (星期).',
  苹: 'Bộ thảo (艹 thực vật) + 平 — ghép thành 苹果 (quả táo bình an).',
  商: 'Gian hàng có mái che bày bán — thương mại, cửa hàng (商店 · 商场).',
  桌: 'Bề mặt phẳng đặt trên chân gỗ (木) — cái bàn (桌子 · 书桌).',
  白: 'Tia nắng rọi xuống mặt trời (日) phát ánh sáng tinh khiết — màu trắng (明白 · 白天).',
  椅: 'Bộ mộc (木 gỗ) + 奇 — chiếc ghế gỗ dựa lưng (椅子).',
  京: 'Cổng thành cao lớn trên gò đất — kinh đô (北京 = Bắc Kinh).',
  文: 'Hình hoa văn đan chéo gọn gàng — chữ viết, văn hóa (中文 · 文化).',
  目: 'Hình con mắt xoay dọc với hai đường mí — đôi mắt, mục lục (目录 · 目前).',
  汉: 'Bộ chấm thủy (氵) chỉ dòng sông Hán — tiếng Hán, chữ Hán (汉语 · 汉字).',
  语: 'Bộ ngôn (讠 lời nói) + 吾 (tôi) — ngôn ngữ lời nói (汉语 · 越南语).',
  租: 'Bộ hòa (禾 lúa) + 且 — xưa trả tô lúa, nay là thuê mướn (出租车 · 房租).',
  系: 'Nét phẩy trên sợi tơ (糸) kết nối lại — hệ thống, liên hệ (没关系 · 联系).',
  网: 'Khung lưới đan hai chữ X bên trong — tấm lưới, mạng Internet (上网 · 网站).',
  馆: 'Bộ thực (饣 đồ ăn) + 官 — quán ăn, dinh quán, thư viện (饭馆 · 图书馆).',
  汽: 'Bộ chấm thủy (氵) + 气 (hơi) — hơi nước, động cơ xe hơi (汽车 · 汽油).',
  耳: 'Hình vành tai người nhìn nghiêng — đôi tai (耳朵 · 耳机).',
  假: 'Bộ nhân đứng (亻) + 叚 — kỳ nghỉ phép (放假) hoặc đồ giả.',
  棒: 'Bộ mộc (木 gỗ) + 奉 — cây gậy chắc tay, khẩu ngữ khen "tuyệt vời" (真棒 · 太棒了).',
  越: 'Bộ tẩu (走 bước vượt qua) + 戉 — vượt lên, âm Hán-Việt "Việt" (越南 = Việt Nam).',
  南: 'Chiếc chuông đồng cổ hướng về phương nắng ấm — phương Nam (越南 · 南方).',
  早: 'Mặt trời (日) vừa nhô lên trên cành cây (十) — buổi sáng sớm (早上好 · 早安).',
  晚: 'Bộ nhật (日) + 免 (hết nắng) — buổi tối, muộn (晚上好 · 晚安).',
  咖: 'Bộ khẩu (口) + 加 — âm phiên dịch đầu của từ 咖啡 (cà phê).',
  啡: 'Bộ khẩu (口) + 非 — ghép đôi cùng 咖 tạo thành 咖啡 (cà phê).',
  奶: 'Bộ nữ (女) + 乃 — sữa (牛奶 · 奶茶 = trà sữa).',
  杯: 'Bộ mộc (木) + 不 — chiếc cốc, ly uống nước (一杯水 · 一杯茶).',
  两: 'Khung cân đối chứa đôi người (从) — số hai đi kèm lượng từ (两个人).',
  加: 'Dùng sức lực (力) và lời động viên (口) — thêm vào, cổ vũ (加油).',
  油: 'Bộ chấm thủy (氵) + 由 — dầu ăn, xăng dầu (加油 = cố lên!).',
  别: 'Con dao (刂) tách riêng ra — đừng, khác biệt (别客气 · 别人).',
  等: 'Bộ trúc (竹 thẻ tre) + 寺 — xếp hàng chờ đợi (等一下).',
  意: 'Âm thanh (音) vang lên từ trái tim (心) — ý nghĩa, suy nghĩ (意思 · 同意).',
  思: 'Ruộng đồng trí não (田) kết nối với trái tim (心) — suy nghĩ, nhớ nhung (意思 · 思考).',
};

// 2. Compositional Closure (Algorithm 1)
const t0 = performance.now();
const dedup = new Map();
for (const w of dictRaw.words) {
  if (!w || !w.h || !w.v) continue;
  const h = w.h.trim();
  const prev = dedup.get(h);
  if (!prev || hskToRing(w.hsk) < hskToRing(prev.hsk)) dedup.set(h, w);
}
// Bổ sung 30 chữ tượng hình cơ bản nhất + 56 từ giao tiếp/đời sống/công nghệ/Việt Nam thiết yếu bị thiếu trong kho gốc
const FOUNDATIONAL_EXTRAS = [
  ['山', 'shān', 'núi', '山', 'HSK 1'],
  ['水', 'shuǐ', 'nước', '水', 'HSK 1'],
  ['火', 'huǒ', 'lửa', '火', 'HSK 1'],
  ['木', 'mù', 'cây; gỗ', '木', 'HSK 1'],
  ['土', 'tǔ', 'đất', '土', 'HSK 1'],
  ['金', 'jīn', 'vàng; kim loại', '金', 'HSK 1'],
  ['日', 'rì', 'mặt trời; ngày', '日', 'HSK 1'],
  ['月', 'yuè', 'mặt trăng; tháng', '月', 'HSK 1'],
  ['风', 'fēng', 'gió', '风', 'HSK 1'],
  ['云', 'yún', 'mây', '云', 'HSK 1'],
  ['雨', 'yǔ', 'mưa', '雨', 'HSK 1'],
  ['树', 'shù', 'cây cối', '木', 'HSK 1'],
  ['花', 'huā', 'hoa', '艹', 'HSK 1'],
  ['草', 'cǎo', 'cỏ', '艹', 'HSK 1'],
  ['星', 'xīng', 'ngôi sao', '日', 'HSK 1'],
  ['海', 'hǎi', 'biển', '氵', 'HSK 1'],
  ['天', 'tiān', 'trời; ngày', '大', 'HSK 1'],
  ['地', 'dì', 'đất; mặt đất', '土', 'HSK 1'],
  ['人', 'rén', 'người', '人', 'HSK 1'],
  ['心', 'xīn', 'tim; tấm lòng', '心', 'HSK 1'],
  ['手', 'shǒu', 'bàn tay', '手', 'HSK 1'],
  ['口', 'kǒu', 'miệng', '口', 'HSK 1'],
  ['目', 'mù', 'mắt', '目', 'HSK 1'],
  ['耳', 'ěr', 'tai', '耳', 'HSK 1'],
  ['门', 'mén', 'cửa', '门', 'HSK 1'],
  ['车', 'chē', 'xe', '车', 'HSK 1'],
  ['马', 'mǎ', 'ngựa', '马', 'HSK 1'],
  ['鱼', 'yú', 'cá', '鱼', 'HSK 1'],
  ['鸟', 'niǎo', 'chim', '鸟', 'HSK 1'],
  ['光', 'guāng', 'ánh sáng', '儿', 'HSK 1'],
  // Giao tiếp sinh hoạt cơ bản & thiết yếu (HSK 1-2)
  ['喝水', 'hē shuǐ', 'uống nước', '口', 'HSK 1'],
  ['喝茶', 'hē chá', 'uống trà', '口', 'HSK 1'],
  ['早安', 'zǎo ān', 'chào buổi sáng', '日', 'HSK 1'],
  ['多少钱', 'duō shao qián', 'bao nhiêu tiền', '夕', 'HSK 1'],
  ['没问题', 'méi wèn tí', 'không vấn đề gì; được thôi', '氵', 'HSK 1'],
  ['太好了', 'tài hǎo le', 'tuyệt quá; tốt quá rồi', '大', 'HSK 1'],
  ['真棒', 'zhēn bàng', 'thật giỏi; xuất sắc', '目', 'HSK 2'],
  ['辛苦了', 'xīn kǔ le', 'vất vả rồi', '辛', 'HSK 2'],
  ['打扰一下', 'dǎ rǎo yí xià', 'xin lỗi làm phiền một chút', '扌', 'HSK 2'],
  ['请问一下', 'qǐng wèn yí xià', 'xin hỏi một chút', '讠', 'HSK 2'],
  ['吃药', 'chī yào', 'uống thuốc', '口', 'HSK 2'],
  ['直走', 'zhí zǒu', 'đi thẳng', '目', 'HSK 2'],
  ['多喝热水', 'duō hē rè shuǐ', 'uống nhiều nước ấm nhé', '夕', 'HSK 2'],
  ['发音', 'fā yīn', 'phát âm', '又', 'HSK 2'],
  ['笔画', 'bǐ huà', 'nét chữ; số nét', '竹', 'HSK 2'],
  ['部首', 'bù shǒu', 'bộ thủ chữ Hán', '阝', 'HSK 2'],
  ['偏旁', 'piān páng', 'thiên bàng; thành phần chữ Hán', '亻', 'HSK 3'],
  ['造句', 'zào jù', 'đặt câu', '辶', 'HSK 2'],
  ['造词', 'zào cí', 'ghép từ; tạo từ mới', '辶', 'HSK 3'],
  // Đời sống hiện đại, mua sắm, di chuyển & du lịch (HSK 2-4)
  ['洗漱', 'xǐ shù', 'rửa mặt đánh răng; vệ sinh cá nhân', '氵', 'HSK 3'],
  ['扫码', 'sǎo mǎ', 'quét mã QR', '扌', 'HSK 2'],
  ['支付宝', 'zhī fù bǎo', 'Alipay (ví điện tử)', '支', 'HSK 3'],
  ['充电宝', 'chōng diàn bǎo', 'sạc dự phòng', '儿', 'HSK 3'],
  ['上传', 'shàng chuán', 'tải lên (upload)', '一', 'HSK 3'],
  ['点赞', 'diǎn zàn', 'nhấn thích (like); khen ngợi', '灬', 'HSK 3'],
  ['打卡', 'dǎ kǎ', 'chấm công; check-in; điểm danh học mỗi ngày', '扌', 'HSK 3'],
  ['登机口', 'dēng jī kǒu', 'cổng lên máy bay', '癶', 'HSK 3'],
  ['退房', 'tuì fáng', 'trả phòng khách sạn', '辶', 'HSK 3'],
  ['红绿灯', 'hóng lǜ dēng', 'đèn giao thông (đèn đỏ đèn xanh)', '纟', 'HSK 2'],
  ['斑马线', 'bān mǎ xiàn', 'vạch kẻ đường cho người đi bộ', '王', 'HSK 3'],
  ['靠谱', 'kào pǔ', 'đáng tin cậy; chắc chắn', '非', 'HSK 4'],
  ['包邮', 'bāo yóu', 'miễn phí vận chuyển (freeship)', '勹', 'HSK 3'],
  ['客服', 'kè fú', 'chăm sóc khách hàng', '宀', 'HSK 3'],
  ['取件', 'qǔ jiàn', 'lấy bưu kiện; nhận hàng giao', '又', 'HSK 3'],
  ['上线', 'shàng xiàn', 'lên mạng; phát hành chính thức (go live)', '一', 'HSK 4'],
  ['算法', 'suàn fǎ', 'thuật toán', '竹', 'HSK 4'],
  ['机器学习', 'jī qì xué xí', 'học máy (Machine Learning)', '木', 'HSK 5'],
  ['编程语言', 'biān chéng yǔ yán', 'ngôn ngữ lập trình', '纟', 'HSK 5'],
  // Việt Nam & giao thoa văn hóa cho người học Việt (HSK 1-3)
  ['越南语', 'yuè nán yǔ', 'tiếng Việt', '走', 'HSK 1'],
  ['越南盾', 'yuè nán dùn', 'đồng Việt Nam (VND)', '走', 'HSK 2'],
  ['越南人', 'yuè nán rén', 'người Việt Nam', '走', 'HSK 1'],
  ['河内', 'hé nèi', 'Hà Nội', '氵', 'HSK 2'],
  ['胡志明市', 'hú zhì míng shì', 'Thành phố Hồ Chí Minh', '月', 'HSK 2'],
  ['岘港', 'xiàn gǎng', 'Đà Nẵng', '山', 'HSK 3'],
  ['下龙湾', 'xià lóng wān', 'Vịnh Hạ Long', '一', 'HSK 3'],
  ['芽庄', 'yá zhuāng', 'Nha Trang', '艹', 'HSK 3'],
  ['富国岛', 'fù guó dǎo', 'đảo Phú Quốc', '宀', 'HSK 3'],
  ['会安', 'huì ān', 'Hội An', '人', 'HSK 3'],
  ['河粉', 'hé fěn', 'phở', '氵', 'HSK 2'],
  ['春卷', 'chūn juǎn', 'nem rán; gỏi cuốn', '日', 'HSK 2'],
  ['法棍', 'fǎ gùn', 'bánh mì baguette', '氵', 'HSK 3'],
  ['冰咖啡', 'bīng kā fēi', 'cà phê đá', '冫', 'HSK 2'],
  ['滴漏咖啡', 'dī lòu kā fēi', 'cà phê phin', '氵', 'HSK 3'],
  ['鱼露', 'yú lù', 'nước mắm', '鱼', 'HSK 3'],
  ['奥黛', 'ào dài', 'áo dài Việt Nam', '大', 'HSK 3'],
  ['斗笠', 'dǒu lì', 'nón lá', '斗', 'HSK 3'],
  ['摩托车', 'mó tuō chē', 'xe máy', '手', 'HSK 2'],
  // Mở rộng thêm chủ đề Ẩm thực, Du lịch, Công sở, Cảm xúc & Giao tiếp (42 mục)
  ['奶茶', 'nǎi chá', 'trà sữa', '女', 'HSK 1'],
  ['火锅', 'huǒ guō', 'lẩu', '火', 'HSK 2'],
  ['烧烤', 'shāo kǎo', 'đồ nướng', '火', 'HSK 2'],
  ['点单', 'diǎn dān', 'gọi món; đặt đơn', '灬', 'HSK 2'],
  ['微辣', 'wēi là', 'cay nhẹ', '彳', 'HSK 2'],
  ['不辣', 'bú là', 'không cay', '一', 'HSK 2'],
  ['少冰', 'shǎo bīng', 'ít đá', '小', 'HSK 2'],
  ['去冰', 'qù bīng', 'không đá', '土', 'HSK 2'],
  ['半糖', 'bàn táng', 'nửa đường (50% đường)', '十', 'HSK 2'],
  ['无糖', 'wú táng', 'không đường', '一', 'HSK 2'],
  ['开票', 'kāi piào', 'xuất hóa đơn', '廾', 'HSK 3'],
  ['转账', 'zhuǎn zhàng', 'chuyển khoản', '车', 'HSK 3'],
  ['收款码', 'shōu kuǎn mǎ', 'mã QR nhận tiền', '攵', 'HSK 3'],
  ['打车', 'dǎ chē', 'gọi xe taxi / xe công nghệ', '扌', 'HSK 2'],
  ['定位', 'dìng wèi', 'định vị vị trí', '宀', 'HSK 3'],
  ['换乘', 'huàn chéng', 'chuyển tuyến (tàu/xe)', '扌', 'HSK 3'],
  ['过安检', 'guò ān jiǎn', 'qua cổng kiểm tra an ninh', '辶', 'HSK 3'],
  ['免税店', 'miǎn shuì diàn', 'cửa hàng miễn thuế', '儿', 'HSK 3'],
  ['景点', 'jǐng diǎn', 'điểm tham quan; danh thắng', '日', 'HSK 2'],
  ['拍照', 'pāi zhào', 'chụp ảnh', '扌', 'HSK 2'],
  ['自拍', 'zì pāi', 'chụp ảnh tự sướng', '自', 'HSK 3'],
  ['民宿', 'mín sù', 'homestay; nhà nghỉ bản địa', '氏', 'HSK 3'],
  ['前台', 'qián tái', 'quầy lễ tân', '刂', 'HSK 2'],
  ['房卡', 'fáng kǎ', 'thẻ phòng khách sạn', '户', 'HSK 3'],
  ['延时', 'yán shí', 'trì hoãn; độ trễ', '廴', 'HSK 4'],
  ['备份', 'bèi fèn', 'sao lưu dữ liệu', '夂', 'HSK 4'],
  ['云盘', 'yún pán', 'lưu trữ đám mây', '二', 'HSK 4'],
  ['截图', 'jié tú', 'chụp ảnh màn hình', '戈', 'HSK 3'],
  ['群聊', 'qún liáo', 'nhóm trò chuyện', '羊', 'HSK 3'],
  ['语音', 'yǔ yīn', 'tin nhắn thoại; giọng nói', '讠', 'HSK 3'],
  ['视频通话', 'shì pín tōng huà', 'gọi video', '见', 'HSK 3'],
  ['投简历', 'tóu jiǎn lì', 'nộp hồ sơ xin việc (CV)', '扌', 'HSK 4'],
  ['入职', 'rù zhí', 'nhận việc; gia nhập công ty', '入', 'HSK 4'],
  ['年终奖', 'nián zhōng jiǎng', 'thưởng cuối năm', '干', 'HSK 4'],
  ['效率高', 'xiào lǜ gāo', 'hiệu suất cao', '攵', 'HSK 3'],
  ['自律', 'zì lǜ', 'kỷ luật bản thân', '自', 'HSK 4'],
  ['松弛感', 'sōng chí gǎn', 'cảm giác thư thái, thoải mái', '木', 'HSK 5'],
  ['共鸣', 'gòng míng', 'sự đồng cảm; cộng hưởng', '八', 'HSK 5'],
  ['干货', 'gān huò', 'kiến thức thực chiến, giá trị cốt lõi', '干', 'HSK 4'],
  ['复盘', 'fù pán', 'tổng kết rút kinh nghiệm', '夂', 'HSK 5'],
  ['书签', 'shū qiān', 'kẹp sách (bookmark)', '乛', 'HSK 2'],
  ['目录', 'mù lù', 'mục lục', '目', 'HSK 3'],
];
for (const [h, p, v, r, hsk] of FOUNDATIONAL_EXTRAS) {
  if (!dedup.has(h)) {
    dedup.set(h, { h, p, v, r, hsk: hsk || 'HSK 1', a: '' });
  }
}
for (const [h, p, v, r, hsk, mn, ex] of CURATED_EXPANSION_PACK) {
  if (!dedup.has(h)) {
    dedup.set(h, {
      h,
      p,
      v,
      r,
      hsk: hsk || 'HSK 3',
      a: '',
      ...(mn ? { mn } : {}),
      ...(ex ? { ex: [{ h: ex[0], p: ex[1], v: ex[2], a: ex[3] || '' }] } : {}),
    });
  }
}
// Promote essential everyday Ring 1 words (e.g. 你好, 早上好, 越南) out of untagged HSK 7 into Ring 1
for (const h of RING1_PRIORITY_WORDS) {
  const entry = dedup.get(h);
  if (entry && hskToRing(entry.hsk) > 1) {
    entry.hsk = 'HSK 1';
  }
}
const uniqueWords = [...dedup.values()];
const wordSet = new Set(dedup.keys());
const dictChars = dictRaw.chars ?? {};

// Build complete Simplified -> Traditional lookup from dictionary `.t` entries (+3 edge simplified chars)
const s2tMap = new Map([
  ['钻', '鑽'],
  ['驮', '馱'],
  ['岘', '峴'],
  ['柠', '檸'],
]);
for (const w of dictRaw.words) {
  if (!w?.h || !w?.t) continue;
  const hs = extractCjk(w.h);
  const ts = extractCjk(w.t);
  if (hs.length === ts.length) {
    for (let i = 0; i < hs.length; i++) {
      if (hs[i] !== ts[i] && !s2tMap.has(hs[i])) s2tMap.set(hs[i], ts[i]);
    }
  }
}

function lookupCharHv(ch) {
  const entry = dictChars[ch] ?? dictChars[s2tMap.get(ch)];
  const rawHv = entry?.[0]?.split('/')[0]?.trim() || '';
  return rawHv ? rawHv.replace(/^./, (m) => m.toUpperCase()) : '';
}

function resolveWordHv(word, existingHv) {
  const cs = extractCjk(word);
  const cleanExisting = String(existingHv || '').trim();
  if (cleanExisting && cleanExisting.split(/\s+/).length === cs.length) {
    return cleanExisting;
  }
  const parts = cs.map(lookupCharHv);
  return parts.length > 0 && parts.every(Boolean) ? parts.join(' ') : '';
}

const earliestRing = new Map();
const charCompounds = new Map();
const coAdj = new Map();
const rawSingles = new Map();
const rawCompounds = [];

for (const w of uniqueWords) {
  const h = w.h.trim();
  const cs = extractCjk(h);
  if (!cs.length) continue;
  const r = hskToRing(w.hsk);
  for (const c of cs) {
    const prev = earliestRing.get(c);
    if (prev === undefined || r < prev) earliestRing.set(c, r);
  }
  if (cs.length === 1) {
    rawSingles.set(cs[0], w);
  } else {
    rawCompounds.push(w);
    const uniq = [...new Set(cs)];
    for (const c of uniq) {
      if (!charCompounds.has(c)) charCompounds.set(c, []);
      charCompounds.get(c).push(h);
    }
    for (let i = 0; i < uniq.length; i++) {
      for (let j = i + 1; j < uniq.length; j++) {
        const [a, b] = [uniq[i], uniq[j]];
        if (!coAdj.has(a)) coAdj.set(a, new Map());
        if (!coAdj.has(b)) coAdj.set(b, new Map());
        coAdj.get(a).set(b, (coAdj.get(a).get(b) || 0) + 1);
        coAdj.get(b).set(a, (coAdj.get(b).get(a) || 0) + 1);
      }
    }
  }
}

const pairedLoanMap = new Map();
let pairedLoanPairs = 0;
for (const w of rawCompounds) {
  const cs = extractCjk(w.h);
  if (cs.length === 2 && cs[0] !== cs[1] && !rawSingles.has(cs[0]) && !rawSingles.has(cs[1])) {
    if ((charCompounds.get(cs[0])?.length ?? 0) === 1 && (charCompounds.get(cs[1])?.length ?? 0) === 1) {
      if (!pairedLoanMap.has(cs[0]) && !pairedLoanMap.has(cs[1])) {
        pairedLoanMap.set(cs[0], { partner: cs[1], word: w });
        pairedLoanMap.set(cs[1], { partner: cs[0], word: w });
        pairedLoanPairs++;
      }
    }
  }
}

let cleanedTrunc = 0;
let scrubbedSens = 0;
let autoClosed = 0;
const atoms = [];
const atomById = new Map();

// Clean beginner-friendly overrides where raw CEDICT glosses led with rare/secondary senses (e.g. 日='Nhật', 作='zuō')
const CURATED_STARTER_OVERRIDES = {
  日: { v: 'mặt trời; ngày' },
  月: { v: 'mặt trăng; tháng' },
  火: { v: 'lửa; ngọn lửa' },
  女: { v: 'phụ nữ; con gái' },
  子: { v: 'con cái; em bé' },
  五: { v: 'năm (số 5)' },
  七: { v: 'bảy' },
  八: { v: 'tám' },
  九: { v: 'chín' },
  们: { v: 'chúng, các (số nhiều cho người)' },
  作: { p: 'zuò', v: 'làm; công việc; tác phẩm' },
};

for (const [ch, ring] of earliestRing) {
  const existing = rawSingles.get(ch);
  const comps = charCompounds.get(ch) ?? [];
  const hv = lookupCharHv(ch);
  const ov = CURATED_STARTER_OVERRIDES[ch];

  if (existing) {
    const san = sanitizeMeaning(ov?.v || existing.v);
    if (san.wasTrunc) cleanedTrunc++;
    if (san.hadSens) scrubbedSens++;
    const rawEx = Array.isArray(existing.ex) && existing.ex[0]?.h ? existing.ex[0] : null;
    const a = {
      id: ch,
      tier: 1,
      ring,
      p: ov?.p || existing.p || pinyin(ch, { toneType: 'symbol' }),
      v: san.safe,
      hv: resolveWordHv(ch, existing.hv) || hv,
      r: existing.r || radicalByChar.get(ch) || '',
      a: existing.a || '',
      mc: 'free',
      prod: comps.length,
      up: comps.slice(0, 6),
      g: primaryGloss(san.safe),
      mn: VISUAL_MNEMONICS[ch] || (existing.mn ? String(existing.mn).trim() : ''),
      ex: sanitizeExample(rawEx),
    };
    atoms.push(a);
    atomById.set(ch, a);
  } else {
    autoClosed++;
    const pair = pairedLoanMap.get(ch);
    const py = pinyin(ch, { toneType: 'symbol' });
    let v, mc;
    if (pair) {
      mc = 'paired';
      const pv = sanitizeMeaning(pair.word.v).safe.split(/[;,]/)[0].trim();
      v = `Âm ghép cùng「${pair.partner}」→ ${pair.word.h} (${pv})`;
    } else if (wordSet.has(ch + ch)) {
      mc = 'redup';
      const rv = sanitizeMeaning(dedup.get(ch + ch).v).safe.split(/[;,]/)[0].trim();
      v = `${rv} (gốc lặp ${ch + ch})`;
    } else {
      mc = 'bound';
      v = hv ? `Gốc「${hv}」(ghép ${comps.slice(0, 3).join(' · ')})` : `Chữ gốc (${comps.slice(0, 3).join(' · ')})`;
    }
    const a = {
      id: ch,
      tier: 1,
      ring,
      p: py,
      v,
      hv,
      r: radicalByChar.get(ch) || '',
      a: '',
      mc,
      pair: pair?.partner || '',
      prod: comps.length,
      up: comps.slice(0, 6),
      g: primaryGloss(v),
      mn: VISUAL_MNEMONICS[ch] || '',
    };
    atoms.push(a);
    atomById.set(ch, a);
  }
}

for (const w of rawCompounds) {
  const h = w.h.trim();
  const cs = extractCjk(h);
  const uniq = [...new Set(cs)];
  const tier = cs.length === 2 ? 2 : cs.length === 3 ? 3 : 4;
  const effRing = Math.max(hskToRing(w.hsk), ...uniq.map((c) => earliestRing.get(c) ?? 7));
  const san = sanitizeMeaning(w.v);
  if (san.wasTrunc) cleanedTrunc++;
  if (san.hadSens) scrubbedSens++;
  const hvAuto = resolveWordHv(h, w.hv);
  const rawEx = Array.isArray(w.ex) && w.ex[0]?.h ? w.ex[0] : null;
  const a = {
    id: h,
    tier,
    ring: effRing,
    p: w.p || pinyin(h, { toneType: 'symbol' }),
    v: san.safe,
    hv: hvAuto,
    r: w.r || radicalByChar.get(cs[0]) || '',
    a: w.a || '',
    mc: 'free',
    prod: 0,
    up: [],
    g: primaryGloss(san.safe),
    mn: w.mn ? String(w.mn).trim() : '',
    ex: sanitizeExample(rawEx),
  };
  atoms.push(a);
  atomById.set(h, a);
}

// Backfill curated Ring 1 examples + inherit real compound example sentences for bound single characters
for (const a of atoms) {
  if (!a.ex && RING1_CURATED_EXAMPLES[a.id]) {
    const [zh, py, vi] = RING1_CURATED_EXAMPLES[a.id];
    a.ex = [zh, py, vi, ''];
  }
}
for (const a of atoms) {
  if (!a.ex && a.tier === 1 && a.up.length > 0) {
    for (const compId of a.up) {
      const comp = atomById.get(compId);
      if (comp?.ex && comp.ex[0]) {
        a.ex = [...comp.ex];
        break;
      }
    }
  }
}

// 3. Pictograph-First Visual Memory Ladder + Warnsdorff Kernel-Bridge Walk (Algorithm 2)
// Người mới bắt đầu từ tượng hình 1–3 nét (一二三 → 人大小 → 日月山 → 水火木 → 口手心 → 女子好 → số 4–10 → 我你他她们)
const PICTOGRAPH_LADDER = [
  ['一', '二', '三'],
  ['人', '大', '小'],
  ['日', '月', '山'],
  ['水', '火', '木'],
  ['口', '手', '心'],
  ['女', '子', '好'],
  ['四', '五', '六'],
  ['七', '八', '九'],
  ['十', '我', '你'],
  ['他', '她', '们'],
];

const OPENERS = new Map(
  [
    ...PICTOGRAPH_LADDER.flat(),
    '是', '不', '天', '地', '上', '下', '中', '门', '在', '有', '去',
    '来', '吃', '喝', '看', '听', '说', '学', '习', '这', '那',
  ].map((c, i) => [c, i]),
);

function packTier1(items, taughtGlobal, seedPrev) {
  const n = items.length;
  if (!n) return [];
  const sorted = [...items].sort(
    (a, b) => a.ring - b.ring || (OPENERS.get(a.id) ?? 999) - (OPENERS.get(b.id) ?? 999) || b.prod - a.prod || a.id.localeCompare(b.id),
  );
  const idxByChar = new Map();
  const byRad = new Map();
  sorted.forEach((it, i) => {
    idxByChar.set(it.id, i);
    if (it.r) {
      if (!byRad.has(it.r)) byRad.set(it.r, []);
      byRad.get(it.r).push(i);
    }
  });
  const ringDeg = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const nbrs = coAdj.get(sorted[i].id);
    if (!nbrs) continue;
    let d = 0;
    for (const nb of nbrs.keys()) {
      const ni = idxByChar.get(nb);
      if (ni !== undefined && sorted[ni].ring === sorted[i].ring) d++;
    }
    ringDeg[i] = d;
  }
  const used = new Uint8Array(n);
  let left = n, cursor = 0;
  let prevChars = new Set(seedPrev);
  let prevRads = new Set();
  const out = [];

  // Lock Ring 1 foundation lessons to the Pictograph-First Visual Memory Ladder
  if (sorted[0]?.ring === 1) {
    for (let li = 0; li < PICTOGRAPH_LADDER.length; li++) {
      const group = PICTOGRAPH_LADDER[li];
      const indices = group.map((ch) => idxByChar.get(ch)).filter((idx) => idx !== undefined && !used[idx]);
      if (indices.length === group.length) {
        const batch = [];
        for (const idx of indices) {
          used[idx] = 1;
          left--;
          const pk = sorted[idx];
          batch.push(pk);
          const pn = coAdj.get(pk.id);
          if (pn) {
            for (const nb of pn.keys()) {
              const ni = idxByChar.get(nb);
              if (ni !== undefined && !used[ni] && sorted[ni].ring === pk.ring) ringDeg[ni]--;
            }
          }
        }
        out.push({
          atoms: batch.map((b) => b.id),
          bt: li === 0 ? 'root' : 'anchor',
          br: li === 0 ? [] : [...prevChars].slice(0, 3),
        });
        for (const b of batch) taughtGlobal.add(b.id);
        prevChars = new Set(batch.map((b) => b.id));
        prevRads = new Set(batch.map((b) => b.r).filter(Boolean));
      }
    }
  }

  while (left > 0) {
    // Chia bài nhỏ 3 chữ/bậc để cầu thang bước từng bậc liên tiếp dày dặn, không có khoảng trống!
    const size = left <= 3 ? left : left === 4 ? 2 : 3;
    const batch = [];
    const curChars = new Set();
    const curRads = new Set();
    const bridges = new Set();
    let bt = 'root';

    const take = (idx, kind) => {
      used[idx] = 1;
      left--;
      const pk = sorted[idx];
      batch.push(pk);
      curChars.add(pk.id);
      if (pk.r) curRads.add(pk.r);
      const pn = coAdj.get(pk.id);
      if (pn) {
        for (const nb of pn.keys()) {
          const ni = idxByChar.get(nb);
          if (ni !== undefined && !used[ni] && sorted[ni].ring === pk.ring) ringDeg[ni]--;
        }
      }
      if (kind !== 'root') {
        bridges.add(pk.id);
        if (kind === 'coocc') bt = 'coocc';
        else if (kind === 'rad' && bt !== 'coocc') bt = 'rad';
        else if (kind === 'anchor' && bt === 'root') bt = 'anchor';
      }
    };

    while (batch.length < size && left > 0) {
      while (cursor < n && used[cursor]) cursor++;
      const baseRing = sorted[cursor].ring;
      const cands = new Set();
      const addNbrs = (s) => {
        for (const ch of s) {
          const nbrs = coAdj.get(ch);
          if (!nbrs) continue;
          for (const nb of nbrs.keys()) {
            const idx = idxByChar.get(nb);
            if (idx !== undefined && !used[idx] && sorted[idx].ring <= baseRing) cands.add(idx);
          }
        }
      };
      addNbrs(prevChars);
      addNbrs(curChars);
      for (const rk of prevRads) {
        for (const idx of byRad.get(rk) ?? []) if (!used[idx] && sorted[idx].ring <= baseRing) cands.add(idx);
      }
      let added = 0;
      for (let i = cursor; i < n && added < 24; i++) {
        if (sorted[i].ring > baseRing) break;
        if (!used[i]) { cands.add(i); added++; }
      }
      let bestIdx = cursor, bestScore = -1e9, bestKind = 'root';
      for (const idx of cands) {
        const cand = sorted[idx];
        let sc = 0, kind = 'root';
        const op = OPENERS.get(cand.id);
        if (op !== undefined && out.length < 4) sc += 60 - op * 2;
        const nbrs = coAdj.get(cand.id);
        if (nbrs) {
          let wp = 0, wc = 0, wa = 0;
          for (const pc of prevChars) wp += nbrs.get(pc) || 0;
          for (const cc of curChars) wc += nbrs.get(cc) || 0;
          if (!wp) {
            for (const [nb, w] of nbrs) if (taughtGlobal.has(nb)) { wa = w; break; }
          }
          if (wp > 0) { sc += 32 + Math.min(12, wp * 3); kind = 'coocc'; }
          else if (wa > 0) { sc += 16 + Math.min(8, wa * 2); kind = 'anchor'; }
          if (wc > 0) sc += 14 + Math.min(8, wc * 2);
        }
        if (cand.r && prevRads.has(cand.r)) { sc += 12; if (kind === 'root') kind = 'rad'; }
        const rd = ringDeg[idx];
        if (rd > 0 && rd <= 4) sc += (5 - rd) * 2.2;
        if (sc > bestScore || (sc === bestScore && idx < bestIdx)) { bestScore = sc; bestIdx = idx; bestKind = kind; }
      }
      take(bestIdx, bestKind);
      if (sorted[bestIdx].pair && batch.length < size && left > 0) {
        const pi = idxByChar.get(sorted[bestIdx].pair);
        if (pi !== undefined && !used[pi]) take(pi, bestKind);
      }
    }
    out.push({ atoms: batch.map((x) => x.id), bt, br: [...bridges].slice(0, 4) });
    for (const c of curChars) taughtGlobal.add(c);
    prevChars = curChars;
    prevRads = curRads;
  }
  return out;
}

function packCompounds(items, seedPrev) {
  const m = items.length;
  if (!m) return [];
  const sorted = [...items].sort((a, b) => a.ring - b.ring || a.id.localeCompare(b.id));
  const charToWords = new Map();
  const charRem = new Map();
  const uniqList = sorted.map((w, i) => {
    const u = [...new Set(extractCjk(w.id))];
    for (const c of u) {
      if (!charToWords.has(c)) charToWords.set(c, []);
      charToWords.get(c).push(i);
      charRem.set(c, (charRem.get(c) || 0) + 1);
    }
    return u;
  });
  const used = new Uint8Array(m);
  let rem = m, cur = 0;
  let prevChars = new Set(seedPrev);
  const out = [];

  while (rem > 0) {
    // Chia bài ghép nhỏ 3 từ/bậc khớp 1-1 với các bậc thang xoắn liên tiếp
    const size = rem <= 3 ? rem : rem === 4 ? 2 : 3;
    const batch = [];
    const curChars = new Set();
    const curGloss = new Set();
    const bridges = new Set();
    let bt = 'anchor';

    for (let slot = 0; slot < size && rem > 0; slot++) {
      while (cur < m && used[cur]) cur++;
      const baseRing = sorted[cur].ring;
      const cands = new Set();
      const pull = (s, lim) => {
        for (const ch of s) {
          let k = 0;
          for (const idx of charToWords.get(ch) ?? []) {
            if (sorted[idx].ring > baseRing) break;
            if (!used[idx]) { cands.add(idx); if (++k >= lim) break; }
          }
        }
      };
      pull(prevChars, 22);
      pull(curChars, 14);
      let add = 0;
      for (let i = cur; i < m && add < 18; i++) {
        if (sorted[i].ring > baseRing) break;
        if (!used[i]) { cands.add(i); add++; }
      }
      let bestI = cur, bestS = -1e9, bestHits = [];
      for (const idx of cands) {
        const w = sorted[idx];
        const hits = [];
        let chHit = 0, lowR = 0;
        for (const c of uniqList[idx]) {
          if (prevChars.has(c)) hits.push(c);
          if (curChars.has(c)) chHit++;
          const cr = charRem.get(c) || 0;
          if (cr > 0 && cr <= 3) lowR += 4 - cr;
        }
        const pen = w.g && curGloss.has(w.g) ? 250 : 0;
        const sc = hits.length * 26 + chHit * 14 + lowR * 2 - pen;
        if (sc > bestS || (sc === bestS && idx < bestI)) { bestS = sc; bestI = idx; bestHits = hits; }
      }
      used[bestI] = 1;
      rem--;
      const pk = sorted[bestI];
      batch.push(pk.id);
      for (const c of uniqList[bestI]) {
        curChars.add(c);
        charRem.set(c, (charRem.get(c) || 1) - 1);
      }
      if (pk.g) curGloss.add(pk.g);
      if (bestHits.length) { bt = 'shared'; for (const h of bestHits) bridges.add(h); }
    }
    out.push({ atoms: batch, bt, br: [...bridges].slice(0, 4) });
    prevChars = curChars;
  }
  return out;
}

// Compile Ring-Wave order (7 Rings, inside each Ring strictly 1 -> 2 -> 3 -> 4+)
const lessons = [];
const taughtGlobal = new Set();
let carry = new Set();
const tierUnitCounters = { 1: 0, 2: 0, 3: 0, 4: 0 };

for (let ring = 1; ring <= 7; ring++) {
  const inRing = atoms.filter((a) => a.ring === ring);
  const t1 = packTier1(inRing.filter((a) => a.tier === 1), taughtGlobal, carry);
  const s2 = new Set(t1.slice(-2).flatMap((l) => l.atoms));
  const t2 = packCompounds(inRing.filter((a) => a.tier === 2), s2.size ? s2 : carry);
  const s3 = new Set(t2.slice(-2).flatMap((l) => l.atoms.flatMap(extractCjk)));
  const t3 = packCompounds(inRing.filter((a) => a.tier === 3), s3.size ? s3 : s2);
  const s4 = new Set(t3.slice(-2).flatMap((l) => l.atoms.flatMap(extractCjk)));
  const t4 = packCompounds(inRing.filter((a) => a.tier === 4), s4.size ? s4 : s3);

  for (const [tier, arr] of [[1, t1], [2, t2], [3, t3], [4, t4]]) {
    for (const l of arr) {
      tierUnitCounters[tier]++;
      lessons.push({
        id: `zh:r${ring}:t${tier}:u${lessons.length + 1}`,
        u: lessons.length + 1,
        tu: tierUnitCounters[tier],
        r: ring,
        t: tier,
        w: l.atoms,
        bt: lessons.length === 0 ? 'root' : l.bt,
        br: l.br,
      });
    }
  }
  const tail = t4.length ? t4 : t3.length ? t3 : t2.length ? t2 : t1;
  carry = new Set(tail.slice(-2).flatMap((l) => l.atoms.flatMap(extractCjk)));
}

// 4. Phân loại 16 Chủ Đề / Đề Tài Thực Tế HSK 3.0 cho toàn bộ kho từ & bài học
const THEME_DEFS = [
  {
    id: 'greet',
    nameVi: 'Chào hỏi & Giao tiếp',
    descVi: 'Xưng hô, chào hỏi, cảm ơn, xin lỗi, hỏi thăm và hội thoại mở đầu.',
    hanzi: /[我你您他她们咱谁问请谢对客再早晚安好吗呢吧啊呀喂嗨聊谈说话告讲称呼打扰]/,
    vi: /\b(chào|cảm ơn|xin lỗi|tạm biệt|tôi|bạn|anh ấy|cô ấy|chúng ta|hỏi|nói chuyện|giao tiếp|trò chuyện|làm phiền|không sao|tuyệt quá|vất vả|nhé)\b/i,
  },
  {
    id: 'family',
    nameVi: 'Con người & Gia đình',
    descVi: 'Người thân, bạn bè, tuổi tác, mối quan hệ và sinh hoạt gia đình.',
    hanzi: /[人爸妈父母亲哥姐弟妹爷奶孙夫妻子女儿孩童朋友伴侣邻居结婚家庭婚恋]/,
    vi: /\b(gia đình|bố|mẹ|cha|anh trai|chị gái|em trai|em gái|ông|bà|con cái|vợ|chồng|bạn bè|người yêu|kết hôn|trẻ em|đàn ông|phụ nữ|tuổi)\b/i,
  },
  {
    id: 'time',
    nameVi: 'Số đếm & Thời gian',
    descVi: 'Con số, ngày tháng, giờ giấc, mùa, tần suất và lịch trình.',
    hanzi: /[零一二两三四五六七八九十百千万亿第年月日星期周时分秒早午晚今明昨现刚常久迟早岁季春夏秋冬]/,
    vi: /\b(số|một|hai|ba|bốn|năm|sáu|bảy|tám|chín|mười|trăm|nghìn|vạn|ngày|tháng|năm|tuần|giờ|phút|giây|hôm nay|ngày mai|hôm qua|thời gian|lịch|mùa|sáng|trưa|tối)\b/i,
  },
  {
    id: 'food',
    nameVi: 'Ẩm thực & Nhà hàng',
    descVi: 'Đồ ăn, thức uống, hương vị, gọi món, trà sữa, lẩu và ẩm thực.',
    hanzi: /[吃喝饭菜茶水酒咖啡奶肉鱼蛋果糖盐辣甜酸苦咸锅碗筷餐厨饿饱煮炒烤煎蒸面米汤饼包饺]/,
    vi: /\b(ăn|uống|cơm|món|trà|cà phê|nước|thịt|cá|trứng|trái cây|rau|lẩu|nướng|phở|bánh|đường|cay|ngọt|chua|đắng|mặn|nhà hàng|gọi món|nấu|bữa|đói|no)\b/i,
  },
  {
    id: 'home',
    nameVi: 'Nhà cửa & Đời sống',
    descVi: 'Phòng ốc, đồ gia dụng, quần áo, dọn dẹp và thói quen hằng ngày.',
    hanzi: /[家房门窗床桌椅灯电水洗刷澡睡起穿衣裤鞋帽镜柜沙发厨房厅卫浴楼院住租扫整理]/,
    vi: /\b(nhà|phòng|cửa|giường|bàn|ghế|đèn|quần|áo|giày|mũ|tắm|rửa|ngủ|dậy|dọn dẹp|thuê nhà|nội thất|sinh hoạt|thói quen)\b/i,
  },
  {
    id: 'shop',
    nameVi: 'Mua sắm & Tài chính',
    descVi: 'Giá cả, trả giá, thanh toán QR, chuyển khoản, giao hàng và khuyến mãi.',
    hanzi: /[买卖钱元块角分贵便宜折票账款码付收银行卡贷税商超市店货快递邮退换价格消费预算]/,
    vi: /\b(mua|bán|tiền|giá|đắt|rẻ|giảm giá|hóa đơn|thanh toán|chuyển khoản|ngân hàng|cửa hàng|siêu thị|giao hàng|đổi trả|vận chuyển|tài chính|miễn phí|thuế)\b/i,
  },
  {
    id: 'travel',
    nameVi: 'Đi lại & Du lịch',
    descVi: 'Phương tiện, sân bay, tàu điện, khách sạn, chỉ đường và danh thắng.',
    hanzi: /[车船飞机铁站路街桥灯线拐直左右前后东南西北地图导航旅游景点酒店民宿房卡护照签证行李登机]/,
    vi: /\b(xe|tàu|máy bay|sân bay|ga|đường|phố|cầu|bản đồ|chỉ đường|du lịch|khách sạn|hộ chiếu|visa|hành lý|chuyến bay|rẽ|đi thẳng|tham quan|chụp ảnh)\b/i,
  },
  {
    id: 'study',
    nameVi: 'Học tập & Ngôn ngữ',
    descVi: 'Trường lớp, thi cử, đọc sách, viết chữ Hán, bộ thủ, ngữ pháp và ôn tập.',
    hanzi: /[学习校师课书本笔纸字词句语法音调画部首考题分数毕业知识阅读写背复习预习笔记目录签]/,
    vi: /\b(học|trường|giáo viên|học sinh|sinh viên|sách|bút|giấy|chữ|từ|câu|ngữ pháp|phát âm|bộ thủ|nét chữ|thi|kiểm tra|đọc|viết|ôn tập|mục lục|kiến thức)\b/i,
  },
  {
    id: 'work',
    nameVi: 'Công việc & Sự nghiệp',
    descVi: 'Văn phòng, phỏng vấn, hợp đồng, họp hành, lương thưởng và dự án.',
    hanzi: /[工作班职公司厂企老板经理同事客户会议汇报项目计划目标效率简历面试录辞工资奖合同合作创业市场产品]/,
    vi: /\b(công việc|làm việc|công ty|văn phòng|sếp|đồng nghiệp|khách hàng|họp|báo cáo|dự án|kế hoạch|mục tiêu|lương|thưởng|phỏng vấn|hồ sơ|hợp đồng|kinh doanh|thị trường|sản phẩm)\b/i,
  },
  {
    id: 'tech',
    nameVi: 'Công nghệ & Số hóa',
    descVi: 'Điện thoại, máy tính, mạng xã hội, AI, dữ liệu, lập trình và ứng dụng.',
    hanzi: /[手机电脑网软件硬件程序代码数据算法智能机器屏键盘鼠标耳机充电码微信号下载上传视频直播群聊语音截图备份云]/,
    vi: /\b(điện thoại|máy tính|mạng|internet|phần mềm|ứng dụng|dữ liệu|thuật toán|trí tuệ nhân tạo|lập trình|màn hình|bàn phím|sạc|tải lên|tải xuống|video|livestream|đám mây|sao lưu|qr)\b/i,
  },
  {
    id: 'health',
    nameVi: 'Sức khỏe & Cơ thể',
    descVi: 'Bộ phận cơ thể, bệnh viện, triệu chứng, thuốc men và chăm sóc sức khỏe.',
    hanzi: /[身体头脸眼目耳鼻口牙舌手脚腿背心肺胃肝血骨皮肤病疼发烧咳嗽感冒医院药诊挂号健康锻炼运动]/,
    vi: /\b(cơ thể|đầu|mắt|tai|mũi|miệng|tay|chân|tim|máu|bệnh|đau|sốt|ho|cảm|bệnh viện|bác sĩ|thuốc|khám|sức khỏe|thể dục|rèn luyện)\b/i,
  },
  {
    id: 'nature',
    nameVi: 'Thiên nhiên & Thời tiết',
    descVi: 'Trời đất, núi sông, cây cỏ, động vật, khí hậu và môi trường.',
    hanzi: /[天地山水火木土金风雪云雨雷电雾晴阴冷热暖凉温度气候树林花草叶森林海河湖江岛星太阳月亮动物猫狗鸟鱼马牛羊虫]/,
    vi: /\b(trời|đất|núi|sông|biển|hồ|nước|lửa|gió|mây|mưa|tuyết|nắng|nóng|lạnh|thời tiết|cây|hoa|cỏ|rừng|mặt trời|mặt trăng|sao|động vật|chim|cá|mèo|chó|ngựa|môi trường)\b/i,
  },
  {
    id: 'emotion',
    nameVi: 'Cảm xúc & Tính cách',
    descVi: 'Tâm trạng, thái độ, đức tính, động lực, tự kỷ luật và giao cảm.',
    hanzi: /[心情爱恨喜欢怕怒悲伤乐开心难过紧张放松害羞骄傲羡慕佩服后悔感动无聊趣焦虑耐心勇敢诚实善良自律共鸣]/,
    vi: /\b(cảm xúc|tâm trạng|vui|buồn|yêu|thích|ghét|sợ|giận|lo lắng|căng thẳng|thư giãn|tự hào|hối hận|cảm động|thú vị|nhàm chán|tính cách|dũng cảm|trung thực|kiên nhẫn|kỷ luật|đồng cảm)\b/i,
  },
  {
    id: 'culture',
    nameVi: 'Văn hóa & Giải trí',
    descVi: 'Âm nhạc, phim ảnh, mỹ thuật, thể thao, lễ hội và nghệ thuật truyền thống.',
    hanzi: /[文化艺术音乐歌舞蹈电影剧画书法诗故事小说节传统习惯礼仪体育球赛跑游泳棋游戏表演展览博物馆]/,
    vi: /\b(văn hóa|nghệ thuật|âm nhạc|bài hát|nhảy|phim|tranh|vẽ|thơ|truyện|lễ hội|truyền thống|thể thao|bóng|bơi|trò chơi|biểu diễn|triển lãm|bảo tàng)\b/i,
  },
  {
    id: 'society',
    nameVi: 'Xã hội, Luật & Kinh tế',
    descVi: 'Quốc gia, cộng đồng, pháp luật, truyền thông, khoa học và phát triển.',
    hanzi: /[社会国家政府法律规定权责安全新闻媒体经济贸易发展改革环保历史世界和平国际政治教育政策科学研]/,
    vi: /\b(xã hội|quốc gia|đất nước|chính phủ|pháp luật|quy định|quyền|trách nhiệm|an toàn|tin tức|báo chí|kinh tế|phát triển|lịch sử|thế giới|quốc tế|khoa học|nghiên cứu|chính sách)\b/i,
  },
  {
    id: 'vietnam',
    nameVi: 'Việt Nam & Giao thoa',
    descVi: 'Địa danh, ẩm thực, văn hóa Việt Nam dùng trực tiếp trong giao tiếp tiếng Trung.',
    hanzi: /(?:越南|河内|胡志明|岘港|下龙湾|芽庄|富国岛|会安|河粉|春卷|法棍|冰咖啡|滴漏咖啡|鱼露|奥黛|斗笠)/,
    vi: /\b(việt nam|tiếng việt|hà nội|hồ chí minh|đà nẵng|hạ long|nha trang|phú quốc|hội an|phở|nem rán|gỏi cuốn|bánh mì|cà phê đá|cà phê phin|nước mắm|áo dài|nón lá)\b/i,
  },
];

function classifyAtomThemes(id, v) {
  const out = [];
  // Prioritize specific cultural theme first so Vietnam terms never get hidden behind food/travel alone
  const vn = THEME_DEFS[THEME_DEFS.length - 1];
  if (vn.hanzi.test(id) || vn.vi.test(v)) out.push(vn.id);
  for (const th of THEME_DEFS) {
    if (th.id === 'vietnam') continue;
    if (th.hanzi.test(id) || th.vi.test(v)) out.push(th.id);
    if (out.length >= 2) break;
  }
  return out.length ? out : ['society'];
}

// Slim atom dictionary for instant client load
const atomsOut = {};
const themeAtomCount = Object.fromEntries(THEME_DEFS.map((t) => [t.id, 0]));
for (const a of atoms) {
  const th = classifyAtomThemes(a.id, a.v);
  for (const tid of th) themeAtomCount[tid] = (themeAtomCount[tid] || 0) + 1;
  atomsOut[a.id] = {
    t: a.tier,
    r: a.ring,
    p: a.p,
    v: a.v,
    hv: a.hv,
    rad: a.r,
    a: a.a,
    mc: a.mc,
    prod: a.prod,
    up: a.up,
    th,
    ...(a.mn ? { mn: a.mn } : {}),
    ...(a.ex ? { ex: a.ex } : {}),
  };
}

// Attach primary theme to each lesson
const themeLessonCount = Object.fromEntries(THEME_DEFS.map((t) => [t.id, 0]));
for (const l of lessons) {
  const tally = new Map();
  for (const wid of l.w) {
    for (const tid of atomsOut[wid]?.th ?? ['society']) {
      tally.set(tid, (tally.get(tid) || 0) + 1);
    }
  }
  let best = 'society';
  let bestN = -1;
  for (const [tid, n] of tally) {
    if (n > bestN) {
      bestN = n;
      best = tid;
    }
  }
  l.th = best;
  themeLessonCount[best] = (themeLessonCount[best] || 0) + 1;
}

const themesOut = THEME_DEFS.map((t) => ({
  id: t.id,
  nameVi: t.nameVi,
  descVi: t.descVi,
  wordCount: themeAtomCount[t.id] || 0,
  lessonCount: themeLessonCount[t.id] || 0,
}));

const t1L = lessons.filter((l) => l.t === 1);
const t2L = lessons.filter((l) => l.t === 2);
const t3L = lessons.filter((l) => l.t === 3);
const t4L = lessons.filter((l) => l.t === 4);
const pct = (arr, pred) => (arr.length ? +((arr.filter(pred).length * 100) / arr.length).toFixed(1) : 100);

const payload = {
  version: 4,
  audioBaseUrl: 'https://pub-f60deff3353b453b89413d9d226392b1.r2.dev/',
  audit: {
    rawWords: uniqueWords.length,
    closedTotal: atoms.length,
    rawSingles: rawSingles.size,
    autoClosedSingles: autoClosed,
    totalSingles: rawSingles.size + autoClosed,
    t2Count: atoms.filter((a) => a.tier === 2).length,
    t3Count: atoms.filter((a) => a.tier === 3).length,
    t4Count: atoms.filter((a) => a.tier === 4).length,
    pairedLoanPairs,
    cleanedTrunc,
    scrubbedSens,
    compileMs: +(performance.now() - t0).toFixed(1),
    t1BridgePct: pct(t1L.slice(1), (l) => l.bt !== 'root'),
    t2BridgePct: pct(t2L, (l) => l.bt === 'shared'),
    t3BridgePct: pct(t3L, (l) => l.bt === 'shared'),
    t4BridgePct: pct(t4L, (l) => l.bt === 'shared'),
    themeCount: themesOut.length,
  },
  themes: themesOut,
  radMeanings,
  lessons,
  atoms: atomsOut,
};

const outPath = path.join(OUT_DIR, 'zh-world-compiled.json');
fs.writeFileSync(outPath, JSON.stringify(payload), 'utf8');
console.log(`✅ Compiled ${payload.audit.closedTotal} atoms (${lessons.length} lessons) -> ${outPath} (${(fs.statSync(outPath).size / 1024).toFixed(1)} KB) in ${payload.audit.compileMs}ms`);
console.log('AUDIT:', JSON.stringify(payload.audit));
