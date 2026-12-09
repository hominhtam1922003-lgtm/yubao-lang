import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ENGLISH_COURSE } from '../data/lang/englishCourse';
import { JAPANESE_COURSE } from '../data/lang/japaneseCourse';
import type { LangCode, LangVocabItem } from '../data/lang/langTypes';
import type { WordItem } from '../types/curriculum';
import {
  computeDistractorBalanceScore,
  inferCoarsePos,
  normalizeOptionGlossForChoice,
} from './distractorBalance';
import { VALID_DIAG_TAGS } from './distractorDiagnostics';
import { pickSmartDistractors } from './duoSessionGenerator';
import { buildLangMicroLessons, pickSmartLangDistractors } from './langCourseEngine';

const ROOT = path.resolve(__dirname, '../..');

function loadRealZhWords(): WordItem[] {
  const out: WordItem[] = [];
  for (const stage of [1, 2, 3, 4]) {
    const file = path.join(ROOT, `content/stage-${stage}/words.json`);
    const raw = JSON.parse(fs.readFileSync(file, 'utf8')) as WordItem[];
    out.push(...raw);
  }
  return out;
}

function loadRealLangWords(lang: LangCode): LangVocabItem[] {
  const course = lang === 'en' ? ENGLISH_COURSE : JAPANESE_COURSE;
  const out: LangVocabItem[] = [];
  const seen = new Set<string>();
  for (const u of course.units) {
    for (const w of u.words) {
      if (!seen.has(w.id)) {
        seen.add(w.id);
        out.push(w);
      }
    }
  }
  for (const stage of [1, 2, 3, 4]) {
    const file = path.join(ROOT, `content/${lang}/stage-${stage}/words.json`);
    if (!fs.existsSync(file)) continue;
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

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

interface SimStats {
  totalQuestions: number;
  longestAcc: number;
  shortestAcc: number;
  medianLenRatio: number;
  samePosRate: number;
  sameTopicRate: number;
  leakCount: number;
  invalidDiagCount: number;
}

function simulateAttacker(
  questions: Array<{
    correctLabel: string;
    distractorLabels: string[];
    samePosFlags: boolean[];
    sameTopicFlags: boolean[];
    leaked: boolean;
    validDiag: boolean;
  }>,
): SimStats {
  let longestHits = 0;
  let shortestHits = 0;
  const ratios: number[] = [];
  let samePosHits = 0;
  let totalDist = 0;
  let sameTopicHits = 0;
  let leakCount = 0;
  let invalidDiagCount = 0;

  for (const q of questions) {
    if (q.leaked) leakCount += 1;
    if (!q.validDiag) invalidDiagCount += 1;

    const correctLen = Math.max(1, q.correctLabel.length);
    const distLens = q.distractorLabels.map((s) => Math.max(1, s.length));
    const meanDistLen = distLens.reduce((a, b) => a + b, 0) / Math.max(1, distLens.length);
    ratios.push(Math.max(correctLen, meanDistLen) / Math.min(correctLen, meanDistLen));

    const allLens = [correctLen, ...distLens];
    const maxLen = Math.max(...allLens);
    const minLen = Math.min(...allLens);
    const maxTieCount = allLens.filter((l) => l === maxLen).length;
    const minTieCount = allLens.filter((l) => l === minLen).length;
    // Khi hoà độ dài, attacker chọn đều trong nhóm đồng hạng (kỳ vọng 1 / tieCount)
    if (correctLen === maxLen) longestHits += 1 / maxTieCount;
    if (correctLen === minLen) shortestHits += 1 / minTieCount;

    for (const f of q.samePosFlags) {
      totalDist += 1;
      if (f) samePosHits += 1;
    }
    for (const f of q.sameTopicFlags) {
      if (f) sameTopicHits += 1;
    }
  }

  return {
    totalQuestions: questions.length,
    longestAcc: longestHits / Math.max(1, questions.length),
    shortestAcc: shortestHits / Math.max(1, questions.length),
    medianLenRatio: median(ratios),
    samePosRate: samePosHits / Math.max(1, totalDist),
    sameTopicRate: sameTopicHits / Math.max(1, totalDist),
    leakCount,
    invalidDiagCount,
  };
}

describe('YL-099 & YL-027 · Chống học tủ & bịt 3 kênh rò đáp án nhiễu (độ dài / POS / chủ đề / xoay vòng top-6)', () => {
  const zhWords = loadRealZhWords();
  const enWords = loadRealLangWords('en');
  const jaWords = loadRealLangWords('ja');

  it('unit: normalizeOptionGlossForChoice tước ngoặc phụ dài > 10 ký tự nhưng giữ ngắn & computeDistractorBalanceScore nằm trong [-40, +35]', () => {
    expect(normalizeOptionGlossForChoice('chăm sóc (bệnh nhân, trẻ em)')).toBe('chăm sóc');
    expect(normalizeOptionGlossForChoice('chân (bộ phận)')).toBe('chân (bộ phận)');
    expect(inferCoarsePos({ lang: 'ja', targetText: '食べる', meaningVi: 'ăn' })).toBe('verb');
    expect(inferCoarsePos({ lang: 'ja', targetText: '高い', meaningVi: 'cao, đắt' })).toBe('adj');
    expect(inferCoarsePos({ lang: 'en', targetText: 'quickly', meaningVi: 'nhanh chóng' })).toBe('adv');

    const good = computeDistractorBalanceScore({
      lang: 'zh',
      target: { text: '吃饭', meaningVi: 'ăn cơm', topicId: 4 },
      candidate: { text: '喝茶', meaningVi: 'uống trà', topicId: 4 },
    });
    const bad = computeDistractorBalanceScore({
      lang: 'zh',
      target: { text: '一', meaningVi: 'một', topicId: 3 },
      candidate: { text: '欢迎光临', meaningVi: 'hoan nghênh quý khách đến thăm cửa hàng', topicId: 12 },
    });
    expect(good.scoreDelta).toBeGreaterThan(20);
    expect(good.scoreDelta).toBeLessThanOrEqual(35);
    expect(bad.scoreDelta).toBeLessThan(-20);
    expect(bad.scoreDelta).toBeGreaterThanOrEqual(-40);
  });

  it('mô phỏng 300 câu thật (100 ZH + 100 EN + 100 JA): attacker độ dài <= 33%, tỷ số trung vị <= 1.45, POS >= 65% ZH/EN & >= 60% JA, leakage = 0', () => {
    // 1. 100 câu ZH thật (rút đều trên pool đã học ~220 từ thuộc stage 1–2)
    const zhAllowed = zhWords.slice(0, 260);
    const zhAllowedIds = new Set(zhAllowed.map((w) => w.id));
    const zhSim: Parameters<typeof simulateAttacker>[0] = [];
    for (let i = 0; i < 100; i++) {
      const target = zhAllowed[(i * 2 + 5) % zhAllowed.length];
      const topicWords = zhAllowed.filter((w) => w.topicId === target.topicId);
      const dist = pickSmartDistractors(target, topicWords, zhWords, 3, 1000 + i * 37, false, zhAllowed, {
        allowUntaughtFallback: false,
      });
      expect(dist.length).toBe(3);
      const targetPos = inferCoarsePos({
        lang: 'zh',
        explicitPos: target.partOfSpeech,
        targetText: target.hanzi,
        meaningVi: target.meaningVi,
      });
      zhSim.push({
        correctLabel: normalizeOptionGlossForChoice(target.meaningVi),
        distractorLabels: dist.map((d) => normalizeOptionGlossForChoice(d.meaningVi)),
        samePosFlags: dist.map(
          (d) =>
            inferCoarsePos({
              lang: 'zh',
              explicitPos: d.partOfSpeech,
              targetText: d.hanzi,
              meaningVi: d.meaningVi,
            }) === targetPos,
        ),
        sameTopicFlags: dist.map((d) => typeof d.topicId === 'number' && d.topicId === target.topicId),
        leaked: dist.some((d) => !zhAllowedIds.has(d.id)),
        validDiag: dist.every((d) => VALID_DIAG_TAGS.has(d.relation.primary) && d.relation.tags.length > 0),
      });
    }
    const zhStats = simulateAttacker(zhSim);

    // Đối chứng tỷ lệ cùng chủ đề nếu bốc ngẫu nhiên đều trên zhAllowed
    const topicCounts = new Map<number, number>();
    for (const w of zhAllowed) {
      if (typeof w.topicId === 'number') topicCounts.set(w.topicId, (topicCounts.get(w.topicId) ?? 0) + 1);
    }
    const expectedRandomSameTopic =
      Array.from(topicCounts.values()).reduce((acc, c) => acc + (c * Math.max(0, c - 1)), 0) /
      Math.max(1, zhAllowed.length * (zhAllowed.length - 1));

    // 2. 100 câu EN thật (pool đã học ~260 từ)
    const enAllowed = enWords.slice(0, 260);
    const enAllowedIds = new Set(enAllowed.map((w) => w.id));
    const enSim: Parameters<typeof simulateAttacker>[0] = [];
    for (let i = 0; i < 100; i++) {
      const target = enAllowed[(i * 2 + 3) % enAllowed.length];
      const pref = enAllowed.filter((w) => w.unitId === target.unitId).slice(0, 6);
      const dist = pickSmartLangDistractors(target, pref, enWords, 3, 2000 + i * 41, false, enAllowed, {
        lang: 'en',
        allowUntaughtFallback: false,
      });
      expect(dist.length).toBe(3);
      const targetPos = inferCoarsePos({
        lang: 'en',
        explicitPos: target.pos,
        targetText: target.text,
        meaningVi: target.meaningVi,
      });
      enSim.push({
        correctLabel: normalizeOptionGlossForChoice(target.meaningVi),
        distractorLabels: dist.map((d) => normalizeOptionGlossForChoice(d.meaningVi)),
        samePosFlags: dist.map(
          (d) =>
            inferCoarsePos({
              lang: 'en',
              explicitPos: d.pos,
              targetText: d.text,
              meaningVi: d.meaningVi,
            }) === targetPos,
        ),
        sameTopicFlags: dist.map((d) => d.unitId === target.unitId),
        leaked: dist.some((d) => !enAllowedIds.has(d.id)),
        validDiag: dist.every((d) => VALID_DIAG_TAGS.has(d.relation.primary) && d.relation.tags.length > 0),
      });
    }
    const enStats = simulateAttacker(enSim);

    // 3. 100 câu JA thật (pool đã học ~260 từ — trước khi sửa POS JA = 0%!)
    const jaAllowed = jaWords.slice(0, 260);
    const jaAllowedIds = new Set(jaAllowed.map((w) => w.id));
    const jaSim: Parameters<typeof simulateAttacker>[0] = [];
    for (let i = 0; i < 100; i++) {
      const target = jaAllowed[(i * 2 + 7) % jaAllowed.length];
      const pref = jaAllowed.filter((w) => w.unitId === target.unitId).slice(0, 6);
      const dist = pickSmartLangDistractors(target, pref, jaWords, 3, 3000 + i * 43, false, jaAllowed, {
        lang: 'ja',
        allowUntaughtFallback: false,
      });
      expect(dist.length).toBe(3);
      const targetPos = inferCoarsePos({
        lang: 'ja',
        explicitPos: target.pos,
        targetText: target.text,
        meaningVi: target.meaningVi,
      });
      jaSim.push({
        correctLabel: normalizeOptionGlossForChoice(target.meaningVi),
        distractorLabels: dist.map((d) => normalizeOptionGlossForChoice(d.meaningVi)),
        samePosFlags: dist.map(
          (d) =>
            inferCoarsePos({
              lang: 'ja',
              explicitPos: d.pos,
              targetText: d.text,
              meaningVi: d.meaningVi,
            }) === targetPos,
        ),
        sameTopicFlags: dist.map((d) => d.unitId === target.unitId),
        leaked: dist.some((d) => !jaAllowedIds.has(d.id)),
        validDiag: dist.every((d) => VALID_DIAG_TAGS.has(d.relation.primary) && d.relation.tags.length > 0),
      });
    }
    const jaStats = simulateAttacker(jaSim);

    // Kiểm định ngưỡng định lượng theo SPEC-YL-099 Mục 4
    for (const [label, stats, minPos] of [
      ['ZH', zhStats, 0.65],
      ['EN', enStats, 0.65],
      ['JA', jaStats, 0.6],
    ] as const) {
      expect(stats.totalQuestions, `${label} total`).toBe(100);
      expect(stats.leakCount, `${label} leakage`).toBe(0);
      expect(stats.invalidDiagCount, `${label} invalid diagTag`).toBe(0);
      expect(stats.longestAcc, `${label} longest-attacker <= 33%`).toBeLessThanOrEqual(0.33);
      expect(stats.shortestAcc, `${label} shortest-attacker <= 33%`).toBeLessThanOrEqual(0.33);
      expect(stats.medianLenRatio, `${label} median length ratio <= 1.45`).toBeLessThanOrEqual(1.45);
      expect(stats.samePosRate, `${label} samePos >= ${minPos * 100}%`).toBeGreaterThanOrEqual(minPos);
    }

    // ZH cùng chủ đề phải vượt trội rõ rệt so với bốc ngẫu nhiên toàn stage
    expect(zhStats.sameTopicRate).toBeGreaterThan(expectedRandomSameTopic * 1.5);
  });

  it('chống thuộc bộ 3 nhiễu cố định: cùng 1 từ mục tiêu qua 5 seed khác nhau tạo >= 2 tổ hợp nhiễu khác nhau (ZH, EN, JA)', () => {
    // ZH
    const zhPool = zhWords.slice(0, 40);
    const zhTarget = zhPool[10];
    const zhCombos = new Set<string>();
    for (const seed of [11, 29, 73, 149, 317]) {
      const dist = pickSmartDistractors(zhTarget, zhPool.slice(0, 8), zhWords, 3, seed, false, zhPool, {
        allowUntaughtFallback: false,
      });
      expect(dist.length).toBe(3);
      zhCombos.add(dist.map((d) => d.id).sort().join('|'));
    }
    expect(zhCombos.size).toBeGreaterThanOrEqual(2);

    // EN
    const enMicro = buildLangMicroLessons(ENGLISH_COURSE.units[0], [], 'en');
    const enPool = enMicro.flatMap((m) => m.words);
    const enTarget = enPool[2];
    const enCombos = new Set<string>();
    for (const seed of [17, 53, 101, 211, 409]) {
      const dist = pickSmartLangDistractors(enTarget, enMicro[0].words, enWords, 3, seed, false, enPool, {
        lang: 'en',
        allowUntaughtFallback: false,
      });
      expect(dist.length).toBe(3);
      enCombos.add(dist.map((d) => d.id).sort().join('|'));
    }
    expect(enCombos.size).toBeGreaterThanOrEqual(2);

    // JA
    const jaMicro = buildLangMicroLessons(JAPANESE_COURSE.units[0], [], 'ja');
    const jaPool = jaMicro.flatMap((m) => m.words);
    const jaTarget = jaPool[2];
    const jaCombos = new Set<string>();
    for (const seed of [19, 61, 127, 251, 503]) {
      const dist = pickSmartLangDistractors(jaTarget, jaMicro[0].words, jaWords, 3, seed, false, jaPool, {
        lang: 'ja',
        allowUntaughtFallback: false,
      });
      expect(dist.length).toBe(3);
      jaCombos.add(dist.map((d) => d.id).sort().join('|'));
    }
    expect(jaCombos.size).toBeGreaterThanOrEqual(2);
  });
});
