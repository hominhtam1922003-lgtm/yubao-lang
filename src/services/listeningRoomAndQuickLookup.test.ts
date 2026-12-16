// @vitest-environment happy-dom
import 'fake-indexeddb/auto';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  closeKaraokeListeningRoom,
  openKaraokeListeningRoom,
  renderListeningRoomBannerHtml,
} from '../components/KaraokeListeningRoom';
import { closeQuickLookupSheet, openQuickLookupSheet } from '../components/QuickLookupSheet';
import { audioService } from './audioPlayer';
import { resetDbHandle } from './db';
import {
  detectLookupLanguage,
  formatCleanLevelLabel,
  lookupHighlightedPassage,
  segmentLookupPassage,
  setSharedZhDictionaryForTest,
} from './dictionaryLookupService';
import {
  buildZhStageListeningPlaylist,
  computeShadowingGapMs,
  getTodayListeningMinutes,
  getTodayListeningSeconds,
  isFavoriteSentence,
  recordListeningSeconds,
  toggleFavoriteSentence,
  type ListeningPlaylist,
} from './listeningRoomService';
import {
  consumeNativeInitialLookupRoute,
  syncNativePendingLookupSaves,
} from './nativeQuickLookup';
import { getAllCards } from './srsEngine';

const ROOT = path.resolve(process.cwd());

describe('Phòng Nghe Karaoke, Tra Từ Bôi Đen & Cầu Nối Mobile Native', () => {
  beforeEach(() => {
    try {
      window.localStorage?.clear?.();
      window.sessionStorage?.clear?.();
    } catch {
      // Node 22 experimental localStorage shim
    }
    document.body.innerHTML = '';
    resetDbHandle();
    setSharedZhDictionaryForTest({
      version: 2,
      words: [
        {
          h: '为何',
          t: '為何',
          p: 'wèi hé',
          v: 'tại sao, vì cớ gì',
          hv: 'Vị Hà',
          pos: 'Đại từ',
          lvl: 'Chặng 4',
          hsk: 'HSK 6',
          a: 'audio/teacher-test-weihe.mp3',
        },
        {
          h: '为',
          p: 'wèi',
          v: 'vì, cho',
          hv: 'Vị',
          lvl: 'Chặng 1',
          hsk: 'HSK 2',
          alt: [{ p: 'wéi', v: 'là, làm' }],
        },
        {
          h: '何',
          p: 'hé',
          v: 'gì, nào',
          hv: 'Hà',
          lvl: 'Chặng 3',
          hsk: 'HSK 3.0-4',
        },
        {
          h: '老师',
          p: 'lǎo shī',
          v: 'thầy giáo, cô giáo',
          hv: 'Lão Sư',
          lvl: 'Chặng 1',
          hsk: 'HSK 1',
        },
      ],
      chars: {
        为: ['vị', 'wèi'],
        何: ['hà', 'hé'],
        老: ['lão', 'lǎo'],
        师: ['sư', 'shī'],
        玉: ['ngọc', 'yù'],
        宝: ['bảo', 'bǎo'],
      },
    });
  });

  afterEach(() => {
    closeKaraokeListeningRoom();
    closeQuickLookupSheet();
    audioService.stop();
    setSharedZhDictionaryForTest(null);
    delete (window as unknown as { Capacitor?: unknown }).Capacitor;
    vi.restoreAllMocks();
  });

  it('nhận diện đúng ngôn ngữ ZH/JA/EN và giữ tên riêng + từ ghép khi tách đoạn', () => {
    expect(detectLookupLanguage('为何玉宝问老师？')).toBe('zh');
    expect(detectLookupLanguage('おはようございます')).toBe('ja');
    expect(detectLookupLanguage('Good morning teacher!')).toBe('en');

    const zhTokens = segmentLookupPassage('为何玉宝问老师？', 'zh');
    expect(zhTokens).toContain('为何');
    expect(zhTokens).toContain('玉宝');
    expect(zhTokens).toContain('老师');

    expect(formatCleanLevelLabel('Chặng 4', 'HSK 6')).toBe('Bậc 6');
    expect(formatCleanLevelLabel('Chặng 1', 'HSK 3.0-1')).toBe('Bậc 1');
  });

  it('mở QuickLookupSheet hiện đủ Hán–Việt, tách chữ đơn, chip đoạn & bấm chip đổi từ ngay', async () => {
    vi.spyOn(audioService, 'playDetailed').mockResolvedValue({ ok: true, reason: 'none', retried: false });
    const res = await lookupHighlightedPassage('为何玉宝问老师', 'zh');
    expect(res).not.toBeNull();
    expect(res!.entry.hanViet).toBe('Vị Hà');
    expect(res!.entry.charBreakdown.length).toBe(2);

    await openQuickLookupSheet('为何玉宝问老师', { langHint: 'zh', autoPlay: false });
    const sheet = document.querySelector('[data-quick-lookup-sheet]');
    expect(sheet).not.toBeNull();
    expect(sheet!.textContent).toContain('为何');
    expect(sheet!.textContent).toContain('Vị Hà');
    expect(sheet!.textContent).toContain('Bậc 6');
    expect(sheet!.textContent).toContain('Tách chữ đơn');

    const chipTeacher = sheet!.querySelector<HTMLButtonElement>('[data-ql-chip="老师"]');
    expect(chipTeacher).not.toBeNull();
    chipTeacher!.click();
    await new Promise((r) => setTimeout(r, 30));
    expect(document.querySelector('[data-quick-lookup-sheet]')?.textContent).toContain('Lão Sư');

    const saveBtn = document.querySelector<HTMLButtonElement>('[data-ql-save]');
    expect(saveBtn).not.toBeNull();
    saveBtn!.click();
    await new Promise((r) => setTimeout(r, 40));
    const cards = await getAllCards();
    expect(cards.some((c) => c.hanzi === '老师')).toBe(true);
  });

  it('đếm phút nghe hôm nay, yêu thích câu & tính khoảng lặng Shadowing hợp lệ', () => {
    const fixedDate = new Date('2026-12-16T10:00:00+07:00');
    expect(getTodayListeningSeconds(fixedDate)).toBe(0);
    recordListeningSeconds(135, fixedDate);
    expect(getTodayListeningSeconds(fixedDate)).toBe(135);
    expect(getTodayListeningMinutes(fixedDate)).toBe(2);

    const gapZh = computeShadowingGapMs('老师好，我是玉宝。', 'zh', 1);
    expect(gapZh).toBeGreaterThanOrEqual(1800);
    expect(gapZh).toBeLessThanOrEqual(6000);

    const item = {
      id: 'zh-s1-0',
      lang: 'zh' as const,
      topicId: 1,
      topicTitle: 'Chào hỏi',
      target: '老师好！',
      phonetic: 'lǎo shī hǎo!',
      vi: 'Chào cô!',
    };
    expect(isFavoriteSentence(item.id)).toBe(false);
    expect(toggleFavoriteSentence(item)).toBe(true);
    expect(isFavoriteSentence(item.id)).toBe(true);
    expect(toggleFavoriteSentence(item)).toBe(false);
  });

  it('mở KaraokeListeningRoom hiện 3 dòng Karaoke, đổi chế độ Chỉ tiếng đích ẩn nghĩa Việt & gom playlist lọc tuổi', () => {
    vi.spyOn(audioService, 'playDetailed').mockResolvedValue({ ok: true, reason: 'none', retried: false });
    const playlist: ListeningPlaylist = {
      id: 'zh-stage-1',
      lang: 'zh',
      stage: 1,
      title: 'Tất cả bài khóa Chặng 1',
      subtitle: '1 chủ đề · 3 câu · khoảng 1 phút',
      items: [
        { id: 'c1', lang: 'zh', topicId: 1, topicTitle: 'Bài 1', target: '大家好！', phonetic: 'dà jiā hǎo!', vi: 'Chào cả lớp!' },
        { id: 'c2', lang: 'zh', topicId: 1, topicTitle: 'Bài 1', target: '老师好！', phonetic: 'lǎo shī hǎo!', vi: 'Chào cô!' },
        { id: 'c3', lang: 'zh', topicId: 1, topicTitle: 'Bài 1', target: '大卫，你好！', phonetic: 'Dà wèi, nǐ hǎo!', vi: 'Chào David!' },
      ],
    };

    const bannerHtml = renderListeningRoomBannerHtml({ playlist });
    expect(bannerHtml).toContain('Phòng nghe Karaoke');
    expect(bannerHtml).toContain('Nghe – nhại');

    openKaraokeListeningRoom(playlist, { initialMode: 'continuous', startIndex: 1 });
    const room = document.querySelector('[data-karaoke-room]');
    expect(room).not.toBeNull();
    expect(room!.querySelector('[data-kr-prev-line]')?.textContent).toContain('大家好！');
    expect(room!.querySelector('[data-kr-active-line]')?.textContent).toContain('老师好！');
    expect(room!.querySelector('[data-kr-active-line]')?.textContent).toContain('Chào cô!');
    expect(room!.querySelector('[data-kr-next-line]')?.textContent).toContain('大卫，你好！');

    // Chuyển sang "Chỉ tiếng đích" phải ẩn nghĩa tiếng Việt
    room!.querySelector<HTMLButtonElement>('[data-kr-mode="target-only"]')?.click();
    expect(document.querySelector('[data-kr-active-line]')?.textContent).not.toContain('Chào cô!');

    // Đổi tốc độ & bật lặp
    room!.querySelector<HTMLButtonElement>('[data-kr-speed]')?.click();
    expect(document.querySelector('[data-kr-speed]')?.textContent).toContain('1.25×');
    room!.querySelector<HTMLButtonElement>('[data-kr-repeat]')?.click();
    expect(document.querySelector('[data-kr-repeat]')?.textContent).toContain('Bật');

    // Lọc playlist nhóm 4-6 tuổi
    const childPl = buildZhStageListeningPlaylist({
      stage: 1,
      stageTitle: 'Khởi đầu',
      readings: [
        {
          id: 'r1',
          stage: 1,
          topicId: 1,
          title: 'Chào hỏi',
          mode: 'fluent',
          knownPercent: 90,
          newWords: [],
          paragraphs: [{ hanzi: '你好！', vi: 'Xin chào!', tokens: [] }],
          questions: [],
        },
      ],
      ageBand: '4-6',
    });
    expect(childPl.items.length).toBe(1);
  });

  it('đồng bộ hàng đợi lưu từ và mở từ điển từ cầu nối Native Android/iOS', async () => {
    (window as unknown as { Capacitor?: unknown }).Capacitor = {
      Plugins: {
        YubaoQuickLookup: {
          drainPendingSaves: vi.fn().mockResolvedValue({
            items: [{ term: '为何', lang: 'zh', phonetic: 'wèi hé', meaningVi: 'tại sao' }],
          }),
          consumeInitialLookup: vi.fn().mockResolvedValue({ query: '为何', lang: 'zh' }),
        },
      },
    };

    const imported = await syncNativePendingLookupSaves();
    expect(imported).toBe(1);
    const cards = await getAllCards();
    expect(cards.some((c) => c.hanzi === '为何')).toBe(true);

    const route = await consumeNativeInitialLookupRoute();
    expect(route).toBe('#/dictionary?q=%E4%B8%BA%E4%BD%95');
  });

  it('AndroidManifest & Java native khai báo chuẩn ACTION_PROCESS_TEXT và FOREGROUND_SERVICE_MEDIA_PLAYBACK', () => {
    const manifest = fs.readFileSync(
      path.join(ROOT, 'android', 'app', 'src', 'main', 'AndroidManifest.xml'),
      'utf8',
    );
    expect(manifest).toContain('android.intent.action.PROCESS_TEXT');
    expect(manifest).toContain('.ProcessTextActivity');
    expect(manifest).toContain('.YubaoMediaService');
    expect(manifest).toContain('FOREGROUND_SERVICE_MEDIA_PLAYBACK');
    expect(manifest).toContain('foregroundServiceType="mediaPlayback"');

    const decoderJava = fs.readFileSync(
      path.join(ROOT, 'android', 'app', 'src', 'main', 'java', 'online', 'yubao', 'lang', 'YubaoVaultDecoder.java'),
      'utf8',
    );
    expect(decoderJava).toContain('yb-atelier-vault-2026-v1');
    expect(decoderJava).toContain('public/data/zh-dictionary.ybc');
  });

  it('hồi quy bảo mật & chức năng: lọc tuổi QuickLookup, không chậm kép 0.56×, phím Escape, APK Origin & CSP chặt', async () => {
    // 1. Lọc tuổi trẻ em trong QuickLookupSheet
    setSharedZhDictionaryForTest({
      version: 2,
      words: [
        { h: '喝酒', p: 'hē jiǔ', v: 'uống rượu bia', hv: 'Hát Tửu', lvl: 'Chặng 2', hsk: 'HSK 2' },
      ],
      chars: {},
    });
    await openQuickLookupSheet('喝酒', { langHint: 'zh', autoPlay: false, ageBand: '7-11' });
    const childSheet = document.querySelector('[data-quick-lookup-sheet]');
    expect(childSheet).not.toBeNull();
    expect(childSheet!.textContent).toContain('nhóm tuổi lớn hơn');
    expect(childSheet!.textContent).not.toContain('uống rượu bia');
    expect(childSheet!.querySelector<HTMLButtonElement>('[data-ql-save]')?.disabled).toBe(true);

    // Đóng bằng phím Escape
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(document.querySelector('[data-quick-lookup-sheet]')).toBeNull();

    // 2. Karaoke 0.75x với audioSlow phải phát ở rate=1 (chống chậm kép 0.56x)
    const playSpy = vi.spyOn(audioService, 'playDetailed').mockResolvedValue({ ok: true, reason: 'none', retried: false });
    openKaraokeListeningRoom({
      id: 'slow-guard',
      lang: 'zh',
      stage: 1,
      title: 'Test',
      subtitle: 'Test',
      items: [
        {
          id: 's1',
          lang: 'zh',
          topicId: 1,
          topicTitle: 'T1',
          target: '你好',
          phonetic: 'nǐ hǎo',
          vi: 'Xin chào',
          audio: 'audio/normal.mp3',
          audioSlow: 'audio/slow.mp3',
        },
      ],
    });
    document.querySelector<HTMLButtonElement>('[data-kr-speed]')?.click(); // 1 -> 1.25
    document.querySelector<HTMLButtonElement>('[data-kr-speed]')?.click(); // 1.25 -> 0.75
    const lastCall = playSpy.mock.calls[playSpy.mock.calls.length - 1];
    expect(lastCall?.[0]).toBe('audio/slow.mp3');
    expect(lastCall?.[1]?.rate).toBe(1);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(document.querySelector('[data-karaoke-room]')).toBeNull();

    // 3. Kiểm cấu hình Worker (APK origin + LIVE_QUOTA_KV) và CSP không còn wildcard *.workers.dev
    const wranglerToml = fs.readFileSync(path.join(ROOT, 'workers', 'wrangler.toml'), 'utf8');
    expect(wranglerToml).toContain('https://app.yubao.local');
    expect(wranglerToml).toContain('binding = "LIVE_QUOTA_KV"');

    const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    expect(indexHtml).not.toContain('https://*.workers.dev');
    expect(indexHtml).toContain('https://yubao-gemini-proxy.yubao-app.workers.dev');

    const tauriConf = JSON.parse(fs.readFileSync(path.join(ROOT, 'src-tauri', 'tauri.conf.json'), 'utf8'));
    expect(typeof tauriConf.app?.security?.csp).toBe('string');
    expect(tauriConf.app.security.csp).not.toContain('https://*.workers.dev');
  });
});
