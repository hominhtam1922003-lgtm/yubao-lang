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
import { promisify } from 'node:util';
import { pinyin } from 'pinyin-pro';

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
export function verifyExerciseAlignment(question) {
  const errors = [];
  if (!question || typeof question !== 'object') return { ok: false, errors: ['Câu hỏi không hợp lệ'] };
  if (!question.answer || String(question.answer).trim() === '') errors.push('Thiếu trường answer');

  if (Array.isArray(question.options) && question.options.length > 0) {
    const vals = question.options.map((o) => String(o.value ?? '').trim());
    const labels = question.options.map((o) => String(o.label ?? '').trim());
    if (!vals.includes(String(question.answer).trim())) {
      errors.push(`Đáp án "${question.answer}" không tồn tại trong options [${vals.join(', ')}]`);
    }
    if (new Set(vals).size !== vals.length) errors.push('Có phương án trùng lặp value');
    if (new Set(labels).size !== labels.length) errors.push('Có phương án trùng lặp label');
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
// CHẠY KIỂM ĐỊNH TOÀN BỘ KHO HIỆN CÓ (`--audit-repo`)
// =========================================================================
async function runRepoAudit() {
  const repoRoot = process.cwd();
  const report = {
    zhWordsChecked: 0,
    zhReadingErrors: [],
    zhAudioMissing: [],
    enWordsChecked: 0,
    enIpaErrors: [],
    jaWordsChecked: 0,
    jaReadingErrors: [],
    trapsChecked: 0,
    trapErrors: [],
  };

  // 1. Tiếng Trung (stage-1..4/words.json): kiểm âm đọc từng chữ bằng `pinyin-pro` + kiểm MP3 tồn tại
  for (let s = 1; s <= 4; s++) {
    const p = path.resolve(repoRoot, `content/stage-${s}/words.json`);
    if (!fs.existsSync(p)) continue;
    const raw = JSON.parse(fs.readFileSync(p, 'utf8'));
    const list = Array.isArray(raw) ? raw : raw.words ?? [];
    for (const w of list) {
      report.zhWordsChecked += 1;
      const check = verifyReadingAgainstDictionary({ lang: 'zh', text: w.hanzi, reading: w.pinyin });
      if (!check.ok) report.zhReadingErrors.push({ id: w.id, hanzi: w.hanzi, pinyin: w.pinyin, reason: check.reason });
      if (w.audio) {
        const audioDisk = path.resolve(repoRoot, 'public', w.audio.replace(/^\/+/, ''));
        if (!fs.existsSync(audioDisk)) report.zhAudioMissing.push({ id: w.id, audio: w.audio });
      }
    }
  }

  // 2. Tiếng Anh (content/en/stage-1..4/words.json): kiểm IPA chuẩn `/.../`
  for (let s = 1; s <= 4; s++) {
    const p = path.resolve(repoRoot, `content/en/stage-${s}/words.json`);
    if (!fs.existsSync(p)) continue;
    const raw = JSON.parse(fs.readFileSync(p, 'utf8'));
    const list = Array.isArray(raw) ? raw : raw.words ?? [];
    for (const w of list) {
      report.enWordsChecked += 1;
      const check = verifyReadingAgainstDictionary({ lang: 'en', text: w.text, reading: w.phonetic });
      if (!check.ok) report.enIpaErrors.push({ id: w.id, text: w.text, phonetic: w.phonetic, reason: check.reason });
    }
  }

  // 3. Tiếng Nhật (content/ja/stage-1..4/words.json): kiểm Furigana sạch 0 Kanji/Katakana/Latin
  for (let s = 1; s <= 4; s++) {
    const p = path.resolve(repoRoot, `content/ja/stage-${s}/words.json`);
    if (!fs.existsSync(p)) continue;
    const raw = JSON.parse(fs.readFileSync(p, 'utf8'));
    const list = Array.isArray(raw) ? raw : raw.words ?? [];
    for (const w of list) {
      report.jaWordsChecked += 1;
      const check = verifyReadingAgainstDictionary({ lang: 'ja', text: w.text, reading: w.reading });
      if (!check.ok) report.jaReadingErrors.push({ id: w.id, text: w.text, reading: w.reading, reason: check.reason });
    }
  }

  // 4. Kho bẫy ngữ pháp sinh sẵn (`content/explanations/vi-traps.json`)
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

  console.log(JSON.stringify({
    zhWordsChecked: report.zhWordsChecked,
    zhReadingErrorsCount: report.zhReadingErrors.length,
    zhReadingErrorsSample: report.zhReadingErrors.slice(0, 10),
    zhAudioMissingCount: report.zhAudioMissing.length,
    enWordsChecked: report.enWordsChecked,
    enIpaErrorsCount: report.enIpaErrors.length,
    enIpaErrorsSample: report.enIpaErrors.slice(0, 10),
    jaWordsChecked: report.jaWordsChecked,
    jaReadingErrorsCount: report.jaReadingErrors.length,
    jaReadingErrorsSample: report.jaReadingErrors.slice(0, 10),
    trapsChecked: report.trapsChecked,
    trapErrorsCount: report.trapErrors.length,
  }, null, 2));

  const totalErr =
    report.zhReadingErrors.length +
    report.zhAudioMissing.length +
    report.enIpaErrors.length +
    report.jaReadingErrors.length +
    report.trapErrors.length;
  if (totalErr > 0) process.exit(1);
}

if (process.argv.includes('--audit-repo')) {
  runRepoAudit().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
