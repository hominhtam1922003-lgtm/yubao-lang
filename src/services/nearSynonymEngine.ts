/**
 * Động cơ Phân Biệt Từ Gần Nghĩa (`nearSynonymEngine.ts` — YL-105, tiếp nối YL-026):
 * - Phát hiện cụm từ gần nghĩa / chồng lấn trường nghĩa trên kho ZH / EN / JA.
 * - Cung cấp giải thích đối chiếu tiếng Việt súc tích khi người học nhầm cặp gần nghĩa
 *   (dùng bảng đối chiếu sư phạm cố định + `usageNoteVi`/`literalVi`/`hanViet`, không sinh AI tự do).
 * - Sinh bài tập đối chiếu ngữ cảnh (`buildNearSynonymContrastDrill`) 100% nằm trong `taught_set`
 *   (chỉ ra câu ngữ cảnh có dấu hiệu phân biệt rõ giữa 2 từ gần nghĩa, khác hẳn câu hỏi nghĩa trần bị cấm ở YL-026).
 */

import type { LangVocabItem } from '../data/lang/langTypes';
import type { WordItem } from '../types/curriculum';
import { shuffleWithSeed } from '../utils/shuffle';
import type { ActiveLanguage } from './db';
import { detectSenseOverlap } from './distractorDiagnostics';

export interface NearSynonymUnit {
  id: string;
  text: string;
  reading?: string;
  meaningVi: string;
  usageNoteVi?: string;
  literalVi?: string;
  hanViet?: string;
  partOfSpeech?: string;
  exampleTarget?: string;
  exampleReading?: string;
  exampleVi?: string;
}

export interface NearSynonymContrastGuide {
  lang: ActiveLanguage;
  pair: [string, string];
  titleVi: string;
  distinctionVi: string;
  exampleContrastVi: string;
}

export interface NearSynonymCluster {
  id: string;
  lang: ActiveLanguage;
  reason: 'curated-contrast' | 'sense-overlap';
  members: NearSynonymUnit[];
  guideVi?: string;
}

export interface NearSynonymContrastQuestion {
  id: string;
  lang: ActiveLanguage;
  targetId: string;
  contrastId: string;
  promptVi: string;
  sentenceBlanked: string;
  sentenceReading?: string;
  sentenceVi: string;
  options: Array<{ label: string; sub?: string; value: string }>;
  answer: string;
  explainVi: string;
  contrastTipVi: string;
}

const CURATED_CONTRASTS: readonly NearSynonymContrastGuide[] = [
  // Tiếng Trung (ZH) — các cặp gần nghĩa kinh điển cho người học Việt Nam
  {
    lang: 'zh',
    pair: ['脚', '腿'],
    titleVi: '脚 (bàn chân) ≠ 腿 (cẳng chân / đùi)',
    distinctionVi: '脚 chỉ bàn chân (phần mang giày); 腿 chỉ cả chân/cẳng chân từ đùi xuống mắt cá.',
    exampleContrastVi: '洗脚 (rửa bàn chân) ≠ 腿很长 (chân rất dài).',
  },
  {
    lang: 'zh',
    pair: ['二', '两'],
    titleVi: '二 (số đếm) ≠ 两 (đứng trước lượng từ)',
    distinctionVi: 'Đếm số, số thứ tự, ngày tháng dùng 二; đứng trước lượng từ (个, 本, 杯…) dùng 两.',
    exampleContrastVi: '第二 (thứ hai) ≠ 两个人 (hai người).',
  },
  {
    lang: 'zh',
    pair: ['不', '没'],
    titleVi: '不 (phủ định hiện tại/thói quen) ≠ 没 (chưa xảy ra/không có)',
    distinctionVi: '不 phủ định ý muốn, thói quen hoặc tính từ; 没 phủ định hành động quá khứ và chữ 有.',
    exampleContrastVi: '我不喝茶 (tôi không uống trà) ≠ 我没去 (tôi chưa đi).',
  },
  {
    lang: 'zh',
    pair: ['会', '能'],
    titleVi: '会 (biết nhờ học) ≠ 能 (có khả năng/điều kiện)',
    distinctionVi: '会 là kỹ năng học được (biết bơi, biết nói); 能 là năng lực hoặc điều kiện khách quan cho phép.',
    exampleContrastVi: '我会说中文 (biết nói tiếng Trung) ≠ 我今天不能去 (hôm nay không đi được).',
  },
  {
    lang: 'zh',
    pair: ['能', '可以'],
    titleVi: '能 (khả năng/điều kiện) ≠ 可以 (được phép)',
    distinctionVi: '可以 thường dùng xin phép/cho phép lịch sự; 能 nhấn mạnh khả năng thực hiện.',
    exampleContrastVi: '我可以坐这里吗？(tôi ngồi đây được không?)',
  },
  {
    lang: 'zh',
    pair: ['想', '要'],
    titleVi: '想 (muốn nhẹ nhàng/nghĩ) ≠ 要 (muốn dứt khoát/cần)',
    distinctionVi: '想 mang sắc thái mong muốn lịch sự; 要 mạnh và dứt khoát hơn (gọi món, yêu cầu).',
    exampleContrastVi: '我想去中国 (tôi muốn đi Trung Quốc) ≠ 我要一杯茶 (cho tôi một ly trà).',
  },
  {
    lang: 'zh',
    pair: ['认识', '知道'],
    titleVi: '认识 (quen biết người/mặt chữ) ≠ 知道 (biết thông tin)',
    distinctionVi: '认识 dùng cho người, chữ viết, địa điểm đã từng gặp; 知道 dùng cho sự việc, thông tin.',
    exampleContrastVi: '我认识他 (tôi quen anh ấy) ≠ 我知道他的名字 (tôi biết tên anh ấy).',
  },
  {
    lang: 'zh',
    pair: ['看', '见'],
    titleVi: '看 (nhìn/xem chủ động) ≠ 见 (thấy kết quả/gặp)',
    distinctionVi: '看 nhấn mạnh hành động nhìn/xem/đọc; 见 nhấn mạnh kết quả trông thấy hoặc gặp mặt.',
    exampleContrastVi: '看书 (đọc sách) ≠ 看见 / 明天见 (nhìn thấy / mai gặp).',
  },
  {
    lang: 'zh',
    pair: ['说', '讲'],
    titleVi: '说 (nói chung) ≠ 讲 (kể/giảng giải)',
    distinctionVi: '说 là động từ nói phổ thông nhất; 讲 hay đi với kể chuyện (讲故事) hoặc giảng bài (讲课).',
    exampleContrastVi: '说汉语 (nói tiếng Hán) ≠ 讲故事 (kể chuyện).',
  },
  {
    lang: 'zh',
    pair: ['一点儿', '有点儿'],
    titleVi: '一点儿 (đặt SAU tính từ/động từ) ≠ 有点儿 (đặt TRƯỚC tính từ)',
    distinctionVi: '一点儿 đứng sau động/tính từ (muốn một chút); 有点儿 đứng trước tính từ thường mang ý hơi không hài lòng.',
    exampleContrastVi: '喝一点儿水 (uống chút nước) ≠ 今天有点儿冷 (hôm nay hơi lạnh).',
  },
  {
    lang: 'zh',
    pair: ['再', '又'],
    titleVi: '再 (lặp lại trong TƯƠNG LAI) ≠ 又 (đã lặp lại trong QUÁ KHỨ)',
    distinctionVi: 'Hành động chưa xảy ra lần nữa dùng 再; hành động đã lặp lại rồi dùng 又.',
    exampleContrastVi: '明天再来 (mai lại đến nhé) ≠ 今天又下雨了 (hôm nay lại mưa rồi).',
  },
  {
    lang: 'zh',
    pair: ['刚刚', '刚才'],
    titleVi: '刚刚 (phó từ đứng trước động từ) ≠ 刚才 (danh từ thời gian)',
    distinctionVi: '刚刚 chỉ đứng trước động từ; 刚才 là danh từ thời gian, có thể đứng đầu câu trước chủ ngữ.',
    exampleContrastVi: '他刚刚走 (anh ấy vừa mới đi) ≠ 刚才你在哪儿？(lúc nãy bạn ở đâu?)',
  },
  {
    lang: 'zh',
    pair: ['问', '请问'],
    titleVi: '问 (hỏi thông thường) ≠ 请问 (xin hỏi lịch sự)',
    distinctionVi: '请问 dùng mở đầu câu hỏi lịch sự với người lạ hoặc người lớn tuổi.',
    exampleContrastVi: '请问，洗手间在哪儿？(xin hỏi nhà vệ sinh ở đâu?)',
  },

  // Tiếng Anh (EN)
  {
    lang: 'en',
    pair: ['say', 'tell'],
    titleVi: 'say (nói điều gì) ≠ tell (kể/bảo AI điều gì)',
    distinctionVi: 'Sau tell cần có tân ngữ chỉ người (tell me/him); sau say đi thẳng vào lời nói hoặc "say to sb".',
    exampleContrastVi: 'say hello ≠ tell me the truth.',
  },
  {
    lang: 'en',
    pair: ['speak', 'talk'],
    titleVi: 'speak (nói ngôn ngữ/trang trọng) ≠ talk (trò chuyện thân mật)',
    distinctionVi: 'Dùng speak với tên ngôn ngữ (speak English) hoặc phát biểu; dùng talk khi trò chuyện (talk with friends).',
    exampleContrastVi: 'speak Japanese ≠ talk with my mom.',
  },
  {
    lang: 'en',
    pair: ['see', 'look'],
    titleVi: 'see (thấy tự nhiên) ≠ look (chủ động nhìn vào)',
    distinctionVi: 'see là mắt tự nhìn thấy; look (at) là hành động chủ động hướng mắt nhìn.',
    exampleContrastVi: 'I see a bird ≠ Look at the board!',
  },
  {
    lang: 'en',
    pair: ['look', 'watch'],
    titleVi: 'look (nhìn vật tĩnh) ≠ watch (xem vật chuyển động)',
    distinctionVi: 'watch dùng cho thứ đang diễn ra/chuyển động (watch TV, watch a movie, watch a match).',
    exampleContrastVi: 'look at this photo ≠ watch a movie.',
  },
  {
    lang: 'en',
    pair: ['hear', 'listen'],
    titleVi: 'hear (nghe thấy tự nhiên) ≠ listen (chủ động lắng nghe)',
    distinctionVi: 'hear là âm thanh tự lọt vào tai; listen (to) là chủ động tập trung nghe.',
    exampleContrastVi: 'I hear a noise ≠ Listen to music.',
  },
  {
    lang: 'en',
    pair: ['borrow', 'lend'],
    titleVi: 'borrow (mượn VỀ) ≠ lend (cho mượn ĐI)',
    distinctionVi: 'borrow = lấy từ người khác về mình; lend = đưa đồ của mình cho người khác.',
    exampleContrastVi: 'borrow a book from Nam ≠ lend Nam my pen.',
  },
  {
    lang: 'en',
    pair: ['house', 'home'],
    titleVi: 'house (ngôi nhà vật lý) ≠ home (tổ ấm / về nhà)',
    distinctionVi: 'house chỉ công trình kiến trúc; home chỉ nơi gia đình sinh sống (go home, at home — không có "to").',
    exampleContrastVi: 'a big house ≠ go home.',
  },
  {
    lang: 'en',
    pair: ['big', 'large'],
    titleVi: 'big (to — giao tiếp hằng ngày) ≠ large (rộng/cỡ lớn — trang trọng/số lượng)',
    distinctionVi: 'big dùng tự nhiên trong đời sống; large thường đi với kích cỡ (large cup), diện tích hoặc số lượng (a large number).',
    exampleContrastVi: 'a big dog ≠ a large coffee.',
  },

  // Tiếng Nhật (JA)
  {
    lang: 'ja',
    pair: ['暑い', '熱い'],
    titleVi: '暑い (trời nóng) ≠ 熱い (đồ vật nóng)',
    distinctionVi: 'Cùng đọc あつい: 暑い dùng cho thời tiết/khí hậu; 熱い dùng cho nước, đồ ăn, vật chạm vào thấy nóng.',
    exampleContrastVi: '今日は暑い (hôm nay trời nóng) ≠ 熱いお茶 (trà nóng).',
  },
  {
    lang: 'ja',
    pair: ['早い', '速い'],
    titleVi: '早い (sớm về thời gian) ≠ 速い (nhanh về tốc độ)',
    distinctionVi: 'Cùng đọc はやい: 早い là sớm (dậy sớm); 速い là tốc độ nhanh (tàu chạy nhanh).',
    exampleContrastVi: '朝早い (sáng sớm) ≠ 新幹線は速い (tàu Shinkansen nhanh).',
  },
  {
    lang: 'ja',
    pair: ['聞く', '聴く'],
    titleVi: '聞く (nghe / hỏi thông thường) ≠ 聴く (chăm chú thưởng thức)',
    distinctionVi: '聞く dùng rộng nhất (nghe tin, hỏi đường); 聴く nhấn mạnh chăm chú thưởng thức âm nhạc.',
    exampleContrastVi: '先生に聞く (hỏi thầy) ≠ 音楽を聴く (nghe nhạc).',
  },
  {
    lang: 'ja',
    pair: ['わかる', '知る'],
    titleVi: 'わかる (hiểu rõ) ≠ 知る (biết thông tin/quen)',
    distinctionVi: 'わかる là hiểu bản chất (đi với trợ từ が); 知る là biết sự việc/quen ai (hay dùng 知っています).',
    exampleContrastVi: '日本語がわかる (hiểu tiếng Nhật) ≠ 彼を知っています (quen anh ấy).',
  },
];

const CURATED_INDEX = (() => {
  const map = new Map<string, NearSynonymContrastGuide>();
  for (const g of CURATED_CONTRASTS) {
    const a = g.pair[0].trim().toLowerCase();
    const b = g.pair[1].trim().toLowerCase();
    map.set(`${g.lang}:${a}|${b}`, g);
    map.set(`${g.lang}:${b}|${a}`, g);
  }
  return map;
})();

export function getCuratedContrastGuide(
  lang: ActiveLanguage,
  textA: string,
  textB: string,
): NearSynonymContrastGuide | null {
  const a = (textA || '').trim().toLowerCase();
  const b = (textB || '').trim().toLowerCase();
  if (!a || !b || a === b) return null;
  return CURATED_INDEX.get(`${lang}:${a}|${b}`) ?? null;
}

export function zhWordToNearSynonymUnit(w: WordItem): NearSynonymUnit {
  const ex = w.examples?.find((e) => e.hanzi.includes(w.hanzi) && e.hanzi.length > w.hanzi.length + 1) ?? w.examples?.[0];
  return {
    id: w.id,
    text: w.hanzi.trim(),
    reading: w.pinyin,
    meaningVi: w.meaningVi,
    usageNoteVi: w.usageNoteVi,
    literalVi: w.literalVi,
    hanViet: (w as WordItem & { hanViet?: string }).hanViet,
    partOfSpeech: w.partOfSpeech,
    exampleTarget: ex?.hanzi,
    exampleReading: ex?.pinyin,
    exampleVi: ex?.vi,
  };
}

export function langWordToNearSynonymUnit(w: LangVocabItem): NearSynonymUnit {
  const allEx = [w.example, ...(w.examples ?? [])].filter((e): e is NonNullable<typeof e> => Boolean(e?.target && e?.vi));
  const ex =
    allEx.find((e) => e.target.toLowerCase().includes(w.text.toLowerCase()) && e.target.length > w.text.length + 2) ??
    allEx[0];
  return {
    id: w.id,
    text: w.text.trim(),
    reading: w.reading || w.phonetic,
    meaningVi: w.meaningVi,
    usageNoteVi: w.noteVi,
    hanViet: w.hanViet,
    partOfSpeech: w.pos,
    exampleTarget: ex?.target,
    exampleReading: ex?.reading,
    exampleVi: ex?.vi,
  };
}

/**
 * Sinh câu phản hồi phân biệt ngắn gọn khi người học nhầm giữa 2 từ gần nghĩa (`YL-105`).
 * Trả `undefined` nếu 2 từ không phải cặp gần nghĩa và không thuộc bảng đối chiếu.
 */
export function buildNearSynonymCoachTip(
  lang: ActiveLanguage,
  target: Pick<NearSynonymUnit, 'text' | 'reading' | 'meaningVi' | 'usageNoteVi' | 'literalVi'>,
  confused: Pick<NearSynonymUnit, 'text' | 'reading' | 'meaningVi' | 'usageNoteVi' | 'literalVi'>,
): string | undefined {
  if (!target.text || !confused.text || target.text.trim().toLowerCase() === confused.text.trim().toLowerCase()) {
    return undefined;
  }

  const curated = getCuratedContrastGuide(lang, target.text, confused.text);
  if (curated) {
    return `🔎 Phân biệt gần nghĩa (${curated.titleVi}): ${curated.distinctionVi} Ví dụ: ${curated.exampleContrastVi}`;
  }

  if (detectSenseOverlap(target.meaningVi, confused.meaningVi)) {
    const tNote = target.usageNoteVi || target.literalVi;
    const cNote = confused.usageNoteVi || confused.literalVi;
    const tLabel = target.reading ? `${target.text} (${target.reading})` : target.text;
    const cLabel = confused.reading ? `${confused.text} (${confused.reading})` : confused.text;
    if (tNote || cNote) {
      const parts = [
        `${tLabel}: ${target.meaningVi}${tNote ? ` — ${tNote}` : ''}`,
        `${cLabel}: ${confused.meaningVi}${cNote ? ` — ${cNote}` : ''}`,
      ];
      return `🔎 Phân biệt gần nghĩa: ${parts.join(' | ')}`;
    }
    return `🔎 Chú ý 2 từ gần nghĩa dễ lẫn: ${tLabel} = "${target.meaningVi}" ≠ ${cLabel} = "${confused.meaningVi}". Hãy đối chiếu theo ngữ cảnh câu để tránh dùng lẫn.`;
  }

  return undefined;
}

/**
 * Quét danh sách từ (ZH/EN/JA) và gom thành các cụm từ gần nghĩa (`curated-contrast` ưu tiên trước `sense-overlap`).
 */
export function detectNearSynonymClusters(
  lang: ActiveLanguage,
  units: readonly NearSynonymUnit[],
  maxClusters = 40,
): NearSynonymCluster[] {
  const byLowerText = new Map<string, NearSynonymUnit>();
  for (const u of units) {
    const key = u.text.trim().toLowerCase();
    if (key && !byLowerText.has(key)) byLowerText.set(key, u);
  }

  const clusters: NearSynonymCluster[] = [];
  const pairedKeys = new Set<string>();

  // 1. Ưu tiên các cặp đối chiếu sư phạm đã chuẩn hoá (cả 2 thành viên đều có mặt trong danh sách)
  for (const guide of CURATED_CONTRASTS) {
    if (guide.lang !== lang) continue;
    const uA = byLowerText.get(guide.pair[0].toLowerCase());
    const uB = byLowerText.get(guide.pair[1].toLowerCase());
    if (!uA || !uB || uA.id === uB.id) continue;
    const pairKey = [uA.id, uB.id].sort().join('|');
    if (pairedKeys.has(pairKey)) continue;
    pairedKeys.add(pairKey);
    clusters.push({
      id: `ns-curated-${lang}-${pairKey}`,
      lang,
      reason: 'curated-contrast',
      members: [uA, uB],
      guideVi: `${guide.titleVi}: ${guide.distinctionVi}`,
    });
    if (clusters.length >= maxClusters) return clusters;
  }

  // 2. Gom thêm các cặp chia sẻ sense theo detectSenseOverlap (giới hạn O(n) hợp lý)
  const cap = Math.min(units.length, 300);
  for (let i = 0; i < cap && clusters.length < maxClusters; i++) {
    const a = units[i];
    for (let j = i + 1; j < cap && clusters.length < maxClusters; j++) {
      const b = units[j];
      if (a.id === b.id || a.text.toLowerCase() === b.text.toLowerCase()) continue;
      if (!detectSenseOverlap(a.meaningVi, b.meaningVi)) continue;
      const pairKey = [a.id, b.id].sort().join('|');
      if (pairedKeys.has(pairKey)) continue;
      pairedKeys.add(pairKey);
      clusters.push({
        id: `ns-overlap-${lang}-${pairKey}`,
        lang,
        reason: 'sense-overlap',
        members: [a, b],
        guideVi: buildNearSynonymCoachTip(lang, a, b),
      });
      break;
    }
  }

  return clusters;
}

/**
 * Sinh bài tập đối chiếu ngữ cảnh từ gần nghĩa (`YL-105`) 100% trong `taught_set`:
 * - Khác câu hỏi nghĩa trần (nơi YL-026 cấm đặt 2 từ chồng lấn nghĩa cạnh nhau), bài đối chiếu đặt từ vào
 *   **câu ngữ cảnh thật có chỗ trống `＿＿`** để người học phân biệt đúng hoàn cảnh dùng A vs B!
 * - Tuyệt đối không lấy bất kỳ từ/lựa chọn nào ngoài `taughtUnits` (`leakage = 0`).
 */
export function buildNearSynonymContrastDrill(
  lang: ActiveLanguage,
  taughtUnits: readonly NearSynonymUnit[],
  opts?: { count?: number; seed?: number },
): NearSynonymContrastQuestion[] {
  const count = opts?.count ?? 4;
  const seed = opts?.seed ?? 105;
  const clusters = detectNearSynonymClusters(lang, taughtUnits, 40);
  if (clusters.length === 0) return [];

  const questions: NearSynonymContrastQuestion[] = [];
  const shuffledClusters = shuffleWithSeed(clusters, seed);

  for (let idx = 0; idx < shuffledClusters.length && questions.length < count; idx++) {
    const cluster = shuffledClusters[idx];
    const [mA, mB] = cluster.members;
    if (!mA || !mB) continue;

    // Chọn thành viên có câu ngữ cảnh chứa đúng từ đích (ưu tiên câu dài hơn từ đích để có ngữ cảnh phân biệt)
    const target =
      mA.exampleTarget && mA.exampleTarget.toLowerCase().includes(mA.text.toLowerCase()) && mA.exampleTarget.length > mA.text.length + 1
        ? mA
        : mB.exampleTarget && mB.exampleTarget.toLowerCase().includes(mB.text.toLowerCase()) && mB.exampleTarget.length > mB.text.length + 1
          ? mB
          : null;
    if (!target || !target.exampleTarget || !target.exampleVi) continue;
    const contrast = target.id === mA.id ? mB : mA;

    const escaped = target.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const blanked = target.exampleTarget.replace(new RegExp(escaped, lang === 'en' ? 'i' : ''), '＿＿');
    if (blanked === target.exampleTarget) continue;

    const tip =
      buildNearSynonymCoachTip(lang, target, contrast) ??
      `🔎 Phân biệt: ${target.text} (${target.meaningVi}) ≠ ${contrast.text} (${contrast.meaningVi}).`;

    const optsShuffled = shuffleWithSeed(
      [
        { label: target.text, sub: target.reading, value: target.id },
        { label: contrast.text, sub: contrast.reading, value: contrast.id },
      ],
      seed + idx * 19,
    );

    questions.push({
      id: `ns-drill-${lang}-${target.id}-vs-${contrast.id}`,
      lang,
      targetId: target.id,
      contrastId: contrast.id,
      promptVi: 'Phân biệt từ gần nghĩa — chọn từ đúng nhất với ngữ cảnh câu sau:',
      sentenceBlanked: blanked,
      sentenceReading: target.exampleReading,
      sentenceVi: target.exampleVi,
      options: optsShuffled,
      answer: target.id,
      explainVi: `${target.exampleTarget} — ${target.exampleVi}`,
      contrastTipVi: tip,
    });
  }

  return questions;
}
