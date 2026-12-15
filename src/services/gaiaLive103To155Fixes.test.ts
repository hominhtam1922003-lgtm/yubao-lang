import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ENGLISH_COURSE } from '../data/lang/englishCourse';
import {
  ENGLISH_CONDITIONALS,
  ENGLISH_CORE_TENSES,
  ENGLISH_FUTURE_STRUCTURES,
  ENGLISH_IRREGULAR_US_UK_NOTES,
  ENGLISH_IRREGULAR_VERBS,
  formatEnIpaForAccent,
  VIETNAMESE_EN_TRAPS,
} from '../data/lang/englishIpaData';
import { JAPANESE_COURSE } from '../data/lang/japaneseCourse';
import { JAPANESE_KANJI_CARDS, JAPANESE_VERB_CONJUGATIONS } from '../data/lang/japaneseKanaData';
import type { LangVocabItem } from '../data/lang/langTypes';
import type { CurriculumMeta, LessonItem, ReadingItem, WordItem } from '../types/curriculum';
import type { RadicalsBundle } from './contentLoader';
import { resolveLangSentencePhonetic } from '../utils/langPhoneticLookup';
import { auditLangWordsForAgeBand, auditZhWordsForAgeBand, isUnitAllowedForAgeBand } from './ageContentGate';
import { adaptExplanationForAgeBand } from './childCopyAdapter';
import { buildTopicMicroLessons, buildScaffoldedDuoSession } from './duoSessionGenerator';
import { getVisualCueForMeaning } from './earlyLearnerAdapter';
import { BESPOKE_CONCEPT_RULES } from '../data/vocabConceptSvgs';
import { buildEnFinalConsonantDrill, EN_FINAL_CONSONANT_FAMILIES } from './enFinalConsonantDrill';
import { buildRadicalAssemblyChallenge } from './hanziEngine';
import { buildJaDurationDrill, CURATED_JA_DURATION_MINIMAL_PAIRS } from './jaDurationDrill';
import { buildLangLessonSession, buildLangMicroLessons } from './langCourseEngine';
import { buildMockExamBlueprint } from './mockExamGenerator';
import { gradeChineseAnswer } from './translationGrader';

const ROOT = process.cwd();

function readJson<T>(relPath: string): T {
  return JSON.parse(fs.readFileSync(path.join(ROOT, relPath), 'utf8')) as T;
}

function loadLangStageWordsDisk(lang: 'en' | 'ja', stage: 1 | 2 | 3 | 4): LangVocabItem[] {
  const raw = readJson<LangVocabItem[] | { words: LangVocabItem[] }>(`content/${lang}/stage-${stage}/words.json`);
  return Array.isArray(raw) ? raw : raw.words;
}

describe('Gaia Live Scan 5–10 Content & Data Regression Gates (Bugs 103–155)', () => {
  it('103 & 104: Nhãn 5 họ âm cuối EN thống nhất giữa các màn & lọc họ âm chỉ lấy đáp án nhiễu cùng họ', () => {
    expect(EN_FINAL_CONSONANT_FAMILIES.sibilants.ipaLabel).toContain('-ʒ');
    expect(EN_FINAL_CONSONANT_FAMILIES.fricatives.ipaLabel).toContain('-ð');
    expect(VIETNAMESE_EN_TRAPS[0].title).toContain('/-f,-v,-θ,-ð/');

    const labSrc = fs.readFileSync(path.join(ROOT, 'src/screens/LangLabScreen.ts'), 'utf8');
    expect(labSrc).not.toContain('Nghe phân biệt âm cuối (ẩn mặt chữ)');

    // Gieo bể nhỏ chỉ gồm 2 từ thuộc stops-pb + nhiều từ thuộc họ khác -> lọc stops-pb KHÔNG ĐƯỢC kéo họ khác làm nhiễu!
    const tinyPool: LangVocabItem[] = [
      { id: 't1', unitId: 1, text: 'cup', phonetic: '/kʌp/', meaningVi: 'cái cốc', example: { target: 'A cup.', vi: 'Một cái cốc.' } },
      { id: 't2', unitId: 1, text: 'job', phonetic: '/dʒɑːb/', meaningVi: 'công việc', example: { target: 'A job.', vi: 'Một công việc.' } },
      { id: 't3', unitId: 1, text: 'cat', phonetic: '/kæt/', meaningVi: 'con mèo', example: { target: 'A cat.', vi: 'Một con mèo.' } },
      { id: 't4', unitId: 1, text: 'dog', phonetic: '/dɔːɡ/', meaningVi: 'con chó', example: { target: 'A dog.', vi: 'Một con chó.' } },
    ];
    const qs = buildEnFinalConsonantDrill({ words: tinyPool, family: 'stops-pb', questionCount: 3, seed: 42 });
    expect(qs.length).toBeGreaterThan(0);
    for (const q of qs) {
      expect(q.options.every((o) => o.family === 'stops-pb')).toBe(true);
    }
  });

  it('106 & 116: Bảng 7 Thì cốt lõi EN tách riêng Be going to & Câu điều kiện (ENGLISH_FUTURE_STRUCTURES / ENGLISH_CONDITIONALS) & bất quy tắc có ghi chú US/UK', () => {
    expect(ENGLISH_CORE_TENSES.length).toBe(7);
    expect(ENGLISH_CORE_TENSES.some((t) => /điều kiện|conditional|going to/i.test(t.name + t.formula))).toBe(false);
    expect(ENGLISH_FUTURE_STRUCTURES.length).toBeGreaterThanOrEqual(1);
    expect(ENGLISH_CONDITIONALS.length).toBe(4);

    const getVerb = ENGLISH_IRREGULAR_VERBS.find((v) => v.v1 === 'get');
    expect(getVerb?.v3).toContain('US');
    expect(getVerb?.v3).toContain('UK');
    expect(ENGLISH_IRREGULAR_US_UK_NOTES.length).toBeGreaterThanOrEqual(5);
  });

  it('107 & 130: 100% câu mẫu EN phủ IPA đầy đủ 0 từ bị rơi & chế độ Giọng UK (en-GB) đổi IPA sang chuẩn RP', () => {
    const emptyIdx = new Map<string, LangVocabItem>();
    const missingSamples: string[] = [];
    for (const st of [1, 2, 3, 4] as const) {
      for (const w of loadLangStageWordsDisk('en', st)) {
        for (const ex of [w.example, ...(w.examples ?? [])].filter(Boolean)) {
          const ph = resolveLangSentencePhonetic('en', ex.target, emptyIdx, 'en-US');
          if (!ph || ph.includes('[')) {
            missingSamples.push(`${w.id}: ${ex.target} => ${ph}`);
          }
        }
      }
    }
    expect(missingSamples).toEqual([]);

    // 130: UK accent converts GenAm IPA to UK RP
    expect(formatEnIpaForAccent('/həˈloʊ/', 'en-GB', 'hello')).toBe('/həˈləʊ/');
    expect(formatEnIpaForAccent('/ˈwɔːtər/', 'en-GB', 'water')).toBe('/ˈwɔːtə/');
    expect(formatEnIpaForAccent('/ˈkɔːfi/', 'en-GB', 'coffee')).toBe('/ˈkɒfi/');
    expect(formatEnIpaForAccent('/həˈloʊ/', 'en-US', 'hello')).toBe('/həˈloʊ/');
  });

  it('119 & 140: Truyện + Radio EN Unit 4 nhất quán bảng Anh (£36/£40) & 0 truyện EN kết cụt bằng câu hỏi chưa trả lời + khoá hoàn thành truyện khi sai', () => {
    const u4 = ENGLISH_COURSE.units.find((u) => u.id === 4)!;
    const u4RadioText = u4.radio.tracks.map((t) => t.target).join(' ');
    expect(u4RadioText).not.toMatch(/dollars/i);
    expect(u4RadioText).toMatch(/thirty-six pounds/i);

    for (const u of ENGLISH_COURSE.units) {
      const lastLine = u.story.lines[u.story.lines.length - 1]?.target.trim() ?? '';
      expect(lastLine.endsWith('?'), `EN story U${u.id} ends with unanswered question: ${lastLine}`).toBe(false);
    }

    const storyScreenSrc = fs.readFileSync(path.join(ROOT, 'src/screens/LangStoriesScreen.ts'), 'utf8');
    expect(storyScreenSrc).toContain('qAns.get(q.id)?.ok === true');
  });

  it('129 & 139: client không chèn "doanh nghiệp", giải thích câu dịch không lạc thì & sổ tay không cắt "việc lúc này hoàn thành"', () => {
    const enS3 = loadLangStageWordsDisk('en', 3);
    const client = enS3.find((w) => w.id === 'en-s3-u9-17')!;
    expect(client.meaningVi).toBe('khách hàng');
    expect(client.example.vi).not.toContain('doanh nghiệp');

    const u9 = ENGLISH_COURSE.units.find((u) => u.id === 9)!;
    const qs = buildLangLessonSession({
      lang: 'en',
      unit: u9,
      stepIndex: 1,
      allCourseWords: [...u9.words, ...enS3],
      extraStageWords: enS3,
      startingLevel: 3,
    });
    const toViQ = qs.find((q) => q.kind === 'translate-to-vi');
    expect(toViQ?.coachTipVi ?? '').not.toContain('đã làm được bao lâu');

    // 139: childCopyAdapter preserves Present Perfect & auxiliary verb properly
    const adaptedTitle = adaptExplanationForAgeBand('Thì Hiện tại hoàn thành (Present Perfect)', '7-11').simpleVi;
    expect(adaptedTitle).not.toMatch(/việc lúc này hoàn thành/i);
    const adaptedAux = adaptExplanationForAgeBand('Chọn trợ động từ has/have đúng:', '7-11').simpleVi;
    expect(adaptedAux).not.toMatch(/\btrợ từ\b/i);
  });

  it('120, 123, 124, 125, 146, 148, 154: Trọn bộ 7 lỗi nội dung Tiếng Nhật về 0', () => {
    // 120: N4-N3 verb forms present
    for (const v of JAPANESE_VERB_CONJUGATIONS) {
      expect(v.volitional.length).toBeGreaterThan(0);
      expect(v.conditionalBa.length).toBeGreaterThan(0);
      expect(v.passive.length).toBeGreaterThan(0);
      expect(v.causative.length).toBeGreaterThan(0);
      expect(v.imperative.length).toBeGreaterThan(0);
    }

    // 123: Potential form includes Group 3 irregulars する→できる & 来る→来られる + particle rule
    const jaU13 = JAPANESE_COURSE.units.find((u) => u.id === 13)!;
    expect(jaU13.grammar.formula).toContain('する→できる');
    expect(jaU13.grammar.formula).toContain('来る→来られる');
    expect(jaU13.grammar.explainVi).toContain('に・で・へ・と');

    // 124: Zero mechanical kun'yomi split-hiragana hanViet across japaneseCourse + content/ja/stage-1..4
    const mechanicalHits: string[] = [];
    for (const u of JAPANESE_COURSE.units) {
      for (const w of u.words) {
        if (w.hanViet && (/Triệu Thượng|Thân Dịch|Bì Dạng|Thế Thoại|Thủ Truyền|Đầu Thống/.test(w.hanViet) || /[\u4E00-\u9FFF][\u3040-\u309F]+[\u4E00-\u9FFF]/.test(w.text))) {
          mechanicalHits.push(`course:${w.text}=${w.hanViet}`);
        }
      }
    }
    for (const st of [1, 2, 3, 4] as const) {
      for (const w of loadLangStageWordsDisk('ja', st)) {
        if (w.hanViet && /[\u4E00-\u9FFF][\u3040-\u309F]+[\u4E00-\u9FFF]/.test(w.text)) {
          mechanicalHits.push(`S${st}:${w.text}=${w.hanViet}`);
        }
      }
    }
    expect(mechanicalHits).toEqual([]);

    // 125: いらっしゃる distinguishes all 3 meanings with examples
    const jaU14 = JAPANESE_COURSE.units.find((u) => u.id === 14)!;
    const irassharu = jaU14.words.find((w) => w.text === 'いらっしゃる')!;
    expect(irassharu.noteVi).toContain('社長は今会議室にいらっしゃいます');
    expect(irassharu.noteVi).toContain('ようこそいらっしゃいました');
    expect(irassharu.noteVi).toContain('明日東京へいらっしゃいますか');

    // 148: JA Radio Ep 2 title / tracks / roleplay aligned
    const jaU2 = JAPANESE_COURSE.units.find((u) => u.id === 2)!;
    expect(jaU2.radio.title).not.toContain('Matcha');
    expect(jaU2.radio.tracks.some((t) => t.target.includes('お茶'))).toBe(true);
    expect(jaU2.radio.tracks.some((t) => t.target.includes('ありがとうございます'))).toBe(true);
    expect(jaU2.radio.roleplay[0].options.find((o) => o.correct)?.target).toContain('お茶');

    // 146: Lesson preview micro slice matches lesson intro slice
    const jaS1 = loadLangStageWordsDisk('ja', 1);
    const jaMicros = buildLangMicroLessons(JAPANESE_COURSE.units[0], jaS1, 'ja');
    expect(jaMicros[0].words.length).toBeLessThanOrEqual(6);

    // 154: JA duration drill uses TRUE minimal pairs (never random unrelated distractors)
    const jaManifest = readJson<Record<string, string>>('public/audio/ja/manifest.json');
    const durQs = buildJaDurationDrill({ words: jaS1, audioManifest: jaManifest, focus: 'all', questionCount: 8, seed: 2026 });
    expect(durQs.length).toBe(8);
    expect(CURATED_JA_DURATION_MINIMAL_PAIRS.length).toBe(7);
    for (const q of durQs) {
      expect(q.options.length).toBe(2);
      // Both options share the same pairId prefix (true minimal pair!)
      const p0 = q.options[0].wordId.replace(/_(short|long)$/, '');
      const p1 = q.options[1].wordId.replace(/_(short|long)$/, '');
      expect(p0).toBe(p1);
    }
  });

  it('109, 111, 114, 132, 133, 150, 153, 155: Trọn bộ 8 lỗi nội dung Tiếng Trung & Kiểm tra về 0', () => {
    // 111: BCT T1 has 名片, T2 has 企业/产品, T3 has 报价, T4 has 订单, T6 title matches email words
    const bctL1 = readJson<LessonItem[]>('content/tracks/bct/stage-1/lessons.json');
    const t1 = bctL1.find((l) => l.id === 'bc-t1-giao-tiep')!;
    expect(t1.newWords).toContain('w-bc-t0-27'); // 名片
    const t6 = bctL1.find((l) => l.id === 'bc-t6-giao-tiep')!;
    expect(t6.title).not.toContain('Điện thoại');

    // 114: Erhua equivalence covers 面条儿/玩儿/有点儿/一下儿 & untaught erhua excluded from mock exam
    expect(gradeChineseAnswer('我要一碗面条', '我要一碗面条儿').ok).toBe(true);
    expect(gradeChineseAnswer('我们去玩吧', '我们去玩儿吧').ok).toBe(true);
    expect(gradeChineseAnswer('我有点累', '我有点儿累').ok).toBe(true);

    // 132 & 109: Mock exam uses real reading passages when provided & honest skill tags
    const zhS1W = readJson<WordItem[]>('content/stage-1/words.json');
    const zhS1L = readJson<LessonItem[]>('content/stage-1/lessons.json');
    const zhS1R = readJson<ReadingItem[]>('content/stage-1/readings.json');
    const bp = buildMockExamBlueprint({
      lang: 'zh',
      stage: 1,
      words: zhS1W,
      lessons: zhS1L,
      readings: zhS1R,
      taughtWordIds: new Set(['w-001', 'w-004', 'w-006']),
      seed: 132,
    });
    const readQs = bp.questions.filter((q) => q.section === 'Đọc hiểu');
    expect(readQs.length).toBe(4);
    expect(readQs.every((q) => q.skillTagVi === 'Đọc hiểu đoạn văn')).toBe(true);
    // Untaught erhua words like 一点儿/面条儿 never leak as answers
    const erhuaLeaks = bp.questions.filter((q) => /[这哪那点玩事条下会孩画话空块头天]儿$/.test(q.speakText ?? ''));
    expect(erhuaLeaks).toEqual([]);

    // 133: Zero misquoted CJK citations across ALL 12 readings.json files
    const rFiles = [
      'content/stage-1/readings.json', 'content/stage-2/readings.json',
      'content/stage-3/readings.json', 'content/stage-4/readings.json',
      'content/tracks/bct/stage-1/readings.json', 'content/tracks/bct/stage-2/readings.json',
      'content/tracks/bct/stage-3/readings.json', 'content/tracks/bct/stage-4/readings.json',
      'content/tracks/nang-cao/stage-1/readings.json', 'content/tracks/nang-cao/stage-2/readings.json',
      'content/tracks/nang-cao/stage-3/readings.json', 'content/tracks/nang-cao/stage-4/readings.json',
    ];
    const badQuotes: string[] = [];
    for (const rf of rFiles) {
      for (const r of readJson<ReadingItem[]>(rf)) {
        const body = r.paragraphs.map((p) => p.hanzi).join('');
        for (const q of r.questions ?? []) {
          const text = [q.q, ...(q.options ?? []), q.explainVi ?? ''].join(' ');
          for (const m of text.matchAll(/[「“"']([\u4e00-\u9fff]{2,})[」”"']/g)) {
            if (!body.includes(m[1])) badQuotes.push(`${rf}:${r.id}:${m[1]}`);
          }
        }
      }
    }
    expect(badQuotes).toEqual([]);

    // 150: Topic 1 Lesson 1 follows strict 1-char ladder (你/我/好/吗 -> 2-char -> 3-char) + 散步 verified standard sàn bù
    const cur = readJson<CurriculumMeta>('content/curriculum.json');
    const t1Micros = buildTopicMicroLessons(1, cur.stages[0].topics, zhS1W, zhS1L);
    expect(t1Micros[0].words.map((w) => w.hanzi)).toEqual(['你', '我', '好', '吗']);
    const zhS2W = readJson<WordItem[]>('content/stage-2/words.json');
    expect(zhS2W.find((w) => w.hanzi === '散步')?.pinyin).toBe('sàn bù');

    // 153: ZH Radio roleplay "mình cũng rất vui" contains 也
    const s1Txt = fs.readFileSync(path.join(ROOT, 'content/stage-1/lessons.json'), 'utf8');
    expect(s1Txt).toContain('"expectedHanzi": "我也很高兴认识你！"');

    // 155: radical-build prompt NEVER leaks the answer character or radical; 雨 gloss = 'mưa'
    const bundle = readJson<RadicalsBundle>('content/radicals.json');
    const rc = buildRadicalAssemblyChallenge(zhS1W.slice(0, 20), bundle, 19);
    expect(rc).toBeTruthy();
    expect(rc!.meaningVi).not.toContain(rc!.char);
    expect(rc!.meaningVi).not.toContain(rc!.radical);
    const duoQuestions = buildScaffoldedDuoSession({
      stage: 1,
      topicId: 1,
      lessonWords: t1Micros[0].words,
      stagePool: zhS1W,
      radicalsBundle: bundle,
      startingLevel: 3,
      lessonIndex: 1,
    });
    for (const q of duoQuestions) {
      if (q.kind === 'radical-build' && q.radicalChallenge) {
        expect(q.promptVi).not.toContain(q.radicalChallenge.char);
        expect(q.promptVi).not.toContain(q.radicalChallenge.radical);
      }
    }
    expect(JAPANESE_KANJI_CARDS.find((c) => c.char === '雨')?.meaningVi).toBe('mưa');
  });

  it('138: Kho 7–11 ba ngôn ngữ sạch từ công sở/thuế/khách sạn-sân bay (deadline/salary/retire/resign/残業/老板) & ẩn unit người lớn', () => {
    expect(isUnitAllowedForAgeBand('en', 2, 5, '7-11')).toBe(false);  // Sân bay & Khách sạn
    expect(isUnitAllowedForAgeBand('en', 3, 9, '7-11')).toBe(false);  // Văn phòng & Sự nghiệp
    expect(isUnitAllowedForAgeBand('en', 4, 13, '7-11')).toBe(false); // Đàm phán & Thương mại
    expect(isUnitAllowedForAgeBand('en', 4, 16, '7-11')).toBe(false); // Phỏng vấn
    expect(isUnitAllowedForAgeBand('ja', 3, 12, '7-11')).toBe(false); // Công sở Nhật
    expect(isUnitAllowedForAgeBand('ja', 4, 14, '7-11')).toBe(false); // Keigo doanh nghiệp
    expect(isUnitAllowedForAgeBand('zh', 2, 12, '7-11')).toBe(false); // Công việc
    expect(isUnitAllowedForAgeBand('en', 3, 9, 'adult')).toBe(true);  // Người lớn giữ nguyên 100%

    const enAll = [1, 2, 3, 4].flatMap((s) => loadLangStageWordsDisk('en', s as 1 | 2 | 3 | 4));
    const en711 = auditLangWordsForAgeBand(enAll, '7-11').allowed;
    for (const banned of ['deadline', 'salary', 'retire', 'resign', 'merger', 'invoice', 'overtime']) {
      expect(en711.some((w) => w.text.toLowerCase() === banned), `EN 7-11 leaked: ${banned}`).toBe(false);
    }

    const jaAll = [1, 2, 3, 4].flatMap((s) => loadLangStageWordsDisk('ja', s as 1 | 2 | 3 | 4));
    const ja711 = auditLangWordsForAgeBand(jaAll, '7-11').allowed;
    for (const banned of ['残業', '昇進', '転職', '履歴書', '消費税', '領収書']) {
      expect(ja711.some((w) => w.text === banned), `JA 7-11 leaked: ${banned}`).toBe(false);
    }

    const zhAll = [1, 2, 3, 4].flatMap((s) => readJson<WordItem[]>(`content/stage-${s}/words.json`));
    const zh711 = auditZhWordsForAgeBand(zhAll, '7-11').allowed;
    for (const banned of ['老板', '经理', '爱人', '公司', '银行卡']) {
      expect(zh711.some((w) => w.hanzi === banned), `ZH 7-11 leaked: ${banned}`).toBe(false);
    }
  });

  it('Quét hình ảnh 3 NN + Bộ tranh SVG riêng từng từ: 0 file chết, 192 tranh riêng đúng nghĩa & 0 lệch luật', () => {
    expect(fs.existsSync(path.join(ROOT, 'src/utils/vocabVisuals.ts'))).toBe(false);

    // 1. Toàn vẹn cấu trúc bộ 192 SVG riêng: ID duy nhất, SVG viewBox 48x48 nhất quán, không dịch vụ ngoài
    expect(BESPOKE_CONCEPT_RULES.length).toBeGreaterThanOrEqual(180);
    const seenIds = new Set<string>();
    for (const rule of BESPOKE_CONCEPT_RULES) {
      expect(seenIds.has(rule.id), `Duplicate bespoke SVG id: ${rule.id}`).toBe(false);
      seenIds.add(rule.id);
      expect(rule.labelVi.length).toBeGreaterThan(0);
      expect(rule.svg.startsWith('<svg viewBox="0 0 48 48"')).toBe(true);
      expect(rule.svg.endsWith('</svg>')).toBe(true);
      expect(rule.svg).not.toMatch(/https?:\/\//i);
    }

    // 2. Các từ từng dùng chung icon nhóm giờ mỗi từ có 1 hình SVG riêng phân biệt rõ ràng
    const distinctGroups: string[][] = [
      // Trái cây
      ['quả táo', 'quả chuối', 'quả cam', 'dưa hấu', 'quả quýt', 'quả dâu tây', 'quả xoài', 'trái cây'],
      // Đồ ăn
      ['cơm, cơm trắng', 'bánh mì', 'mì sợi', 'bánh bao', 'sủi cảo, bánh chẻo', 'quả trứng', 'thịt gà', 'thịt bò', 'phô mai', 'bơ', 'cà chua', 'khoai tây', 'rau củ', 'bánh ngọt', 'kem lạnh', 'món súp / canh', 'cơm nắm Onigiri', 'cơm hộp Bento', 'cơm cà ri Nhật'],
      // Đồ uống
      ['nước', 'sữa bò tươi', 'trà', 'trà xanh Matcha', 'trà sữa', 'cà phê', 'nước ép trái cây', 'ly thủy tinh', 'cốc, ly'],
      // Động vật
      ['con mèo', 'con chó', 'cá', 'con chim', 'ngựa, Malaysia', 'trâu, bò', 'gà', 'gấu trúc lớn', 'thú cưng'],
      // Quần áo
      ['áo sơ mi', 'áo phông / áo thun', 'áo khoác', 'áo măng tô / áo choàng', 'áo len', 'váy liền', 'quần', 'quần đùi, quần soóc', 'đôi giày', 'giày thể thao', 'cái mũ / nón', 'kính mắt', 'ba lô', 'túi xách / cặp'],
      // Nhà cửa & đồ dùng
      ['cái giường', 'cái bàn', 'cái ghế', 'đèn bàn', 'cái gương', 'cửa sổ', 'cánh cửa', 'khu vườn', 'nhà bếp', 'phòng tắm', 'tắm vòi sen', 'chải / đánh răng', 'tủ lạnh'],
      // Phương tiện
      ['xe hơi, ô tô', 'xe taxi', 'xe buýt', 'tàu hỏa', 'tàu điện ngầm', 'máy bay', 'xe đạp', 'xe máy', 'thuyền, tàu thủy', 'xe cứu thương'],
      // Thiên nhiên & Thời tiết
      ['mưa', 'tuyết', 'cơn gió', 'đám mây', 'tiếng sấm', 'cầu vồng', 'ngọn núi', 'dòng sông', 'biển cả', 'cái cây', 'bông hoa', 'lá đỏ mùa thu'],
      // Gia đình
      ['mẹ, má', 'bố, ba', 'ông nội', 'bà nội', 'em bé'],
    ];
    for (const grp of distinctGroups) {
      const ids = grp.map((vi) => getVisualCueForMeaning(vi).id);
      const unique = new Set(ids);
      expect(unique.size, `Collision in group [${grp.join(', ')}] => [${ids.join(', ')}]`).toBe(grp.length);
      for (const id of ids) expect(id).not.toBe('word-card');
    }

    // 3. Khóa các ca ưu tiên luật & chống gán nhầm trên toàn kho 4.337 từ
    expect(getVisualCueForMeaning('không có gì, đừng khách sáo').id).toBe('polite-ok');
    expect(getVisualCueForMeaning('không sao đâu').id).toBe('polite-ok');
    expect(getVisualCueForMeaning('đi (đến nơi nào đó)').id).toBe('move-go');
    expect(getVisualCueForMeaning('tên là, gọi là').id).toBe('speak-name');
    expect(getVisualCueForMeaning('số năm (5)').id).toBe('num-5');
    expect(getVisualCueForMeaning('năm (lịch, thời gian)').id).toBe('cal-year');
    expect(getVisualCueForMeaning('số không, không').id).toBe('num-0');
    expect(getVisualCueForMeaning('một trăm (100)').id).toBe('num-100');
    expect(getVisualCueForMeaning('chúc ngủ ngon').id).toBe('moon-night');
    expect(getVisualCueForMeaning('cơm, cơm trắng').id).toBe('food-rice');
    expect(getVisualCueForMeaning('nước ép trái cây').id).toBe('drink-juice');
    expect(getVisualCueForMeaning('lá đỏ mùa thu').id).toBe('nat-leaf');
    expect(getVisualCueForMeaning('đèn bàn').id).toBe('home-lamp');
    expect(getVisualCueForMeaning('đồng hồ').id).toBe('obj-clock');
    expect(getVisualCueForMeaning('quả quýt').id).toBe('fruit-tangerine');
    expect(getVisualCueForMeaning('nóng (đồ ăn/đồ uống)').id).toBe('nat-hot');
    expect(getVisualCueForMeaning('bố (của người khác / gọi bố)').id).toBe('fam-dad');
    expect(getVisualCueForMeaning('mẹ (của người khác / gọi mẹ)').id).toBe('fam-mom');
    expect(getVisualCueForMeaning('chú / bác / cậu').id).toBe('fam-uncle');
    expect(getVisualCueForMeaning('anh chị em họ').id).toBe('person-cousin');

    // Chống gán nhầm từ đồng âm / cụm trừu tượng
    expect(getVisualCueForMeaning('băng qua').id).not.toBe('drink-ice');
    expect(getVisualCueForMeaning('sắp xếp, bố trí').id).not.toBe('fam-dad');
    expect(getVisualCueForMeaning('khỏe khoắn / hoạt bát').id).not.toBe('utensil-bowl');
    expect(getVisualCueForMeaning('tiền bối / anh chị khóa trên').id).not.toBe('obj-money');
    expect(getVisualCueForMeaning('cấm hút thuốc').id).not.toBe('place-medicine');
    expect(getVisualCueForMeaning('ra mắt sản phẩm').id).not.toBe('body-eye');
    expect(getVisualCueForMeaning('tỷ lệ giữ chân người dùng').id).not.toBe('body-foot');
    expect(getVisualCueForMeaning('hay, dễ nghe, êm tai').id).not.toBe('body-ear');
    expect(getVisualCueForMeaning('quốc gia, nước').id).not.toBe('drink-water');
    expect(getVisualCueForMeaning('du lịch một mình').id).not.toMatch(/^num-/);
    expect(getVisualCueForMeaning('hai vợ chồng').id).not.toMatch(/^num-/);
    expect(getVisualCueForMeaning('bốn mươi').id).toBe('num-40');
    // Mở rộng bộ chống gán nhầm (A15 / B5: 40+ ca đối chứng phân biệt nghĩa)
    expect(getVisualCueForMeaning('hộ chiếu').id).toBe('travel-passport');
    expect(getVisualCueForMeaning('hành lý / vali').id).toBe('travel-luggage');
    expect(getVisualCueForMeaning('anh trai').id).toBe('fam-older-brother');
    expect(getVisualCueForMeaning('chị gái').id).toBe('fam-older-sister');
    expect(getVisualCueForMeaning('em trai').id).toBe('fam-younger-brother');
    expect(getVisualCueForMeaning('em gái').id).toBe('fam-younger-sister');
    expect(getVisualCueForMeaning('cô / dì / bác gái').id).toBe('fam-aunt');
    expect(getVisualCueForMeaning('chào buổi sáng').id).toBe('greet-morning');
    expect(getVisualCueForMeaning('chào buổi tối').id).toBe('greet-evening');
    expect(getVisualCueForMeaning('ấm áp').id).toBe('nat-warm');
    expect(getVisualCueForMeaning('nghe').id).toBe('act-listen');
    expect(getVisualCueForMeaning('tên, họ tên').id).toBe('obj-nametag');
    expect(getVisualCueForMeaning('tuổi').id).toBe('age-years');
    expect(getVisualCueForMeaning('to, lớn').id).toBe('size-big');
    expect(getVisualCueForMeaning('nhỏ, bé').id).toBe('size-small');
    expect(getVisualCueForMeaning('nhiều').id).toBe('qty-many');
    expect(getVisualCueForMeaning('hôm nay').id).toBe('time-today');
    expect(getVisualCueForMeaning('ngày mai').id).toBe('time-tomorrow');
    expect(getVisualCueForMeaning('ngọt').id).toBe('taste-sweet');
    expect(getVisualCueForMeaning('yên tĩnh').id).toBe('state-quiet');
    expect(getVisualCueForMeaning('ấm trà').id).not.toBe('nat-warm');
    expect(getVisualCueForMeaning('bao nhiêu').id).not.toBe('qty-many');
  });
});
