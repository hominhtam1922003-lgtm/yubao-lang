// @vitest-environment node
/**
 * Test cơ chế xuất ngân hàng bài tập kèm đáp án & nguồn sinh cho cả 3 ngôn ngữ ZH / EN / JA
 * phục vụ Vòng Kiểm Nội Dung Hậu Lượt 12 (`DAC-TA-KIEM-NOI-DUNG.md` Mảng (a)):
 * 1. Xuất đủ 3 ngôn ngữ (ZH / EN / JA), cả 2 tầng (`static` + `dynamic`), đủ Chặng 0 + Chặng 1–4.
 * 2. Mỗi mục xuất đều có đủ: Đề (`prompt.promptVi`), Đáp án (`answer.canonical`), Nguồn sinh (`source.file`).
 * 3. Tái lập xác định theo `seed` (chạy 2 lần cho tập ID & đáp án khớp 100%).
 * 4. Trung lập tuyệt đối: 0 trường phán quyết đúng/sai (`verdict`/`pass`/`fail`) tự gán.
 * 5. Kết xuất Markdown đọc-rà được rõ ràng cho từng ngôn ngữ.
 */
import { describe, expect, it } from 'vitest';
import { exportFullExerciseBank, renderExerciseBankMarkdown } from './exerciseBankExporter';

describe('Vòng Kiểm Nội Dung (hậu Lượt 12) — Cơ chế xuất ngân hàng bài tập + đáp án + nguồn sinh 3 ngôn ngữ', () => {
  it('1. Xuất đủ cả 3 ngôn ngữ ZH/EN/JA, cả 2 tầng static + dynamic, đủ Chặng 0..4 và 100% mục có Đề + Đáp án + Nguồn', () => {
    const bundle = exportFullExerciseBank({ seed: 20261209, dynamicLessonsPerTopic: 1 });

    expect(bundle.schemaVersion).toBe('yubao-exercise-bank-export-v1');
    expect(bundle.counts.byLang.zh).toBeGreaterThan(1200);
    expect(bundle.counts.byLang.en).toBeGreaterThan(150);
    expect(bundle.counts.byLang.ja).toBeGreaterThan(150);
    expect(bundle.counts.byLayer.static).toBeGreaterThan(1200);
    expect(bundle.counts.byLayer.dynamic).toBeGreaterThan(300);

    const stagesSeen = new Set(bundle.items.map((i) => i.stage));
    expect(stagesSeen.has(0)).toBe(true);
    expect(stagesSeen.has(1)).toBe(true);
    expect(stagesSeen.has(2)).toBe(true);
    expect(stagesSeen.has(3)).toBe(true);
    expect(stagesSeen.has(4)).toBe(true);

    const exportIds = new Set<string>();
    for (const item of bundle.items) {
      expect(item.exportId.length).toBeGreaterThan(5);
      expect(exportIds.has(item.exportId)).toBe(false);
      exportIds.add(item.exportId);

      expect(typeof item.prompt.promptVi).toBe('string');
      expect(item.prompt.promptVi.trim().length).toBeGreaterThan(0);
      expect(typeof item.answer.canonical).toBe('string');
      expect(item.answer.canonical.trim().length).toBeGreaterThan(0);
      expect(typeof item.source.file).toBe('string');
      expect(item.source.file.trim().length).toBeGreaterThan(0);

      // Trung lập tuyệt đối: không tự chèn trường kết luận đúng/sai
      const raw = item as unknown as Record<string, unknown>;
      expect('verdict' in raw).toBe(false);
      expect('isCorrect' in raw).toBe(false);
      expect('pass' in raw).toBe(false);
      expect('fail' in raw).toBe(false);
    }
  });

  it('2. Xác định 100% theo seed cố định & kết xuất Markdown đọc-rà được cho từng ngôn ngữ', () => {
    const runA = exportFullExerciseBank({ langs: ['en'], seed: 42, dynamicLessonsPerTopic: 1 });
    const runB = exportFullExerciseBank({ langs: ['en'], seed: 42, dynamicLessonsPerTopic: 1 });

    expect(runA.counts.total).toBe(runB.counts.total);
    expect(runA.items.map((i) => `${i.exportId}=>${i.answer.canonical}`)).toEqual(
      runB.items.map((i) => `${i.exportId}=>${i.answer.canonical}`),
    );

    const md = renderExerciseBankMarkdown(runA, { langFilter: 'en', maxItems: 25 });
    expect(md).toContain('# NGÂN HÀNG BÀI TẬP & ĐÁP ÁN XUẤT RÀ — EN');
    expect(md).toContain('không tự kết luận đúng/sai');
    expect(md).toContain('| Mã mục | Tầng / Chặng | Dạng bài | Đề & Lựa chọn / Thẻ | Đáp án chuẩn & Giải thích | Nguồn từ / câu sinh |');
    expect(md).toContain('src/data/lang/englishCourse.ts');
  });
});
