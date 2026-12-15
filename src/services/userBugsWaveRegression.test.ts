import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { buildScaffoldedDuoSession, buildTopicMicroLessons, buildVariedMistakeSession } from './duoSessionGenerator';
import { buildLangLessonSession, buildLangMicroLessons } from './langCourseEngine';
import { ENGLISH_COURSE } from '../data/lang/englishCourse';
import { JAPANESE_COURSE } from '../data/lang/japaneseCourse';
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

  it('4. Khóa cứng lũy tiến 3 ngôn ngữ (ZH / EN / JA): 0 chữ Hán chưa học lọt vào ghép chữ ZH (kể cả 了 ở CĐ 3-4) & LangLessonScreen chặn từ bước/unit tương lai', () => {
    const cur = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/curriculum.json'), 'utf8')) as {
      stages: Array<{ id: number; topics: Array<{ id: number }> }>;
    };
    const taughtZh: WordItem[] = [];
    const taughtZhChars = new Set<string>();
    const zhLeaks: string[] = [];

    for (const st of cur.stages) {
      const words = JSON.parse(fs.readFileSync(path.join(ROOT, `content/stage-${st.id}/words.json`), 'utf8')) as WordItem[];
      const lessons = JSON.parse(fs.readFileSync(path.join(ROOT, `content/stage-${st.id}/lessons.json`), 'utf8')) as LessonItem[];
      for (const topic of st.topics) {
        const micros = buildTopicMicroLessons(topic.id, st.topics, words, lessons);
        const lessonObj = lessons.find((l) => l.topicId === topic.id);
        for (const ml of micros) {
          for (const w of ml.words) {
            taughtZh.push(w);
            for (const ch of Array.from(w.hanzi.replace(/[^\u4e00-\u9fff]/g, ''))) taughtZhChars.add(ch);
          }
          const qs = buildScaffoldedDuoSession({
            lessonWords: ml.words,
            stagePool: words,
            allowedPool: [...taughtZh],
            patterns: lessonObj?.patterns ?? [],
            grammar: lessonObj?.grammarSpotlight,
            stage: st.id,
            topicId: topic.id,
            lessonIndex: ml.lessonIndex,
            startingLevel: 1,
            seed: topic.id * 97 + ml.lessonIndex * 31,
          });
          for (const q of qs) {
            if ((q.kind === 'word-bank' || q.kind === 'listen-tap') && q.sentenceHanzi && q.answer) {
              expect(q.answer.replace(/[^\u4e00-\u9fff0-9]/g, '')).toBe(q.sentenceHanzi.replace(/[^\u4e00-\u9fff0-9]/g, ''));
            }
            const checkTexts: string[] = [];
            if (q.sentenceHanzi) checkTexts.push(q.sentenceHanzi);
            if (q.hanzi && q.kind !== 'tone-identify' && q.kind !== 'tone-pair') checkTexts.push(q.hanzi);
            if (q.bankTiles && q.kind !== 'translate-zh-vi') checkTexts.push(...q.bankTiles);
            if (q.options && (q.kind === 'cloze-blank' || q.kind === 'listen-hanzi' || q.kind === 'meaning-to-hanzi')) {
              checkTexts.push(...q.options.map((o) => o.label));
            }
            for (const txt of checkTexts) {
              const unk = Array.from(txt.replace(/[^\u4e00-\u9fff]/g, '')).filter((c) => !taughtZhChars.has(c));
              if (unk.length > 0) {
                zhLeaks.push(`s${st.id}:t${topic.id}:l${ml.lessonIndex}:${q.id}:${txt}(unk=${unk.join(',')})`);
              }
            }
          }
        }
      }
    }
    expect(zhLeaks).toEqual([]);

    // EN & JA: LangLessonScreen bắt buộc chặn từ của bước tương lai trong cùng unit & unit tương lai khi mode='unit'
    const langLessonSrc = fs.readFileSync(path.join(ROOT, 'src/screens/LangLessonScreen.ts'), 'utf8');
    expect(langLessonSrc).toContain('futureUnitWordIds');
    expect(langLessonSrc).toContain('taughtIds.delete(fid)');
    expect(langLessonSrc).toContain('w.unitId <= filteredUnit.id');
  });

  it('5. Cả 3 ngôn ngữ (ZH / EN / JA) ở mọi trình độ: 100% từ trong Ghép cặp củng cố (match-pairs) PHẢI đã được dạy ở các câu Từ mới đứng TRƯỚC nó', () => {
    // ZH Topic 1 Lesson 1 với startingLevel = 2 (từng chỉ dạy 2 từ 你好/早上好 rồi nhảy ngay sang Ghép cặp chứa 谢谢/不客气/再见!)
    const micro = buildTopicMicroLessons(1, [{ id: 1 }], stage1Words, stage1Lessons);
    const l1Words = micro[0]?.words ?? [];
    for (const startingLevel of [1, 2, 3]) {
      const qs = buildScaffoldedDuoSession({
        topicId: 1,
        stage: 1,
        lessonWords: l1Words,
        recapWords: [],
        fsrsDueWords: [],
        stagePool: stage1Words,
        allowedPool: l1Words,
        startingLevel,
        lessonIndex: 1,
        seed: 42,
      });
      const mpIdx = qs.findIndex((q) => q.kind === 'match-pairs');
      expect(mpIdx).toBeGreaterThanOrEqual(l1Words.length);
      const introducedBeforeMp = new Set(
        qs
          .slice(0, mpIdx)
          .map((q) => q.sourceWord?.id)
          .filter((id): id is string => Boolean(id)),
      );
      for (const pair of qs[mpIdx].pairs ?? []) {
        expect(introducedBeforeMp.has(pair.id), `ZH match-pairs leaked unintroduced word ${pair.hanzi} at startingLevel=${startingLevel}`).toBe(true);
      }
    }

    // EN & JA Unit 1 Step 1 với startingLevel = 1, 2, 3
    for (const [lang, course] of [
      ['en', ENGLISH_COURSE],
      ['ja', JAPANESE_COURSE],
    ] as const) {
      const unit = course.units[0];
      const extraRaw = JSON.parse(fs.readFileSync(path.join(ROOT, `content/${lang}/stage-1/words.json`), 'utf8'));
      const extra = Array.isArray(extraRaw) ? extraRaw : extraRaw.words || [];
      const micros = buildLangMicroLessons(unit, extra, lang);
      const step1Words = micros[0]?.words ?? unit.words.slice(0, 5);
      for (const startingLevel of [1, 2, 3]) {
        const qs = buildLangLessonSession({
          lang,
          unit,
          stepIndex: 1,
          allCourseWords: [...unit.words, ...extra],
          extraStageWords: extra,
          allowedPool: step1Words,
          startingLevel,
          seed: 42,
        });
        const mpIdx = qs.findIndex((q) => q.kind === 'match-pairs');
        expect(mpIdx).toBeGreaterThanOrEqual(Math.min(step1Words.length, 6));
        const introducedBeforeMp = new Set(
          qs
            .slice(0, mpIdx)
            .map((q) => q.sourceWord?.id)
            .filter((id): id is string => Boolean(id)),
        );
        for (const pair of qs[mpIdx].pairs ?? []) {
          expect(introducedBeforeMp.has(pair.id), `${lang.toUpperCase()} match-pairs leaked unintroduced word ${pair.target} at startingLevel=${startingLevel}`).toBe(true);
        }
      }
    }
  });

  it('6. Bóc thanh điệu từng âm tiết (SentenceToneBreakdown) & audioPlayer gắn ?v= R2 CDN, tự nạp zh/manifest, diệt treo ASR 96% & Từ điển >= 6.000 từ', () => {
    const stbSrc = fs.readFileSync(path.join(ROOT, 'src/components/SentenceToneBreakdown.ts'), 'utf8');
    expect(stbSrc).toContain("from '../config/audioCdn'");
    expect(stbSrc).toContain('getAudioCdnOrigin()');
    expect(stbSrc).toContain('AUDIO_ASSET_VER');
    expect(stbSrc).toContain("resolvePackagedAudioPath('zh'");
    const apSrc = fs.readFileSync(path.join(ROOT, 'src/services/audioPlayer.ts'), 'utf8');
    expect(apSrc).toContain('AUDIO_ASSET_VER');
    const asrSrc = fs.readFileSync(path.join(ROOT, 'src/services/localAsrEngine.ts'), 'utf8');
    expect(asrSrc).toContain('VOSK_CREATE_MODEL_TIMEOUT_MS');
    expect(asrSrc).toContain('isLocalAsrRuntimeReady');
    const duoSrc = fs.readFileSync(path.join(ROOT, 'src/screens/DuoLessonScreen.ts'), 'utf8');
    expect(duoSrc).toContain("preloadLocalAsrModel('zh', 'vosk-grammar')");
    expect(duoSrc).toContain('feedback && q.sentenceVi');
    const dict = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/zh-dictionary.json'), 'utf8'));
    expect(dict.words.length).toBeGreaterThanOrEqual(6000);
    expect(Object.keys(dict.chars).length).toBeGreaterThanOrEqual(10000);
  });
});
