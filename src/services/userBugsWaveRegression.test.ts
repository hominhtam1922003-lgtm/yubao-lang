import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { buildScaffoldedDuoSession, buildTopicMicroLessons, buildVariedMistakeSession } from './duoSessionGenerator';
import { isValidZhVocabMistake, sortAndCapZhMistakes } from './mistakeBank';
import { listSongsForLanguage } from '../data/songCatalog';
import type { LessonItem, WordItem } from '../types/curriculum';

const ROOT = process.cwd();
const stage1Words = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/stage-1/words.json'), 'utf8')) as WordItem[];
const stage1Lessons = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/stage-1/lessons.json'), 'utf8')) as LessonItem[];

describe('User UAT Regression — 4 Bugs (Chặng 1 Bài 1 leakage, Phòng Sửa Lỗi audio/fake note, Hot TikTok Songs)', () => {
  it('1. Chặng 1 Chủ đề 1 Bài 1 không bao giờ lọt mẫu câu/từ chưa học (没关系 / 对不起 từ Bài 6)', () => {
    const t1Lessons = stage1Lessons.filter((l) => l.topicId === 1);
    const t1Patterns = t1Lessons.flatMap((l) => l.patterns ?? []);
    const t1Grammar = t1Lessons.find((l) => l.grammarSpotlight)?.grammarSpotlight;
    const micro = buildTopicMicroLessons(1, [{ id: 1 }], stage1Words, stage1Lessons);
    const l1Words = micro[0]?.words ?? [];
    expect(l1Words.some((w) => w.hanzi === '没关系' || w.hanzi === '对不起')).toBe(false);

    for (const seed of [1, 7, 42, 97, 333, 999]) {
      const qs = buildScaffoldedDuoSession({
        topicId: 1,
        stage: 1,
        lessonWords: l1Words,
        recapWords: [],
        fsrsDueWords: [],
        stagePool: stage1Words,
        allowedPool: l1Words,
        grammar: t1Grammar,
        patterns: t1Patterns,
        startingLevel: 2, // kể cả khi không ở gentle beginner, mẫu câu p-t1-3 (对不起/没关系) vẫn tuyệt đối bị chặn!
        lessonIndex: 1,
        seed,
      });
      for (const q of qs) {
        const blob = `${q.hanzi ?? ''} ${q.sentenceHanzi ?? ''} ${q.answer ?? ''} ${(q.options ?? []).map((o) => o.label).join(' ')}`;
        expect(blob, `Leaked 没关系/对不起 in seed=${seed} q=${q.id}`).not.toContain('没关系');
        expect(blob, `Leaked 对不起 in seed=${seed} q=${q.id}`).not.toContain('对不起');
      }
    }
  });

  it('2. Phòng Sửa Lỗi chặn triệt để ghi chú AI giả ("Phát âm / Thanh điệu") và tự vá audio từ kho từ vựng thật', () => {
    const fakeAiNote = {
      id: 'live-zh-phatamthanhdieu',
      topicId: 1,
      stage: 1,
      hanzi: 'Phát âm / Thanh điệu',
      pinyin: '',
      meaningVi: 'Ghi chú sửa phát âm từ Yubao',
      misses: 3,
      streakCorrect: 0,
      updatedAt: '2026-12-14T10:00:00Z',
    };
    const realWordNoAudio = {
      id: 'w-013',
      topicId: 1,
      stage: 1,
      hanzi: '我们',
      pinyin: 'wǒ men',
      meaningVi: 'chúng tôi, chúng mình',
      misses: 2,
      streakCorrect: 0,
      updatedAt: '2026-12-14T10:01:00Z',
    };
    expect(isValidZhVocabMistake(fakeAiNote)).toBe(false);
    expect(isValidZhVocabMistake(realWordNoAudio)).toBe(true);

    const cleaned = sortAndCapZhMistakes([fakeAiNote, realWordNoAudio]);
    expect(cleaned).toHaveLength(1);
    expect(cleaned[0].hanzi).toBe('我们');

    const qs = buildVariedMistakeSession([fakeAiNote, realWordNoAudio], stage1Words, stage1Words.slice(0, 20), 42);
    expect(qs.length).toBeGreaterThan(0);
    for (const q of qs) {
      expect(q.hanzi).not.toContain('Phát âm');
      if (q.kind === 'listen-meaning' || q.kind === 'listen-hanzi') {
        expect(q.audio, `Mistake question ${q.id} must resolve audio from vocab pool`).toBeTruthy();
      }
    }
  });

  it('3. Học qua Nhạc ZH có đủ 39 bài và đưa siêu hit TikTok/Douyin 2024–2026 lên đầu danh sách trước nhạc cổ', () => {
    const zhSongs = listSongsForLanguage('zh', 'adult');
    expect(zhSongs.length).toBeGreaterThanOrEqual(39);
    const top10Ids = zhSongs.slice(0, 10).map((s) => s.id);
    expect(top10Ids).toContain('zh-tiao-lou-ji');
    expect(top10Ids).toContain('zh-da-zhan-hong-tu');
    expect(top10Ids).toContain('zh-jia-na-li-hun');
    expect(top10Ids).toContain('zh-xuan-ni');
    const moonIdx = zhSongs.findIndex((s) => s.id === 'zh-yue-liang');
    const tiaoIdx = zhSongs.findIndex((s) => s.id === 'zh-tiao-lou-ji');
    expect(tiaoIdx).toBeLessThan(moonIdx);
  });
});
