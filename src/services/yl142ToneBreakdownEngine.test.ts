import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import zhTone3Catalog from '../data/zhTone3Catalog.json';
import type { CurriculumMeta, LessonItem, WordItem } from '../types/curriculum';
import {
  buildScaffoldedDuoSession,
  buildTopicMicroLessons,
  detectToneSandhiTip,
} from './duoSessionGenerator';
import {
  ALL_20_TONE_PAIRS,
  alignSentenceSyllables,
  buildToneMinimalPairQuestion,
  computeZhSurfaceTonePlan,
  pickConfusableTonePairDistractors,
  selectWeightedTonePairWord,
} from './toneBreakdown';
import { computeSurfaceTones } from './translationGrader';

const rootDir = process.cwd();
const curriculum: CurriculumMeta = JSON.parse(fs.readFileSync(path.join(rootDir, 'content/curriculum.json'), 'utf8'));
const stageWordsList: WordItem[][] = [1, 2, 3, 4].map((st) =>
  JSON.parse(fs.readFileSync(path.join(rootDir, `content/stage-${st}/words.json`), 'utf8')),
);
const allStageWords: WordItem[] = stageWordsList.flat();
const stage1Words: WordItem[] = stageWordsList[0];
const stage1Lessons: LessonItem[] = JSON.parse(
  fs.readFileSync(path.join(rootDir, 'content/stage-1/lessons.json'), 'utf8'),
);

describe('YL-142: Module thanh điệu GĐ1 — bóc câu 1.585 câu kho ZH + 4 quy tắc biến điệu + ma trận 4×4', () => {
  it('Tiêu chí 1 (SPEC-THANH-DIEU 6.1): bóc câu 100% Stage 1 và toàn kho 4 chặng (0 crash, xử lý cả 4 mẫu ngoại lệ)', () => {
    let stage1Total = 0;
    let stage1Aligned = 0;
    let allTotal = 0;
    let allAligned = 0;

    for (let sIdx = 0; sIdx < stageWordsList.length; sIdx++) {
      for (const w of stageWordsList[sIdx]) {
        for (const ex of w.examples ?? []) {
          allTotal += 1;
          if (sIdx === 0) stage1Total += 1;
          const res = alignSentenceSyllables(ex.hanzi, ex.pinyin, { vi: ex.vi, audio: ex.audio });
          expect(res.slots.length).toBeGreaterThan(0);
          // Mọi ký tự Hán đều phải có citationTone và surfaceTone hợp lệ 1..5
          const hanziSlots = res.slots.filter((sl) => !sl.isNonHanzi);
          expect(hanziSlots.length).toBeGreaterThan(0);
          for (const sl of hanziSlots) {
            expect(sl.citationTone).toBeGreaterThanOrEqual(1);
            expect(sl.citationTone).toBeLessThanOrEqual(5);
            expect(sl.surfaceTone).toBeGreaterThanOrEqual(1);
            expect(sl.surfaceTone).toBeLessThanOrEqual(5);
            expect(sl.contourShape).not.toBe('none');
          }
          if (res.aligned) {
            allAligned += 1;
            if (sIdx === 0) stage1Aligned += 1;
          }
        }
      }
    }

    expect(stage1Total).toBeGreaterThanOrEqual(500);
    expect(allTotal).toBeGreaterThanOrEqual(1500);
    // Sau xử lý 4 mẫu ngoại lệ (Latin, 儿 hoá, dấu ngoặc kép/chấm lửng, số Ả Rập), tỷ lệ khớp thẳng đạt >= 97%
    expect(stage1Aligned / stage1Total).toBeGreaterThanOrEqual(0.97);
    expect(allAligned / allTotal).toBeGreaterThanOrEqual(0.97);

    // Kiểm tường minh từng mẫu ngoại lệ
    const erhua = alignSentenceSyllables('你在哪儿？', 'Nǐ zài nǎr?');
    expect(erhua.aligned).toBe(true);
    expect(erhua.slots.some((s) => s.text === '哪儿' && s.citationTone === 3)).toBe(true);

    const latin = alignSentenceSyllables('这里有Wi-Fi吗？', 'Zhèlǐ yǒu Wi-Fi ma?');
    expect(latin.aligned).toBe(true);
    expect(latin.slots.some((s) => s.text === 'Wi-Fi' && s.isNonHanzi && s.contourShape === 'none')).toBe(true);

    const quotes = alignSentenceSyllables('他说“你好”……', 'Tā shuō “ nǐ hǎo ” ……');
    expect(quotes.aligned).toBe(true);
    const niSlot = quotes.slots.find((s) => s.text === '你');
    expect(niSlot?.citationTone).toBe(3);
    expect(niSlot?.surfaceTone).toBe(2);
    expect(niSlot?.surfacePinyin).toBe('ní');
  }, 15_000);

  it('Tiêu chí 2 (SPEC-THANH-DIEU 6.1): đủ 4 quy tắc biến điệu bề mặt (gồm nửa thanh 3 & ngoại lệ đếm số 一)', () => {
    expect(computeZhSurfaceTonePlan('你好', 'nǐ hǎo').surfaceTones).toEqual([2, 3]);
    expect(computeZhSurfaceTonePlan('我很好', 'wǒ hěn hǎo').surfaceTones).toEqual([2, 2, 3]);
    expect(computeZhSurfaceTonePlan('不是', 'bù shì').surfaceTones).toEqual([2, 4]);
    expect(computeZhSurfaceTonePlan('一共', 'yī gòng').surfaceTones).toEqual([2, 4]);
    expect(computeZhSurfaceTonePlan('一家', 'yī jiā').surfaceTones).toEqual([4, 1]);

    // Ngoại lệ đếm số & số thứ tự: KHÔNG biến điệu 一!
    expect(computeZhSurfaceTonePlan('一、二、三', 'yī, èr, sān').surfaceTones).toEqual([1, 4, 1]);
    expect(computeZhSurfaceTonePlan('第一', 'dì yī').surfaceTones).toEqual([4, 1]);
    expect(computeSurfaceTones('一、二、三', 'yī, èr, sān')).toEqual([1, 4, 1]);
    expect(computeSurfaceTones('第一', 'dì yī')).toEqual([4, 1]);

    // Quy tắc 4 — Nửa thanh 3 (contour '21'): 老师 lǎo shī
    const laoshi = alignSentenceSyllables('老师', 'lǎo shī');
    const laoshiHanzi = laoshi.slots.filter((s) => !s.isNonHanzi);
    expect(laoshiHanzi.map((s) => s.surfaceTone)).toEqual([3, 1]);
    expect(laoshiHanzi[0].contourShape).toBe('21');
    expect(laoshiHanzi[0].sandhiRule).toBe('half-third');
    expect(laoshi.sandhiRulesPresent).toContain('half-third');
    expect(detectToneSandhiTip('老师', 'lǎo shī')).toContain('Nửa Thanh 3');

    // Thanh nhẹ: 妈妈 mā ma -> [1, 5] với contour 'dot'
    const mama = alignSentenceSyllables('妈妈', 'mā ma');
    const mamaHanzi = mama.slots.filter((s) => !s.isNonHanzi);
    expect(mamaHanzi.map((s) => s.surfaceTone)).toEqual([1, 5]);
    expect(mamaHanzi[1].contourShape).toBe('dot');
  });

  it('Tiêu chí 3 (SPEC-THANH-DIEU 6.1): mô phỏng 1.000 phiên — cặp 2-3 / 3-2 chiếm mật độ cao nhất & 0 từ denylist YL-046', () => {
    expect(ALL_20_TONE_PAIRS.length).toBe(20);
    const rejectedSet = new Set<string>(zhTone3Catalog.rejectedWordIds);
    const pairCounts = new Map<string, number>();

    for (let seed = 1; seed <= 1000; seed++) {
      const picked = selectWeightedTonePairWord(allStageWords, seed * 17 + 3);
      expect(picked).not.toBeNull();
      expect(rejectedSet.has(picked!.word.id)).toBe(false);
      pairCounts.set(picked!.pair, (pairCounts.get(picked!.pair) ?? 0) + 1);
    }

    const sortedPairs = Array.from(pairCounts.entries()).sort((a, b) => b[1] - a[1]);
    const topTwoKeys = new Set([sortedPairs[0][0], sortedPairs[1][0]]);
    // Cụm 2-3 và 3-2 (trọng số ×4.0) phải đứng đầu tuyệt đối trong phân bố 1.000 phiên!
    expect(topTwoKeys.has('2-3')).toBe(true);
    expect(topTwoKeys.has('3-2')).toBe(true);

    // Nhiễu cặp thanh ưu tiên cặp đảo ngược sát nhất (vd 2-3 -> có 3-2)
    const distractors23 = pickConfusableTonePairDistractors('2-3', 42);
    expect(distractors23.length).toBe(3);
    expect(distractors23).toContain('3-2');
    expect(distractors23).not.toContain('2-3');
  }, 15_000);

  it('Tiêu chí 4 & D-07: bài 1 chữ giữ thuần 1 chữ (0 lọt tone-pair 2 âm tiết); bài 2 chữ mở tone-pair ẩn Pinyin, cặp tối thiểu 100% taught_set, 0 tham chiếu ASR', () => {
    const microT2 = buildTopicMicroLessons(2, curriculum.stages[0].topics, stage1Words, stage1Lessons);
    // Bài 1 chữ (Bậc 1) TUYỆT ĐỐI không kéo từ 2 chữ từ recapWords vào `tone-pair`
    const qsOneChar = buildScaffoldedDuoSession({
      topicId: 2,
      lessonIndex: 1,
      stage: 1,
      startingLevel: 1,
      lessonWords: microT2[0].words,
      recapWords: stage1Words.slice(0, 12),
      stagePool: stage1Words,
      seed: 2026,
    });
    expect(qsOneChar.find((q) => q.kind === 'tone-pair')).toBeUndefined();

    // Bài 2 chữ (Bậc 2 của Chủ đề 2) mở `tone-pair` với hidePinyinBeforeAnswer = true
    const firstTwoCharT2 = microT2.find((m) => m.words.every((w) => w.hanzi.length === 2))!;
    const qs = buildScaffoldedDuoSession({
      topicId: 2,
      lessonIndex: firstTwoCharT2.lessonIndex,
      stage: 1,
      startingLevel: 1,
      lessonWords: firstTwoCharT2.words,
      recapWords: stage1Words.slice(0, 12),
      stagePool: stage1Words,
      seed: 2026,
    });
    const tonePairQ = qs.find((q) => q.kind === 'tone-pair');
    expect(tonePairQ).toBeDefined();
    expect(tonePairQ?.hidePinyinBeforeAnswer).toBe(true);
    expect(tonePairQ?.options?.length).toBe(4);

    // Bài cặp tối thiểu (`tone-minimal-pair`) 100% trong taught_set & không lộ màu thanh/Pinyin
    const taughtIds = new Set(stage1Words.map((w) => w.id));
    const minPairQ = buildToneMinimalPairQuestion(stage1Words, 55);
    expect(minPairQ).not.toBeNull();
    expect(minPairQ!.verifiedInTaughtSet).toBe(true);
    expect(minPairQ!.hidePinyinBeforeAnswer).toBe(true);
    expect(minPairQ!.suppressToneColorBeforeAnswer).toBe(true);
    expect(taughtIds.has(minPairQ!.targetWord.id)).toBe(true);
    expect(taughtIds.has(minPairQ!.contrastWord.id)).toBe(true);

    // Kiểm tĩnh D-07: `toneBreakdown.ts` có 0 tham chiếu tới Web Speech ASR
    const src = fs.readFileSync(path.join(rootDir, 'src/services/toneBreakdown.ts'), 'utf8');
    expect(src).not.toMatch(/from\s+['"]\.\/speechScore['"]/);
    expect(src).not.toMatch(/webkitSpeechRecognition|new\s+SpeechRecognition/);
  });

  it('Sửa lỗi bề mặt 10/12: biến điệu 一样 (yī yàng → yí yàng T2+T4) hiển thị nhất quán trong tone-pair & khối mở rộng không gắn nhãn HSK giả', () => {
    const yiyang = stage1Words.find((w) => w.hanzi === '一样');
    expect(yiyang).toBeDefined();
    expect(yiyang!.pinyin).toBe('yī yàng');

    const qs = buildScaffoldedDuoSession({
      topicId: 2,
      lessonIndex: 4,
      stage: 1,
      startingLevel: 3,
      lessonWords: [yiyang!],
      recapWords: [],
      stagePool: stage1Words,
      seed: 101,
    });
    const tp = qs.find((q) => q.kind === 'tone-pair' && q.hanzi === '一样');
    expect(tp).toBeDefined();
    expect(tp!.answer).toBe('2-4');
    expect(tp!.explainVi).toContain('yī yàng');
    expect(tp!.explainVi).toContain('yí yàng');
    expect(tp!.explainVi).toContain('Thanh 2 + Thanh 4');

    // Khối mở rộng Chủ đề 1 dùng nhãn trung thực "Mở rộng từ vựng", không còn "Mở rộng HSK"
    const microT1 = buildTopicMicroLessons(1, curriculum.stages[0].topics, stage1Words, stage1Lessons);
    const expandLessons = microT1.filter((m) => m.groupKey === 'expand');
    expect(expandLessons.length).toBeGreaterThan(0);
    for (const ml of expandLessons) {
      expect(ml.groupTitleVi).toBe('Mở rộng từ vựng');
      expect(ml.labelVi).not.toContain('HSK');
    }
  });
});
