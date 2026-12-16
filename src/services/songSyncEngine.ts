/**
 * SingLab v2 Sync & Singing Engine (`songSyncEngine.ts` — Đợt 3):
 * 1. `findActiveLineAndWord`: đồng bộ 60fps (requestAnimationFrame) với bù trễ `syncOffsetSec`,
 *    tính chính xác chỉ số câu + vị trí từng chữ (`activeTokenIdx`, `lineProgress 0..1`) kiểu Apple Music Sing.
 * 2. `isYoutubeAdPlaying`: Ad Guard đối chiếu `getVideoData().video_id === expectedVideoId` để không trượt lời khi YouTube phát quảng cáo.
 * 3. `parseLrcText`: BYO LRC parser chuẩn `[mm:ss.xx]` tự sinh dòng karaoke từ file LRC người học dán vào.
 * 4. `matchSpokenSegment`: AutoSegmentMatcher nhận diện đúng câu thí sinh đang hát (bỏ thanh điệu).
 * 5. `gradeSingingAttempt`: SingingGrader chấm hát công bằng 65% lời không thanh điệu + 25% nhịp độ + 10% cao độ/năng lượng.
 */
import { pinyin as pinyinPro } from 'pinyin-pro';
import type { SongLyricLine, SongLyricToken } from '../data/songCatalog';
import type { ActiveLanguage } from './db';

export interface ActiveSyncFrame {
  lineIdx: number;
  activeTokenIdx: number;
  lineProgress: number; // 0..1
  adjustedTimeSec: number;
}

export function findActiveLineAndWord(
  lines: readonly SongLyricLine[],
  currentTimeSec: number,
  syncOffsetSec = 0,
): ActiveSyncFrame {
  const t = Math.max(0, currentTimeSec + syncOffsetSec);
  if (lines.length === 0) {
    return { lineIdx: -1, activeTokenIdx: -1, lineProgress: 0, adjustedTimeSec: t };
  }

  let lineIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (t >= l.startSec && t < l.endSec) {
      lineIdx = i;
      break;
    }
  }
  if (lineIdx < 0) {
    return { lineIdx: -1, activeTokenIdx: -1, lineProgress: 0, adjustedTimeSec: t };
  }

  const line = lines[lineIdx];
  const dur = Math.max(0.2, line.endSec - line.startSec);
  const progress = Math.max(0, Math.min(1, (t - line.startSec) / dur));

  // Tính trọng số theo độ dài âm tiết/ký tự của từng token để chữ dài chạy lâu hơn chữ ngắn
  const tokens = line.tokens;
  if (tokens.length === 0) {
    return { lineIdx, activeTokenIdx: -1, lineProgress: progress, adjustedTimeSec: t };
  }

  const weights = tokens.map((tok) => {
    const clean = tok.text.replace(/[\s,.!?，。！？]/g, '');
    return Math.max(1, clean.length);
  });
  const totalW = weights.reduce((a, b) => a + b, 0);
  const targetW = progress * totalW;
  let acc = 0;
  let activeTokenIdx = tokens.length - 1;
  for (let i = 0; i < weights.length; i++) {
    acc += weights[i];
    if (targetW <= acc) {
      activeTokenIdx = i;
      break;
    }
  }

  return { lineIdx, activeTokenIdx, lineProgress: progress, adjustedTimeSec: t };
}

/**
 * Ad Guard: phát hiện YouTube đang chạy quảng cáo trước/giữa video để đóng băng highlight lời.
 */
export function isYoutubeAdPlaying(
  player: { getVideoData?: () => { video_id?: string } } | null | undefined,
  expectedVideoId?: string,
): boolean {
  if (!player || !expectedVideoId || typeof player.getVideoData !== 'function') return false;
  try {
    const data = player.getVideoData();
    const curId = data?.video_id;
    if (curId && curId !== expectedVideoId) return true;
  } catch {
    return false;
  }
  return false;
}

/** Chuẩn hóa văn bản bài hát không thanh điệu để chấm hát công bằng (giai điệu thay đổi thanh điệu). */
export function normalizeForSingingCompare(raw: string, lang: ActiveLanguage): string {
  const cleaned = String(raw || '')
    .toLowerCase()
    .replace(/[，。！？、,.!?'"“”‘’()（）[\]~|·…\-:;]/g, ' ')
    .trim();
  if (!cleaned) return '';
  if (lang === 'zh') {
    const py = pinyinPro(cleaned, { toneType: 'none', type: 'array' })
      .join(' ')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return py || cleaned.replace(/\s+/g, ' ');
  }
  return cleaned
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenOverlapRatio(a: string, b: string): number {
  const ta = a.split(/\s+/).filter(Boolean);
  const tb = b.split(/\s+/).filter(Boolean);
  if (ta.length === 0 || tb.length === 0) return 0;
  const bag = new Map<string, number>();
  for (const w of tb) bag.set(w, (bag.get(w) ?? 0) + 1);
  let hits = 0;
  for (const w of ta) {
    const c = bag.get(w) ?? 0;
    if (c > 0) {
      hits += 1;
      bag.set(w, c - 1);
    }
  }
  return (2 * hits) / (ta.length + tb.length);
}

export interface SegmentMatchResult {
  matchedLineIdx: number;
  confidence: number; // 0..1
  matchedLine: SongLyricLine | null;
}

/** AutoSegmentMatcher: nhận diện chính xác câu hát thí sinh vừa hát trong danh sách câu của bài. */
export function matchSpokenSegment(
  transcript: string,
  lines: readonly SongLyricLine[],
  lang: ActiveLanguage,
): SegmentMatchResult {
  const normUser = normalizeForSingingCompare(transcript, lang);
  if (!normUser || lines.length === 0) {
    return { matchedLineIdx: -1, confidence: 0, matchedLine: null };
  }
  let bestIdx = -1;
  let bestScore = 0;
  for (let i = 0; i < lines.length; i++) {
    const normLine = normalizeForSingingCompare(lines[i].text, lang);
    const sc = tokenOverlapRatio(normUser, normLine);
    if (sc > bestScore) {
      bestScore = sc;
      bestIdx = i;
    }
  }
  return {
    matchedLineIdx: bestScore >= 0.25 ? bestIdx : -1,
    confidence: Math.round(bestScore * 100) / 100,
    matchedLine: bestScore >= 0.25 ? lines[bestIdx] : null,
  };
}

export interface SingingGradeResult {
  totalScore: number; // 0..100
  lyricsScore: number; // 0..65 (toneless)
  rhythmScore: number; // 0..25
  pitchBonus: number; // 0..10
  verdictVi: string;
  tipVi: string;
}

/**
 * SingingGrader (65% lời không thanh điệu + 25% nhịp độ + 10% thưởng độ ổn định cao độ/âm lượng).
 */
export function gradeSingingAttempt(opts: {
  lang: ActiveLanguage;
  expectedText: string;
  transcript: string;
  expectedDurationSec: number;
  actualDurationSec: number;
  pitchStabilityRatio?: number; // 0..1 (từ năng lượng/đường cao độ thu âm)
}): SingingGradeResult {
  const normExp = normalizeForSingingCompare(opts.expectedText, opts.lang);
  const normGot = normalizeForSingingCompare(opts.transcript, opts.lang);
  const lyricRatio = tokenOverlapRatio(normGot, normExp);
  const lyricsScore = Math.round(lyricRatio * 65);

  const expDur = Math.max(1.5, opts.expectedDurationSec);
  const actDur = Math.max(0.5, opts.actualDurationSec);
  const tempoDiff = Math.abs(actDur - expDur) / expDur;
  const rhythmRatio = Math.max(0, 1 - tempoDiff * 1.15);
  const rhythmScore = Math.round(rhythmRatio * 25);

  const pitchRatio = Math.max(0, Math.min(1, opts.pitchStabilityRatio ?? (lyricRatio > 0.4 ? 0.8 : 0.4)));
  const pitchBonus = Math.round(pitchRatio * 10);

  const totalScore = Math.max(0, Math.min(100, lyricsScore + rhythmScore + pitchBonus));
  const verdictVi =
    totalScore >= 85
      ? 'Hát cực khớp nhịp & rõ lời!'
      : totalScore >= 65
        ? 'Khá tốt — bám đúng nhịp câu hát'
        : 'Cần nghe mẫu chậm 0.75× rồi hát lại câu này';

  const tipVi =
    lyricsScore < 42
      ? 'Mẹo: Bấm "Nghe từng chữ" cho các âm bị trượt lời trước khi ghép cả câu.'
      : rhythmScore < 15
        ? actDur > expDur
          ? 'Mẹo: Bạn hát hơi chậm hơn nhịp gốc — thử gõ nhịp nhẹ theo câu.'
          : 'Mẹo: Bạn hát hơi nhanh — nhớ ngân nhẹ cuối câu đúng phách.'
        : 'Giữ vững nhịp thở này và chuyển sang câu kế tiếp nhé!';

  return { totalScore, lyricsScore, rhythmScore, pitchBonus, verdictVi, tipVi };
}

/**
 * BYO LRC Parser: phân tích định dạng chuẩn `[mm:ss.xx] Nội dung lời` thành mảng `SongLyricLine`.
 */
export function parseLrcText(rawLrc: string, lang: ActiveLanguage): SongLyricLine[] {
  const rows: Array<{ sec: number; text: string }> = [];
  const lines = String(rawLrc || '').split(/\r?\n/);
  const tagRe = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;

  for (const raw of lines) {
    const timestamps: number[] = [];
    let m: RegExpExecArray | null;
    tagRe.lastIndex = 0;
    while ((m = tagRe.exec(raw)) !== null) {
      const mm = Number(m[1]);
      const ss = Number(m[2]);
      const frac = m[3] ? Number(m[3].padEnd(3, '0')) / 1000 : 0;
      timestamps.push(mm * 60 + ss + frac);
    }
    const text = raw.replace(tagRe, '').trim();
    if (!text || timestamps.length === 0) continue;
    for (const sec of timestamps) {
      rows.push({ sec: Math.round(sec * 100) / 100, text });
    }
  }

  rows.sort((a, b) => a.sec - b.sec);
  return rows.map((row, idx) => {
    const nextSec = rows[idx + 1]?.sec;
    const endSec = nextSec && nextSec > row.sec + 0.5 ? nextSec : Math.round((row.sec + 5.5) * 100) / 100;
    const tokens: SongLyricToken[] =
      lang === 'zh'
        ? Array.from(row.text)
            .filter((ch) => !/^\s$/.test(ch))
            .map((ch) => ({
              text: ch,
              phonetic: /[\u4e00-\u9fff]/.test(ch) ? pinyinPro(ch, { toneType: 'symbol' }) : ch,
              meaningVi: '',
              blankable: /[\u4e00-\u9fff]/.test(ch),
            }))
        : row.text
            .split(/\s+/)
            .filter(Boolean)
            .map((w) => ({ text: w, phonetic: '', meaningVi: '', blankable: w.length >= 3 }));
    return {
      id: `lrc-${idx + 1}`,
      startSec: row.sec,
      endSec,
      text: row.text,
      translationVi: '',
      singingTipVi: 'Tự đồng bộ từ file LRC của bạn.',
      tokens,
    };
  });
}
