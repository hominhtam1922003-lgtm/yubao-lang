import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { LangVocabItem } from '../data/lang/langTypes';
import {
  ENGLISH_CORE_TENSES,
  ENGLISH_FUTURE_STRUCTURES,
  ENGLISH_IPA_GROUPS,
  ENGLISH_IRREGULAR_VERBS,
} from '../data/lang/englishIpaData';
import {
  HIRAGANA_46,
  JAPANESE_KANJI_CARDS,
  JAPANESE_VERB_CONJUGATIONS,
  KATAKANA_46,
} from '../data/lang/japaneseKanaData';
import {
  buildLangHeartRecoverySession,
  buildLangLessonSession,
  buildLangMicroLessons,
  buildLangMistakeCoach,
  buildLangPlacementSession,
  gradeLangTargetAnswer,
  groupLangMicroLessons,
  loadLangCourse,
  mergeUnitWords,
} from './langCourseEngine';
import { buildWeeklyLeagueStandings } from '../screens/LeaderboardScreen';
import {
  AI_SCENARIOS,
  explainUserAnswerLocal,
  generateAiRoleplayTurn,
} from './aiTutorService';
import { inferSpeakerRole } from './langSpeech';
import { evaluatePronunciation } from './pronunciationCoach';
import { calculateYubaoScoreFromMetrics } from './yubaoScore';
import {
  buildSevenDayStreakCalendar,
  computePlacedStageFromScores,
  getDailyAcademyQuests,
  mergeMultiLangCloudSnapshots,
} from './langProgressStore';

function readStageJsonWords(lang: 'en' | 'ja', stage: 1 | 2 | 3 | 4): LangVocabItem[] {
  const filePath = path.resolve(process.cwd(), 'content', lang, `stage-${stage}`, 'words.json');
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as LangVocabItem[] | { words: LangVocabItem[] };
  return Array.isArray(raw) ? raw : raw.words;
}

describe('langCourseEngine — Trường Anh (A1–B2), Trường Nhật (N5–N3), Kho 1.100+ từ & Cloud Sync', () => {
  it('Tiếng Anh: 4 Cấp A1–B2, 16 Chủ đề, 44 âm IPA, 8 Thì, 20 Bất quy tắc, 1.100+ từ không trùng lặp & 3 nút vòng tiến độ', async () => {
    const enCourse = await loadLangCourse('en');
    expect(enCourse.stages.length).toBe(4);
    expect(enCourse.units.length).toBe(16);
    expect(ENGLISH_IPA_GROUPS.reduce((s, g) => s + g.items.length, 0)).toBe(44);
    expect(ENGLISH_CORE_TENSES.length).toBe(7);
    expect(ENGLISH_FUTURE_STRUCTURES.length).toBeGreaterThanOrEqual(1);
    expect(ENGLISH_IRREGULAR_VERBS.length).toBe(20);

    const stageMap: Record<1 | 2 | 3 | 4, LangVocabItem[]> = {
      1: readStageJsonWords('en', 1),
      2: readStageJsonWords('en', 2),
      3: readStageJsonWords('en', 3),
      4: readStageJsonWords('en', 4),
    };

    const globalSeen = new Set<string>();
    let totalMerged = 0;

    for (const u of enCourse.units) {
      const merged = mergeUnitWords(u, stageMap[u.stage]);
      expect(merged.length).toBeGreaterThanOrEqual(60);
      totalMerged += merged.length;
      for (const w of merged) {
        const key = w.text.trim().toLowerCase();
        expect(globalSeen.has(key), `Trùng từ Tiếng Anh: ${w.text}`).toBe(false);
        globalSeen.add(key);
        expect(w.phonetic.trim().length).toBeGreaterThan(0);
        expect(w.meaningVi.trim().length).toBeGreaterThan(0);
        expect(w.example.target.trim().length).toBeGreaterThan(0);
        expect(w.example.vi.trim().length).toBeGreaterThan(0);
      }

      const micros = buildLangMicroLessons(u, stageMap[u.stage], 'en');
      expect(micros.length).toBeGreaterThanOrEqual(10);
      for (const m of micros) {
        expect(m.words.length).toBeGreaterThanOrEqual(4);
        expect(m.words.length).toBeLessThanOrEqual(6);
      }
      const groups = groupLangMicroLessons(micros);
      expect(groups.length).toBe(3);
      expect(groups.map((g) => g.key)).toEqual(['core', 'dialogue', 'expand']);
    }

    expect(totalMerged).toBeGreaterThanOrEqual(1480);
    expect(stageMap[1].every((w) => Array.isArray(w.examples) && w.examples.length >= 2)).toBe(true);

    const qs = buildLangLessonSession({
      lang: 'en',
      unit: enCourse.units[0],
      stepIndex: 1,
      allCourseWords: enCourse.units.flatMap((u) => mergeUnitWords(u, stageMap[u.stage])),
      extraStageWords: stageMap[1],
      seed: 42,
    });
    expect(qs.some((q) => q.kind === 'listen-tap')).toBe(true);
    expect(qs.some((q) => q.kind === 'pattern-cloze')).toBe(true);
    expect(buildLangPlacementSession(enCourse).length).toBe(8);
    expect(buildLangHeartRecoverySession(enCourse).length).toBe(5);
  });

  it('Tiếng Nhật: 4 Cấp N5–N3, 16 Chủ đề, 46 Hiragana + 46 Katakana + 100 Kanji Hán-Việt & 1.100+ từ không trùng lặp', async () => {
    const jaCourse = await loadLangCourse('ja');
    expect(jaCourse.stages.length).toBe(4);
    expect(jaCourse.units.length).toBe(16);
    expect(HIRAGANA_46.length).toBe(46);
    expect(KATAKANA_46.length).toBe(46);
    expect(JAPANESE_KANJI_CARDS.length).toBe(100);
    expect(new Set(JAPANESE_KANJI_CARDS.map((k) => k.char)).size).toBe(100);
    // Kiểm định đủ 100/100 chữ Kanji có file nét cục bộ trong public/strokes/
    const KANJI_STROKE_FALLBACK: Record<string, string> = {
      '飲': '饮', '聞': '闻', '読': '读', '書': '书', '電': '电', '気': '气',
    };
    for (const k of JAPANESE_KANJI_CARDS) {
      const fChar = KANJI_STROKE_FALLBACK[k.char] ?? k.char;
      const strokeFile = path.resolve(process.cwd(), 'public', 'strokes', `${fChar}.json`);
      expect(fs.existsSync(strokeFile), `Thiếu stroke JSON cho Kanji ${k.char}`).toBe(true);
    }
    expect(JAPANESE_VERB_CONJUGATIONS.length).toBeGreaterThanOrEqual(10);

    const stageMap: Record<1 | 2 | 3 | 4, LangVocabItem[]> = {
      1: readStageJsonWords('ja', 1),
      2: readStageJsonWords('ja', 2),
      3: readStageJsonWords('ja', 3),
      4: readStageJsonWords('ja', 4),
    };

    const globalSeen = new Set<string>();
    let totalMerged = 0;

    for (const u of jaCourse.units) {
      const merged = mergeUnitWords(u, stageMap[u.stage]);
      expect(merged.length).toBeGreaterThanOrEqual(65);
      totalMerged += merged.length;
      for (const w of merged) {
        const key = w.text.trim().toLowerCase();
        expect(globalSeen.has(key), `Trùng từ Tiếng Nhật: ${w.text}`).toBe(false);
        globalSeen.add(key);
        expect((w.reading ?? '').trim().length).toBeGreaterThan(0);
        expect(w.phonetic.trim().length).toBeGreaterThan(0);
        expect(w.meaningVi.trim().length).toBeGreaterThan(0);
        expect(w.example.target.trim().length).toBeGreaterThan(0);
        expect((w.example.reading ?? '').trim().length).toBeGreaterThan(0);
        expect(w.example.vi.trim().length).toBeGreaterThan(0);
      }

      const micros = buildLangMicroLessons(u, stageMap[u.stage], 'ja');
      expect(micros.length).toBeGreaterThanOrEqual(11);
      for (const m of micros) {
        expect(m.words.length).toBeGreaterThanOrEqual(4);
        expect(m.words.length).toBeLessThanOrEqual(6);
      }
      const groups = groupLangMicroLessons(micros);
      expect(groups.length).toBe(3);
      expect(groups.map((g) => g.key)).toEqual(['core', 'dialogue', 'expand']);
    }

    expect(totalMerged).toBeGreaterThanOrEqual(1480);
    expect(stageMap[1].every((w) => Array.isArray(w.examples) && w.examples.length >= 2)).toBe(true);

    const qs = buildLangLessonSession({
      lang: 'ja',
      unit: jaCourse.units[0],
      stepIndex: 1,
      allCourseWords: jaCourse.units.flatMap((u) => mergeUnitWords(u, stageMap[u.stage])),
      extraStageWords: stageMap[1],
      seed: 42,
    });
    expect(qs.some((q) => q.kind === 'listen-tap')).toBe(true);
    expect(buildLangPlacementSession(jaCourse).length).toBe(8);
    expect(buildLangHeartRecoverySession(jaCourse).length).toBe(5);
  });

  it('Smart Grader & Mistake Coach Việt–Anh / Việt–Nhật + Đồng bộ đám mây 3 ngôn ngữ & 3 Nhiệm vụ ngày', () => {
    expect(gradeLangTargetAnswer('en', "I'm fine!", 'I am fine.').ok).toBe(true);
    expect(gradeLangTargetAnswer('ja', 'watashi wa gakusei desu', 'わたしは学生です', 'わたしはがくせいです', 'watashi wa gakusei desu').ok).toBe(true);

    expect(buildLangMistakeCoach({ lang: 'en', userRaw: 'Despite of the rain', expectedTarget: 'Despite the rain' })).toContain('Despite');
    expect(buildLangMistakeCoach({ lang: 'ja', userRaw: 'アニメを好きです', expectedTarget: 'アニメが好きです' })).toContain('が');

    const merged = mergeMultiLangCloudSnapshots(
      { en: { completedSteps: ['u1:s1'], legendaryUnits: [], claimedChests: [], masteredSymbols: ['iː'], mistakes: [], matchBestScore: 120 } },
      { en: { completedSteps: ['u1:s2'], legendaryUnits: [1], claimedChests: [1], masteredSymbols: ['θ'], mistakes: [], matchBestScore: 240 }, ja: { completedSteps: ['u1:s1'], legendaryUnits: [], claimedChests: [], masteredSymbols: ['あ'], mistakes: [], matchBestScore: 90 } },
    );
    expect(merged.en?.completedSteps).toEqual(['u1:s1', 'u1:s2']);
    expect(merged.en?.matchBestScore).toBe(240);
    expect(merged.ja?.masteredSymbols).toEqual(['あ']);

    expect(getDailyAcademyQuests(50, 50).length).toBe(3);
    expect(buildSevenDayStreakCalendar([]).length).toBe(7);

    // Kiểm định thuật toán xếp cấp Placement Test
    expect(computePlacedStageFromScores({ 1: 0, 2: 0, 3: 0, 4: 0 })).toBe(1);
    expect(computePlacedStageFromScores({ 1: 2, 2: 0, 3: 0, 4: 0 })).toBe(2);
    expect(computePlacedStageFromScores({ 1: 2, 2: 2, 3: 1, 4: 0 })).toBe(3);
    expect(computePlacedStageFromScores({ 1: 2, 2: 1, 3: 1, 4: 2 })).toBe(4);

    // DT2-005: Bảng tiến độ tuần KHÔNG còn đối thủ giả hay XP mô phỏng — chỉ trả về đúng 1 bản ghi người học thật!
    const lowStandings = buildWeeklyLeagueStandings(0, 0, 'Minh', '2026-12-07');
    const highStandings = buildWeeklyLeagueStandings(0, 250, 'Minh', '2026-12-07');
    expect(lowStandings).toHaveLength(1);
    expect(lowStandings[0].isMe).toBe(true);
    expect(lowStandings[0].xp).toBe(0);
    expect(highStandings).toHaveLength(1);
    expect(highStandings[0].isMe).toBe(true);
    expect(highStandings[0].xp).toBe(250);
  });

  it('Đợt 1–4: Multi-Speaker TTS, Chấm phát âm từng từ, Giải thích lỗi sâu AI, Hội thoại AI & Yubao Score 0–120', async () => {
    // 1. Tách giọng Nam/Nữ đa nhân vật
    expect(inferSpeakerRole('Sakura')).toBe('female');
    expect(inferSpeakerRole('Kenji')).toBe('male');
    expect(inferSpeakerRole('Emma')).toBe('female');
    expect(inferSpeakerRole('David')).toBe('male');

    // 2. Chấm phát âm đối chiếu từng từ
    const pron = evaluatePronunciation('en', 'They think this works well', 'They sink this work well');
    expect(pron.scorePct).toBeGreaterThan(40);
    expect(pron.scorePct).toBeLessThan(100);
    expect(pron.tokens.length).toBe(5);
    expect(pron.tipVi.length).toBeGreaterThan(10);

    // 3. Giải thích lỗi sai sâu (Explain My Answer) cho cả 3 ngôn ngữ
    const enExp = explainUserAnswerLocal({ lang: 'en', userRaw: 'Despite of rain', expectedTarget: 'Despite the rain' });
    expect(enExp.bulletsVi.some((b) => b.includes('Despite'))).toBe(true);
    const jaExp = explainUserAnswerLocal({ lang: 'ja', userRaw: 'アニメを好きです', expectedTarget: 'アニメが好きです' });
    expect(jaExp.bulletsVi.some((b) => b.includes('が'))).toBe(true);
    const zhExp = explainUserAnswerLocal({ lang: 'zh', userRaw: '你是学生', expectedTarget: '你是学生吗' });
    expect(zhExp.bulletsVi.some((b) => b.includes('吗'))).toBe(true);

    // 4. Hội thoại AI tự do (chế độ Offline hoạt động ngay không cần API key)
    expect(AI_SCENARIOS.length).toBeGreaterThanOrEqual(6);
    const reply = await generateAiRoleplayTurn({
      scenario: AI_SCENARIOS.find((s) => s.id === 'en-cafe')!,
      turnIndex: 0,
      userMessage: 'I would like an iced coffee please',
      history: [],
    });
    expect(reply.npcTarget.length).toBeGreaterThan(5);
    expect(reply.correctionVi.length).toBeGreaterThan(5);

    // 5. Thang điểm chuẩn hóa Yubao Score 0–120
    const sA1 = calculateYubaoScoreFromMetrics({ lang: 'en', completedSteps: 2, targetSteps: 80, symbolsMastered: 4, targetSymbols: 44, legendaries: 0, mockBestPct: 0 });
    const sB2 = calculateYubaoScoreFromMetrics({ lang: 'en', completedSteps: 75, targetSteps: 80, symbolsMastered: 40, targetSymbols: 44, legendaries: 4, mockBestPct: 90 });
    expect(sA1.cefrBand).toBe('A1');
    expect(sB2.cefrBand).toBe('B2');
    expect(sB2.score).toBeGreaterThanOrEqual(95);
    expect(sB2.score).toBeLessThanOrEqual(120);
  });

  it('Kiểm toán chặt kho 3 ngôn ngữ & Chống lỗi cứng đáp án A (Anti-Bias Distribution)', async () => {
    const KANJI_RE = /[\u4E00-\u9FFF]/;
    const LATIN_RE = /[A-Za-z]/;

    // 1. Tiếng Trung: 100% file audio MP3 đều tồn tại thật trong public/audio/
    let zhCount = 0;
    for (const s of [1, 2, 3, 4]) {
      const raw = JSON.parse(
        fs.readFileSync(path.resolve(process.cwd(), 'content', `stage-${s}`, 'words.json'), 'utf8'),
      ) as Array<{ id: string; hanzi: string; pinyin: string; meaningVi: string; audio?: string }>;
      for (const w of raw) {
        zhCount++;
        expect(w.hanzi.trim().length).toBeGreaterThan(0);
        expect(w.pinyin.trim().length).toBeGreaterThan(0);
        expect(w.meaningVi.trim().length).toBeGreaterThan(0);
        if (w.audio) {
          const mp3Abs = path.resolve(process.cwd(), 'public', w.audio.replace(/^\//, ''));
          expect(fs.existsSync(mp3Abs), `Thiếu MP3: ${w.audio}`).toBe(true);
        }
      }
    }
    expect(zhCount).toBeGreaterThanOrEqual(1300);

    // 2. Tiếng Nhật: 0 chữ Kanji/Latin lọt vào trường reading Hiragana (cả core lẫn stage JSON)
    const jaCourse = await loadLangCourse('ja');
    for (const u of jaCourse.units) {
      for (const w of u.words) {
        expect(KANJI_RE.test(w.reading ?? ''), `Kanji lọt reading core: ${w.text}`).toBe(false);
        expect(KANJI_RE.test(w.example.reading ?? ''), `Kanji lọt ex.reading core: ${w.text}`).toBe(false);
      }
    }
    for (const s of [1, 2, 3, 4] as const) {
      for (const w of readStageJsonWords('ja', s)) {
        expect(KANJI_RE.test(w.reading ?? ''), `Kanji lọt reading stage-${s}: ${w.text}`).toBe(false);
        expect(LATIN_RE.test(w.reading ?? ''), `Latin lọt reading stage-${s}: ${w.text}`).toBe(false);
        expect(KANJI_RE.test(w.example.reading ?? ''), `Kanji lọt ex.reading stage-${s}: ${w.text}`).toBe(false);
      }
    }

    // 3. Tiếng Anh: 100% IPA chuẩn /.../
    for (const s of [1, 2, 3, 4] as const) {
      for (const w of readStageJsonWords('en', s)) {
        expect(w.phonetic.startsWith('/') && w.phonetic.endsWith('/'), `Sai IPA: ${w.text} -> ${w.phonetic}`).toBe(true);
      }
    }

    // 4. Chống "auto câu A là đúng": lấy mẫu toàn bộ 16 Unit Anh + 16 Unit Nhật
    const enCourse = await loadLangCourse('en');
    const posCounts: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0 };
    let totalMcq = 0;
    for (const [lang, course] of [['en', enCourse], ['ja', jaCourse]] as const) {
      const allWords = course.units.flatMap((u) => u.words);
      for (const u of course.units) {
        for (const step of [1, 2]) {
          const qs = buildLangLessonSession({ lang, unit: u, stepIndex: step, allCourseWords: allWords });
          for (const q of qs) {
            if (!q.options || q.options.length < 3) continue;
            const correctIdx = q.options.findIndex((o) => o.value === q.answer);
            expect(correctIdx).toBeGreaterThanOrEqual(0);
            posCounts[correctIdx] = (posCounts[correctIdx] ?? 0) + 1;
            totalMcq++;
          }
        }
      }
    }
    expect(totalMcq).toBeGreaterThanOrEqual(150);
    // Không vị trí đáp án nào (A/B/C/D) chiếm quá 45% -> xáo trộn thực sự đồng đều!
    expect(posCounts[0] / totalMcq).toBeLessThan(0.45);
    expect(posCounts[1] / totalMcq).toBeLessThan(0.45);
    expect(posCounts[2] / totalMcq).toBeLessThan(0.45);
    expect(posCounts[3]).toBeGreaterThan(10);
  });
});
