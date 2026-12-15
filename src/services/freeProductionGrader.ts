/**
 * Bộ Chấm Bài Tự Tạo Câu 2 Tầng (Free Production Grader — YL-132 / YL-153, SPEC-VONG-HOC mục 2):
 * - Tầng 1 (bắt buộc, 0 đồng, offline 100%, < 2ms):
 *   1) Tường lửa `aiGuardrail.ts` (`inspectTutorMessage`) chặn > 180 ký tự, prompt injection, đường dẫn file.
 *   2) Kiểm độ dài tối thiểu theo ngôn ngữ (ZH >= 5 chữ Hán, EN >= 5 từ, JA >= 6 ký tự kana/kanji).
 *   3) Kiểm chứa từ đích (hỗ trợ Giản/Phồn thể cho ZH) và mẫu ngữ pháp (`grammarMustMatchRe`) nếu có.
 *   4) Chống sao chép nguyên văn câu ví dụ (`similarity >= 0.85` bằng Levenshtein chuẩn hoá -> `copied-example`).
 *   5) Tái sử dụng `diffHanziByChar` (YL-033) cho ZH khi có câu sửa chuẩn & chuẩn hoá mềm EN/JA (YL-034).
 * - Tầng 2 (tuỳ chọn khi online & được phép):
 *   - KHOÁ TẮT TUYỆT ĐỐI với mọi hồ sơ trẻ em (`isChildAgeBand === true`: 4-6 / 7-11 / 12+) cho tới khi DT2-012 đóng.
 *   - Nếu offline hoặc AI lỗi/hết quota -> hạ cấp êm về kết quả Tầng 1 (`layerUsed: 'local-rules'`), không bao giờ chặn kẹt người học.
 */

import { isChildAgeBand, resolveEffectiveAgeBand, type AgeBand } from './ageBandPolicy';
import { inspectTutorMessage, sanitizeAiOutput } from './aiGuardrail';
import type { ActiveLanguage } from './db';
import {
  diffHanziByChar,
  levenshtein,
  normalizeSoftText,
  type HanziCharDiffResult,
} from './translationGrader';
import { toSimplifiedHanzi } from '../utils/hanziScript';

export const COPY_SIMILARITY_REJECT_THRESHOLD = 0.85;

export interface FreeProductionPrompt {
  id: string;
  lang: ActiveLanguage;
  targetWord: string;
  targetPinyinOrReading?: string;
  /** Các dạng biến thể/chia hợp lệ của từ đích (vd động từ EN quá khứ/chia ngôi hoặc thể chia JA). */
  acceptedTargetVariants?: string[];
  grammarId?: string;
  /** Regex mẫu cấu trúc tối thiểu, vd '把.{1,12}[完到好掉走来去给在成]'. */
  grammarMustMatchRe?: string;
  /** Mọi câu ví dụ của từ/ngữ pháp đó để chặn sao chép nguyên văn (>= 85% giống). */
  forbiddenExampleSentences: string[];
  /** ZH >= 5 chữ Hán; EN >= 5 từ; JA >= 6 ký tự kana/kanji. */
  minCharsOrWords: number;
  promptVi: string;
}

export type FreeProductionReason =
  | 'guardrail-blocked'
  | 'too-short'
  | 'repetitive-spam'
  | 'missing-target-word'
  | 'missing-grammar-pattern'
  | 'copied-example'
  | 'char-typo'
  | 'grammar-invalid';

export interface FreeProductionAiVerdict {
  grammatical: boolean;
  natural: boolean;
  wrongSpan: string;
  hintVi: string;
  corrected: string;
}

export interface FreeProductionGradeResult {
  ok: boolean;
  layerUsed: 'local-rules' | 'local-plus-ai';
  reasons: FreeProductionReason[];
  /** Diff từng chữ sai (tái sử dụng `diffHanziByChar` từ YL-033 cho ZH). */
  charDiff?: HanziCharDiffResult;
  /** Gợi mở sửa 1 câu ngắn không thuật ngữ (theo luật prompt-first YL-005). */
  hintVi: string;
  suggestedCorrection?: string;
  /** Độ tương đồng cao nhất với câu ví dụ cấm (0..1). */
  maxExampleSimilarity?: number;
}

/** Schema JSON cứng bắt buộc cho Tầng 2 AI xác nhận ngữ nghĩa (SPEC-VONG-HOC mục 2.1). */
export const FREE_PRODUCTION_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    grammatical: { type: 'BOOLEAN' },
    natural: { type: 'BOOLEAN' },
    wrongSpan: { type: 'STRING' },
    hintVi: { type: 'STRING' },
    corrected: { type: 'STRING' },
  },
  required: ['grammatical', 'natural', 'wrongSpan', 'hintVi', 'corrected'],
} as const;

function normalizeForComparison(raw: string, lang: ActiveLanguage): string {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return '';
  if (lang === 'zh') {
    return toSimplifiedHanzi(trimmed)
      .replace(/[，。！？、,.!?“”"'：:；;（）()\[\]\s]/g, '')
      .trim();
  }
  if (lang === 'ja') {
    return trimmed
      .replace(/[。、！？「」『』・（）().,!?\s]/g, '')
      .trim();
  }
  return normalizeSoftText(trimmed)
    .toLowerCase()
    .replace(/[.,!?;:"“”()[\]]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripPinyinTonesToAscii(raw: string): string {
  // Đổi mọi dạng ü (ü, ǖ, ǘ, ǚ, ǜ hoặc u + dấu chấm đôi tổ hợp) sang 'v' TRƯỚC khi bỏ dấu NFD
  // Đồng thời bỏ số thanh điệu 1-5 gắn sau âm tiết (vd "ni3 hao3" -> "ni hao", "nv3 er2" -> "nv er")
  return raw
    .replace(/[üǖǘǚǜ]/gi, 'v')
    .normalize('NFD')
    .replace(/u\u0308/gi, 'v')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/([a-zv]+)[1-5](?![a-z0-9])/g, '$1 ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isZhPinyinModeInput(raw: string, prompt: FreeProductionPrompt): boolean {
  if (prompt.lang !== 'zh') return false;
  if (/[\u4e00-\u9fff]/.test(raw)) return false;
  return Boolean(prompt.targetPinyinOrReading && /[a-z]/i.test(raw));
}

function countPinyinSyllables(ascii: string): number {
  if (!ascii) return 0;
  const tokens = ascii.split(/\s+/).filter(Boolean);
  let count = 0;
  for (const tok of tokens) {
    const sylMatches = tok.match(/[bpmfdtnlgkhjqxrzcsyw]{0,2}[aeiouüv]+(?:ng|n|r)?/gi);
    count += Math.max(1, sylMatches ? sylMatches.length : 1);
  }
  return count;
}

function countMeaningfulUnits(raw: string, lang: ActiveLanguage, allowZhPinyin = false): number {
  if (lang === 'zh') {
    const simp = toSimplifiedHanzi(raw);
    const hanzi = simp.match(/[\u4e00-\u9fff]/g);
    const hanziCount = hanzi ? hanzi.length : 0;
    // Cho phép pha trộn thẻ chữ Hán đã bấm + Pinyin gõ thêm (vd "你好 wo hen gao xing")
    const nonHanzi = simp.replace(/[\u4e00-\u9fff]+/g, ' ');
    const asciiRest = stripPinyinTonesToAscii(nonHanzi);
    const pinyinCount = asciiRest && (allowZhPinyin || hanziCount > 0) ? countPinyinSyllables(asciiRest) : 0;
    return hanziCount + pinyinCount;
  }
  if (lang === 'ja') {
    const jpChars = raw.match(/[\u3040-\u30ff\u4e00-\u9fff]/g);
    return jpChars ? jpChars.length : 0;
  }
  const words = normalizeSoftText(raw)
    .split(/\s+/)
    .filter((w) => /[a-z0-9]/i.test(w));
  return words.length;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsTargetWord(raw: string, prompt: FreeProductionPrompt): boolean {
  const candidates = [prompt.targetWord, ...(prompt.acceptedTargetVariants ?? [])]
    .map((c) => String(c ?? '').trim())
    .filter(Boolean);
  if (candidates.length === 0) return true;

  if (prompt.lang === 'zh') {
    const normUser = normalizeForComparison(raw, 'zh');
    const hanziHit = candidates.some((c) => {
      const normCand = normalizeForComparison(c, 'zh');
      return normCand.length > 0 && normUser.includes(normCand);
    });
    if (hanziHit) return true;
    // Cho phép người học chưa cài bộ gõ tiếng Trung gõ bằng Pinyin (hỗ trợ cả dấu số ni3 hao3, v/u cho ü, và từ 1 chữ cái như è)
    if (prompt.targetPinyinOrReading && /[a-z]/i.test(raw)) {
      const userAscii = stripPinyinTonesToAscii(raw);
      const targetAscii = stripPinyinTonesToAscii(prompt.targetPinyinOrReading);
      const userVariants = [userAscii, userAscii.replace(/v/g, 'u')];
      const targetVariants = [targetAscii, targetAscii.replace(/v/g, 'u')];
      for (const tv of targetVariants) {
        if (!tv) continue;
        const tvCompact = tv.replace(/\s+/g, '');
        if (tvCompact.length <= 2) {
          // Từ ngắn 1-2 chữ cái (vd è, ài, bù): khớp theo ranh giới từ để tránh trùng nhầm "ai" trong "cai"
          const re = new RegExp(`(^|\\s)${escapeRegExp(tv)}(\\s|$)`, 'i');
          if (userVariants.some((uv) => re.test(uv))) return true;
        } else {
          if (userVariants.some((uv) => uv.replace(/\s+/g, '').includes(tvCompact))) return true;
        }
      }
    }
    return false;
  }
  if (prompt.lang === 'ja') {
    const normUser = normalizeForComparison(raw, 'ja');
    return candidates.some((c) => {
      // Bỏ dấu 〜/~ chỉ vị trí nối trong mẫu ngữ pháp Nhật (vd 〜てみる -> てみる)
      const cleaned = c.replace(/[〜~]/g, '');
      const normCand = normalizeForComparison(cleaned, 'ja');
      return normCand.length > 0 && normUser.includes(normCand);
    });
  }
  const normUser = normalizeForComparison(raw, 'en');
  return candidates.some((c) => {
    const normCand = normalizeForComparison(c, 'en');
    if (!normCand) return false;
    const re = new RegExp(`(^|\\s)${escapeRegExp(normCand)}(\\s|$)`, 'i');
    return re.test(normUser);
  });
}

/** Tính độ tương đồng chuẩn hoá [0..1] giữa câu người học và câu ví dụ để chặn sao chép nguyên văn. */
export function computeNormalizedSimilarity(userText: string, exampleText: string, lang: ActiveLanguage): number {
  const a = normalizeForComparison(userText, lang);
  const b = normalizeForComparison(exampleText, lang);
  if (!a || !b) return 0;
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 0;
  const dist = levenshtein(a, b);
  return Math.max(0, Math.min(1, 1 - dist / maxLen));
}

function defaultMinUnits(lang: ActiveLanguage): number {
  if (lang === 'zh') return 5;
  if (lang === 'en') return 5;
  return 6;
}

/**
 * Tầng 1 — Kiểm cục bộ bắt buộc (0 đồng, offline 100%, < 2ms):
 * Kiểm tường lửa, độ dài, từ đích, mẫu ngữ pháp và chống sao chép câu ví dụ.
 */
export function gradeFreeProductionLocal(
  userInput: string,
  prompt: FreeProductionPrompt,
): FreeProductionGradeResult {
  const raw = String(userInput ?? '').trim();

  // 1) Tường lửa aiGuardrail.ts
  const guard = inspectTutorMessage(raw);
  if (!guard.allowed) {
    return {
      ok: false,
      layerUsed: 'local-rules',
      reasons: ['guardrail-blocked'],
      hintVi: guard.messageVi ?? 'Nội dung không hợp lệ — hãy viết một câu luyện tập ngắn gọn, tự nhiên nhé!',
    };
  }

  const reasons: FreeProductionReason[] = [];
  const zhPinyinMode = isZhPinyinModeInput(raw, prompt);
  const minUnits = Math.max(1, prompt.minCharsOrWords || defaultMinUnits(prompt.lang));
  const unitCount = countMeaningfulUnits(raw, prompt.lang, zhPinyinMode);
  if (unitCount < minUnits) {
    reasons.push('too-short');
  }

  // Cụm J (55) + B4 + YB-P0-LEARN-03: Chống spam lặp & chuỗi vô nghĩa cho cả 3 ngôn ngữ (ZH / EN / JA)
  if (prompt.lang === 'en' || zhPinyinMode) {
    const words = stripPinyinTonesToAscii(raw)
      .split(/\s+/)
      .filter((w) => /[a-z0-9]/i.test(w));
    const uniqueWords = new Set(words);
    if (words.length >= 3 && uniqueWords.size < Math.min(3, minUnits)) {
      reasons.push('repetitive-spam');
    }
    if (prompt.lang === 'en') {
      const enLower = raw.toLowerCase();
      const targetLower = prompt.targetWord.toLowerCase().trim();
      const restEn = targetLower ? enLower.replace(new RegExp(escapeRegExp(targetLower), 'gi'), ' ') : enLower;
      const enGibberishRe = /(?:asdf|qwer|zxcv|hjkl|yuio|abcd|1234)|[bcdfghjklmnpqrstvwxyz]{5,}/i;
      const enAnchorRe =
        /\b(i|you|he|she|it|we|they|my|your|his|her|our|their|me|him|us|them|this|that|these|those|am|is|are|was|were|be|been|have|has|had|do|does|did|can|could|will|would|should|may|must|like|love|want|need|go|goes|went|come|eat|drink|see|watch|read|write|speak|study|learn|work|live|play|buy|take|make|give|know|think|feel|use|get|meet|visit|stay|a|an|the|in|on|at|to|for|with|from|of|about|and|but|or|because|so|if|when|very|really|always|often|today|tomorrow|yesterday|now|here|there|not|no|yes|please|thank|sorry|hello|good|nice|happy)\b/i;
      const enWordsNoTarget = restEn.split(/[^a-z']+/).filter((w) => w.length >= 2);
      const gibberishWordCount = enWordsNoTarget.filter((w) => !/[aeiouy]/i.test(w) || enGibberishRe.test(w)).length;
      if (enGibberishRe.test(enLower) || (enWordsNoTarget.length >= 2 && gibberishWordCount >= Math.ceil(enWordsNoTarget.length / 2))) {
        reasons.push('repetitive-spam');
      } else if (!enAnchorRe.test(restEn)) {
        reasons.push('grammar-invalid');
      }
    }
  } else {
    const normStr = normalizeForComparison(raw, prompt.lang);
    const chars = Array.from(normStr);
    const uniqueChars = new Set(chars);
    if (chars.length >= 4 && uniqueChars.size < 3) {
      reasons.push('repetitive-spam');
    }
    if (prompt.lang === 'zh') {
      const zhTargetNorm = normalizeForComparison(prompt.targetWord, 'zh');
      const restZh = zhTargetNorm ? normStr.replace(zhTargetNorm, '') : normStr;
      const zhMashRe = /(?:asdf|qwer|zxcv|hjkl|abcd)|[bcdfghjklmnpqrstvwxyz]{5,}|[0-9]{4,}|(.{1,2})\1{2,}/iu;
      const zhAnchorRe =
        /(我|你|您|他|她|它|们|这|那|谁|什|么|哪|几|多|少|是|有|在|的|了|吗|呢|吧|啊|不|没|很|太|真|也|都|还|就|再|和|跟|给|对|从|到|把|被|让|比|为|去|来|回|出|进|上|下|吃|喝|看|听|说|读|写|学|做|想|要|能|会|可|以|喜|欢|爱|知|道|认|识|买|卖|用|开|关|坐|走|住|找|问|叫|请|谢|好|大|小|新|老|高|快|慢|忙|累|冷|热|今|明|昨|现|早|晚|时|候|天|年|月|日|家|人|爸|妈|哥|姐|弟|妹|老|师|学|生|朋|友|同|事|中|国|越|南|北|京|工|作|饭|水|茶|钱|书|车|路|店|院|校)/u;
      const zhPinyinAnchorRe =
        /\b(wo|ni|nin|ta|men|shi|you|zai|de|le|ma|ne|ba|bu|mei|hen|ye|dou|he|qu|lai|chi|he|kan|ting|shuo|xue|zuo|xiang|yao|neng|hui|hao|gao|xing|jiao|qing|xie|xi|huan|ai|jin|tian|ming|zuo|peng|you|lao|shi)[1-5]?\b/i;
      if (zhMashRe.test(raw) || zhMashRe.test(normStr)) {
        reasons.push('repetitive-spam');
      } else if (restZh.length > 0 && !zhAnchorRe.test(restZh) && !zhPinyinAnchorRe.test(stripPinyinTonesToAscii(raw))) {
        reasons.push('grammar-invalid');
      }
    }
    if (prompt.lang === 'ja') {
      // B4 + GỐC 4: Chặn chuỗi gõ bừa theo hàng bảng chữ cái / lặp vô nghĩa / ký tự Latin-số rác / thiếu cấu trúc câu ngoài từ đích
      const jaNonsenseRe =
        /あいうえ|かきくけ|さしすせ|たちつて|なにぬね|はひふへ|まみむめ|らりるれ|アイウエ|カキクケ|サシスセ|タチツテ|(.{1,2})\1{2,}|[a-z]{4,}|[0-9]{4,}/iu;
      const targetNorm = normalizeForComparison(prompt.targetWord, 'ja');
      const restWithoutTarget = targetNorm ? normStr.replace(targetNorm, '') : normStr;
      // Phần câu xung quanh từ đích phải có ngữ cảnh tiếng Nhật thật (trợ từ / đuôi lịch sự / động từ / đại từ), không thể chỉ là chuỗi kana vô nghĩa
      const hasJaContextGrammar =
        /(です|ます|ました|ません|でした|ください|たい|ている|てい|ない|ある|いる|する|した|だ[。！]?$|ましょう|ですよ|ですね|ですか|[はがをにでへとものかよね])/.test(
          restWithoutTarget,
        );
      // Chặn chuỗi toàn hiragana dài >= 7 ký tự liên tiếp không có Kanji/trợ từ/đuôi câu rõ ràng (kiểu gõ bừa "てすとほげふが")
      const looksLikeRandomKanaMash =
        restWithoutTarget.length >= 6 &&
        !/[\u4E00-\u9FFF]/.test(restWithoutTarget) &&
        !/(です|ます|ました|ません|でした|ください|ありがとう|おはよう|こんにちは|こんばんは|すみません|よろしく|はじめまして|わたし|あなた|これ|それ|あれ|ここ|そこ|どこ|いつ|なに|なん|すき|いい|おいし|たべ|のみ|いき|きま|みま)/.test(
          restWithoutTarget,
        );
      if (jaNonsenseRe.test(normStr) || looksLikeRandomKanaMash) {
        reasons.push('repetitive-spam');
      } else if (!hasJaContextGrammar) {
        reasons.push('grammar-invalid');
      }
    }
  }

  if (!containsTargetWord(raw, prompt)) {
    reasons.push('missing-target-word');
  }

  // Cụm J (55): Nếu đề bài yêu cầu động từ "To Be" mà chưa có regex riêng, tự kiểm bắt buộc (am/is/are/was/were/'m/'s/'re)
  const inferredGrammarRe =
    prompt.grammarMustMatchRe ||
    (prompt.lang === 'en' && /\bto\s*be\b/i.test(`${prompt.promptVi} ${prompt.grammarId ?? ''}`)
      ? "\\b(am|is|are|was|were)\\b|'m\\b|'s\\b|'re\\b"
      : undefined);

  if (inferredGrammarRe && !zhPinyinMode) {
    try {
      const re = new RegExp(inferredGrammarRe, prompt.lang === 'en' ? 'iu' : 'u');
      const targetText = prompt.lang === 'zh' ? toSimplifiedHanzi(raw) : raw;
      if (!re.test(targetText)) {
        reasons.push('missing-grammar-pattern');
      }
    } catch {
      // Không để regex cấu hình lỗi làm sập luồng chấm
    }
  }

  // 4) Chống sao chép nguyên văn câu ví dụ (similarity >= 0.85)
  let maxExampleSimilarity = 0;
  for (const ex of prompt.forbiddenExampleSentences ?? []) {
    const sim = computeNormalizedSimilarity(raw, ex, prompt.lang);
    if (sim > maxExampleSimilarity) {
      maxExampleSimilarity = sim;
    }
  }
  if (maxExampleSimilarity >= COPY_SIMILARITY_REJECT_THRESHOLD) {
    reasons.push('copied-example');
  }

  if (reasons.length > 0) {
    let hintVi = 'Hãy chỉnh lại câu của bạn và thử gửi lại nhé!';
    if (reasons.includes('copied-example')) {
      hintVi = 'Câu này gần giống hệt câu mẫu — hãy đổi chủ ngữ hoặc hoàn cảnh thành câu của riêng bạn nhé!';
    } else if (reasons.includes('repetitive-spam')) {
      hintVi = 'Bạn đang lặp lại cùng một từ nhiều lần — hãy viết thành một câu hoàn chỉnh có chủ ngữ và ý nghĩa rõ ràng nhé!';
    } else if (reasons.includes('missing-target-word')) {
      hintVi = `Câu của bạn chưa dùng từ đích "${prompt.targetWord}" — hãy đưa từ này vào một câu hoàn chỉnh nhé!`;
    } else if (reasons.includes('missing-grammar-pattern')) {
      hintVi = `Câu chưa đúng khung cấu trúc cần luyện — hãy kiểm tra lại trật tự thành phần sau "${prompt.targetWord}" nhé!`;
    } else if (reasons.includes('grammar-invalid')) {
      hintVi =
        prompt.lang === 'ja'
          ? 'Câu cần có cấu trúc ngữ pháp rõ ràng (vd trợ từ は/が/を/に/で hoặc đuôi câu lịch sự です/ます) — không ghép chuỗi ký tự rời rạc nhé!'
          : prompt.lang === 'en'
            ? 'Câu tiếng Anh cần có chủ ngữ và động từ/ngữ cảnh rõ ràng (vd I/You/We + am/is/like/have...) — không ghép từ rời rạc vô nghĩa nhé!'
            : 'Câu tiếng Trung cần có chủ ngữ, động từ hoặc trợ từ rõ ràng (vd 我/你/他 + 是/有/在/喜欢/的/了...) — không ghép chữ rời rạc nhé!';
    } else if (reasons.includes('too-short')) {
      const unitLabel = prompt.lang === 'en' ? 'từ' : prompt.lang === 'zh' ? (zhPinyinMode ? 'âm tiết Pinyin' : 'chữ Hán') : 'ký tự tiếng Nhật';
      hintVi = `Câu còn hơi ngắn (${unitCount}/${minUnits} ${unitLabel}) — hãy viết thêm bối cảnh hoặc chủ ngữ để thành câu trọn vẹn nhé!`;
    }
    return {
      ok: false,
      layerUsed: 'local-rules',
      reasons,
      hintVi,
      maxExampleSimilarity: Number(maxExampleSimilarity.toFixed(3)),
    };
  }

  return {
    ok: true,
    layerUsed: 'local-rules',
    reasons: [],
    hintVi: zhPinyinMode
      ? 'Tuyệt vời! Bạn đã tự đặt được câu hoàn chỉnh bằng Pinyin — khi tiện có thể bấm các thẻ chữ đã học ở trên để làm quen mặt chữ Hán nhé!'
      : 'Tuyệt vời! Bạn đã tự đặt được câu hoàn chỉnh có dùng đúng từ đích theo cách riêng của mình.',
    maxExampleSimilarity: Number(maxExampleSimilarity.toFixed(3)),
  };
}

export interface GradeFreeProductionOptions {
  /** Band tuổi của hồ sơ — mọi hồ sơ trẻ em (`isChildAgeBand === true`) KHOÁ TẮT Tầng 2 AI (DT2-012). */
  ageBand?: AgeBand;
  /** Trạng thái kết nối mạng (mặc định đọc `navigator.onLine` nếu có). */
  online?: boolean;
  /** Bộ xác nhận ngữ nghĩa Tầng 2 (tiêm từ service AI hoặc mock trong test). */
  aiVerifier?: (userInput: string, prompt: FreeProductionPrompt) => Promise<FreeProductionAiVerdict | null>;
}

/**
 * Chấm bài tự tạo câu đủ 2 tầng (YL-132 / YL-153):
 * - Luôn chạy Tầng 1 cục bộ trước.
 * - Chỉ gọi Tầng 2 AI khi: Tầng 1 đạt + có `aiVerifier` + đang online + hồ sơ KHÔNG phải trẻ em.
 * - Lỗi mạng/quota ở Tầng 2 tự động hạ cấp êm về kết quả Tầng 1 (`local-rules`).
 */
export async function gradeFreeProduction(
  userInput: string,
  prompt: FreeProductionPrompt,
  opts?: GradeFreeProductionOptions,
): Promise<FreeProductionGradeResult> {
  const localRes = gradeFreeProductionLocal(userInput, prompt);
  if (!localRes.ok) {
    return localRes;
  }

  const effectiveBand = resolveEffectiveAgeBand(opts?.ageBand ? { ageBand: opts.ageBand } : null);
  const isOnline =
    typeof opts?.online === 'boolean'
      ? opts.online
      : typeof navigator === 'undefined'
        ? true
        : navigator.onLine !== false;

  // Luật bất biến riêng tư trẻ em (SPEC-VONG-HOC / DT2-012): khoá tắt AI live với mọi hồ sơ trẻ em
  if (!opts?.aiVerifier || !isOnline || isChildAgeBand(effectiveBand)) {
    return localRes;
  }

  try {
    const verdict = await opts.aiVerifier(userInput, prompt);
    if (!verdict || typeof verdict.grammatical !== 'boolean') {
      return localRes;
    }

    const safeHint = sanitizeAiOutput(verdict.hintVi || '', 160);
    const safeCorrected = sanitizeAiOutput(verdict.corrected || '', 180);

    if (!verdict.grammatical) {
      const charDiff =
        prompt.lang === 'zh' && safeCorrected
          ? diffHanziByChar(userInput, safeCorrected)
          : undefined;
      const reasons: FreeProductionReason[] = ['grammar-invalid'];
      if (charDiff && (charDiff.wrongCount > 0 || charDiff.missingCount > 0)) {
        reasons.push('char-typo');
      }
      return {
        ok: false,
        layerUsed: 'local-plus-ai',
        reasons,
        charDiff,
        hintVi:
          safeHint ||
          charDiff?.feedbackVi ||
          'Câu đã có từ đích nhưng cấu trúc ngữ pháp chưa tự nhiên — hãy xem gợi ý và sửa lại nhé!',
        suggestedCorrection: safeCorrected || undefined,
        maxExampleSimilarity: localRes.maxExampleSimilarity,
      };
    }

    return {
      ok: true,
      layerUsed: 'local-plus-ai',
      reasons: [],
      hintVi: safeHint || 'Câu của bạn đúng ngữ pháp và dùng từ đích rất tự nhiên!',
      suggestedCorrection: !verdict.natural && safeCorrected ? safeCorrected : undefined,
      maxExampleSimilarity: localRes.maxExampleSimilarity,
    };
  } catch {
    // Hạ cấp êm về kết quả Tầng 1 khi offline / lỗi mạng / hết quota — không chặn kẹt người học
    return localRes;
  }
}
