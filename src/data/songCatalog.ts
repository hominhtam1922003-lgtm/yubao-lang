/**
 * Kho Bài Hát Học Ngoại Ngữ — Yubao SingLab (`songCatalog.ts`):
 * - Tuyển chọn 12 đoạn điệp khúc (Hook 25–45 giây) hot Douyin / TikTok / J-Pop × 3 ngôn ngữ (ZH · EN · JA),
 *   100% nội dung trong sáng, phù hợp từ 7–11, 12+ đến Người lớn (ẩn hoàn toàn với mầm non 4–6).
 * - Chỉ nhúng video chính thức qua YouTube IFrame API (không tải/lưu lại video hay MP3 bản quyền),
 *   kèm chế độ luyện đọc chuẩn từng chữ bằng giọng đọc chuẩn của Yubao Lang hoạt động tốt cả khi offline.
 * - Tích hợp trình phân tích bài hát tự chọn (BYO Song Studio): người học dán bất kỳ lời bài hát mới nào
 *   (kèm link YouTube tuỳ chọn) -> tự động tách câu, gắn Pinyin 4 thanh (`pinyin-pro`) / token tức thì trên máy!
 */

import { pinyin as pinyinPro } from 'pinyin-pro';
import type { ActiveLanguage, AgeBand } from '../services/db';
import { safeScopedGetItem, safeScopedSetItem } from '../services/storageGuard';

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
  tempoLabel: string;
  youtubeVideoId?: string;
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
  // TIẾNG TRUNG (HOT DOUYIN / QUỐC DÂN)
  // =========================================================================
  {
    id: 'zh-re-ai-105',
    lang: 'zh',
    title: '热爱105°C的你',
    titleVi: 'Yêu bạn 105°C (Super Idol)',
    artist: '阿肆 (A Si)',
    trendBadge: 'Hot Douyin · Triệu view',
    levelStage: 1,
    tempoLabel: 'Vừa phải · 108 BPM',
    youtubeVideoId: 'aCgP8BFjrw4',
    hookStartSec: 46,
    hookEndSec: 72,
    ageAllowed: ['7-11', '12+', 'adult'],
    focusSummaryVi: 'Đoạn điệp khúc Super Idol siêu dễ thuộc: học cách so sánh với 没 (méi), nhấn mạnh với 都 (dōu) và từ vựng nụ cười, ánh nắng.',
    lines: [
      {
        id: 'zh-105-1',
        startSec: 46,
        endSec: 52,
        text: 'Super Idol 的笑容都没你的甜',
        translationVi: 'Nụ cười của thần tượng cũng chẳng ngọt ngào bằng bạn',
        singingTipVi: 'Cụm 都没 (dōu méi) hát lướt nhẹ và nối liền; chữ 甜 (tián, thanh 2) kéo dài ở cuối nhịp.',
        tokens: [
          { text: 'Super Idol', phonetic: 'Super Idol', meaningVi: 'Thần tượng siêu sao' },
          { text: '的', phonetic: 'de', meaningVi: 'của (trợ từ sở hữu)' },
          { text: '笑容', phonetic: 'xiào róng', meaningVi: 'nụ cười', blankable: true },
          { text: '都', phonetic: 'dōu', meaningVi: 'đều, cũng' },
          { text: '没', phonetic: 'méi', meaningVi: 'không bằng', blankable: true },
          { text: '你的', phonetic: 'nǐ de', meaningVi: 'của bạn', toneAlert: 'Khi hát chữ 你 lướt nhanh, khi nói nhớ hạ giọng thanh 3.' },
          { text: '甜', phonetic: 'tián', meaningVi: 'ngọt ngào', blankable: true },
        ],
      },
      {
        id: 'zh-105-2',
        startSec: 52,
        endSec: 58,
        text: '八月正午的阳光都没你耀眼',
        translationVi: 'Ánh nắng giữa trưa tháng Tám cũng chẳng chói chang bằng bạn',
        singingTipVi: 'Chữ 阳光 (yáng guāng) mở khẩu hình rộng; 耀眼 (yào yǎn) nhấn mạnh thanh 4 rồi hạ nhẹ thanh 3.',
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
        singingTipVi: '热爱 (rè ài) hai thanh 4 dứt khoát; 105 độ đọc là yī bǎi líng wǔ dù.',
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
        singingTipVi: 'Âm uốn lưỡi 蒸 (zhēng) và 水 (shuǐ) cần cong đầu lưỡi nhẹ; 蒸馏水 hát chậm rõ 3 âm cuối.',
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
    artist: '邓丽君 (Đặng Lệ Quân)',
    trendBadge: 'Dễ học nhất · Chặng 1',
    levelStage: 1,
    tempoLabel: 'Chậm êm · 72 BPM',
    youtubeVideoId: 'bv_cEeDlop0',
    hookStartSec: 15,
    hookEndSec: 46,
    ageAllowed: ['7-11', '12+', 'adult'],
    focusSummaryVi: 'Bài hát số 1 cho người mới học tiếng Trung: tốc độ chậm, phát âm cực chuẩn, giàu từ cơ bản của Chặng 1 (你, 我, 爱, 月亮).',
    lines: [
      {
        id: 'zh-yl-1',
        startSec: 15,
        endSec: 23,
        text: '你问我爱你有多深',
        translationVi: 'Bạn hỏi tôi yêu bạn sâu đậm nhường nào',
        singingTipVi: 'Cụm 你问我 (nǐ wèn wǒ) hát tròn vành; khi nói tách rõ thanh 3 ở 你 và 我.',
        tokens: [
          { text: '你', phonetic: 'nǐ', meaningVi: 'bạn', toneAlert: 'Giai điệu hát êm nhưng nói phải đọc thanh 3.' },
          { text: '问', phonetic: 'wèn', meaningVi: 'hỏi', blankable: true },
          { text: '我', phonetic: 'wǒ', meaningVi: 'tôi' },
          { text: '爱', phonetic: 'ài', meaningVi: 'yêu', blankable: true },
          { text: '你', phonetic: 'nǐ', meaningVi: 'bạn' },
          { text: '有多深', phonetic: 'yǒu duō shēn', meaningVi: 'sâu đến mức nào', blankable: true },
        ],
      },
      {
        id: 'zh-yl-2',
        startSec: 23,
        endSec: 30,
        text: '我爱你有几分',
        translationVi: 'Tôi yêu bạn được mấy phần',
        singingTipVi: '几分 (jǐ fēn) nghĩa là bao nhiêu phần; ngân nhẹ vần -en ở chữ 分.',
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
        startSec: 30,
        endSec: 38,
        text: '我的情也真 我的爱也真',
        translationVi: 'Tình cảm của tôi cũng chân thành, tình yêu của tôi cũng chân thật',
        singingTipVi: 'Chữ 也 (yě) và 真 (zhēn) lặp lại đối xứng giúp bắt nhịp cực dễ; chú ý âm uốn lưỡi zh-.',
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
        startSec: 38,
        endSec: 46,
        text: '月亮代表我的心',
        translationVi: 'Ánh trăng đại diện cho trái tim tôi',
        singingTipVi: '月亮 đọc thanh nhẹ ở chữ 亮 (yuè liang); 心 (xīn) phát âm nhẹ như "xin" nhưng môi kéo dẹt.',
        tokens: [
          { text: '月亮', phonetic: 'yuè liang', meaningVi: 'mặt trăng, ánh trăng', blankable: true },
          { text: '代表', phonetic: 'dài biǎo', meaningVi: 'đại diện cho', blankable: true },
          { text: '我的', phonetic: 'wǒ de', meaningVi: 'của tôi' },
          { text: '心', phonetic: 'xīn', meaningVi: 'trái tim, tấm lòng', blankable: true },
        ],
      },
    ],
  },
  {
    id: 'zh-xue-mao-jiao',
    lang: 'zh',
    title: '学猫叫',
    titleVi: 'Học tiếng mèo kêu',
    artist: '小潘潘 & 小峰峰',
    trendBadge: 'Trend Douyin · Vui nhộn',
    levelStage: 1,
    tempoLabel: 'Nhẹ nhàng · 115 BPM',
    youtubeVideoId: 'oh6NKK8M2VQ',
    hookStartSec: 43,
    hookEndSec: 68,
    ageAllowed: ['7-11', '12+', 'adult'],
    focusSummaryVi: 'Điệp khúc dễ thương nổi tiếng toàn Douyin: học cấu trúc 一起 (cùng nhau), 想要 (muốn) và 每天 (mỗi ngày).',
    lines: [
      {
        id: 'zh-xmj-1',
        startSec: 43,
        endSec: 49,
        text: '我们一起学猫叫',
        translationVi: 'Chúng mình cùng nhau học tiếng mèo kêu nhé',
        singingTipVi: '一起 đọc biến điệu thành yì qǐ (vì chữ sau là thanh 3); hát gọn từng nhịp một.',
        tokens: [
          { text: '我们', phonetic: 'wǒ men', meaningVi: 'chúng ta, chúng mình', blankable: true },
          { text: '一起', phonetic: 'yì qǐ', meaningVi: 'cùng nhau', blankable: true, toneAlert: '一 trước thanh 3 biến âm đọc thành thanh 4 (yì).' },
          { text: '学', phonetic: 'xué', meaningVi: 'học', blankable: true },
          { text: '猫', phonetic: 'māo', meaningVi: 'con mèo' },
          { text: '叫', phonetic: 'jiào', meaningVi: 'kêu, gọi' },
        ],
      },
      {
        id: 'zh-xmj-2',
        startSec: 49,
        endSec: 55,
        text: '一起喵喵喵喵喵',
        translationVi: 'Cùng nhau kêu meo meo meo meo meo',
        singingTipVi: 'Chữ 喵 (miāo) bật hơi mềm và vui tươi theo nhịp trống.',
        tokens: [
          { text: '一起', phonetic: 'yì qǐ', meaningVi: 'cùng nhau', blankable: true },
          { text: '喵喵喵', phonetic: 'miāo miāo miāo', meaningVi: 'meo meo meo (tiếng mèo)' },
        ],
      },
      {
        id: 'zh-xmj-3',
        startSec: 55,
        endSec: 61,
        text: '在你面前撒个娇',
        translationVi: 'Làm nũng một chút ngay trước mặt bạn',
        singingTipVi: '面前 (miàn qián) phát âm rõ vần -an; 撒个娇 (sā ge jiāo) đọc lướt chữ 个 thanh nhẹ.',
        tokens: [
          { text: '在', phonetic: 'zài', meaningVi: 'ở, tại' },
          { text: '你', phonetic: 'nǐ', meaningVi: 'bạn' },
          { text: '面前', phonetic: 'miàn qián', meaningVi: 'trước mặt', blankable: true },
          { text: '撒个娇', phonetic: 'sā ge jiāo', meaningVi: 'làm nũng một chút', blankable: true },
        ],
      },
      {
        id: 'zh-xmj-4',
        startSec: 61,
        endSec: 68,
        text: '我想每天都看到你的笑',
        translationVi: 'Mình muốn mỗi ngày đều nhìn thấy nụ cười của bạn',
        singingTipVi: '每天 (měi tiān) nhấn thanh 3 nhẹ rồi mở rộng ở 天; 看到 (kàn dào) dứt khoát hai thanh 4.',
        tokens: [
          { text: '我想', phonetic: 'wǒ xiǎng', meaningVi: 'tôi muốn', toneAlert: 'Hai thanh 3 liền nhau: 我 biến thành thanh 2 (wó xiǎng).' },
          { text: '每天', phonetic: 'měi tiān', meaningVi: 'mỗi ngày', blankable: true },
          { text: '都', phonetic: 'dōu', meaningVi: 'đều' },
          { text: '看到', phonetic: 'kàn dào', meaningVi: 'nhìn thấy', blankable: true },
          { text: '你的笑', phonetic: 'nǐ de xiào', meaningVi: 'nụ cười của bạn', blankable: true },
        ],
      },
    ],
  },
  {
    id: 'zh-qi-feng-le',
    lang: 'zh',
    title: '起风了',
    titleVi: 'Gió nổi lên rồi',
    artist: '买辣椒也用券',
    trendBadge: 'Quốc dân Douyin · Chặng 2',
    levelStage: 2,
    tempoLabel: 'Trung bình · 100 BPM',
    youtubeVideoId: 'a5gN5aY2n3E',
    hookStartSec: 66,
    hookEndSec: 94,
    ageAllowed: ['12+', 'adult'],
    focusSummaryVi: 'Ca khúc thanh xuân nổi tiếng bậc nhất trên Douyin: luyện cấu trúc 曾经 (từng), 晚风 (gió chiều) và lối ngắt nhịp trữ tình.',
    lines: [
      {
        id: 'zh-qfl-1',
        startSec: 66,
        endSec: 73,
        text: '我曾难自拔于世界之大',
        translationVi: 'Tôi từng khó lòng thoát khỏi sự rộng lớn của thế giới này',
        singingTipVi: '世界 (shì jiè) rõ âm uốn lưỡi sh-; ngắt hơi nhẹ sau chữ 拔 (bá) để vào nhịp êm.',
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
        startSec: 73,
        endSec: 80,
        text: '也沉溺于其中梦话',
        translationVi: 'Cũng từng chìm đắm trong những lời mộng mơ nơi ấy',
        singingTipVi: '其中 (qí zhōng) phát âm bật hơi q- và tròn môi zhōng; 梦话 (mèng huà) nhấn thanh 4 rõ.',
        tokens: [
          { text: '也', phonetic: 'yě', meaningVi: 'cũng' },
          { text: '沉溺', phonetic: 'chén nì', meaningVi: 'chìm đắm', blankable: true },
          { text: '于其中', phonetic: 'yú qí zhōng', meaningVi: 'ở trong đó' },
          { text: '梦话', phonetic: 'mèng huà', meaningVi: 'lời mộng mơ, nói mớ', blankable: true },
        ],
      },
      {
        id: 'zh-qfl-3',
        startSec: 80,
        endSec: 87,
        text: '晚风吹起你鬓间的白发',
        translationVi: 'Gió chiều thổi tung sợi tóc bạc bên mai của bạn',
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
        startSec: 87,
        endSec: 94,
        text: '抚平回忆留下的疤',
        translationVi: 'Vuốt phẳng vết sẹo mà ký ức để lại',
        singingTipVi: '回忆 (huí yì) kéo mượt 2 âm tiết; 留下 (liú xià) là cụm rất thông dụng nghĩa là "để lại".',
        tokens: [
          { text: '抚平', phonetic: 'fǔ píng', meaningVi: 'vuốt phẳng, xoa dịu' },
          { text: '回忆', phonetic: 'huí yì', meaningVi: 'ký ức, hồi ức', blankable: true },
          { text: '留下', phonetic: 'liú xià', meaningVi: 'để lại', blankable: true },
          { text: '的疤', phonetic: 'de bā', meaningVi: 'vết sẹo' },
        ],
      },
    ],
  },

  // =========================================================================
  // TIẾNG ANH (HOT TIKTOK US / UK)
  // =========================================================================
  {
    id: 'en-count-on-me',
    lang: 'en',
    title: 'Count On Me',
    titleVi: 'Hãy tin tưởng ở mình',
    artist: 'Bruno Mars',
    trendBadge: 'Dễ hát nhất · TikTok Acoustic',
    levelStage: 1,
    tempoLabel: 'Nhịp vui · 89 BPM',
    youtubeVideoId: '6k8cpUkKK4c',
    hookStartSec: 47,
    hookEndSec: 72,
    ageAllowed: ['7-11', '12+', 'adult'],
    focusSummaryVi: 'Bài hát siêu thân thiện về tình bạn: luyện cụm động từ "count on" (tin cậy), nối âm "one‿two‿three" và phát âm âm cuối rõ ràng.',
    lines: [
      {
        id: 'en-com-1',
        startSec: 47,
        endSec: 54,
        text: 'You can count on me like one, two, three',
        translationVi: 'Bạn có thể tin tưởng ở mình dễ như đếm một, hai, ba',
        singingTipVi: 'Nối âm tự nhiên: "count‿on" đọc mượt như "coun-ton" (âm /t/ chạm nhẹ thành /d/ kiểu Mỹ).',
        tokens: [
          { text: 'You', phonetic: '/juː/', meaningVi: 'bạn' },
          { text: 'can', phonetic: '/kæn/', meaningVi: 'có thể' },
          { text: 'count', phonetic: '/kaʊnt/', meaningVi: 'tin cậy, trông cậy', linkNext: true, blankable: true },
          { text: 'on', phonetic: '/ɑːn/', meaningVi: 'vào (cụm count on)' },
          { text: 'me', phonetic: '/miː/', meaningVi: 'tôi, mình' },
          { text: 'like', phonetic: '/laɪk/', meaningVi: 'như là' },
          { text: 'one, two, three', phonetic: '/wʌn tuː θriː/', meaningVi: 'một, hai, ba', blankable: true },
        ],
      },
      {
        id: 'en-com-2',
        startSec: 54,
        endSec: 59,
        text: "I'll be there",
        translationVi: 'Mình sẽ luôn có mặt ở đó',
        singingTipVi: '"I\'ll" rút gọn từ "I will", đọc ngắn gọn /aɪl/ rồi giữ rõ âm /ð/ ở "there".',
        tokens: [
          { text: "I'll", phonetic: '/aɪl/', meaningVi: 'tôi sẽ (I will)', blankable: true },
          { text: 'be', phonetic: '/biː/', meaningVi: 'ở, có mặt' },
          { text: 'there', phonetic: '/ðeər/', meaningVi: 'ở đó', blankable: true },
        ],
      },
      {
        id: 'en-com-3',
        startSec: 59,
        endSec: 66,
        text: 'And I know when I need it, I can count on you',
        translationVi: 'Và mình biết khi mình cần, mình có thể tin vào bạn',
        singingTipVi: 'Nối 2 chỗ: "when‿I" (/we-naɪ/) và "need‿it" (/niː-dɪt/) — hát liền hơi không ngắt cứng!',
        tokens: [
          { text: 'And', phonetic: '/ænd/', meaningVi: 'và' },
          { text: 'I', phonetic: '/aɪ/', meaningVi: 'tôi' },
          { text: 'know', phonetic: '/noʊ/', meaningVi: 'biết', blankable: true },
          { text: 'when', phonetic: '/wen/', meaningVi: 'khi', linkNext: true },
          { text: 'I', phonetic: '/aɪ/', meaningVi: 'tôi' },
          { text: 'need', phonetic: '/niːd/', meaningVi: 'cần', linkNext: true, blankable: true },
          { text: 'it,', phonetic: '/ɪt/', meaningVi: 'nó' },
          { text: 'I can', phonetic: '/aɪ kən/', meaningVi: 'tôi có thể' },
          { text: 'count on', phonetic: '/kaʊnt ɑːn/', meaningVi: 'tin tưởng vào', blankable: true },
          { text: 'you', phonetic: '/juː/', meaningVi: 'bạn' },
        ],
      },
      {
        id: 'en-com-4',
        startSec: 66,
        endSec: 72,
        text: "'Cause that's what friends are supposed to do",
        translationVi: 'Vì đó là điều mà bạn bè nên làm cho nhau',
        singingTipVi: "'Cause là dạng nói ngắn của because; 'supposed to' hát nối mượt thành /səˈpoʊstə/.",
        tokens: [
          { text: "'Cause", phonetic: '/kəz/', meaningVi: 'bởi vì (rút gọn because)' },
          { text: "that's", phonetic: '/ðæts/', meaningVi: 'đó là' },
          { text: 'what', phonetic: '/wʌt/', meaningVi: 'điều mà' },
          { text: 'friends', phonetic: '/frendz/', meaningVi: 'những người bạn', blankable: true },
          { text: 'are supposed to', phonetic: '/ɑːr səˈpoʊst tə/', meaningVi: 'nên làm, có trách nhiệm', blankable: true },
          { text: 'do', phonetic: '/duː/', meaningVi: 'làm', blankable: true },
        ],
      },
    ],
  },
  {
    id: 'en-perfect',
    lang: 'en',
    title: 'Perfect',
    titleVi: 'Hoàn hảo',
    artist: 'Ed Sheeran',
    trendBadge: 'Kinh điển TikTok · Nhịp chậm',
    levelStage: 1,
    tempoLabel: 'Chậm rõ · 63 BPM',
    youtubeVideoId: '2Vv-BfVoq4g',
    hookStartSec: 62,
    hookEndSec: 92,
    ageAllowed: ['7-11', '12+', 'adult'],
    focusSummaryVi: 'Nhịp 6/8 siêu chậm rãi giúp người mới dễ nghe từng âm cuối, luyện nối âm "found‿a", "listen‿to" và thì Hiện tại tiếp diễn.',
    lines: [
      {
        id: 'en-pf-1',
        startSec: 62,
        endSec: 70,
        text: 'Baby, I am dancing in the dark',
        translationVi: 'Em ơi, anh đang khiêu vũ trong màn đêm',
        singingTipVi: 'Chữ "dancing‿in" nối âm mượt thành /ˈdænsɪŋ ɪn/; kéo dài nhẹ nguyên âm /ɑːr/ ở "dark".',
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
        startSec: 70,
        endSec: 77,
        text: 'With you between my arms',
        translationVi: 'Với em trong vòng tay anh',
        singingTipVi: 'Giữ đầu lưỡi giữa hai răng cho âm /ð/ ở "with"; nhấn âm 2 ở "be-TWEEN".',
        tokens: [
          { text: 'With', phonetic: '/wɪð/', meaningVi: 'cùng với' },
          { text: 'you', phonetic: '/juː/', meaningVi: 'em, bạn' },
          { text: 'between', phonetic: '/bɪˈtwiːn/', meaningVi: 'ở giữa', blankable: true },
          { text: 'my arms', phonetic: '/maɪ ɑːrmz/', meaningVi: 'vòng tay tôi', blankable: true },
        ],
      },
      {
        id: 'en-pf-3',
        startSec: 77,
        endSec: 84,
        text: 'Listening to our favorite song',
        translationVi: 'Lắng nghe bài hát yêu thích của chúng ta',
        singingTipVi: 'Chữ "t" trong "listening" bị câm (/ˈlɪsənɪŋ/); "favorite" đọc 2 âm tiết nhanh /ˈfeɪvrɪt/.',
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
        startSec: 84,
        endSec: 92,
        text: 'You look perfect tonight',
        translationVi: 'Đêm nay em trông thật hoàn hảo',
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
    id: 'en-until-i-found-you',
    lang: 'en',
    title: 'Until I Found You',
    titleVi: 'Cho đến khi gặp được em',
    artist: 'Stephen Sanchez',
    trendBadge: 'Viral TikTok Toàn Cầu',
    levelStage: 2,
    tempoLabel: 'Nhịp cổ điển · 101 BPM',
    youtubeVideoId: 'GxldQ9eX2wo',
    hookStartSec: 46,
    hookEndSec: 73,
    ageAllowed: ['12+', 'adult'],
    focusSummaryVi: 'Đoạn điệp khúc retro siêu viral trên TikTok: luyện cấu trúc "would never + V" (sẽ không bao giờ) và nối âm "fall‿in love".',
    lines: [
      {
        id: 'en-uify-1',
        startSec: 46,
        endSec: 53,
        text: 'I would never fall in love again until I found her',
        translationVi: 'Anh từng nghĩ mình sẽ chẳng bao giờ yêu lại cho đến khi gặp cô ấy',
        singingTipVi: 'Nối mượt "fall‿in" (/fɔːlɪn/) và "until‿I" (/ənˈtɪlaɪ/); chữ "would" đọc yếu /wəd/.',
        tokens: [
          { text: 'I would', phonetic: '/aɪ wʊd/', meaningVi: 'tôi sẽ' },
          { text: 'never', phonetic: '/ˈnevər/', meaningVi: 'không bao giờ', blankable: true },
          { text: 'fall', phonetic: '/fɔːl/', meaningVi: 'rơi vào (yêu)', linkNext: true, blankable: true },
          { text: 'in love', phonetic: '/ɪn lʌv/', meaningVi: 'tình yêu (fall in love: phải lòng)' },
          { text: 'again', phonetic: '/əˈɡen/', meaningVi: 'một lần nữa' },
          { text: 'until', phonetic: '/ənˈtɪl/', meaningVi: 'cho đến khi', linkNext: true, blankable: true },
          { text: 'I found her', phonetic: '/aɪ faʊnd hɜːr/', meaningVi: 'tôi tìm thấy cô ấy' },
        ],
      },
      {
        id: 'en-uify-2',
        startSec: 53,
        endSec: 60,
        text: 'I said, I would never fall unless it is you I fall into',
        translationVi: 'Anh đã nói sẽ chẳng yêu ai trừ khi đó là em',
        singingTipVi: 'Cụm "unless‿it‿is" nối liền 3 âm tiết; nhấn rõ chữ "UN-LESS" (trừ khi).',
        tokens: [
          { text: 'I said,', phonetic: '/aɪ sed/', meaningVi: 'tôi đã nói' },
          { text: 'I would never', phonetic: '/aɪ wəd ˈnevər/', meaningVi: 'tôi sẽ không bao giờ' },
          { text: 'fall', phonetic: '/fɔːl/', meaningVi: 'đổ gục, yêu' },
          { text: 'unless', phonetic: '/ənˈles/', meaningVi: 'trừ khi', linkNext: true, blankable: true },
          { text: 'it is you', phonetic: '/ɪt ɪz juː/', meaningVi: 'đó là em', blankable: true },
          { text: 'I fall into', phonetic: '/aɪ fɔːl ˈɪntuː/', meaningVi: 'người tôi say đắm' },
        ],
      },
      {
        id: 'en-uify-3',
        startSec: 60,
        endSec: 67,
        text: 'I was lost within the darkness, but then I found her',
        translationVi: 'Anh từng lạc lối trong màn đêm, nhưng rồi anh đã tìm thấy cô ấy',
        singingTipVi: 'Cụm "was lost" nhấn vào "lost"; "within" (/wɪˈðɪn/) là cách nói trang trọng hơn "in".',
        tokens: [
          { text: 'I was', phonetic: '/aɪ wəz/', meaningVi: 'tôi đã từng' },
          { text: 'lost', phonetic: '/lɔːst/', meaningVi: 'lạc lối', blankable: true },
          { text: 'within', phonetic: '/wɪˈðɪn/', meaningVi: 'bên trong' },
          { text: 'the darkness,', phonetic: '/ðə ˈdɑːrknəs/', meaningVi: 'bóng tối', blankable: true },
          { text: 'but then', phonetic: '/bʌt ðen/', meaningVi: 'nhưng rồi' },
          { text: 'I found her', phonetic: '/aɪ faʊnd hɜːr/', meaningVi: 'tôi tìm thấy cô ấy', blankable: true },
        ],
      },
      {
        id: 'en-uify-4',
        startSec: 67,
        endSec: 73,
        text: 'I found you',
        translationVi: 'Anh đã tìm thấy em',
        singingTipVi: 'Khi nối "found‿you", âm /d/ + /j/ đọc mềm gần như /faʊndʒuː/ — rất đặc trưng tiếng Anh bản xứ!',
        tokens: [
          { text: 'I', phonetic: '/aɪ/', meaningVi: 'tôi' },
          { text: 'found', phonetic: '/faʊnd/', meaningVi: 'đã tìm thấy', linkNext: true, blankable: true },
          { text: 'you', phonetic: '/juː/', meaningVi: 'em, bạn' },
        ],
      },
    ],
  },
  {
    id: 'en-die-with-a-smile',
    lang: 'en',
    title: 'Die With A Smile',
    titleVi: 'Mỉm cười bên nhau đến phút cuối',
    artist: 'Lady Gaga & Bruno Mars',
    trendBadge: 'Siêu Hit TikTok Mới Nhất',
    levelStage: 2,
    tempoLabel: 'Ballad sâu lắng · 79 BPM',
    youtubeVideoId: 'kPa7bsKwL-c',
    hookStartSec: 53,
    hookEndSec: 81,
    ageAllowed: ['12+', 'adult'],
    focusSummaryVi: 'Bản song ca đình đám nhất TikTok: luyện câu điều kiện loại 2 "If the world was ending" và nối âm "wanna be next to you".',
    lines: [
      {
        id: 'en-dws-1',
        startSec: 53,
        endSec: 60,
        text: 'If the world was ending, I wanna be next to you',
        translationVi: 'Nếu thế giới này sắp kết thúc, anh chỉ muốn ở ngay bên cạnh em',
        singingTipVi: '"wanna" là dạng hát/nói tự nhiên của "want to"; nối "next‿to" gọn chỉ 1 âm /t/.',
        tokens: [
          { text: 'If', phonetic: '/ɪf/', meaningVi: 'nếu' },
          { text: 'the world', phonetic: '/ðə wɜːrld/', meaningVi: 'thế giới', blankable: true },
          { text: 'was ending,', phonetic: '/wəz ˈendɪŋ/', meaningVi: 'đang kết thúc', blankable: true },
          { text: 'I wanna', phonetic: '/aɪ ˈwɑːnə/', meaningVi: 'tôi muốn (want to)' },
          { text: 'be next to', phonetic: '/biː nekst tuː/', meaningVi: 'ở ngay bên cạnh', blankable: true },
          { text: 'you', phonetic: '/juː/', meaningVi: 'em, bạn' },
        ],
      },
      {
        id: 'en-dws-2',
        startSec: 60,
        endSec: 67,
        text: 'If the party was over and our time on Earth was through',
        translationVi: 'Nếu bữa tiệc đã tàn và thời gian của ta trên Trái Đất đã hết',
        singingTipVi: '"was‿over" nối âm /wəˈzoʊvər/; "through" phát âm /θruː/ nghĩa là "đã kết thúc".',
        tokens: [
          { text: 'If', phonetic: '/ɪf/', meaningVi: 'nếu' },
          { text: 'the party', phonetic: '/ðə ˈpɑːrti/', meaningVi: 'bữa tiệc', blankable: true },
          { text: 'was over', phonetic: '/wəz ˈoʊvər/', meaningVi: 'đã kết thúc', blankable: true },
          { text: 'and our time', phonetic: '/ænd aʊər taɪm/', meaningVi: 'và thời gian của chúng ta' },
          { text: 'on Earth', phonetic: '/ɑːn ɜːrθ/', meaningVi: 'trên Trái Đất', blankable: true },
          { text: 'was through', phonetic: '/wəz θruː/', meaningVi: 'đã khép lại' },
        ],
      },
      {
        id: 'en-dws-3',
        startSec: 67,
        endSec: 74,
        text: 'I wanna hold you just for a while',
        translationVi: 'Anh muốn ôm em thêm một lát nữa thôi',
        singingTipVi: 'Nối "for‿a while" (/fərə waɪl/) rất mềm; "a while" là cụm thông dụng nghĩa là "một lát".',
        tokens: [
          { text: 'I wanna', phonetic: '/aɪ ˈwɑːnə/', meaningVi: 'tôi muốn' },
          { text: 'hold', phonetic: '/hoʊld/', meaningVi: 'ôm, nắm giữ', blankable: true },
          { text: 'you', phonetic: '/juː/', meaningVi: 'em' },
          { text: 'just for', phonetic: '/dʒʌst fər/', meaningVi: 'chỉ trong', linkNext: true },
          { text: 'a while', phonetic: '/ə waɪl/', meaningVi: 'một lát, một lúc', blankable: true },
        ],
      },
      {
        id: 'en-dws-4',
        startSec: 74,
        endSec: 81,
        text: 'And die with a smile',
        translationVi: 'Và ra đi với một nụ cười trên môi',
        singingTipVi: 'Nối "with‿a" (/wɪðə/) và mở rộng khẩu hình khi kéo dài âm /aɪ/ trong "smile".',
        tokens: [
          { text: 'And', phonetic: '/ænd/', meaningVi: 'và' },
          { text: 'die', phonetic: '/daɪ/', meaningVi: 'khép lại, ra đi' },
          { text: 'with', phonetic: '/wɪð/', meaningVi: 'cùng với', linkNext: true },
          { text: 'a smile', phonetic: '/ə smaɪl/', meaningVi: 'một nụ cười', blankable: true },
        ],
      },
    ],
  },

  // =========================================================================
  // TIẾNG NHẬT (HOT TIKTOK / J-POP / ANIME)
  // =========================================================================
  {
    id: 'ja-lemon',
    lang: 'ja',
    title: 'Lemon',
    titleVi: 'Hương Chanh (Ký ức)',
    artist: '米津玄師 (Kenshi Yonezu)',
    trendBadge: 'Huyền thoại J-Pop · Dễ nghe',
    levelStage: 1,
    tempoLabel: 'Chậm rõ · 87 BPM',
    youtubeVideoId: 'SX_ViT4Ra7k',
    hookStartSec: 0,
    hookEndSec: 28,
    ageAllowed: ['7-11', '12+', 'adult'],
    focusSummaryVi: 'Đoạn mở đầu quen thuộc nhất J-Pop: nhịp chậm cực rõ từng mora, học từ vựng 夢 (giấc mơ), 今 (bây giờ) và あなた (bạn).',
    lines: [
      {
        id: 'ja-lm-1',
        startSec: 0,
        endSec: 7,
        text: '夢ならばどれほどよかったでしょう',
        translationVi: 'Giá như đây chỉ là giấc mơ thì tốt biết mấy',
        singingTipVi: 'Hát đều nhịp từng âm tiết (mora): yu-me-na-ra-ba; đuôi でしょう (deshou) đọc kéo dài "shoo".',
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
        singingTipVi: 'あなたのこと là cách nói nhẹ nhàng "về bạn"; みる (miru) ở đây có nghĩa là "mơ thấy".',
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
        singingTipVi: '忘れた (wasureta) là thể quá khứ bỏ quên; 帰る (kaeru) nghĩa là trở về.',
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
    id: 'ja-shinunoga-e-wa',
    lang: 'ja',
    title: '死ぬのがいいわ',
    titleVi: 'Shinunoga E-Wa',
    artist: '藤井風 (Fujii Kaze)',
    trendBadge: 'Siêu Viral TikTok Toàn Cầu',
    levelStage: 1,
    tempoLabel: 'Lắc lư · 79 BPM',
    youtubeVideoId: 'dawrQnvwMTY',
    hookStartSec: 44,
    hookEndSec: 70,
    ageAllowed: ['12+', 'adult'],
    focusSummaryVi: 'Ca khúc Nhật làm mưa làm gió TikTok quốc tế: học đại từ 私 (tôi), いつも (luôn luôn) và cách dùng 最後 (cuối cùng) trong văn nói.',
    lines: [
      {
        id: 'ja-sew-1',
        startSec: 44,
        endSec: 51,
        text: '私の最後はあなたがいい',
        translationVi: 'Người cuối cùng của đời mình, mình muốn đó là bạn',
        singingTipVi: 'Câu cực chuẩn & gọn: 最後 (saigo) = cuối cùng; がいい (ga ii) = muốn/thích nhất.',
        tokens: [
          { text: '私の', reading: 'わたしの', phonetic: 'watashi no', meaningVi: 'của tôi', blankable: true },
          { text: '最後は', reading: 'さいごは', phonetic: 'saigo wa', meaningVi: 'cuối cùng thì', blankable: true },
          { text: 'あなた', phonetic: 'anata', meaningVi: 'bạn', blankable: true },
          { text: 'がいい', phonetic: 'ga ii', meaningVi: 'là tốt nhất, muốn là...' },
        ],
      },
      {
        id: 'ja-sew-2',
        startSec: 51,
        endSec: 58,
        text: 'あなたとこのままおさらばするより',
        translationVi: 'Thay vì phải nói lời tạm biệt với bạn ngay lúc này',
        singingTipVi: 'このまま (kono mama) là cụm rất hữu ích nghĩa là "cứ giữ nguyên thế này"; より = so với.',
        tokens: [
          { text: 'あなたと', phonetic: 'anata to', meaningVi: 'cùng với bạn' },
          { text: 'このまま', phonetic: 'kono mama', meaningVi: 'cứ như thế này', blankable: true },
          { text: 'おさらばする', phonetic: 'osaraba suru', meaningVi: 'nói lời tạm biệt (văn phong xưa)', blankable: true },
          { text: 'より', phonetic: 'yori', meaningVi: 'so với' },
        ],
      },
      {
        id: 'ja-sew-3',
        startSec: 58,
        endSec: 64,
        text: '三度の飯よりあんたがいいのよ',
        translationVi: 'Mình quý bạn còn hơn cả ba bữa cơm mỗi ngày',
        singingTipVi: 'あんた là cách gọi thân mật của あなた; のよ cuối câu tạo sắc thái nhấn mạnh mềm mại.',
        tokens: [
          { text: '三度の', reading: 'さんどの', phonetic: 'sando no', meaningVi: 'ba lần, ba bữa' },
          { text: '飯より', reading: 'めしより', phonetic: 'meshi yori', meaningVi: 'hơn cả cơm ăn', blankable: true },
          { text: 'あんたが', phonetic: 'anta ga', meaningVi: 'bạn (thân mật)' },
          { text: 'いいのよ', phonetic: 'ii no yo', meaningVi: 'thích hơn nhiều đấy', blankable: true },
        ],
      },
      {
        id: 'ja-sew-4',
        startSec: 64,
        endSec: 70,
        text: 'いつまでも一緒にいたい',
        translationVi: 'Mình muốn ở bên nhau mãi mãi',
        singingTipVi: 'Cụm vàng trong tiếng Nhật giao tiếp: いつまでも (mãi mãi) + 一緒に (cùng nhau) + いたい (muốn ở).',
        tokens: [
          { text: 'いつまでも', phonetic: 'itsu made mo', meaningVi: 'mãi mãi, đến bao giờ đi nữa', blankable: true },
          { text: '一緒に', reading: 'いっしょに', phonetic: 'issho ni', meaningVi: 'cùng nhau', blankable: true },
          { text: 'いたい', phonetic: 'itai', meaningVi: 'muốn ở bên', blankable: true },
        ],
      },
    ],
  },
  {
    id: 'ja-yoru-ni-kakeru',
    lang: 'ja',
    title: '夜に駆ける',
    titleVi: 'Chạy vào màn đêm',
    artist: 'YOASOBI',
    trendBadge: 'Hit Quốc Dân TikTok JP',
    levelStage: 2,
    tempoLabel: 'Nhịp sôi động · 130 BPM',
    youtubeVideoId: 'x8VYWazR5mE',
    hookStartSec: 47,
    hookEndSec: 74,
    ageAllowed: ['12+', 'adult'],
    focusSummaryVi: 'Luyện tốc độ đọc mora tiếng Nhật siêu đã tai với điệp khúc YOASOBI: học 夜 (đêm), 笑顔 (nụ cười) và 明日 (ngày mai).',
    lines: [
      {
        id: 'ja-ynk-1',
        startSec: 47,
        endSec: 54,
        text: '騒がしい日々に笑えない君に',
        translationVi: 'Gửi tới bạn người chẳng thể cười giữa những ngày ồn ã',
        singingTipVi: 'Bài này nhịp nhanh — hãy bật tốc độ 0.75× ở thanh trên rồi tập đọc từng cụm trước khi lên 1.0×!',
        tokens: [
          { text: '騒がしい', reading: 'さわがしい', phonetic: 'sawagashii', meaningVi: 'ồn ào, náo nhiệt', blankable: true },
          { text: '日々に', reading: 'ひびに', phonetic: 'hibi ni', meaningVi: 'trong những ngày tháng', blankable: true },
          { text: '笑えない', reading: 'わらえない', phonetic: 'waraenai', meaningVi: 'không thể cười', blankable: true },
          { text: '君に', reading: 'きみに', phonetic: 'kimi ni', meaningVi: 'gửi tới bạn' },
        ],
      },
      {
        id: 'ja-ynk-2',
        startSec: 54,
        endSec: 61,
        text: '思い付く限り眩しい明日を',
        translationVi: 'Gửi tới một ngày mai rực rỡ nhất có thể nghĩ ra',
        singingTipVi: '明日 trong nhạc/thơ hay đọc là あす (asu) thay vì あした (ashita) để hợp nhịp giai điệu!',
        tokens: [
          { text: '思い付く', reading: 'おもいつく', phonetic: 'omoitsuku', meaningVi: 'nghĩ ra, chợt nảy ra' },
          { text: '限り', reading: 'かぎり', phonetic: 'kagiri', meaningVi: 'hết mức có thể' },
          { text: '眩しい', reading: 'まぶしい', phonetic: 'mabushii', meaningVi: 'rực rỡ, chói lòa', blankable: true },
          { text: '明日を', reading: 'あすを', phonetic: 'asu o', meaningVi: 'ngày mai (thơ ca)', blankable: true },
        ],
      },
      {
        id: 'ja-ynk-3',
        startSec: 61,
        endSec: 67,
        text: '明けない夜に落ちてゆく前に',
        translationVi: 'Trước khi chìm vào màn đêm chẳng chịu hửng sáng',
        singingTipVi: 'Chữ ゆく (yuku) là dạng văn học của いく (iku — đi/trôi vào).',
        tokens: [
          { text: '明けない', reading: 'あけない', phonetic: 'akenai', meaningVi: 'không hửng sáng' },
          { text: '夜に', reading: 'よるに', phonetic: 'yoru ni', meaningVi: 'vào màn đêm', blankable: true },
          { text: '落ちてゆく', reading: 'おちてゆく', phonetic: 'ochite yuku', meaningVi: 'rơi xuống, chìm dần', blankable: true },
          { text: '前に', reading: 'まえに', phonetic: 'mae ni', meaningVi: 'trước khi', blankable: true },
        ],
      },
      {
        id: 'ja-ynk-4',
        startSec: 67,
        endSec: 74,
        text: '僕の手を掴んでほら',
        translationVi: 'Nào, hãy nắm lấy tay mình đi',
        singingTipVi: '掴んで (tsukande) là thể て của 掴む (nắm lấy) mang nghĩa kêu gọi ngắn gọn; ほら = "nào, kìa!".',
        tokens: [
          { text: '僕の', reading: 'ぼくの', phonetic: 'boku no', meaningVi: 'của mình (nam hay dùng)' },
          { text: '手を', reading: 'てを', phonetic: 'te o', meaningVi: 'bàn tay', blankable: true },
          { text: '掴んで', reading: 'つかんで', phonetic: 'tsukande', meaningVi: 'hãy nắm lấy', blankable: true },
          { text: 'ほら', phonetic: 'hora', meaningVi: 'nào, nhìn kìa!' },
        ],
      },
    ],
  },
  {
    id: 'ja-idol',
    lang: 'ja',
    title: 'アイドル (Idol)',
    titleVi: 'Thần tượng tỏa sáng',
    artist: 'YOASOBI (Oshi no Ko)',
    trendBadge: 'Siêu Trend Anime TikTok',
    levelStage: 2,
    tempoLabel: 'Bùng nổ · 166 BPM',
    youtubeVideoId: 'ZRtdQ81jPUQ',
    hookStartSec: 47,
    hookEndSec: 73,
    ageAllowed: ['7-11', '12+', 'adult'],
    focusSummaryVi: 'Đoạn điệp khúc Anime hot nhất TikTok: học chữ Katakana (アイドル, メディア), tính từ 完璧 (hoàn hảo) và 笑顔 (nụ cười).',
    lines: [
      {
        id: 'ja-id-1',
        startSec: 47,
        endSec: 53,
        text: '無敵の笑顔で荒らすメディア',
        translationVi: 'Khuấy đảo truyền thông bằng nụ cười bất khả chiến bại',
        singingTipVi: 'Katakana メディア (media = truyền thông) đọc rõ 4 nhịp me-di-a; 笑顔 (egao) là từ cực phổ biến!',
        tokens: [
          { text: '無敵の', reading: 'むてきの', phonetic: 'muteki no', meaningVi: 'vô địch, không đối thủ', blankable: true },
          { text: '笑顔で', reading: 'えがおで', phonetic: 'egao de', meaningVi: 'bằng nụ cười', blankable: true },
          { text: '荒らす', reading: 'あらす', phonetic: 'arasu', meaningVi: 'khuấy đảo, càn quét' },
          { text: 'メディア', phonetic: 'media', meaningVi: 'truyền thông (Media)', blankable: true },
        ],
      },
      {
        id: 'ja-id-2',
        startSec: 53,
        endSec: 60,
        text: '知りたいその秘密ミステリアス',
        translationVi: 'Muốn biết bí mật đầy bí ẩn ấy quá đi',
        singingTipVi: '知りたい (shiritai) = muốn biết; Katakana ミステリアス xuất phát từ tiếng Anh "mysterious".',
        tokens: [
          { text: '知りたい', reading: 'しりたい', phonetic: 'shiritai', meaningVi: 'muốn biết', blankable: true },
          { text: 'その', phonetic: 'sono', meaningVi: 'đó, ấy' },
          { text: '秘密', reading: 'ひみつ', phonetic: 'himitsu', meaningVi: 'bí mật', blankable: true },
          { text: 'ミステリアス', phonetic: 'misuteriasu', meaningVi: 'bí ẩn (mysterious)', blankable: true },
        ],
      },
      {
        id: 'ja-id-3',
        startSec: 60,
        endSec: 66,
        text: '誰でも目を奪われていく',
        translationVi: 'Bất cứ ai cũng bị cuốn hút ánh nhìn',
        singingTipVi: '誰でも (dare demo) = bất cứ ai; cụm 目を奪われる nghĩa bóng là "bị hớp hồn / hút mắt".',
        tokens: [
          { text: '誰でも', reading: 'だれでも', phonetic: 'dare demo', meaningVi: 'bất cứ ai', blankable: true },
          { text: '目を', reading: 'めを', phonetic: 'me o', meaningVi: 'ánh mắt' },
          { text: '奪われていく', reading: 'うばわれていく', phonetic: 'ubawarete iku', meaningVi: 'bị cuốn hút dần', blankable: true },
        ],
      },
      {
        id: 'ja-id-4',
        startSec: 66,
        endSec: 73,
        text: '君は完璧で究極のアイドル',
        translationVi: 'Cậu là thần tượng hoàn hảo và đỉnh cao nhất',
        singingTipVi: '完璧 (kanpeki = hoàn hảo) và 究極 (kyuukyoku = tối thượng) ngắt âm ngắt っ/k gọn gàng.',
        tokens: [
          { text: '君は', reading: 'きみは', phonetic: 'kimi wa', meaningVi: 'cậu là' },
          { text: '完璧で', reading: 'かんぺきで', phonetic: 'kanpeki de', meaningVi: 'hoàn hảo và', blankable: true },
          { text: '究極の', reading: 'きゅうきょくの', phonetic: 'kyuukyoku no', meaningVi: 'tối thượng, đỉnh cao', blankable: true },
          { text: 'アイドル', phonetic: 'aidoru', meaningVi: 'thần tượng (Idol)', blankable: true },
        ],
      },
    ],
  },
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
      // Tách cụm chữ Hán (từng chữ hoặc từ ngắn) + tự sinh Pinyin 4 thanh chuẩn xác bằng pinyin-pro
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
      // JA: tách theo cụm Kana/Kanji hoặc khoảng trắng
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
      singingTipVi:
        input.lang === 'zh'
          ? 'Bấm "Nghe nói chuẩn" để nghe rõ 4 thanh điệu trước, sau đó tập hát chậm 0.75× rồi lên 1.0×.'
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

export function listSongsForLanguage(lang: ActiveLanguage, ageBand: AgeBand): SongLessonItem[] {
  if (ageBand === '4-6') return [];
  const custom = loadCustomSongs(lang);
  const curated = CURATED_SONGS.filter((s) => s.lang === lang && s.ageAllowed.includes(ageBand));
  return [...custom, ...curated];
}

export function findSongById(songId: string, lang: ActiveLanguage, ageBand: AgeBand): SongLessonItem | undefined {
  return listSongsForLanguage(lang, ageBand).find((s) => s.id === songId);
}
