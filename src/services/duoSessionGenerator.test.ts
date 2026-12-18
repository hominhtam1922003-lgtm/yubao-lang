import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { RadicalsBundle } from './contentLoader';
import {
  buildComponentSession,
  buildHeartRecoverySession,
  buildScaffoldedDuoSession,
  buildSmartMistakeCoach,
  buildTopicMicroLessons,
  detectAllTones,
  detectToneSandhiTip,
  gradeChineseInput,
  gradeVietnameseInput,
  shouldShowPinyinForStage,
} from './duoSessionGenerator';
import { analyzeHanziVietnamese, buildRadicalAssemblyChallenge } from './hanziEngine';
import { mergeDuoCloudSnapshots } from './mistakeBank';
import { toSimplifiedHanzi, toTraditionalHanzi } from '../utils/hanziScript';
import type { CurriculumMeta, LessonItem, WordItem } from '../types/curriculum';

const rootDir = process.cwd();
const curriculum: CurriculumMeta = JSON.parse(fs.readFileSync(path.join(rootDir, 'content/curriculum.json'), 'utf8'));
const stage1Words: WordItem[] = JSON.parse(fs.readFileSync(path.join(rootDir, 'content/stage-1/words.json'), 'utf8'));
const stage1Lessons: LessonItem[] = JSON.parse(fs.readFileSync(path.join(rootDir, 'content/stage-1/lessons.json'), 'utf8'));
const radicalsBundle: RadicalsBundle = JSON.parse(fs.readFileSync(path.join(rootDir, 'content/radicals.json'), 'utf8'));

describe('duoSessionGenerator & hanziEngine — Hệ thống học tiếng Trung chuẩn Duolingo', () => {
  it('phủ 100% 395 từ Chặng 1 vào các bài học nhỏ của 8 Chủ đề (không bỏ sót từ mồ côi)', () => {
    const stage1Topics = curriculum.stages[0].topics;
    const coveredIds = new Set<string>();
    for (const t of stage1Topics) {
      const micro = buildTopicMicroLessons(t.id, stage1Topics, stage1Words, stage1Lessons);
      expect(micro.length).toBeGreaterThanOrEqual(2);
      for (const ml of micro) {
        const isPureThreePlusTail = ml.words.every((w) => w.hanzi.length >= 3);
        expect(ml.words.length).toBeGreaterThanOrEqual(isPureThreePlusTail ? 2 : 4);
        expect(ml.words.length).toBeLessThanOrEqual(8);
        for (const w of ml.words) coveredIds.add(w.id);
      }
    }
    expect(coveredIds.size).toBe(stage1Words.length);
  });

  it('nhận diện đủ 5 thanh (gồm thanh nhẹ) và 3 quy tắc biến điệu (3+3, 不, 一)', () => {
    expect(detectAllTones('nǐ hǎo')).toEqual([3, 3]);
    expect(detectAllTones('mā ma')).toEqual([1, 5]);
    expect(detectToneSandhiTip('你好', 'nǐ hǎo')).toContain('thanh 2');
    expect(detectToneSandhiTip('不是', 'bù shì')).toContain('bú');
    expect(detectToneSandhiTip('一个', 'yī gè')).toContain('yí');
    expect(detectToneSandhiTip('一天', 'yī tiān')).toContain('yì');
  });

  it('chấm gõ bàn phím linh hoạt (đồng nghĩa Việt, dung sai 1 lỗi gõ, chấp nhận Pinyin cho câu Trung)', () => {
    expect(gradeVietnameseInput('Mình là Yubao.', 'Tôi là Yubao!').ok).toBe(true);
    const typo = gradeVietnameseInput('Xin chao ban', 'Xin chào bạn');
    expect(typo.ok).toBe(false); // quá 1 dấu khác biệt
    const nearTypo = gradeVietnameseInput('Cảm ơn ban', 'Cảm ơn bạn');
    expect(nearTypo.ok).toBe(true);
    expect(nearTypo.typoNotice).toBeTruthy();

    expect(gradeChineseInput('我爱中国', '我爱中国', 'wǒ ài Zhōng guó').ok).toBe(true);
    // YL-007: gõ Pinyin đủ thanh đúng -> đạt; thiếu dấu thanh hoặc sai thanh -> SAI (toneError)
    expect(gradeChineseInput('wo3 ai4 zhong1 guo2', '我爱中国', 'wǒ ài Zhōng guó').ok).toBe(true);
    const missingTone = gradeChineseInput('wo ai zhongguo', '我爱中国', 'wǒ ài Zhōng guó');
    expect(missingTone.ok).toBe(false);
    expect(missingTone.toneError).toBe(true);
    expect(missingTone.diagCode).toMatch(/^zh\.write\.tone\./);
    expect(gradeChineseInput('ni hao', '我爱中国', 'wǒ ài Zhōng guó').ok).toBe(false);
  });

  it('Smart Mistake Coach bắt đúng bẫy ngữ pháp ngược Việt→Trung & áp dụng Pinyin Fading', () => {
    const trapDe = buildSmartMistakeCoach({ kind: 'word-bank', userAnswer: '朋友的我', targetHanzi: '我的朋友' });
    expect(trapDe).toContain('的');
    const trapShi = buildSmartMistakeCoach({ kind: 'word-bank', userAnswer: '他是很高', targetHanzi: '他很高' });
    expect(trapShi).toContain('很');

    expect(shouldShowPinyinForStage(1, 'all', false)).toBe(true);
    expect(shouldShowPinyinForStage(3, 'all', false)).toBe(false);
    expect(shouldShowPinyinForStage(1, 'all', true)).toBe(false);
  });

  it('sinh phiên học Micro-Scaffolding đầy đủ dạng nghe thuần, cặp thanh điệu, chiết tự, viết nét & nói', () => {
    const micro = buildTopicMicroLessons(1, curriculum.stages[0].topics, stage1Words, stage1Lessons);
    const qs = buildScaffoldedDuoSession({
      topicId: 1,
      stage: 1,
      lessonWords: micro[0].words,
      recapWords: stage1Words.slice(20, 25),
      stagePool: stage1Words,
      radicalsBundle,
      seed: 123,
    });
    const kinds = new Set(qs.map((q) => q.kind));
    expect(qs.length).toBeGreaterThanOrEqual(8);
    expect(kinds.has('listen-meaning')).toBe(true);
    expect(kinds.has('listen-hanzi')).toBe(true);
    expect(kinds.has('match-pairs')).toBe(true);
    expect(kinds.has('quick-speak')).toBe(true);
    expect(kinds.has('stroke-mini')).toBe(true);

    const pureListenS1 = qs.find((q) => q.kind === 'listen-hanzi');
    expect(pureListenS1?.hidePinyinBeforeAnswer).toBe(false);

    // Chặng 2+ bật chế độ nghe thuần ẩn Pinyin trước khi trả lời
    const qsStage2 = buildScaffoldedDuoSession({
      topicId: 9,
      stage: 2,
      lessonWords: micro[0].words,
      recapWords: stage1Words.slice(20, 25),
      stagePool: stage1Words,
      radicalsBundle,
      seed: 123,
    });
    const pureListen = qsStage2.find((q) => q.kind === 'listen-hanzi');
    expect(pureListen?.hidePinyinBeforeAnswer).toBe(true);

    const healQs = buildHeartRecoverySession([], stage1Words);
    expect(healQs.length).toBe(5);
  });

  it('chiết tự Hán tự & ghép bộ thủ trả 100% tiếng Việt (không lọt hint tiếng Anh)', () => {
    const wordMap = new Map(stage1Words.map((w) => [w.hanzi, w]));
    const ma = analyzeHanziVietnamese('妈', radicalsBundle, wordMap);
    expect(ma.radical).toBe('女');
    expect(ma.typeVi).toBe('Hình thanh');
    expect(ma.explainVi).toContain('女');
    expect(ma.explainVi).not.toMatch(/\bRepresents\b|\bgentleman\b|\bmother\b/i);

    const challenge = buildRadicalAssemblyChallenge(stage1Words.slice(0, 40), radicalsBundle, 42);
    expect(challenge).not.toBeNull();
    expect(challenge!.distractorRadicals.length).toBe(3);
  });

  it('gộp snapshot Duo đa thiết bị không mất bài nhỏ, Huyền Thoại, Hán tự hay XP Boost', () => {
    const merged = mergeDuoCloudSnapshots(
      {
        completedUnitIds: [1, 2],
        completedNodeKeys: ['co-ban:t1:l1'],
        legendaryUnitKeys: ['co-ban:t1'],
        masteredHanzi: ['你', '好'],
        completedRadicals: ['亻'],
        claimedChests: ['co-ban:t1:chest'],
        xpBoostUntil: '2026-12-06T12:00:00.000Z',
      },
      {
        completedUnitIds: [2, 3],
        completedNodeKeys: ['co-ban:t1:l2'],
        legendaryUnitKeys: ['co-ban:t2'],
        masteredHanzi: ['好', '谢'],
        completedRadicals: ['氵'],
        claimedChests: ['co-ban:t2:chest'],
        xpBoostUntil: '2026-12-06T13:00:00.000Z',
      },
    );
    expect(merged.completedUnitIds).toEqual([1, 2, 3]);
    expect(merged.completedNodeKeys).toEqual(['co-ban:t1:l1', 'co-ban:t1:l2']);
    expect(merged.legendaryUnitKeys).toEqual(['co-ban:t1', 'co-ban:t2']);
    expect(merged.masteredHanzi).toEqual(['你', '好', '谢']);
    expect(merged.xpBoostUntil).toBe('2026-12-06T13:00:00.000Z');
  });

  it('100% 1.315 từ trên 4 Chặng đã có topicId ngữ nghĩa hợp lệ + chấm dịch đảo trạng ngữ, Phồn thể & Pinyin số thanh', () => {
    let totalTagged = 0;
    for (let st = 1; st <= 4; st++) {
      const ws: WordItem[] = JSON.parse(fs.readFileSync(path.join(rootDir, `content/stage-${st}/words.json`), 'utf8'));
      for (const w of ws) {
        expect(typeof w.topicId, w.id).toBe('number');
        expect(w.topicId!).toBeGreaterThanOrEqual(1);
        expect(w.topicId!).toBeLessThanOrEqual(28);
        totalTagged += 1;
      }
    }
    expect(totalTagged).toBe(1315);

    // Đảo trạng ngữ tiếng Việt + tiểu từ + đồng nghĩa
    expect(gradeVietnameseInput('Tôi đi học hôm nay nhé', 'Hôm nay mình đi học').ok).toBe(true);
    expect(gradeVietnameseInput('Cám ơn bạn nhiều lắm ạ', 'Cảm ơn cậu nhiều rất').ok).toBe(true);

    // Giản thể <-> Phồn thể + Pinyin số thanh
    expect(toTraditionalHanzi('请问，我学习汉语！')).toBe('請問，我學習漢語！');
    expect(toSimplifiedHanzi('請問，我學習漢語！')).toBe('请问，我学习汉语！');
    expect(gradeChineseInput('我愛中國', '我爱中国', 'wǒ ài Zhōng guó').ok).toBe(true);
    expect(gradeChineseInput('wo3 ai4 zhong1 guo2', '我爱中国', 'wǒ ài Zhōng guó').ok).toBe(true);
  });

  it('kích hoạt mẫu câu ngữ pháp `patterns` và sinh phiên Cấu tạo Hán tự (Component Session)', () => {
    const t1Lessons = stage1Lessons.filter((l) => l.topicId === 1);
    const t1Patterns = t1Lessons.flatMap((l) => l.patterns ?? []);
    expect(t1Patterns.length).toBeGreaterThan(0);

    const micro = buildTopicMicroLessons(1, curriculum.stages[0].topics, stage1Words, stage1Lessons);
    const qs = buildScaffoldedDuoSession({
      topicId: 9,
      stage: 2,
      lessonWords: micro[0].words,
      stagePool: stage1Words,
      patterns: t1Patterns,
      radicalsBundle,
      seed: 99,
    });
    expect(qs.some((q) => q.id.startsWith('duo-pat-'))).toBe(true);

    const compQs = buildComponentSession({
      topicId: 1,
      topicWords: micro.flatMap((m) => m.words),
      stagePool: stage1Words,
      radicalsBundle,
      seed: 77,
    });
    const compKinds = new Set(compQs.map((q) => q.kind));
    expect(compQs.length).toBeGreaterThanOrEqual(5);
    expect(compKinds.has('radical-build')).toBe(true);
    expect(compKinds.has('listen-hanzi')).toBe(true);
    expect(compKinds.has('stroke-mini')).toBe(true);
  });
});
