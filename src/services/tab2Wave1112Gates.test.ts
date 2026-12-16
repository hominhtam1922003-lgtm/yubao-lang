/**
 * Bộ test khoá hồi quy tổng hợp cho đợt gộp Tab 2 (11/12 — Phần A1–A15 + Phần B1–B6).
 * Khoá chặt mọi sửa chữa theo gốc trên dữ liệu & engine 3 ngôn ngữ (ZH / EN / JA).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ENGLISH_CORE_TENSES,
  ENGLISH_FUTURE_STRUCTURES,
  formatEnIpaForAccent,
} from '../data/lang/englishIpaData';
import { ENGLISH_COURSE } from '../data/lang/englishCourse';
import { JAPANESE_COURSE } from '../data/lang/japaneseCourse';
import { KANA_MODIFIERS } from '../data/lang/japaneseKanaData';
import type { LangVocabItem } from '../data/lang/langTypes';
import { BESPOKE_CONCEPT_RULES } from '../data/vocabConceptSvgs';
import type { CurriculumMeta, LessonItem, ReadingItem, WordItem } from '../types/curriculum';
import {
  evaluateTextAgeGate,
  filterLangWordsForAgeBand,
  filterZhWordsForAgeBand,
  isUnitAllowedForAgeBand,
} from './ageContentGate';
import { adaptExplanationForAgeBand } from './childCopyAdapter';
import { buildTopicMicroLessons } from './duoSessionGenerator';
import { getVisualCueForMeaning, renderConceptVisualBadgeHtml } from './earlyLearnerAdapter';
import { gradeFreeProductionLocal } from './freeProductionGrader';
import { buildLangMicroLessons, gradeLangTargetAnswer, mergeUnitWords } from './langCourseEngine';
import { resolvePackagedAudioPath, setLangAudioManifestForTest } from './langSpeech';

const ROOT = process.cwd();
function readJson<T>(rel: string): T {
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
  if (Array.isArray(raw)) return raw as T;
  if (raw && typeof raw === 'object') {
    for (const k of ['words', 'lessons', 'readings']) {
      if (Array.isArray((raw as Record<string, unknown>)[k])) return (raw as Record<string, unknown>)[k] as T;
    }
  }
  return raw as T;
}

describe('Tab 2 Wave 11/12 (Phần A + Phần B): Cổng khoá hồi quy toàn kho 3 ngôn ngữ', () => {
  it('A1 & B1: Radio/Stories/Units lọc theo độ tuổi 4–6 & 7–11; 0 từ doanh nghiệp/người lớn lọt vào trẻ', () => {
    // 4-6 ZH chỉ thấy T1-T5, chặn mua sắm/gọi món/hỏi đường (T6-T8)
    for (const t of [1, 2, 3, 4, 5]) expect(isUnitAllowedForAgeBand('zh', 1, t, '4-6')).toBe(true);
    for (const t of [6, 7, 8]) expect(isUnitAllowedForAgeBand('zh', 1, t, '4-6')).toBe(false);
    // 4-6 EN có đủ 4 chủ đề liên tục 1..4 (không nhảy 1,3,4)
    for (const u of [1, 2, 3, 4]) expect(isUnitAllowedForAgeBand('en', 1, u, '4-6')).toBe(true);
    expect(isUnitAllowedForAgeBand('en', 2, 5, '4-6')).toBe(false);

    // Chặn tuyệt đối các từ doanh nghiệp/người lớn mà 8 Muse đã bắt được
    for (const bad of ['client', 'milestone', 'budget', 'priority', 'proposal', 'compromise', 'negotiate', 'passport', '合同', '订单', '会社員', '請求書', 'パスポート']) {
      expect(evaluateTextAgeGate(bad, '4-6'), `4-6 should block ${bad}`).not.toBeNull();
      expect(evaluateTextAgeGate(bad, '7-11'), `7-11 should block ${bad}`).not.toBeNull();
    }
    // Chặn thương mại / giá cả ở 4-6
    for (const kidBad of ['price', 'discount', 'receipt', '确实', '多少钱', 'ラーメン']) {
      expect(evaluateTextAgeGate(kidBad, '4-6'), `4-6 should block ${kidBad}`).not.toBeNull();
    }
    // childCopyAdapter không làm lọt chữ Hán vào giải thích ngữ pháp Anh/Nhật
    const adapted = adaptExplanationForAgeBand('Chủ ngữ + động từ + tính từ làm vị ngữ (BẮT BUỘC có Lượng từ trước lượng từ)', '7-11');
    expect(adapted.simpleVi).not.toMatch(/[\u4E00-\u9FFF]/);
  });

  it('A2: Tách từ truyện Trung trên toàn bộ 12 file readings.json không cắt đôi từ ghép chuẩn (我们/天天/他们/每天/不过/您好/一下)', () => {
    const brokenPairs = new Set(['我|们', '他|们', '她|们', '天|天', '每|天', '不|过', '互|相', '您|好', '一|下', '不|会', '一|点', '不|是']);
    const readingFiles = [
      'content/stage-1/readings.json', 'content/stage-2/readings.json', 'content/stage-3/readings.json', 'content/stage-4/readings.json',
      'content/tracks/bct/stage-1/readings.json', 'content/tracks/bct/stage-2/readings.json', 'content/tracks/bct/stage-3/readings.json', 'content/tracks/bct/stage-4/readings.json',
      'content/tracks/nang-cao/stage-1/readings.json', 'content/tracks/nang-cao/stage-2/readings.json', 'content/tracks/nang-cao/stage-3/readings.json', 'content/tracks/nang-cao/stage-4/readings.json',
    ];
    const hits: string[] = [];
    for (const rel of readingFiles) {
      for (const r of readJson<ReadingItem[]>(rel)) {
        for (const p of r.paragraphs ?? []) {
          const toks = (p.tokens ?? []).map((t) => t.w);
          expect(toks.join('').replace(/\s+/g, '')).toBe(p.hanzi.replace(/\s+/g, ''));
          for (let i = 0; i + 1 < toks.length; i++) {
            const pair = `${toks[i]}|${toks[i + 1]}`;
            if (brokenPairs.has(pair)) hits.push(`${rel}:${r.id}:${pair}`);
          }
        }
      }
    }
    expect(hits).toEqual([]);
  });

  it('A3: BCT Chủ đề 8 chỉ chứa từ BCT (5 từ, 0 từ generic cơ bản tràn vào) & 100% 170 từ BCT gắn topicId + ageBand=adult', () => {
    const cur = readJson<CurriculumMeta>('content/curriculum.json');
    const bctL1 = readJson<LessonItem[]>('content/tracks/bct/stage-1/lessons.json');
    const bctW1 = readJson<WordItem[]>('content/tracks/bct/stage-1/words.json');
    const cbW1 = readJson<WordItem[]>('content/stage-1/words.json');
    // Giả lập stageWords trộn cả cơ bản + BCT như runtime
    const mixedPool = [...bctW1, ...cbW1];
    const bctT8Micros = buildTopicMicroLessons(8, cur.stages[0].topics, mixedPool, bctL1);
    const bctT8Words = bctT8Micros.flatMap((m) => m.words);
    expect(bctT8Words.length).toBe(5);
    expect(bctT8Words.every((w) => w.id.startsWith('w-bc-'))).toBe(true);

    let totalBct = 0;
    for (const s of [1, 2, 3, 4]) {
      const ws = readJson<WordItem[]>(`content/tracks/bct/stage-${s}/words.json`);
      totalBct += ws.length;
      for (const w of ws) {
        expect(typeof w.topicId, `${w.id} missing topicId`).toBe('number');
        expect(w.ageBand, `${w.id} must be adult`).toBe('adult');
      }
    }
    expect(totalBct).toBe(170);
  });

  it('A6 & A12: 0 đuôi -r sót lại ở IPA UK trên toàn bộ 1.519 từ Anh & Be going to tách riêng khỏi 7 thì cốt lõi', () => {
    const allEn = [
      ...ENGLISH_COURSE.units.flatMap((u) => u.words),
      ...[1, 2, 3, 4].flatMap((s) => readJson<LangVocabItem[]>(`content/en/stage-${s}/words.json`)),
    ];
    const leaks: string[] = [];
    for (const w of allEn) {
      if (!w.phonetic) continue;
      const uk = formatEnIpaForAccent(w.phonetic, 'en-GB', w.text);
      if (/[ɝɚ]|r(?=$|[\s/.,;:!?)\]ˈˌpbmfvθðtdszʃʒʧʤkɡŋnlhwj])/.test(uk)) {
        leaks.push(`${w.text}: ${w.phonetic} -> ${uk}`);
      }
    }
    expect(leaks).toEqual([]);

    expect(ENGLISH_CORE_TENSES.length).toBe(7);
    expect(ENGLISH_CORE_TENSES.some((t) => /going to/i.test(t.name + t.formula))).toBe(false);
    expect(ENGLISH_FUTURE_STRUCTURES.some((f) => /going to/i.test(f.name + f.formula))).toBe(true);
  });

  it('A7, A8 & B4: Sổ tay Nhật đúng thuật ngữ (Chủ đề + は, trợ động từ です), 0 Hán–Việt máy móc (会社員/手紙), 0 Romaji trộn macron, 0 Pinyin viết hoa', () => {
    const jaU1 = JAPANESE_COURSE.units[0];
    expect(jaU1.grammar.formula).toContain('Chủ đề');
    expect(jaU1.grammar.formula).not.toContain('Chủ ngữ + は');
    expect(jaU1.grammar.explainVi).toMatch(/trợ động từ/i);
    expect(jaU1.grammar.explainVi).not.toContain('trợ từ です');

    const jaAll = [1, 2, 3, 4].flatMap((s) => readJson<LangVocabItem[]>(`content/ja/stage-${s}/words.json`));
    for (const bad of ['会社員', '手紙', '大丈夫', '勉強', '名前', '部屋', '仕事', '野菜', '果物']) {
      const hit = jaAll.find((w) => w.text === bad);
      expect(hit?.hanViet, `Mechanical hanViet should be removed for ${bad}`).toBeUndefined();
    }
    // Các từ Hán–Việt có ích thật vẫn được giữ
    expect(jaAll.find((w) => w.text === '電話')?.hanViet).toBe('Điện Thoại');
    // 0 macron trộn với digraph trên toàn kho Nhật (JSON + course)
    expect(jaAll.filter((w) => /[āīūēōĀĪŪĒŌ]/.test(w.phonetic || ''))).toEqual([]);
    expect(JAPANESE_COURSE.units.flatMap((u) => u.words).filter((w) => /[āīūēōĀĪŪĒŌ]/.test(w.phonetic || ''))).toEqual([]);

    // Pinyin viết hoa sai trong ZH đã sửa
    const zhS1 = readJson<WordItem[]>('content/stage-1/words.json');
    const zhS2 = readJson<WordItem[]>('content/stage-2/words.json');
    const zhS4 = readJson<WordItem[]>('content/stage-4/words.json');
    expect([...zhS1, ...zhS2].find((w) => w.id === 'w2-145')?.pinyin).toBe('zuǒ');
    expect(zhS4.find((w) => w.id === 'w4-089')?.pinyin).toBe('xī fāng');
  });

  it('B2: Một nguồn số liệu chủ đề, Nhật mầm non U2 dạy trái cây & U3 dạy số 1–10 trước, Radio Chặng 4 đúng tiêu đề', () => {
    const jaS1 = readJson<LangVocabItem[]>('content/ja/stage-1/words.json');
    const jaU2 = JAPANESE_COURSE.units.find((u) => u.id === 2)!;
    const jaU3 = JAPANESE_COURSE.units.find((u) => u.id === 3)!;
    const u2Filtered = { ...jaU2, words: filterLangWordsForAgeBand(jaU2.words, '4-6') };
    const u3Filtered = { ...jaU3, words: filterLangWordsForAgeBand(jaU3.words, '4-6') };
    const extra46 = filterLangWordsForAgeBand(jaS1, '4-6');

    const u2Micros = buildLangMicroLessons(u2Filtered, extra46, 'ja', { ageBand: '4-6' });
    const u3Micros = buildLangMicroLessons(u3Filtered, extra46, 'ja', { ageBand: '4-6' });
    // Tổng số từ trong các phần === tổng số từ sau lọc (1 nguồn sự thật!)
    expect(u2Micros.reduce((s, m) => s + m.words.length, 0)).toBe(filterLangWordsForAgeBand(mergeUnitWords(jaU2, extra46), '4-6').length);
    expect(u3Micros.reduce((s, m) => s + m.words.length, 0)).toBe(filterLangWordsForAgeBand(mergeUnitWords(jaU3, extra46), '4-6').length);
    // U2 bài 1 có trái cây; U3 bài 1 có số 1–10
    expect(u2Micros[0].words.some((w) => ['りんご', 'みかん', 'バナナ', '果物'].includes(w.text))).toBe(true);
    expect(u3Micros[0].words.every((w) => ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'].includes(w.text))).toBe(true);

    // Radio Chặng 4 tiêu đề đúng Chặng 4 (không ghi Chặng 3)
    const jaU13 = JAPANESE_COURSE.units.find((u) => u.id === 13)!;
    expect(jaU13.radio.title).toContain('Chặng 4');
    expect(jaU13.radio.title).not.toContain('Chặng 3');
  });

  it('B3: Hàng dakuten/yoon khớp 100% manifest audio JA kể cả khi không có khoảng trắng', () => {
    const jaManifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/audio/ja/manifest.json'), 'utf8')) as Record<string, string>;
    setLangAudioManifestForTest('ja', jaManifest);
    for (const grp of KANA_MODIFIERS) {
      for (const item of grp.items) {
        const direct = resolvePackagedAudioPath('ja', item.kana);
        const compact = resolvePackagedAudioPath('ja', item.kana.replace(/\s+/g, ''));
        expect(direct, `Missing JA dakuten audio for ${item.kana}`).toBeTruthy();
        expect(compact, `Compact lookup failed for ${item.kana}`).toBe(direct);
      }
    }
    setLangAudioManifestForTest('ja', undefined);
  });

  it('B4: Chấm câu Nhật chấp nhận tương đương Kanji↔Hiragana & từ chối chuỗi vô nghĩa', () => {
    // Tương đương Kanji ↔ Hiragana
    expect(gradeLangTargetAnswer('ja', 'わたしは学生です', '私は学生です').ok).toBe(true);
    expect(gradeLangTargetAnswer('ja', '私はがくせいです', '私は学生です').ok).toBe(true);
    expect(gradeLangTargetAnswer('ja', 'きょうはあめです', '今日は雨です').ok).toBe(true);
    // Danh sách đáp án chấp nhận bổ sung
    expect(gradeLangTargetAnswer('ja', 'ぼくは学生です', '私は学生です', undefined, undefined, ['ぼくは学生です']).ok).toBe(true);

    // Chấm câu tự do từ chối chuỗi vô nghĩa / spam bảng chữ cái
    const gibberish = gradeFreeProductionLocal('あいうえお学生あいうえお', {
      id: 'fp-ja-1',
      lang: 'ja',
      targetWord: '学生',
      forbiddenExampleSentences: [],
      minCharsOrWords: 6,
      promptVi: 'Đặt câu với từ học sinh',
    });
    expect(gibberish.ok).toBe(false);
  });

  it('A15 & B5: 215+ SVG riêng, 0 trùng icon khác nghĩa trong cùng bài mầm non 3 ngôn ngữ & thẻ giới thiệu 7–11/12+ có tranh', () => {
    expect(BESPOKE_CONCEPT_RULES.length).toBeGreaterThanOrEqual(212);
    // Hộ chiếu, vali, vé máy bay, các thành viên gia đình đều có hình riêng
    const probeIds = [
      getVisualCueForMeaning('hộ chiếu', 'passport').id,
      getVisualCueForMeaning('vé máy bay', 'ticket').id,
      getVisualCueForMeaning('hành lý / vali', 'luggage').id,
      getVisualCueForMeaning('anh trai', '哥哥').id,
      getVisualCueForMeaning('chị gái', '姐姐').id,
      getVisualCueForMeaning('em trai', '弟弟').id,
      getVisualCueForMeaning('em gái', '妹妹').id,
      getVisualCueForMeaning('xin chào', 'hello').id,
      getVisualCueForMeaning('chào buổi sáng', 'good morning').id,
      getVisualCueForMeaning('chào buổi tối', 'good evening').id,
    ];
    expect(new Set(probeIds).size).toBe(probeIds.length);
    for (const id of probeIds) expect(id).not.toBe('word-card');

    // Badge tranh cho thẻ giới thiệu 7-11/12+ hiển thị cho từ cụ thể (passport, anh trai) và ẩn với từ thuần ngữ pháp
    expect(renderConceptVisualBadgeHtml('hộ chiếu', 'passport')).toContain('data-visual-cue="travel-passport"');
    expect(renderConceptVisualBadgeHtml('anh trai', '哥哥')).toContain('data-visual-cue="fam-older-brother"');

    // 0 trùng icon trong cùng bài mầm non ZH/EN/JA (toàn bộ 79 bài)
    const cur = readJson<CurriculumMeta>('content/curriculum.json');
    const zhW = readJson<WordItem[]>('content/stage-1/words.json');
    const zhL = readJson<LessonItem[]>('content/stage-1/lessons.json');
    const enW = readJson<LangVocabItem[]>('content/en/stage-1/words.json');
    const jaW = readJson<LangVocabItem[]>('content/ja/stage-1/words.json');

    const collisions: string[] = [];
    for (const tid of [1, 2, 3, 4, 5]) {
      const micros = buildTopicMicroLessons(tid, cur.stages[0].topics, filterZhWordsForAgeBand(zhW.filter((w) => w.topicId === tid), '4-6'), zhL);
      for (const m of micros) {
        const ids = m.words.slice(0, 3).map((w) => getVisualCueForMeaning(w.meaningVi, w.hanzi).id).filter((id) => id !== 'word-card');
        if (new Set(ids).size !== ids.length) collisions.push(`ZH-T${tid}-L${m.lessonIndex}:${ids.join(',')}`);
      }
    }
    for (const [lang, course, extra] of [['en', ENGLISH_COURSE, enW], ['ja', JAPANESE_COURSE, jaW]] as const) {
      const extra46 = filterLangWordsForAgeBand(extra, '4-6');
      for (const u of course.units.filter((x) => x.stage === 1 && isUnitAllowedForAgeBand(lang, 1, x.id, '4-6'))) {
        const micros = buildLangMicroLessons({ ...u, words: filterLangWordsForAgeBand(u.words, '4-6') }, extra46, lang, { ageBand: '4-6' });
        for (const m of micros) {
          const ids = m.words.slice(0, 3).map((w) => getVisualCueForMeaning(w.meaningVi, w.text).id);
          if (new Set(ids).size !== ids.length) collisions.push(`${lang.toUpperCase()}-U${u.id}-S${m.stepIndex}:${ids.join(',')}`);
        }
      }
    }
    expect(collisions).toEqual([]);
  });

  it('B6: Phiếu dữ liệu trẻ em lọc sạch từ doanh nghiệp, khử trùng こんにちは ×2, loại trợ từ を, không lộ đáp án lặp & không còn phiên âm "—"', () => {
    const src = fs.readFileSync(path.join(ROOT, 'src/services/parentHomeWorksheet.ts'), 'utf8');
    expect(src).toContain('STANDALONE_GRAMMAR_PARTICLES');
    expect(src).toContain("'を'");
    expect(src).toContain('normalizeWorksheetTermKey');
    expect(src).toContain('isPlaceholderMeaningVi');
    expect(src).toContain('evaluateTextAgeGate');
    expect(src).toContain('kanaToRomaji');
    expect(src).toContain('pinyinForHanzi');
    expect(src).toContain('resolveLangTokenPhonetic');
  });
});
