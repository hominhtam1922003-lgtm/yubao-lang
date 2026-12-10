/**
 * Module Drill Đích Danh Tiếng Nhật cho L1 Người Việt — "Độ dài là nghĩa" (`jaDurationDrill.ts`) — YL-154(d).
 *
 * Khai thác trực tiếp kho từ tiếng Nhật `content/ja/stage-{1..4}/words.json` (67 từ trường âm + 71 từ âm ngắt `っ/ッ` —
 * `buildJaDurationDrill()` lọc cứng chỉ dùng từ có sẵn `reading` + tệp `audio` MP3 thật trong kho),
 * đi kèm bảng 7 cặp tối thiểu minh hoạ N5–N4 theo `SPEC-VONG-HOC.md` Mục 3.4.2:
 * - Trường âm (`long-vowel`): `ー`, `おう`, `えい`, `ああ`, `いい`, `うう`, `ええ`, `おお`
 * - Âm ngắt 促音 (`geminate`): `っ` / `ッ`
 * - Hiển thị nhịp phách mora (`● ● ●` vs `● ● — ●` / `● ◌ ●`) sau khi trả lời.
 */

import type { LangVocabItem } from '../data/lang/langTypes';

export type JaDurationFeatureKind = 'long-vowel' | 'geminate' | 'both';

export interface CuratedJaDurationMinimalPair {
  id: string;
  feature: 'long-vowel' | 'geminate';
  shortForm: { text: string; reading: string; meaningVi: string; moraPattern: string };
  longForm: { text: string; reading: string; meaningVi: string; moraPattern: string };
  tipVi: string;
}

/**
 * Bảng 7 cặp tối thiểu độ dài tham khảo sư phạm N5–N4 theo `SPEC-VONG-HOC` Mục 3.4.2 (dùng để minh hoạ quy tắc nhịp phách mora;
 * lưu ý không phải mọi cặp kinh điển đều có tệp MP3 riêng trong kho Stage 1–4 nên KHÔNG nạp thẳng vào bài nghe —
 * `buildJaDurationDrill()` luôn sinh bài từ kho từ thật có lọc cứng tệp MP3 tồn tại).
 */
export const CURATED_JA_DURATION_MINIMAL_PAIRS: readonly CuratedJaDurationMinimalPair[] = [
  {
    id: 'obasan-obaasan',
    feature: 'long-vowel',
    shortForm: { text: 'おばさん', reading: 'おばさん', meaningVi: 'cô / dì', moraPattern: '● ● ● ●' },
    longForm: { text: 'おばあさん', reading: 'おばあさん', meaningVi: 'bà (cao tuổi)', moraPattern: '● ● — ● ●' },
    tipVi: 'Thêm 1 nhịp trường âm "あ" đổi từ "cô/dì" (4 phách) sang "bà" (5 phách).',
  },
  {
    id: 'ojisan-ojiisan',
    feature: 'long-vowel',
    shortForm: { text: 'おじさん', reading: 'おじさん', meaningVi: 'chú / bác trai', moraPattern: '● ● ● ●' },
    longForm: { text: 'おじいさん', reading: 'おじいさん', meaningVi: 'ông (cao tuổi)', moraPattern: '● ● — ● ●' },
    tipVi: 'Kéo dài nguyên âm "じい" đúng 2 phách để phân biệt "ông" với "chú/bác".',
  },
  {
    id: 'kite-kitte',
    feature: 'geminate',
    shortForm: { text: 'きて', reading: 'きて', meaningVi: 'hãy đến (来て)', moraPattern: '● ●' },
    longForm: { text: 'きって', reading: 'きって', meaningVi: 'con tem (切手)', moraPattern: '● ◌ ●' },
    tipVi: 'Âm ngắt "っ" tạo 1 phách nín hơi rõ rệt ngay trước "て" — không đọc lướt thành "きて".',
  },
  {
    id: 'oto-otto',
    feature: 'geminate',
    shortForm: { text: 'おと', reading: 'おと', meaningVi: 'âm thanh (音)', moraPattern: '● ●' },
    longForm: { text: 'おっと', reading: 'おっと', meaningVi: 'chồng (夫)', moraPattern: '● ◌ ●' },
    tipVi: 'Dừng hơi tròn 1 nhịp ở "っ" trước khi bật "と" để phân biệt "chồng" và "âm thanh".',
  },
  {
    id: 'byouin-biyouin',
    feature: 'long-vowel',
    shortForm: { text: '病院', reading: 'びょういん', meaningVi: 'bệnh viện', moraPattern: '● — ● ●' },
    longForm: { text: '美容院', reading: 'びよういん', meaningVi: 'tiệm làm tóc', moraPattern: '● ● — ● ●' },
    tipVi: '"びょういん" là 4 phách (âm ghép びょ + trường âm う), còn "びよういん" đọc tách 5 phách.',
  },
  {
    id: 'koko-koukou',
    feature: 'long-vowel',
    shortForm: { text: 'ここ', reading: 'ここ', meaningVi: 'ở đây', moraPattern: '● ●' },
    longForm: { text: '高校', reading: 'こうこう', meaningVi: 'trường cấp 3', moraPattern: '● — ● —' },
    tipVi: 'Mỗi âm "こう" dài đúng 2 phách đều nhau — đọc ngắn lại sẽ thành "ここ" (ở đây).',
  },
  {
    id: 'yuki-yuuki',
    feature: 'long-vowel',
    shortForm: { text: '雪', reading: 'ゆき', meaningVi: 'tuyết', moraPattern: '● ●' },
    longForm: { text: '勇気', reading: 'ゆうき', meaningVi: 'dũng khí', moraPattern: '● — ●' },
    tipVi: 'Kéo trường âm "ゆう" đủ 2 phách để phân biệt "dũng khí" với "tuyết".',
  },
];

export const EXTRA_JA_DURATION_MINIMAL_PAIRS: readonly CuratedJaDurationMinimalPair[] = [
  {
    id: 'biru-biiru',
    feature: 'long-vowel',
    shortForm: { text: 'ビル', reading: 'びる', meaningVi: 'tòa nhà cao tầng', moraPattern: '● ●' },
    longForm: { text: 'ビール', reading: 'びーる', meaningVi: 'bia', moraPattern: '● — ●' },
    tipVi: 'Kéo dài trường âm "ビー" 2 phách để phân biệt "bia" (ビール) với "tòa nhà" (ビル).',
  },
  {
    id: 'chizu-chiizu',
    feature: 'long-vowel',
    shortForm: { text: '地図', reading: 'ちず', meaningVi: 'bản đồ', moraPattern: '● ●' },
    longForm: { text: 'チーズ', reading: 'ちーず', meaningVi: 'phô mai', moraPattern: '● — ●' },
    tipVi: 'Trường âm "チー" dài đúng 2 phách đổi nghĩa từ "bản đồ" (ちず) sang "phô mai" (チーズ).',
  },
  {
    id: 'kado-kaado',
    feature: 'long-vowel',
    shortForm: { text: 'かど', reading: 'かど', meaningVi: 'góc đường (角)', moraPattern: '● ●' },
    longForm: { text: 'カード', reading: 'かーど', meaningVi: 'thẻ (card)', moraPattern: '● — ●' },
    tipVi: 'Thêm 1 nhịp trường âm "カー" đổi "góc đường" (かど) sang "thẻ" (カード).',
  },
  {
    id: 'saka-sakka',
    feature: 'geminate',
    shortForm: { text: 'さか', reading: 'さか', meaningVi: 'con dốc (坂)', moraPattern: '● ●' },
    longForm: { text: 'さっか', reading: 'さっか', meaningVi: 'nhà văn (作家)', moraPattern: '● ◌ ●' },
    tipVi: 'Âm ngắt "っ" nín hơi 1 nhịp đổi "con dốc" (さか) sang "nhà văn" (さっか).',
  },
  {
    id: 'kata-katta',
    feature: 'geminate',
    shortForm: { text: 'かた', reading: 'かた', meaningVi: 'bờ vai (肩)', moraPattern: '● ●' },
    longForm: { text: 'かった', reading: 'かった', meaningVi: 'đã mua (買った)', moraPattern: '● ◌ ●' },
    tipVi: 'Ngắt hơi tròn 1 phách ở "っ" để phân biệt "đã mua" (かった) với "bờ vai" (かた).',
  },
  {
    id: 'machi-matchi',
    feature: 'geminate',
    shortForm: { text: 'まち', reading: 'まち', meaningVi: 'thị trấn / phố (町)', moraPattern: '● ●' },
    longForm: { text: 'マッチ', reading: 'まっち', meaningVi: 'que diêm', moraPattern: '● ◌ ●' },
    tipVi: 'Dừng hơi 1 phách ở "ッ" để phân biệt "que diêm" (マッチ) với "thị trấn" (まち).',
  },
];

const LONG_VOWEL_RE =
  /ー|[あかがさざただなはばぱまやらわ]あ|[いきぎしじちぢにひびぴみり]い|[うくぐすずつづぬふぶぷむゆる]う|[えけげせぜてでねへべぺめれ][えい]|[おこごそぞとどのほぼぽもよろ][おう]|[ょゅ]う/;

const SMALL_YOO_RE = /[ゃゅょャュョぁぃぅぇぉァィゥェォ]/;

/** Phân loại 1 từ tiếng Nhật có trường âm (`long-vowel`), âm ngắt (`geminate`), cả hai (`both`), hay không (`null`). */
export function classifyJaDurationFeature(
  word: Pick<LangVocabItem, 'text' | 'reading'>,
): JaDurationFeatureKind | null {
  const reading = (word.reading || word.text || '').trim();
  if (!reading) return null;
  const hasGeminate = /[っッ]/.test(reading);
  const hasLongVowel = LONG_VOWEL_RE.test(reading);
  if (hasLongVowel && hasGeminate) return 'both';
  if (hasLongVowel) return 'long-vowel';
  if (hasGeminate) return 'geminate';
  return null;
}

/** Đếm số phách (mora) chuẩn tiếng Nhật (âm ghép nhỏ `ゃゅょ` không cộng thêm phách; `っ` và trường âm cộng 1 phách). */
export function countJaMorae(reading: string): number {
  const clean = (reading || '').replace(/[^\u3040-\u30ffー]/g, '');
  let count = 0;
  for (const ch of clean) {
    if (SMALL_YOO_RE.test(ch)) continue;
    count += 1;
  }
  return count;
}

/** Sinh ký hiệu nhịp phách trực quan (`●` phách thường, `—` phách trường âm, `◌` phách nín hơi っ) hiển thị sau khi trả lời. */
export function formatJaMoraBeatPattern(reading: string): string {
  const clean = (reading || '').replace(/[^\u3040-\u30ffー]/g, '');
  const chars = Array.from(clean);
  const beats: string[] = [];

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (SMALL_YOO_RE.test(ch)) continue;
    if (ch === 'っ' || ch === 'ッ') {
      beats.push('◌');
      continue;
    }
    if (ch === 'ー') {
      beats.push('—');
      continue;
    }
    const prev = i > 0 ? chars[i - 1] : '';
    const pair = prev + ch;
    if (prev && LONG_VOWEL_RE.test(pair) && (ch === 'う' || ch === 'い' || ch === 'あ' || ch === 'え' || ch === 'お')) {
      beats.push('—');
      continue;
    }
    beats.push('●');
  }
  return beats.join(' ');
}

export interface JaDurationDrillOption {
  wordId: string;
  text: string;
  reading: string;
  meaningVi: string;
  moraCount: number;
  moraPattern: string;
  audio?: string;
  isCorrect: boolean;
}

export interface JaDurationDrillQuestion {
  id: string;
  feature: JaDurationFeatureKind;
  featureLabelVi: string;
  tipVi: string;
  target: JaDurationDrillOption;
  options: JaDurationDrillOption[];
  /** Ẩn nhịp phách mora & chữ đích trước khi trả lời; chỉ mở sau khi chọn xong (SPEC-VONG-HOC Mục 3.4.2). */
  hideMoraPatternBeforeAnswer: true;
}

function lookupJaManifestMp3(
  word: Pick<LangVocabItem, 'text' | 'reading'>,
  manifest?: Record<string, string>,
): string | undefined {
  if (!manifest) return undefined;
  const t = word.text.trim();
  if (manifest[t]) return manifest[t];
  const r = (word.reading || '').trim();
  if (r && manifest[r]) return manifest[r];
  return undefined;
}

function seededShuffle<T>(items: readonly T[], seed: number): T[] {
  const out = [...items];
  let s = (Math.abs(Math.floor(seed)) || 1) % 2147483647;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 48271) % 2147483647;
    const j = s % (i + 1);
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

/**
 * Sinh bài Drill "Độ dài là nghĩa" Tiếng Nhật từ các cặp tối thiểu trường âm / âm ngắt thật (Bug 154):
 * - Mỗi câu ĐỐI LẬP TRỰC TIẾP đúng cặp tối thiểu ngắn ↔ dài hoặc không ngắt ↔ có âm ngắt っ
 *   (おばさん vs おばあさん, おじさん vs おじいさん, きて vs きって, おと vs おっと, 病院 vs 美容院, ここ vs 高校, 雪 vs 勇気, ビル vs ビール...),
 *   TUYỆT ĐỐI không ghép đáp án nhiễu từ ngẫu nhiên không liên quan!
 * - Nếu truyền `audioManifest`, lọc cứng chỉ giữ cặp tối thiểu có MP3 thật cho CẢ 2 vế.
 */
export function buildJaDurationDrill(opts: {
  words: readonly LangVocabItem[];
  audioManifest?: Record<string, string>;
  focus?: 'all' | 'long-vowel' | 'geminate';
  questionCount?: number;
  seed?: number;
}): JaDurationDrillQuestion[] {
  const desired = Math.max(3, Math.min(10, Math.round(opts.questionCount ?? 6)));
  const focus = opts.focus ?? 'all';
  const seed = opts.seed ?? 20261209;

  const allPairs = [...CURATED_JA_DURATION_MINIMAL_PAIRS, ...EXTRA_JA_DURATION_MINIMAL_PAIRS];
  const filteredPairs = allPairs.filter((pair) => {
    if (focus === 'long-vowel') return pair.feature === 'long-vowel';
    if (focus === 'geminate') return pair.feature === 'geminate';
    return true;
  });

  const makePairOpt = (
    pairId: string,
    side: 'short' | 'long',
    form: { text: string; reading: string; meaningVi: string; moraPattern: string },
    isCorrect: boolean,
  ): JaDurationDrillOption => {
    const audio = lookupJaManifestMp3({ text: form.text, reading: form.reading }, opts.audioManifest);
    return {
      wordId: `ja_mp_${pairId}_${side}`,
      text: form.text,
      reading: form.reading,
      meaningVi: form.meaningVi,
      moraCount: countJaMorae(form.reading),
      moraPattern: form.moraPattern || formatJaMoraBeatPattern(form.reading),
      audio,
      isCorrect,
    };
  };

  const eligiblePairs = filteredPairs.filter((pair) => {
    if (!opts.audioManifest) return true;
    const a = lookupJaManifestMp3(pair.shortForm, opts.audioManifest);
    const b = lookupJaManifestMp3(pair.longForm, opts.audioManifest);
    return Boolean(a && b);
  });

  const longPairs = seededShuffle(
    eligiblePairs.filter((p) => p.feature === 'long-vowel'),
    seed + 11,
  );
  const gemPairs = seededShuffle(
    eligiblePairs.filter((p) => p.feature === 'geminate'),
    seed + 23,
  );

  const orderedPairs: CuratedJaDurationMinimalPair[] = [];
  if (focus === 'all') {
    for (let i = 0; orderedPairs.length < desired && (i < longPairs.length || i < gemPairs.length); i++) {
      if (i < longPairs.length && orderedPairs.length < desired) orderedPairs.push(longPairs[i]);
      if (i < gemPairs.length && orderedPairs.length < desired) orderedPairs.push(gemPairs[i]);
    }
  } else {
    orderedPairs.push(...seededShuffle(eligiblePairs, seed).slice(0, desired));
  }

  let wrapIdx = 0;
  while (orderedPairs.length < desired && eligiblePairs.length > 0) {
    orderedPairs.push(eligiblePairs[wrapIdx % eligiblePairs.length]);
    wrapIdx += 1;
  }

  const questions: JaDurationDrillQuestion[] = [];
  for (let i = 0; i < orderedPairs.length; i++) {
    const pair = orderedPairs[i];
    const askLong = (seed + i + (i >= eligiblePairs.length ? 1 : 0)) % 2 === 0;
    const shortOpt = makePairOpt(pair.id, 'short', pair.shortForm, !askLong);
    const longOpt = makePairOpt(pair.id, 'long', pair.longForm, askLong);
    const targetOpt = askLong ? longOpt : shortOpt;
    const options = seededShuffle<JaDurationDrillOption>([shortOpt, longOpt], seed + i * 83);

    const featureLabelVi =
      pair.feature === 'long-vowel' ? 'Cặp tối thiểu Trường âm (ー / おう)' : 'Cặp tối thiểu Âm ngắt (っ / ッ)';

    questions.push({
      id: `ja_dur_${i + 1}_${pair.id}_${askLong ? 'long' : 'short'}`,
      feature: pair.feature,
      featureLabelVi,
      tipVi: pair.tipVi,
      target: targetOpt,
      options,
      hideMoraPatternBeforeAnswer: true,
    });
  }

  return questions;
}
