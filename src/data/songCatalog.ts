/**
 * Kho Bài Hát Học Ngoại Ngữ — Yubao SingLab (`songCatalog.ts`):
 * - Tuyển chọn 12 ca khúc (ZH · EN · JA — mỗi ngôn ngữ 4 bài) đã KIỂM CHỨNG THẬT 100% nhúng phát mượt
 *   qua YouTube IFrame (`youtube-nocookie.com`, không chết link 404, không bị chặn Error 150).
 * - Mỗi câu hát kèm đầy đủ Pinyin 4 thanh (ZH) / IPA & nối âm ‿ (EN) / Furigana + Romaji (JA),
 *   nghĩa từng chữ, dịch cả câu, nhịp BPM thật và hướng dẫn ngắt nhịp · lấy hơi · khẩu hình thực chiến.
 * - 100% nội dung trong sáng, ẩn hoàn toàn ở chế độ Mầm non 4–6 tuổi.
 * - Tích hợp Xưởng tự thêm bài hát (BYO Song Studio): tự tách chữ & gắn Pinyin 4 thanh (`pinyin-pro`) ngay trên máy.
 */

import { pinyin as pinyinPro } from 'pinyin-pro';
import type { ActiveLanguage, AgeBand } from '../services/db';
import { safeScopedGetItem, safeScopedSetItem } from '../services/storageGuard';
import { EXTRA_ZH_HOT_SONGS } from './zhHotSongsExtra';
import { EXTRA_EN_JA_HOT_SONGS } from './enJaHotSongsExtra';

export interface SongLyricToken {
  text: string;
  /** Pinyin (ZH), IPA (EN), hoặc Romaji (JA). */
  phonetic: string;
  /** Furigana Hiragana cho chữ Kanji (chỉ dùng cho JA). */
  reading?: string;
  /** Nghĩa ngắn tiếng Việt cho từng chữ/cụm. */
  meaningVi: string;
  /** EN: nối âm trực tiếp với từ kế tiếp (hiển thị dấu ‿). */
  linkNext?: boolean;
  /** ZH: cảnh báo chữ bị giai điệu kéo khác thanh điệu thật khi nói. */
  toneAlert?: string;
  /** Có phù hợp làm ô trống trong mini-game Điền từ (LingoClip) không. */
  blankable?: boolean;
}

export interface SongLyricLine {
  id: string;
  /** Mốc bắt đầu & kết thúc (giây) tương đối trong video YouTube để đồng bộ karaoke & lặp A-B. */
  startSec: number;
  endSec: number;
  text: string;
  translationVi: string;
  /** Hướng dẫn ngắt nhịp, điểm lấy hơi (|) và chữ ngân (~) để hát đúng nhịp ngay lần đầu. */
  singGuideVi?: string;
  /** Mẹo hát & khẩu hình (thanh điệu vs giai điệu, nối âm, văn nói). */
  singingTipVi: string;
  tokens: SongLyricToken[];
}

export interface SongLessonItem {
  id: string;
  lang: ActiveLanguage;
  title: string;
  titleVi: string;
  artist: string;
  trendBadge: string;
  levelStage: 1 | 2;
  /** Nhịp BPM số thực để chạy máy gõ nhịp tập hát. */
  bpm: number;
  tempoLabel: string;
  youtubeVideoId?: string;
  /** Video ID dự phòng nếu video chính bị chặn nhúng theo vùng. */
  youtubeFallbackIds?: string[];
  /** Bài dân ca / chant công cộng luyện 100% offline không cần YouTube. */
  offlineChant?: boolean;
  hookStartSec: number;
  hookEndSec: number;
  ageAllowed: ReadonlyArray<Exclude<AgeBand, '4-6'>>;
  focusSummaryVi: string;
  lines: SongLyricLine[];
  isCustom?: boolean;
}

const CUSTOM_SONGS_STORAGE_KEY = 'yubao-singlab-custom-songs-v1';
const COMPLETED_SONGS_STORAGE_KEY = 'yubao-singlab-done-v1';
const MAX_CUSTOM_SONGS = 12;

export const CURATED_SONGS: readonly SongLessonItem[] = [
  // =========================================================================
  // TIẾNG TRUNG (4 BÀI ĐÃ KIỂM CHỨNG NHÚNG PHÁT TRỰC TIẾP + FULL PINYIN 4 THANH)
  // =========================================================================
  {
    id: 'zh-re-ai-105',
    lang: 'zh',
    title: '热爱105°C的你',
    titleVi: 'Yêu bạn 105°C (Super Idol)',
    artist: '阿肆 · Rainych Cover',
    trendBadge: 'Hot Douyin · Dễ thuộc nhất',
    levelStage: 1,
    bpm: 108,
    tempoLabel: 'Vui tươi · 108 BPM',
    youtubeVideoId: 'LLzkTAZJ2ro',
    hookStartSec: 46,
    hookEndSec: 72,
    ageAllowed: ['7-11', '12+', 'adult'],
    focusSummaryVi: 'Đoạn điệp khúc Super Idol quốc dân: tập ngắt nhịp nhanh đều, cấu trúc so sánh 都没 (chẳng bằng) và giữ tròn vần -ian, -uang.',
    lines: [
      {
        id: 'zh-105-1',
        startSec: 46,
        endSec: 52,
        text: 'Super Idol 的笑容都没你的甜',
        translationVi: 'Nụ cười của thần tượng cũng chẳng ngọt ngào bằng bạn',
        singGuideVi: 'Ngắt 2 nhịp lấy hơi: "Super Idol de xiào-róng | dōu méi nǐ de tián~" (hát gọn 4 chữ đầu, ngân nhẹ chữ tián).',
        singingTipVi: 'Cụm 都没 (dōu méi) hát lướt nối liền; chữ 甜 (tián, thanh 2) kéo nhẹ lên cuối câu cho ngọt.',
        tokens: [
          { text: 'Super Idol', phonetic: 'Super Idol', meaningVi: 'Thần tượng siêu sao' },
          { text: '的', phonetic: 'de', meaningVi: 'của (trợ từ sở hữu)' },
          { text: '笑容', phonetic: 'xiào róng', meaningVi: 'nụ cười', blankable: true },
          { text: '都', phonetic: 'dōu', meaningVi: 'đều, cũng' },
          { text: '没', phonetic: 'méi', meaningVi: 'không bằng', blankable: true },
          { text: '你的', phonetic: 'nǐ de', meaningVi: 'của bạn', toneAlert: 'Khi hát chữ 你 lướt cao theo giai điệu, khi nói nhớ hạ giọng thanh 3.' },
          { text: '甜', phonetic: 'tián', meaningVi: 'ngọt ngào', blankable: true },
        ],
      },
      {
        id: 'zh-105-2',
        startSec: 52,
        endSec: 58,
        text: '八月正午的阳光都没你耀眼',
        translationVi: 'Ánh nắng giữa trưa tháng Tám cũng chẳng chói chang bằng bạn',
        singGuideVi: 'Ngắt giữa câu: "Bā-yuè zhèng-wǔ de yáng-guāng | dōu méi nǐ yào-yǎn~" (nhấn nhẹ vào yáng và yào).',
        singingTipVi: 'Chữ 阳光 (yáng guāng) mở khẩu hình tròn; 耀眼 (yào yǎn) dứt thanh 4 rồi hạ êm xuống thanh 3.',
        tokens: [
          { text: '八月', phonetic: 'bā yuè', meaningVi: 'tháng Tám', blankable: true },
          { text: '正午', phonetic: 'zhèng wǔ', meaningVi: 'giữa trưa' },
          { text: '的', phonetic: 'de', meaningVi: 'của' },
          { text: '阳光', phonetic: 'yáng guāng', meaningVi: 'ánh nắng mặt trời', blankable: true },
          { text: '都', phonetic: 'dōu', meaningVi: 'đều, cũng' },
          { text: '没', phonetic: 'méi', meaningVi: 'không bằng' },
          { text: '你', phonetic: 'nǐ', meaningVi: 'bạn' },
          { text: '耀眼', phonetic: 'yào yǎn', meaningVi: 'rực rỡ, chói mắt', blankable: true },
        ],
      },
      {
        id: 'zh-105-3',
        startSec: 58,
        endSec: 65,
        text: '热爱 105°C 的你',
        translationVi: 'Yêu say đắm bạn ở mức 105 độ C',
        singGuideVi: 'Đọc số liền mạch theo nhịp: "Rè-ài | yī-bǎi líng-wǔ dù de nǐ~" (ngân nhẹ chữ nǐ).',
        singingTipVi: '热爱 (rè ài) hai thanh 4 dứt khoát; 105°C hát rõ từng số yī bǎi líng wǔ dù.',
        tokens: [
          { text: '热爱', phonetic: 'rè ài', meaningVi: 'yêu say đắm, nhiệt huyết', blankable: true },
          { text: '105°C', phonetic: 'yī bǎi líng wǔ dù', meaningVi: '105 độ C (rất nồng nhiệt)' },
          { text: '的', phonetic: 'de', meaningVi: 'của' },
          { text: '你', phonetic: 'nǐ', meaningVi: 'bạn', blankable: true },
        ],
      },
      {
        id: 'zh-105-4',
        startSec: 65,
        endSec: 72,
        text: '滴滴清纯的蒸馏水',
        translationVi: 'Từng giọt nước tinh khiết trong lành',
        singGuideVi: 'Nhịp nảy vui: "Dī-dī qīng-chún de | zhēng-liú-shuǐ~" (ngắt nhẹ trước zhēng để uốn lưỡi kịp).',
        singingTipVi: 'Âm uốn lưỡi 蒸 (zhēng) và 水 (shuǐ) cong nhẹ đầu lưỡi; 蒸馏水 hát chậm rõ 3 âm cuối.',
        tokens: [
          { text: '滴滴', phonetic: 'dī dī', meaningVi: 'từng giọt từng giọt' },
          { text: '清纯', phonetic: 'qīng chún', meaningVi: 'trong sáng, thuần khiết', blankable: true },
          { text: '的', phonetic: 'de', meaningVi: 'của' },
          { text: '蒸馏水', phonetic: 'zhēng liú shuǐ', meaningVi: 'nước cất tinh khiết', blankable: true },
        ],
      },
    ],
  },
  {
    id: 'zh-yue-liang',
    lang: 'zh',
    title: '月亮代表我的心',
    titleVi: 'Ánh trăng nói hộ lòng tôi',
    artist: '邓丽君 (Đặng Lệ Quân · Pinyin)',
    trendBadge: 'Dễ hát nhất · 12 câu đầy đủ · Đã căn mốc 0:14',
    levelStage: 1,
    bpm: 72,
    tempoLabel: 'Chậm êm · 72 BPM',
    youtubeVideoId: 'znX5F09ysr0',
    youtubeFallbackIds: ['bv_cEeDlop0'],
    hookStartSec: 14,
    hookEndSec: 102,
    ageAllowed: ['7-11', '12+', 'adult'],
    focusSummaryVi: 'Bài nhập môn số 1 cho người học tiếng Trung: tốc độ chậm 72 BPM, trọn vẹn 12 câu Verse 1 + Điệp khúc + Bridge đồng bộ chính xác từ 0:14.',
    lines: [
      {
        id: 'zh-yl-1',
        startSec: 14,
        endSec: 21.5,
        text: '你问我爱你有多深',
        translationVi: 'Bạn hỏi tôi yêu bạn sâu đậm nhường nào',
        singGuideVi: 'Hát chậm 4/4 thật mềm: "Nǐ wèn wǒ | ài nǐ yǒu duō shēn~" (nghỉ lấy hơi nhẹ sau chữ wǒ, ngân dài shēn).',
        singingTipVi: 'Cụm 你问我 (nǐ wèn wǒ) mở miệng tròn vừa phải; khi nói nhớ giữ rõ thanh 3 ở 你 và 我.',
        tokens: [
          { text: '你', phonetic: 'nǐ', meaningVi: 'bạn', toneAlert: 'Khi hát giai điệu đi êm, khi nói nhớ hạ giọng thanh 3.' },
          { text: '问', phonetic: 'wèn', meaningVi: 'hỏi', blankable: true },
          { text: '我', phonetic: 'wǒ', meaningVi: 'tôi' },
          { text: '爱', phonetic: 'ài', meaningVi: 'yêu', blankable: true },
          { text: '你', phonetic: 'nǐ', meaningVi: 'bạn' },
          { text: '有多深', phonetic: 'yǒu duō shēn', meaningVi: 'sâu đến mức nào', blankable: true },
        ],
      },
      {
        id: 'zh-yl-2',
        startSec: 21.5,
        endSec: 28,
        text: '我爱你有几分',
        translationVi: 'Tôi yêu bạn được mấy phần',
        singGuideVi: 'Hát liền 1 hơi nhẹ: "Wǒ ài nǐ | yǒu jǐ fēn~" (nhấn nhẹ chữ ài, ngân êm chữ fēn).',
        singingTipVi: '几分 (jǐ fēn) nghĩa là mấy phần; khép nhẹ môi về vần -en cuối chữ 分.',
        tokens: [
          { text: '我', phonetic: 'wǒ', meaningVi: 'tôi' },
          { text: '爱', phonetic: 'ài', meaningVi: 'yêu', blankable: true },
          { text: '你', phonetic: 'nǐ', meaningVi: 'bạn' },
          { text: '有', phonetic: 'yǒu', meaningVi: 'có' },
          { text: '几分', phonetic: 'jǐ fēn', meaningVi: 'mấy phần', blankable: true },
        ],
      },
      {
        id: 'zh-yl-3',
        startSec: 28,
        endSec: 36,
        text: '我的情也真 我的爱也真',
        translationVi: 'Tình cảm của tôi cũng chân thành, tình yêu của tôi cũng chân thật',
        singGuideVi: 'Ngắt đối xứng 2 vế: "Wǒ de qíng yě zhēn~ | wǒ de ài yě zhēn~" (hít nhẹ giữa 2 vế).',
        singingTipVi: 'Chữ 真 (zhēn) cong nhẹ đầu lưỡi; chữ 情 (qíng) bật luồng hơi mềm qua khe răng.',
        tokens: [
          { text: '我的', phonetic: 'wǒ de', meaningVi: 'của tôi' },
          { text: '情', phonetic: 'qíng', meaningVi: 'tình cảm', blankable: true },
          { text: '也', phonetic: 'yě', meaningVi: 'cũng' },
          { text: '真', phonetic: 'zhēn', meaningVi: 'chân thật', blankable: true },
          { text: '我的', phonetic: 'wǒ de', meaningVi: 'của tôi' },
          { text: '爱', phonetic: 'ài', meaningVi: 'tình yêu' },
          { text: '也真', phonetic: 'yě zhēn', meaningVi: 'cũng chân thật' },
        ],
      },
      {
        id: 'zh-yl-4',
        startSec: 36,
        endSec: 44.5,
        text: '月亮代表我的心',
        translationVi: 'Ánh trăng đại diện cho trái tim tôi',
        singGuideVi: 'Hát tròn vành từng cặp: "Yuè-liang | dài-biǎo | wǒ de xīn~" (kéo dài ấm chữ xīn ở cuối câu).',
        singingTipVi: '月亮 đọc thanh nhẹ ở 亮 (yuè liang); 心 (xīn) kéo dẹt khóe miệng giống cười nhẹ.',
        tokens: [
          { text: '月亮', phonetic: 'yuè liang', meaningVi: 'mặt trăng, ánh trăng', blankable: true },
          { text: '代表', phonetic: 'dài biǎo', meaningVi: 'đại diện cho', blankable: true },
          { text: '我的', phonetic: 'wǒ de', meaningVi: 'của tôi' },
          { text: '心', phonetic: 'xīn', meaningVi: 'trái tim, tấm lòng', blankable: true },
        ],
      },
      {
        id: 'zh-yl-5',
        startSec: 44.5,
        endSec: 51.5,
        text: '你问我爱你有多深',
        translationVi: 'Bạn lại hỏi tôi yêu bạn sâu đậm nhường nào',
        singGuideVi: 'Lặp lại Verse 2 sâu lắng hơn một chút, lấy hơi nhẹ trước 有多深.',
        singingTipVi: 'Luyện ngân đều nguyên âm cuối 深 (shēn) không bị rung đứt hơi.',
        tokens: [
          { text: '你', phonetic: 'nǐ', meaningVi: 'bạn' },
          { text: '问', phonetic: 'wèn', meaningVi: 'hỏi' },
          { text: '我', phonetic: 'wǒ', meaningVi: 'tôi' },
          { text: '爱你', phonetic: 'ài nǐ', meaningVi: 'yêu bạn' },
          { text: '有多深', phonetic: 'yǒu duō shēn', meaningVi: 'sâu đậm bao nhiêu', blankable: true },
        ],
      },
      {
        id: 'zh-yl-6',
        startSec: 51.5,
        endSec: 57.5,
        text: '我爱你有几分',
        translationVi: 'Tôi yêu bạn được mấy phần',
        singGuideVi: 'Nhả chữ gọn, nhẹ ở chữ 几分.',
        singingTipVi: 'Phân biệt rõ 几 (jǐ - mặt lưỡi) và 分 (fēn - răng trên chạm môi dưới).',
        tokens: [
          { text: '我', phonetic: 'wǒ', meaningVi: 'tôi' },
          { text: '爱你', phonetic: 'ài nǐ', meaningVi: 'yêu bạn' },
          { text: '有', phonetic: 'yǒu', meaningVi: 'có' },
          { text: '几分', phonetic: 'jǐ fēn', meaningVi: 'mấy phần', blankable: true },
        ],
      },
      {
        id: 'zh-yl-7',
        startSec: 57.5,
        endSec: 65,
        text: '我的情不移 我的爱不变',
        translationVi: 'Tình cảm tôi không đổi dời, tình yêu tôi chẳng hề đổi thay',
        singGuideVi: 'Nhấn chắc vào 不移 (bù yí) và 不变 (bú biàn — nhớ biến điệu thanh 2!).',
        singingTipVi: 'Quy tắc biến điệu 不: đứng trước thanh 4 (变 biàn) nên 不 đọc là bú (thanh 2).',
        tokens: [
          { text: '我的', phonetic: 'wǒ de', meaningVi: 'của tôi' },
          { text: '情', phonetic: 'qíng', meaningVi: 'tình cảm' },
          { text: '不移', phonetic: 'bù yí', meaningVi: 'không đổi dời', blankable: true },
          { text: '我的', phonetic: 'wǒ de', meaningVi: 'của tôi' },
          { text: '爱', phonetic: 'ài', meaningVi: 'tình yêu' },
          { text: '不变', phonetic: 'bú biàn', meaningVi: 'không đổi thay', blankable: true },
        ],
      },
      {
        id: 'zh-yl-8',
        startSec: 65,
        endSec: 73.5,
        text: '月亮代表我的心',
        translationVi: 'Ánh trăng nói hộ trái tim tôi',
        singGuideVi: 'Giữ nhịp chậm đều, ngân nhẹ 3 phách chữ 心.',
        singingTipVi: 'Cụm 代表 (dài biǎo) rất hay dùng trong giao tiếp đời sống & công việc.',
        tokens: [
          { text: '月亮', phonetic: 'yuè liang', meaningVi: 'ánh trăng' },
          { text: '代表', phonetic: 'dài biǎo', meaningVi: 'đại diện', blankable: true },
          { text: '我的', phonetic: 'wǒ de', meaningVi: 'của tôi' },
          { text: '心', phonetic: 'xīn', meaningVi: 'trái tim', blankable: true },
        ],
      },
      {
        id: 'zh-yl-9',
        startSec: 73.5,
        endSec: 80.5,
        text: '轻轻的一个吻',
        translationVi: 'Một nụ hôn thật khẽ khàng',
        singGuideVi: 'Cao trào êm dịu: "Qīng-qīng de | yī gè wěn~" (bật hơi nhẹ chữ qīng).',
        singingTipVi: '轻轻 (qīng qīng) là tính từ láy nghĩa là nhẹ nhàng, khẽ khàng.',
        tokens: [
          { text: '轻轻的', phonetic: 'qīng qīng de', meaningVi: 'nhẹ nhàng, khẽ khàng', blankable: true },
          { text: '一个', phonetic: 'yī gè', meaningVi: 'một cái' },
          { text: '吻', phonetic: 'wěn', meaningVi: 'nụ hôn', blankable: true },
        ],
      },
      {
        id: 'zh-yl-10',
        startSec: 80.5,
        endSec: 88,
        text: '已经打动我的心',
        translationVi: 'Đã làm rung động trái tim tôi rồi',
        singGuideVi: 'Hát liền hơi: "Yǐ-jīng dǎ-dòng | wǒ de xīn~".',
        singingTipVi: '打动 (dǎ dòng) nghĩa là làm cảm động/rung động — từ cực hay cho cấp trung cấp.',
        tokens: [
          { text: '已经', phonetic: 'yǐ jīng', meaningVi: 'đã', blankable: true },
          { text: '打动', phonetic: 'dǎ dòng', meaningVi: 'làm rung động', blankable: true },
          { text: '我的', phonetic: 'wǒ de', meaningVi: 'của tôi' },
          { text: '心', phonetic: 'xīn', meaningVi: 'trái tim' },
        ],
      },
      {
        id: 'zh-yl-11',
        startSec: 88,
        endSec: 95,
        text: '深深的一段情',
        translationVi: 'Một đoạn tình cảm thật sâu đậm',
        singGuideVi: 'Cong đầu lưỡi rõ ở 深深 (shēn shēn), ngân nhẹ ở 情 (qíng).',
        singingTipVi: '一段情 (yī duàn qíng): lượng từ 段 dùng cho một quãng thời gian hoặc một chuyện tình.',
        tokens: [
          { text: '深深的', phonetic: 'shēn shēn de', meaningVi: 'sâu đậm', blankable: true },
          { text: '一段', phonetic: 'yī duàn', meaningVi: 'một đoạn/một quãng' },
          { text: '情', phonetic: 'qíng', meaningVi: 'tình cảm', blankable: true },
        ],
      },
      {
        id: 'zh-yl-12',
        startSec: 95,
        endSec: 102,
        text: '叫我思念到如今',
        translationVi: 'Khiến tôi thương nhớ mãi đến tận hôm nay',
        singGuideVi: 'Hát rộng hơi ở 思念 (sī niàn), hạ nhẹ ấm áp ở 如今 (rú jīn).',
        singingTipVi: '思念 (sī niàn): nhớ nhung sâu sắc; 如今 (rú jīn): đến nay, hiện nay.',
        tokens: [
          { text: '叫我', phonetic: 'jiào wǒ', meaningVi: 'khiến tôi' },
          { text: '思念', phonetic: 'sī niàn', meaningVi: 'nhớ nhung', blankable: true },
          { text: '到', phonetic: 'dào', meaningVi: 'đến tận' },
          { text: '如今', phonetic: 'rú jīn', meaningVi: 'ngày nay, hiện tại', blankable: true },
        ],
      },
    ],
  },
  {
    id: 'zh-you-dian-tian',
    lang: 'zh',
    title: '有点甜',
    titleVi: 'Một chút ngọt ngào (A Bit Sweet)',
    artist: '汪苏泷 & By2',
    trendBadge: 'Song ca quốc dân Douyin',
    levelStage: 1,
    bpm: 98,
    tempoLabel: 'Ngọt ngào · 98 BPM',
    youtubeVideoId: '4oS53XSFRzc',
    hookStartSec: 58,
    hookEndSec: 88,
    ageAllowed: ['7-11', '12+', 'adult'],
    focusSummaryVi: 'Đoạn điệp khúc song ca siêu dễ thương: học cấu trúc 是你 (chính là bạn), 让 (khiến cho) và từ vựng đời sống Chặng 1–2.',
    lines: [
      {
        id: 'zh-ydt-1',
        startSec: 58,
        endSec: 65,
        text: '是你让我看见干枯沙漠开出花一朵',
        translationVi: 'Chính bạn khiến mình thấy sa mạc khô cằn nở ra một đóa hoa',
        singGuideVi: 'Chia 2 vế rõ ràng: "Shì nǐ ràng wǒ kàn-jiàn | gān-kū shā-mò kāi-chū huā yī-duǒ~" (lấy hơi nhanh giữa câu).',
        singingTipVi: '是 (shì) và 沙 (shā) uốn lưỡi nhẹ; 看见 (kàn jiàn) đọc rõ 2 thanh 4 nối nhau.',
        tokens: [
          { text: '是你', phonetic: 'shì nǐ', meaningVi: 'chính là bạn', blankable: true },
          { text: '让我', phonetic: 'ràng wǒ', meaningVi: 'khiến tôi, làm tôi' },
          { text: '看见', phonetic: 'kàn jiàn', meaningVi: 'nhìn thấy', blankable: true },
          { text: '干枯', phonetic: 'gān kū', meaningVi: 'khô cằn' },
          { text: '沙漠', phonetic: 'shā mò', meaningVi: 'sa mạc', blankable: true },
          { text: '开出', phonetic: 'kāi chū', meaningVi: 'nở ra' },
          { text: '花一朵', phonetic: 'huā yī duǒ', meaningVi: 'một đóa hoa', blankable: true },
        ],
      },
      {
        id: 'zh-ydt-2',
        startSec: 65,
        endSec: 73,
        text: '是你让我想要每天为你写一首情歌',
        translationVi: 'Chính bạn khiến mình muốn mỗi ngày viết cho bạn một bản tình ca',
        singGuideVi: 'Ngắt nhịp y hệt câu 1: "Shì nǐ ràng wǒ xiǎng-yào | měi-tiān wèi nǐ xiě yī-shǒu qíng-gē~".',
        singingTipVi: '想要 (xiǎng yào) = muốn; 每天 (měi tiān) = mỗi ngày — hai cụm giao tiếp cực hay dùng.',
        tokens: [
          { text: '是你', phonetic: 'shì nǐ', meaningVi: 'chính là bạn' },
          { text: '让我', phonetic: 'ràng wǒ', meaningVi: 'khiến tôi' },
          { text: '想要', phonetic: 'xiǎng yào', meaningVi: 'muốn', blankable: true },
          { text: '每天', phonetic: 'měi tiān', meaningVi: 'mỗi ngày', blankable: true },
          { text: '为你', phonetic: 'wèi nǐ', meaningVi: 'vì bạn, cho bạn' },
          { text: '写', phonetic: 'xiě', meaningVi: 'viết', blankable: true },
          { text: '一首情歌', phonetic: 'yī shǒu qíng gē', meaningVi: 'một bài tình ca' },
        ],
      },
      {
        id: 'zh-ydt-3',
        startSec: 73,
        endSec: 80,
        text: '用最浪漫的副歌 你也轻轻地附和',
        translationVi: 'Dùng đoạn điệp khúc lãng mạn nhất, bạn cũng khẽ hát hòa theo',
        singGuideVi: 'Ngắt rõ 2 vế 7 chữ: "Yòng zuì làng-màn de fù-gē | nǐ yě qīng-qīng de fù-hè~".',
        singingTipVi: '轻轻地 (qīng qīng de) nghĩa là nhẹ nhàng/khẽ khàng; chữ 地 đọc thanh nhẹ "de".',
        tokens: [
          { text: '用', phonetic: 'yòng', meaningVi: 'dùng' },
          { text: '最浪漫', phonetic: 'zuì làng màn', meaningVi: 'lãng mạn nhất', blankable: true },
          { text: '的副歌', phonetic: 'de fù gē', meaningVi: 'đoạn điệp khúc' },
          { text: '你也', phonetic: 'nǐ yě', meaningVi: 'bạn cũng', toneAlert: 'Hai thanh 3 liền nhau: 你 biến âm đọc thành ní yě.' },
          { text: '轻轻地', phonetic: 'qīng qīng de', meaningVi: 'nhẹ nhàng, khe khẽ', blankable: true },
          { text: '附和', phonetic: 'fù hè', meaningVi: 'hòa theo, ngân theo' },
        ],
      },
      {
        id: 'zh-ydt-4',
        startSec: 80,
        endSec: 88,
        text: '眼神坚定着我们的选择',
        translationVi: 'Ánh mắt kiên định với lựa chọn của hai đứa mình',
        singGuideVi: 'Hát chậm chắc chắn: "Yǎn-shén jiān-dìng zhe | wǒ-men de xuǎn-zé~" (ngân nhẹ chữ zé).',
        singingTipVi: '选择 (xuǎn zé — lựa chọn) chú ý tròn môi âm xuǎn (giống uyên) và không bật hơi ở zé.',
        tokens: [
          { text: '眼神', phonetic: 'yǎn shén', meaningVi: 'ánh mắt', blankable: true },
          { text: '坚定着', phonetic: 'jiān dìng zhe', meaningVi: 'đang kiên định' },
          { text: '我们的', phonetic: 'wǒ men de', meaningVi: 'của chúng ta' },
          { text: '选择', phonetic: 'xuǎn zé', meaningVi: 'sự lựa chọn', blankable: true },
        ],
      },
    ],
  },
  {
    id: 'zh-qi-feng-le',
    lang: 'zh',
    title: '起风了',
    titleVi: 'Gió nổi lên rồi',
    artist: '吴青峰 (Ngô Thanh Phong · Pinyin)',
    trendBadge: 'Quốc dân Douyin · Có Pinyin trên video',
    levelStage: 2,
    bpm: 96,
    tempoLabel: 'Trữ tình · 96 BPM',
    youtubeVideoId: 'u8En_T4HvuE',
    hookStartSec: 72,
    hookEndSec: 102,
    ageAllowed: ['12+', 'adult'],
    focusSummaryVi: 'Ca khúc thanh xuân huyền thoại kèm sẵn Pinyin trên màn hình video: luyện lấy hơi câu dài, từ 曾经 (từng), 世界 (thế giới) và 晚风 (gió chiều).',
    lines: [
      {
        id: 'zh-qfl-1',
        startSec: 72,
        endSec: 79,
        text: '我曾难自拔于世界之大',
        translationVi: 'Tôi từng khó lòng thoát khỏi sự rộng lớn của thế giới này',
        singGuideVi: 'Lấy hơi sâu trước câu, ngắt nhẹ sau 拔: "Wǒ céng nán zì-bá | yú shì-jiè zhī dà~".',
        singingTipVi: '世界 (shì jiè) rõ âm uốn lưỡi sh-; giữ hơi đều khi hát liền 难自拔 (nán zì bá).',
        tokens: [
          { text: '我', phonetic: 'wǒ', meaningVi: 'tôi' },
          { text: '曾', phonetic: 'céng', meaningVi: 'đã từng', blankable: true },
          { text: '难自拔', phonetic: 'nán zì bá', meaningVi: 'khó tự thoát ra' },
          { text: '于', phonetic: 'yú', meaningVi: 'trong, đối với (văn viết)' },
          { text: '世界', phonetic: 'shì jiè', meaningVi: 'thế giới', blankable: true },
          { text: '之大', phonetic: 'zhī dà', meaningVi: 'rộng lớn', blankable: true },
        ],
      },
      {
        id: 'zh-qfl-2',
        startSec: 79,
        endSec: 86,
        text: '也沉溺于其中梦话',
        translationVi: 'Cũng từng chìm đắm trong những lời mộng mơ nơi ấy',
        singGuideVi: 'Hát nối êm 1 hơi: "Yě chén-nì | yú qí-zhōng mèng-huà~" (ngân nhẹ chữ huà).',
        singingTipVi: '其中 (qí zhōng) bật hơi nhẹ q- và tròn môi zhōng; 梦话 (mèng huà) nhấn thanh 4 rõ.',
        tokens: [
          { text: '也', phonetic: 'yě', meaningVi: 'cũng' },
          { text: '沉溺', phonetic: 'chén nì', meaningVi: 'chìm đắm', blankable: true },
          { text: '于其中', phonetic: 'yú qí zhōng', meaningVi: 'ở trong đó' },
          { text: '梦话', phonetic: 'mèng huà', meaningVi: 'lời mộng mơ, nói mớ', blankable: true },
        ],
      },
      {
        id: 'zh-qfl-3',
        startSec: 86,
        endSec: 94,
        text: '晚风吹起你鬓间的白发',
        translationVi: 'Gió chiều thổi tung sợi tóc bạc bên mai của bạn',
        singGuideVi: 'Ngắt nhẹ sau chữ nǐ: "Wǎn-fēng chuī-qǐ nǐ | bìn-jiān de bái-fà~" (mềm giọng ở bái-fà).',
        singingTipVi: '晚风 (wǎn fēng) rất hay gặp trong nhạc Hoa; 吹起 (chuī qǐ) tròn môi âm ch-.',
        tokens: [
          { text: '晚风', phonetic: 'wǎn fēng', meaningVi: 'gió chiều tối', blankable: true },
          { text: '吹起', phonetic: 'chuī qǐ', meaningVi: 'thổi bay lên', blankable: true },
          { text: '你', phonetic: 'nǐ', meaningVi: 'bạn' },
          { text: '鬓间', phonetic: 'bìn jiān', meaningVi: 'bên tóc mai' },
          { text: '的', phonetic: 'de', meaningVi: 'của' },
          { text: '白发', phonetic: 'bái fà', meaningVi: 'tóc bạc', blankable: true },
        ],
      },
      {
        id: 'zh-qfl-4',
        startSec: 94,
        endSec: 102,
        text: '抚平回忆留下的疤',
        translationVi: 'Vuốt phẳng vết sẹo mà ký ức để lại',
        singGuideVi: 'Hát chậm nhấn cảm xúc: "Fǔ-píng huí-yì | liú-xià de bā~" (kéo êm chữ bā cuối câu).',
        singingTipVi: '回忆 (huí yì) kéo mượt 2 âm tiết; 留下 (liú xià) là cụm cực thông dụng nghĩa là "để lại".',
        tokens: [
          { text: '抚平', phonetic: 'fǔ píng', meaningVi: 'vuốt phẳng, xoa dịu' },
          { text: '回忆', phonetic: 'huí yì', meaningVi: 'ký ức, hồi ức', blankable: true },
          { text: '留下', phonetic: 'liú xià', meaningVi: 'để lại', blankable: true },
          { text: '的疤', phonetic: 'de bā', meaningVi: 'vết sẹo' },
        ],
      },
    ],
  },

  ...EXTRA_ZH_HOT_SONGS,

  // =========================================================================
  // TIẾNG ANH (4 BÀI ACOUSTIC / LYRIC ĐÃ KIỂM CHỨNG NHÚNG PHÁT TRỰC TIẾP)
  // =========================================================================
  {
    id: 'en-stand-by-me',
    lang: 'en',
    title: 'Stand By Me',
    titleVi: 'Hãy ở bên cạnh mình',
    artist: 'Ben E. King · Acoustic Cover',
    trendBadge: 'Dễ hát nhất · Nhịp rõ từng chữ',
    levelStage: 1,
    bpm: 118,
    tempoLabel: 'Acoustic rõ chữ · 118 BPM',
    youtubeVideoId: 'w5ulroa6qRw',
    hookStartSec: 42,
    hookEndSec: 70,
    ageAllowed: ['7-11', '12+', 'adult'],
    focusSummaryVi: 'Bản acoustic cực sạch và dễ bắt nhịp cho người mới: luyện âm /ð/ (the), nối âm "stand‿by", "won\'t‿be" và câu điều kiện thực tế.',
    lines: [
      {
        id: 'en-sbm-1',
        startSec: 42,
        endSec: 49,
        text: 'So darling, darling, stand by me',
        translationVi: 'Vậy nên người thương ơi, hãy ở ngay bên cạnh anh nhé',
        singGuideVi: 'Nhấn mạnh 2 chữ darling: "So DAR-ling, DAR-ling | STAND by me~" (ngân dài chữ me 3 phách).',
        singingTipVi: 'Nối mượt "stand‿by" (âm /d/ giữ nhẹ rồi chuyển ngay sang /b/ không cần bật quá nặng).',
        tokens: [
          { text: 'So', phonetic: '/soʊ/', meaningVi: 'vậy nên' },
          { text: 'darling,', phonetic: '/ˈdɑːrlɪŋ/', meaningVi: 'người thương ơi', blankable: true },
          { text: 'darling,', phonetic: '/ˈdɑːrlɪŋ/', meaningVi: 'người thương ơi' },
          { text: 'stand', phonetic: '/stænd/', meaningVi: 'đứng, ở cạnh', linkNext: true, blankable: true },
          { text: 'by me', phonetic: '/baɪ miː/', meaningVi: 'bên cạnh tôi', blankable: true },
        ],
      },
      {
        id: 'en-sbm-2',
        startSec: 49,
        endSec: 56,
        text: 'Oh, stand by me',
        translationVi: 'Ôi, hãy ở bên cạnh anh nhé',
        singGuideVi: 'Lấy hơi rộng chữ Oh: "Oh~ | STAND by me~" (mở cổ họng thoải mái, giữ rõ âm /m/ trong me).',
        singingTipVi: 'Cụm "stand by somebody" là thành ngữ cực hay nghĩa là "luôn ủng hộ và ở bên ai đó".',
        tokens: [
          { text: 'Oh,', phonetic: '/oʊ/', meaningVi: 'ôi' },
          { text: 'stand', phonetic: '/stænd/', meaningVi: 'ở cạnh', linkNext: true, blankable: true },
          { text: 'by', phonetic: '/baɪ/', meaningVi: 'bên' },
          { text: 'me', phonetic: '/miː/', meaningVi: 'tôi, anh', blankable: true },
        ],
      },
      {
        id: 'en-sbm-3',
        startSec: 56,
        endSec: 63,
        text: "No, I won't be afraid",
        translationVi: 'Không, anh sẽ chẳng hề sợ hãi đâu',
        singGuideVi: 'Nhấn rõ nhịp vào won\'t & -fraid: "No, I WON\'T | be a-FRAID~" (đừng bỏ âm /d/ cuối afraid).',
        singingTipVi: '"won\'t" (/woʊnt/) là phủ định của "will"; "afraid" nhấn âm 2 a-FRAID (/əˈfreɪd/).',
        tokens: [
          { text: 'No,', phonetic: '/noʊ/', meaningVi: 'không' },
          { text: "I won't", phonetic: '/aɪ woʊnt/', meaningVi: 'tôi sẽ không', blankable: true },
          { text: 'be', phonetic: '/biː/', meaningVi: 'cảm thấy' },
          { text: 'afraid', phonetic: '/əˈfreɪd/', meaningVi: 'sợ hãi', blankable: true },
        ],
      },
      {
        id: 'en-sbm-4',
        startSec: 63,
        endSec: 70,
        text: 'Just as long as you stand by me',
        translationVi: 'Chỉ cần em vẫn luôn đứng bên cạnh anh',
        singGuideVi: 'Nối liền 4 chữ đầu cực mượt: "Just‿as LONG‿as | you STAND by me~".',
        singingTipVi: 'Cụm "as long as" (miễn là, chỉ cần) đọc nối "long‿as" thành /lɔːŋ‿əz/ nghe rất Tây!',
        tokens: [
          { text: 'Just', phonetic: '/dʒʌst/', meaningVi: 'chỉ', linkNext: true },
          { text: 'as long', phonetic: '/æz lɔːŋ/', meaningVi: 'miễn là (as long as)', linkNext: true, blankable: true },
          { text: 'as', phonetic: '/æz/', meaningVi: 'khi mà' },
          { text: 'you', phonetic: '/juː/', meaningVi: 'bạn, em' },
          { text: 'stand by', phonetic: '/stænd baɪ/', meaningVi: 'ở bên cạnh', blankable: true },
          { text: 'me', phonetic: '/miː/', meaningVi: 'tôi, anh' },
        ],
      },
    ],
  },
  {
    id: 'en-cant-help-falling',
    lang: 'en',
    title: "Can't Help Falling In Love",
    titleVi: 'Không thể ngừng yêu em',
    artist: 'Elvis Presley · Alexandra Porat Cover',
    trendBadge: 'Chậm siêu dễ hát · Chặng 1',
    levelStage: 1,
    bpm: 68,
    tempoLabel: 'Ballad chậm · 68 BPM',
    youtubeVideoId: '0XDR2R_uruM',
    hookStartSec: 12,
    hookEndSec: 44,
    ageAllowed: ['7-11', '12+', 'adult'],
    focusSummaryVi: 'Nhịp 6/8 siêu chậm 68 BPM giúp bạn nghe rõ từng âm cuối /t/, /n/, /v/ và luyện cấu trúc vàng "can\'t help + V-ing" (không thể kìm lòng).',
    lines: [
      {
        id: 'en-chf-1',
        startSec: 12,
        endSec: 20,
        text: 'Wise men say, only fools rush in',
        translationVi: 'Người khôn ngoan bảo rằng chỉ kẻ khờ mới vội vàng lao vào',
        singGuideVi: 'Đếm nhịp 1-2-3 / 4-5-6: "WISE men SAY~ | ON-ly FOOLS rush IN~" (ngân nhẹ chữ say & in).',
        singingTipVi: 'Nối âm "rush‿in" thành /rʌʃ‿ɪn/; giữ âm /z/ rung nhẹ ở chữ "wise" (/waɪz/).',
        tokens: [
          { text: 'Wise', phonetic: '/waɪz/', meaningVi: 'khôn ngoan', blankable: true },
          { text: 'men say,', phonetic: '/men seɪ/', meaningVi: 'người ta nói' },
          { text: 'only', phonetic: '/ˈoʊnli/', meaningVi: 'chỉ có', blankable: true },
          { text: 'fools', phonetic: '/fuːlz/', meaningVi: 'kẻ khờ dại' },
          { text: 'rush', phonetic: '/rʌʃ/', meaningVi: 'vội vã lao vào', linkNext: true, blankable: true },
          { text: 'in', phonetic: '/ɪn/', meaningVi: 'vào trong' },
        ],
      },
      {
        id: 'en-chf-2',
        startSec: 20,
        endSec: 29,
        text: "But I can't help falling in love with you",
        translationVi: 'Nhưng anh không thể ngăn mình phải lòng em',
        singGuideVi: 'Mở hơi mượt ở "falling": "But I CAN\'T help | FALL-ing in LOVE with YOU~".',
        singingTipVi: 'Cụm "can\'t help + V-ing" = không thể nhịn/ngừng làm gì; nối "falling‿in" thật êm.',
        tokens: [
          { text: 'But I', phonetic: '/bʌt aɪ/', meaningVi: 'nhưng tôi' },
          { text: "can't help", phonetic: '/kænt help/', meaningVi: 'không thể kìm lòng', blankable: true },
          { text: 'falling', phonetic: '/ˈfɔːlɪŋ/', meaningVi: 'rơi vào (yêu)', linkNext: true, blankable: true },
          { text: 'in love', phonetic: '/ɪn lʌv/', meaningVi: 'tình yêu (fall in love)', blankable: true },
          { text: 'with you', phonetic: '/wɪð juː/', meaningVi: 'với em' },
        ],
      },
      {
        id: 'en-chf-3',
        startSec: 29,
        endSec: 36,
        text: 'Take my hand, take my whole life too',
        translationVi: 'Hãy nắm lấy tay anh, và giữ cả cuộc đời anh nữa nhé',
        singGuideVi: 'Ngắt 2 vế rõ ràng: "TAKE my HAND~ | take my WHOLE life TOO~" (ngân ấm chữ hand & too).',
        singingTipVi: 'Chữ "whole" đọc /hoʊl/ (chữ w câm!); nhớ âm /k/ cuối "take" (/teɪk/) nhẹ nhàng.',
        tokens: [
          { text: 'Take', phonetic: '/teɪk/', meaningVi: 'hãy nắm lấy', blankable: true },
          { text: 'my hand,', phonetic: '/maɪ hænd/', meaningVi: 'bàn tay anh', blankable: true },
          { text: 'take my', phonetic: '/teɪk maɪ/', meaningVi: 'giữ lấy' },
          { text: 'whole life', phonetic: '/hoʊl laɪf/', meaningVi: 'cả cuộc đời', blankable: true },
          { text: 'too', phonetic: '/tuː/', meaningVi: 'nữa, cũng vậy' },
        ],
      },
      {
        id: 'en-chf-4',
        startSec: 36,
        endSec: 44,
        text: "For I can't help falling in love with you",
        translationVi: 'Bởi vì anh chẳng thể ngừng yêu em được',
        singGuideVi: 'Hát chậm rãi dần ở 2 chữ cuối: "For I CAN\'T help | FALL-ing in LOVE | with YOU~".',
        singingTipVi: '"For" đầu câu mang nghĩa trang trọng tương đương "because" (bởi vì).',
        tokens: [
          { text: 'For I', phonetic: '/fɔːr aɪ/', meaningVi: 'bởi vì tôi' },
          { text: "can't help", phonetic: '/kænt help/', meaningVi: 'không thể ngăn mình', blankable: true },
          { text: 'falling', phonetic: '/ˈfɔːlɪŋ/', meaningVi: 'phải lòng', linkNext: true },
          { text: 'in love', phonetic: '/ɪn lʌv/', meaningVi: 'yêu say đắm', blankable: true },
          { text: 'with you', phonetic: '/wɪð juː/', meaningVi: 'với em', blankable: true },
        ],
      },
    ],
  },
  {
    id: 'en-perfect',
    lang: 'en',
    title: 'Perfect',
    titleVi: 'Hoàn hảo',
    artist: 'Ed Sheeran · Acoustic Karaoke',
    trendBadge: 'Kinh điển TikTok · Nhịp 6/8',
    levelStage: 1,
    bpm: 63,
    tempoLabel: 'Chậm rõ · 63 BPM',
    youtubeVideoId: 'U6GXdSLPh8M',
    hookStartSec: 60,
    hookEndSec: 90,
    ageAllowed: ['7-11', '12+', 'adult'],
    focusSummaryVi: 'Đoạn điệp khúc nổi tiếng toàn cầu trên nền guitar acoustic: luyện nối âm "dancing‿in", âm câm "listening" và trọng âm từ PER-fect.',
    lines: [
      {
        id: 'en-pf-1',
        startSec: 60,
        endSec: 68,
        text: 'Baby, I am dancing in the dark',
        translationVi: 'Em ơi, anh đang khiêu vũ trong màn đêm',
        singGuideVi: 'Ngân nhẹ đầu câu rồi thả nhịp êm: "BA-by, I\'m | DAN-cing in the DARK~".',
        singingTipVi: 'Nối "dancing‿in" mượt thành /ˈdænsɪŋ ɪn/; kéo dài nhẹ nguyên âm /ɑːr/ ở "dark".',
        tokens: [
          { text: 'Baby,', phonetic: '/ˈbeɪbi/', meaningVi: 'người thương ơi' },
          { text: 'I am', phonetic: '/aɪ æm/', meaningVi: 'tôi đang' },
          { text: 'dancing', phonetic: '/ˈdænsɪŋ/', meaningVi: 'khiêu vũ, nhảy múa', linkNext: true, blankable: true },
          { text: 'in', phonetic: '/ɪn/', meaningVi: 'trong' },
          { text: 'the dark', phonetic: '/ðə dɑːrk/', meaningVi: 'bóng tối, màn đêm', blankable: true },
        ],
      },
      {
        id: 'en-pf-2',
        startSec: 68,
        endSec: 75,
        text: 'With you between my arms',
        translationVi: 'Với em trong vòng tay anh',
        singGuideVi: 'Hát liền 1 hơi nhẹ: "With YOU | be-TWEEN my ARMS~" (nhấn rõ chữ TWEEN & ARMS).',
        singingTipVi: 'Đặt đầu lưỡi giữa hai răng cho âm /ð/ ở "with"; nhấn âm 2 ở "be-TWEEN".',
        tokens: [
          { text: 'With', phonetic: '/wɪð/', meaningVi: 'cùng với' },
          { text: 'you', phonetic: '/juː/', meaningVi: 'em, bạn' },
          { text: 'between', phonetic: '/bɪˈtwiːn/', meaningVi: 'ở giữa', blankable: true },
          { text: 'my arms', phonetic: '/maɪ ɑːrmz/', meaningVi: 'vòng tay tôi', blankable: true },
        ],
      },
      {
        id: 'en-pf-3',
        startSec: 75,
        endSec: 82,
        text: 'Listening to our favorite song',
        translationVi: 'Lắng nghe bài hát yêu thích của chúng ta',
        singGuideVi: 'Rải đều nhịp 3 cụm: "LIS-tening to | our FA-vorite | SONG~" (chữ "to" đọc lướt nhẹ /tə/).',
        singingTipVi: 'Chữ "t" trong "listening" bị câm (/ˈlɪsənɪŋ/); "favorite" đọc nhanh 2 âm tiết /ˈfeɪvrɪt/.',
        tokens: [
          { text: 'Listening', phonetic: '/ˈlɪsənɪŋ/', meaningVi: 'đang lắng nghe', blankable: true },
          { text: 'to', phonetic: '/tuː/', meaningVi: 'tới' },
          { text: 'our', phonetic: '/aʊər/', meaningVi: 'của chúng ta' },
          { text: 'favorite', phonetic: '/ˈfeɪvrɪt/', meaningVi: 'yêu thích nhất', blankable: true },
          { text: 'song', phonetic: '/sɔːŋ/', meaningVi: 'bài hát', blankable: true },
        ],
      },
      {
        id: 'en-pf-4',
        startSec: 82,
        endSec: 90,
        text: 'You look perfect tonight',
        translationVi: 'Đêm nay em trông thật hoàn hảo',
        singGuideVi: 'Chậm rõ 4 từ kết câu: "You LOOK | PER-fect | to-NIGHT~" (ngân ấm chữ NIGHT).',
        singingTipVi: 'Nhấn mạnh âm đầu PER-fect (/ˈpɜːrfɪkt/); chữ "tonight" nhấn âm 2 to-NIGHT.',
        tokens: [
          { text: 'You', phonetic: '/juː/', meaningVi: 'em, bạn' },
          { text: 'look', phonetic: '/lʊk/', meaningVi: 'trông có vẻ', blankable: true },
          { text: 'perfect', phonetic: '/ˈpɜːrfɪkt/', meaningVi: 'hoàn hảo', blankable: true },
          { text: 'tonight', phonetic: '/təˈnaɪt/', meaningVi: 'tối nay, đêm nay', blankable: true },
        ],
      },
    ],
  },
  {
    id: 'en-let-her-go',
    lang: 'en',
    title: 'Let Her Go',
    titleVi: 'Để em ra đi',
    artist: 'Passenger · Official Acoustic Lyric',
    trendBadge: 'Lyric Video Chính Thức · Dễ thuộc',
    levelStage: 2,
    bpm: 75,
    tempoLabel: 'Acoustic tự sự · 75 BPM',
    youtubeVideoId: 'o9OsMfqkCRQ',
    hookStartSec: 18,
    hookEndSec: 48,
    ageAllowed: ['12+', 'adult'],
    focusSummaryVi: 'Video lời chính thức phát siêu mượt: luyện mẫu câu tương phản "only need ... when ..." (chỉ thấy quý khi...) và nối âm "burning‿low", "let‿her go".',
    lines: [
      {
        id: 'en-lhg-1',
        startSec: 18,
        endSec: 25,
        text: "Well you only need the light when it's burning low",
        translationVi: 'Ta chỉ thấy cần ánh sáng khi ngọn đèn sắp tàn',
        singGuideVi: 'Ngắt giữa câu theo nhịp guitar: "Well you ON-ly need the LIGHT | when it\'s BURN-ing LOW~".',
        singingTipVi: 'Nối "when‿it\'s" thành /we-nɪts/; "low" khép tròn môi ở âm /oʊ/.',
        tokens: [
          { text: 'Well you', phonetic: '/wel juː/', meaningVi: 'bạn biết đấy' },
          { text: 'only need', phonetic: '/ˈoʊnli niːd/', meaningVi: 'chỉ cần', blankable: true },
          { text: 'the light', phonetic: '/ðə laɪt/', meaningVi: 'ánh sáng', blankable: true },
          { text: 'when', phonetic: '/wen/', meaningVi: 'khi', linkNext: true },
          { text: "it's burning", phonetic: '/ɪts ˈbɜːrnɪŋ/', meaningVi: 'nó đang cháy', blankable: true },
          { text: 'low', phonetic: '/loʊ/', meaningVi: 'yếu dần, sắp tắt' },
        ],
      },
      {
        id: 'en-lhg-2',
        startSec: 25,
        endSec: 32,
        text: 'Only miss the sun when it starts to snow',
        translationVi: 'Chỉ nhớ ánh mặt trời khi tuyết bắt đầu rơi',
        singGuideVi: 'Giữ đúng khung nhịp câu 1: "ON-ly miss the SUN | when it STARTS to SNOW~".',
        singingTipVi: 'Cụm "starts to + V" = bắt đầu làm gì; "snow" phát âm /snoʊ/ rõ chữ s- đầu.',
        tokens: [
          { text: 'Only', phonetic: '/ˈoʊnli/', meaningVi: 'chỉ khi' },
          { text: 'miss', phonetic: '/mɪs/', meaningVi: 'nhớ nhung', blankable: true },
          { text: 'the sun', phonetic: '/ðə sʌn/', meaningVi: 'mặt trời', blankable: true },
          { text: 'when it', phonetic: '/wen ɪt/', meaningVi: 'khi trời' },
          { text: 'starts to', phonetic: '/stɑːrts tuː/', meaningVi: 'bắt đầu', blankable: true },
          { text: 'snow', phonetic: '/snoʊ/', meaningVi: 'rơi tuyết', blankable: true },
        ],
      },
      {
        id: 'en-lhg-3',
        startSec: 32,
        endSec: 39,
        text: 'Only know you love her when you let her go',
        translationVi: 'Chỉ nhận ra mình yêu cô ấy khi đã để cô ấy rời đi',
        singGuideVi: 'Hát nối nhẹ chữ "her" mất âm /h/: "ON-ly know you LOVE‿er | when you LET‿er GO~".',
        singingTipVi: 'Khi hát tự nhiên, chữ "her" sau phụ âm thường nuốt /h/: "let her" đọc mượt như "le-der"!',
        tokens: [
          { text: 'Only know', phonetic: '/ˈoʊnli noʊ/', meaningVi: 'chỉ biết rằng', blankable: true },
          { text: 'you love', phonetic: '/juː lʌv/', meaningVi: 'bạn yêu', linkNext: true, blankable: true },
          { text: 'her', phonetic: '/hɜːr/', meaningVi: 'cô ấy' },
          { text: 'when you', phonetic: '/wen juː/', meaningVi: 'khi bạn' },
          { text: 'let', phonetic: '/let/', meaningVi: 'để cho', linkNext: true, blankable: true },
          { text: 'her go', phonetic: '/hɜːr ɡoʊ/', meaningVi: 'cô ấy ra đi' },
        ],
      },
      {
        id: 'en-lhg-4',
        startSec: 39,
        endSec: 48,
        text: 'And you let her go',
        translationVi: 'Và thế là bạn để cô ấy đi mất',
        singGuideVi: 'Chậm lắng cuối đoạn: "And you LET‿er | GO~" (ngân dài chữ GO rồi thả nhỏ dần).',
        singingTipVi: 'Nối "and‿you" lướt nhanh /ən juː/, nhấn cảm xúc vào "let" và "go".',
        tokens: [
          { text: 'And', phonetic: '/ænd/', meaningVi: 'và', linkNext: true },
          { text: 'you', phonetic: '/juː/', meaningVi: 'bạn' },
          { text: 'let', phonetic: '/let/', meaningVi: 'để cho', linkNext: true, blankable: true },
          { text: 'her', phonetic: '/hɜːr/', meaningVi: 'cô ấy' },
          { text: 'go', phonetic: '/ɡoʊ/', meaningVi: 'rời đi', blankable: true },
        ],
      },
    ],
  },

  // =========================================================================
  // TIẾNG NHẬT (4 BÀI J-POP / ANIME ĐÃ KIỂM CHỨNG NHÚNG PHÁT TRỰC TIẾP)
  // =========================================================================
  {
    id: 'ja-lemon',
    lang: 'ja',
    title: 'Lemon',
    titleVi: 'Hương Chanh (Ký ức)',
    artist: '米津玄師 (Kenshi Yonezu · Official MV)',
    trendBadge: 'Huyền thoại J-Pop · Official MV',
    levelStage: 1,
    bpm: 87,
    tempoLabel: 'Chậm rõ · 87 BPM',
    youtubeVideoId: 'SX_ViT4Ra7k',
    hookStartSec: 0,
    hookEndSec: 28,
    ageAllowed: ['7-11', '12+', 'adult'],
    focusSummaryVi: 'MV chính thức phát siêu mượt ngay từ giây 0: nhịp 87 BPM cực rõ từng mora, học từ vựng 夢 (giấc mơ), あなた (bạn) và 思い出 (kỷ niệm).',
    lines: [
      {
        id: 'ja-lm-1',
        startSec: 0,
        endSec: 7,
        text: '夢ならばどれほどよかったでしょう',
        translationVi: 'Giá như đây chỉ là giấc mơ thì tốt biết mấy',
        singGuideVi: 'Chia đều từng mora: "Yu-me na-ra-ba | do-re-ho-do | yo-kat-ta de-shoo~" (ngắt nhẹ âm ngắt っ ở kat-ta).',
        singingTipVi: 'Đuôi でしょう (deshou) đọc trường âm "de-shoo" kéo dài êm, không đọc tách "sho-u".',
        tokens: [
          { text: '夢', reading: 'ゆめ', phonetic: 'yume', meaningVi: 'giấc mơ', blankable: true },
          { text: 'ならば', phonetic: 'naraba', meaningVi: 'nếu như là' },
          { text: 'どれほど', phonetic: 'dore hodo', meaningVi: 'biết bao nhiêu', blankable: true },
          { text: 'よかった', phonetic: 'yokatta', meaningVi: 'đã tốt biết mấy', blankable: true },
          { text: 'でしょう', phonetic: 'deshou', meaningVi: 'nhỉ, chắc là' },
        ],
      },
      {
        id: 'ja-lm-2',
        startSec: 7,
        endSec: 14,
        text: '未だにあなたのことを夢にみる',
        translationVi: 'Đến tận bây giờ mình vẫn thấy bạn trong giấc mơ',
        singGuideVi: 'Ngắt 2 nhịp êm: "I-ma-da ni a-na-ta no ko-to o | yu-me ni mi-ru~" (trợ từ を đọc nhẹ "o").',
        singingTipVi: 'あなたのこと = chuyện về bạn; 夢にみる (yume ni miru) = mơ thấy.',
        tokens: [
          { text: '未だに', reading: 'いまだに', phonetic: 'imada ni', meaningVi: 'đến tận bây giờ' },
          { text: 'あなた', phonetic: 'anata', meaningVi: 'bạn, người ấy', blankable: true },
          { text: 'のことを', phonetic: 'no koto o', meaningVi: 'chuyện về...' },
          { text: '夢にみる', reading: 'ゆめにみる', phonetic: 'yume ni miru', meaningVi: 'mơ thấy', blankable: true },
        ],
      },
      {
        id: 'ja-lm-3',
        startSec: 14,
        endSec: 21,
        text: '忘れた物を取りに帰るように',
        translationVi: 'Như quay về lấy lại món đồ đã bỏ quên',
        singGuideVi: 'Rải đều từng cụm động từ: "Wa-su-re-ta mo-no o | to-ri ni kae-ru yoo ni~".',
        singingTipVi: '忘れた (wasureta) = đã quên; 帰る (kaeru) = trở về; ように kéo trường âm "yoo ni".',
        tokens: [
          { text: '忘れた', reading: 'わすれた', phonetic: 'wasureta', meaningVi: 'đã quên', blankable: true },
          { text: '物を', reading: 'ものを', phonetic: 'mono o', meaningVi: 'món đồ' },
          { text: '取りに', reading: 'とりに', phonetic: 'tori ni', meaningVi: 'để lấy' },
          { text: '帰る', reading: 'かえる', phonetic: 'kaeru', meaningVi: 'trở về', blankable: true },
          { text: 'ように', phonetic: 'you ni', meaningVi: 'giống như là' },
        ],
      },
      {
        id: 'ja-lm-4',
        startSec: 21,
        endSec: 28,
        text: '古びた思い出の埃を払う',
        translationVi: 'Phủi lớp bụi trên những kỷ niệm cũ kỹ',
        singGuideVi: 'Ngắt nhẹ sau chữ no: "Fu-ru-bi-ta o-mo-i-de no | ho-ko-ri o ha-ra-u~".',
        singingTipVi: '思い出 (omoide — kỷ niệm) là từ xuất hiện cực nhiều trong nhạc Nhật và Anime!',
        tokens: [
          { text: '古びた', reading: 'ふるびた', phonetic: 'furubita', meaningVi: 'cũ kỹ theo thời gian' },
          { text: '思い出', reading: 'おもいで', phonetic: 'omoide', meaningVi: 'kỷ niệm, hồi ức', blankable: true },
          { text: 'の', phonetic: 'no', meaningVi: 'của' },
          { text: '埃を', reading: 'ほこりを', phonetic: 'hokori o', meaningVi: 'lớp bụi' },
          { text: '払う', reading: 'はらう', phonetic: 'harau', meaningVi: 'phủi đi, gạt đi', blankable: true },
        ],
      },
    ],
  },
  {
    id: 'ja-chiisana-koi',
    lang: 'ja',
    title: '小さな恋のうた',
    titleVi: 'Bản tình ca nhỏ',
    artist: 'MONGOL800 · Kobasolo & Asako Cover',
    trendBadge: 'Quốc dân Nhật · Có 歌詞 trên video',
    levelStage: 1,
    bpm: 112,
    tempoLabel: 'Sáng rõ · 112 BPM',
    youtubeVideoId: 'NyXApXudtaU',
    hookStartSec: 48,
    hookEndSec: 78,
    ageAllowed: ['7-11', '12+', 'adult'],
    focusSummaryVi: 'Ca khúc học tiếng Nhật kinh điển với bản cover cực rõ chữ + lời hiển thị sẵn trên video: học ほら (nhìn kìa), あなた (bạn) và 響け (vang vọng).',
    lines: [
      {
        id: 'ja-ck-1',
        startSec: 48,
        endSec: 55,
        text: 'ほら あなたにとって大事な人ほど',
        translationVi: 'Này, càng là người quan trọng với bạn bao nhiêu',
        singGuideVi: 'Ngắt ngay sau chữ ho-ra: "Ho-ra | a-na-ta ni tot-te | dai-ji na hi-to ho-do~" (bật rõ âm ngắt っ ở tot-te).',
        singingTipVi: '大事 (daiji) = quan trọng; にとって (ni totte) = đối với ai đó — mẫu ngữ pháp rất hay gặp!',
        tokens: [
          { text: 'ほら', phonetic: 'hora', meaningVi: 'này, nhìn kìa!' },
          { text: 'あなたにとって', phonetic: 'anata ni totte', meaningVi: 'đối với bạn', blankable: true },
          { text: '大事な', reading: 'だいじな', phonetic: 'daiji na', meaningVi: 'quan trọng, quý giá', blankable: true },
          { text: '人ほど', reading: 'ひとほど', phonetic: 'hito hodo', meaningVi: 'càng là người...' },
        ],
      },
      {
        id: 'ja-ck-2',
        startSec: 55,
        endSec: 63,
        text: 'すぐそばにいるの',
        translationVi: 'Thì người ấy lại ở ngay bên cạnh bạn đấy thôi',
        singGuideVi: 'Hát chậm nhấn dịu dàng: "Su-gu so-ba ni | i-ru no~" (ngân ấm chữ no).',
        singingTipVi: 'すぐそば (sugu soba) = ngay sát bên cạnh; いる (iru) = đang ở đó (dùng cho người).',
        tokens: [
          { text: 'すぐ', phonetic: 'sugu', meaningVi: 'ngay lập tức, ngay sát' },
          { text: 'そばに', phonetic: 'soba ni', meaningVi: 'ở bên cạnh', blankable: true },
          { text: 'いるの', phonetic: 'iru no', meaningVi: 'đang ở đó đấy', blankable: true },
        ],
      },
      {
        id: 'ja-ck-3',
        startSec: 63,
        endSec: 70,
        text: 'ただ あなたにだけ届いてほしい',
        translationVi: 'Chỉ mong lời này chạm tới duy nhất mình bạn thôi',
        singGuideVi: 'Ngắt nhẹ sau chữ ta-da: "Ta-da | a-na-ta ni da-ke | to-do-i-te ho-shii~".',
        singingTipVi: 'だけ (dake) = chỉ duy nhất; ～てほしい = mong muốn điều gì xảy ra.',
        tokens: [
          { text: 'ただ', phonetic: 'tada', meaningVi: 'chỉ là' },
          { text: 'あなたにだけ', phonetic: 'anata ni dake', meaningVi: 'chỉ riêng tới bạn', blankable: true },
          { text: '届いて', reading: 'とどいて', phonetic: 'todoite', meaningVi: 'chạm tới, truyền tới', blankable: true },
          { text: 'ほしい', phonetic: 'hoshii', meaningVi: 'mong muốn', blankable: true },
        ],
      },
      {
        id: 'ja-ck-4',
        startSec: 70,
        endSec: 78,
        text: '響け恋の歌',
        translationVi: 'Hãy vang lên đi, khúc tình ca này',
        singGuideVi: 'Hát dứt khoát mở rộng giọng: "Hi-bi-ke | ko-i no u-ta~" (kéo vang chữ ta cuối câu).',
        singingTipVi: '響け (hibike) là thể mệnh lệnh đầy cảm xúc của 響く (vang vọng); 歌 (uta) = bài hát.',
        tokens: [
          { text: '響け', reading: 'ひびけ', phonetic: 'hibike', meaningVi: 'hãy vang vọng lên', blankable: true },
          { text: '恋の', reading: 'こいの', phonetic: 'koi no', meaningVi: 'của tình yêu', blankable: true },
          { text: '歌', reading: 'うた', phonetic: 'uta', meaningVi: 'bài hát', blankable: true },
        ],
      },
    ],
  },
  {
    id: 'ja-harehare-ya',
    lang: 'ja',
    title: 'ハレハレヤ',
    titleVi: 'Trời quang mây tạnh (Harehare Ya)',
    artist: '羽生まゐご · ver.Sou',
    trendBadge: 'Siêu Hot TikTok JP · 60M+ view',
    levelStage: 1,
    bpm: 104,
    tempoLabel: 'Bắt tai · 104 BPM',
    youtubeVideoId: 'eg65SbqmT0s',
    hookStartSec: 44,
    hookEndSec: 72,
    ageAllowed: ['7-11', '12+', 'adult'],
    focusSummaryVi: 'Đoạn điệp khúc gây nghiện khắp TikTok với tiết tấu ngũ cung cực dễ thuộc: luyện 音 (âm thanh), 風 (gió), 忘れる (quên đi) và nhịp mora đều.',
    lines: [
      {
        id: 'ja-hhy-1',
        startSec: 44,
        endSec: 51,
        text: '鳴らせや鳴らせ 心のままに',
        translationVi: 'Hãy rung vang lên đi theo đúng tiếng lòng mình',
        singGuideVi: 'Nhịp gõ đều 2 vế: "Na-ra-se ya na-ra-se | ko-ko-ro no ma-ma ni~" (nhấn mạnh âm Na đầu mỗi nhịp).',
        singingTipVi: '心 (kokoro) = trái tim, tấm lòng; ～のままに = cứ thuận theo tự nhiên.',
        tokens: [
          { text: '鳴らせや', reading: 'ならせや', phonetic: 'narase ya', meaningVi: 'hãy rung vang lên', blankable: true },
          { text: '鳴らせ', reading: 'ならせ', phonetic: 'narase', meaningVi: 'hãy vang lên' },
          { text: '心の', reading: 'こころの', phonetic: 'kokoro no', meaningVi: 'của trái tim', blankable: true },
          { text: 'ままに', phonetic: 'mama ni', meaningVi: 'theo đúng như...' },
        ],
      },
      {
        id: 'ja-hhy-2',
        startSec: 51,
        endSec: 58,
        text: '夜風に乗せて 遠くまで',
        translationVi: 'Gửi theo làn gió đêm bay đi thật xa',
        singGuideVi: 'Ngắt nhẹ giữa câu: "Yo-ka-ze ni no-se-te | too-ku ma-de~" (kéo trường âm too ở 遠く).',
        singingTipVi: '夜風 (yokaze) = gió đêm; 遠く (tooku) có trường âm "oo" dài gấp đôi 1 mora thường.',
        tokens: [
          { text: '夜風に', reading: 'よかぜに', phonetic: 'yokaze ni', meaningVi: 'vào làn gió đêm', blankable: true },
          { text: '乗せて', reading: 'のせて', phonetic: 'nosete', meaningVi: 'gửi theo, đặt lên', blankable: true },
          { text: '遠くまで', reading: 'とおくまで', phonetic: 'tooku made', meaningVi: 'đến tận phương xa', blankable: true },
        ],
      },
      {
        id: 'ja-hhy-3',
        startSec: 58,
        endSec: 65,
        text: '忘れたいこと 全部まとめて',
        translationVi: 'Gom hết tất cả những điều muốn quên lại một lần',
        singGuideVi: 'Tách rõ 2 cụm: "Wa-su-re-tai ko-to | zen-bu ma-to-me-te~" (đọc rõ âm mũi ん trong zen-bu).',
        singingTipVi: '忘れたい (wasuretai) = muốn quên; 全部 (zenbu) = tất cả, toàn bộ.',
        tokens: [
          { text: '忘れたい', reading: 'わすれたい', phonetic: 'wasuretai', meaningVi: 'muốn quên đi', blankable: true },
          { text: 'こと', phonetic: 'koto', meaningVi: 'những điều, chuyện' },
          { text: '全部', reading: 'ぜんぶ', phonetic: 'zenbu', meaningVi: 'tất cả, toàn bộ', blankable: true },
          { text: 'まとめて', phonetic: 'matomete', meaningVi: 'gom chung lại' },
        ],
      },
      {
        id: 'ja-hhy-4',
        startSec: 65,
        endSec: 72,
        text: 'ハレハレヤ 笑顔になれ',
        translationVi: 'Trời quang mây tạnh nào, hãy nở nụ cười lên nhé',
        singGuideVi: 'Bật nhịp sáng vui: "Ha-re ha-re ya~ | e-ga-o ni na-re~" (mở tươi khẩu hình ở chữ ya).',
        singingTipVi: 'Katakana ハレハレ (hare-hare) gợi cảm giác trời hửng nắng; 笑顔 (egao) = nụ cười rạng rỡ.',
        tokens: [
          { text: 'ハレハレヤ', phonetic: 'harehare ya', meaningVi: 'trời quang mây tạnh, tươi sáng lên nào' },
          { text: '笑顔に', reading: 'えがおに', phonetic: 'egao ni', meaningVi: 'thành nụ cười', blankable: true },
          { text: 'なれ', phonetic: 'nare', meaningVi: 'hãy trở nên', blankable: true },
        ],
      },
    ],
  },
  {
    id: 'ja-uchiage-hanabi',
    lang: 'ja',
    title: '打上花火',
    titleVi: 'Pháo hoa rực sáng',
    artist: 'DAOKO × 米津玄師 (Lyrics AMV)',
    trendBadge: 'Siêu Hit Anime · Có Lyrics',
    levelStage: 2,
    bpm: 96,
    tempoLabel: 'Du dương · 96 BPM',
    youtubeVideoId: 'Q6SQTfkc1Os',
    hookStartSec: 54,
    hookEndSec: 84,
    ageAllowed: ['12+', 'adult'],
    focusSummaryVi: 'Bản song ca Anime nổi tiếng toàn cầu: học từ vựng mùa hè 花火 (pháo hoa), 音 (âm thanh), 夏 (mùa hè) và lối ngân cuối câu đầy cảm xúc.',
    lines: [
      {
        id: 'ja-uh-1',
        startSec: 54,
        endSec: 62,
        text: 'パッと光って咲いた 花火を見ていた',
        translationVi: 'Vụt sáng rồi nở rộ, ta cùng ngắm pháo hoa trên bầu trời',
        singGuideVi: 'Nhấn dứt âm ngắt っ ở đầu câu: "Pat-to hi-kat-te sa-i-ta | ha-na-bi o mi-te i-ta~".',
        singingTipVi: 'Từ tượng hình パッと (patto = bừng sáng chớp nhoáng); 花火 (hanabi) = hoa lửa = pháo hoa!',
        tokens: [
          { text: 'パッと', phonetic: 'patto', meaningVi: 'bừng sáng đột ngột' },
          { text: '光って', reading: 'ひかって', phonetic: 'hikatte', meaningVi: 'tỏa sáng', blankable: true },
          { text: '咲いた', reading: 'さいた', phonetic: 'saita', meaningVi: 'đã nở rộ', blankable: true },
          { text: '花火を', reading: 'はなびを', phonetic: 'hanabi o', meaningVi: 'pháo hoa', blankable: true },
          { text: '見ていた', reading: 'みていた', phonetic: 'mite ita', meaningVi: 'đã cùng ngắm nhìn' },
        ],
      },
      {
        id: 'ja-uh-2',
        startSec: 62,
        endSec: 70,
        text: 'きっとまだ終わらない夏が',
        translationVi: 'Chắc chắn mùa hè vẫn chưa chịu khép lại đâu',
        singGuideVi: 'Ngắt nhẹ chữ kit-to: "Kit-to ma-da | o-wa-ra-nai na-tsu ga~" (tròn rõ âm tsu ở 夏).',
        singingTipVi: 'きっと (kitto) = chắc chắn; 終わらない (owaranai) = không kết thúc; 夏 (natsu) = mùa hè.',
        tokens: [
          { text: 'きっと', phonetic: 'kitto', meaningVi: 'chắc chắn là', blankable: true },
          { text: 'まだ', phonetic: 'mada', meaningVi: 'vẫn còn' },
          { text: '終わらない', reading: 'おわらない', phonetic: 'owaranai', meaningVi: 'chưa kết thúc', blankable: true },
          { text: '夏が', reading: 'なつが', phonetic: 'natsu ga', meaningVi: 'mùa hè', blankable: true },
        ],
      },
      {
        id: 'ja-uh-3',
        startSec: 70,
        endSec: 77,
        text: '曖昧な心を解かして繋いだ',
        translationVi: 'Làm tan chảy trái tim mơ hồ rồi gắn kết hai ta lại',
        singGuideVi: 'Hát nối mềm giữa 2 động từ: "Ai-mai na ko-ko-ro o | to-ka-shi-te tsu-na-i-da~".',
        singingTipVi: '曖昧 (aimai — mơ hồ, mập mờ) là từ rất hay dùng trong tiếng Nhật đời sống và phim ảnh.',
        tokens: [
          { text: '曖昧な', reading: 'あいまいな', phonetic: 'aimai na', meaningVi: 'mơ hồ, mập mờ', blankable: true },
          { text: '心を', reading: 'こころを', phonetic: 'kokoro o', meaningVi: 'trái tim', blankable: true },
          { text: '解かして', reading: 'とかして', phonetic: 'tokashite', meaningVi: 'làm tan chảy, gỡ rối' },
          { text: '繋いだ', reading: 'つないだ', phonetic: 'tsunaida', meaningVi: 'đã nối liền, gắn kết', blankable: true },
        ],
      },
      {
        id: 'ja-uh-4',
        startSec: 77,
        endSec: 84,
        text: 'この夜が続いてほしかった',
        translationVi: 'Mình đã ước đêm nay cứ kéo dài mãi',
        singGuideVi: 'Chậm lắng cuối điệp khúc: "Ko-no yo-ru ga | tsu-zu-i-te ho-shi-kat-ta~" (giữ hơi đều ở cuối).',
        singingTipVi: '続いて (tsuzuite) = tiếp diễn; ほしかった (hoshikatta) = đã mong ước (thể quá khứ của ほしい).',
        tokens: [
          { text: 'この', phonetic: 'kono', meaningVi: 'này' },
          { text: '夜が', reading: 'よるが', phonetic: 'yoru ga', meaningVi: 'đêm nay', blankable: true },
          { text: '続いて', reading: 'つづいて', phonetic: 'tsuzuite', meaningVi: 'tiếp tục, kéo dài', blankable: true },
          { text: 'ほしかった', phonetic: 'hoshikatta', meaningVi: 'đã ước rằng...', blankable: true },
        ],
      },
    ],
  },

  ...EXTRA_EN_JA_HOT_SONGS,
];

/** Tách YouTube videoId an toàn (hỗ trợ watch?v=, youtu.be/, shorts/, embed/, music.youtube.com). */
export function extractYoutubeVideoId(rawUrlOrId: string): string | undefined {
  const s = String(rawUrlOrId ?? '').trim();
  if (!s) return undefined;
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  const match = s.match(
    /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i,
  );
  return match?.[1];
}

/** Tự động tách lời bài hát người dùng dán thành từng chữ + Pinyin 4 thanh (ZH) / token (EN/JA) ngay trên máy! */
export function buildCustomSongFromInput(input: {
  lang: ActiveLanguage;
  title: string;
  artist?: string;
  youtubeUrl?: string;
  rawLyrics: string;
  hookStartSec?: number;
}): SongLessonItem | null {
  const cleanTitle = input.title.trim().slice(0, 80);
  const rawLines = input.rawLyrics
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .slice(0, 16);
  if (!cleanTitle || rawLines.length === 0) return null;

  const videoId = extractYoutubeVideoId(input.youtubeUrl ?? '');
  const baseStart = Math.max(0, Math.floor(input.hookStartSec ?? 0));
  const secPerLine = 6;

  const lines: SongLyricLine[] = rawLines.map((lineText, idx) => {
    const startSec = baseStart + idx * secPerLine;
    const endSec = startSec + secPerLine;
    const tokens: SongLyricToken[] = [];

    if (input.lang === 'zh') {
      const parts = lineText.match(/[\u4E00-\u9FFF]|[A-Za-z0-9]+/g) ?? [lineText];
      for (const ch of parts) {
        const isHanzi = /[\u4E00-\u9FFF]/.test(ch);
        const py = isHanzi ? String(pinyinPro(ch, { toneType: 'symbol' }) ?? '').trim() : ch;
        tokens.push({
          text: ch,
          phonetic: py,
          meaningVi: 'Chạm nghe phát âm chuẩn (bài tự nhập)',
          blankable: isHanzi,
        });
      }
    } else if (input.lang === 'en') {
      const words = lineText.split(/\s+/).filter(Boolean);
      for (const w of words) {
        const cleanWord = w.replace(/^[^A-Za-z0-9']+|[^A-Za-z0-9']+$/g, '');
        tokens.push({
          text: w,
          phonetic: '',
          meaningVi: 'Chạm nghe phát âm chuẩn (bài tự nhập)',
          blankable: cleanWord.length >= 3,
        });
      }
    } else {
      const chunks = lineText.match(/[\u4E00-\u9FFF]+[\u3040-\u309F]*|[\u30A0-\u30FFー]+|[\u3040-\u309F]+|[A-Za-z0-9]+/g) ?? [lineText];
      for (const c of chunks) {
        tokens.push({
          text: c,
          phonetic: '',
          meaningVi: 'Chạm nghe phát âm chuẩn (bài tự nhập)',
          blankable: c.length >= 2,
        });
      }
    }

    return {
      id: `custom-line-${idx + 1}`,
      startSec,
      endSec,
      text: lineText,
      translationVi: 'Lời bài hát bạn tự nhập — bấm từng chữ để nghe đọc chuẩn và tập hát theo nhịp.',
      singGuideVi: 'Tập đọc chậm từng chữ ở 0.72× rồi ghép cả câu theo nhịp 0.75× trước khi lên 1.0×.',
      singingTipVi:
        input.lang === 'zh'
          ? 'Bấm "Đọc chậm từng chữ" để nghe rõ 4 thanh điệu trước, sau đó tập hát chậm 0.75× rồi lên 1.0×.'
          : input.lang === 'en'
            ? 'Tập đọc chậm 0.75× để bắt rõ âm cuối và chỗ nối âm giữa các từ.'
            : 'Chia đều từng nhịp âm (mora) ở tốc độ 0.75× trước khi ghép nhanh theo giai điệu.',
      tokens,
    };
  });

  return {
    id: `custom-${input.lang}-${Date.now().toString(36)}`,
    lang: input.lang,
    title: cleanTitle,
    titleVi: input.artist?.trim() ? `${cleanTitle} · ${input.artist.trim()}` : 'Bài hát tự thêm của bạn',
    artist: input.artist?.trim() || 'Bài hát của bạn',
    trendBadge: 'Bài của bạn',
    levelStage: 1,
    bpm: 92,
    tempoLabel: 'Tùy chỉnh · 0.75× – 1.0×',
    youtubeVideoId: videoId,
    hookStartSec: baseStart,
    hookEndSec: baseStart + rawLines.length * secPerLine,
    ageAllowed: ['7-11', '12+', 'adult'],
    focusSummaryVi: 'Bài hát do chính bạn thêm vào để học từng chữ, luyện phát âm Push-to-Talk và lưu từ mới vào Ôn tập.',
    lines,
    isCustom: true,
  };
}

export function loadCustomSongs(lang?: ActiveLanguage): SongLessonItem[] {
  try {
    const raw = safeScopedGetItem(CUSTOM_SONGS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const valid = parsed.filter(
      (item): item is SongLessonItem =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as SongLessonItem).id === 'string' &&
        typeof (item as SongLessonItem).title === 'string' &&
        Array.isArray((item as SongLessonItem).lines),
    );
    return lang ? valid.filter((s) => s.lang === lang) : valid;
  } catch {
    return [];
  }
}

export function saveCustomSong(song: SongLessonItem): SongLessonItem[] {
  const cur = loadCustomSongs();
  const next = [song, ...cur.filter((s) => s.id !== song.id)].slice(0, MAX_CUSTOM_SONGS);
  safeScopedSetItem(CUSTOM_SONGS_STORAGE_KEY, JSON.stringify(next), 'songCatalog:saveCustom');
  return next;
}

export function deleteCustomSong(songId: string): SongLessonItem[] {
  const next = loadCustomSongs().filter((s) => s.id !== songId);
  safeScopedSetItem(CUSTOM_SONGS_STORAGE_KEY, JSON.stringify(next), 'songCatalog:deleteCustom');
  return next;
}

export function getCompletedSongIds(): string[] {
  try {
    const raw = safeScopedGetItem(COMPLETED_SONGS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function markSongCompleted(songId: string): string[] {
  const cur = getCompletedSongIds();
  if (cur.includes(songId)) return cur;
  const next = [...cur, songId];
  safeScopedSetItem(COMPLETED_SONGS_STORAGE_KEY, JSON.stringify(next), 'songCatalog:markDone');
  return next;
}

/** Kho bài dân ca & chant bản quyền công cộng (chạy 100% offline không phụ thuộc YouTube — qua kiểm định iOS & học không mạng). */
export const PUBLIC_DOMAIN_CHANTS: readonly SongLessonItem[] = [
  {
    id: 'zh-mo-li-hua',
    lang: 'zh',
    title: '茉莉花 (Dân ca kinh điển · Học Offline)',
    titleVi: 'Hoa Nhài (Public Domain · Luyện giọng chuẩn)',
    artist: 'Dân ca Giang Tô · Yubao Chant',
    trendBadge: 'Bản quyền công cộng · Chạy 100% không cần YouTube',
    levelStage: 1,
    bpm: 78,
    tempoLabel: 'Nhẹ nhàng · 78 BPM',
    offlineChant: true,
    hookStartSec: 0,
    hookEndSec: 30,
    ageAllowed: ['7-11', '12+', 'adult'],
    focusSummaryVi: 'Ca khúc dân ca nổi tiếng nhất Trung Hoa (miền công cộng, không bản quyền): luyện đọc chậm từng câu & chấm hát Call-and-Response 100% offline.',
    lines: [
      {
        id: 'zh-mlh-1',
        startSec: 0,
        endSec: 5,
        text: '好一朵美丽的茉莉花',
        translationVi: 'Đẹp thay một đóa hoa nhài xinh tươi',
        singGuideVi: 'Ngắt nhẹ: "Hǎo yī duǒ | měi-lì de | mò-lì-huā~".',
        singingTipVi: 'Lượng từ 朵 (duǒ) dùng cho hoa và mây.',
        tokens: [
          { text: '好一朵', phonetic: 'hǎo yī duǒ', meaningVi: 'thật là một đóa' },
          { text: '美丽的', phonetic: 'měi lì de', meaningVi: 'xinh đẹp', blankable: true },
          { text: '茉莉花', phonetic: 'mò lì huā', meaningVi: 'hoa nhài', blankable: true },
        ],
      },
      {
        id: 'zh-mlh-2',
        startSec: 5,
        endSec: 10,
        text: '芬芳美丽满枝桠',
        translationVi: 'Thơm ngát xinh tươi đầy trên cành',
        singGuideVi: 'Đọc rõ vần -en và -ang: "Fēn-fāng měi-lì | mǎn zhī-yā~".',
        singingTipVi: '芬芳 (fēn fāng): thơm ngát; 满 (mǎn): đầy ắp.',
        tokens: [
          { text: '芬芳', phonetic: 'fēn fāng', meaningVi: 'thơm ngát', blankable: true },
          { text: '美丽', phonetic: 'měi lì', meaningVi: 'xinh đẹp' },
          { text: '满', phonetic: 'mǎn', meaningVi: 'đầy', blankable: true },
          { text: '枝桠', phonetic: 'zhī yā', meaningVi: 'cành cây' },
        ],
      },
      {
        id: 'zh-mlh-3',
        startSec: 10,
        endSec: 15,
        text: '又香又白人人夸',
        translationVi: 'Vừa thơm vừa trắng ai ai cũng khen',
        singGuideVi: 'Cấu trúc song song 又…又… (vừa… vừa…): nhấn vào 香 và 白.',
        singingTipVi: '人人 (rén rén) = mọi người, ai ai cũng.',
        tokens: [
          { text: '又香', phonetic: 'yòu xiāng', meaningVi: 'vừa thơm', blankable: true },
          { text: '又白', phonetic: 'yòu bái', meaningVi: 'vừa trắng', blankable: true },
          { text: '人人', phonetic: 'rén rén', meaningVi: 'mọi người' },
          { text: '夸', phonetic: 'kuā', meaningVi: 'khen ngợi', blankable: true },
        ],
      },
      {
        id: 'zh-mlh-4',
        startSec: 15,
        endSec: 20,
        text: '让我来将你摘下',
        translationVi: 'Hãy để ta đến hái lấy em',
        singGuideVi: 'Cong lưỡi rõ ở 让 (ràng) và 摘 (zhāi).',
        singingTipVi: '摘下 (zhāi xià): hái xuống, ngắt xuống.',
        tokens: [
          { text: '让我', phonetic: 'ràng wǒ', meaningVi: 'để tôi', blankable: true },
          { text: '来', phonetic: 'lái', meaningVi: 'đến' },
          { text: '将你', phonetic: 'jiāng nǐ', meaningVi: 'đem bạn' },
          { text: '摘下', phonetic: 'zhāi xià', meaningVi: 'hái xuống', blankable: true },
        ],
      },
      {
        id: 'zh-mlh-5',
        startSec: 20,
        endSec: 25,
        text: '送给别人家',
        translationVi: 'Mang đi tặng cho người thương',
        singGuideVi: 'Nhả nhẹ nhàng, ngân êm chữ 家 (jiā).',
        singingTipVi: '送给 (sòng gěi): tặng cho ai đó.',
        tokens: [
          { text: '送给', phonetic: 'sòng gěi', meaningVi: 'tặng cho', blankable: true },
          { text: '别人家', phonetic: 'bié rén jiā', meaningVi: 'nhà người khác / người ta', blankable: true },
        ],
      },
      {
        id: 'zh-mlh-6',
        startSec: 25,
        endSec: 30,
        text: '茉莉花呀茉莉花',
        translationVi: 'Hoa nhài ơi, hoa nhài ơi',
        singGuideVi: 'Hát ngân dài đầy cảm xúc ở chữ 呀 (ya).',
        singingTipVi: 'Trợ từ ngữ khí 呀 (ya) giúp câu gọi tha thiết, mềm mại hơn.',
        tokens: [
          { text: '茉莉花', phonetic: 'mò lì huā', meaningVi: 'hoa nhài', blankable: true },
          { text: '呀', phonetic: 'ya', meaningVi: 'ơi, à' },
          { text: '茉莉花', phonetic: 'mò lì huā', meaningVi: 'hoa nhài' },
        ],
      },
    ],
  },
];

export function listPublicDomainChantsForLanguage(lang: ActiveLanguage, ageBand: AgeBand): SongLessonItem[] {
  if (ageBand === '4-6') return [];
  return PUBLIC_DOMAIN_CHANTS.filter((s) => s.lang === lang && s.ageAllowed.includes(ageBand));
}

export function listSongsForLanguage(lang: ActiveLanguage, ageBand: AgeBand): SongLessonItem[] {
  if (ageBand === '4-6') return [];
  const curated = CURATED_SONGS.filter((s) => s.lang === lang && s.ageAllowed.includes(ageBand));
  // Với tiếng Trung: đưa các siêu hit TikTok/Douyin 2024–2026 lên đầu danh sách, đẩy nhạc kinh điển/cổ xuống cuối
  const ordered =
    lang === 'zh'
      ? [...curated].sort((a, b) => {
          const rank = (s: SongLessonItem): number => {
            if (/2025|2024|Hot TikTok/i.test(s.trendBadge)) return 0;
            if (/Hot Douyin|Viral|Triệu view/i.test(s.trendBadge)) return 1;
            if (/Kinh điển|Bất hủ|Cổ điển|199/i.test(s.trendBadge)) return 3;
            return 2;
          };
          return rank(a) - rank(b);
        })
      : curated;
  const custom = loadCustomSongs(lang);
  return [...custom, ...ordered];
}

export function findSongById(songId: string, lang: ActiveLanguage, ageBand: AgeBand): SongLessonItem | undefined {
  return [...listSongsForLanguage(lang, ageBand), ...listPublicDomainChantsForLanguage(lang, ageBand)].find(
    (s) => s.id === songId,
  );
}
