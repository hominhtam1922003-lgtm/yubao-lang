// @vitest-environment happy-dom
/**
 * Probe runtime trọn vòng luồng học chính (Sinh bài → Chấm bài → Ôn FSRS)
 * cho ĐỦ 3 NGÔN NGỮ Trung (ZH) · Anh (EN) · Nhật (JA) trên dữ liệu thật của kho.
 *
 * Mục tiêu: bắt lỗi lặng hoặc lệch giữa 3 ngôn ngữ ở:
 * 1. Sinh bài + tự chấm 100% câu hỏi qua cả 4 stage ZH / EN / JA (bao gồm listen-tap, word-bank, translate, options).
 * 2. Chính sách thẻ `listen-tap` không lộ phiên âm trước khi trả lời trên cả 3 ngôn ngữ.
 * 3. Vòng FSRS thống nhất (YL-050): thêm thẻ → ghi lỗi sai → tách ngôn ngữ trong getUnifiedDueCardsForSession &
 *    pickCardsAtRiskOfForgetting → ôn thẻ qua reviewCardAndAward → đồng bộ giải lỗi cho cả ZH/EN/JA.
 * 4. Khởi động màn hình thật `renderDuoLessonScreen` (ZH), `renderLangLessonScreen` (EN & JA) và `renderReviewScreen`
 *    (ZH/EN/JA) kiểm tra trọn luồng bấm DOM thật không lỗi lặng.
 */
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ENGLISH_COURSE } from '../data/lang/englishCourse';
import { JAPANESE_COURSE } from '../data/lang/japaneseCourse';
import { renderDuoLessonScreen } from '../screens/DuoLessonScreen';
import { renderLangLessonScreen } from '../screens/LangLessonScreen';
import { renderReviewScreen } from '../screens/ReviewScreen';
import type { LessonItem, WordItem } from '../types/curriculum';
import type { LangVocabItem } from '../data/lang/langTypes';
import { appendAttemptEvent, buildSessionDiagnosticSummary, clearAttemptLogsForScope } from './attemptLogService';
import { clearAllDbStores, resetDbHandle } from './db';
import {
  buildScaffoldedDuoSession,
  buildTopicMicroLessons,
  buildZhBankTilePhonetics,
  gradeChineseInput,
  gradeVietnameseInput,
  splitSentenceTokens,
} from './duoSessionGenerator';
import {
  buildLangBankTilePhonetics,
  buildLangLessonSession,
  buildLangMicroLessons,
  gradeLangTargetAnswer,
  gradeLangViAnswer,
  mergeUnitWords,
  splitLangTargetTiles,
} from './langCourseEngine';
import {
  loadLangProgress,
  recordLangMistake,
} from './langProgressStore';
import { clearMistakeBankForTests, listMistakes, recordMistake } from './mistakeBank';
import {
  addCardToSrs,
  ensureProgress,
  filterDueCards,
  getAllCards,
  getUnifiedDueCardsForSession,
  listFsrsReviewLogs,
  recordMistakeInFsrs,
  resetFsrsRuntimeHydrationForTests,
  resolveMistakeInFsrs,
  reviewCardAndAward,
  saveSettings,
} from './srsEngine';
import { resetStorageDiagnosticsForTests } from './storageGuard';
import { listWeaknessProfiles } from './weaknessProfile';
import { pickCardsAtRiskOfForgetting } from './yubaoBrain';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

const REPO_ROOT = process.cwd();

function readJson<T>(relPath: string): T {
  return JSON.parse(fs.readFileSync(path.resolve(REPO_ROOT, relPath), 'utf8')) as T;
}

function loadDiskZhStage(stage: 1 | 2 | 3 | 4): { words: WordItem[]; lessons: LessonItem[] } {
  const wordsDoc = readJson<WordItem[] | { words: WordItem[] }>(`content/stage-${stage}/words.json`);
  const lessonsDoc = readJson<LessonItem[] | { lessons: LessonItem[] }>(`content/stage-${stage}/lessons.json`);
  const words = Array.isArray(wordsDoc) ? wordsDoc : (wordsDoc.words ?? []);
  const lessons = Array.isArray(lessonsDoc) ? lessonsDoc : (lessonsDoc.lessons ?? []);
  return { words, lessons };
}

function loadDiskLangStageWords(lang: 'en' | 'ja', stage: 1 | 2 | 3 | 4): LangVocabItem[] {
  const doc = readJson<LangVocabItem[] | { words: LangVocabItem[] }>(`content/${lang}/stage-${stage}/words.json`);
  return Array.isArray(doc) ? doc : (doc.words ?? []);
}

function installDiskFetch() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const rawUrl = typeof input === 'string' ? input : input.toString();
      const urlPath = decodeURIComponent(rawUrl.replace(/^https?:\/\/[^/]+/, '').split('?')[0]).replace(/^\/+/, '');
      for (const abs of [path.resolve(REPO_ROOT, urlPath), path.resolve(REPO_ROOT, 'public', urlPath)]) {
        if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
          return new Response(fs.readFileSync(abs, 'utf8'), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
      }
      return new Response('Not Found', { status: 404 });
    }),
  );
}

function installCleanStorage() {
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
  Object.defineProperty(window, 'localStorage', { value: store, configurable: true, writable: true });
}

const flush = (ms = 35) => new Promise((r) => setTimeout(r, ms));

describe('3-Language Core Loop Runtime Probe (ZH / EN / JA): Sinh bài → Chấm bài → Ôn FSRS', () => {
  beforeEach(async () => {
    resetDbHandle();
    resetStorageDiagnosticsForTests();
    resetFsrsRuntimeHydrationForTests();
    installCleanStorage();
    installDiskFetch();
    clearMistakeBankForTests();
    await clearAllDbStores();
    await clearAttemptLogsForScope();
    await saveSettings({
      activeLang: 'zh',
      ageBand: 'adult',
      startingLevel: 3,
      pinyinMode: 'all',
      onboardingDone: true,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('1. ZH (Stages 1–4): 100% phiên học sinh ra tự chấm đúng đáp án chuẩn, từ chối đáp án sai thanh, listen-tap mang bankTilePhonetics chuẩn ngữ cảnh đa âm', () => {
    const curriculum = readJson<{ stages: Array<{ id: number; topics: Array<{ id: number }> }> }>('content/curriculum.json');
    let totalSessions = 0;
    let totalQuestions = 0;
    let listenTapCount = 0;
    const issues: string[] = [];

    for (const stage of [1, 2, 3, 4] as const) {
      const { words, lessons } = loadDiskZhStage(stage);
      const stageMeta = curriculum.stages.find((s) => s.id === stage);
      const sampleTopics = (stageMeta?.topics ?? []).slice(0, 3);

      for (const topic of sampleTopics) {
        const micros = buildTopicMicroLessons(topic.id, stageMeta?.topics ?? [], words, lessons);
        const lessonIdx = Math.min(micros.length, 3);
        const micro = micros[lessonIdx - 1];
        if (!micro) continue;
        const allowedPool = micros.slice(0, lessonIdx).flatMap((m) => m.words);
        const qs = buildScaffoldedDuoSession({
          stage,
          topicId: topic.id,
          lessonWords: micro.words,
          stagePool: words,
          allowedPool,
          startingLevel: 3,
          lessonIndex: lessonIdx,
          seed: stage * 100 + topic.id * 7 + lessonIdx,
        });
        totalSessions += 1;
        if (qs.length === 0) {
          issues.push(`ZH s${stage} t${topic.id}: empty session`);
          continue;
        }
        for (const q of qs) {
          totalQuestions += 1;
          if (q.options && q.options.length > 0) {
            const vals = q.options.map((o) => o.value);
            if (new Set(vals).size !== vals.length) {
              issues.push(`ZH ${q.id} (${q.kind}): duplicate option values`);
            }
            if (!vals.includes(q.answer)) {
              issues.push(`ZH ${q.id} (${q.kind}): answer "${q.answer}" not in options [${vals.join(', ')}]`);
            }
          }
          if (q.kind === 'listen-tap') {
            listenTapCount += 1;
            const tileMap = q.bankTilePhonetics ?? {};
            if (Object.keys(tileMap).length === 0) {
              issues.push(`ZH s${stage} ${q.id}: listen-tap missing bankTilePhonetics`);
            }
            const toks = splitSentenceTokens(q.sentenceHanzi ?? q.answer, words);
            const g = gradeChineseInput(toks.join(''), q.sentenceHanzi ?? q.answer, q.sentencePinyin);
            if (!g.ok) {
              issues.push(`ZH s${stage} ${q.id}: listen-tap canonical tiles "${toks.join('')}" failed gradeChineseInput`);
            }
          }
          if (q.kind === 'word-bank') {
            const g = gradeChineseInput(q.answer, q.sentenceHanzi ?? q.answer, q.sentencePinyin);
            if (!g.ok) {
              issues.push(`ZH s${stage} ${q.id}: word-bank canonical "${q.answer}" failed gradeChineseInput`);
            }
          }
          if (q.kind === 'translate-zh-vi') {
            const g = gradeVietnameseInput(q.sentenceVi ?? q.answer, q.sentenceVi ?? q.answer);
            if (!g.ok) {
              issues.push(`ZH s${stage} ${q.id}: translate-zh-vi canonical "${q.answer}" failed gradeVietnameseInput`);
            }
          }
        }
      }
    }

    // Kiểm tra độ chính xác đa âm theo ngữ cảnh câu trên buildZhBankTilePhonetics (hỗ trợ Tab B `UAT-BUG-004`)
    const polyMap = buildZhBankTilePhonetics(['他', '是', '谁', '银行'], '他是谁？', 'tā shì shéi?', [
      {
        id: 'w-bank',
        hanzi: '银行',
        pinyin: 'yín háng',
        meaningVi: 'ngân hàng',
        topicId: 1,
        radical: '钅',
        level: 1,
        examples: [],
      } as unknown as WordItem,
    ]);
    expect(polyMap['谁']).toBe('shéi');
    expect(polyMap['银行']).toBe('yín háng');
    // Kiểm tra chấm sai thanh bị từ chối (YL-007)
    expect(gradeChineseInput('nī hāo', '你好', 'nǐ hǎo').ok).toBe(false);

    expect(totalSessions).toBeGreaterThanOrEqual(10);
    expect(totalQuestions).toBeGreaterThanOrEqual(60);
    expect(listenTapCount).toBeGreaterThanOrEqual(4);
    expect(issues).toEqual([]);
  });

  it('2. EN & JA (Tất cả 16 unit × Stages 1–4): 100% phiên học sinh ra tự chấm đúng đáp án & thẻ ghép, listen-tap mang bankTilePhonetics sạch (0 ký tự ɒ)', () => {
    const courses = [
      { lang: 'en' as const, course: ENGLISH_COURSE },
      { lang: 'ja' as const, course: JAPANESE_COURSE },
    ];
    const issues: string[] = [];
    const stats = { en: { sessions: 0, qs: 0, listenTap: 0 }, ja: { sessions: 0, qs: 0, listenTap: 0 } };

    for (const { lang, course } of courses) {
      const extraByStage = new Map<1 | 2 | 3 | 4, LangVocabItem[]>();
      for (const st of [1, 2, 3, 4] as const) {
        extraByStage.set(st, loadDiskLangStageWords(lang, st));
      }
      const allCourseWords = [
        ...course.units.flatMap((u) => u.words),
        ...[1, 2, 3, 4].flatMap((st) => extraByStage.get(st as 1 | 2 | 3 | 4) ?? []),
      ];

      for (const unit of course.units) {
        const extra = extraByStage.get(unit.stage) ?? [];
        const micros = buildLangMicroLessons(unit, extra, lang);
        const stepIndex = Math.min(micros.length, 4);
        const merged = mergeUnitWords(unit, extra);
        const qs = buildLangLessonSession({
          lang,
          unit,
          stepIndex,
          allCourseWords,
          extraStageWords: extra,
          startingLevel: 3,
          seed: unit.id * 97 + stepIndex * 31,
        });
        stats[lang].sessions += 1;
        if (qs.length === 0) {
          issues.push(`${lang.toUpperCase()} u${unit.id}: empty session`);
          continue;
        }
        for (const q of qs) {
          stats[lang].qs += 1;
          if (q.options && q.options.length > 0) {
            const vals = q.options.map((o) => o.value);
            if (new Set(vals).size !== vals.length) {
              issues.push(`${lang.toUpperCase()} u${unit.id} ${q.id} (${q.kind}): duplicate option values`);
            }
            if (!vals.includes(q.answer)) {
              issues.push(`${lang.toUpperCase()} u${unit.id} ${q.id} (${q.kind}): answer "${q.answer}" not in options [${vals.join(', ')}]`);
            }
          }
          if (q.kind === 'listen-tap') {
            stats[lang].listenTap += 1;
            const tileMap = q.bankTilePhonetics ?? {};
            if (Object.keys(tileMap).length === 0) {
              issues.push(`${lang.toUpperCase()} u${unit.id} ${q.id}: listen-tap missing bankTilePhonetics`);
            }
            if (lang === 'en') {
              for (const [k, v] of Object.entries(tileMap)) {
                if (v.includes('ɒ')) {
                  issues.push(`EN u${unit.id} ${q.id}: tile "${k}" phonetic "${v}" contains disallowed British ɒ`);
                }
              }
            }
            const taughtForTiles = micros.slice(0, stepIndex).flatMap((m) => m.words);
            const tiles = splitLangTargetTiles(lang, q.sentenceTarget ?? q.answer, taughtForTiles);
            const joined = tiles.join(lang === 'en' ? ' ' : '');
            const g = gradeLangTargetAnswer(lang, joined, q.sentenceTarget ?? q.answer, q.sentenceReading, q.phonetic);
            if (!g.ok) {
              issues.push(`${lang.toUpperCase()} u${unit.id} ${q.id}: listen-tap tiles "${joined}" failed gradeLangTargetAnswer against "${q.sentenceTarget}"`);
            }
            // Kiểm tra từng tile cần thiết đều tồn tại trong bankTiles
            const poolBag = [...(q.bankTiles ?? [])];
            for (const tok of tiles) {
              const pos = poolBag.indexOf(tok);
              if (pos < 0) {
                issues.push(`${lang.toUpperCase()} u${unit.id} ${q.id}: listen-tap missing tile "${tok}" in bankTiles`);
                break;
              }
              poolBag.splice(pos, 1);
            }
          }
          if (q.kind === 'translate-to-target') {
            const tiles = splitLangTargetTiles(lang, q.sentenceTarget ?? q.answer, merged);
            const joined = tiles.join(lang === 'en' ? ' ' : '');
            const g = gradeLangTargetAnswer(lang, joined, q.sentenceTarget ?? q.answer, q.sentenceReading, q.phonetic);
            if (!g.ok) {
              issues.push(`${lang.toUpperCase()} u${unit.id} ${q.id}: translate-to-target tiles "${joined}" failed gradeLangTargetAnswer against "${q.sentenceTarget}"`);
            }
          }
          if (q.kind === 'translate-to-vi') {
            const g = gradeLangViAnswer(q.sentenceVi ?? q.answer, q.sentenceVi ?? q.answer);
            if (!g.ok) {
              issues.push(`${lang.toUpperCase()} u${unit.id} ${q.id}: translate-to-vi canonical "${q.sentenceVi}" failed gradeLangViAnswer`);
            }
          }
        }
      }
    }

    // Kiểm tra trực tiếp helper buildLangBankTilePhonetics cho cả EN và JA Kanji
    const jaTileMap = buildLangBankTilePhonetics('ja', ['学生', 'です'], [
      { id: 'ja-stu', unitId: 1, text: '学生', reading: 'がくせい', phonetic: 'gakusei', meaningVi: 'học sinh', example: { target: '学生です', vi: 'Là học sinh' } },
      { id: 'ja-desu', unitId: 1, text: 'です', reading: 'です', phonetic: 'desu', meaningVi: 'là', example: { target: '学生です', vi: 'Là học sinh' } },
    ]);
    expect(jaTileMap['学生']).toBe('がくせい · gakusei');
    expect(jaTileMap['です']).toBe('desu');
    expect(gradeLangTargetAnswer('en', 'completely wrong sentence', 'Good morning').ok).toBe(false);
    expect(gradeLangTargetAnswer('ja', 'さようなら', 'こんにちは', 'こんにちは', 'konnichiwa').ok).toBe(false);

    expect(stats.en.sessions).toBe(ENGLISH_COURSE.units.length);
    expect(stats.ja.sessions).toBe(JAPANESE_COURSE.units.length);
    expect(stats.en.listenTap).toBeGreaterThanOrEqual(8);
    expect(stats.ja.listenTap).toBeGreaterThanOrEqual(8);
    expect(issues).toEqual([]);
  });

  it('3. Vòng FSRS + Mistake Sync + Language Isolation cho CẢ 3 ngôn ngữ ZH/EN/JA đồng thời trong cùng DB', async () => {
    // Gieo thẻ + lỗi sai thật cho cả 3 ngôn ngữ
    await addCardToSrs({
      itemId: 'w-001',
      facet: 'vocab',
      hanzi: '你好',
      pinyin: 'nǐ hǎo',
      meaningVi: 'xin chào',
      tags: ['topic-1'],
    });
    await addCardToSrs({
      itemId: 'en-s1-u1-1',
      facet: 'vocab',
      hanzi: 'hello',
      pinyin: '/həˈloʊ/',
      meaningVi: 'xin chào',
      tags: ['en-u1'],
    });
    await addCardToSrs({
      itemId: 'ja-u1-x1',
      facet: 'vocab',
      hanzi: 'こんにちは',
      pinyin: 'konnichiwa',
      meaningVi: 'xin chào',
      tags: ['ja-u1'],
    });
    // Cả trường hợp thẻ không có tiền tố id nhưng có tag lang:en / lang:ja
    await addCardToSrs({
      itemId: 'custom-card-en',
      facet: 'vocab',
      hanzi: 'thank you',
      pinyin: '/ˈθæŋk juː/',
      meaningVi: 'cảm ơn',
      tags: ['lang:en'],
    });
    await addCardToSrs({
      itemId: 'custom-card-ja',
      facet: 'vocab',
      hanzi: 'ありがとう',
      pinyin: 'arigatō',
      meaningVi: 'cảm ơn',
      tags: ['lang:ja'],
    });

    // Ghi lỗi sai thật ở cả 3 ngôn ngữ
    recordMistake({
      id: 'w-001',
      topicId: 1,
      stage: 1,
      hanzi: '你好',
      pinyin: 'nǐ hǎo',
      meaningVi: 'xin chào',
    });
    recordLangMistake('en', {
      id: 'en-s1-u1-1',
      unitId: 1,
      text: 'hello',
      phonetic: '/həˈloʊ/',
      meaningVi: 'xin chào',
      example: { target: 'Hello!', vi: 'Xin chào!' },
    });
    recordLangMistake('ja', {
      id: 'ja-u1-x1',
      unitId: 1,
      text: 'こんにちは',
      phonetic: 'konnichiwa',
      meaningVi: 'xin chào',
      example: { target: 'こんにちは', vi: 'Xin chào' },
    });

    await recordMistakeInFsrs({
      itemId: 'w-001',
      lang: 'zh',
      hanzi: '你好',
      pinyin: 'nǐ hǎo',
      meaningVi: 'xin chào',
      tags: ['topic-1'],
    });
    await recordMistakeInFsrs({
      itemId: 'en-s1-u1-1',
      lang: 'en',
      hanzi: 'hello',
      pinyin: '/həˈloʊ/',
      meaningVi: 'xin chào',
      tags: ['en-u1'],
    });
    await recordMistakeInFsrs({
      itemId: 'ja-u1-x1',
      lang: 'ja',
      hanzi: 'こんにちは',
      pinyin: 'konnichiwa',
      meaningVi: 'xin chào',
      tags: ['ja-u1'],
    });

    // 3a. Tách ngôn ngữ sạch tuyệt đối ở getUnifiedDueCardsForSession
    const zhDue = await getUnifiedDueCardsForSession({ lang: 'zh', limit: 10 });
    const enDue = await getUnifiedDueCardsForSession({ lang: 'en', limit: 10 });
    const jaDue = await getUnifiedDueCardsForSession({ lang: 'ja', limit: 10 });
    expect(zhDue.map((c) => c.itemId)).toEqual(['w-001']);
    expect(enDue.map((c) => c.itemId).sort()).toEqual(['custom-card-en', 'en-s1-u1-1']);
    expect(jaDue.map((c) => c.itemId).sort()).toEqual(['custom-card-ja', 'ja-u1-x1']);

    // 3b. Tách ngôn ngữ sạch tuyệt đối ở pickCardsAtRiskOfForgetting (kể cả thẻ chỉ có tag lang:en / lang:ja!)
    const allCards = await getAllCards();
    const farFutureMs = Date.now() + 30 * 86_400_000;
    const zhRisk = pickCardsAtRiskOfForgetting(allCards, { lang: 'zh', limit: 10, nowMs: farFutureMs }).map((x) => x.card.itemId);
    const enRisk = pickCardsAtRiskOfForgetting(allCards, { lang: 'en', limit: 10, nowMs: farFutureMs }).map((x) => x.card.itemId);
    const jaRisk = pickCardsAtRiskOfForgetting(allCards, { lang: 'ja', limit: 10, nowMs: farFutureMs }).map((x) => x.card.itemId);
    expect(zhRisk).toEqual(['w-001']);
    expect(enRisk.sort()).toEqual(['custom-card-en', 'en-s1-u1-1']);
    expect(jaRisk.sort()).toEqual(['custom-card-ja', 'ja-u1-x1']);

    // 3c. Ôn qua FSRS (resolveMistakeInFsrs -> đủ chuyển State.Review) phải đồng bộ giải lỗi cho CẢ ZH, EN và JA!
    for (const itemId of ['w-001', 'en-s1-u1-1', 'ja-u1-x1']) {
      let resolved = false;
      for (let i = 0; i < 4 && !resolved; i++) {
        const res = await resolveMistakeInFsrs(itemId, true);
        resolved = res.resolved;
      }
      expect(resolved).toBe(true);
    }
    expect(listMistakes().some((m) => m.id === 'w-001')).toBe(false);
    expect(loadLangProgress('en').mistakes.some((m) => m.id === 'en-s1-u1-1')).toBe(false);
    expect(loadLangProgress('ja').mistakes.some((m) => m.id === 'ja-u1-x1')).toBe(false);

    // 3d. Ôn bằng reviewCardAndAward (đường ReviewScreen) trên cả 3 ngôn ngữ -> phải gỡ tag 'mistake' & đồng bộ mistake store!
    recordLangMistake('en', { id: 'en-s1-u1-1', unitId: 1, text: 'hello', phonetic: '/həˈloʊ/', meaningVi: 'xin chào', example: { target: 'Hello!', vi: 'Xin chào!' } });
    recordLangMistake('ja', { id: 'ja-u1-x1', unitId: 1, text: 'こんにちは', phonetic: 'konnichiwa', meaningVi: 'xin chào', example: { target: 'こんにちは', vi: 'Xin chào' } });
    const enErrCard = await recordMistakeInFsrs({ itemId: 'en-s1-u1-1', lang: 'en', hanzi: 'hello', pinyin: '/həˈloʊ/', meaningVi: 'xin chào' });
    const jaErrCard = await recordMistakeInFsrs({ itemId: 'ja-u1-x1', lang: 'ja', hanzi: 'こんにちは', pinyin: 'konnichiwa', meaningVi: 'xin chào' });
    expect(enErrCard?.tags.some((t) => t.startsWith('en-'))).toBe(true);
    expect(jaErrCard?.tags.some((t) => t.startsWith('ja-'))).toBe(true);
    // Thẻ lỗi EN/JA tạo không truyền tags vẫn tự gắn `en-mistake`/`ja-mistake` để ReviewScreen lọc đúng ngôn ngữ
    const enNoTagCard = await recordMistakeInFsrs({ itemId: 'en-notag-probe', lang: 'en', hanzi: 'book', pinyin: '/bʊk/', meaningVi: 'sách' });
    const jaNoTagCard = await recordMistakeInFsrs({ itemId: 'ja-notag-probe', lang: 'ja', hanzi: '本', pinyin: 'ほん · hon', meaningVi: 'sách' });
    expect(enNoTagCard?.tags).toContain('en-mistake');
    expect(jaNoTagCard?.tags).toContain('ja-mistake');

    const cardsAfter = await getAllCards();
    const targets = filterDueCards(cardsAfter, 'all').filter((c) => ['w-001', 'en-s1-u1-1', 'ja-u1-x1'].includes(c.itemId));
    expect(targets.length).toBe(3);
    for (let c of targets) {
      for (let i = 0; i < 3; i++) {
        const r = await reviewCardAndAward(c, 'Easy', 6);
        c = r.card;
      }
      expect(new Date(c.card.due).getTime()).toBeGreaterThan(Date.now());
      expect(c.tags).not.toContain('mistake');
    }
    expect(loadLangProgress('en').mistakes.some((m) => m.id === 'en-s1-u1-1')).toBe(false);
    expect(loadLangProgress('ja').mistakes.some((m) => m.id === 'ja-u1-x1')).toBe(false);

    const logs = await listFsrsReviewLogs();
    expect(logs.length).toBeGreaterThanOrEqual(3);
    const prog = await ensureProgress();
    expect(prog.totalReviews).toBeGreaterThanOrEqual(3);

    // 3e. Attempt log + weakness profile hoạt động đồng đều cho cả ZH, EN, JA (quy tắc ≥3 lỗi qua ≥2 buổi)
    const t0 = Date.now() - 2 * 86_400_000;
    for (const [lang, itemId, diagTag, detail] of [
      ['zh', 'w-001', 'tone-only', '3->4'],
      ['en', 'en-s1-u1-1', 'phonetic-near', 'final-consonant'],
      ['ja', 'ja-u1-x1', 'phonetic-near', 'long-vowel'],
    ] as const) {
      const h1 = await appendAttemptEvent({
        sessionId: `probe_3lang_${lang}_s1`,
        lang,
        itemId,
        kind: 'listen-tap',
        chosen: 'wrong1',
        expected: 'right',
        correct: false,
        diagTag,
        detail,
        responseMs: 2400,
        ts: t0,
      });
      const h2 = await appendAttemptEvent({
        sessionId: `probe_3lang_${lang}_s1`,
        lang,
        itemId: `${itemId}_2`,
        kind: 'listen-tap',
        chosen: 'wrong2',
        expected: 'right',
        correct: false,
        diagTag,
        detail,
        responseMs: 2400,
        ts: t0 + 1000,
      });
      const s2 = await appendAttemptEvent({
        sessionId: `probe_3lang_${lang}_s2`,
        lang,
        itemId: `${itemId}_3`,
        kind: 'listen-tap',
        chosen: 'wrong3',
        expected: 'right',
        correct: false,
        diagTag,
        detail,
        responseMs: 2400,
        ts: t0 + 86_400_000,
      });
      buildSessionDiagnosticSummary([s2], [h1, h2]);
    }
    await flush(50);
    const profiles = await listWeaknessProfiles();
    expect(profiles.some((p) => p.lang === 'zh')).toBe(true);
    expect(profiles.some((p) => p.lang === 'en')).toBe(true);
    expect(profiles.some((p) => p.lang === 'ja')).toBe(true);
  });

  it('4. Màn hình thật DOM (DuoLessonScreen ZH + LangLessonScreen EN/JA + ReviewScreen ZH/EN/JA) mount sạch, không lỗi runtime', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);

    // Mount ZH DuoLessonScreen (vào thẳng câu hỏi với ?autostart=1)
    window.location.hash = '#/duo/unit/1/1?autostart=1';
    const disposeZh = await renderDuoLessonScreen(root, { topicId: 1, lessonIndex: 1, mode: 'unit' });
    await flush();
    expect(root.textContent?.trim().length ?? 0).toBeGreaterThan(20);
    expect(root.querySelector('.ac-question-stage')).not.toBeNull();
    disposeZh();

    // Mount EN LangLessonScreen
    window.location.hash = '#/en/lesson/1/1?autostart=1';
    const disposeEn = await renderLangLessonScreen(root, { lang: 'en', unitId: 1, stepIndex: 1, mode: 'unit' });
    await flush();
    expect(root.textContent?.trim().length ?? 0).toBeGreaterThan(20);
    expect(root.querySelector('.ac-question-stage')).not.toBeNull();
    disposeEn();

    // Mount JA LangLessonScreen
    window.location.hash = '#/ja/lesson/1/1?autostart=1';
    const disposeJa = await renderLangLessonScreen(root, { lang: 'ja', unitId: 1, stepIndex: 1, mode: 'unit' });
    await flush();
    expect(root.textContent?.trim().length ?? 0).toBeGreaterThan(20);
    expect(root.querySelector('.ac-question-stage')).not.toBeNull();
    disposeJa();

    // Gieo 3 thẻ (ZH/EN/JA) -> mở thật ReviewScreen kiểm bộ lọc cả 3 ngôn ngữ
    await addCardToSrs({ itemId: 'w-001', facet: 'vocab', hanzi: '你好', pinyin: 'nǐ hǎo', meaningVi: 'xin chào', tags: ['topic-1'] });
    await addCardToSrs({ itemId: 'en-s1-u1-1', facet: 'vocab', hanzi: 'hello', pinyin: '/həˈloʊ/', meaningVi: 'xin chào', tags: ['en-u1'] });
    await addCardToSrs({ itemId: 'ja-u1-x1', facet: 'vocab', hanzi: 'こんにちは', pinyin: 'konnichiwa', meaningVi: 'xin chào', tags: ['ja-u1'] });
    const disposeRev = await renderReviewScreen(root);
    await flush();
    expect(root.textContent).toContain('Ôn tập thông minh');
    expect(root.querySelector('[data-rv-lang="all"]')).not.toBeNull();
    root.querySelector<HTMLButtonElement>('[data-rv-lang="all"]')?.click();
    expect(root.querySelector('[data-rv-f="all"]')?.textContent).toContain('(3)');
    disposeRev();
    root.remove();
  });
});
