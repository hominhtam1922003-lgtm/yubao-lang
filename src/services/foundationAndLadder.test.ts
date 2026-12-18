import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { getFoundationCourse } from '../data/foundationCourse';
import { buildScaffoldedDuoSession, buildTopicMicroLessons } from './duoSessionGenerator';
import { validateStaircaseTopicOrder } from './staircaseCurriculumCompiler';
import {
  getFoundationGateState,
  markFoundationLessonDone,
  skipFoundationStage,
} from './foundationProgress';
import type { CurriculumMeta, LessonItem, WordItem } from '../types/curriculum';

const rootDir = process.cwd();
const curriculum: CurriculumMeta = JSON.parse(fs.readFileSync(path.join(rootDir, 'content/curriculum.json'), 'utf8'));
const stage1Words: WordItem[] = JSON.parse(fs.readFileSync(path.join(rootDir, 'content/stage-1/words.json'), 'utf8'));
const stage1Lessons: LessonItem[] = JSON.parse(fs.readFileSync(path.join(rootDir, 'content/stage-1/lessons.json'), 'utf8'));

function installMemoryStorage() {
  const map = new Map<string, string>();
  const store: Storage = {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(k: string) {
      return map.has(k) ? map.get(k)! : null;
    },
    key(i: number) {
      return Array.from(map.keys())[i] ?? null;
    },
    removeItem(k: string) {
      map.delete(k);
    },
    setItem(k: string, v: string) {
      map.set(k, String(v));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true, writable: true });
}

describe('Chặng 0 Nhập môn (ZH/JA/EN) & Bậc thang Tiếng Trung 1→2→3 chữ', () => {
  beforeEach(() => {
    installMemoryStorage();
  });

  it('Cả 3 ngôn ngữ (zh, ja, en) đều có đủ 4 bài Chặng 0 hợp lệ, đầy đủ slide giảng & bài ghép mảnh', () => {
    for (const lang of ['zh', 'ja', 'en'] as const) {
      const course = getFoundationCourse(lang);
      expect(course.lessons.length).toBe(4);
      let hasBuilder = false;
      for (let i = 0; i < course.lessons.length; i++) {
        const l = course.lessons[i];
        expect(l.lessonNum).toBe(i + 1);
        expect(l.slides.length).toBeGreaterThanOrEqual(1);
        expect(l.questions.length).toBeGreaterThanOrEqual(4);
        for (const q of l.questions) {
          if (q.kind === 'syllable-build') {
            hasBuilder = true;
            expect((q.buildTiles ?? []).length).toBeGreaterThanOrEqual(q.buildSlotsCount ?? 2);
          }
          if (q.kind === 'concept-pick' || q.kind === 'sound-listen') {
            expect((q.options ?? []).some((o) => o.value === q.answer), `${l.id}:${q.id}`).toBe(true);
          }
          if (q.kind === 'match-pairs') {
            expect((q.pairs ?? []).length).toBeGreaterThanOrEqual(4);
            expect(q.answer).toBe('ALL_MATCHED');
          }
        }
      }
      expect(hasBuilder, `${lang} thiếu bài ghép mảnh đánh vần`).toBe(true);
    }
  });

  it('Mở khóa tuần tự Chặng 0 cho người mới & mở ngay toàn bộ khi bấm "Tôi đã biết, bỏ qua"', () => {
    for (const lang of ['zh', 'ja', 'en'] as const) {
      installMemoryStorage();
      const g0 = getFoundationGateState(lang, 1, 0);
      expect(g0.mainPathUnlocked).toBe(false);
      expect(g0.isLessonUnlocked(1)).toBe(true);
      expect(g0.isLessonUnlocked(2)).toBe(false);
      expect(g0.nextLessonNum).toBe(1);

      markFoundationLessonDone(lang, 1);
      const g1 = getFoundationGateState(lang, 1, 0);
      expect(g1.isLessonUnlocked(2)).toBe(true);
      expect(g1.isLessonUnlocked(3)).toBe(false);
      expect(g1.mainPathUnlocked).toBe(false);

      // Bấm bỏ qua -> mở khóa toàn bộ Chặng 0 + Lộ trình chính ngay lập tức
      skipFoundationStage(lang);
      const gSkip = getFoundationGateState(lang, 1, 0);
      expect(gSkip.mainPathUnlocked).toBe(true);
      expect(gSkip.isLessonUnlocked(4)).toBe(true);
    }

    // Người chọn trình độ bậc >= 2 tự động mở khóa Lộ trình chính
    installMemoryStorage();
    expect(getFoundationGateState('zh', 2, 0).mainPathUnlocked).toBe(true);
  });

  it('Tiếng Trung Chủ đề 1 đi đúng bậc thang cứng 1 chữ → 2 chữ → 3 chữ tăng dần (0 trộn cụm 2-3 chữ lên Bài 1 & 0 đảo ngược chữ đơn sau từ ghép)', () => {
    const stage1Topics = curriculum.stages[0].topics;
    const t1Micro = buildTopicMicroLessons(1, stage1Topics, stage1Words, stage1Lessons);
    const t1CoreOne = t1Micro.filter((m) => m.groupKey === 'core');
    const t1Two = t1Micro.filter((m) => m.groupKey === 'dialogue');
    const t1Expand = t1Micro.filter((m) => m.groupKey === 'expand');
    expect(t1CoreOne.length).toBeGreaterThanOrEqual(3);
    expect(t1Two.length).toBeGreaterThanOrEqual(2);
    expect(t1Expand.length).toBeGreaterThanOrEqual(2);

    // 3 bài đầu tiên 100% là chữ đơn nền tảng (你 我 好 吗 | 很 是 不 他 | 您 人 请 见 们), và TOÀN BỘ Bậc 1 đều là 1 chữ
    expect(t1CoreOne[0].words.map((w) => w.hanzi)).toEqual(['你', '我', '好', '吗']);
    expect(t1CoreOne[1].words.map((w) => w.hanzi)).toEqual(['很', '是', '不', '他']);
    expect(t1CoreOne[2].words.map((w) => w.hanzi)).toEqual(['您', '人', '请', '见', '们']);
    for (const ml of t1CoreOne) {
      expect(ml.words.every((w) => w.hanzi.length === 1), ml.labelVi).toBe(true);
    }

    // Bậc 2 · Ghép từ 2 chữ 100% là từ 2 chữ (tuyệt đối không nhồi cụm 3 chữ vào Bậc 2!)
    for (const ml of t1Two) {
      expect(ml.words.every((w) => w.hanzi.length === 2), ml.labelVi).toBe(true);
    }

    // Tháp cứng: học XONG 100% chữ đơn 1 chữ (toàn bộ Bậc 1) rồi mới mở Bậc 2 (你好...)
    const firstTwoIdx = t1Micro.findIndex((m) => m.words.some((w) => w.hanzi.length >= 2));
    expect(firstTwoIdx).toBe(t1CoreOne.length);
    for (let i = 0; i < firstTwoIdx; i++) {
      expect(t1Micro[i].words.every((w) => w.hanzi.length === 1)).toBe(true);
    }
    for (let i = firstTwoIdx; i < t1Micro.length; i++) {
      expect(t1Micro[i].words.every((w) => w.hanzi.length >= 2)).toBe(true);
    }

    // Toàn bộ Chủ đề 1 thỏa 100% bất biến Tháp Cứng 1 → 2 → 3+ (0 đảo ngược chữ đơn sau từ ghép, 0 trộn độ dài trong cùng bài)
    expect(validateStaircaseTopicOrder(t1Micro)).toEqual([]);
    const lastLesson = t1Micro[t1Micro.length - 1];
    expect(lastLesson.words.every((w) => w.hanzi.length >= 3), lastLesson.labelVi).toBe(true);

    // Không còn 冰, 半 hay số đếm 一~十 trong Chủ đề 1
    const allT1Hanzi = new Set(t1Micro.flatMap((m) => m.words.map((w) => w.hanzi)));
    for (const misplaced of ['冰', '半', '一', '二', '三', '十']) {
      expect(allT1Hanzi.has(misplaced), `Từ "${misplaced}" không được nằm ở Chủ đề 1`).toBe(false);
    }

    // Số đếm 一~五 nằm ở ngay bài đầu Chủ đề 3 (Số đếm, tuổi & ngày tháng)
    const t3Micro = buildTopicMicroLessons(3, stage1Topics, stage1Words, stage1Lessons);
    expect(t3Micro[0].words.slice(0, 5).map((w) => w.hanzi)).toEqual(['一', '二', '三', '四', '五']);
  });

  it('Chặng 1 người mới dạy đủ 100% từ trong bài (không cắt từ thứ 5) và đẩy Xếp Hán tự / Mẫu câu sang Chặng 2+', () => {
    const t1Micro = buildTopicMicroLessons(1, curriculum.stages[0].topics, stage1Words, stage1Lessons);

    // Bài 3 (t1Micro[2]) có 5 chữ đơn (您, 人, 请, 见, 们) -> phải giới thiệu ĐỦ CẢ 5 chữ, không cắt còn 4!
    const qs3 = buildScaffoldedDuoSession({
      topicId: 1,
      stage: 1,
      lessonWords: t1Micro[2].words,
      stagePool: stage1Words,
      startingLevel: 1,
      lessonIndex: 3,
      seed: 42,
    });
    const introHanzi3 = qs3.filter((q) => q.kind === 'listen-meaning').map((q) => q.hanzi);
    expect(introHanzi3).toEqual(['您', '人', '请', '见', '们']);

    // Chặng 1 không nhồi bài xếp Hán tự (listen-tap / word-bank) hay mẫu câu ngữ pháp (cloze-blank)
    for (const q of qs3) {
      expect(['listen-tap', 'word-bank', 'cloze-blank', 'translate-zh-vi']).not.toContain(q.kind);
    }
  });
});
