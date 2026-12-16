import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildScaffoldedDuoSession, buildTopicMicroLessons } from './duoSessionGenerator';
import {
  getBandMicroUnit,
  getCumulativeTaughtBandContext,
  partitionWordsByTenBands,
  pickZeroLeakBandExample,
  type BandDictWord,
} from './tenBandCurriculumEngine';
import { buildBandQuestions } from '../screens/BandLessonScreen';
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
    expect(micros[idxDian].groupKey).toBe('core');
    expect(micros[idxHua].groupKey).toBe('core');
  });

  it('100% 32 Chủ đề ZH (Cơ bản) đi đơn điệu 1 chữ → 2 chữ → 3+ chữ và 0 chữ đơn bị đẩy xuống sau từ ghép cùng chủ đề', () => {
    const cur = readJson<CurriculumMeta>('content/curriculum.json');
    const violations: string[] = [];

    for (const st of cur.stages) {
      const words = readJson<WordItem[]>(`content/stage-${st.id}/words.json`);
      const lessons = readJson<LessonItem[]>(`content/stage-${st.id}/lessons.json`);
      for (const topic of st.topics) {
        const micros = buildTopicMicroLessons(topic.id, st.topics, words, lessons);
        let prevMaxLen = 0;
        for (const ml of micros) {
          const lens = ml.words.map((w) => Math.min(3, Math.max(1, w.hanzi.length)));
          const minL = Math.min(...lens);
          const maxL = Math.max(...lens);
          if (minL < prevMaxLen) {
            violations.push(`S${st.id}:T${topic.id}:L${ml.lessonIndex} minL=${minL} < prevMaxLen=${prevMaxLen}`);
          }
          if (ml.groupTitleVi === 'Bậc 2 · Ghép từ 2 chữ' && maxL > 2) {
            violations.push(`S${st.id}:T${topic.id}:L${ml.lessonIndex} leaked 3-char into Bậc 2`);
          }
          prevMaxLen = Math.max(prevMaxLen, maxL);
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
});
