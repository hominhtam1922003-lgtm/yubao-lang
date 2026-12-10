/**
 * Trọn bộ 44 Âm IPA Tiếng Anh chuẩn quốc tế (12 Nguyên âm đơn · 8 Nguyên âm đôi · 24 Phụ âm)
 * + 8 Bộ Bẫy Phát Âm Đặc Thù Của Người Việt (Ending Sounds, /θ ð/, /ʃ s/, /r l/, Trọng âm từ).
 */

export interface IpaSoundItem {
  ipa: string;
  example: string;
  wordIpa: string;
  vi: string;
  tipVi: string;
}

export interface IpaGroup {
  id: string;
  title: string;
  subtitleVi: string;
  items: IpaSoundItem[];
}

export const ENGLISH_IPA_GROUPS: IpaGroup[] = [
  {
    id: 'monophthongs',
    title: '12 Nguyên âm đơn (Monophthongs)',
    subtitleVi: 'Phân biệt rõ nguyên âm dài (có dấu ː) và nguyên âm ngắn để không nhầm ship/sheep hay live/leave.',
    items: [
      { ipa: 'iː', example: 'sheep', wordIpa: '/ʃiːp/', vi: 'con cừu', tipVi: 'Kéo dài âm "i", khóe miệng cười nhẹ.' },
      { ipa: 'ɪ', example: 'ship', wordIpa: '/ʃɪp/', vi: 'con tàu', tipVi: 'Ngắn gọn giữa "i" và "ê", thả lỏng môi.' },
      { ipa: 'uː', example: 'food', wordIpa: '/fuːd/', vi: 'đồ ăn', tipVi: 'Tròn môi đẩy về trước, kéo dài "u".' },
      { ipa: 'ʊ', example: 'book', wordIpa: '/bʊk/', vi: 'quyển sách (danh từ; động từ: đặt vé/phòng)', tipVi: 'Âm "u" ngắn, thả lỏng miệng.' },
      { ipa: 'e', example: 'bed', wordIpa: '/bed/', vi: 'cái giường', tipVi: 'Như "e" tiếng Việt nhưng gọn hơn.' },
      { ipa: 'ə', example: 'about', wordIpa: '/əˈbaʊt/', vi: 'về / khoảng', tipVi: 'Âm Schwa — âm phổ biến nhất tiếng Anh, đọc "ơ" thật nhẹ không nhấn!' },
      { ipa: 'ɜː', example: 'bird', wordIpa: '/bɜːrd/', vi: 'con chim', tipVi: 'Âm "ơ" dài và sâu, hơi cong nhẹ lưỡi.' },
      { ipa: 'ɔː', example: 'door', wordIpa: '/dɔːr/', vi: 'cánh cửa', tipVi: 'Âm "o" dài tròn môi.' },
      { ipa: 'æ', example: 'cat', wordIpa: '/kæt/', vi: 'con mèo', tipVi: 'Mở rộng hàm như đọc "a" nhưng kéo ngang giống "e" (e-bẹt).' },
      { ipa: 'ʌ', example: 'cup', wordIpa: '/kʌp/', vi: 'cái cốc', tipVi: 'Âm "ă" ngắn gọn, dứt khoát từ cuống họng.' },
      { ipa: 'ɑː', example: 'car', wordIpa: '/kɑːr/', vi: 'xe hơi', tipVi: 'Mở hàm sâu, kéo dài "a".' },
      { ipa: 'ɒ', example: 'hot', wordIpa: '/hɑːt/ (UK: /hɒt/)', vi: 'nóng', tipVi: 'Âm "o" ngắn mở miệng (ký hiệu /ɒ/ là Anh-Anh; toàn kho từ vựng app dùng chuẩn Anh-Mỹ /ɑː/ như /hɑːt/).' },
    ],
  },
  {
    id: 'diphthongs',
    title: '8 Nguyên âm đôi (Diphthongs)',
    subtitleVi: 'Lướt mượt từ nguyên âm đầu sang nguyên âm sau trong cùng một hơi thở.',
    items: [
      { ipa: 'eɪ', example: 'day', wordIpa: '/deɪ/', vi: 'ngày', tipVi: 'Lướt "ê" sang "i" nhẹ (không đọc cụt thành "đây").' },
      { ipa: 'aɪ', example: 'time', wordIpa: '/taɪm/', vi: 'thời gian', tipVi: 'Lướt "a" sang "i".' },
      { ipa: 'ɔɪ', example: 'boy', wordIpa: '/bɔɪ/', vi: 'cậu bé', tipVi: 'Lướt "o" sang "i".' },
      { ipa: 'aʊ', example: 'house', wordIpa: '/haʊs/', vi: 'ngôi nhà', tipVi: 'Lướt "a" sang "u".' },
      { ipa: 'oʊ', example: 'go', wordIpa: '/ɡoʊ/', vi: 'đi', tipVi: 'Lướt "ô" sang tròn môi "u" (Mỹ: /oʊ/, Anh: /əʊ/).' },
      { ipa: 'ɪə', example: 'here', wordIpa: '/hɪər/', vi: 'ở đây', tipVi: 'Lướt "i" sang "ơ" nhẹ.' },
      { ipa: 'eə', example: 'chair', wordIpa: '/tʃer/ (UK: /tʃeə/)', vi: 'cái ghế', tipVi: 'Lướt "e" sang "ơ" nhẹ (Anh-Mỹ gọn thành /tʃer/, Anh-Anh kéo nhẹ /tʃeə/).' },
      { ipa: 'ʊə', example: 'tour', wordIpa: '/tʊər/', vi: 'chuyến du lịch', tipVi: 'Lướt "u" sang "ơ" nhẹ.' },
    ],
  },
  {
    id: 'consonants',
    title: '24 Phụ âm (Consonants — Vô thanh & Hữu thanh)',
    subtitleVi: 'Chú ý cặp âm vô thanh (không rung cổ) và hữu thanh (đặt tay lên cổ thấy rung), đặc biệt âm cuối!',
    items: [
      { ipa: 'p', example: 'pen', wordIpa: '/pen/', vi: 'cây bút', tipVi: 'Mím môi bật hơi mạnh (vô thanh).' },
      { ipa: 'b', example: 'bag', wordIpa: '/bæɡ/', vi: 'cái túi', tipVi: 'Mím môi bật ra có rung cổ (hữu thanh).' },
      { ipa: 't', example: 'tea', wordIpa: '/tiː/', vi: 'trà', tipVi: 'Đầu lưỡi chạm lợi trên bật hơi sắc (nhớ đọc cả khi ở cuối từ!).' },
      { ipa: 'd', example: 'dog', wordIpa: '/dɔːɡ/', vi: 'con chó', tipVi: 'Đầu lưỡi chạm lợi trên có rung cổ.' },
      { ipa: 'k', example: 'coffee', wordIpa: '/ˈkɔːfi/', vi: 'cà phê', tipVi: 'Bật hơi từ cuống lưỡi, rất hay bị quên ở cuối từ (book, like).' },
      { ipa: 'ɡ', example: 'good', wordIpa: '/ɡʊd/', vi: 'tốt', tipVi: 'Cuống lưỡi bật có rung cổ.' },
      { ipa: 'f', example: 'fish', wordIpa: '/fɪʃ/', vi: 'con cá', tipVi: 'Răng trên chạm nhẹ môi dưới thổi hơi.' },
      { ipa: 'v', example: 'very', wordIpa: '/ˈveri/', vi: 'rất', tipVi: 'Răng trên chạm môi dưới, rung cổ (khác hẳn "d/v" lướt tiếng Việt).' },
      { ipa: 'θ', example: 'think', wordIpa: '/θɪŋk/', vi: 'suy nghĩ', tipVi: 'Đặt nhẹ đầu lưỡi giữa 2 hàm răng rồi thổi gió (KHÔNG đọc thành "th" Việt!).' },
      { ipa: 'ð', example: 'this', wordIpa: '/ðɪs/', vi: 'cái này', tipVi: 'Đầu lưỡi giữa 2 hàm răng + rung cổ họng (KHÔNG đọc thành "dít"!).' },
      { ipa: 's', example: 'sun', wordIpa: '/sʌn/', vi: 'mặt trời', tipVi: 'Xì hơi gọn qua khe răng — cực quan trọng cho số nhiều & sở hữu.' },
      { ipa: 'z', example: 'zoo', wordIpa: '/zuː/', vi: 'sở thú', tipVi: 'Như "s" nhưng rung cổ tạo tiếng vo ve.' },
      { ipa: 'ʃ', example: 'she', wordIpa: '/ʃiː/', vi: 'cô ấy', tipVi: 'Chu môi tròn, thổi hơi dài như suỵt "shhh".' },
      { ipa: 'ʒ', example: 'vision', wordIpa: '/ˈvɪʒən/', vi: 'tầm nhìn', tipVi: 'Chu môi tròn như /ʃ/ nhưng rung cổ.' },
      { ipa: 'tʃ', example: 'chair', wordIpa: '/tʃer/', vi: 'cái ghế', tipVi: 'Chu môi bật dứt khoát "ch" vô thanh.' },
      { ipa: 'dʒ', example: 'job', wordIpa: '/dʒɑːb/', vi: 'công việc', tipVi: 'Chu môi bật có rung cổ.' },
      { ipa: 'm', example: 'milk', wordIpa: '/mɪlk/', vi: 'sữa', tipVi: 'Khép môi, âm ra qua mũi.' },
      { ipa: 'n', example: 'name', wordIpa: '/neɪm/', vi: 'tên', tipVi: 'Đầu lưỡi chạm lợi trên, âm ra mũi.' },
      { ipa: 'ŋ', example: 'song', wordIpa: '/sɔːŋ/', vi: 'bài hát', tipVi: 'Như "ng" tiếng Việt ở cuối từ.' },
      { ipa: 'h', example: 'hello', wordIpa: '/həˈloʊ/', vi: 'xin chào', tipVi: 'Thổi hơi nhẹ từ cổ họng.' },
      { ipa: 'l', example: 'love', wordIpa: '/lʌv/', vi: 'yêu', tipVi: 'Đầu lưỡi đẩy chạm lợi trên (chú ý Dark L ở cuối từ: call, feel).' },
      { ipa: 'r', example: 'red', wordIpa: '/red/', vi: 'màu đỏ', tipVi: 'Cuộn lưỡi về sau, KHÔNG chạm vòm miệng, tròn nhẹ môi.' },
      { ipa: 'w', example: 'water', wordIpa: '/ˈwɔːtər/', vi: 'nước', tipVi: 'Tròn môi như "u" rồi mở nhanh.' },
      { ipa: 'j', example: 'yes', wordIpa: '/jes/', vi: 'vâng / có', tipVi: 'Lướt nhanh như "y/d" nhẹ (KHÔNG đọc là "dét" cứng).' },
    ],
  },
];

export type IpaAccentSystem = 'en-US' | 'en-GB';

const UK_IPA_OVERRIDES: Record<string, Partial<IpaSoundItem>> = {
  'ɜː': { wordIpa: '/bɜːd/', tipVi: 'Âm "ơ" dài (Anh–Anh không cuộn lưỡi /r/ cuối như Anh–Mỹ /bɜːrd/).' },
  'ɔː': { wordIpa: '/dɔː/', tipVi: 'Âm "o" dài tròn môi (Anh–Anh bỏ /r/ cuối: /dɔː/, Anh–Mỹ: /dɔːr/).' },
  'ɑː': { wordIpa: '/kɑː/', tipVi: 'Mở hàm sâu, kéo dài "a" (Anh–Anh: /kɑː/, Anh–Mỹ: /kɑːr/).' },
  'ɒ': { wordIpa: '/hɒt/', tipVi: 'Âm "o" ngắn mở miệng chuẩn Anh–Anh (RP: /hɒt/; Anh–Mỹ dùng /ɑː/: /hɑːt/).' },
  'oʊ': { ipa: 'əʊ', wordIpa: '/ɡəʊ/', tipVi: 'Lướt "ơ" sang tròn môi "u" chuẩn Anh–Anh (RP: /əʊ/; Anh–Mỹ: /oʊ/).' },
  'ɪə': { wordIpa: '/hɪə/', tipVi: 'Lướt "i" sang "ơ" nhẹ chuẩn Anh–Anh (RP: /hɪə/; Anh–Mỹ: /hɪr/).' },
  'eə': { wordIpa: '/tʃeə/', tipVi: 'Lướt "e" sang "ơ" nhẹ chuẩn Anh–Anh (RP: /tʃeə/; Anh–Mỹ: /tʃer/).' },
  'ʊə': { wordIpa: '/tʊə/', tipVi: 'Lướt "u" sang "ơ" nhẹ chuẩn Anh–Anh (RP: /tʊə/; Anh–Mỹ: /tʊr/).' },
  'k': { wordIpa: '/ˈkɒfi/' },
  'd': { wordIpa: '/dɒɡ/' },
  'dʒ': { wordIpa: '/dʒɒb/' },
  'ŋ': { wordIpa: '/sɒŋ/' },
  'h': { wordIpa: '/həˈləʊ/' },
  'tʃ': { wordIpa: '/tʃeə/' },
  'w': { wordIpa: '/ˈwɔːtə/' },
};

const US_IPA_OVERRIDES: Record<string, Partial<IpaSoundItem>> = {
  'ɒ': {
    wordIpa: '/hɑːt/',
    tipVi: 'Hệ Anh–Mỹ (GenAm) gộp âm này vào /ɑː/ (/hɑːt/); ký hiệu /ɒ/ dùng trong bảng Anh–Anh RP (/hɒt/).',
  },
  'oʊ': {
    wordIpa: '/ɡoʊ/',
    tipVi: 'Lướt "ô" sang tròn môi "u" chuẩn Anh–Mỹ (GenAm: /ɡoʊ/; Anh–Anh RP: /ɡəʊ/).',
  },
  'ɪə': {
    ipa: 'ɪr',
    wordIpa: '/hɪr/',
    tipVi: 'Hệ Anh–Mỹ (GenAm) cuộn lưỡi /ɪr/ (/hɪr/); hệ Anh–Anh RP đọc nguyên âm đôi /ɪə/ (/hɪə/).',
  },
  'eə': {
    ipa: 'er',
    wordIpa: '/tʃer/',
    tipVi: 'Hệ Anh–Mỹ (GenAm) gọn thành /er/ (/tʃer/); hệ Anh–Anh RP kéo nhẹ /eə/ (/tʃeə/).',
  },
  'ʊə': {
    ipa: 'ʊr',
    wordIpa: '/tʊr/',
    tipVi: 'Hệ Anh–Mỹ (GenAm) cuộn lưỡi /ʊr/ (/tʊr/); hệ Anh–Anh RP đọc nguyên âm đôi /ʊə/ (/tʊə/).',
  },
};

/**
 * Trả bảng 44 âm IPA đồng nhất theo đúng hệ giọng đang chọn (Anh–Mỹ GenAm hoặc Anh–Anh RP),
 * tuyệt đối không trộn /oʊ/ (Mỹ) với /ɪə eə ʊə/ (Anh) trong cùng một bảng.
 */
export function getEnglishIpaGroups(accent: IpaAccentSystem): IpaGroup[] {
  const overrides = accent === 'en-GB' ? UK_IPA_OVERRIDES : US_IPA_OVERRIDES;
  return ENGLISH_IPA_GROUPS.map((g) => ({
    ...g,
    title:
      g.id === 'diphthongs'
        ? accent === 'en-GB'
          ? '8 Nguyên âm đôi — Chuẩn Anh–Anh (RP)'
          : '8 Nguyên âm đôi & R-hóa — Chuẩn Anh–Mỹ (GenAm)'
        : g.title,
    items: g.items.map((it) => ({
      ...it,
      ...(overrides[it.ipa] ?? {}),
    })),
  }));
}

/** Kiểm tra xem 1 ký hiệu âm IPA (`sym`) có xuất hiện bên trong phiên âm `wordIpa` hay không. */
export function ipaWordContainsSymbol(wordIpa: string, sym: string): boolean {
  const primary = wordIpa.split('(')[0].replace(/[/[\]ˈˌ.\s]/g, '');
  const cleanSym = sym.trim();
  if (!primary || !cleanSym) return false;
  if (cleanSym.length >= 2) {
    return primary.includes(cleanSym);
  }
  // Tránh nhận nhầm âm đơn bên trong âm ghép / nguyên âm đôi hoặc âm dài:
  // vd: 'i' không trùng 'iː'/'aɪ'/'eɪ'/'ɔɪ'; 't' không trùng 'tʃ'; 'd' không trùng 'dʒ'
  const strippedMulti = primary
    .replace(/tʃ|dʒ|eɪ|aɪ|ɔɪ|aʊ|oʊ|əʊ|ɪə|eə|ʊə|iː|uː|ɜː|ɔː|ɑː|ɪr|er|ʊr/g, '|');
  if (strippedMulti.includes(cleanSym)) return true;
  // Đồng thời kiểm tra trực tiếp cho các phụ âm đơn luôn có mặt (k, f, p, b, s, z, m, n, l, r, w, j, θ, ð, ŋ, ʃ, ʒ, h, ɡ)
  if (!/[aeiɪuʊoɔɒəɜʌæː]/.test(cleanSym) && cleanSym !== 't' && cleanSym !== 'd' && cleanSym !== 'ʃ' && cleanSym !== 'ʒ') {
    return primary.includes(cleanSym);
  }
  // Đối với 't'/'d'/'ʃ'/'ʒ' bên ngoài tʃ/dʒ, kiểm xem còn xuất hiện sau khi bỏ tʃ/dʒ không
  if (cleanSym === 't' || cleanSym === 'd' || cleanSym === 'ʃ' || cleanSym === 'ʒ') {
    return primary.replace(/tʃ|dʒ/g, '|').includes(cleanSym);
  }
  // Đối với nguyên âm đơn 'e'/'ə'/'ɪ'/'ʊ'/'æ'/'ʌ'/'ɒ': kiểm cả dạng thuần
  return strippedMulti.includes(cleanSym);
}

/**
 * Sinh đúng 4 phương án trắc nghiệm IPA KHÔNG MƠ HỒ:
 * 1. Cùng nhóm âm (Nguyên âm đấu Nguyên âm · Phụ âm đấu Phụ âm).
 * 2. Loại cứng mọi phương án nhiễu mà ký hiệu IPA của nó CŨNG có mặt trong `target.wordIpa`
 *    (chặn tuyệt đối lỗi `coffee /ˈkɔːfi/` có cả `/k/` lẫn `/f/` đều đúng!).
 */
export function buildUnambiguousIpaQuizOptions(
  target: IpaSoundItem,
  groups: readonly IpaGroup[],
  seed: number,
): { options: IpaSoundItem[]; targetClassVi: 'nguyên âm' | 'phụ âm' } {
  const consGroup = groups.find((g) => g.id === 'consonants');
  const isConsonant = Boolean(consGroup?.items.some((x) => x.ipa === target.ipa));
  const sameClassPool = groups
    .filter((g) => (isConsonant ? g.id === 'consonants' : g.id !== 'consonants'))
    .flatMap((g) => g.items);

  const safeDistractors = sameClassPool.filter(
    (cand) => cand.ipa !== target.ipa && !ipaWordContainsSymbol(target.wordIpa, cand.ipa),
  );

  // Deterministic Fisher-Yates shuffle
  const pickPool = [...safeDistractors];
  let s = (Math.abs(Math.floor(seed)) || 1) % 2147483647;
  for (let i = pickPool.length - 1; i > 0; i--) {
    s = (s * 48271) % 2147483647;
    const j = s % (i + 1);
    const tmp = pickPool[i];
    pickPool[i] = pickPool[j];
    pickPool[j] = tmp;
  }

  const chosen = [target, ...pickPool.slice(0, 3)];
  for (let i = chosen.length - 1; i > 0; i--) {
    s = (s * 48271) % 2147483647;
    const j = s % (i + 1);
    const tmp = chosen[i];
    chosen[i] = chosen[j];
    chosen[j] = tmp;
  }

  return {
    options: chosen,
    targetClassVi: isConsonant ? 'phụ âm' : 'nguyên âm',
  };
}

export interface VietnameseEnglishTrap {
  id: string;
  title: string;
  tipVi: string;
  pairs: { a: string; aIpa: string; aVi: string; b: string; bIpa: string; bVi: string }[];
}

export const VIETNAMESE_EN_TRAPS: VietnameseEnglishTrap[] = [
  {
    id: 'ending-sounds',
    title: '1. Nuốt âm cuối (-s, -t, -d, -k, -p)',
    tipVi: 'Tiếng Việt không bật phụ âm cuối, nhưng tiếng Anh bỏ âm cuối sẽ thành từ hoàn toàn khác!',
    pairs: [
      { a: 'nice', aIpa: '/naɪs/', aVi: 'tốt đẹp', b: 'night', bIpa: '/naɪt/', bVi: 'ban đêm' },
      { a: 'rice', aIpa: '/raɪs/', aVi: 'cơm / gạo', b: 'right', bIpa: '/raɪt/', bVi: 'đúng / bên phải' },
      { a: 'like', aIpa: '/laɪk/', aVi: 'thích', b: 'light', bIpa: '/laɪt/', bVi: 'ánh sáng' },
    ],
  },
  {
    id: 'th-sounds',
    title: '2. Âm TH (/θ/ & /ð/) — Đặt lưỡi giữa 2 hàm răng',
    tipVi: 'Không đọc "think" thành "tinh/thinh", không đọc "they" thành "dây"!',
    pairs: [
      { a: 'think', aIpa: '/θɪŋk/', aVi: 'nghĩ', b: 'sink', bIpa: '/sɪŋk/', bVi: 'bồn rửa / chìm' },
      { a: 'three', aIpa: '/θriː/', aVi: 'số 3', b: 'tree', bIpa: '/triː/', bVi: 'cái cây' },
      { a: 'they', aIpa: '/ðeɪ/', aVi: 'họ', b: 'day', bIpa: '/deɪ/', bVi: 'ngày' },
    ],
  },
  {
    id: 's-vs-sh',
    title: '3. Phân biệt /s/ (cười nhẹ) vs /ʃ/ (chu môi)',
    tipVi: 'Nhầm /s/ với /ʃ/ rất dễ gây hiểu lầm khi giao tiếp hằng ngày.',
    pairs: [
      { a: 'see', aIpa: '/siː/', aVi: 'nhìn thấy', b: 'she', bIpa: '/ʃiː/', bVi: 'cô ấy' },
      { a: 'seat', aIpa: '/siːt/', aVi: 'chỗ ngồi', b: 'sheet', bIpa: '/ʃiːt/', bVi: 'tờ giấy' },
      { a: 'sell', aIpa: '/sel/', aVi: 'bán', b: 'shell', bIpa: '/ʃel/', bVi: 'vỏ sò' },
    ],
  },
  {
    id: 'long-short-i',
    title: '4. Nguyên âm căng /iː/ vs thả lỏng /ɪ/',
    tipVi: 'Kéo dài rõ /iː/ và rút ngắn gọn /ɪ/ để người bản xứ nghe 1 phát hiểu ngay.',
    pairs: [
      { a: 'sheep', aIpa: '/ʃiːp/', aVi: 'con cừu', b: 'ship', bIpa: '/ʃɪp/', bVi: 'con tàu' },
      { a: 'leave', aIpa: '/liːv/', aVi: 'rời đi', b: 'live', bIpa: '/lɪv/', bVi: 'sống' },
      { a: 'beach', aIpa: '/biːtʃ/', aVi: 'bãi biển', b: 'bit', bIpa: '/bɪt/', bVi: 'một chút' },
    ],
  },
];

export interface EnglishTenseCard {
  name: string;
  formula: string;
  whenVi: string;
  example: string;
  exampleVi: string;
}

export const ENGLISH_CORE_TENSES: EnglishTenseCard[] = [
  { name: 'Hiện tại đơn (Present Simple)', formula: 'S + V(s/es)', whenVi: 'Thói quen hằng ngày, sự thật hiển nhiên', example: 'She speaks three languages fluently.', exampleVi: 'Cô ấy nói trôi chảy ba ngôn ngữ.' },
  { name: 'Hiện tại tiếp diễn (Present Continuous)', formula: 'S + am/is/are + V-ing', whenVi: 'Đang diễn ra ngay lúc nói', example: 'I am studying English right now.', exampleVi: 'Ngay lúc này tôi đang học tiếng Anh.' },
  { name: 'Quá khứ đơn (Past Simple)', formula: 'S + V2 / V-ed', whenVi: 'Đã xảy ra và chấm dứt trong quá khứ', example: 'We visited London last summer.', exampleVi: 'Mùa hè năm ngoái chúng tôi đã thăm London.' },
  { name: 'Quá khứ tiếp diễn (Past Continuous)', formula: 'S + was/were + V-ing', whenVi: 'Đang diễn ra tại một thời điểm quá khứ', example: 'I was reading when you called.', exampleVi: 'Tôi đang đọc sách thì bạn gọi.' },
  { name: 'Hiện tại hoàn thành (Present Perfect)', formula: 'S + have/has + V3', whenVi: 'Kinh nghiệm sống, việc kéo dài đến hiện tại', example: 'I have lived here for three years.', exampleVi: 'Tôi đã sống ở đây được ba năm.' },
  { name: 'Tương lai gần (Be going to)', formula: 'S + am/is/are + going to + V', whenVi: 'Kế hoạch đã dự định từ trước', example: 'We are going to travel to Kyoto.', exampleVi: 'Chúng tôi dự định sẽ đi du lịch Kyoto.' },
  { name: 'Tương lai đơn (Will)', formula: 'S + will + V', whenVi: 'Quyết định tức thì, lời hứa, dự đoán', example: 'I will send you the report tonight.', exampleVi: 'Tối nay tôi sẽ gửi bạn bản báo cáo.' },
  { name: 'Điều kiện loại 1 & 2', formula: 'If + V(ht), will V · If + V2, would V', whenVi: 'Giả thiết có thật (loại 1) & không thật/lịch sự (loại 2)', example: 'If we had more time, we would stay longer.', exampleVi: 'Nếu có thêm thời gian, chúng tôi sẽ ở lại lâu hơn.' },
];

export const ENGLISH_IRREGULAR_VERBS: { v1: string; v2: string; v3: string; vi: string }[] = [
  { v1: 'be', v2: 'was / were', v3: 'been', vi: 'thì / là / ở' },
  { v1: 'go', v2: 'went', v3: 'gone', vi: 'đi' },
  { v1: 'see', v2: 'saw', v3: 'seen', vi: 'nhìn thấy' },
  { v1: 'come', v2: 'came', v3: 'come', vi: 'đến' },
  { v1: 'take', v2: 'took', v3: 'taken', vi: 'cầm / lấy / bắt xe' },
  { v1: 'make', v2: 'made', v3: 'made', vi: 'làm / tạo ra' },
  { v1: 'give', v2: 'gave', v3: 'given', vi: 'đưa / tặng' },
  { v1: 'get', v2: 'got', v3: 'gotten / got', vi: 'nhận / trở nên' },
  { v1: 'know', v2: 'knew', v3: 'known', vi: 'biết' },
  { v1: 'think', v2: 'thought', v3: 'thought', vi: 'suy nghĩ' },
  { v1: 'speak', v2: 'spoke', v3: 'spoken', vi: 'nói (ngôn ngữ)' },
  { v1: 'write', v2: 'wrote', v3: 'written', vi: 'viết' },
  { v1: 'read', v2: 'read (/red/)', v3: 'read (/red/)', vi: 'đọc' },
  { v1: 'eat', v2: 'ate', v3: 'eaten', vi: 'ăn' },
  { v1: 'drink', v2: 'drank', v3: 'drunk', vi: 'uống' },
  { v1: 'buy', v2: 'bought', v3: 'bought', vi: 'mua' },
  { v1: 'find', v2: 'found', v3: 'found', vi: 'tìm thấy' },
  { v1: 'meet', v2: 'met', v3: 'met', vi: 'gặp gỡ' },
  { v1: 'choose', v2: 'chose', v3: 'chosen', vi: 'chọn lựa' },
  { v1: 'begin', v2: 'began', v3: 'begun', vi: 'bắt đầu' },
];

