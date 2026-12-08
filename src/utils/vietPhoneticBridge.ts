/**
 * Cầu Nối Phát Âm Kiểu Việt Chuẩn Sư Phạm (`vietPhoneticBridge.ts`):
 * - Chuyển Pinyin / Romaji / từ tiếng Anh mẫu sang cách đọc gần giống bằng tiếng Việt
 *   (tách nhịp, giữ trường âm, nhấn trọng âm IN HOA, tôn trọng biến điệu & phụ âm bật hơi).
 * - Không dùng "ư" thay cho âm "u" Nhật, không trộn ký hiệu IPA vào chữ Việt, không sai thanh điệu.
 */
import type { ActiveLanguage } from '../services/db';

const BRIDGE_PREF_KEY = 'yubao-viet-bridge-v1';
const VIET_BRIDGE_FEATURE_ENABLED = false;

export interface VietPhoneticHint {
  approxVi: string;
  tipVi?: string;
}

export function isVietBridgeEnabled(): boolean {
  if (!VIET_BRIDGE_FEATURE_ENABLED) return false;
  try {
    return localStorage.getItem(BRIDGE_PREF_KEY) === '1';
  } catch {
    return false;
  }
}

export function setVietBridgeEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(BRIDGE_PREF_KEY, VIET_BRIDGE_FEATURE_ENABLED && enabled ? '1' : '0');
  } catch {
    // ignore
  }
}

const CURATED_HINTS: Record<ActiveLanguage, Record<string, VietPhoneticHint>> = {
  zh: {
    '你': { approxVi: 'nỉ', tipVi: 'Trầm xuống rồi nhích nhẹ lên' },
    '好': { approxVi: 'hảo', tipVi: 'Trầm xuống rồi nhích nhẹ lên' },
    '妈': { approxVi: 'ma (cao đều)', tipVi: 'Thanh 1 cao và ngang hơn tiếng Việt' },
    '爸': { approxVi: 'pa (rơi mạnh)', tipVi: 'b đọc như "p" không gió, rơi dứt khoát từ cao xuống thấp' },
    '啊': { approxVi: 'a (cao đều)' },
    '我': { approxVi: 'uỏa', tipVi: 'Tròn môi nhẹ, trầm giọng rồi lên' },
    '饿': { approxVi: 'ơ (rơi mạnh)', tipVi: 'Đọc là "ơ" sâu rơi dứt khoát, KHÔNG đọc "e"' },
    '喝': { approxVi: 'hơ (cao đều)', tipVi: 'Đọc là "hơ", KHÔNG đọc "he"' },
    '一': { approxVi: 'i (cao đều)' },
    '五': { approxVi: 'ủ', tipVi: 'Chu môi tròn chữ "u"' },
    '女': { approxVi: 'nủy (môi u, lưỡi i)', tipVi: 'Chu môi "u" nhưng phát ra tiếng "i"' },
    '麻': { approxVi: 'má', tipVi: 'Đi lên dứt khoát như dấu sắc' },
    '马': { approxVi: 'mả', tipVi: 'Hạ trầm xuống rồi nhích lên' },
    '骂': { approxVi: 'ma (rơi mạnh)', tipVi: 'Ngắn và dứt khoát từ cao xuống thấp' },
    '吗': { approxVi: 'ma (nhẹ ngắn)', tipVi: 'Thanh nhẹ, đọc lướt nửa nhịp' },
    '六': { approxVi: 'liêu (rơi mạnh)' },
    '水': { approxVi: 'suẩy', tipVi: 'Cong lưỡi nhẹ ở đầu âm "sh"' },
    '大': { approxVi: 'ta (rơi mạnh)', tipVi: 'd = "t" không gió, KHÔNG đọc "đa"' },
    '他': { approxVi: 'tha (bật hơi, cao đều)', tipVi: 't = "th" thổi hơi mạnh' },
    '哥': { approxVi: 'cơ (cao đều)', tipVi: 'g = "c" không gió + e = "ơ"' },
    '不': { approxVi: 'pu (rơi mạnh)', tipVi: 'b = "p" không gió' },
    '很': { approxVi: 'hẩn', tipVi: 'en đọc như "ân", KHÔNG đọc "hen"' },
    '请': { approxVi: 'chỉnh (bật hơi)', tipVi: 'q = "ch" bật mạnh luồng hơi + miệng cười' },
    '是': { approxVi: 'sư (cong lưỡi, rơi mạnh)', tipVi: 'i sau sh đọc như "ư", KHÔNG đọc "si"' },
    '再': { approxVi: 'trai (thẳng lưỡi, rơi mạnh)', tipVi: 'Đầu lưỡi thẳng sau răng cửa' },
    '人': { approxVi: 'rấn (cong lưỡi)', tipVi: 'en = "ân", nâng giọng lên thanh 2' },
    '你好': { approxVi: 'ní hảo', tipVi: 'Biến điệu: 2 thanh 3 liền → đọc sắc nhẹ + hỏi' },
    '很好': { approxVi: 'hấn hảo', tipVi: 'en = "ân", biến điệu thanh 3 → hấn hảo (KHÔNG đọc "hén")' },
    '不要': { approxVi: 'pú iào', tipVi: 'b = "p" không gió + biến điệu 不 trước T4 thành pú' },
    '不是': { approxVi: 'pú sư (rơi mạnh)', tipVi: 'b = "p" không gió + shì đọc "sư" cong lưỡi' },
    '一共': { approxVi: 'í cung (rơi mạnh)', tipVi: 'g = "c", ong = "ung" + biến điệu 一 thành í' },
    '一个': { approxVi: 'í cợ', tipVi: 'g = "c" không gió + biến điệu 一 thành í' },
    '去': { approxVi: 'chuy (bật hơi, rơi mạnh)', tipVi: 'u sau q luôn đọc tròn môi như ü' },
    '谢谢': { approxVi: 'xiê (rơi mạnh) xie', tipVi: 'Chữ sau thanh nhẹ, đọc ngắn gọn' },
    '爸，怕': { approxVi: 'pa (không gió) — pha (bật hơi mạnh)', tipVi: 'b không gió, p thổi mạnh gió ra tay' },
    '大，他': { approxVi: 'ta (không gió) — tha (bật hơi mạnh)', tipVi: 'd = "t" không gió, t = "th" bật hơi' },
    '哥，口': { approxVi: 'cơ — khẩu (bật hơi mạnh)', tipVi: 'g = "c" không gió, k = "kh" bật hơi' },
    '妈，饭，你，老，好': { approxVi: 'ma · phan · nỉ · lảo · hảo' },
    '家，请，谢': { approxVi: 'chia · chỉnh (bật hơi) · xiê' },
    '中，吃，是，人': { approxVi: 'trung · chư (bật hơi) · sư · rấn' },
    '再，菜，三': { approxVi: 'trai · xai (bật hơi) · san' },
    '人，请': { approxVi: 'rấn (-n gọn) — chỉnh (-ng vang)' },
  },
  ja: {
    'あ': { approxVi: 'a (gọn, rõ)' },
    'い': { approxVi: 'i (gọn, rõ)' },
    'う': { approxVi: 'u (nhẹ, không chu môi)', tipVi: 'Thả lỏng môi, không đọc thành "ư" gắt' },
    'え': { approxVi: 'ê (nhẹ, gọn)' },
    'お': { approxVi: 'ô (tròn, gọn)' },
    'あい': { approxVi: 'a-i (nhịp đều)' },
    'いえ': { approxVi: 'i-ê' },
    'うえ': { approxVi: 'u-ê' },
    'あお': { approxVi: 'a-ô' },
    'おはよう': { approxVi: 'ô-ha-yôô', tipVi: '3 nhịp đều, kéo dài âm cuối (KHÔNG đọc "ồ-hay-o")' },
    'おはようございます': { approxVi: 'ô-ha-yôô gô-za-i-ma-su', tipVi: 'Âm cuối "su" đọc lướt nhẹ gần như gió "x"' },
    'こんにちは': { approxVi: 'côn-ni-chi-oa', tipVi: 'は cuối câu chào đọc là "oa/wa"' },
    'こんばんは': { approxVi: 'côm-ban-oa', tipVi: 'ん trước b đọc ngậm môi như "m"' },
    'ありがとう': { approxVi: 'a-ri-ga-tôô', tipVi: 'Kéo dài âm "tôô" ở cuối' },
    'ひらがな': { approxVi: 'hi-ra-ga-na' },
    'カタカナ': { approxVi: 'ca-ta-ca-na' },
    'かんじ': { approxVi: 'can-di' },
    'かきくけこ': { approxVi: 'ca · ki · cu · kê · cô' },
    'さしすせそ': { approxVi: 'sa · shi · su · sê · sô', tipVi: 'し là "shi" cong môi nhẹ' },
    'たちつてと': { approxVi: 'ta · chi · tsu · tê · tô' },
    'なにぬねの': { approxVi: 'na · ni · nu · nê · nô' },
    'すし': { approxVi: 'su-shi', tipVi: 'Chữ "su" môi thả lỏng, không đọc "sư"' },
    'ねこ': { approxVi: 'nê-cô' },
    'いぬ': { approxVi: 'i-nu', tipVi: 'Chữ "nu" nhẹ, không đọc "nư"' },
    'かさ': { approxVi: 'ca-sa' },
    'みず': { approxVi: 'mi-zu' },
    'きって': { approxVi: 'kít — tê (ngắt 1 nhịp)', tipVi: 'Chữ っ nhỏ tạo khoảng nghỉ 1 nhịp giữa từ' },
    'コーヒー': { approxVi: 'côô-hii', tipVi: 'Dấu ー kéo dài gấp đôi âm trước nó' },
    'ラーメン': { approxVi: 'raa-mên' },
    'パン': { approxVi: 'pan' },
    'ベトナム': { approxVi: 'bê-tô-na-mu' },
    'にほん': { approxVi: 'ni-hôn' },
    'がくせい': { approxVi: 'ga-ku-sêê' },
    'せんせい': { approxVi: 'sên-sêê' },
  },
  en: {
    "How's it going?": { approxVi: 'hao-zịt GÂU-inh', tipVi: 'Nối âm "How’s it" liền nhau, nhấn mạnh GÂU' },
    'hello': { approxVi: 'hơ-LÂU (nhấn âm 2)', tipVi: 'Chuẩn Mỹ là /həˈloʊ/: nhấn âm 2 LÂU, KHÔNG đọc "hé lô"' },
    'good': { approxVi: 'gút (bật nhẹ d cuối)' },
    'yes': { approxVi: 'dét-x (xì nhẹ s cuối)' },
    'no': { approxVi: 'nâu' },
    'water': { approxVi: 'OÓ-tờ' },
    'coffee': { approxVi: 'COÓ-phi' },
    'thank': { approxVi: 'theng-k (lưỡi giữa 2 răng)' },
    'Good morning': { approxVi: 'gút MÓ-ninh' },
    'Thank you': { approxVi: 'THENG-kiu (th thổi gió)' },
    'Excuse me': { approxVi: 'ích-XKIU-z mi' },
    'Good night': { approxVi: 'gút NAI-t' },
    'I am good': { approxVi: 'ai em GÚT' },
    'How are you?': { approxVi: 'hao a DIU?' },
    'I like coffee': { approxVi: 'ai lai-k COÓ-phi' },
    'See you soon': { approxVi: 'si diu XUN' },
    'Nice to meet you': { approxVi: 'nai-x tơ MÍT-chiu' },
    'I am from Vietnam': { approxVi: 'ai em phờ-rom Việt-NAM' },
    'How much is it?': { approxVi: 'hao MẮT-ch i-zịt?' },
    'I want a coffee': { approxVi: 'ai OÁN-nơ COÓ-phi' },
    'teacher': { approxVi: 'TI-chờ', tipVi: 'Kéo dài âm "i" ở TI, âm cuối nhẹ' },
    'today': { approxVi: 'tơ-ĐÂY', tipVi: 'Âm đầu lướt nhẹ "tơ", nhấn âm 2 ĐÂY (KHÔNG đọc "tu-đây")' },
    'banana': { approxVi: 'bơ-NA-nơ', tipVi: 'Nhấn âm giữa NA, 2 âm đầu/cuối lướt nhẹ "ơ"' },
    'student': { approxVi: 'STIU-đần (bật t cuối)', tipVi: 'Nhấn mạnh STIU, bật nhẹ âm /t/ cuối' },
    'ship, sheep': { approxVi: 'sịp (ngắn) — síp (kéo dài "i")', tipVi: 'ship gọn dứt khoát; sheep kéo căng miệng' },
    'full, fool': { approxVi: 'phun (u ngắn) — phu-l (u tròn dài)' },
    'bed, bad': { approxVi: 'bét (e gọn) — bát (a bẹt mở hàm)' },
    'thank, three': { approxVi: 'theng-k · thri', tipVi: 'Đặt đầu lưỡi giữa 2 răng thổi gió nhẹ' },
    'this, that, mother': { approxVi: 'đít · đát (a bẹt) · MƠ-đờ', tipVi: 'Đặt lưỡi giữa 2 răng và rung cổ họng' },
    'she, see': { approxVi: 'si (chu môi nặng) — xi (miệng cười)' },
    'chair, job': { approxVi: 'cheờ (bật hơi) — dóp (rung cổ)' },
    'like': { approxVi: 'lai-k', tipVi: 'Bật nhẹ âm /k/ cuối' },
    'light': { approxVi: 'lai-t', tipVi: 'Chạm đầu lưỡi bật nhẹ /t/ cuối' },
    'life': { approxVi: 'lai-ph', tipVi: 'Răng trên chạm môi dưới thổi nhẹ /f/' },
    'an apple': { approxVi: 'ân-NA-pồ (nối âm)', tipVi: 'Nối chữ "n" của an sang "apple"' },
  },
};

export function getVietPhoneticHint(lang: ActiveLanguage, text: string): VietPhoneticHint | null {
  const clean = text.trim();
  if (!clean) return null;
  const direct = CURATED_HINTS[lang]?.[clean] ?? CURATED_HINTS[lang]?.[clean.toLowerCase()];
  if (direct) return direct;
  return null;
}
