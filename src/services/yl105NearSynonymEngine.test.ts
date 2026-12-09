import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ENGLISH_COURSE } from '../data/lang/englishCourse';
import { JAPANESE_COURSE } from '../data/lang/japaneseCourse';
import type { WordItem } from '../types/curriculum';
import { buildTargetedDiagnosticDrill } from './attemptLogService';
import { buildSmartMistakeCoach } from './duoSessionGenerator';
import { buildLangMistakeCoach } from './langCourseEngine';
import {
  buildNearSynonymCoachTip,
  buildNearSynonymContrastDrill,
  detectNearSynonymClusters,
  getCuratedContrastGuide,
  langWordToNearSynonymUnit,
  zhWordToNearSynonymUnit,
} from './nearSynonymEngine';

const ROOT = path.resolve(__dirname, '../..');

function loadZhWords(stages: Array<1 | 2 | 3 | 4>): WordItem[] {
  const out: WordItem[] = [];
  for (const st of stages) {
    out.push(...(JSON.parse(fs.readFileSync(path.join(ROOT, `content/stage-${st}/words.json`), 'utf8')) as WordItem[]));
  }
  return out;
}

describe('YL-105 (phần engine) · Động cơ phân biệt từ gần nghĩa ZH / EN / JA', () => {
  it('detectNearSynonymClusters phát hiện cụm gần nghĩa thật trên cả 3 kho ZH, EN, JA', () => {
    const zhWords = loadZhWords([1, 2, 3]);
    const zhUnits = zhWords.map(zhWordToNearSynonymUnit);
    const zhClusters = detectNearSynonymClusters('zh', zhUnits, 25);
    expect(zhClusters.length).toBeGreaterThanOrEqual(5);
    expect(zhClusters.some((c) => c.reason === 'curated-contrast')).toBe(true);

    const enUnits = ENGLISH_COURSE.units.flatMap((u) => u.words).map(langWordToNearSynonymUnit);
    const enClusters = detectNearSynonymClusters('en', enUnits, 20);
    expect(enClusters.length).toBeGreaterThanOrEqual(1);

    const jaUnits = JAPANESE_COURSE.units.flatMap((u) => u.words).map(langWordToNearSynonymUnit);
    const jaClusters = detectNearSynonymClusters('ja', jaUnits, 20);
    expect(jaClusters.length).toBeGreaterThanOrEqual(1);
  });

  it('buildSmartMistakeCoach (ZH) & buildLangMistakeCoach (EN/JA) sinh gợi ý phân biệt khi người học nhầm cặp gần nghĩa', () => {
    expect(getCuratedContrastGuide('zh', '脚', '腿')).not.toBeNull();
    expect(getCuratedContrastGuide('en', 'say', 'tell')).not.toBeNull();
    expect(getCuratedContrastGuide('ja', '暑い', '熱い')).not.toBeNull();

    const zhTip = buildSmartMistakeCoach({
      kind: 'listen-meaning',
      word: { id: 'w3-180', topicId: 1, hanzi: '脚', pinyin: 'jiǎo', meaningVi: 'bàn chân', radical: '月', level: 3, examples: [] },
      confusedWord: { id: 'w3-211', topicId: 1, hanzi: '腿', pinyin: 'tuǐ', meaningVi: 'cẳng chân', radical: '月', level: 3, examples: [] },
    });
    expect(zhTip).toContain('Phân biệt gần nghĩa');
    expect(zhTip).toContain('脚');
    expect(zhTip).toContain('腿');

    const enTip = buildLangMistakeCoach({
      lang: 'en',
      targetWord: { id: 'e1', unitId: 1, text: 'borrow', phonetic: '', meaningVi: 'mượn', example: { target: 'I borrow a book.', vi: 'Tôi mượn sách.' } },
      confusedWord: { id: 'e2', unitId: 1, text: 'lend', phonetic: '', meaningVi: 'cho mượn', example: { target: 'I lend you a book.', vi: 'Tôi cho bạn mượn sách.' } },
    });
    expect(enTip).toContain('borrow');
    expect(enTip).toContain('lend');

    // Trường hợp sense-overlap động không có trong bảng cố định
    const dynamicTip = buildNearSynonymCoachTip(
      'zh',
      { text: '快', reading: 'kuài', meaningVi: 'nhanh', usageNoteVi: 'dùng trong khẩu ngữ hằng ngày' },
      { text: '迅速', reading: 'xùnsù', meaningVi: 'nhanh chóng', usageNoteVi: 'dùng trong văn viết trang trọng' },
    );
    expect(dynamicTip).toContain('khẩu ngữ');
    expect(dynamicTip).toContain('trang trọng');
  });

  it('buildNearSynonymContrastDrill sinh bài đối chiếu ngữ cảnh 100% trong taught_set (0 rò rỉ từ chưa học)', () => {
    const zhWords = loadZhWords([1]);
    const taught = zhWords.slice(0, 140).map(zhWordToNearSynonymUnit);
    const taughtIds = new Set(taught.map((u) => u.id));

    const drill = buildNearSynonymContrastDrill('zh', taught, { count: 4, seed: 2026 });
    expect(drill.length).toBeGreaterThanOrEqual(2);
    for (const q of drill) {
      expect(taughtIds.has(q.targetId)).toBe(true);
      expect(taughtIds.has(q.contrastId)).toBe(true);
      expect(q.options.every((o) => taughtIds.has(o.value))).toBe(true);
      expect(q.options.length).toBe(2);
      expect(q.sentenceBlanked).toContain('＿＿');
      expect(q.contrastTipVi.length).toBeGreaterThan(15);
    }
  });

  it('Vá Lượt 10 YL-105 (production wiring): buildTargetedDiagnosticDrill gọi thật buildNearSynonymContrastDrill khi diagCode thuộc nhóm near-synonym (0% rò rỉ taught_set)', () => {
    const zhWords = loadZhWords([1]).slice(0, 140);
    const taughtIds = new Set(zhWords.map((w) => w.id));

    const drill = buildTargetedDiagnosticDrill({
      lang: 'zh',
      targetDiagCode: 'zh.vocab.contrast.near-synonym',
      taughtZhWords: zhWords,
      questionCount: 5,
      seed: 2026,
    });
    expect(drill.length).toBe(5);
    // Phải có ít nhất 2 câu đối chiếu ngữ cảnh đi ra từ buildNearSynonymContrastDrill (`ns-drill-zh-...` và có chỗ trống `＿＿`)
    const contrastQuestions = drill.filter((q) => q.id.startsWith('ns-drill-zh-'));
    expect(contrastQuestions.length).toBeGreaterThanOrEqual(2);
    for (const q of contrastQuestions) {
      expect(q.promptTarget).toContain('＿＿');
      expect(q.options.length).toBe(2);
    }
    for (const q of drill) {
      expect(q.verifiedInTaughtSet).toBe(true);
      expect(taughtIds.has(q.targetWordId)).toBe(true);
      expect(q.options.every((o) => taughtIds.has(o.wordId))).toBe(true);
    }
  });
});
