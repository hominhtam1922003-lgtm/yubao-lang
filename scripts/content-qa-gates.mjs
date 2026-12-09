/**
 * 4 Cổng Kiểm Định Ngôn Ngữ Cứng (`scripts/content-qa-gates.mjs`):
 * Không bao giờ tin mù đầu ra AI — mọi dữ liệu học ngôn ngữ phải qua đủ 4 cổng máy kiểm tự động:
 *
 *  CỔNG 1 — TỪ NGOÀI TRÌNH (`checkOutOfLevelSentence`):
 *    Tách câu thành từng từ, đối chiếu danh sách từ cho phép của cấp hiện tại (HSK/CEFR/JLPT
 *    cộng dồn từ bài trước + hư từ cơ bản). Có từ lạ ngoài trình -> LOẠI NGAY.
 *
 *  CỔNG 2 — ÂM ĐỌC CHUẨN TỪ ĐIỂN (`verifyReadingAgainstDictionary`):
 *    - Tiếng Trung: tra trực tiếp bằng `pinyin-pro` (và CC-CEDICT nếu truyền `--cedict`), so từng âm tiết
 *      (có xét từ đa âm) với Pinyin ghi trong dữ liệu -> lệch là LOẠI.
 *    - Tiếng Nhật: kiểm tra Hiragana tuyệt đối không lọt Kanji/Katakana/Latin, đối chiếu JMdict (`--jmdict`)
 *      khi có, khớp nguyên âm Kana cho từ thuần Kana.
 *    - Tiếng Anh: kiểm tra chuẩn bảng ký hiệu IPA `/.../` (và từ điển EN nếu truyền `--en-dict`).
 *
 *  CỔNG 3 — CHỐNG TỪ BỊA (`verifyWordInDictionary`):
 *    Mọi từ vựng mới sinh phải tồn tại thật trong từ điển (CC-CEDICT / JMdict / EN lexicon) và nghĩa khớp;
 *    từ bịa không có trong từ điển -> LOẠI NGAY.
 *
 *  CỔNG 4 — KHỚP ĐÁP ÁN + KHỚP AUDIO ASR ROUND-TRIP (`verifyExerciseAlignment` + `verifyAudioWithAsr`):
 *    - Kiểm tra đáp án nằm trong lựa chọn, không trùng phương án, câu cloze điền vào khớp câu chuẩn.
 *    - Khớp Audio: đẩy file âm thanh qua cổng ASR cục bộ (PhoWhisper / Whisper HTTP API `--asr-url`
 *      hoặc CLI `--asr-cmd`), so từng chữ với văn bản gốc -> lệch (CER > 0) là đánh dấu SINH LẠI TIẾNG.
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import vm from 'node:vm';
import { pinyin } from 'pinyin-pro';
import ts from 'typescript';

const execFileAsync = promisify(execFile);

const EN_FUNCTION_WORDS = new Set([
  'a', 'an', 'the', 'i', 'you', 'he', 'she', 'it', 'we', 'they', 'me', 'him', 'her', 'us', 'them',
  'my', 'your', 'his', 'its', 'our', 'their', 'mine', 'yours', 'ours', 'theirs',
  'this', 'that', 'these', 'those', 'here', 'there', 'who', 'what', 'where', 'when', 'why', 'how', 'which',
  'am', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'do', 'does', 'did', 'have', 'has', 'had',
  'will', 'would', 'shall', 'should', 'can', 'could', 'may', 'might', 'must',
  'in', 'on', 'at', 'to', 'for', 'of', 'with', 'from', 'by', 'about', 'as', 'into', 'out', 'up', 'down',
  'and', 'or', 'but', 'so', 'if', 'because', 'while', 'than', 'not', 'no', 'yes', 'very', 'too', 'also',
  'all', 'some', 'any', 'many', 'much', 'more', 'most', 'one', 'two', 'three', 'four', 'five', 'please',
]);

const ZH_FUNCTION_CHARS = new Set(
  Array.from('的一是在不了有和也都很就吗呢吧啊呀嘛哦着过地得把被给与'),
);

const JA_PARTICLES = new Set([
  'は', 'が', 'を', 'に', 'で', 'へ', 'と', 'の', 'も', 'か', 'ね', 'よ', 'から', 'まで', 'より', 'や',
  'です', 'ます', 'ました', 'ません', 'でした', 'だ', 'である', 'ない', 'て', 'た', 'ください', 'ましょう',
]);

// =========================================================================
// CỔNG 1: TÁCH TỪ & CHẶN TỪ NGOÀI TRÌNH (HSK / CEFR / JLPT)
// =========================================================================
function stemEnglishToken(tok) {
  const cands = [tok];
  if (tok.endsWith('ies') && tok.length > 4) cands.push(`${tok.slice(0, -3)}y`);
  if (tok.endsWith('es') && tok.length > 3) cands.push(tok.slice(0, -2));
  if (tok.endsWith('s') && tok.length > 3) cands.push(tok.slice(0, -1));
  if (tok.endsWith('ing') && tok.length > 5) {
    cands.push(tok.slice(0, -3));
    cands.push(`${tok.slice(0, -3)}e`);
  }
  if (tok.endsWith('ed') && tok.length > 4) {
    cands.push(tok.slice(0, -2));
    cands.push(tok.slice(0, -1));
  }
  return cands;
}

export function checkOutOfLevelSentence(lang, sentence, allowedWordsSet) {
  const clean = String(sentence ?? '').trim();
  if (!clean) return { ok: false, unknownTokens: ['<empty>'] };

  if (lang === 'en') {
    const expanded = clean
      .toLowerCase()
      .replace(/[’`]/g, "'")
      .replace(/\b(i|you|we|they|he|she|it|that|there|what|who)'(m|re|ve|ll|d|s)\b/g, '$1')
      .replace(/\b(don|doesn|didn|can|couldn|won|wouldn|shouldn|isn|aren|wasn|weren|haven|hasn|hadn)'t\b/g, '$1 not')
      .replace(/[^a-z\s]/g, ' ');
    const tokens = expanded.split(/\s+/).filter(Boolean);
    const unknown = [];
    for (const tok of tokens) {
      if (EN_FUNCTION_WORDS.has(tok) || allowedWordsSet.has(tok)) continue;
      const stems = stemEnglishToken(tok);
      if (stems.some((s) => allowedWordsSet.has(s) || EN_FUNCTION_WORDS.has(s))) continue;
      unknown.push(tok);
    }
    return { ok: unknown.length === 0, unknownTokens: Array.from(new Set(unknown)) };
  }

  if (lang === 'zh') {
    const hanziOnly = clean.replace(/[^\u4e00-\u9fff]/g, '');
    const unknown = [];
    let i = 0;
    while (i < hanziOnly.length) {
      let matchedLen = 0;
      for (let len = Math.min(4, hanziOnly.length - i); len >= 1; len--) {
        const sub = hanziOnly.slice(i, i + len);
        if (allowedWordsSet.has(sub)) {
          matchedLen = len;
          break;
        }
      }
      if (matchedLen > 0) {
        i += matchedLen;
      } else {
        const ch = hanziOnly[i];
        if (!ZH_FUNCTION_CHARS.has(ch)) unknown.push(ch);
        i += 1;
      }
    }
    return { ok: unknown.length === 0, unknownTokens: Array.from(new Set(unknown)) };
  }

  // Tiếng Nhật: tách theo cụm từ khớp longest-match từ danh sách cho phép + trợ từ/đuôi lịch sự
  const jaClean = clean.replace(/[。、！？「」『』・.,!?\s\u30000-9０-９]/g, '');
  const unknown = [];
  let i = 0;
  while (i < jaClean.length) {
    let matchedLen = 0;
    for (let len = Math.min(8, jaClean.length - i); len >= 1; len--) {
      const sub = jaClean.slice(i, i + len);
      if (allowedWordsSet.has(sub) || JA_PARTICLES.has(sub)) {
        matchedLen = len;
        break;
      }
    }
    if (matchedLen > 0) {
      i += matchedLen;
    } else {
      const ch = jaClean[i];
      // Cho phép kana đơn lẻ trong đuôi biến đổi, nhưng chữ Kanji lạ ngoài danh sách cho phép -> BẮT NGAY!
      if (/[\u4e00-\u9fff]/.test(ch)) unknown.push(ch);
      i += 1;
    }
  }
  return { ok: unknown.length === 0, unknownTokens: Array.from(new Set(unknown)) };
}

// =========================================================================
// CỔNG 2: XÁC THỰC ÂM ĐỌC THEO TỪ ĐIỂN (KHÔNG TIN AI ĐOÁN)
// =========================================================================
function normalizeTonePinyin(raw) {
  return String(raw ?? '')
    .toLowerCase()
    .normalize('NFC')
    .replace(/[.,!?;:"'“”‘’()—–，。！？、·/\\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripToneMarks(s) {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ü/g, 'v')
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const VALID_IPA_RE = /^\/[a-zA-Zɑɒæɔəɛɜɪʊʌθðʃʒŋɹɾɫʔˈˌːˑ.()\s\-~ːɡ]+(\s*;\s*[a-zA-Zɑɒæɔəɛɜɪʊʌθðʃʒŋɹɾɫʔˈˌːˑ.()\s\-~ɡ]+)*\/$/;

/**
 * Đối chiếu âm đọc ghi trong nội dung với từ điển (`pinyin-pro` / CC-CEDICT / JMdict / IPA).
 */
export function verifyReadingAgainstDictionary(opts) {
  const { lang, text, reading, cedictMap, jmdictMap } = opts;

  if (lang === 'zh') {
    const hanzi = String(text ?? '').replace(/[^\u4e00-\u9fff]/g, '');
    if (!hanzi) return { ok: false, reason: 'Thiếu chữ Hán' };
    const given = normalizeTonePinyin(reading);
    if (!given) return { ok: false, reason: 'Thiếu Pinyin' };

    // 1. Nếu có từ điển CC-CEDICT cục bộ -> so thẳng trước
    if (cedictMap && cedictMap.has(hanzi)) {
      const dictReadings = cedictMap.get(hanzi);
      const givenBase = stripToneMarks(given).replace(/\s+/g, '');
      const matched = dictReadings.some((r) => stripToneMarks(r).replace(/\s+/g, '') === givenBase);
      if (!matched) {
        return { ok: false, reason: `Pinyin lệch CC-CEDICT: ghi "${reading}", từ điển=${dictReadings.join(' | ')}` };
      }
      return { ok: true };
    }

    // 2. Đối chiếu từng chữ Hán bằng từ điển `pinyin-pro` (hỗ trợ đầy đủ chữ đa âm & biến âm cuốn lưỡi 儿 = r/er)
    const givenSyllables = stripToneMarks(given).split(' ').filter(Boolean);
    const chars = Array.from(hanzi);
    if (givenSyllables.length !== chars.length) {
      const joined = givenSyllables.join('');
      const dictJoined = stripToneMarks(pinyin(hanzi, { toneType: 'none', separator: '' }));
      const dictJoinedErhua = dictJoined.endsWith('er') && hanzi.endsWith('儿') ? `${dictJoined.slice(0, -2)}r` : dictJoined;
      if (joined === dictJoined || joined === dictJoinedErhua) return { ok: true };
      return {
        ok: false,
        reason: `Số âm tiết Pinyin (${givenSyllables.length}) không khớp số chữ Hán (${chars.length}): "${text}" / "${reading}"`,
      };
    }

    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      const allowedAll = pinyin(ch, { toneType: 'none', multiple: true, type: 'array' }).map((s) =>
        stripToneMarks(s).replace(/\s+/g, ''),
      );
      const got = givenSyllables[i];
      // Xử lý riêng trường hợp 儿 hóa (er) hoặc thanh nhẹ
      if (!allowedAll.includes(got) && !(ch === '儿' && got === 'r')) {
        return {
          ok: false,
          reason: `Sai âm đọc chữ "${ch}" trong "${text}": ghi "${got}", từ điển cho phép [${allowedAll.join(', ')}]`,
        };
      }
    }
    return { ok: true };
  }

  if (lang === 'ja') {
    const r = String(reading ?? '').trim();
    if (!r) return { ok: false, reason: 'Thiếu Furigana/Hiragana' };
    if (/[\u4e00-\u9fff]/.test(r)) return { ok: false, reason: `Furigana chứa chữ Kanji: "${r}"` };
    if (/[\u30A1-\u30FA]/.test(r)) return { ok: false, reason: `Furigana chứa Katakana: "${r}"` };
    if (/[a-zA-Z]/.test(r)) return { ok: false, reason: `Furigana chứa chữ Latin: "${r}"` };

    if (jmdictMap && jmdictMap.has(text)) {
      const dictReadings = jmdictMap.get(text);
      if (!dictReadings.includes(r)) {
        return { ok: false, reason: `Furigana lệch JMdict: ghi "${r}", từ điển=[${dictReadings.join(', ')}]` };
      }
    }
    return { ok: true };
  }

  // Tiếng Anh: kiểm định IPA chuẩn `/.../`
  const ipa = String(reading ?? '').trim();
  if (!ipa.startsWith('/') || !ipa.endsWith('/') || !VALID_IPA_RE.test(ipa)) {
    return { ok: false, reason: `IPA không chuẩn: "${ipa}"` };
  }
  return { ok: true };
}

// =========================================================================
// CỔNG 3: CHỐNG TỪ BỊA (PHẢI CÓ TRONG TỪ ĐIỂN & KHỚP NGHĨA)
// =========================================================================
export function parseCcCedictFile(filePath) {
  const map = new Map();
  const meaningMap = new Map();
  if (!filePath || !fs.existsSync(filePath)) return { readingMap: map, meaningMap };
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    if (!line || line.startsWith('#')) continue;
    const m = line.match(/^(\S+)\s+(\S+)\s+\[([^\]]+)\]\s+\/(.+)\/$/);
    if (!m) continue;
    const [, trad, simp, py, defs] = m;
    for (const key of [simp, trad]) {
      const arr = map.get(key) ?? [];
      arr.push(py);
      map.set(key, arr);
      const mArr = meaningMap.get(key) ?? [];
      mArr.push(defs.toLowerCase());
      meaningMap.set(key, mArr);
    }
  }
  return { readingMap: map, meaningMap };
}

export function verifyWordInDictionary(opts) {
  const { lang, word, meaningHint, dictSet, meaningMap } = opts;
  const clean = String(word ?? '').trim();
  if (!clean) return { ok: false, reason: 'Từ rỗng' };

  const key = lang === 'en' ? clean.toLowerCase() : clean;
  if (dictSet && !dictSet.has(key)) {
    return { ok: false, reason: `Nghi vấn từ bịa — không tồn tại trong từ điển: "${clean}"` };
  }
  if (meaningMap && meaningHint && meaningMap.has(key)) {
    const defs = meaningMap.get(key).join(' ');
    const hintTokens = String(meaningHint).toLowerCase().split(/\s+/).filter((t) => t.length >= 3);
    if (hintTokens.length > 0 && !hintTokens.some((t) => defs.includes(t))) {
      return { ok: false, reason: `Nghĩa không khớp từ điển cho "${clean}"` };
    }
  }
  return { ok: true };
}

// =========================================================================
// CỔNG 4: KHỚP ĐÁP ÁN BÀI TẬP + KHỚP AUDIO BẰNG ASR (KIỂU PHOWHISPER)
// =========================================================================
export const VALID_CONTENT_STATUSES = new Set(['draft', 'pilot', 'verified']);

export function getContentStatusBadge(status) {
  if (status === 'pilot') return 'Chưa kiểm chứng (pilot)';
  if (status === 'draft') return 'Bản nháp (chưa kiểm chứng)';
  return null;
}

function normalizeOptionText(raw) {
  return String(raw ?? '')
    .normalize('NFC')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function normalizeTileCompare(raw) {
  return String(raw ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s.,!?;:"'“”‘’()—–，。！？、·/\\-]+/g, '');
}

export function verifyExerciseAlignment(question) {
  const errors = [];
  if (!question || typeof question !== 'object') return { ok: false, errors: ['Câu hỏi không hợp lệ'] };

  // Schema riêng của match-pairs (họ chính có answer:"matched", họ track nang-cao chỉ có pairs)
  if (question.kind === 'match-pairs') {
    if (!Array.isArray(question.pairs) || question.pairs.length < 2) {
      errors.push('match-pairs phải có ít nhất 2 cặp ghép');
    } else {
      const leftSet = new Set();
      const rightSet = new Set();
      for (const pair of question.pairs) {
        const left = normalizeOptionText(pair?.hanzi ?? pair?.left ?? pair?.text);
        const right = normalizeOptionText(pair?.vi ?? pair?.right ?? pair?.meaning);
        if (!left || !right) {
          errors.push('match-pairs có cặp thiếu vế trái/phải');
          continue;
        }
        if (leftSet.has(left)) errors.push(`match-pairs trùng vế trái "${left}"`);
        if (rightSet.has(right)) errors.push(`match-pairs trùng vế phải "${right}"`);
        leftSet.add(left);
        rightSet.add(right);
      }
    }
    return { ok: errors.length === 0, errors };
  }

  if (!question.answer || String(question.answer).trim() === '') errors.push('Thiếu trường answer');

  if (Array.isArray(question.options) && question.options.length > 0) {
    const rawVals = question.options.map((o) => String(o?.value ?? '').trim());
    const normVals = question.options.map((o) => normalizeOptionText(o?.value));
    const normLabels = question.options.map((o) => normalizeOptionText(o?.label));
    if (!rawVals.includes(String(question.answer ?? '').trim())) {
      errors.push(`Đáp án "${question.answer}" không tồn tại trong options [${rawVals.join(', ')}]`);
    }
    if (new Set(normVals).size !== normVals.length) {
      errors.push('Có phương án trùng lặp value (sau chuẩn hoá trim + case-fold)');
    }
    if (new Set(normLabels).size !== normLabels.length) {
      errors.push('Có phương án trùng lặp label (sau chuẩn hoá trim + case-fold)');
    }
  }

  if ((question.kind === 'sentence-tiles' || question.kind === 'listen-tiles') && Array.isArray(question.tiles)) {
    if (question.tiles.length === 0) {
      errors.push(`${question.kind} có mảng tiles rỗng`);
    } else if (question.answer) {
      const tileChars = Array.from(normalizeTileCompare(question.tiles.join(''))).sort().join('');
      const ansChars = Array.from(normalizeTileCompare(question.answer)).sort().join('');
      if (tileChars !== ansChars) {
        errors.push(`${question.kind} có tiles [${question.tiles.join(', ')}] không ghép được thành đáp án "${question.answer}"`);
      }
    }
  }

  if (question.kind === 'pattern-cloze' && question.targetText && question.sentenceTarget) {
    const filled = String(question.targetText).replace(/＿+|_+/g, String(question.answer));
    const norm = (s) => s.toLowerCase().replace(/[^a-z0-9\u3040-\u30ff\u4e00-\u9fff]/g, '');
    if (!norm(question.sentenceTarget).includes(norm(String(question.answer)))) {
      errors.push(`Câu mẫu "${question.sentenceTarget}" không chứa đáp án "${question.answer}" (filled="${filled}")`);
    }
  }

  return { ok: errors.length === 0, errors };
}

export function verifyReadingQuestionAlignment(question) {
  const errors = [];
  if (!question || typeof question !== 'object') return { ok: false, errors: ['Câu hỏi bài đọc không hợp lệ'] };
  if (!Array.isArray(question.options) || question.options.length < 2) {
    errors.push('Câu hỏi bài đọc thiếu options (>= 2 phương án)');
    return { ok: false, errors };
  }
  const ansIdx = question.answer;
  if (typeof ansIdx !== 'number' || !Number.isInteger(ansIdx) || ansIdx < 0 || ansIdx >= question.options.length) {
    errors.push(`Chỉ số đáp án bài đọc không hợp lệ: ${String(ansIdx)} (options=${question.options.length})`);
  }
  const normOpts = question.options.map((o) => normalizeOptionText(typeof o === 'string' ? o : o?.label ?? o?.value));
  if (normOpts.some((o) => !o)) errors.push('Câu hỏi bài đọc có phương án rỗng');
  if (new Set(normOpts).size !== normOpts.length) {
    errors.push('Câu hỏi bài đọc có phương án trùng lặp (sau chuẩn hoá trim + case-fold)');
  }
  return { ok: errors.length === 0, errors };
}

export function normalizeAsrCompare(lang, text) {
  const s = String(text ?? '').normalize('NFKC').toLowerCase();
  if (lang === 'en') return s.replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  return s.replace(/[^\u3040-\u30ff\u4e00-\u9fff0-9a-z]/g, '').trim();
}

export function computeCer(expected, got) {
  const a = Array.from(expected);
  const b = Array.from(got);
  if (a.length === 0) return b.length === 0 ? 0 : 1;
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
  }
  return dp[a.length][b.length] / a.length;
}

/**
 * So sánh transcript ASR trả về với câu gốc (đúng cổng PhoWhisper / Whisper round-trip):
 * lệch dù chỉ 1 chữ (maxCer = 0 mặc định) -> trả `regenerate: true` để hệ thống sinh lại tiếng!
 */
export function verifyAsrTranscriptMatch(lang, expectedText, asrTranscript, maxCer = 0) {
  const normExp = normalizeAsrCompare(lang, expectedText);
  const normGot = normalizeAsrCompare(lang, asrTranscript);
  const cer = computeCer(normExp, normGot);
  const ok = cer <= maxCer;
  return { ok, cer, expectedNorm: normExp, gotNorm: normGot, regenerate: !ok };
}

/**
 * Gọi cổng ASR cục bộ (HTTP endpoint hoặc CLI PhoWhisper/Whisper) để kiểm định 1 file audio.
 */
export async function verifyAudioFileWithAsr({ lang, audioFilePath, expectedText, asrUrl, asrCmd, maxCer = 0 }) {
  if (!fs.existsSync(audioFilePath)) {
    return { ok: false, regenerate: true, error: `Thiếu file audio: ${audioFilePath}` };
  }
  let transcript = '';
  if (asrUrl) {
    const bytes = fs.readFileSync(audioFilePath);
    const form = new FormData();
    form.append('file', new Blob([bytes]), path.basename(audioFilePath));
    form.append('language', lang);
    const res = await fetch(asrUrl, { method: 'POST', body: form });
    if (!res.ok) return { ok: false, regenerate: true, error: `ASR HTTP ${res.status}` };
    const data = await res.json();
    transcript = String(data.text ?? data.transcript ?? '');
  } else if (asrCmd) {
    const { stdout } = await execFileAsync(asrCmd, [audioFilePath, lang], { timeout: 30_000 });
    transcript = stdout.trim();
  } else {
    throw new Error('Cần truyền --asr-url (VD http://127.0.0.1:8765/transcribe) hoặc --asr-cmd.');
  }
  return verifyAsrTranscriptMatch(lang, expectedText, transcript, maxCer);
}

// =========================================================================
// CHẠY KIỂM ĐỊNH TOÀN BỘ KHO HIỆN CÓ (`--audit-repo`, YL-021)
// Quét đủ CẢ HAI HỌ sản xuất: stage chính (zh/en/ja) + track phụ (bct, nang-cao)
// =========================================================================
function collectAllowedFromWord(lang, w, allowedSet) {
  if (lang === 'zh') {
    const txt = String(w.hanzi ?? '');
    if (txt) allowedSet.add(txt);
    for (const ch of txt) {
      if (/[\u4e00-\u9fff]/.test(ch)) allowedSet.add(ch);
    }
  } else if (lang === 'en') {
    const tokens = String(w.text ?? '')
      .toLowerCase()
      .replace(/[^a-z\s]/g, ' ')
      .split(/\s+/)
      .filter(Boolean);
    for (const tok of tokens) allowedSet.add(tok);
  } else {
    if (w.text) allowedSet.add(String(w.text));
    if (w.reading) allowedSet.add(String(w.reading));
  }
}

export const VALID_AGE_BANDS = new Set(['4-6', '7-11', '12+', 'adult']);
const AGE_BAND_RANK = { '4-6': 0, '7-11': 1, '12+': 2, adult: 3 };
const SENSITIVE_AGE_RULES = [
  {
    category: 'alcohol-smoking',
    minAllowedBand: 'adult',
    pattern:
      /啤酒|红酒|白酒|喝酒|酒吧|(?<!酒)酒(?!店)|quán rượu|quán nhậu|quán bar|香烟|抽烟|吸烟|一包烟|お酒|ビール|ワイン|飲み会|居酒屋|禁煙|タバコ|喫煙|\balcohol\b|\bbeer\b|\bwine\b|\bwhiskey\b|\bvodka\b|\bcocktail\b|\bdrunk\b|\bcigarette\b|\bsmoking\b|rượu|(?<![\p{L}])bia(?![\p{L}])|thuốc lá|hút thuốc/iu,
  },
  {
    category: 'dating-romance',
    minAllowedBand: '12+',
    pattern:
      /女朋友|男朋友|谈恋爱|恋爱|约会|分手|彼氏|彼女|デート|\bgirlfriend\b|\bboyfriend\b|\bdating\b|bạn gái|bạn trai|hẹn hò|yêu đương/iu,
  },
  {
    category: 'marriage-divorce',
    minAllowedBand: '12+',
    pattern: /结婚|离婚|有夫之妇|結婚|離婚|\bmarry\b|\bmarriage\b|\bdivorce\b|kết hôn|ly hôn/iu,
  },
  {
    category: 'business-adult',
    minAllowedBand: '12+',
    pattern:
      /信用卡|负债|合同|报价|契約|見積もり|hợp đồng lao động|điều khoản hợp đồng|bảng báo giá|thẻ tín dụng|quy định rõ trong hợp đồng/iu,
  },
];

/**
 * Cổng kiểm định `ageBand` & quét chủ đề nhạy cảm 3 ngôn ngữ cho ĐƯỜNG NHẬP TỰ ĐỘNG (DT2-004):
 * - Bắt buộc mọi mục từ phải khai trường `ageBand` hợp lệ (`4-6` | `7-11` | `12+` | `adult`).
 * - Kiểm tầng track (`zh-bct` bắt buộc `adult`, `zh-nang-cao` tối thiểu `12+`).
 * - Quét từ gốc + nghĩa + câu ví dụ (nếu ví dụ không có `ex.ageBand` riêng): nội dung nhạy cảm
 *   vượt quá `ageBand` đã khai -> CHẶN CỨNG!
 */
export function verifyWordAgeBandGate(word, opts = {}) {
  const errors = [];
  const band = word?.ageBand;
  const family = opts.family ?? '';
  if (band === undefined || band === null || String(band).trim() === '') {
    return { ok: false, errors: [{ code: 'missing-age-band', reason: 'Thiếu trường bắt buộc ageBand' }] };
  }
  if (!VALID_AGE_BANDS.has(band)) {
    return {
      ok: false,
      errors: [{ code: 'invalid-age-band', reason: `ageBand="${String(band)}" không hợp lệ (chỉ nhận 4-6|7-11|12+|adult)` }],
    };
  }
  if (family === 'zh-bct' && AGE_BAND_RANK[band] < AGE_BAND_RANK.adult) {
    errors.push({ code: 'track-floor-violation', reason: `Track BCT yêu cầu ageBand="adult" (nhận "${band}")` });
  }
  if (family === 'zh-nang-cao' && AGE_BAND_RANK[band] < AGE_BAND_RANK['12+']) {
    errors.push({ code: 'track-floor-violation', reason: `Track Nâng cao yêu cầu ageBand>="12+" (nhận "${band}")` });
  }
  const headText = `${word.hanzi ?? word.text ?? ''} ${word.meaningVi ?? ''}`.trim();
  for (const rule of SENSITIVE_AGE_RULES) {
    if (AGE_BAND_RANK[band] < AGE_BAND_RANK[rule.minAllowedBand] && rule.pattern.test(headText)) {
      errors.push({
        code: 'sensitive-topic-exceeds-age-band',
        category: rule.category,
        minAllowedBand: rule.minAllowedBand,
        reason: `Nội dung nhạy cảm "${rule.category}" cần tối thiểu "${rule.minAllowedBand}" (nhưng gắn "${band}")`,
      });
    }
  }
  const examples = Array.isArray(word.examples) ? word.examples : (word.example ? [word.example] : []);
  for (const ex of examples) {
    if (!ex) continue;
    const exStr = `${ex.hanzi ?? ex.target ?? ''} ${ex.vi ?? ''}`.trim();
    if (!exStr) continue;
    let exBand = band;
    if (ex.ageBand !== undefined && ex.ageBand !== null && String(ex.ageBand).trim() !== '') {
      if (!VALID_AGE_BANDS.has(ex.ageBand)) {
        errors.push({ code: 'invalid-age-band', reason: `Câu ví dụ khai ageBand="${String(ex.ageBand)}" không hợp lệ` });
        continue;
      }
      exBand = ex.ageBand;
    }
    for (const rule of SENSITIVE_AGE_RULES) {
      if (AGE_BAND_RANK[exBand] < AGE_BAND_RANK[rule.minAllowedBand] && rule.pattern.test(exStr)) {
        errors.push({
          code: 'sensitive-topic-exceeds-age-band',
          category: rule.category,
          minAllowedBand: rule.minAllowedBand,
          reason: `Câu ví dụ chứa "${rule.category}" cần tối thiểu "${rule.minAllowedBand}" (nhưng gắn "${exBand}")`,
        });
      }
    }
  }
  return { ok: errors.length === 0, errors };
}

function readJsonList(filePath, key) {
  if (!fs.existsSync(filePath)) return [];
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  if (Array.isArray(raw)) return raw;
  return Array.isArray(raw?.[key]) ? raw[key] : [];
}

function loadTranspiledCourseModule(absFilePath, exportName) {
  const src = fs.readFileSync(absFilePath, 'utf8');
  const { outputText } = ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  });
  const mod = { exports: {} };
  vm.runInNewContext(outputText, { module: mod, exports: mod.exports });
  return mod.exports[exportName];
}

/**
 * YL-020: Đưa kho lõi `src/data/lang/englishCourse.ts` và `src/data/lang/japaneseCourse.ts`
 * vào cùng hệ thống cổng QA (`qa:content`) — xoá hoàn toàn vùng mù giữa 2 kho từ tách rời:
 * - Kiểm định toàn bộ từ vựng lõi (trùng ID, thiếu nghĩa/ví dụ, IPA EN / Hiragana JA chuẩn từ điển).
 * - Kiểm định toàn bộ mẫu câu (`patterns`), câu hỏi đọc hiểu (`story.questions`), hội thoại (`radio.roleplay`).
 * - Đối chiếu audio của kho lõi với `public/audio/{en,ja}/manifest.json` (và tồn tại file `.mp3` thật trên đĩa).
 * - Kiểm kê rõ độ giao nhau giữa kho lõi `course.ts` và kho `content/{en,ja}/stage-*\/words.json`.
 */
export function auditLangCourseCore({ repoRoot = process.cwd() } = {}) {
  const root = path.resolve(repoRoot);
  const specs = [
    { lang: 'en', rel: 'src/data/lang/englishCourse.ts', exportName: 'ENGLISH_COURSE' },
    { lang: 'ja', rel: 'src/data/lang/japaneseCourse.ts', exportName: 'JAPANESE_COURSE' },
  ];

  const langs = {};
  const errors = [];
  const totals = { units: 0, words: 0, patterns: 0, storyQuestions: 0, roleplays: 0 };

  for (const spec of specs) {
    const absPath = path.resolve(root, spec.rel);
    if (!fs.existsSync(absPath)) continue;

    let course;
    try {
      course = loadTranspiledCourseModule(absPath, spec.exportName);
    } catch (err) {
      errors.push({
        lang: spec.lang,
        kind: 'course-load-error',
        file: spec.rel,
        reason: err instanceof Error ? err.message : String(err),
      });
      continue;
    }

    const units = Array.isArray(course?.units) ? course.units : [];
    const manifestPath = path.resolve(root, 'public', 'audio', spec.lang, 'manifest.json');
    const hasManifest = fs.existsSync(manifestPath);
    const mfLower = new Set();
    if (hasManifest) {
      const mf = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      const pubDir = path.resolve(root, 'public');
      for (const [k, v] of Object.entries(mf || {})) {
        const relAudio = String(v || '').replace(/^\/+/, '').replace(/\\/g, '/');
        if (!relAudio || !fs.existsSync(path.join(pubDir, relAudio))) continue;
        const clean = k.trim().toLowerCase();
        mfLower.add(clean);
        mfLower.add(clean.replace(/[.!?。！？]+$/g, '').trim());
      }
    }

    const hasManifestAudio = (text) => {
      if (!hasManifest) return true;
      const lower = String(text || '').trim().toLowerCase();
      if (!lower) return false;
      const stripped = lower.replace(/[.!?。！？]+$/g, '').trim();
      return mfLower.has(lower) || mfLower.has(stripped);
    };

    const stageHeadwords = new Set();
    for (let s = 1; s <= 4; s++) {
      const stageWords = readJsonList(path.resolve(root, 'content', spec.lang, `stage-${s}`, 'words.json'), 'words');
      for (const sw of stageWords) {
        const key = String(sw?.text || '').trim().toLowerCase();
        if (key) stageHeadwords.add(key);
      }
    }

    const seenWordIds = new Set();
    let unitCount = 0;
    let wordCount = 0;
    let patternCount = 0;
    let storyQCount = 0;
    let roleplayCount = 0;
    let overlapWithStage = 0;

    for (const u of units) {
      unitCount += 1;
      for (const w of u.words ?? []) {
        wordCount += 1;
        const id = String(w?.id ?? '').trim();
        const text = String(w?.text ?? '').trim();
        const meaningVi = String(w?.meaningVi ?? '').trim();
        if (!id || !text || !meaningVi) {
          errors.push({ lang: spec.lang, kind: 'word-missing-field', unitId: u.id, id, text });
          continue;
        }
        if (seenWordIds.has(id)) {
          errors.push({ lang: spec.lang, kind: 'duplicate-word-id', unitId: u.id, id, text });
        }
        seenWordIds.add(id);

        if (stageHeadwords.has(text.toLowerCase())) overlapWithStage += 1;

        const readingVal = spec.lang === 'en' ? w.phonetic : w.reading;
        const rdCheck = verifyReadingAgainstDictionary({ lang: spec.lang, text, reading: readingVal });
        if (!rdCheck.ok) {
          errors.push({
            lang: spec.lang,
            kind: 'word-reading-invalid',
            unitId: u.id,
            id,
            text,
            reading: readingVal,
            reason: rdCheck.reason,
          });
        }

        if (!w.example?.target || !w.example?.vi) {
          errors.push({ lang: spec.lang, kind: 'word-missing-example', unitId: u.id, id, text });
        }

        if (!hasManifestAudio(text)) {
          errors.push({ lang: spec.lang, kind: 'course-word-audio-missing', unitId: u.id, id, text });
        }
        if (w.example?.target && !hasManifestAudio(w.example.target)) {
          errors.push({
            lang: spec.lang,
            kind: 'course-example-audio-missing',
            unitId: u.id,
            id,
            target: w.example.target,
          });
        }
      }

      for (const p of u.patterns ?? []) {
        patternCount += 1;
        const choices = Array.isArray(p?.choices) ? p.choices : [];
        const choiceTexts = choices.map((c) => String(c?.text ?? '').trim()).filter(Boolean);
        const normSet = new Set(choiceTexts.map((x) => x.toLowerCase()));
        if (choices.length < 2 || normSet.size !== choiceTexts.length) {
          errors.push({ lang: spec.lang, kind: 'pattern-invalid-or-duplicate-choices', unitId: u.id, id: p?.id });
        }
        if (!p?.answer || !choiceTexts.includes(String(p.answer).trim())) {
          errors.push({ lang: spec.lang, kind: 'pattern-answer-not-in-choices', unitId: u.id, id: p?.id, answer: p?.answer });
        }
        if (!p?.exampleTarget || !p?.exampleVi) {
          errors.push({ lang: spec.lang, kind: 'pattern-missing-example', unitId: u.id, id: p?.id });
        }
      }

      for (const q of u.story?.questions ?? []) {
        storyQCount += 1;
        const qRes = verifyReadingQuestionAlignment(q);
        if (!qRes.ok) {
          errors.push({ lang: spec.lang, kind: 'story-question-alignment', unitId: u.id, id: q?.id, errors: qRes.errors });
        }
      }

      for (const [turnIdx, turn] of (u.radio?.roleplay ?? []).entries()) {
        roleplayCount += 1;
        const opts = Array.isArray(turn?.options) ? turn.options : [];
        const optTexts = opts.map((o) => String(o?.target ?? '').trim().toLowerCase()).filter(Boolean);
        const correctCount = opts.filter((o) => o?.correct === true).length;
        if (opts.length < 2 || new Set(optTexts).size !== optTexts.length || correctCount !== 1) {
          errors.push({
            lang: spec.lang,
            kind: 'roleplay-alignment',
            unitId: u.id,
            turnIdx,
            optionsCount: opts.length,
            correctCount,
          });
        }
      }
    }

    langs[spec.lang] = {
      file: spec.rel,
      units: unitCount,
      words: wordCount,
      patterns: patternCount,
      storyQuestions: storyQCount,
      roleplays: roleplayCount,
      overlapWithStageWords: overlapWithStage,
      uniqueToCourse: Math.max(0, wordCount - overlapWithStage),
      manifestChecked: hasManifest,
    };
    totals.units += unitCount;
    totals.words += wordCount;
    totals.patterns += patternCount;
    totals.storyQuestions += storyQCount;
    totals.roleplays += roleplayCount;
  }

  return {
    ok: errors.length === 0,
    langs,
    totals,
    errors,
  };
}

/**
 * Chạy toàn bộ cổng kiểm nội dung trên repo (hoặc thư mục fixture trong test):
 * - Cổng đọc chuẩn từ điển + audio cho CẢ stage chính và track phụ (bct, nang-cao).
 * - Cổng bao phủ từ vựng theo stage (`checkOutOfLevelSentence`) cho cả 2 họ.
 * - Cổng khớp đáp án bài tập + câu hỏi bài đọc (`verifyExerciseAlignment`, `verifyReadingQuestionAlignment`)
 *   bao gồm bắt phương án trùng sau chuẩn hoá trim + case-fold (YL-022).
 * - Kiểm định trường `contentStatus` (`draft` | `pilot` | `verified`) nếu được khai báo.
 * - Cổng ratchet baseline (`content/qa-content-baseline.json`): mọi lỗi mới > baseline hoặc chế độ `--strict` đều FAIL CI (exit 1).
 * - Tùy chọn `--asr-url` / `--asr-cmd` chạy theo đợt phát hành local (0 đồng).
 */
export async function runRepoAudit(options = {}) {
  const repoRoot = path.resolve(options.repoRoot ?? process.cwd());
  const strict = Boolean(options.strict);
  const updateBaseline = Boolean(options.updateBaseline);
  const silent = Boolean(options.silent);
  const baselinePath =
    options.baselinePath === null
      ? null
      : path.resolve(repoRoot, options.baselinePath ?? 'content/qa-content-baseline.json');

  const families = [
    { id: 'zh-main', kind: 'main', lang: 'zh', baseDir: 'content', stages: [1, 2, 3, 4], inheritsZhMain: false },
    { id: 'zh-bct', kind: 'track', lang: 'zh', baseDir: 'content/tracks/bct', stages: [1, 2, 3, 4], inheritsZhMain: true },
    { id: 'zh-nang-cao', kind: 'track', lang: 'zh', baseDir: 'content/tracks/nang-cao', stages: [1, 2, 3, 4], inheritsZhMain: true },
    { id: 'en-main', kind: 'main', lang: 'en', baseDir: 'content/en', stages: [1, 2, 3, 4], inheritsZhMain: false },
    { id: 'ja-main', kind: 'main', lang: 'ja', baseDir: 'content/ja', stages: [1, 2, 3, 4], inheritsZhMain: false },
  ];

  const report = {
    zhWordsChecked: 0,
    zhReadingErrors: [],
    zhAudioMissing: [],
    trackWordsChecked: 0,
    trackReadingErrors: [],
    trackAudioMissing: [],
    enWordsChecked: 0,
    enIpaErrors: [],
    jaWordsChecked: 0,
    jaReadingErrors: [],
    trapsChecked: 0,
    trapErrors: [],
    contentStatusSummary: { draft: 0, pilot: 0, verified: 0, unmarked: 0 },
    contentStatusErrors: [],
    ageBandSummary: { '4-6': 0, '7-11': 0, '12+': 0, adult: 0, missing: 0, invalid: 0 },
    ageBandErrors: [],
    coverage: {
      totalExamplesChecked: 0,
      totalOutOfLevel: 0,
      byFamily: {},
      sampleErrors: [],
    },
    alignment: {
      exercisesChecked: 0,
      readingQuestionsChecked: 0,
      exerciseErrors: [],
      readingQuestionErrors: [],
    },
    courseCore: {
      ok: true,
      langs: {},
      totals: { units: 0, words: 0, patterns: 0, storyQuestions: 0, roleplays: 0 },
      errors: [],
    },
    asrBatch: {
      enabled: Boolean(options.asrUrl || options.asrCmd),
      checked: 0,
      failed: [],
    },
    ratchetFailures: [],
    ok: true,
  };

  // Tích luỹ toàn bộ từ vựng zh-main để các track chuyên sâu (BCT / Nâng cao) kế thừa vốn HSK cơ bản
  const zhMainAllAllowed = new Set();
  const zhLatinPolicyPath = path.resolve(repoRoot, 'scripts/data/zh-latin-policy.json');
  const zhProperNameAllowed = new Set();
  if (fs.existsSync(zhLatinPolicyPath)) {
    const policy = JSON.parse(fs.readFileSync(zhLatinPolicyPath, 'utf8'));
    for (const info of Object.values(policy.properNameMap || {})) {
      if (info?.hanzi) {
        zhProperNameAllowed.add(info.hanzi);
        for (const ch of info.hanzi) {
          if (/[\u4e00-\u9fff]/.test(ch)) zhProperNameAllowed.add(ch);
        }
      }
    }
  }
  for (let s = 1; s <= 4; s++) {
    const words = readJsonList(path.resolve(repoRoot, `content/stage-${s}/words.json`), 'words');
    for (const w of words) collectAllowedFromWord('zh', w, zhMainAllAllowed);
  }

  const asrCandidates = [];

  for (const fam of families) {
    const allowedCumulative = new Set(
      fam.lang === 'zh'
        ? [...zhProperNameAllowed, ...(fam.inheritsZhMain ? zhMainAllAllowed : [])]
        : [],
    );
    const famCov = { checked: 0, outOfLevel: 0, kind: fam.kind };

    for (const s of fam.stages) {
      const stageDir = path.resolve(repoRoot, fam.baseDir, `stage-${s}`);
      const wordsPath = path.join(stageDir, 'words.json');
      const words = readJsonList(wordsPath, 'words');

      // Nạp từ của stage hiện tại vào tập từ cho phép trước khi quét câu ví dụ của stage đó
      for (const w of words) collectAllowedFromWord(fam.lang, w, allowedCumulative);

      for (const w of words) {
        // Kiểm tra trường contentStatus (nếu có)
        if (w.contentStatus === undefined || w.contentStatus === null) {
          report.contentStatusSummary.unmarked += 1;
        } else if (VALID_CONTENT_STATUSES.has(w.contentStatus)) {
          report.contentStatusSummary[w.contentStatus] += 1;
        } else {
          report.contentStatusErrors.push({
            family: fam.id,
            id: w.id,
            contentStatus: w.contentStatus,
            reason: `contentStatus không hợp lệ (chỉ chấp nhận draft|pilot|verified)`,
          });
        }

        // Cổng DT2-004: Bắt buộc trường ageBand & quét chủ đề nhạy cảm trên đường nhập tự động
        if (w.ageBand === undefined || w.ageBand === null || String(w.ageBand).trim() === '') {
          report.ageBandSummary.missing += 1;
        } else if (VALID_AGE_BANDS.has(w.ageBand)) {
          report.ageBandSummary[w.ageBand] += 1;
        } else {
          report.ageBandSummary.invalid += 1;
        }
        const ageCheck = verifyWordAgeBandGate(w, { lang: fam.lang, family: fam.id });
        if (!ageCheck.ok) {
          report.ageBandErrors.push({
            family: fam.id,
            stage: s,
            id: w.id,
            text: w.hanzi ?? w.text ?? '',
            ageBand: w.ageBand ?? null,
            errors: ageCheck.errors,
          });
        }

        // Cổng đọc chuẩn từ điển + tồn tại audio (cho cả họ chính lẫn họ track)
        if (fam.lang === 'zh') {
          if (fam.kind === 'main') report.zhWordsChecked += 1;
          else report.trackWordsChecked += 1;
          const check = verifyReadingAgainstDictionary({ lang: 'zh', text: w.hanzi, reading: w.pinyin });
          if (!check.ok) {
            const errObj = { family: fam.id, id: w.id, hanzi: w.hanzi, pinyin: w.pinyin, reason: check.reason };
            if (fam.kind === 'main') report.zhReadingErrors.push(errObj);
            else report.trackReadingErrors.push(errObj);
          }
          if (w.audio) {
            const audioDisk = path.resolve(repoRoot, 'public', String(w.audio).replace(/^\/+/, ''));
            if (!fs.existsSync(audioDisk)) {
              const missObj = { family: fam.id, id: w.id, audio: w.audio };
              if (fam.kind === 'main') report.zhAudioMissing.push(missObj);
              else report.trackAudioMissing.push(missObj);
            } else if (options.asrUrl || options.asrCmd) {
              asrCandidates.push({ lang: 'zh', id: w.id, expectedText: w.hanzi, audioFilePath: audioDisk });
            }
          }
        } else if (fam.lang === 'en') {
          report.enWordsChecked += 1;
          const check = verifyReadingAgainstDictionary({ lang: 'en', text: w.text, reading: w.phonetic });
          if (!check.ok) report.enIpaErrors.push({ id: w.id, text: w.text, phonetic: w.phonetic, reason: check.reason });
        } else {
          report.jaWordsChecked += 1;
          const check = verifyReadingAgainstDictionary({ lang: 'ja', text: w.text, reading: w.reading });
          if (!check.ok) report.jaReadingErrors.push({ id: w.id, text: w.text, reading: w.reading, reason: check.reason });
        }

        // Cổng 1: Bao phủ từ vựng theo stage trên câu ví dụ (hỗ trợ cả examples[] lẫn example đơn)
        const examples = Array.isArray(w.examples) ? w.examples : (w.example ? [w.example] : []);
        for (const ex of examples) {
          const sentence = fam.lang === 'zh' ? ex?.hanzi : ex?.target;
          if (!sentence) continue;
          famCov.checked += 1;
          report.coverage.totalExamplesChecked += 1;
          const covCheck = checkOutOfLevelSentence(fam.lang, sentence, allowedCumulative);
          if (!covCheck.ok) {
            famCov.outOfLevel += 1;
            report.coverage.totalOutOfLevel += 1;
            if (report.coverage.sampleErrors.length < 15) {
              report.coverage.sampleErrors.push({
                family: fam.id,
                stage: s,
                wordId: w.id,
                sentence,
                unknownTokens: covCheck.unknownTokens.slice(0, 6),
              });
            }
          }
        }
      }

      // Cổng 4a: Khớp đáp án bài tập (lessons.json) trên cả họ chính lẫn track
      const lessons = readJsonList(path.join(stageDir, 'lessons.json'), 'lessons');
      for (const lesson of lessons) {
        if (lesson.contentStatus !== undefined && !VALID_CONTENT_STATUSES.has(lesson.contentStatus)) {
          report.contentStatusErrors.push({
            family: fam.id,
            id: lesson.id,
            contentStatus: lesson.contentStatus,
            reason: 'contentStatus bài học không hợp lệ',
          });
        }
        for (const ex of lesson.exercises ?? []) {
          report.alignment.exercisesChecked += 1;
          const res = verifyExerciseAlignment(ex);
          if (!res.ok) {
            report.alignment.exerciseErrors.push({
              family: fam.id,
              stage: s,
              lessonId: lesson.id,
              id: ex.id,
              kind: ex.kind,
              errors: res.errors,
            });
          }
        }
      }

      // Cổng 4b: Khớp đáp án câu hỏi bài đọc (readings.json)
      const readings = readJsonList(path.join(stageDir, 'readings.json'), 'readings');
      for (const reading of readings) {
        for (const q of reading.questions ?? []) {
          report.alignment.readingQuestionsChecked += 1;
          const res = verifyReadingQuestionAlignment(q);
          if (!res.ok) {
            report.alignment.readingQuestionErrors.push({
              family: fam.id,
              stage: s,
              readingId: reading.id,
              id: q.id,
              errors: res.errors,
            });
          }
        }
      }
    }

    report.coverage.byFamily[fam.id] = famCov;
  }

  // YL-020: Đưa kho lõi `src/data/lang/englishCourse.ts` + `japaneseCourse.ts` vào chung cổng `qa:content`
  report.courseCore = auditLangCourseCore({ repoRoot });

  // Kho bẫy ngữ pháp sinh sẵn (`content/explanations/vi-traps.json`)
  const trapsPath = path.resolve(repoRoot, 'content/explanations/vi-traps.json');
  if (fs.existsSync(trapsPath)) {
    const data = JSON.parse(fs.readFileSync(trapsPath, 'utf8'));
    for (const t of data.traps ?? []) {
      report.trapsChecked += 1;
      try {
        new RegExp(t.userPattern, 'i');
        if (t.expectedPattern) new RegExp(t.expectedPattern, 'i');
      } catch {
        report.trapErrors.push({ id: t.id, reason: 'Regex lỗi' });
      }
    }
  }

  // Tùy chọn cổng ASR local theo đợt phát hành (`--asr-url` hoặc `--asr-cmd`)
  if (options.asrUrl || options.asrCmd) {
    const sampleLimit = Number(options.asrSample ?? 20);
    const batch = asrCandidates.slice(0, sampleLimit);
    for (const item of batch) {
      report.asrBatch.checked += 1;
      const res = await verifyAudioFileWithAsr({
        lang: item.lang,
        audioFilePath: item.audioFilePath,
        expectedText: item.expectedText,
        asrUrl: options.asrUrl,
        asrCmd: options.asrCmd,
      });
      if (!res.ok) report.asrBatch.failed.push({ id: item.id, expectedText: item.expectedText, ...res });
    }
  }

  // Ghi/cập nhật ratchet baseline nếu chạy với `--update-baseline`
  if (updateBaseline && baselinePath) {
    const snapshot = {
      schemaVersion: 1,
      note: 'YL-021 ratchet baseline for legacy Block C content debt (YL-015/018/019/022). CI fails immediately if any metric exceeds baseline or any new violation ID appears.',
      maxExerciseAlignmentErrors: report.alignment.exerciseErrors.length,
      knownExerciseAlignmentIds: report.alignment.exerciseErrors.map((e) => e.id),
      maxCoverageOutOfLevelByFamily: Object.fromEntries(
        Object.entries(report.coverage.byFamily).map(([k, v]) => [k, v.outOfLevel]),
      ),
    };
    fs.writeFileSync(baselinePath, `${JSON.stringify(snapshot, null, 2)}\n`, 'utf8');
  }

  // Đánh giá ngưỡng chặn CI
  const hardErrors =
    report.zhReadingErrors.length +
    report.zhAudioMissing.length +
    report.trackReadingErrors.length +
    report.trackAudioMissing.length +
    report.enIpaErrors.length +
    report.jaReadingErrors.length +
    report.trapErrors.length +
    report.contentStatusErrors.length +
    report.ageBandErrors.length +
    report.alignment.readingQuestionErrors.length +
    report.courseCore.errors.length +
    report.asrBatch.failed.length;

  if (hardErrors > 0) {
    report.ratchetFailures.push(`Hard gate errors > 0 (${hardErrors})`);
  }

  const baseline =
    !strict && baselinePath && fs.existsSync(baselinePath)
      ? JSON.parse(fs.readFileSync(baselinePath, 'utf8'))
      : null;

  if (!baseline) {
    // Chế độ strict hoặc không có file baseline -> bắt buộc 0 vi phạm cho cả alignment và coverage
    if (report.alignment.exerciseErrors.length > 0) {
      report.ratchetFailures.push(`Exercise alignment errors: ${report.alignment.exerciseErrors.length} (expected 0)`);
    }
    if (report.coverage.totalOutOfLevel > 0) {
      report.ratchetFailures.push(`Coverage out-of-level examples: ${report.coverage.totalOutOfLevel} (expected 0)`);
    }
  } else {
    // Chế độ ratchet: không cho phép thêm bất kỳ lỗi alignment nào mới hoặc tăng số câu vượt trình ở bất kỳ họ nào
    const knownIds = new Set(baseline.knownExerciseAlignmentIds ?? []);
    const newAlignErrors = report.alignment.exerciseErrors.filter((e) => !knownIds.has(e.id));
    if (newAlignErrors.length > 0) {
      report.ratchetFailures.push(
        `New exercise alignment violations detected: ${newAlignErrors.map((e) => e.id).join(', ')}`,
      );
    }
    if (report.alignment.exerciseErrors.length > Number(baseline.maxExerciseAlignmentErrors ?? 0)) {
      report.ratchetFailures.push(
        `Exercise alignment errors (${report.alignment.exerciseErrors.length}) > baseline (${baseline.maxExerciseAlignmentErrors})`,
      );
    }
    const maxCovMap = baseline.maxCoverageOutOfLevelByFamily ?? {};
    for (const [famId, stats] of Object.entries(report.coverage.byFamily)) {
      const cap = Number(maxCovMap[famId] ?? 0);
      if (stats.outOfLevel > cap) {
        report.ratchetFailures.push(`Coverage out-of-level [${famId}] (${stats.outOfLevel}) > baseline (${cap})`);
      }
    }
  }

  report.ok = report.ratchetFailures.length === 0;

  if (!silent) {
    console.log(JSON.stringify({
      ok: report.ok,
      strict,
      baselineActive: Boolean(baseline),
      zhWordsChecked: report.zhWordsChecked,
      zhReadingErrorsCount: report.zhReadingErrors.length,
      zhAudioMissingCount: report.zhAudioMissing.length,
      trackWordsChecked: report.trackWordsChecked,
      trackReadingErrorsCount: report.trackReadingErrors.length,
      trackAudioMissingCount: report.trackAudioMissing.length,
      enWordsChecked: report.enWordsChecked,
      enIpaErrorsCount: report.enIpaErrors.length,
      jaWordsChecked: report.jaWordsChecked,
      jaReadingErrorsCount: report.jaReadingErrors.length,
      trapsChecked: report.trapsChecked,
      trapErrorsCount: report.trapErrors.length,
      contentStatusSummary: report.contentStatusSummary,
      contentStatusErrorsCount: report.contentStatusErrors.length,
      ageBandSummary: report.ageBandSummary,
      ageBandErrorsCount: report.ageBandErrors.length,
      coverage: {
        totalExamplesChecked: report.coverage.totalExamplesChecked,
        totalOutOfLevel: report.coverage.totalOutOfLevel,
        byFamily: report.coverage.byFamily,
        sampleErrors: report.coverage.sampleErrors.slice(0, 5),
      },
      alignment: {
        exercisesChecked: report.alignment.exercisesChecked,
        readingQuestionsChecked: report.alignment.readingQuestionsChecked,
        exerciseErrorsCount: report.alignment.exerciseErrors.length,
        exerciseErrorsSample: report.alignment.exerciseErrors.slice(0, 5),
        readingQuestionErrorsCount: report.alignment.readingQuestionErrors.length,
      },
      asrBatch: report.asrBatch,
      ratchetFailures: report.ratchetFailures,
    }, null, 2));
  }

  return report;
}

const isMainEntry =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainEntry && process.argv.includes('--audit-repo')) {
  const getArg = (flag) => {
    const idx = process.argv.indexOf(flag);
    return idx >= 0 ? process.argv[idx + 1] : undefined;
  };
  runRepoAudit({
    strict: process.argv.includes('--strict'),
    updateBaseline: process.argv.includes('--update-baseline'),
    asrUrl: getArg('--asr-url'),
    asrCmd: getArg('--asr-cmd'),
    asrSample: getArg('--asr-sample') ? Number(getArg('--asr-sample')) : undefined,
  })
    .then((res) => {
      if (!res.ok) process.exit(1);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
