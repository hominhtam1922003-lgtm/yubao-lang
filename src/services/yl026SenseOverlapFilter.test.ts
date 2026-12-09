import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ENGLISH_COURSE } from '../data/lang/englishCourse';
import { JAPANESE_COURSE } from '../data/lang/japaneseCourse';
import type { LangCode, LangVocabItem } from '../data/lang/langTypes';
import type { WordItem } from '../types/curriculum';
import { detectSenseOverlap } from './distractorDiagnostics';
import { buildScaffoldedDuoSession, pickSmartDistractors } from './duoSessionGenerator';
import { pickSmartLangDistractors } from './langCourseEngine';

const ROOT = path.resolve(__dirname, '../..');

function loadZhStageWords(stage: 1 | 2 | 3 | 4): WordItem[] {
  return JSON.parse(fs.readFileSync(path.join(ROOT, `content/stage-${stage}/words.json`), 'utf8')) as WordItem[];
}

function loadLangStageAll(lang: LangCode, stage: 1 | 2 | 3 | 4): LangVocabItem[] {
  const course = lang === 'en' ? ENGLISH_COURSE : JAPANESE_COURSE;
  const out: LangVocabItem[] = [];
  const seen = new Set<string>();
  for (const u of course.units.filter((u) => u.stage === stage)) {
    for (const w of u.words) {
      if (!seen.has(w.id)) {
        seen.add(w.id);
        out.push(w);
      }
    }
  }
  const file = path.join(ROOT, `content/${lang}/stage-${stage}/words.json`);
  if (fs.existsSync(file)) {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8')) as LangVocabItem[] | { words?: LangVocabItem[] };
    const list = Array.isArray(raw) ? raw : Array.isArray(raw?.words) ? raw.words : [];
    for (const w of list) {
      if (!seen.has(w.id)) {
        seen.add(w.id);
        out.push(w);
      }
    }
  }
  return out;
}

describe('YL-026 · Chặn đa đáp án thật do sense-overlap trong picker ZH/EN/JA & ghép cặp', () => {
  it('regression trực tiếp ZH/EN/JA: không bao giờ chọn từ chia sẻ sense làm đáp án nhiễu khi có từ sạch trong allowedPool', () => {
    // ZH: 看 ("xem, nhìn") vs 见 ("nhìn, thấy") vs 脚/腿 ("chân" / "chân (bộ phận)")
    const zhPool: WordItem[] = [
      { id: 'z1', topicId: 1, hanzi: '看', pinyin: 'kàn', meaningVi: 'xem, nhìn', radical: '目', level: 1, examples: [] },
      { id: 'z2', topicId: 1, hanzi: '见', pinyin: 'jiàn', meaningVi: 'nhìn, thấy', radical: '见', level: 1, examples: [] },
      { id: 'z3', topicId: 1, hanzi: '瞧', pinyin: 'qiáo', meaningVi: 'xem', radical: '目', level: 1, examples: [] },
      { id: 'z4', topicId: 1, hanzi: '吃', pinyin: 'chī', meaningVi: 'ăn', radical: '口', level: 1, examples: [] },
      { id: 'z5', topicId: 1, hanzi: '喝', pinyin: 'hē', meaningVi: 'uống', radical: '口', level: 1, examples: [] },
      { id: 'z6', topicId: 1, hanzi: '走', pinyin: 'zǒu', meaningVi: 'đi bộ', radical: '走', level: 1, examples: [] },
      { id: 'z7', topicId: 1, hanzi: '买', pinyin: 'mǎi', meaningVi: 'mua', radical: '乛', level: 1, examples: [] },
    ];
    for (const seed of [1, 17, 43, 99, 251]) {
      const dist = pickSmartDistractors(zhPool[0], zhPool, zhPool, 3, seed, false, zhPool, {
        allowUntaughtFallback: false,
      });
      expect(dist.length).toBe(3);
      for (const d of dist) {
        expect(d.id).not.toBe('z2');
        expect(d.id).not.toBe('z3');
        expect(detectSenseOverlap(zhPool[0].meaningVi, d.meaningVi)).toBe(false);
      }
    }

    // EN: big ("to, lớn") vs large ("lớn, rộng")
    const mkLang = (id: string, text: string, meaningVi: string, reading?: string): LangVocabItem => ({
      id,
      unitId: 1,
      text,
      reading,
      phonetic: text,
      meaningVi,
      example: { target: text, vi: meaningVi },
    });
    const enPool = [
      mkLang('e1', 'big', 'to, lớn'),
      mkLang('e2', 'large', 'lớn, rộng'),
      mkLang('e3', 'huge', 'rất lớn'),
      mkLang('e4', 'cold', 'lạnh'),
      mkLang('e5', 'fast', 'nhanh'),
      mkLang('e6', 'new', 'mới'),
      mkLang('e7', 'happy', 'vui vẻ'),
    ];
    for (const seed of [3, 29, 77]) {
      const dist = pickSmartLangDistractors(enPool[0], enPool, enPool, 3, seed, false, enPool, {
        lang: 'en',
        allowUntaughtFallback: false,
      });
      expect(dist.length).toBe(3);
      for (const d of dist) {
        expect(detectSenseOverlap(enPool[0].meaningVi, d.meaningVi)).toBe(false);
      }
    }

    // JA: 見る ("xem, nhìn") vs 観る ("nhìn, thưởng thức")
    const jaPool = [
      mkLang('j1', '見る', 'xem, nhìn', 'みる'),
      mkLang('j2', '観る', 'nhìn, thưởng thức', 'みる2'),
      mkLang('j3', '食べる', 'ăn', 'たべる'),
      mkLang('j4', '飲む', 'uống', 'のむ'),
      mkLang('j5', '書く', 'viết', 'かく'),
      mkLang('j6', '話す', 'nói chuyện', 'はなす'),
    ];
    for (const seed of [5, 31, 89]) {
      const dist = pickSmartLangDistractors(jaPool[0], jaPool, jaPool, 3, seed, false, jaPool, {
        lang: 'ja',
        allowUntaughtFallback: false,
      });
      expect(dist.length).toBe(3);
      for (const d of dist) {
        expect(detectSenseOverlap(jaPool[0].meaningVi, d.meaningVi)).toBe(false);
      }
    }
  });

  it('mô phỏng toàn kho thật 4 chặng × 3 ngôn ngữ (ZH/EN/JA): 0 câu hỏi nghĩa có nhiễu chia sẻ sense với đáp án đúng hoặc giữa các nhiễu với nhau', () => {
    let zhChecked = 0;
    let zhOverlapHits = 0;
    for (const stage of [1, 2, 3, 4] as const) {
      const stageWords = loadZhStageWords(stage);
      for (let i = 0; i < stageWords.length; i += 3) {
        const target = stageWords[i];
        const topicWords = stageWords.filter((w) => w.topicId === target.topicId);
        const dist = pickSmartDistractors(target, topicWords, stageWords, 3, 500 + stage * 100 + i, false, stageWords, {
          allowUntaughtFallback: false,
        });
        expect(dist.length).toBe(3);
        zhChecked += 1;
        const all = [target, ...dist];
        for (let a = 0; a < all.length; a++) {
          for (let b = a + 1; b < all.length; b++) {
            if (detectSenseOverlap(all[a].meaningVi, all[b].meaningVi)) {
              zhOverlapHits += 1;
            }
          }
        }
      }
    }
    expect(zhChecked).toBeGreaterThanOrEqual(400);
    expect(zhOverlapHits).toBe(0);

    for (const lang of ['en', 'ja'] as const) {
      let checked = 0;
      let overlapHits = 0;
      for (const stage of [1, 2, 3, 4] as const) {
        const stageWords = loadLangStageAll(lang, stage);
        for (let i = 0; i < stageWords.length; i += 3) {
          const target = stageWords[i];
          const unitWords = stageWords.filter((w) => w.unitId === target.unitId);
          const dist = pickSmartLangDistractors(
            target,
            unitWords,
            stageWords,
            3,
            700 + stage * 100 + i,
            false,
            stageWords,
            { lang, allowUntaughtFallback: false },
          );
          expect(dist.length).toBe(3);
          checked += 1;
          const all = [target, ...dist];
          for (let a = 0; a < all.length; a++) {
            for (let b = a + 1; b < all.length; b++) {
              if (detectSenseOverlap(all[a].meaningVi, all[b].meaningVi)) {
                overlapHits += 1;
              }
            }
          }
        }
      }
      expect(checked, `${lang} checked`).toBeGreaterThanOrEqual(300);
      expect(overlapHits, `${lang} sense-overlap hits`).toBe(0);
    }
  });

  it('match-pairs không xếp 2 từ sense-overlap cùng 1 bảng ghép cặp & vẫn giữ leakage = 0 khi allowedPool nhỏ', () => {
    const lessonWords: WordItem[] = [
      { id: 'm1', topicId: 1, hanzi: '看', pinyin: 'kàn', meaningVi: 'xem, nhìn', radical: '目', level: 1, examples: [] },
      { id: 'm2', topicId: 1, hanzi: '见', pinyin: 'jiàn', meaningVi: 'nhìn, thấy', radical: '见', level: 1, examples: [] },
      { id: 'm3', topicId: 1, hanzi: '吃', pinyin: 'chī', meaningVi: 'ăn', radical: '口', level: 1, examples: [] },
      { id: 'm4', topicId: 1, hanzi: '喝', pinyin: 'hē', meaningVi: 'uống', radical: '口', level: 1, examples: [] },
      { id: 'm5', topicId: 1, hanzi: '买', pinyin: 'mǎi', meaningVi: 'mua', radical: '乛', level: 1, examples: [] },
    ];
    const extraStageWord: WordItem = {
      id: 'untaught-99',
      topicId: 9,
      hanzi: '飞',
      pinyin: 'fēi',
      meaningVi: 'bay',
      radical: '飞',
      level: 1,
      examples: [],
    };
    const qs = buildScaffoldedDuoSession({
      topicId: 1,
      stage: 1,
      lessonWords,
      stagePool: [...lessonWords, extraStageWord],
      allowedPool: lessonWords,
      startingLevel: 3,
      seed: 42,
    });
    const mp = qs.find((q) => q.kind === 'match-pairs');
    expect(mp?.pairs).toBeTruthy();
    const pairs = mp!.pairs!;
    for (let a = 0; a < pairs.length; a++) {
      for (let b = a + 1; b < pairs.length; b++) {
        expect(detectSenseOverlap(pairs[a].vi, pairs[b].vi)).toBe(false);
      }
    }

    // Kiểm bể 4 từ siêu nhỏ có 2 từ trùng sense: không bao giờ rò sang untaught-99 (YL-001)
    const tinyAllowed = lessonWords.slice(0, 4);
    const tinyDist = pickSmartDistractors(tinyAllowed[0], tinyAllowed, [...lessonWords, extraStageWord], 3, 7, false, tinyAllowed, {
      allowUntaughtFallback: false,
    });
    expect(tinyDist.length).toBe(3);
    expect(tinyDist.every((d) => tinyAllowed.some((a) => a.id === d.id))).toBe(true);
  });
});
