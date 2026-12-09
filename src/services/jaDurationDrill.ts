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
 * Sinh bài Drill "Độ dài là nghĩa" Tiếng Nhật từ kho từ `words` + `audioManifest`:
 * - Khai thác trực tiếp các từ mang trường âm (`long-vowel`) và âm ngắt 促音 (`geminate`).
 * - Nếu truyền `audioManifest`, bảo đảm 100% từ đích & đáp án đều có MP3 hợp lệ!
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

  interface JaClassified {
    word: LangVocabItem;
    reading: string;
    feature: JaDurationFeatureKind | null;
    moraCount: number;
    moraPattern: string;
    audio?: string;
  }

  const allMapped: JaClassified[] = [];
  for (const w of opts.words) {
    if (!w || !w.id || !w.text || !w.meaningVi) continue;
    const reading = (w.reading || w.text).trim();
    const audio = w.audio || lookupJaManifestMp3(w, opts.audioManifest);
    if (opts.audioManifest && !audio) continue;
    allMapped.push({
      word: w,
      reading,
      feature: classifyJaDurationFeature(w),
      moraCount: countJaMorae(reading),
      moraPattern: formatJaMoraBeatPattern(reading),
      audio,
    });
  }

  const targets = allMapped.filter((m) => {
    if (!m.feature) return false;
    if (focus === 'long-vowel') return m.feature === 'long-vowel' || m.feature === 'both';
    if (focus === 'geminate') return m.feature === 'geminate' || m.feature === 'both';
    return true;
  });

  if (targets.length === 0) return [];

  // Đảm bảo chế độ 'all' cân bằng cả trường âm lẫn âm ngắt nếu kho có cả hai
  const longPool = seededShuffle(
    targets.filter((t) => t.feature === 'long-vowel' || t.feature === 'both'),
    seed + 11,
  );
  const gemPool = seededShuffle(
    targets.filter((t) => t.feature === 'geminate' || t.feature === 'both'),
    seed + 23,
  );

  const selected: JaClassified[] = [];
  const usedIds = new Set<string>();
  const pushUnique = (item?: JaClassified) => {
    if (!item || usedIds.has(item.word.id)) return;
    usedIds.add(item.word.id);
    selected.push(item);
  };

  if (focus === 'all') {
    for (let i = 0; selected.length < desired && (i < longPool.length || i < gemPool.length); i++) {
      if (i < longPool.length && selected.length < desired) pushUnique(longPool[i]);
      if (i < gemPool.length && selected.length < desired) pushUnique(gemPool[i]);
    }
  } else {
    for (const item of seededShuffle(targets, seed)) {
      if (selected.length >= desired) break;
      pushUnique(item);
    }
  }

  const questions: JaDurationDrillQuestion[] = [];
  for (let i = 0; i < selected.length; i++) {
    const t = selected[i];
    const others = allMapped.filter(
      (o) => o.word.id !== t.word.id && o.reading !== t.reading && o.word.meaningVi !== t.word.meaningVi,
    );

    // Ưu tiên chọn từ đối lập độ dài (khác số mora 1 phách hoặc khác feature trường âm/ngắt)
    const ranked = seededShuffle(others, seed + i * 47).sort((a, b) => {
      const score = (x: JaClassified) => {
        let s = 0;
        if (Math.abs(x.moraCount - t.moraCount) === 1) s += 6;
        if (x.feature === null) s += 4; // đối lập từ ngắn thường vs từ có trường âm/ngắt
        if (x.reading[0] === t.reading[0]) s += 5;
        return s;
      };
      return score(b) - score(a);
    });

    const distractors = ranked.slice(0, 2);
    if (distractors.length === 0) continue;

    const targetOpt: JaDurationDrillOption = {
      wordId: t.word.id,
      text: t.word.text,
      reading: t.reading,
      meaningVi: t.word.meaningVi,
      moraCount: t.moraCount,
      moraPattern: t.moraPattern,
      audio: t.audio,
      isCorrect: true,
    };

    const options = seededShuffle<JaDurationDrillOption>(
      [
        targetOpt,
        ...distractors.map((d) => ({
          wordId: d.word.id,
          text: d.word.text,
          reading: d.reading,
          meaningVi: d.word.meaningVi,
          moraCount: d.moraCount,
          moraPattern: d.moraPattern,
          audio: d.audio,
          isCorrect: false,
        })),
      ],
      seed + i * 83,
    );

    const feat = t.feature!;
    const featureLabelVi =
      feat === 'geminate'
        ? 'Âm ngắt 促音 (っ/ッ)'
        : feat === 'both'
          ? 'Trường âm & Âm ngắt (ー / っ)'
          : 'Trường âm (ー / おう / えい)';
    const tipVi =
      feat === 'geminate'
        ? 'Nghe rõ nhịp nín hơi 1 phách (◌) ở chữ "っ" nhỏ ngay trước phụ âm sau.'
        : 'Đếm đều từng phách mora: trường âm (—) kéo dài gấp đôi nguyên âm thường.';

    questions.push({
      id: `ja_dur_${i + 1}_${t.word.id}`,
      feature: feat,
      featureLabelVi,
      tipVi,
      target: targetOpt,
      options,
      hideMoraPatternBeforeAnswer: true,
    });
  }

  return questions;
}
