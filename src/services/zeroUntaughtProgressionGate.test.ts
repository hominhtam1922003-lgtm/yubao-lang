import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildScaffoldedDuoSession, buildTopicMicroLessons } from './duoSessionGenerator';
import { buildMorphemeBreakdown, validateStaircaseTopicOrder } from './staircaseCurriculumCompiler';
import {
  getBandMicroUnit,
  getBandMicroUnitCount,
  getCumulativeTaughtBandContext,
  partitionWordsByTenBands,
  pickZeroLeakBandExample,
  type BandDictWord,
} from './tenBandCurriculumEngine';
import { buildBandQuestions } from '../screens/BandLessonScreen';
import { listPublicDomainChantsForLanguage, listSongsForLanguage } from '../data/songCatalog';
import type { CurriculumMeta, LessonItem, WordItem } from '../types/curriculum';

const ROOT = process.cwd();
const readJson = <T>(rel: string): T => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')) as T;
const extractCjk = (s: string | undefined): string[] => Array.from(String(s ?? '').replace(/[^\u4e00-\u9fff]/g, ''));

describe('Zero-Untaught Compositional Progression Gate (1 chữ → 2 chữ → 3+ chữ, 0 lọt chữ)', () => {
  it('Chặng 1 Chủ đề 2 dạy đủ cả 电 và 话 ở Bậc 1 (1 chữ) TRƯỚC khi ghép lên 电话 ở bài sau', () => {
    const cur = readJson<CurriculumMeta>('content/curriculum.json');
    const s1Words = readJson<WordItem[]>('content/stage-1/words.json');
    const s1Lessons = readJson<LessonItem[]>('content/stage-1/lessons.json');
    const micros = buildTopicMicroLessons(2, cur.stages[0].topics, s1Words, s1Lessons);

    const findLessonIdx = (hanzi: string) => micros.findIndex((m) => m.words.some((w) => w.hanzi === hanzi));
    const idxDian = findLessonIdx('电');
    const idxHua = findLessonIdx('话');
    const idxDianHua = findLessonIdx('电话');

    expect(idxDian).toBeGreaterThanOrEqual(0);
    expect(idxHua).toBeGreaterThanOrEqual(0);
    expect(idxDianHua).toBeGreaterThanOrEqual(0);
    expect(idxDian).toBeLessThan(idxDianHua);
    expect(idxHua).toBeLessThan(idxDianHua);
    expect(micros[idxDian].words.every((w) => w.hanzi.length === 1)).toBe(true);
    expect(micros[idxHua].words.every((w) => w.hanzi.length === 1)).toBe(true);
  });

  it('100% Chủ đề ZH (Cơ bản) thỏa Tháp Cứng 1 → 2 → 3+ (xong sạch 1 chữ mới lên 2 chữ → 3+ chữ, 0 trộn độ dài, 0 đảo ngược chữ gốc)', () => {
    const cur = readJson<CurriculumMeta>('content/curriculum.json');
    const violations: string[] = [];

    for (const st of cur.stages) {
      const words = readJson<WordItem[]>(`content/stage-${st.id}/words.json`);
      const lessons = readJson<LessonItem[]>(`content/stage-${st.id}/lessons.json`);
      for (const topic of st.topics) {
        const micros = buildTopicMicroLessons(topic.id, st.topics, words, lessons);
        for (const err of validateStaircaseTopicOrder(micros)) {
          violations.push(`S${st.id}:T${topic.id}: ${err}`);
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it('Track BCT & Nâng cao Chặng 2 Bài 1 không còn lọt chữ chưa dạy (有, 吗, 不, 是) từ bộ ghép Tier 3', () => {
    for (const track of ['bct', 'nang-cao'] as const) {
      const cur = readJson<CurriculumMeta>(`content/curriculum-${track}.json`);
      const s2Base = readJson<WordItem[]>('content/stage-2/words.json');
      const s2Track = readJson<WordItem[]>(`content/tracks/${track}/stage-2/words.json`);
      const s2Lessons = readJson<LessonItem[]>(`content/tracks/${track}/stage-2/lessons.json`);
      const merged = [...s2Track, ...s2Base.filter((w) => !s2Track.some((t) => t.id === w.id))];
      const st2 = cur.stages.find((s) => s.id === 2)!;
      const firstTopic = st2.topics[0];
      const micros = buildTopicMicroLessons(firstTopic.id, st2.topics, merged, s2Lessons);
      const l1 = micros[0];
      const taughtChars = new Set<string>(l1.words.flatMap((w) => extractCjk(w.hanzi)));

      const qs = buildScaffoldedDuoSession({
        topicId: firstTopic.id,
        stage: 2,
        lessonWords: l1.words,
        recapWords: [],
        fsrsDueWords: [],
        stagePool: merged,
        allowedPool: l1.words,
        lessonIndex: 1,
        startingLevel: 1,
        seed: 77,
      });

      const leaks: string[] = [];
      for (const q of qs) {
        for (const txt of [q.hanzi, q.sentenceHanzi, ...(q.bankTiles ?? []), ...(q.options ?? []).map((o) => o.label)]) {
          const unk = extractCjk(txt).filter((c) => !taughtChars.has(c));
          if (unk.length > 0) leaks.push(`${track}:${q.kind}:${txt}(unk=${unk.join(',')})`);
        }
      }
      expect(leaks).toEqual([]);
    }
  });

  it('Giáo trình 10 Bậc (6.331 từ) xếp topo 1→2→3→4+ chữ, 0 đáp án nhiễu tương lai, 0 chữ lạ trong cloze & ví dụ', () => {
    const dict = readJson<{ words: BandDictWord[] }>('public/data/zh-dictionary.json');
    const buckets = partitionWordsByTenBands(dict.words);

    for (let b = 1; b <= 10; b++) {
      const pool = buckets.get(b) ?? [];
      expect(pool.length).toBeGreaterThan(0);
      let prevTier = 1;
      for (const w of pool) {
        const tier = Math.min(4, Math.max(1, extractCjk(w.h).length || w.h.length));
        expect(tier, `Band ${b} word ${w.h}`).toBeGreaterThanOrEqual(prevTier);
        prevTier = tier;
      }

      const u1 = getBandMicroUnit(dict.words, b, 1)!;
      const { taughtWords, taughtChars } = getCumulativeTaughtBandContext(dict.words, b, 1);
      const taughtHanzi = new Set(taughtWords.map((w) => w.h.trim()));
      const taughtVi = new Set(taughtWords.map((w) => w.v.trim()));
      const qs = buildBandQuestions(u1.words, taughtWords, taughtChars);

      for (const w of u1.words) {
        const safeEx = pickZeroLeakBandExample(w, taughtChars);
        if (safeEx) {
          expect(extractCjk(safeEx.h).every((c) => taughtChars.has(c))).toBe(true);
        }
      }
      for (const q of qs) {
        if (q.kind === 'cloze') {
          expect(extractCjk(q.promptMain).every((c) => taughtChars.has(c)), `B${b}:U1 cloze ${q.promptMain}`).toBe(true);
        }
        for (const opt of q.options) {
          if (q.kind === 'hanzi-to-vi') expect(taughtVi.has(opt)).toBe(true);
          else expect(taughtHanzi.has(opt)).toBe(true);
        }
      }
    }
  });

  it('Bóc tách hình vị (buildMorphemeBreakdown) giải mã rõ chữ phụ thuộc Loại B (老师, 咖啡, 谢谢) & Band 1 cloze composer phục hồi >50% câu 0 lọt chữ', () => {
    const lookup = new Map<string, { pinyin?: string; meaningVi?: string; hanViet?: string }>([
      ['老', { pinyin: 'lǎo', meaningVi: 'già; kính trọng', hanViet: 'LÃO' }],
    ]);
    const chips = buildMorphemeBreakdown('老师', lookup, new Set(['老']), '老 (kính trọng) + 师 (thầy)');
    expect(chips).toHaveLength(2);
    expect(chips[0].char).toBe('老');
    expect(chips[0].isTaughtSingle).toBe(true);
    expect(chips[1].char).toBe('师');
    expect(chips[1].meaningVi).toContain('thầy');

    const dict = readJson<{ words: BandDictWord[] }>('public/data/zh-dictionary.json');
    const totalB1Units = getBandMicroUnitCount(dict.words, 1);
    let twoCharUnitsChecked = 0;
    let unitsWithCloze = 0;
    for (let u = 1; u <= totalB1Units; u++) {
      const unit = getBandMicroUnit(dict.words, 1, u);
      if (!unit) break;
      const tiers = new Set(unit.words.map((w) => Math.min(4, Math.max(1, extractCjk(w.h).length || w.h.length))));
      // Mọi bài 10 Bậc phải thuần 1 tầng độ dài (không trộn 1 chữ với 2 chữ ở bài ranh giới)
      expect(tiers.size, `B1:U${u} mixed tiers`).toBe(1);
      const isSingle = tiers.has(1);
      if (isSingle && u <= 5) {
        const { taughtWords, taughtChars } = getCumulativeTaughtBandContext(dict.words, 1, u);
        const qs = buildBandQuestions(unit.words, taughtWords, taughtChars);
        expect(qs.filter((q) => q.kind === 'cloze'), `B1:U${u} 1-char unit must not inject multi-char cloze`).toHaveLength(0);
      }
      if (!isSingle && twoCharUnitsChecked < 20) {
        twoCharUnitsChecked += 1;
        const { taughtWords, taughtChars } = getCumulativeTaughtBandContext(dict.words, 1, u);
        const qs = buildBandQuestions(unit.words, taughtWords, taughtChars);
        const clozes = qs.filter((q) => q.kind === 'cloze');
        if (clozes.length > 0) unitsWithCloze += 1;
        for (const c of clozes) {
          expect(extractCjk(c.promptMain).every((ch) => taughtChars.has(ch)), `B1:U${u} ${c.promptMain}`).toBe(true);
        }
      }
    }
    expect(twoCharUnitsChecked).toBeGreaterThanOrEqual(10);
    expect(unitsWithCloze / Math.max(1, twoCharUnitsChecked)).toBeGreaterThanOrEqual(0.5);
  });

  it('SingLab tiếng Trung có >= 50 bài hát hợp lệ với mốc thời gian tăng dần & đầy đủ Pinyin', () => {
    const zhSongs = [...listSongsForLanguage('zh', 'adult'), ...listPublicDomainChantsForLanguage('zh', 'adult')];
    expect(zhSongs.length).toBeGreaterThanOrEqual(50);
    const seenIds = new Set<string>();
    for (const s of zhSongs) {
      expect(seenIds.has(s.id), `Duplicate song id ${s.id}`).toBe(false);
      seenIds.add(s.id);
      expect(s.lines.length).toBeGreaterThanOrEqual(4);
      let prevStart = -1;
      for (const l of s.lines) {
        expect(l.endSec).toBeGreaterThan(l.startSec);
        expect(l.startSec).toBeGreaterThanOrEqual(prevStart);
        prevStart = l.startSec;
        expect(l.tokens.length).toBeGreaterThan(0);
        expect(l.tokens.every((t) => t.phonetic.trim().length > 0), `${s.id}:${l.id}`).toBe(true);
      }
    }
  });
});
