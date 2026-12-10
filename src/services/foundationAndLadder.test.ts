import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { getFoundationCourse } from '../data/foundationCourse';
import { buildScaffoldedDuoSession, buildTopicMicroLessons } from './duoSessionGenerator';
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

  it('Tiếng Trung Chủ đề 1 mở đầu bằng từ chào hỏi thật (你好 · 谢谢 · 再见 · 早上好) rồi đi đúng bậc thang 1→2→3 chữ (Bug 150)', () => {
    const stage1Topics = curriculum.stages[0].topics;
    const t1Micro = buildTopicMicroLessons(1, stage1Topics, stage1Words, stage1Lessons);
    const t1Core = t1Micro.filter((m) => m.isCore);
    expect(t1Core.length).toBeGreaterThanOrEqual(6);

    // Bài 1 dạy đúng 5 từ chào hỏi cốt lõi của Chủ đề 1 "Chào hỏi" (cân bằng >=4 từ/bài sau 58a56d68)
    expect(t1Core[0].words.map((w) => w.hanzi)).toEqual(['你好', '谢谢', '不客气', '再见', '早上好']);

    // 3 bài tiếp theo 100% là chữ đơn 1 chữ (你 我 好 吗 | 很 是 不 他 | 您 人 请 见 们), có nhãn rõ nghĩa
    for (const ml of t1Core.slice(1, 4)) {
      expect(ml.words.every((w) => w.hanzi.length === 1), ml.labelVi).toBe(true);
    }
    expect(t1Core[1].words.map((w) => w.hanzi)).toEqual(['你', '我', '好', '吗']);
    expect(t1Core[2].words.map((w) => w.hanzi)).toEqual(['很', '是', '不', '他']);
    expect(t1Core[2].labelVi).toContain('Từ nối câu');

    // Các bài tiếp theo là từ ghép 2 chữ & cụm giao tiếp >= 2 chữ (không còn bài lẻ < 4 từ sau 58a56d68)
    const multiCharLessons = t1Core.slice(4);
    expect(multiCharLessons.length).toBeGreaterThanOrEqual(1);
    for (const ml of multiCharLessons) {
      expect(ml.words.length, ml.labelVi).toBeGreaterThanOrEqual(4);
      expect(ml.words.every((w) => w.hanzi.length >= 2), ml.labelVi).toBe(true);
    }
    const lastCore = t1Core[t1Core.length - 1];
    expect(lastCore.words.some((w) => w.hanzi.length >= 3), lastCore.labelVi).toBe(true);

    // Không còn 冰, 半 hay số đếm 一~十 trong Chủ đề 1
    const allT1Hanzi = new Set(t1Micro.flatMap((m) => m.words.map((w) => w.hanzi)));
    for (const misplaced of ['冰', '半', '一', '二', '三', '十']) {
      expect(allT1Hanzi.has(misplaced), `Từ "${misplaced}" không được nằm ở Chủ đề 1`).toBe(false);
    }

    // Số đếm 一~五 nằm ở ngay bài đầu Chủ đề 3 (Số đếm, tuổi & ngày tháng)
    const t3Micro = buildTopicMicroLessons(3, stage1Topics, stage1Words, stage1Lessons);
    expect(t3Micro[0].words.slice(0, 5).map((w) => w.hanzi)).toEqual(['一', '二', '三', '四', '五']);
  });

  it('Bài người mới (startingLevel=1) dạy đủ 100% từ trong bài (không cắt mất từ thứ 5) và có Ghép Lego từ chữ vừa học', () => {
    const t1Micro = buildTopicMicroLessons(1, curriculum.stages[0].topics, stage1Words, stage1Lessons);

    // Bài 4 (t1Micro[3]) có 5 chữ đơn (您, 人, 请, 见, 们) -> phải giới thiệu ĐỦ CẢ 5 chữ, không cắt còn 4!
    const qs4 = buildScaffoldedDuoSession({
      topicId: 1,
      stage: 1,
      lessonWords: t1Micro[3].words,
      stagePool: stage1Words,
      startingLevel: 1,
      lessonIndex: 4,
      seed: 42,
    });
    const introHanzi4 = qs4.filter((q) => q.kind === 'listen-meaning').map((q) => q.hanzi);
    expect(introHanzi4).toEqual(['您', '人', '请', '见', '们']);

    // Bài chữ đơn đầu tiên (t1Micro[1]: 你, 我, 好, 吗) có câu Ghép Lego từ chính 4 chữ vừa học (你好 & 你好吗)
    const qs2 = buildScaffoldedDuoSession({
      topicId: 1,
      stage: 1,
      lessonWords: t1Micro[1].words,
      stagePool: stage1Words,
      startingLevel: 1,
      lessonIndex: 2,
      seed: 42,
    });
    const legoAnswers = qs2.filter((q) => q.id.startsWith('duo-lego-')).map((q) => q.answer);
    expect(legoAnswers).toEqual(['你好', '你好吗']);
  });
});
