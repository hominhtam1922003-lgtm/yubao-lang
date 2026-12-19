import { describe, expect, it } from 'vitest';
import { phoneticLabelForLang, resolveExamPhoneticSupport } from './examPhoneticPolicy';

describe('examPhoneticPolicy — phiên âm thi luyện tập vs thi thật', () => {
  it('luyện tập bậc 1: được bấm hiện pinyin/furigana/IPA theo ngôn ngữ', () => {
    expect(resolveExamPhoneticSupport({ lang: 'zh', band: 1, mode: 'practice' }).allowed).toBe(true);
    expect(resolveExamPhoneticSupport({ lang: 'ja', band: 1, mode: 'practice' }).labelVi).toBe('Furigana');
    expect(resolveExamPhoneticSupport({ lang: 'en', band: 1, mode: 'practice' }).labelVi).toBe('IPA');
    expect(resolveExamPhoneticSupport({ lang: 'zh', band: 2, mode: 'practice' }).allowed).toBe(true);
  });

  it('thi chính thức: tắt hẳn ở mọi bậc kể cả bậc 1', () => {
    for (const band of [1, 2, 4, 10]) {
      const s = resolveExamPhoneticSupport({ lang: 'zh', band, mode: 'official' });
      expect(s.allowed).toBe(false);
      expect(s.modeNoteVi).toContain('Thi thực tế');
    }
  });

  it('luyện tập bậc 3+ tắt phiên âm, ghi rõ lý do', () => {
    const s = resolveExamPhoneticSupport({ lang: 'zh', band: 4, mode: 'practice' });
    expect(s.allowed).toBe(false);
    expect(s.modeNoteVi).toContain('bậc 4');
  });

  it('ca chính thức bị hạ xuống luyện tập bậc 1 thì được hỗ trợ lại', () => {
    const s = resolveExamPhoneticSupport({
      lang: 'zh',
      band: 1,
      mode: 'official',
      downgradedToPractice: true,
    });
    expect(s.allowed).toBe(true);
    expect(s.modeNoteVi).toContain('luyện tập có hỗ trợ');
  });

  it('nhãn phiên âm đúng từng ngôn ngữ', () => {
    expect(phoneticLabelForLang('zh')).toBe('Pinyin');
    expect(phoneticLabelForLang('ja')).toBe('Furigana');
    expect(phoneticLabelForLang('en')).toBe('IPA');
  });
});
