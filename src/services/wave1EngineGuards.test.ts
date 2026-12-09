import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import type { LangVocabItem } from '../data/lang/langTypes';
import type { CurriculumMeta, LessonItem, WordItem } from '../types/curriculum';
import type { RadicalsBundle } from './contentLoader';
import {
  analyzeLangDistractorRelation,
  analyzeZhDistractorRelation,
  classifyDiagnosticCode,
  inferPrebakedZhOptionDiag,
  normalizeExactPinyinKey,
  VALID_DIAG_TAGS,
} from './distractorDiagnostics';
import {
  buildComponentSession,
  buildHeartRecoverySession,
  buildScaffoldedDuoSession,
  buildTopicMicroLessons,
  buildVariedMistakeSession,
  pickSmartDistractors,
} from './duoSessionGenerator';
import {
  buildLangHeartRecoverySession,
  buildLangLessonSession,
  buildLangMicroLessons,
  loadLangCourse,
  pickSmartLangDistractors,
} from './langCourseEngine';
import { loadLangProgress, recordLangMistake, saveLangProgress } from './langProgressStore';
import { clearMistakes, listMistakes, recordMistake, type MistakeItem } from './mistakeBank';
import {
  buildLangPrereqNodes,
  buildZhTrackPrereqNodes,
  computePrereqChecksum,
  getLangTaughtSet,
  getTaughtSet,
  resolveLangTaughtWordPool,
  resolveTaughtWordPool,
  validatePrereqDag,
  type PrereqMapFile,
  type ZhStageDataBundle,
} from './prereqGraph';
import { getLangBrainState, recordBrainAttempt, resetBrainStoreForTests } from './yubaoBrain';

const memStorage = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => (memStorage.has(k) ? memStorage.get(k)! : null),
    setItem: (k: string, v: string) => {
      memStorage.set(k, String(v));
    },
    removeItem: (k: string) => {
      memStorage.delete(k);
    },
    clear: () => {
      memStorage.clear();
    },
    key: (i: number) => Array.from(memStorage.keys())[i] ?? null,
    get length() {
      return memStorage.size;
    },
  },
});

const root = process.cwd();

function readJson<T>(rel: string): T {
  return JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8')) as T;
}

function loadMergedZhStageWords(track: 'co-ban' | 'nang-cao' | 'bct', stage: number): WordItem[] {
  const baseWords = readJson<WordItem[]>(`content/stage-${stage}/words.json`);
  if (track === 'co-ban') return baseWords;
  const trackWords = readJson<WordItem[]>(`content/tracks/${track}/stage-${stage}/words.json`);
  const trackByHanzi = new Map(trackWords.map((w) => [w.hanzi, w]));
  const baseHanzi = new Set(baseWords.map((w) => w.hanzi));
  const merged = baseWords.map((w) => trackByHanzi.get(w.hanzi) ?? w);
  merged.push(...trackWords.filter((w) => !baseHanzi.has(w.hanzi)));
  return merged;
}

describe('Khối A Đợt 1 — YL-001, YL-002, YL-003, YL-004 CI Validators', () => {
  const prereqMap = readJson<PrereqMapFile>('content/prereq-map.json');
  const curriculum = readJson<CurriculumMeta>('content/curriculum.json');
  const radicalsBundle = readJson<RadicalsBundle>('content/radicals.json');

  const zhStages: Record<number, ZhStageDataBundle> = {
    1: { words: readJson<WordItem[]>('content/stage-1/words.json'), lessons: readJson<LessonItem[]>('content/stage-1/lessons.json') },
    2: { words: readJson<WordItem[]>('content/stage-2/words.json'), lessons: readJson<LessonItem[]>('content/stage-2/lessons.json') },
    3: { words: readJson<WordItem[]>('content/stage-3/words.json'), lessons: readJson<LessonItem[]>('content/stage-3/lessons.json') },
    4: { words: readJson<WordItem[]>('content/stage-4/words.json'), lessons: readJson<LessonItem[]>('content/stage-4/lessons.json') },
  };
  const allZhWords = [1, 2, 3, 4].flatMap((s) => zhStages[s].words);
  const zhWordById = new Map(allZhWords.map((w) => [w.id, w]));
  const zhWordByHanzi = new Map(allZhWords.map((w) => [w.hanzi.trim(), w]));

  beforeEach(() => {
    clearMistakes();
    resetBrainStoreForTests();
    saveLangProgress('en', {
      completedSteps: [],
      legendaryUnits: [],
      claimedChests: [],
      masteredSymbols: [],
      mistakes: [],
      matchBestScore: 0,
    });
    saveLangProgress('ja', {
      completedSteps: [],
      legendaryUnits: [],
      claimedChests: [],
      masteredSymbols: [],
      mistakes: [],
      matchBestScore: 0,
    });
  });

  it('YL-001 (CI drift guard): content/prereq-map.json khớp 100% curriculum + lessons + words (3 tầng ZH + EN + JA) & là DAG hợp lệ', async () => {
    const recomputedZh: PrereqMapFile['tracks']['zh'] = {
      'co-ban': [],
      'nang-cao': [],
      bct: [],
    };
    for (const track of ['co-ban', 'nang-cao', 'bct'] as const) {
      const cur = readJson<CurriculumMeta>(track === 'co-ban' ? 'content/curriculum.json' : `content/curriculum-${track}.json`);
      const stages: Record<number, ZhStageDataBundle> = {};
      for (const st of cur.stages) {
        stages[st.id] = {
          words: loadMergedZhStageWords(track, st.id),
          lessons: readJson<LessonItem[]>(
            track === 'co-ban' ? `content/stage-${st.id}/lessons.json` : `content/tracks/${track}/stage-${st.id}/lessons.json`,
          ),
        };
      }
      const nodes = buildZhTrackPrereqNodes(track, cur, stages);
      expect(validatePrereqDag(nodes).ok).toBe(true);
      recomputedZh[track] = nodes;
    }

    const loadExtra = (lang: 'en' | 'ja'): Record<number, LangVocabItem[]> => {
      const out: Record<number, LangVocabItem[]> = {};
      for (const s of [1, 2, 3, 4]) {
        const raw = readJson<LangVocabItem[] | { words?: LangVocabItem[] }>(`content/${lang}/stage-${s}/words.json`);
        out[s] = Array.isArray(raw) ? raw : (raw.words ?? []);
      }
      return out;
    };

    const enCourse = await loadLangCourse('en');
    const jaCourse = await loadLangCourse('ja');
    const enNodes = buildLangPrereqNodes('en', enCourse, loadExtra('en'));
    const jaNodes = buildLangPrereqNodes('ja', jaCourse, loadExtra('ja'));
    expect(validatePrereqDag(enNodes).ok).toBe(true);
    expect(validatePrereqDag(jaNodes).ok).toBe(true);

    const expectedChecksum = computePrereqChecksum({ zh: recomputedZh, en: enNodes, ja: jaNodes });
    expect(prereqMap.checksum).toBe(expectedChecksum);
    expect(prereqMap.tracks.zh['co-ban']).toEqual(recomputedZh['co-ban']);
    expect(prereqMap.tracks.zh['nang-cao']).toEqual(recomputedZh['nang-cao']);
    expect(prereqMap.tracks.zh.bct).toEqual(recomputedZh.bct);
    expect(prereqMap.tracks.en).toEqual(enNodes);
    expect(prereqMap.tracks.ja).toEqual(jaNodes);
  });

  it('YL-001 + YL-004 (ZH): 4 stage × mọi topic × mọi lessonIndex × 20 seed → leakage = 0 & 100% nhiễu mang diagTag hợp lệ', async () => {
    const nodes = prereqMap.tracks.zh['co-ban'];
    let totalSessions = 0;
    let totalDistractors = 0;
    const leaks: string[] = [];
    const missingDiag: string[] = [];

    for (const st of curriculum.stages) {
      const { words: stageWords, lessons: stageLessons } = zhStages[st.id];
      for (const topic of st.topics) {
        await new Promise<void>((r) => setImmediate(r));
        const micro = buildTopicMicroLessons(topic.id, st.topics, stageWords, stageLessons);
        const topicPatterns = stageLessons.filter((l) => l.topicId === topic.id).flatMap((l) => l.patterns ?? []);
        for (const ml of micro) {
          const taughtIds = getTaughtSet({
            prereqNodes: nodes,
            track: 'co-ban',
            currentTopicId: topic.id,
            currentLessonIndex: ml.lessonIndex,
            currentLessonWords: ml.words,
            includePrerequisiteAncestors: true,
          });
          const allowedPool = resolveTaughtWordPool(allZhWords, taughtIds, ml.words);
          const taughtHanzi = new Set(allowedPool.map((w) => w.hanzi.trim()));

          for (let seedIdx = 0; seedIdx < 20; seedIdx++) {
            totalSessions += 1;
            const qs = buildScaffoldedDuoSession({
              topicId: topic.id,
              stage: st.id,
              lessonWords: ml.words,
              stagePool: stageWords,
              allowedPool,
              patterns: topicPatterns,
              radicalsBundle,
              startingLevel: st.id === 1 ? 1 : 3,
              lessonIndex: ml.lessonIndex,
              seed: topic.id * 1009 + ml.lessonIndex * 53 + seedIdx * 17,
            });

            for (const q of qs) {
              if (!q.options || q.options.length === 0) continue;
              const isVocabOptionQ =
                q.kind === 'listen-meaning' ||
                q.kind === 'listen-hanzi' ||
                q.kind === 'meaning-to-hanzi' ||
                (q.kind === 'cloze-blank' && q.id.startsWith('duo-cloze-'));

              for (const opt of q.options) {
                if (opt.value === q.answer) continue;
                totalDistractors += 1;
                if (!opt.diagTag || !VALID_DIAG_TAGS.has(opt.diagTag) || !opt.relationTags?.length) {
                  missingDiag.push(`ZH s${st.id} t${topic.id} l${ml.lessonIndex} ${q.id} opt=${opt.value}`);
                }
                if (isVocabOptionQ) {
                  const isById = q.kind === 'listen-meaning';
                  const inTaught = isById ? taughtIds.has(opt.value) : taughtHanzi.has(opt.value.trim());
                  if (!inTaught) {
                    leaks.push(`ZH s${st.id} t${topic.id} l${ml.lessonIndex} seed=${seedIdx} ${q.id} leaked=${opt.value}`);
                  }
                }
              }
            }
          }
        }
      }
    }

    expect(totalSessions).toBeGreaterThanOrEqual(4000);
    expect(totalDistractors).toBeGreaterThan(20000);
    expect(leaks, leaks.slice(0, 10).join('\n')).toEqual([]);
    expect(missingDiag, missingDiag.slice(0, 10).join('\n')).toEqual([]);
    // Chạy vét cạn 4 stage × 28 topic × mọi lessonIndex × 20 seed (≥4.000 phiên, >20.000 đáp án nhiễu);
    // đặt trần 180s + chạy nối tiếp ở bước CI riêng để không bao giờ timeout dưới tải runner 2 vCPU.
  }, 180_000);

  it('YL-001 (fallback flag): khi taught_set < 4 từ, dự phòng stagePool bắt buộc gắn cờ untaught-distractor', () => {
    const s1 = zhStages[1].words;
    const tinyAllowed = s1.slice(0, 2); // chỉ 2 từ -> buộc phải rút dự phòng
    const picked = pickSmartDistractors(tinyAllowed[0], tinyAllowed, s1, 3, 42, false, tinyAllowed);
    expect(picked.length).toBe(3);
    const taughtCount = picked.filter((d) => !d.relation.untaught).length;
    const untaughtItems = picked.filter((d) => d.relation.untaught);
    expect(taughtCount).toBe(1);
    expect(untaughtItems.length).toBe(2);
    for (const u of untaughtItems) {
      expect(u.relation.primary).toBe('untaught-distractor');
      expect(u.relation.tags).toContain('untaught-distractor');
    }
  });

  for (const lang of ['en', 'ja'] as const) {
    it(`YL-002 + YL-004 (${lang.toUpperCase()}): 4 stage × mọi unit × mọi stepIndex × 20 seed → leakage = 0 & đường phụ lọc cứng taught_set`, async () => {
      const course = await loadLangCourse(lang);
      const nodes = prereqMap.tracks[lang];
      const stageExtra: Record<number, LangVocabItem[]> = {};
      for (const s of [1, 2, 3, 4]) {
        const raw = readJson<LangVocabItem[] | { words?: LangVocabItem[] }>(`content/${lang}/stage-${s}/words.json`);
        stageExtra[s] = Array.isArray(raw) ? raw : (raw.words ?? []);
      }
      const allCourseWords = [
        ...course.units.flatMap((u) => u.words),
        ...Object.values(stageExtra).flat(),
      ];

      let totalSessions = 0;
      let totalDistractors = 0;
      const leaks: string[] = [];
      const missingDiag: string[] = [];

      for (const unit of course.units) {
        await new Promise<void>((r) => setImmediate(r));
        const extra = stageExtra[unit.stage] ?? [];
        const micro = buildLangMicroLessons(unit, extra, lang);
        for (const ml of micro) {
          const taughtIds = getLangTaughtSet({
            lang,
            prereqNodes: nodes,
            currentUnitId: unit.id,
            currentStepIndex: ml.stepIndex,
            currentStepWords: ml.words,
            includePrerequisiteAncestors: true,
          });
          const allowedPool = resolveLangTaughtWordPool(allCourseWords, taughtIds, ml.words);
          const taughtTexts = new Set(allowedPool.map((w) => w.text.trim().toLowerCase()));

          for (let seedIdx = 0; seedIdx < 20; seedIdx++) {
            totalSessions += 1;
            const qs = buildLangLessonSession({
              lang,
              unit,
              stepIndex: ml.stepIndex,
              allCourseWords,
              extraStageWords: extra,
              allowedPool,
              startingLevel: unit.stage === 1 ? 1 : 3,
              seed: unit.id * 997 + ml.stepIndex * 41 + seedIdx * 13,
            });

            for (const q of qs) {
              if (!q.options || q.options.length === 0) continue;
              const isVocabQ =
                q.kind === 'listen-meaning' || q.kind === 'listen-target' || q.kind === 'meaning-to-target';

              for (const opt of q.options) {
                if (opt.value === q.answer) continue;
                totalDistractors += 1;
                if (!opt.diagTag || !VALID_DIAG_TAGS.has(opt.diagTag) || !opt.relationTags?.length) {
                  missingDiag.push(`${lang} u${unit.id} s${ml.stepIndex} ${q.id} opt=${opt.value}`);
                }
                if (isVocabQ) {
                  const inTaught =
                    q.kind === 'listen-meaning'
                      ? taughtIds.has(opt.value)
                      : taughtTexts.has(opt.value.trim().toLowerCase());
                  if (!inTaught) {
                    leaks.push(`${lang} u${unit.id} s${ml.stepIndex} seed=${seedIdx} ${q.id} leaked=${opt.value}`);
                  }
                }
              }
            }
          }
        }
      }

      expect(totalSessions).toBeGreaterThanOrEqual(5000);
      expect(totalDistractors).toBeGreaterThan(20000);
      expect(leaks, leaks.slice(0, 10).join('\n')).toEqual([]);
      expect(missingDiag, missingDiag.slice(0, 10).join('\n')).toEqual([]);

      // Kiểm tra EN/JA bỏ fallback toàn khóa: nếu allowedPool chỉ có 2 từ -> giảm option xuống 1 nhiễu, KHÔNG bốc từ chưa học
      const tiny = course.units[0].words.slice(0, 2);
      const pickedTiny = pickSmartLangDistractors(tiny[0], tiny, allCourseWords, 3, 7, false, tiny, {
        lang,
        allowUntaughtFallback: false,
      });
      expect(pickedTiny.length).toBe(1);
      expect(pickedTiny[0].id).toBe(tiny[1].id);

      // Kiểm tra đường phụ hồi Tim: khóa cứng trong taught_set (unit 1 step 1 cho người mới)
      const u1Step1Words = buildLangMicroLessons(course.units[0], [], lang)[0].words;
      const u1Step1Ids = new Set(u1Step1Words.map((w) => w.id));
      const healQs = buildLangHeartRecoverySession(course, u1Step1Words, 123);
      for (const q of healQs) {
        if (!q.options) continue;
        for (const opt of q.options) {
          expect(u1Step1Ids.has(opt.value)).toBe(true);
          if (opt.value !== q.answer) {
            expect(opt.diagTag && VALID_DIAG_TAGS.has(opt.diagTag)).toBe(true);
          }
        }
      }
      // Chạy vét cạn 4 stage × 16 unit × mọi stepIndex × 20 seed (≥5.000 phiên, >20.000 đáp án nhiễu);
      // đặt trần 180s + chạy nối tiếp ở bước CI riêng để không bao giờ timeout dưới tải runner 2 vCPU.
    }, 180_000);
  }

  it('YL-003 (ZH đồng âm): buildVariedMistakeSession & buildHeartRecoverySession có 0 câu nghe chứa >=2 option trùng pinyin tuyệt đối (gồm 他/她/它)', () => {
    // Ca kiểm giữ lỗi trực tiếp: 他 / 她 / 它 đều đọc tā
    const homophonePool: WordItem[] = [
      { id: 'h-ta-1', hanzi: '他', pinyin: 'tā', meaningVi: 'anh ấy', radical: '亻', level: 1, audio: 'audio/ta1.mp3', examples: [] },
      { id: 'h-ta-2', hanzi: '她', pinyin: 'tā', meaningVi: 'cô ấy', radical: '女', level: 1, audio: 'audio/ta2.mp3', examples: [] },
      { id: 'h-ta-3', hanzi: '它', pinyin: 'tā', meaningVi: 'nó (đồ vật/động vật)', radical: '宀', level: 1, audio: 'audio/ta3.mp3', examples: [] },
      { id: 'h-ni', hanzi: '你', pinyin: 'nǐ', meaningVi: 'bạn', radical: '亻', level: 1, audio: 'audio/ni.mp3', examples: [] },
      { id: 'h-wo', hanzi: '我', pinyin: 'wǒ', meaningVi: 'tôi', radical: '戈', level: 1, audio: 'audio/wo.mp3', examples: [] },
      { id: 'h-hao', hanzi: '好', pinyin: 'hǎo', meaningVi: 'tốt', radical: '女', level: 1, audio: 'audio/hao.mp3', examples: [] },
    ];
    const taMistakes: MistakeItem[] = [
      { id: 'h-ta-1', topicId: 1, stage: 1, hanzi: '他', pinyin: 'tā', meaningVi: 'anh ấy', audio: 'audio/ta1.mp3', misses: 3, streakCorrect: 0, updatedAt: '' },
      { id: 'h-ta-2', topicId: 1, stage: 1, hanzi: '她', pinyin: 'tā', meaningVi: 'cô ấy', audio: 'audio/ta2.mp3', misses: 2, streakCorrect: 0, updatedAt: '' },
      { id: 'h-ta-3', topicId: 1, stage: 1, hanzi: '它', pinyin: 'tā', meaningVi: 'nó (đồ vật/động vật)', audio: 'audio/ta3.mp3', misses: 2, streakCorrect: 0, updatedAt: '' },
    ];

    const byId = new Map(homophonePool.map((w) => [w.id, w]));
    const byHanzi = new Map(homophonePool.map((w) => [w.hanzi, w]));

    const assertZeroHomophoneCollisions = (qs: ReturnType<typeof buildVariedMistakeSession>, idMap: Map<string, WordItem>, hzMap: Map<string, WordItem>) => {
      for (const q of qs) {
        if (!q.options || (q.kind !== 'listen-hanzi' && q.kind !== 'listen-meaning')) continue;
        const pinyins = q.options
          .map((o) => {
            const w = q.kind === 'listen-meaning' ? idMap.get(o.value) : hzMap.get(o.value);
            return normalizeExactPinyinKey(w?.pinyin ?? o.sub ?? '');
          })
          .filter(Boolean);
        expect(new Set(pinyins).size, `Trùng đồng âm ở ${q.id}: ${pinyins.join(', ')}`).toBe(pinyins.length);
      }
    };

    for (let s = 0; s < 30; s++) {
      assertZeroHomophoneCollisions(buildVariedMistakeSession(taMistakes, homophonePool, homophonePool, s * 37), byId, byHanzi);
      assertZeroHomophoneCollisions(buildHeartRecoverySession(taMistakes, homophonePool, homophonePool, s * 41), byId, byHanzi);
    }

    // Quét mô phỏng diện rộng trên toàn kho thực Stage 1 + Stage 2 (gồm tất cả nhóm đồng âm thật)
    const s12 = [...zhStages[1].words, ...zhStages[2].words];
    const pyGroups = new Map<string, WordItem[]>();
    for (const w of s12) {
      const pk = normalizeExactPinyinKey(w.pinyin);
      const arr = pyGroups.get(pk) ?? [];
      arr.push(w);
      pyGroups.set(pk, arr);
    }
    const realHomophoneWords = Array.from(pyGroups.values())
      .filter((g) => g.length >= 2)
      .flat();
    expect(realHomophoneWords.length).toBeGreaterThanOrEqual(10);

    const realMistakes: MistakeItem[] = realHomophoneWords.slice(0, 7).map((w) => ({
      id: w.id,
      topicId: w.topicId ?? 1,
      stage: w.level ?? 1,
      hanzi: w.hanzi,
      pinyin: w.pinyin,
      meaningVi: w.meaningVi,
      audio: w.audio || 'audio/mock.mp3',
      misses: 2,
      streakCorrect: 0,
      updatedAt: '',
    }));
    for (let s = 0; s < 40; s++) {
      assertZeroHomophoneCollisions(buildVariedMistakeSession(realMistakes, s12, undefined, s * 19 + 5), zhWordById, zhWordByHanzi);
      assertZeroHomophoneCollisions(buildHeartRecoverySession(realMistakes, zhStages[1].words, undefined, s * 23 + 7), zhWordById, zhWordByHanzi);
    }
  });

  it('YL-004 (Bộ ca kiểm chuẩn chẩn đoán + bài tiền biên soạn + sai chưa dạy không tính lỗi người học)', () => {
    const mkZh = (id: string, hanzi: string, pinyin: string, meaningVi: string, radical = '口', pos = 'Động từ'): WordItem => ({
      id,
      hanzi,
      pinyin,
      meaningVi,
      radical,
      level: 1,
      partOfSpeech: pos,
      examples: [],
    });

    // 1. tone-only -> zh.listen.tone.*
    const ma1 = mkZh('t1', '妈', 'mā', 'mẹ', '女', 'Danh từ');
    const ma3 = mkZh('t2', '马', 'mǎ', 'ngựa', '马', 'Danh từ');
    const toneRel = analyzeZhDistractorRelation(ma1, ma3, { preferPhonetic: true });
    expect(toneRel.primary).toBe('tone-only');
    expect(toneRel.tags).toContain('tone-only');
    const toneCode = classifyDiagnosticCode({
      lang: 'zh',
      kind: 'listen-hanzi',
      diagTag: toneRel.primary,
      detail: toneRel.detail,
    });
    expect(toneCode).toMatch(/^zh\.listen\.tone\./);

    // 2. initial-only (zh vs ch) -> zh.listen.initial.*
    const zhi = mkZh('i1', '知', 'zhī', 'biết', '矢');
    const chi = mkZh('i2', '吃', 'chī', 'ăn', '口');
    const initRel = analyzeZhDistractorRelation(zhi, chi, { preferPhonetic: true });
    expect(initRel.primary).toBe('initial-only');
    expect(classifyDiagnosticCode({ lang: 'zh', kind: 'listen-hanzi', diagTag: initRel.primary, detail: initRel.detail })).toMatch(
      /^zh\.listen\.initial\./,
    );

    // 3. final-only (an vs ang) -> zh.listen.final.*
    const man = mkZh('f1', '慢', 'màn', 'chậm', '忄');
    const mang = mkZh('f2', '忙', 'máng', 'bận', '忄');
    const finRel = analyzeZhDistractorRelation(man, mang, { preferPhonetic: true });
    expect(finRel.tags).toContain('final-only');
    expect(classifyDiagnosticCode({ lang: 'zh', kind: 'listen-hanzi', diagTag: 'final-only', detail: finRel.detail })).toMatch(
      /^zh\.listen\.final\./,
    );

    // 4. homophone (trên bài đọc / meaning-to-hanzi)
    const ta1 = mkZh('ho1', '他', 'tā', 'anh ấy', '亻', 'Đại từ');
    const ta2 = mkZh('ho2', '她', 'tā', 'cô ấy', '女', 'Đại từ');
    const homoRel = analyzeZhDistractorRelation(ta1, ta2, { preferPhonetic: false });
    expect(homoRel.primary).toBe('homophone');

    // 5. lookalike-char + antonym
    const maiBuy = mkZh('lk1', '买', 'mǎi', 'mua', '乙');
    const maiSell = mkZh('lk2', '卖', 'mài', 'bán', '十');
    const lkRel = analyzeZhDistractorRelation(maiBuy, maiSell);
    expect(lkRel.tags).toContain('lookalike-char');
    expect(lkRel.tags).toContain('antonym');

    // 6. JA keigo-register
    const jaPolite: LangVocabItem = {
      id: 'ja-k1',
      unitId: 1,
      text: 'ありがとうございます',
      reading: 'ありがとうございます',
      phonetic: 'arigatou gozaimasu',
      meaningVi: 'cảm ơn (lịch sự)',
      example: { target: 'ありがとうございます', vi: 'Cảm ơn nhiều ạ' },
    };
    const jaPlain: LangVocabItem = {
      id: 'ja-k2',
      unitId: 1,
      text: 'ありがとう',
      reading: 'ありがとう',
      phonetic: 'arigatou',
      meaningVi: 'cảm ơn (thân mật)',
      example: { target: 'ありがとう', vi: 'Cảm ơn nhé' },
    };
    const keigoRel = analyzeLangDistractorRelation('ja', jaPolite, jaPlain);
    expect(keigoRel.primary).toBe('keigo-register');
    expect(classifyDiagnosticCode({ lang: 'ja', kind: 'listen-target', diagTag: keigoRel.primary })).toBe(
      'ja.listen.register.keigo',
    );

    // 7. Suy ngược diagTag cho câu tiền biên soạn từ words.json
    const prebaked = inferPrebakedZhOptionDiag('吗', '的', 'de', 'của', zhWordByHanzi, 'grammar-form');
    expect(VALID_DIAG_TAGS.has(prebaked.diagTag)).toBe(true);
    expect(prebaked.relationTags).toContain('grammar-form');

    // 8. Component session cũng 100% có diagTag
    const compQs = buildComponentSession({
      topicId: 1,
      topicWords: zhStages[1].words.slice(0, 12),
      stagePool: zhStages[1].words,
      allowedPool: zhStages[1].words.slice(0, 12),
      radicalsBundle,
      seed: 19,
    });
    for (const q of compQs) {
      for (const opt of q.options ?? []) {
        if (opt.value === q.answer) continue;
        expect(opt.diagTag && VALID_DIAG_TAGS.has(opt.diagTag)).toBe(true);
      }
    }

    // 9. Sai "chưa dạy" (untaught) KHÔNG bao giờ ghi vào ngân hàng lỗi hay phạt IRT theta
    const beforeBrain = getLangBrainState('zh');
    const brainSkip = recordBrainAttempt({
      lang: 'zh',
      questionKind: 'listen-hanzi',
      ok: false,
      diagTag: 'untaught-distractor',
      untaught: true,
    });
    expect(brainSkip.skippedUntaught).toBe(true);
    expect(getLangBrainState('zh').attempts).toBe(beforeBrain.attempts);
    expect(getLangBrainState('zh').theta.listen).toBe(beforeBrain.theta.listen);

    recordMistake({
      id: 'untaught-zh',
      hanzi: '测试',
      pinyin: 'cè shì',
      meaningVi: 'kiểm tra',
      diagTag: 'untaught-distractor',
      untaught: true,
    });
    expect(listMistakes().length).toBe(0);

    recordLangMistake('ja', jaPolite, { diagTag: 'untaught-distractor', untaught: true });
    expect(loadLangProgress('ja').mistakes.length).toBe(0);

    // 10. Lỗi thật (đã dạy) ghi đủ thẻ chẩn đoán + mã 4 tầng + diagCounts
    recordMistake({
      id: ma1.id,
      hanzi: ma1.hanzi,
      pinyin: ma1.pinyin,
      meaningVi: ma1.meaningVi,
      diagTag: 'tone-only',
      diagCode: toneCode,
      chosenValue: ma3.hanzi,
      untaught: false,
    });
    const savedZh = listMistakes();
    expect(savedZh.length).toBe(1);
    expect(savedZh[0].lastDiagTag).toBe('tone-only');
    expect(savedZh[0].lastDiagCode).toBe(toneCode);
    expect(savedZh[0].diagCounts?.[toneCode]).toBe(1);

    recordLangMistake('ja', jaPolite, {
      diagTag: 'keigo-register',
      diagCode: 'ja.listen.register.keigo',
      chosenValue: jaPlain.text,
      untaught: false,
    });
    const savedJa = loadLangProgress('ja').mistakes;
    expect(savedJa.length).toBe(1);
    expect(savedJa[0].lastDiagTag).toBe('keigo-register');
    expect(savedJa[0].lastDiagCode).toBe('ja.listen.register.keigo');
    expect(savedJa[0].diagCounts?.['ja.listen.register.keigo']).toBe(1);
  });
});
