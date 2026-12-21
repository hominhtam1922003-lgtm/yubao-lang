/**
 * Màn Hình Học Tương Tác Trọn Bộ Bậc 1–10 (`BandLessonScreen.ts` — Route `#/band-lesson/:band/:unit`):
 * - Chạy thật trên kho 6.331 từ đã niêm phong (Bậc 1 → Bậc 10), mỗi bài đúng 5 từ khớp 1:1 giữa phần Làm quen & Luyện tập.
 * - Bước 1: Làm quen 5 từ (phát âm chuẩn 1.0× / chậm 0.75×, Pinyin, Hán-Việt, ví dụ, Huấn luyện khẩu hình âm khó).
 * - Bước 2: 10 câu luyện tập 2 tầng (Tầng 1: Nhận diện & Nghĩa · Tầng 2: Điền ngữ cảnh / Đọc không Pinyin từ Bậc 3+).
 * - Bước 3: Lưu trọn 5 từ vào FSRS (`addCardToSrs`), cộng XP & cập nhật ngay Shared Mastery Graph.
 */
import { renderAppShell } from '../components/AppShell';
import { audioService } from '../services/audioPlayer';
import {
  preloadLangAudioManifest,
  resolvePackagedAudioPath,
  speakChineseTts,
  stopLangSpeech,
} from '../services/langSpeech';
import { addCardToSrs, ensureProgress, ensureSettings, recordStudyActivity } from '../services/srsEngine';
import {
  buildTaughtLexicon,
  selectOrComposeCurriculumSentence,
  validateSentenceAgainstTaught,
} from '../services/sentenceCurriculumGate';
import { buildMorphemeBreakdown } from '../services/staircaseCurriculumCompiler';
import {
  buildEnrichedSingleCharLookup,
  getBandMicroUnit,
  getCumulativeTaughtBandContext,
  loadTenBandDictionaryChars,
  loadTenBandDictionaryWords,
  markBandUnitCompleted,
  pickZeroLeakBandExample,
  type BandDictWord,
} from '../services/tenBandCurriculumEngine';
import { renderArticulationCoachHtml } from '../services/zhArticulationCoach';
import { formatHanziForDisplay } from '../utils/hanziScript';
import { escapeHtml } from '../utils/html';
import { colorizeTonePinyin } from '../utils/pinyinLookup';
import { shuffleWithSeed } from '../utils/shuffle';

interface BandQuestion {
  kind: 'hanzi-to-vi' | 'vi-to-hanzi' | 'cloze';
  word: BandDictWord;
  promptMain: string;
  promptSub?: string;
  options: string[];
  correctAnswer: string;
  explainVi: string;
}

export function formatConciseOptionGloss(raw: string, maxLen = 60): string {
  const s = String(raw ?? '').trim();
  if (s.length <= maxLen) return s;
  const parts = s.split(/[;]/).map((p) => p.trim()).filter(Boolean);
  let acc = '';
  for (const p of parts) {
    if (!acc) acc = p;
    else if (acc.length + 2 + p.length <= maxLen) acc = `${acc}; ${p}`;
    else break;
  }
  if (acc.length > maxLen) {
    return `${acc.slice(0, maxLen - 1).trimEnd()}…`;
  }
  return acc;
}

export function buildBandQuestions(
  unitWords: BandDictWord[],
  taughtWords: BandDictWord[],
  taughtChars: ReadonlySet<string>,
): BandQuestion[] {
  const qs: BandQuestion[] = [];
  const charLenOf = (h: string): number => (h.match(/[\u4e00-\u9fff]/g) ?? []).length || h.trim().length;
  const maxUnitCharLen = unitWords.length > 0 ? Math.max(...unitWords.map((w) => charLenOf(w.h))) : 4;
  const isSingleCharUnit = unitWords.length > 0 && maxUnitCharLen <= 1;

  // Chỉ lấy đáp án nhiễu từ đúng tập ĐÃ DẠY (`unitWords` + các bài trước trong `taughtWords`) — tuyệt đối 0 từ tương lai!
  // Trong bài chữ đơn 1 chữ, ưu tiên tuyệt đối nhiễu cùng tầng 1 chữ để không rò từ 2-3 chữ từ Bậc trước.
  const recentTaught = taughtWords.slice(-80).reverse();
  const sameTierRecent = isSingleCharUnit ? recentTaught.filter((w) => charLenOf(w.h) <= 1) : recentTaught;
  const pickDistractors = (exclude: BandDictWord, field: 'v' | 'h'): string[] => {
    const out: string[] = [];
    const seen = new Set<string>([exclude[field].trim()]);
    const candidates = [...unitWords, ...sameTierRecent, ...recentTaught];
    for (const c of candidates) {
      const val = c[field].trim();
      if (!val || seen.has(val)) continue;
      seen.add(val);
      out.push(val);
      if (out.length >= 3) break;
    }
    return out;
  };

  // Vòng 1: Hán tự (+ âm thanh) -> Nghĩa tiếng Việt (khớp 1:1 5 từ vừa giới thiệu)
  for (let i = 0; i < unitWords.length; i++) {
    const w = unitWords[i];
    const seed = 1009 + i * 97 + w.h.charCodeAt(0) * 31 + (w.h.charCodeAt(1) || 7) * 17;
    const opts = shuffleWithSeed([w.v.trim(), ...pickDistractors(w, 'v')], seed);
    qs.push({
      kind: 'hanzi-to-vi',
      word: w,
      promptMain: w.h,
      promptSub: w.hv ? `Âm Hán–Việt: ${w.hv}` : undefined,
      options: opts,
      correctAnswer: w.v.trim(),
      explainVi: `${w.h} (${w.p}): ${w.v}${w.hv ? ` · Hán–Việt: ${w.hv}` : ''}.`,
    });
  }

  // Vòng 2: Điền chỗ trống 0 chữ lạ — ưu tiên ví dụ gốc sạch (`pickZeroLeakBandExample`),
  // nếu chưa đủ chữ đã học thì gọi bộ ghép câu an toàn `selectOrComposeCurriculumSentence` từ đúng `taughtWords` (tăng câu ngữ cảnh lên >80% mà vẫn 0 chữ lạ!).
  const lexWords = taughtWords.slice(-300).map((tw) => ({
    id: `b-${tw.h}`,
    hanzi: tw.h,
    text: tw.h,
    pinyin: tw.p,
    meaningVi: tw.v,
    pos: tw.pos,
  }));
  const bandLexicon = buildTaughtLexicon({
    lang: 'zh',
    allowedWords: lexWords,
    stage: 1,
    unitOrTopicId: 1,
  });

  for (let i = 0; i < unitWords.length; i++) {
    const w = unitWords[i];
    const seed = 4099 + i * 131 + w.h.charCodeAt(0) * 41 + (w.h.charCodeAt(1) || 11) * 19;
    const opts = shuffleWithSeed([w.h.trim(), ...pickDistractors(w, 'h')], seed);
    // Khóa tháp 1 → 2 → 3+: bài chữ đơn 1 chữ luyện thuần mặt chữ đơn (`vi-to-hanzi`), không nhồi câu ghép nhiều chữ!
    if (isSingleCharUnit) {
      qs.push({
        kind: 'vi-to-hanzi',
        word: w,
        promptMain: w.v,
        promptSub: w.hv ? `Gợi ý Hán–Việt: ${w.hv}` : undefined,
        options: opts,
        correctAnswer: w.h.trim(),
        explainVi: `Đáp án đúng: ${w.h} (${w.p}) = ${w.v}.`,
      });
      continue;
    }
    const matchingEx = pickZeroLeakBandExample(w, taughtChars);
    if (matchingEx) {
      qs.push({
        kind: 'cloze',
        word: w,
        promptMain: matchingEx.h.replace(w.h, '＿＿'),
        promptSub: `Nghĩa câu: ${matchingEx.v}`,
        options: opts,
        correctAnswer: w.h.trim(),
        explainVi: `Câu hoàn chỉnh: ${matchingEx.h} — ${matchingEx.v}`,
      });
    } else {
      const composed = selectOrComposeCurriculumSentence({
        lang: 'zh',
        focusWords: [{ id: `b-${w.h}`, hanzi: w.h, text: w.h, pinyin: w.p, meaningVi: w.v, pos: w.pos }],
        unitTaughtWords: lexWords.slice(-24),
        allowedWords: lexWords,
        lexicon: bandLexicon,
        stage: 1,
        startingLevel: 1,
        seed: 700 + i * 31 + w.h.charCodeAt(0),
      });
      const composedClean =
        composed &&
        composed.target.includes(w.h) &&
        composed.target.replace(/[^\u4e00-\u9fff]/g, '').length > w.h.replace(/[^\u4e00-\u9fff]/g, '').length &&
        validateSentenceAgainstTaught('zh', composed.target, bandLexicon).ok &&
        Array.from(composed.target.replace(/[^\u4e00-\u9fff]/g, '')).every((ch) => taughtChars.has(ch));
      if (composedClean && composed) {
        qs.push({
          kind: 'cloze',
          word: w,
          promptMain: composed.target.replace(w.h, '＿＿'),
          promptSub: `Nghĩa câu: ${composed.vi}`,
          options: opts,
          correctAnswer: w.h.trim(),
          explainVi: `Câu hoàn chỉnh: ${composed.target} — ${composed.vi}`,
        });
      } else {
        qs.push({
          kind: 'vi-to-hanzi',
          word: w,
          promptMain: w.v,
          promptSub: w.hv ? `Gợi ý Hán–Việt: ${w.hv}` : undefined,
          options: opts,
          correctAnswer: w.h.trim(),
          explainVi: `Đáp án đúng: ${w.h} (${w.p}) = ${w.v}.`,
        });
      }
    }
  }
  return qs;
}

export async function renderBandLessonScreen(
  root: HTMLElement,
  bandNum: number,
  unitNum = 1,
): Promise<() => void> {
  const safeBand = Math.max(1, Math.min(10, Math.round(bandNum || 1)));
  const safeUnit = Math.max(1, Math.round(unitNum || 1));

  const [progress, settings, allWords, dictChars] = await Promise.all([
    ensureProgress(),
    ensureSettings(),
    loadTenBandDictionaryWords(),
    loadTenBandDictionaryChars(),
    preloadLangAudioManifest('zh').catch(() => null),
  ]);
  const body = renderAppShell({ root, lang: 'zh', progress, settings });
  const unit = getBandMicroUnit(allWords, safeBand, safeUnit);

  if (!unit || unit.words.length === 0) {
    body.innerHTML = `
      <section class="clay-card" style="padding:24px;max-width:600px;margin:24px auto;text-align:center;">
        <h1 style="margin:0 0 8px;font-size:20px;font-weight:900;color:var(--ac-ink);">Không tải được kho từ vựng Bậc ${safeBand}</h1>
        <p style="margin:0 0 16px;font-size:13.5px;color:var(--ac-muted);">Hãy tải lại trang khi có kết nối để nạp kho từ điển 11.533 từ.</p>
        <a href="#/mastery-path" class="btn btn-comm">← Quay về Lộ trình 10 Bậc</a>
      </section>
    `;
    return () => {};
  }

  const { taughtWords, taughtChars } = getCumulativeTaughtBandContext(allWords, unit.band, unit.unitIndex);
  const singleCharLookup = buildEnrichedSingleCharLookup(allWords, dictChars);
  const taughtSingleSet = new Set<string>();
  for (const tw of taughtWords) {
    if (tw.h.length === 1) taughtSingleSet.add(tw.h);
  }
  const questions = buildBandQuestions(unit.words, taughtWords, taughtChars);
  let phase: 'intro' | 'quiz' | 'done' = 'intro';
  let qIdx = 0;
  let correctCount = 0;
  let pickedAnswer: string | null = null;
  let showPinyin = safeBand < 3; // Bậc 3+ mặc định tắt Pinyin luyện mặt chữ chuẩn phòng thi!
  let savedToSrs = false;

  const playWord = (w: BandDictWord, rate = 1.0) => {
    stopLangSpeech();
    audioService.stop();
    const audioPath = w.a || resolvePackagedAudioPath('zh', w.h);
    if (audioPath) {
      void audioService.playDetailed(audioPath, { rate }).then((res) => {
        if (!res.ok && res.reason !== 'superseded' && res.reason !== 'autoplay-blocked') {
          void speakChineseTts(w.h, rate);
        }
      });
      return;
    }
    void speakChineseTts(w.h, rate);
  };

  const completeUnitAndPersist = async () => {
    if (savedToSrs) return;
    savedToSrs = true;
    markBandUnitCompleted(unit.band, unit.unitIndex);
    for (const w of unit.words) {
      await addCardToSrs({
        itemId: `band-${unit.band}-${w.h}`,
        facet: 'vocab',
        hanzi: w.h,
        pinyin: w.p,
        meaningVi: w.v,
        audio: w.a,
        example: w.ex?.[0] ? { hanzi: w.ex[0].h, pinyin: w.ex[0].p, vi: w.ex[0].v } : undefined,
        tags: ['zh', `band-${unit.band}`],
      }).catch(() => {});
    }
    await recordStudyActivity({
      completedLessonId: `band:${unit.band}:u${unit.unitIndex}`,
      xpEarned: 25 + correctCount * 3,
      source: 'lesson',
      activityKey: `band:${unit.band}:u${unit.unitIndex}`,
    }).catch(() => {});
  };

  const render = () => {
    if (phase === 'intro') {
      body.innerHTML = `
        <div style="max-width:820px;margin:0 auto;">
          <section class="clay-card" style="padding:18px 20px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
            <div>
              <div style="font-size:11.5px;font-weight:800;color:var(--ac-brand-text);text-transform:uppercase;">Lộ Trình 10 Bậc · Khớp 1:1 (${unit.words.length} từ trọng tâm)</div>
              <h1 style="margin:3px 0 0;font-size:21px;font-weight:900;color:var(--ac-ink);">Bậc ${unit.band}/10 · Bài ${unit.unitIndex}/${unit.totalUnits}</h1>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <a href="#/mastery-path" class="btn btn-sm btn-soft">← Lộ trình 10 Bậc</a>
              <button type="button" class="btn btn-sm btn-comm" data-band-start-quiz>Bắt đầu luyện tập (${questions.length} câu) →</button>
            </div>
          </section>

          <div style="display:flex;flex-direction:column;gap:12px;margin-bottom:16px;">
            ${unit.words
              .map(
                (w, idx) => `
              <article class="clay-card" style="padding:16px 18px;">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
                  <div>
                    <div style="display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;">
                      <span class="hanzi" style="font-size:28px;font-weight:900;color:var(--ac-ink);">${escapeHtml(formatHanziForDisplay(w.h))}</span>
                      <span class="pinyin" style="font-size:15px;font-weight:800;">${colorizeTonePinyin(w.p)}</span>
                      ${w.hv ? `<span class="yw-room-pill" style="font-size:11px;padding:2px 8px;">Hán–Việt: ${escapeHtml(w.hv)}</span>` : ''}
                    </div>
                    <div style="font-size:15px;font-weight:800;color:var(--ac-ink);margin-top:4px;">${escapeHtml(w.v)}</div>
                    ${(() => {
                      const chips = buildMorphemeBreakdown(w.h, singleCharLookup, taughtSingleSet, w.mn);
                      if (chips.length < 2) return '';
                      return `<div data-band-morphemes style="margin-top:6px;display:flex;flex-wrap:wrap;gap:6px;">
                        ${chips
                          .map(
                            (c) => `<span style="display:inline-flex;align-items:center;gap:5px;padding:3px 8px;border-radius:8px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);font-size:11.5px;color:var(--ac-ink-2);">
                              <strong class="hanzi" style="font-size:14px;color:var(--ac-ink);">${escapeHtml(formatHanziForDisplay(c.char))}</strong>
                              <span class="pinyin">${colorizeTonePinyin(c.pinyin)}</span>
                              <span>${escapeHtml(c.meaningVi)}</span>
                            </span>`,
                          )
                          .join('')}
                      </div>`;
                    })()}
                    ${(() => {
                      const safeEx = pickZeroLeakBandExample(w, taughtChars);
                      return safeEx
                        ? `<div style="margin-top:6px;padding:8px 10px;border-radius:10px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);font-size:13px;">
                            <div class="hanzi" style="font-weight:700;color:var(--ac-ink);">${escapeHtml(formatHanziForDisplay(safeEx.h))}</div>
                            <div style="font-size:12px;color:var(--ac-muted);margin-top:2px;">${escapeHtml(safeEx.v)}</div>
                          </div>`
                        : '';
                    })()}
                  </div>
                  <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    <button type="button" class="btn btn-sm btn-listen" data-band-play="${idx}|1">Nghe 1.0×</button>
                    <button type="button" class="btn btn-sm btn-soft" data-band-play="${idx}|0.75">Chậm 0.75×</button>
                  </div>
                </div>
                ${renderArticulationCoachHtml(w.h, w.p)}
              </article>
            `,
              )
              .join('')}
          </div>

          <button type="button" class="btn btn-comm" data-band-start-quiz style="width:100%;min-height:46px;font-size:15px;">
            Bắt đầu luyện tập ${unit.words.length} từ vừa học (${questions.length} câu) →
          </button>
        </div>
      `;

      body.querySelectorAll<HTMLButtonElement>('[data-band-play]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const [iStr, rStr] = (btn.dataset.bandPlay || '').split('|');
          const w = unit.words[Number(iStr)];
          if (w) playWord(w, Number(rStr) || 1);
        });
      });
      body.querySelectorAll<HTMLButtonElement>('[data-band-start-quiz]').forEach((btn) => {
        btn.addEventListener('click', () => {
          phase = 'quiz';
          qIdx = 0;
          pickedAnswer = null;
          render();
          if (questions[0]) playWord(questions[0].word, 1);
        });
      });
      return;
    }

    if (phase === 'quiz') {
      const q = questions[qIdx];
      const pct = Math.round(((qIdx + (pickedAnswer ? 1 : 0)) / Math.max(1, questions.length)) * 100);
      const isOk = pickedAnswer === q.correctAnswer;
      body.innerHTML = `
        <div style="max-width:720px;margin:0 auto;">
          <section class="clay-card" style="padding:16px 20px;margin-bottom:14px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
              <span style="font-size:12.5px;font-weight:800;color:var(--ac-brand-text);">Bậc ${unit.band} · Bài ${unit.unitIndex} · Câu ${qIdx + 1}/${questions.length}</span>
              <div style="display:flex;gap:8px;align-items:center;">
                <button type="button" class="btn btn-sm btn-soft" data-band-toggle-py>Pinyin: ${showPinyin ? 'Bật' : 'Tắt'}</button>
                <a href="#/mastery-path" class="btn btn-sm btn-soft">Thoát</a>
              </div>
            </div>
            <div style="height:6px;border-radius:999px;background:var(--ac-bg-soft);overflow:hidden;">
              <div style="height:100%;width:${pct}%;background:var(--ac-brand);border-radius:999px;"></div>
            </div>
          </section>

          <section class="clay-card" style="padding:22px 24px;">
            <div style="font-size:12px;font-weight:800;color:var(--ac-muted);text-transform:uppercase;margin-bottom:8px;">
              ${q.kind === 'hanzi-to-vi' ? 'Chọn nghĩa tiếng Việt đúng' : q.kind === 'cloze' ? 'Điền từ thích hợp vào câu ngữ cảnh' : 'Chọn chữ Hán tương ứng với nghĩa'}
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px;">
              <div>
                <div class="${q.kind === 'vi-to-hanzi' ? '' : 'hanzi'}" style="font-size:${q.kind === 'vi-to-hanzi' ? '22px' : '30px'};font-weight:900;color:var(--ac-ink);line-height:1.35;">
                  ${escapeHtml(q.kind === 'vi-to-hanzi' ? q.promptMain : formatHanziForDisplay(q.promptMain))}
                </div>
                ${
                  showPinyin && q.kind === 'hanzi-to-vi'
                    ? `<div class="pinyin" style="font-size:15px;font-weight:700;margin-top:4px;">${colorizeTonePinyin(q.word.p)}</div>`
                    : ''
                }
                ${q.promptSub ? `<div style="font-size:13px;color:var(--ac-muted);margin-top:4px;">${escapeHtml(q.promptSub)}</div>` : ''}
              </div>
              <button type="button" class="btn btn-sm btn-listen" data-band-quiz-audio>Nghe phát âm</button>
            </div>

            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:10px;">
              ${q.options
                .map((opt) => {
                  const chosen = pickedAnswer === opt;
                  const right = opt === q.correctAnswer;
                  const border = pickedAnswer
                    ? right
                      ? 'var(--ac-brand)'
                      : chosen
                        ? 'var(--ac-err)'
                        : 'var(--ac-border)'
                    : 'var(--ac-border-strong)';
                  const bg = pickedAnswer
                    ? right
                      ? 'var(--ac-brand-soft)'
                      : chosen
                        ? 'var(--ac-err-soft)'
                        : 'var(--ac-surface)'
                    : 'var(--ac-surface)';
                  return `
                    <button type="button" class="clay-card" data-band-opt="${escapeHtml(opt)}" ${pickedAnswer ? 'disabled' : ''} style="padding:14px 16px;text-align:left;cursor:${pickedAnswer ? 'default' : 'pointer'};border:1.5px solid ${border};background:${bg};color:var(--ac-ink);font-size:${q.kind === 'hanzi-to-vi' ? '14.5px' : '20px'};font-weight:800;">
                      ${escapeHtml(q.kind === 'hanzi-to-vi' ? formatConciseOptionGloss(opt) : formatHanziForDisplay(opt))}
                    </button>`;
                })
                .join('')}
            </div>

            ${
              pickedAnswer
                ? `<div style="margin-top:14px;padding:12px 14px;border-radius:12px;background:${isOk ? 'var(--ac-brand-soft)' : 'var(--ac-err-soft)'};border:1px solid ${isOk ? 'var(--ac-brand)' : 'var(--ac-err)'};display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
                    <div style="font-size:13.5px;font-weight:700;color:var(--ac-ink);">
                      <strong>${isOk ? 'Chính xác!' : 'Chưa đúng.'}</strong> ${escapeHtml(q.explainVi)}
                    </div>
                    <button type="button" class="btn btn-sm btn-comm" data-band-next-q>
                      ${qIdx + 1 < questions.length ? 'Câu tiếp theo →' : 'Hoàn thành bài học →'}
                    </button>
                  </div>`
                : ''
            }
          </section>
        </div>
      `;

      body.querySelector('[data-band-toggle-py]')?.addEventListener('click', () => {
        showPinyin = !showPinyin;
        render();
      });
      body.querySelector('[data-band-quiz-audio]')?.addEventListener('click', () => {
        playWord(q.word, 1);
      });
      body.querySelectorAll<HTMLButtonElement>('[data-band-opt]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (pickedAnswer) return;
          pickedAnswer = btn.dataset.bandOpt || '';
          if (pickedAnswer === q.correctAnswer) {
            correctCount += 1;
            audioService.playSfx('ok');
          } else {
            audioService.playSfx('err');
          }
          render();
        });
      });
      body.querySelector('[data-band-next-q]')?.addEventListener('click', async () => {
        if (qIdx + 1 < questions.length) {
          qIdx += 1;
          pickedAnswer = null;
          render();
          playWord(questions[qIdx].word, 1);
        } else {
          await completeUnitAndPersist();
          phase = 'done';
          render();
        }
      });
      return;
    }

    const nextUnitHref =
      unit.unitIndex < unit.totalUnits ? `#/band-lesson/${unit.band}/${unit.unitIndex + 1}` : `#/exam-hall/zh/${unit.band}`;
    const accPct = Math.round((correctCount / Math.max(1, questions.length)) * 100);
    body.innerHTML = `
      <section class="clay-card" style="padding:26px 28px;max-width:640px;margin:16px auto;text-align:center;">
        <div class="yw-room-pill" style="margin-bottom:10px;">Hoàn thành Bậc ${unit.band} · Bài ${unit.unitIndex}/${unit.totalUnits}</div>
        <h1 style="margin:0 0 8px;font-size:24px;font-weight:900;color:var(--ac-ink);">Đạt ${correctCount}/${questions.length} câu (${accPct}%)</h1>
        <p style="margin:0 0 18px;font-size:14px;color:var(--ac-muted);line-height:1.55;">
          Đã lưu trọn <strong>${unit.words.length} từ mới</strong> vào kho Ôn tập thông minh FSRS và tự động cộng điểm phủ vào đồ thị <strong>Shared Mastery Graph</strong> Bậc ${unit.band}.
        </p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
          <a href="${nextUnitHref}" class="btn btn-comm">${unit.unitIndex < unit.totalUnits ? `Học tiếp Bài ${unit.unitIndex + 1} →` : `Vào Phòng Thi Bậc ${unit.band} →`}</a>
          <a href="#/mastery-path" class="btn btn-soft">Về Lộ trình 10 Bậc</a>
          <a href="#/review" class="btn btn-soft">Ôn tập SRS</a>
        </div>
      </section>
    `;
  };

  render();

  return () => {
    stopLangSpeech();
    audioService.stop();
  };
}
