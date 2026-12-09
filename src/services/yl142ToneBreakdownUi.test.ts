// @vitest-environment happy-dom
/**
 * Test DOM UI YL-142 — SVG đường cao độ 5 bậc Triệu Nguyên Nhậm, Màn bóc câu âm tiết & 4 quy tắc biến điệu:
 * 1. `ToneContourSvg`: đủ 6 hình dáng (`55`, `35`, `214`, `21` nửa thanh 3, `51`, `dot`), mặc định nét trung tính
 *    (`stroke="currentColor"`, không rò màu thanh trong bài luyện tai theo D-07).
 * 2. `SentenceToneBreakdown`: mặc định hiển thị Chính tả chuẩn (`nǐ hǎo`), bấm nút chuyển lớp Đọc thực tế (`ní hǎo`),
 *    vẽ contour `'21'` cho nửa thanh 3 (`老师`), phát chậm 0,75× đặt `preservesPitch = true` & `webkitPreservesPitch = true`,
 *    chạm từng âm tiết mở hộp giải thích biến điệu.
 * 3. `PinyinLabScreen`: có đủ Quy tắc 4 (Nửa thanh 3) ở Tab 1 và mở được Tab 5 "Bóc câu" bằng bấm chuột thật.
 * 4. Tích hợp 3 màn (`DuoLessonScreen`, `StoriesScreen`, `RadioScreen`) & kiểm tĩnh D-07: 0 tham chiếu ASR.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  closeSentenceToneBreakdownModal,
  mountSentenceToneBreakdown,
  openSentenceToneBreakdownModal,
} from '../components/SentenceToneBreakdown';
import { renderToneContourSvg, renderTonePairContourSvg } from '../components/ToneContourSvg';
import { renderPinyinLabScreen } from '../screens/PinyinLabScreen';

describe('YL-142: ToneContourSvg, SentenceToneBreakdown & PinyinLab UI (Tab B)', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>';
    window.location.hash = '#/pinyin-lab';
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify([]), { status: 200 })),
    );
  });

  afterEach(() => {
    closeSentenceToneBreakdownModal();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('D-07 static ban: ToneContourSvg.ts and SentenceToneBreakdown.ts have ZERO ASR references', () => {
    const svgSrc = readFileSync(resolve(process.cwd(), 'src/components/ToneContourSvg.ts'), 'utf8');
    const bdSrc = readFileSync(resolve(process.cwd(), 'src/components/SentenceToneBreakdown.ts'), 'utf8');
    // Kiểm tra phần code thực thi (bỏ comment JSDoc)
    const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    for (const code of [stripComments(svgSrc), stripComments(bdSrc)]) {
      expect(code).not.toMatch(/speechScore|pronunciationCoach|SpeechRecognition|webkitSpeechRecognition/);
    }
  });

  it('renderToneContourSvg supports all 6 Chao contours and keeps neutral stroke by default (anti-redundancy D-07)', () => {
    for (const shape of ['55', '35', '214', '21', '51', 'dot'] as const) {
      const svg = renderToneContourSvg(shape);
      expect(svg).toContain(`data-tone-contour-svg="${shape}"`);
      expect(svg).toContain('viewBox="0 0 48 32"');
      // Mặc định showColor = false: không rò màu thanh cố định
      expect(svg).toContain('currentColor');
      expect(svg).not.toMatch(/#0284C7|#D97706|#059669|#E11D48/i);
    }
    const pairSvg = renderTonePairContourSvg('2-3');
    expect(pairSvg).toContain('data-tone-pair-contour="2-3"');
    expect(pairSvg).toContain('data-tone-contour-svg="35"');
    expect(pairSvg).toContain('data-tone-contour-svg="214"');
  });

  it('SentenceToneBreakdown defaults to citation Pinyin, toggles surface sandhi, shows half-third 21, and sets preservesPitch=true at 0.75x', () => {
    const host = document.getElementById('app')!;
    const createdAudios: Array<HTMLAudioElement & { webkitPreservesPitch?: boolean }> = [];

    const cleanup = mountSentenceToneBreakdown(host, {
      hanzi: '你好！老师',
      pinyin: 'nǐ hǎo! lǎo shī',
      vi: 'Xin chào thầy/cô!',
      audio: 'audio/demo-nihao.mp3',
      createAudioElement: (src) => {
        const fake = {
          src,
          playbackRate: 1,
          preservesPitch: false,
          webkitPreservesPitch: false,
          currentTime: 0,
          pause: vi.fn(),
          play: vi.fn(() => Promise.resolve()),
        } as unknown as HTMLAudioElement & { webkitPreservesPitch?: boolean };
        createdAudios.push(fake);
        return fake;
      },
    });

    try {
      const rootEl = host.querySelector('[data-sentence-tone-breakdown]');
      expect(rootEl?.getAttribute('data-surface-mode')).toBe('citation');

      // Mặc định lớp chính tả chuẩn: 你 = nǐ, 好 = hǎo
      const slots = host.querySelectorAll('[data-tone-slot]');
      expect(slots.length).toBe(4);
      expect(slots[0].querySelector('[data-slot-pinyin]')?.textContent).toBe('nǐ');
      // 老师 -> 老 là nửa thanh 3 (contour '21')
      expect(slots[2].getAttribute('data-contour-shape')).toBe('21');
      expect(host.querySelector('[data-slot-sandhi-badge="half-third"]')).toBeTruthy();

      // Bấm nút chuyển sang lớp Đọc thực tế -> 你 biến điệu thành ní
      host.querySelector<HTMLButtonElement>('[data-stb-toggle-surface]')!.click();
      expect(host.querySelector('[data-sentence-tone-breakdown]')?.getAttribute('data-surface-mode')).toBe('surface');
      expect(host.querySelectorAll('[data-tone-slot]')[0].querySelector('[data-slot-pinyin]')?.textContent).toBe('ní');

      // Bấm Nghe chậm 0.75x -> kiểm preservesPitch & webkitPreservesPitch = true
      host.querySelector<HTMLButtonElement>('[data-stb-play-slow]')!.click();
      expect(createdAudios.length).toBe(1);
      expect(createdAudios[0].playbackRate).toBe(0.75);
      expect(createdAudios[0].preservesPitch).toBe(true);
      expect(createdAudios[0].webkitPreservesPitch).toBe(true);

      // Chạm ô âm tiết 0 -> mở giải thích chi tiết biến điệu 3+3
      host.querySelectorAll<HTMLButtonElement>('[data-tone-slot]')[0].click();
      const detail = host.querySelector('[data-stb-slot-detail]')?.textContent ?? '';
      expect(detail).toContain('nǐ');
      expect(detail).toContain('ní');
    } finally {
      cleanup();
    }
  });

  it('PinyinLabScreen shows Rule 4 (half-third 21) and opens Tab 5 "Bóc câu" on real DOM click', async () => {
    const root = document.getElementById('app')!;
    const cleanup = await renderPinyinLabScreen(root);
    try {
      expect(root.textContent).toContain('4 Quy Tắc Biến Điệu');
      expect(root.textContent).toContain('Nửa thanh 3');
      expect(root.querySelector('[data-tone-contour-svg="21"]')).toBeTruthy();

      const bdTab = root.querySelector<HTMLButtonElement>('[data-py-tab="breakdown"]');
      expect(bdTab).toBeTruthy();
      bdTab!.click();
      expect(root.querySelector('[data-sentence-tone-breakdown]')).toBeTruthy();

      // Chọn câu mẫu số 4 ("老师很忙。") để kiểm chứng nửa thanh 3 ngay trên Tab Bóc câu
      const preset4 = root.querySelector<HTMLButtonElement>('[data-py-bd-preset="4"]');
      expect(preset4).toBeTruthy();
      preset4!.click();
      expect(root.querySelector('[data-contour-shape="21"]')).toBeTruthy();
    } finally {
      cleanup();
    }
  });

  it('openSentenceToneBreakdownModal opens/closes cleanly and Duo/Stories/Radio all wire the trigger', () => {
    openSentenceToneBreakdownModal({ hanzi: '不是', pinyin: 'bù shì', vi: 'không phải' });
    expect(document.querySelector('[data-tone-breakdown-modal="1"]')).toBeTruthy();
    document.querySelector<HTMLButtonElement>('[data-stb-modal-close]')!.click();
    expect(document.querySelector('[data-tone-breakdown-modal="1"]')).toBeNull();

    const duoSrc = readFileSync(resolve(process.cwd(), 'src/screens/DuoLessonScreen.ts'), 'utf8');
    const storiesSrc = readFileSync(resolve(process.cwd(), 'src/screens/StoriesScreen.ts'), 'utf8');
    const radioSrc = readFileSync(resolve(process.cwd(), 'src/screens/RadioScreen.ts'), 'utf8');
    expect(duoSrc).toContain('openSentenceToneBreakdownModal');
    expect(duoSrc).toContain('data-open-tone-breakdown');
    expect(storiesSrc).toContain('openSentenceToneBreakdownModal');
    expect(radioSrc).toContain('openSentenceToneBreakdownModal');
  });
});
