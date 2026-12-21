import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildBandQuestions } from '../screens/BandLessonScreen';
import { resolveGoalAwareStartPlan } from './learnerIntentPlanner';
import {
  compilePyramidCurriculum,
  evaluatePyramidTierLocks,
  getCumulativeTaughtPyramidContext,
  validatePyramidPlanInvariants,
} from './pyramidCurriculumEngine';
import type { BandDictWord } from './tenBandCurriculumEngine';

const ROOT = process.cwd();
const loadDictWords = (): BandDictWord[] => {
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/zh-dictionary.json'), 'utf8')) as {
    words: BandDictWord[];
  };
  return raw.words;
};
const extractCjk = (s: string) => s.match(/[\u4e00-\u9fff]/g) ?? [];

describe('PyramidCurriculumEngine (1 → 2 → 3 → 4+ chữ toàn cục & theo nhu cầu)', () => {
  const dictWords = loadDictWords();

  it('Chế độ global: học HẾT 1.571 chữ đơn trước khi mở 8.789 từ 2 chữ → 674 cụm 3 chữ → 499 cụm 4+ chữ (0 đảo ngược, 0 trộn độ dài)', () => {
    const plan = compilePyramidCurriculum(dictWords, { mode: 'global', goalId: 'hsk_full', level: 1 });
    expect(validatePyramidPlanInvariants(plan)).toEqual([]);

    const t1 = plan.tiers.find((t) => t.tier === 1)!;
    const t2 = plan.tiers.find((t) => t.tier === 2)!;
    const t3 = plan.tiers.find((t) => t.tier === 3)!;
    const t4 = plan.tiers.find((t) => t.tier === 4)!;

    expect(t1.wordCount).toBe(1571);
    expect(t2.wordCount).toBe(8789);
    expect(t3.wordCount).toBe(674);
    expect(t4.wordCount).toBe(499);
    expect(t1.endUnitIndex).toBeLessThan(t2.startUnitIndex);
    expect(t2.endUnitIndex).toBeLessThan(t3.startUnitIndex);
    expect(t3.endUnitIndex).toBeLessThan(t4.startUnitIndex);

    // Đảm bảo có nối cầu (bridgeChars) thực tế giữa các bài liên tiếp trong Tầng 1 và Tầng 2
    const t1Bridges = plan.units.filter((u) => u.tier === 1 && u.bridgeChars.length > 0).length;
    const t2Bridges = plan.units.filter((u) => u.tier === 2 && u.bridgeChars.length > 0).length;
    expect(t1Bridges).toBeGreaterThan(20);
    expect(t2Bridges).toBeGreaterThan(500);
  });

  it('Nhu cầu travel_crash + level=2 ("biết sơ sơ học để đi du lịch"): bao đóng 100% chữ đơn gốc, gợi ý kiểm tra chữ cơ bản & khóa cứng Tầng 2', () => {
    const plan = compilePyramidCurriculum(dictWords, { mode: 'goal', goalId: 'travel_crash', level: 2 });
    expect(validatePyramidPlanInvariants(plan)).toEqual([]);

    // Có danh sách chữ cơ bản để lọc nhanh bằng kiểm tra 5 chữ (không tự bỏ qua mù)
    expect(plan.assumedBasicCandidates.length).toBeGreaterThanOrEqual(20);
    expect(plan.tiers[0].tier).toBe(1);
    expect(plan.prerequisiteClosedCount).toBeGreaterThan(0);

    // Mọi chữ đơn tồn tại trong từ điển 1.571 chữ có mặt trong từ 2+ chữ của plan đều phải nằm ở Tầng 1
    const dictSingles = new Set(dictWords.filter((w) => w && w.h && extractCjk(w.h).length === 1).map((w) => w.h));
    const planSingles = new Set(plan.units.filter((u) => u.tier === 1).flatMap((u) => u.words.map((w) => w.h)));
    const missingRoots: string[] = [];
    for (const u of plan.units) {
      if (u.tier < 2) continue;
      for (const w of u.words) {
        for (const ch of extractCjk(w.h)) {
          if (dictSingles.has(ch) && !planSingles.has(ch)) missingRoots.push(`${w.h}:${ch}`);
        }
      }
    }
    expect(missingRoots).toEqual([]);

    // Khóa cứng Tầng 2 khi chưa học xong Tầng 1
    const locksInitial = evaluatePyramidTierLocks(plan, new Set(), new Set());
    expect(locksInitial[1].locked).toBe(false);
    expect(locksInitial[2].locked).toBe(true);
    expect(locksInitial[2].remainingPrevWords).toBe(plan.tiers[0].wordCount);

    // Sau khi hoàn tất 100% chữ đơn Tầng 1 -> Tầng 2 tự mở khóa!
    const allT1Done = new Set(plan.units.filter((u) => u.tier === 1).flatMap((u) => u.words.map((w) => w.h)));
    const locksAfterT1 = evaluatePyramidTierLocks(plan, allT1Done, new Set());
    expect(locksAfterT1[2].locked).toBe(false);
    expect(locksAfterT1[3].locked).toBe(true);
  });

  it('Kiểm định zero-leak & 0 cloze nhiều chữ cho bài Tầng 1 khi nối với buildBandQuestions', () => {
    const plan = compilePyramidCurriculum(dictWords, { mode: 'goal', goalId: 'travel_crash', level: 1 });
    const t1Units = plan.units.filter((u) => u.tier === 1).slice(0, 5);
    for (const u of t1Units) {
      const { taughtWords, taughtChars } = getCumulativeTaughtPyramidContext(plan, u.unitIndex);
      const taughtHanzi = new Set(taughtWords.map((w) => w.h.trim()));
      const taughtVi = new Set(taughtWords.map((w) => w.v.trim()));
      const qs = buildBandQuestions(u.words, taughtWords, taughtChars);
      expect(qs.filter((q) => q.kind === 'cloze')).toHaveLength(0);
      for (const q of qs) {
        for (const opt of q.options) {
          if (q.kind === 'hanzi-to-vi') expect(taughtVi.has(opt)).toBe(true);
          else expect(taughtHanzi.has(opt)).toBe(true);
        }
      }
    }
  });

  it('Onboarding định tuyến đúng theo nhu cầu: zh + level=2 + travel_crash vào thẳng Kim Tự Tháp Du lịch', () => {
    const res = resolveGoalAwareStartPlan({
      lang: 'zh',
      level: 2,
      ageBand: 'adult',
      learningGoal: 'travel_crash',
    });
    expect(res.usesPyramid).toBe(true);
    expect(res.lessonHref).toBe('#/pyramid?mode=goal&goal=travel_crash&level=2');

    const resGlobal = resolveGoalAwareStartPlan({
      lang: 'zh',
      level: 1,
      ageBand: 'adult',
      learningGoal: 'hsk_full',
    });
    expect(resGlobal.usesPyramid).toBe(true);
    expect(resGlobal.lessonHref).toBe('#/pyramid?mode=global&goal=hsk_full&level=1');

    // Chế độ mầm non 4-6 giữ an toàn tuyệt đối
    const resKid = resolveGoalAwareStartPlan({
      lang: 'zh',
      level: 2,
      ageBand: '4-6',
      learningGoal: 'travel_crash',
    });
    expect(resKid.usesPyramid).toBe(false);
    expect(resKid.lessonHref).toContain('#/duo/unit/1/1');
  });

  it('Hồi quy Vòng 1–2: chặn lọt từ sai do bỏ dấu tiếng Việt, chặn từ rượu/HSK 4+ ở kids & 0 trùng nghĩa trong cùng bài', () => {
    const travel = compilePyramidCurriculum(dictWords, { mode: 'goal', goalId: 'travel_crash', level: 2 });
    const travelCompounds = travel.units.filter((u) => u.tier >= 2).flatMap((u) => u.words);
    const travelFalsePos = travelCompounds.filter((w) =>
      /(mùa thu|mùa đông|an toàn|ân cần|đầu óc|người đứng đầu \(nhà nước\)|bảo đảm an ninh)/i.test(w.v),
    );
    expect(travelFalsePos.map((w) => `${w.h}=${w.v}`)).toEqual([]);

    for (const u of travel.units) {
      const vs = u.words.map((w) => w.v.trim().toLowerCase());
      expect(new Set(vs).size, `U${u.unitIndex} duplicate exact meaningVi`).toBe(vs.length);
    }

    const work = compilePyramidCurriculum(dictWords, { mode: 'goal', goalId: 'work_business', level: 2 });
    const workFalsePos = work.units
      .filter((u) => u.tier >= 2)
      .flatMap((u) => u.words)
      .filter((w) => /(mùa thu|mùa đông)/i.test(w.v));
    expect(workFalsePos.map((w) => `${w.h}=${w.v}`)).toEqual([]);

    const kids = compilePyramidCurriculum(dictWords, { mode: 'goal', goalId: 'kids', level: 1 });
    const kidsWords = kids.units.flatMap((u) => u.words);
    const kidsUnsafe = kidsWords.filter((w) => /(rượu|bia|ma túy|giết|chết|tự sát|chiến tranh|kinh hãi)/i.test(w.v));
    expect(kidsUnsafe.map((w) => `${w.h}=${w.v}`)).toEqual([]);
    const kidsHighHsk = kidsWords.filter((w) => /HSK (4|5|6|7)|3\.0-(4|5|6)/.test(w.hsk || ''));
    expect(kidsHighHsk.map((w) => `${w.h}(${w.hsk})`)).toEqual([]);

    const pyrScreenSrc = fs.readFileSync(path.join(ROOT, 'src/screens/PyramidPathScreen.ts'), 'utf8');
    expect(pyrScreenSrc).toContain('data-pyr-runtime-locked');
    expect(pyrScreenSrc).toContain('restoreSearchFocus');
    expect(pyrScreenSrc).toContain('loadTenBandDictionaryChars');
    expect(pyrScreenSrc).toContain('findNextPyramidUnit(plan, freshMastered');
  });
});
