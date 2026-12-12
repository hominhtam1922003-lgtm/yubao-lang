import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ENGLISH_COURSE } from '../data/lang/englishCourse';
import { JAPANESE_COURSE } from '../data/lang/japaneseCourse';
import type { LangVocabItem } from '../data/lang/langTypes';
import type { AgeBand } from './ageBandPolicy';
import { filterLangWordsForAgeBand, filterZhWordsForAgeBand, isUnitAllowedForAgeBand } from './ageContentGate';
import {
  areOptionVisualsDistinct,
  getVisualCueForMeaning,
  renderConceptVisualBadgeHtml,
} from './earlyLearnerAdapter';
import { buildTopicMicroLessons } from './duoSessionGenerator';
import { buildLangMicroLessons } from './langCourseEngine';
import { gradeVietnameseTranslation } from './translationGrader';
import { sanitizeHintAgainstAnswerLeak } from './promptFirstFeedback';
import { adaptInstructionForAgeBand } from './childCopyAdapter';
import { evaluateExtensiveListeningCoverage } from './extensiveListeningCoverage';
import { renderJapaneseRubyHtml } from '../utils/japaneseFurigana';
import type { CurriculumMeta, LessonItem, WordItem } from '../types/curriculum';

const REPO_ROOT = path.resolve(__dirname, '../..');
const ALL_BANDS: AgeBand[] = ['4-6', '7-11', '12+', 'adult'];

function readJson<T>(rel: string): T {
  return JSON.parse(fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8')) as T;
}

describe('Tab 2 Wave 10 — Visual Coverage, 0-Collision per Lesson, Calendar SVGs & VI Order Grading', () => {
  it('1. 100% Chủ đề 3 ZH và toàn kho 3 NN × 4 nhóm tuổi có 0 ô trống trên thẻ từ + xuất bảng độ phủ', () => {
    const curriculum = readJson<CurriculumMeta>('content/curriculum.json');
    const zhWords = [1, 2, 3, 4].flatMap((s) => {
      const raw = readJson<WordItem[] | { words: WordItem[] }>(`content/stage-${s}/words.json`);
      return Array.isArray(raw) ? raw : (raw.words ?? []);
    });

    // Kiểm 100% từ Chủ đề 3 (năm/tháng/ngày/tuần/lượng từ/số đếm) không trả rỗng
    const topic3Words = zhWords.filter((w) => w.topicId === 3);
    expect(topic3Words.length).toBeGreaterThanOrEqual(45);
    const emptyT3 = topic3Words.filter((w) => !renderConceptVisualBadgeHtml(w.meaningVi, w.hanzi, 40).includes('kids-visual-icon'));
    expect(emptyT3.map((w) => `${w.hanzi}:${w.meaningVi}`)).toEqual([]);

    // Ma trận 3 NN × 4 nhóm tuổi
    const matrix: Array<{ lang: string; band: AgeBand; total: number; visualOrCal: number; posBadge: number; empty: number }> = [];
    for (const band of ALL_BANDS) {
      const zhAllowedTopics = new Set(
        curriculum.stages
          .filter((st) => band !== '4-6' || st.id === 1)
          .flatMap((st) => st.topics.filter((t) => isUnitAllowedForAgeBand('zh', st.id, t.id, band)).map((t) => t.id)),
      );
      const zhSet = filterZhWordsForAgeBand(
        zhWords.filter((w) => typeof w.topicId === 'number' && zhAllowedTopics.has(w.topicId)),
        band,
      );
      let vis = 0;
      let pos = 0;
      let empty = 0;
      for (const w of zhSet) {
        const html = renderConceptVisualBadgeHtml(w.meaningVi, w.hanzi, 40);
        if (!html.includes('kids-visual-icon')) empty += 1;
        else if (html.includes('is-pos-badge')) pos += 1;
        else vis += 1;
      }
      expect(empty).toBe(0);
      matrix.push({ lang: 'zh', band, total: zhSet.length, visualOrCal: vis, posBadge: pos, empty });

      for (const [lang, course] of [
        ['en', ENGLISH_COURSE] as const,
        ['ja', JAPANESE_COURSE] as const,
      ]) {
        const extra = [1, 2, 3, 4].flatMap((s) => {
          const raw = readJson<LangVocabItem[] | { words: LangVocabItem[] }>(`content/${lang}/stage-${s}/words.json`);
          return Array.isArray(raw) ? raw : (raw.words ?? []);
        });
        const unitWords = course.units
          .filter((u) => isUnitAllowedForAgeBand(lang, u.stage, u.id, band))
          .flatMap((u) => filterLangWordsForAgeBand([...u.words, ...extra.filter((e) => e.unitId === u.id)], band));
        let lVis = 0;
        let lPos = 0;
        let lEmpty = 0;
        for (const w of unitWords) {
          const html = renderConceptVisualBadgeHtml(w.meaningVi, w.text, 40);
          if (!html.includes('kids-visual-icon')) lEmpty += 1;
          else if (html.includes('is-pos-badge')) lPos += 1;
          else lVis += 1;
        }
        expect(lEmpty).toBe(0);
        matrix.push({ lang, band, total: unitWords.length, visualOrCal: lVis, posBadge: lPos, empty: lEmpty });
      }
    }
    console.log('[Visual Coverage 3 NN x 4 Bands]', JSON.stringify(matrix));
    expect(matrix.every((m) => m.empty === 0)).toBe(true);
  });

  it('2. >= 60 ca kiểm chứng chống gán nhầm + SVG lịch màu riêng (0 đụng đồng hồ / 0 lỗi 2 nghĩa trùng 1 hình trong cùng bài)', () => {
    const antiMismatchCases: Array<[string, string, string]> = [
      // Lịch / Thời gian / Tuổi / Thứ tự (13 ca)
      ['năm (lịch, thời gian)', '年', 'cal-year'],
      ['năm nay', '今年', 'cal-this-year'],
      ['năm ngoái', '去年', 'cal-last-year'],
      ['năm sau', '明年', 'cal-next-year'],
      ['nửa năm', '半年', 'cal-half-year'],
      ['cả năm, toàn năm', '全年', 'cal-whole-year'],
      ['tháng', '月', 'cal-month'],
      ['ngày (trong tháng), số hiệu', '号', 'cal-day-num'],
      ['tuần, thứ', '星期', 'cal-week'],
      ['Chủ nhật (khẩu ngữ)', '星期天', 'cal-sunday'],
      ['Chủ nhật (văn viết)', '星期日', 'cal-sun-formal'],
      ['hôm qua', '昨天', 'cal-yesterday'],
      ['thứ hai, thứ nhì', '第二', 'ord-second'],
      ['tuổi', '岁', 'age-years'],
      ['hôm nay', '今天', 'time-today'],
      ['ngày mai', '明天', 'time-tomorrow'],
      ['ngày, trời', '天', 'cal-sun-day'],
      // Phương hướng / Không gian (7 ca)
      ['bên trái', '左边', 'dir-left'],
      ['bên phải', '右边', 'dir-right'],
      ['rẽ trái', '向左转', 'dir-turn-left'],
      ['rẽ phải', '向右转', 'dir-turn-right'],
      ['lầu trên', '楼上', 'dir-up'],
      ['dưới lầu', '楼下', 'dir-down'],
      ['bên ngoài', '外边', 'dir-outside'],
      ['bên cạnh', '旁边', 'dir-next-to'],
      // Trái cây / Đồ ăn / Đồ uống phân tách chi tiết (16 ca)
      ['quả táo', '苹果', 'fruit-apple'],
      ['quả chuối', '香蕉', 'fruit-banana'],
      ['quả cam', '橙子', 'fruit-orange'],
      ['quả quýt', '橘子', 'fruit-tangerine'],
      ['dưa hấu', '西瓜', 'fruit-watermelon'],
      ['dâu tây', '草莓', 'fruit-strawberry'],
      ['cơm trắng', '米饭', 'food-rice'],
      ['mì sợi', '面条', 'food-noodles'],
      ['bánh mì', '面包', 'food-bread'],
      ['bánh bao', '包子', 'food-bun'],
      ['sủi cảo', '饺子', 'food-dumpling'],
      ['quả trứng', '鸡蛋', 'food-egg'],
      ['sushi', '寿司', 'food-sashimi'],
      ['thực đơn', '菜单', 'food-menu'],
      ['trà sữa', '奶茶', 'drink-milk-tea'],
      ['cà phê', '咖啡', 'drink-coffee'],
      // Động vật (8 ca)
      ['con mèo', '猫', 'animal-cat'],
      ['con chó', '狗', 'animal-dog'],
      ['con cá', '鱼', 'animal-fish'],
      ['con chim', '鸟', 'animal-bird'],
      ['gấu trúc', '熊猫', 'animal-panda'],
      ['con cừu, con dê', '羊', 'animal-sheep'],
      ['con voi', '大象', 'animal-elephant'],
      ['con khỉ', '猴子', 'animal-monkey'],
      // Con người / Gia đình / Đồ vật / Địa điểm (18 ca)
      ['bạn', '你', 'you'],
      ['tôi', '我', 'self'],
      ['anh ấy', '他', 'he-boy'],
      ['cô ấy', '她', 'she-girl'],
      ['thầy giáo', '老师', 'teacher'],
      ['mẹ', '妈妈', 'fam-mom'],
      ['bố', '爸爸', 'fam-dad'],
      ['anh trai', '哥哥', 'fam-older-brother'],
      ['chị gái', '姐姐', 'fam-older-sister'],
      ['em trai', '弟弟', 'fam-younger-brother'],
      ['em gái', '妹妹', 'fam-younger-sister'],
      ['cô / dì', 'aunt', 'fam-aunt'],
      ['tên, họ tên', '名字', 'obj-nametag'],
      ['chữ Hán', '汉字', 'obj-hanzi'],
      ['công ty', '公司', 'place-company'],
      ['bảo tàng', '博物馆', 'place-museum'],
      ['hộ chiếu', 'passport', 'travel-passport'],
      ['đàn guitar', 'guitar', 'obj-guitar'],
    ];
    expect(antiMismatchCases.length).toBeGreaterThanOrEqual(60);

    for (const [vi, target, expectedId] of antiMismatchCases) {
      expect(getVisualCueForMeaning(vi, target).id, `Anti-mismatch ${target} (${vi})`).toBe(expectedId);
    }

    // Kiểm tra areOptionVisualsDistinct từ chối pos-badge/word-card và chấp nhận bộ ảnh riêng biệt
    expect(
      areOptionVisualsDistinct([
        { meaningVi: 'quả táo', target: '苹果' },
        { meaningVi: 'quả chuối', target: '香蕉' },
        { meaningVi: 'quả cam', target: '橙子' },
      ]),
    ).toBe(true);
    expect(
      areOptionVisualsDistinct([
        { meaningVi: 'cái (lượng từ chung)', target: '个' },
        { meaningVi: 'quả táo', target: '苹果' },
      ]),
    ).toBe(false);
  });

  it('3. 0 trùng lặp hình cho 2 nghĩa KHÁC NHAU trong cùng 1 bài học (micro-lesson) xuyên 3 NN + chống lỗi phân loại hướng/cảm xúc', () => {
    const curriculum = readJson<CurriculumMeta>('content/curriculum.json');
    const zhWordsByStage = [1, 2, 3, 4].map((s) => {
      const raw = readJson<WordItem[] | { words: WordItem[] }>(`content/stage-${s}/words.json`);
      return Array.isArray(raw) ? raw : (raw.words ?? []);
    });
    const zhLessonsByStage = [1, 2, 3, 4].map((s) => {
      const raw = readJson<LessonItem[] | { lessons: LessonItem[] }>(`content/stage-${s}/lessons.json`);
      return Array.isArray(raw) ? raw : (raw.lessons ?? []);
    });

    // Không cho phép từ phương hướng hoặc trạng thái cảm xúc rơi vào sai icon
    expect(getVisualCueForMeaning('Tây Nam', '西南').id).toBe('compass-dir');
    expect(getVisualCueForMeaning('đông nam', '东南').id).toBe('compass-dir');
    expect(getVisualCueForMeaning('lo lắng, vội vàng', '着急').id).not.toBe('color-yellow');
    expect(getVisualCueForMeaning('cầu lông', '羽毛球').id).toBe('sport-badminton');
    expect(getVisualCueForMeaning('buổi trưa', '中午').id).toBe('time-noon');
    expect(getVisualCueForMeaning('mùa xuân', '春天').id).toBe('season-spring');
    expect(getVisualCueForMeaning('gọi món', '点菜').id).toBe('act-order-food');

    const SPECIFIC_CONCEPT_PREFIXES = ['fruit-', 'food-', 'drink-', 'animal-', 'fam-', 'cloth-', 'cal-', 'num-', 'sport-', 'obj-', 'dir-', 'color-', 'taste-'];
    const isSpecificCue = (id: string) => SPECIFIC_CONCEPT_PREFIXES.some((p) => id.startsWith(p));

    const microCollisions: string[] = [];
    for (const st of curriculum.stages) {
      const stageW = zhWordsByStage[st.id - 1];
      const stageL = zhLessonsByStage[st.id - 1];
      for (const topic of st.topics) {
        const micros = buildTopicMicroLessons(topic.id, st.topics, stageW, stageL);
        for (const m of micros) {
          const seenSpecific = new Map<string, { target: string; meaning: string }>();
          for (const w of m.words) {
            const cue = getVisualCueForMeaning(w.meaningVi, w.hanzi);
            if (!isSpecificCue(cue.id)) continue;
            const prev = seenSpecific.get(cue.id);
            const curBase = w.meaningVi.split('(')[0].split(',')[0].trim().toLowerCase();
            if (prev) {
              const prevBase = prev.meaning.split('(')[0].split(',')[0].trim().toLowerCase();
              const sharedChars = Array.from(prev.target).some((c) => /[\u4e00-\u9fff]/.test(c) && w.hanzi.includes(c));
              if (prevBase !== curBase && !sharedChars) {
                microCollisions.push(`ZH T${topic.id} L${m.lessonIndex}: ${cue.id} -> "${prev.target}"(${prev.meaning}) vs "${w.hanzi}"(${w.meaningVi})`);
              }
            } else {
              seenSpecific.set(cue.id, { target: w.hanzi, meaning: w.meaningVi });
            }
          }
        }
      }
    }
    for (const [lang, course] of [
      ['en', ENGLISH_COURSE] as const,
      ['ja', JAPANESE_COURSE] as const,
    ]) {
      const extraByStage = [1, 2, 3, 4].map((s) => {
        const raw = readJson<LangVocabItem[] | { words: LangVocabItem[] }>(`content/${lang}/stage-${s}/words.json`);
        return Array.isArray(raw) ? raw : (raw.words ?? []);
      });
      for (const unit of course.units) {
        const micros = buildLangMicroLessons(unit, extraByStage[unit.stage - 1], lang, { ageBand: '12+' });
        for (const m of micros) {
          const seenSpecific = new Map<string, { target: string; meaning: string }>();
          for (const w of m.words) {
            const cue = getVisualCueForMeaning(w.meaningVi, w.text);
            if (!isSpecificCue(cue.id)) continue;
            const prev = seenSpecific.get(cue.id);
            const curBase = w.meaningVi.split('(')[0].split(',')[0].trim().toLowerCase();
            if (prev) {
              const prevBase = prev.meaning.split('(')[0].split(',')[0].trim().toLowerCase();
              if (prevBase !== curBase && !prevBase.includes(curBase) && !curBase.includes(prevBase)) {
                microCollisions.push(`${lang.toUpperCase()} U${unit.id} S${m.stepIndex}: ${cue.id} -> "${prev.target}"(${prev.meaning}) vs "${w.text}"(${w.meaningVi})`);
              }
            } else {
              seenSpecific.set(cue.id, { target: w.text, meaning: w.meaningVi });
            }
          }
        }
      }
    }
    expect(microCollisions).toEqual([]);
  });

  it('4. ZH->VI word-order grading rejects broken word order ("Bạn tên gì là" fails against "Bạn tên là gì?")', () => {
    expect(gradeVietnameseTranslation('Bạn tên là gì?', 'Bạn tên là gì?').ok).toBe(true);
    expect(gradeVietnameseTranslation('Bạn tên gì?', 'Bạn tên là gì?').ok).toBe(true);
    expect(gradeVietnameseTranslation('Tên bạn là gì?', 'Bạn tên là gì?').ok).toBe(true);
    expect(gradeVietnameseTranslation('Bạn tên gì là', 'Bạn tên là gì?').ok).toBe(false);
    expect(gradeVietnameseTranslation('Tên là bạn gì', 'Bạn tên là gì?').ok).toBe(false);
  });

  it('5. CI #135 live-audit regressions: Furigana 音楽が, VI đồng nghĩa giáo viên, ẩn (•••), badge POS gọn 1 dòng & không cụt chữ', () => {
    // 1. Furigana anchor matching: 音楽が -> おん・がく + 好 -> す
    const ruby = renderJapaneseRubyHtml('わたしは写真と音楽が好きです。', 'わたしはしゃしんとおんがくがすきです。');
    expect(ruby).toBe(
      'わたしは<ruby class="yb-ruby">写<rt>しゃ</rt></ruby><ruby class="yb-ruby">真<rt>しん</rt></ruby>と<ruby class="yb-ruby">音<rt>おん</rt></ruby><ruby class="yb-ruby">楽<rt>がく</rt></ruby>が<ruby class="yb-ruby">好<rt>す</rt></ruby>きです。',
    );

    // 2. Đồng nghĩa giáo viên / cô giáo + gõ không dấu đồng nhất
    expect(gradeVietnameseTranslation('Cô ấy là giáo viên của tôi', 'Cô ấy là cô giáo của tôi.').ok).toBe(true);
    expect(gradeVietnameseTranslation('Co ay la co giao cua toi', 'Cô ấy là cô giáo của tôi.').ok).toBe(true);
    expect(gradeVietnameseTranslation('Co ay la giao vien cua toi', 'Cô ấy là cô giáo của tôi.').ok).toBe(true);

    // 3. Hint nấc 2 không còn rò (•••)
    const cleanHint = sanitizeHintAgainstAnswerLeak('Ví dụ: Cô ấy là cô giáo của tôi. (She is my teacher).', 'She is my teacher');
    expect(cleanHint).not.toContain('(•••)');

    // 4. POS badge gọn 1 dòng, không còn chữ LƯỢNG hay Khái niệm bị cắt
    const posBadge = renderConceptVisualBadgeHtml('cái (lượng từ chung)', '个', 38);
    expect(posBadge).toContain('L.TỪ');
    expect(posBadge).not.toContain('LƯỢNG');
    expect(posBadge).not.toContain('Khái niệm');
    expect(renderConceptVisualBadgeHtml('trân trọng', 'cherish', 38)).toContain('ĐỘNG');
    expect(renderConceptVisualBadgeHtml('đồ nội thất', 'furniture', 38)).toContain('DANH');

    // 5. Extensive listening không lặp "trước trước"
    const evalRes = evaluateExtensiveListeningCoverage({
      lang: 'zh',
      texts: ['很高兴认识你'],
      knownTokens: new Set<string>(),
      prereqTopicId: 101,
    });
    expect(evalRes.badgeVi).not.toContain('trước trước');

    // 6. Không còn "mỗi!" hay "sai sẽ!" khi rút gọn cho trẻ
    expect(adaptInstructionForAgeBand('Học qua hình ảnh và âm thanh mỗi ngày', '4-6')).not.toMatch(/mỗi!$/);
    expect(adaptInstructionForAgeBand('Nghe âm và viết lại chữ "một" (sai sẽ hiện mẫu):', '7-11')).not.toContain('sai sẽ!');
  });
});
