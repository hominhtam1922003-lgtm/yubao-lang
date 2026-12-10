// @vitest-environment happy-dom
/**
 * Cổng khoá toàn bộ lớp âm giao diện tiếng Việt (`public/audio/vi/` + `speakVietnamesePrompt`) cho 3 ngôn ngữ ZH / EN / JA:
 * 1. Mọi điểm phát âm giao diện (hướng dẫn, phản hồi đúng/sai, câu nhắc thử lại, khen & nghỉ mắt) đều ánh xạ
 *    tới file MP3 thật trong `public/audio/vi/` có định dạng hợp lệ và khớp manifest tĩnh + đĩa.
 * 2. Báo cáo kiểm độc lập `docs/audit/vi-ui-audio-whisper-audit.json` xác nhận 100% file là giọng `vi` chuẩn
 *    (`vi-VN-HoaiMyNeural`) và chép Whisper khớp văn bản nguồn.
 * 3. `sanitizeVietnameseSpeechText()` lọc sạch Hán tự / Kana / IPA / ngoặc Pinyin / ký tự kỹ thuật.
 * 4. `speakVietnamesePrompt()` ưu tiên phát MP3 qua `audioService.play()`, và với câu động chưa có MP3
 *    TUYỆT ĐỐI KHÔNG dùng giọng trình duyệt sai ngôn ngữ (`en-US`, `zh-CN`, `ja-JP`) để đọc tiếng Việt.
 */
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VI_UI_AUDIO_BY_TEXT, VI_UI_AUDIO_ENTRIES } from '../data/viUiAudioManifest';
import { audioService } from './audioPlayer';
import {
  getLastSpokenViAudioPath,
  getLastSpokenViMode,
  getLastSpokenViPrompt,
  pickVietnameseBrowserVoice,
  resetViPromptSpeakStatsForTests,
  resolveViUiAudioPath,
  sanitizeVietnameseSpeechText,
  speakVietnamesePrompt,
} from './earlyLearnerAdapter';

const REPO_ROOT = process.cwd();

describe('Lớp âm giao diện tiếng Việt (guide + đúng/sai + câu nhắc · ZH/EN/JA)', () => {
  beforeEach(() => {
    resetViPromptSpeakStatsForTests();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('100% mục trong VI_UI_AUDIO_ENTRIES có file MP3 thật trên đĩa, khớp public/audio/vi/manifest.json và đạt Whisper 100%', () => {
    expect(VI_UI_AUDIO_ENTRIES.length).toBeGreaterThanOrEqual(35);

    const diskManifestPath = path.join(REPO_ROOT, 'public', 'audio', 'vi', 'manifest.json');
    expect(fs.existsSync(diskManifestPath)).toBe(true);
    const diskManifest = JSON.parse(fs.readFileSync(diskManifestPath, 'utf8')) as Record<string, string>;

    for (const entry of VI_UI_AUDIO_ENTRIES) {
      expect(diskManifest[entry.text]).toBe(entry.audio);
      expect(VI_UI_AUDIO_BY_TEXT[entry.text]).toBe(entry.audio);
      const mp3Abs = path.join(REPO_ROOT, 'public', entry.audio);
      expect(fs.existsSync(mp3Abs)).toBe(true);
      expect(fs.statSync(mp3Abs).size).toBeGreaterThan(1000);
      // Không chứa chữ Hán/Kana/IPA/ký tự kỹ thuật trong văn bản nguồn âm giao diện
      expect(entry.text).not.toMatch(/[\u3400-\u9FFF\u3040-\u30FF→←↔|=]/);
    }

    const auditPath = path.join(REPO_ROOT, 'docs', 'audit', 'vi-ui-audio-whisper-audit.json');
    expect(fs.existsSync(auditPath)).toBe(true);
    const audit = JSON.parse(fs.readFileSync(auditPath, 'utf8')) as {
      voice: string;
      total: number;
      passed: number;
      failed: number;
      all_pass: boolean;
      results: Array<{
        id: string;
        file: string;
        detected_lang: string;
        expected: string;
        transcript: string;
        verdict: string;
      }>;
    };
    expect(audit.voice).toBe('vi-VN-HoaiMyNeural');
    expect(audit.total).toBe(VI_UI_AUDIO_ENTRIES.length);
    expect(audit.passed).toBe(VI_UI_AUDIO_ENTRIES.length);
    expect(audit.failed).toBe(0);
    expect(audit.all_pass).toBe(true);
    for (const row of audit.results) {
      expect(row.verdict).toBe('PASS');
      expect(row.detected_lang).toBe('vi');
      expect(row.transcript.trim().length).toBeGreaterThan(0);
    }
  });

  it('mọi điểm phát âm giao diện trong DuoLessonScreen, LangLessonScreen và sessionTimerService đều ánh xạ tới MP3 chuẩn vi-VN', () => {
    const corePrompts = [
      'Bé chạm từng hình để nghe từ mới nhé!',
      'Bé bấm loa nghe rồi chạm vào hình đúng nhé!',
      'Bé nghe tiếng rồi chạm đúng thẻ vừa nghe nhé!',
      'Bé nghe tiếng rồi chạm nối cặp giống nhau nhé!',
      'Thử chọn lại một lần nữa nhé, con sắp làm được rồi!',
      'Giỏi lắm! Con làm đúng rồi!',
      'Thử nghe lại nhé, con sắp làm được rồi!',
      'Tuyệt vời! Bé đã ghép đúng hết tất cả các hình!',
      'Tốt lắm! Con vừa nhớ thêm từ mới!',
      'Con đã đọc to rồi. Giỏi lắm!',
      'Hoan hô! Bé đã hoàn thành bài học rất xuất sắc!',
      'Hoan hô! Bé giỏi quá!',
      'Hoan hô! Bé đã học rất chăm chỉ suốt 8 phút rồi! Giờ mình cho mắt nghỉ ngơi nhé!',
      'Hoan hô! Bé đã học rất chăm chỉ suốt 15 phút rồi! Giờ mình cho mắt nghỉ ngơi nhé!',
      'Hoan hô! Bé đã học rất chăm chỉ suốt 13 phút rồi! Giờ mình cho mắt nghỉ ngơi nhé!', // phút tuỳ chỉnh -> generic MP3
    ];

    const playSpy = vi.spyOn(audioService, 'play').mockResolvedValue(true);

    for (const prompt of corePrompts) {
      const resolved = resolveViUiAudioPath(prompt);
      expect(resolved).not.toBeNull();
      expect(resolved?.startsWith('audio/vi/')).toBe(true);

      const ok = speakVietnamesePrompt(prompt);
      expect(ok).toBe(true);
      expect(getLastSpokenViMode()).toBe('mp3');
      expect(getLastSpokenViAudioPath()).toBe(resolved);
    }
    expect(playSpy).toHaveBeenCalledTimes(corePrompts.length);

    // Kiểm nguồn DuoLessonScreen & LangLessonScreen không còn ghép adaptedFeedbackMsg.simpleVi (chứa Hán tự/IPA) vào feedbackSpeech
    const duoSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/DuoLessonScreen.ts'), 'utf8');
    const langSrc = fs.readFileSync(path.join(REPO_ROOT, 'src/screens/LangLessonScreen.ts'), 'utf8');
    expect(duoSrc).not.toContain('`Giỏi lắm! ${adaptedFeedbackMsg.simpleVi}`');
    expect(langSrc).not.toContain('`Giỏi lắm! ${adaptedFeedbackMsg.simpleVi}`');
  });

  it('sanitizeVietnameseSpeechText lọc sạch chữ Hán, Kana, IPA, Pinyin trong ngoặc và ký tự kỹ thuật', () => {
    expect(sanitizeVietnameseSpeechText('Giỏi lắm! 你好 (nǐ hǎo) = Xin chào → tiếp nhé!')).toBe(
      'Giỏi lắm! Xin chào tiếp nhé!',
    );
    expect(sanitizeVietnameseSpeechText('Thử nghe lại nhé! hello (/həˈloʊ/) — Xin chào')).toBe(
      'Thử nghe lại nhé! hello Xin chào',
    );
    expect(sanitizeVietnameseSpeechText('こんにちは (konnichiwa) · Chào buổi trưa 💡')).toBe('Chào buổi trưa');
  });

  it('với chuỗi động chưa có MP3: TUYỆT ĐỐI KHÔNG đọc bằng giọng en-US/zh-CN/ja-JP; chỉ dùng Web Speech khi có giọng vi-VN thật', () => {
    const speakMock = vi.fn();
    const cancelMock = vi.fn();
    const enVoice = { name: 'Microsoft David Desktop', lang: 'en-US' } as SpeechSynthesisVoice;
    const zhVoice = { name: 'Microsoft Huihui', lang: 'zh-CN' } as SpeechSynthesisVoice;
    const viVoice = { name: 'Microsoft HoaiMy Online (Natural)', lang: 'vi-VN' } as SpeechSynthesisVoice;

    class FakeUtterance {
      text: string;
      lang = '';
      rate = 1;
      voice: SpeechSynthesisVoice | null = null;
      constructor(t: string) {
        this.text = t;
      }
    }
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);

    // Trường hợp 1: Thiết bị CHỈ có giọng Anh & Trung (không có giọng Việt) -> PHẢI CHẶN, không gọi speak()
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        getVoices: () => [enVoice, zhVoice],
        speak: speakMock,
        cancel: cancelMock,
      },
    });
    expect(pickVietnameseBrowserVoice()).toBeNull();
    speakVietnamesePrompt('Câu nhắc động đặc biệt chưa nằm trong danh mục tĩnh');
    expect(getLastSpokenViMode()).toBe('blocked-non-vi');
    expect(speakMock).not.toHaveBeenCalled();

    // Trường hợp 2: Thiết bị CÓ giọng vi-VN thật -> chọn đúng u.voice = viVoice & u.lang = 'vi-VN'
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        getVoices: () => [enVoice, viVoice, zhVoice],
        speak: speakMock,
        cancel: cancelMock,
      },
    });
    expect(pickVietnameseBrowserVoice()?.lang).toBe('vi-VN');
    speakVietnamesePrompt('Câu nhắc động đặc biệt chưa nằm trong danh mục tĩnh');
    expect(getLastSpokenViMode()).toBe('vi-tts');
    expect(speakMock).toHaveBeenCalledTimes(1);
    const spokenUtterance = speakMock.mock.calls[0][0] as FakeUtterance;
    expect(spokenUtterance.voice).toBe(viVoice);
    expect(spokenUtterance.lang).toBe('vi-VN');
    expect(getLastSpokenViPrompt()).toBe('Câu nhắc động đặc biệt chưa nằm trong danh mục tĩnh');
  });
});
