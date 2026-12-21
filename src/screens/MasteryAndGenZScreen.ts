/**
 * Màn hình Lộ Trình Trọn Bộ 10 Bậc & Chặng Đặc Biệt Gen Z / Hot Mạng Trung (`MasteryAndGenZScreen.ts` — Đợt 4):
 * - Route `#/mastery-path`: Toàn bộ 10 Bậc (300 → 12.000+ từ) với Shared Mastery Graph & 6 tầng đầu ra + nối thẳng Phòng Thi Bậc K.
 * - Route `#/genz-lab`: 60 thuật ngữ Gen Z / Hot mạng Trung Quốc (có phát âm chuẩn, nguồn gốc meme, cảnh báo ngữ cảnh, từ chuẩn tương đương, +Ôn hôm nay & Mini Quiz).
 * - An toàn trẻ em: khóa Chặng Gen Z khỏi 4–6 & 7–11 tuổi.
 */
import { renderAppShell } from '../components/AppShell';
import { UI_STROKE_ICONS } from '../components/uiFlags';
import {
  computeSharedMasteryForBand,
  TEN_BAND_SYLLABUS,
  type MasteryBandSpec,
} from '../data/nStageSyllabus';
import { GENZ_CATEGORIES, ZH_GENZ_SLANG, type GenZCategoryId, type ZhGenZEntry } from '../data/zhGenZCatalog';
import {
  getCompletedBandReadingIds,
  markBandReadingCompleted,
  ZH_BAND_READINGS,
  type BandReadingPassage,
} from '../data/zhBandReadings';
import { resolveEffectiveAgeBand } from '../services/ageBandPolicy';
import { audioService } from '../services/audioPlayer';
import { speakChineseTts, stopLangSpeech } from '../services/langSpeech';
import { addCardToSrs, ensureProgress, ensureSettings, getAllCards, recordStudyActivity } from '../services/srsEngine';
import {
  getBandCompletionSummary,
  getBandMicroUnitCount,
  loadTenBandDictionaryWords,
  partitionWordsByTenBands,
  type BandDictWord,
} from '../services/tenBandCurriculumEngine';
import { formatHanziForDisplay } from '../utils/hanziScript';
import { escapeHtml } from '../utils/html';
import { colorizeTonePinyin, pinyinForHanzi } from '../utils/pinyinLookup';

export async function renderMasteryAndGenZScreen(
  root: HTMLElement,
  initialTab: 'mastery' | 'readings' | 'genz' = 'mastery',
  initialReadingBand?: number,
): Promise<() => void> {
  const [progress, settings, allCards, tenBandDictWords] = await Promise.all([
    ensureProgress(),
    ensureSettings(),
    getAllCards().catch(() => []),
    loadTenBandDictionaryWords().catch(() => []),
  ]);
  const wordsByBand = partitionWordsByTenBands(tenBandDictWords);
  const dictByHanzi = new Map<string, BandDictWord>();
  for (const w of tenBandDictWords) {
    if (w.h && !dictByHanzi.has(w.h)) dictByHanzi.set(w.h, w);
  }
  const activeBand = resolveEffectiveAgeBand(settings);
  const canSeeGenZ = activeBand === 'adult' || activeBand === '12+';
  const body = renderAppShell({ root, lang: 'zh', progress, settings });

  let tab: 'mastery' | 'readings' | 'genz' =
    initialTab === 'genz' && canSeeGenZ
      ? 'genz'
      : initialTab === 'readings'
        ? 'readings'
        : 'mastery';
  let selectedReadingBand: 'all' | 5 | 6 | 7 | 8 | 9 | 10 =
    initialReadingBand && initialReadingBand >= 5 && initialReadingBand <= 10
      ? (initialReadingBand as 5 | 6 | 7 | 8 | 9 | 10)
      : 'all';
  let activeReadingId: string | null = null;
  let readingShowPinyin = false;
  let readingShowVi = false;
  let readingAnswers: Record<string, number> = {};
  let readingLookupCard: { hanzi: string; pinyin: string; hanViet?: string; meaningVi: string } | null = null;
  let doneReadingIds = new Set<string>(getCompletedBandReadingIds());
  let selectedCat: 'all' | GenZCategoryId = 'all';
  let searchQ = '';
  let quizActive = false;
  let quizIdx = 0;
  let quizScore = 0;
  let quizPicked: string | null = null;
  let quizPool: ZhGenZEntry[] = [];
  let quizOptionsByIdx: string[][] = [];
  let savedToast = '';

  const startGenZQuiz = () => {
    const shuffled = [...ZH_GENZ_SLANG].sort(() => Math.random() - 0.5);
    quizPool = shuffled.slice(0, 5);
    quizOptionsByIdx = quizPool.map((q) => {
      const distractors = ZH_GENZ_SLANG.filter((x) => x.id !== q.id)
        .sort(() => Math.random() - 0.5)
        .slice(0, 3);
      return [q.meaningVi, ...distractors.map((d) => d.meaningVi)].sort(() => Math.random() - 0.5);
    });
    quizIdx = 0;
    quizScore = 0;
    quizPicked = null;
    quizActive = true;
  };

  const renderMasteryTab = () => {
    const groups: Array<{ key: MasteryBandSpec['group']; title: string }> = [
      { key: 'elementary', title: 'Giai đoạn 1 · Sơ cấp (Bậc 1–3)' },
      { key: 'intermediate', title: 'Giai đoạn 2 · Trung cấp (Bậc 4–6)' },
      { key: 'advanced', title: 'Giai đoạn 3 · Cao cấp & Bản xứ (Bậc 7–10)' },
    ];

    return `
      <section class="clay-card" style="padding:18px 20px;margin-bottom:16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
          <div>
            <div style="font-size:11.5px;font-weight:800;color:var(--ac-brand-text);text-transform:uppercase;letter-spacing:0.04em;">Động cơ N-Chặng · Shared Mastery Graph · Đã nạp trọn bộ ${tenBandDictWords.length.toLocaleString('vi-VN')} mục từ chuẩn 10 Bậc</div>
            <h1 style="margin:3px 0 4px;font-size:21px;font-weight:900;color:var(--ac-ink);">Lộ Trình Trọn Bộ 10 Bậc (300 → 11.500+ từ)</h1>
            <div style="font-size:13px;color:var(--ac-muted);">Mọi từ vựng đã học ở Lộ trình Giao tiếp tự động cộng dồn vào đồ thị 10 Bậc — phủ đầy đủ trọn bộ 11.533 mục từ từ Bậc 1 đến Bậc 10 theo thứ tự 1→2→3→4+ chữ, 0 rò chữ chưa học.</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <a href="#/pyramid?mode=global&goal=hsk_full" class="btn btn-sm btn-soft">Kim Tự Tháp Toàn Kho (1→2→3→4+) →</a>
            <a href="#/exam-hall" class="btn btn-sm btn-comm">Mở Phòng Thi Thực Tế →</a>
          </div>
        </div>
      </section>

      ${groups
        .map((g) => {
          const items = TEN_BAND_SYLLABUS.filter((s) => s.group === g.key);
          return `
            <div style="margin-bottom:18px;">
              <h2 style="margin:0 0 10px;font-size:16px;font-weight:800;color:var(--ac-ink);">${escapeHtml(g.title)}</h2>
              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:12px;">
                ${items
                  .map((spec) => {
                    const snap = computeSharedMasteryForBand(spec, allCards);
                    const bandWordsCount = wordsByBand.get(spec.band)?.length ?? 0;
                    const totalBandUnits = getBandMicroUnitCount(tenBandDictWords, spec.band);
                    const bandProg = getBandCompletionSummary(spec.band, totalBandUnits);
                    return `
                      <article class="clay-card" data-mastery-band="${spec.band}" style="padding:16px 18px;display:flex;flex-direction:column;gap:9px;justify-content:space-between;">
                        <div>
                          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                            <span class="yw-room-pill" style="font-size:11px;padding:2px 8px;">Bậc ${spec.band}/10</span>
                            <span style="font-size:11.5px;font-weight:800;color:var(--ac-brand-text);">Tier ${spec.proctoringTier} · ${spec.examDurationMin}p</span>
                          </div>
                          <h3 style="margin:6px 0 3px;font-size:16px;font-weight:800;color:var(--ac-ink);">${escapeHtml(spec.titleVi)}</h3>
                          <div style="font-size:12.5px;color:var(--ac-muted);font-weight:600;">${escapeHtml(spec.subtitleVi)}</div>

                          <div style="margin-top:8px;display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:11.5px;color:var(--ac-ink-2);">
                            <div style="padding:6px 8px;border-radius:9px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);">
                              <strong>Chuẩn / Đã nạp:</strong> ${spec.cumulativeVocab.toLocaleString('vi-VN')} / ${bandWordsCount.toLocaleString('vi-VN')} từ bậc này
                            </div>
                            <div style="padding:6px 8px;border-radius:9px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);">
                              <strong>Viết tay:</strong> ${spec.handwritingQuota} chữ
                            </div>
                            <div style="padding:6px 8px;border-radius:9px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);">
                              <strong>Ngữ pháp:</strong> ${spec.grammarPoints} điểm
                            </div>
                            <div style="padding:6px 8px;border-radius:9px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);">
                              <strong>Nghe:</strong> ${spec.listeningPlays} lần · ${escapeHtml(spec.listeningCpm)}
                            </div>
                          </div>

                          <div style="margin-top:9px;">
                            <div style="display:flex;justify-content:space-between;font-size:11.5px;font-weight:700;color:var(--ac-muted);margin-bottom:4px;">
                              <span>Độ phủ Shared Mastery: ${snap.learnedUniqueCount}/${spec.cumulativeVocab} từ (${snap.coveragePct}%)</span>
                              <span>Nhớ sâu ≥14d: ${snap.retentionPct}%</span>
                            </div>
                            <div style="height:6px;border-radius:999px;background:var(--ac-bg-soft);overflow:hidden;">
                              <div style="height:100%;width:${Math.max(2, snap.coveragePct)}%;background:var(--ac-brand);border-radius:999px;"></div>
                            </div>
                          </div>

                          <div style="margin-top:7px;font-size:12px;color:var(--ac-ink-2);line-height:1.45;">
                            <strong>Đầu ra:</strong> ${escapeHtml(spec.canDoVi)}
                          </div>
                          <div style="margin-top:4px;font-size:11.5px;color:var(--ac-muted);">
                            <strong>Giám sát thi:</strong> ${escapeHtml(spec.proctoringSummaryVi)}
                          </div>
                        </div>

                        <div style="display:flex;gap:8px;flex-wrap:wrap;padding-top:8px;border-top:1px solid var(--ac-border);">
                          <a href="#/band-lesson/${spec.band}/${bandProg.nextUnit}" class="btn btn-sm btn-soft" style="flex:1;justify-content:center;">Học Bậc ${spec.band} · Bài ${bandProg.nextUnit}/${totalBandUnits} →</a>
                          ${
                            spec.band >= 5
                              ? `<button type="button" class="btn btn-sm btn-soft" data-open-band-readings="${spec.band}" style="justify-content:center;">Đọc học thuật</button>`
                              : ''
                          }
                          <a href="#/exam-hall/zh/${spec.band}" class="btn btn-sm btn-comm" style="flex:1;justify-content:center;">Thi Bậc ${spec.band} →</a>
                        </div>
                      </article>
                    `;
                  })
                  .join('')}
              </div>
            </div>
          `;
        })
        .join('')}
    `;
  };

  const highlightKeyTermsHtml = (passage: BandReadingPassage, zhText: string): string => {
    const terms = [...passage.keyTerms].sort((a, b) => b.hanzi.length - a.hanzi.length);
    const out: string[] = [];
    let i = 0;
    while (i < zhText.length) {
      let matched: (typeof terms)[number] | null = null;
      for (const t of terms) {
        if (zhText.startsWith(t.hanzi, i)) {
          matched = t;
          break;
        }
      }
      if (matched) {
        out.push(
          `<button type="button" data-br-lookup-term="${escapeHtml(matched.hanzi)}" style="display:inline;padding:0 3px;margin:0 1px;border:none;border-bottom:1.5px dashed var(--ac-brand);background:var(--ac-brand-soft);color:var(--ac-ink);font:inherit;font-weight:800;border-radius:5px;cursor:pointer;">${escapeHtml(formatHanziForDisplay(matched.hanzi))}</button>`,
        );
        i += matched.hanzi.length;
        continue;
      }
      const ch = zhText[i];
      if (/[\u4e00-\u9fff]/.test(ch)) {
        out.push(
          `<span data-br-lookup-char="${escapeHtml(ch)}" style="cursor:pointer;border-radius:3px;">${escapeHtml(formatHanziForDisplay(ch))}</span>`,
        );
      } else {
        out.push(escapeHtml(ch));
      }
      i += 1;
    }
    return out.join('');
  };

  const renderReadingsTab = () => {
    const activePassage = activeReadingId ? ZH_BAND_READINGS.find((r) => r.id === activeReadingId) : null;
    if (activePassage) {
      const answeredCount = activePassage.questions.filter((q) => typeof readingAnswers[q.id] === 'number').length;
      const correctCount = activePassage.questions.filter((q) => readingAnswers[q.id] === q.correctIndex).length;
      const allAnswered = answeredCount === activePassage.questions.length;
      const fullTextZh = activePassage.paragraphs.map((p) => p.zh).join(' ');
      return `
        <section class="clay-card" data-band-reading-reader="${activePassage.id}" style="padding:20px 22px;margin-bottom:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
            <button type="button" class="btn btn-sm btn-soft" data-br-back>← Kho bài đọc Bậc 5–10</button>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm btn-listen" data-br-speak="${escapeHtml(fullTextZh)}" data-br-rate="0.96">${UI_STROKE_ICONS.soundOn} Nghe cả bài</button>
              <button type="button" class="btn btn-sm btn-soft" data-br-speak="${escapeHtml(fullTextZh)}" data-br-rate="0.78">Nghe chậm 0.78×</button>
              <button type="button" class="btn btn-sm ${readingShowPinyin ? 'btn-comm' : 'btn-soft'}" data-br-toggle-pinyin>Pinyin: ${readingShowPinyin ? 'Bật' : 'Tắt (Chuẩn thi)'}</button>
              <button type="button" class="btn btn-sm ${readingShowVi ? 'btn-comm' : 'btn-soft'}" data-br-toggle-vi>Dịch Việt: ${readingShowVi ? 'Bật' : 'Ẩn'}</button>
            </div>
          </div>

          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:6px;">
            <span class="yw-room-pill" style="font-size:11px;padding:2px 9px;">Bậc ${activePassage.band}/10</span>
            <span class="chip" style="font-size:11.5px;">${escapeHtml(activePassage.genreVi)}</span>
            <span style="font-size:12px;color:var(--ac-muted);font-weight:700;">~${activePassage.estimatedMinutes} phút · Chạm thuật ngữ tô sáng hoặc chữ Hán để tra tức thì</span>
          </div>
          <h1 class="hanzi" style="margin:4px 0;font-size:24px;font-weight:900;color:var(--ac-ink);">${escapeHtml(formatHanziForDisplay(activePassage.titleZh))}</h1>
          <div style="font-size:14px;font-weight:700;color:var(--ac-muted);margin-bottom:14px;">${escapeHtml(activePassage.titleVi)}</div>

          ${
            readingLookupCard
              ? `<div data-br-lookup-box style="padding:12px 14px;border-radius:12px;background:var(--ac-surface-soft);border:1.5px solid var(--ac-brand);margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
                   <div>
                     <div style="display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;">
                       <span class="hanzi" style="font-size:22px;font-weight:900;color:var(--ac-ink);">${escapeHtml(formatHanziForDisplay(readingLookupCard.hanzi))}</span>
                       <span class="pinyin" style="font-size:13.5px;">${colorizeTonePinyin(readingLookupCard.pinyin)}</span>
                       ${readingLookupCard.hanViet ? `<span style="font-size:12px;font-weight:800;color:var(--ac-brand-text);">[${escapeHtml(readingLookupCard.hanViet)}]</span>` : ''}
                     </div>
                     <div style="font-size:13.5px;color:var(--ac-ink-2);margin-top:3px;">${escapeHtml(readingLookupCard.meaningVi)}</div>
                   </div>
                   <div style="display:flex;gap:6px;">
                     <button type="button" class="btn btn-sm btn-listen" data-br-speak="${escapeHtml(readingLookupCard.hanzi)}" data-br-rate="0.9">${UI_STROKE_ICONS.soundOn}</button>
                     <button type="button" class="btn btn-sm btn-comm" data-br-save-lookup>+ Lưu ôn FSRS</button>
                   </div>
                 </div>`
              : ''
          }
          ${savedToast ? `<div style="margin-bottom:10px;font-size:12.5px;font-weight:700;color:var(--ac-brand-text);">${escapeHtml(savedToast)}</div>` : ''}

          <div style="display:flex;flex-direction:column;gap:12px;">
            ${activePassage.paragraphs
              .map(
                (p, idx) => `
              <div style="padding:14px 16px;border-radius:14px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
                  <span style="font-size:11px;font-weight:800;color:var(--ac-muted);text-transform:uppercase;">Đoạn ${idx + 1}</span>
                  <button type="button" class="btn btn-sm btn-soft" data-br-speak="${escapeHtml(p.zh)}" data-br-rate="0.94" style="padding:3px 9px;min-height:26px;font-size:11.5px;">${UI_STROKE_ICONS.speaker} Đọc đoạn ${idx + 1}</button>
                </div>
                <div class="hanzi" style="font-size:19px;line-height:1.95;color:var(--ac-ink);letter-spacing:0.02em;">${highlightKeyTermsHtml(activePassage, p.zh)}</div>
                ${readingShowPinyin ? `<div class="pinyin" style="margin-top:6px;font-size:13px;line-height:1.6;">${colorizeTonePinyin(pinyinForHanzi(p.zh) ?? '')}</div>` : ''}
                ${readingShowVi ? `<div style="margin-top:8px;padding-top:8px;border-top:1px dashed var(--ac-border);font-size:13.5px;color:var(--ac-ink-2);line-height:1.55;">${escapeHtml(p.vi)}</div>` : ''}
              </div>
            `,
              )
              .join('')}
          </div>
        </section>

        <section class="clay-card" style="padding:18px 20px;margin-bottom:14px;">
          <h2 style="margin:0 0 10px;font-size:16px;font-weight:900;color:var(--ac-ink);">Thuật ngữ học thuật trọng tâm (${activePassage.keyTerms.length} từ)</h2>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:8px;">
            ${activePassage.keyTerms
              .map(
                (t) => `
              <div style="padding:10px 12px;border-radius:11px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                <div>
                  <div class="hanzi" style="font-size:17px;font-weight:900;color:var(--ac-ink);">${escapeHtml(formatHanziForDisplay(t.hanzi))}</div>
                  <div class="pinyin" style="font-size:12px;">${colorizeTonePinyin(t.pinyin)} · <span style="color:var(--ac-brand-text);font-weight:700;">${escapeHtml(t.hanViet)}</span></div>
                  <div style="font-size:12.5px;color:var(--ac-ink-2);margin-top:2px;">${escapeHtml(t.meaningVi)}</div>
                </div>
                <div style="display:flex;flex-direction:column;gap:4px;">
                  <button type="button" class="btn btn-sm btn-listen" data-br-speak="${escapeHtml(t.hanzi)}" data-br-rate="0.9" style="padding:3px 7px;min-height:26px;">${UI_STROKE_ICONS.soundOn}</button>
                  <button type="button" class="btn btn-sm btn-soft" data-br-save-term="${escapeHtml(t.hanzi)}" style="padding:3px 7px;min-height:26px;font-size:11px;">+ Ôn</button>
                </div>
              </div>
            `,
              )
              .join('')}
          </div>
        </section>

        <section class="clay-card" style="padding:18px 20px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
            <h2 style="margin:0;font-size:16px;font-weight:900;color:var(--ac-ink);">Kiểm tra Đọc hiểu Chuẩn Đề Thi (${answeredCount}/${activePassage.questions.length})</h2>
            ${allAnswered ? `<span class="yw-room-pill">Hoàn thành: Đúng ${correctCount}/${activePassage.questions.length} câu</span>` : ''}
          </div>
          <div style="display:flex;flex-direction:column;gap:14px;">
            ${activePassage.questions
              .map((q, qIdx) => {
                const picked = readingAnswers[q.id];
                const isDoneQ = typeof picked === 'number';
                return `
                  <div data-br-q="${q.id}" style="padding:13px 14px;border-radius:12px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);">
                    <div style="font-size:14px;font-weight:800;color:var(--ac-ink);margin-bottom:8px;">Câu ${qIdx + 1}: ${escapeHtml(q.promptVi)}</div>
                    <div style="display:grid;gap:6px;">
                      ${q.options
                        .map((opt, oIdx) => {
                          const isRight = oIdx === q.correctIndex;
                          const isPick = picked === oIdx;
                          const style = isDoneQ
                            ? isRight
                              ? 'border-color:var(--ac-brand);background:var(--ac-brand-soft);'
                              : isPick
                                ? 'border-color:var(--ac-err);background:var(--ac-err-soft);'
                                : ''
                            : '';
                          return `<button type="button" class="yw-match-card" data-br-opt="${q.id}:${oIdx}" ${isDoneQ ? 'disabled' : ''} style="padding:9px 12px;text-align:left;font-size:13px;${style}">${String.fromCharCode(65 + oIdx)}. ${escapeHtml(opt)}</button>`;
                        })
                        .join('')}
                    </div>
                    ${
                      isDoneQ
                        ? `<div style="margin-top:8px;font-size:12.5px;color:var(--ac-ink-2);line-height:1.45;"><strong>Giải thích:</strong> ${escapeHtml(q.explainVi)}</div>`
                        : ''
                    }
                  </div>
                `;
              })
              .join('')}
          </div>
        </section>
      `;
    }

    const filtered =
      selectedReadingBand === 'all'
        ? ZH_BAND_READINGS
        : ZH_BAND_READINGS.filter((r) => r.band === selectedReadingBand);
    return `
      <section class="clay-card" style="padding:18px 20px;margin-bottom:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:10px;">
          <div>
            <div style="font-size:11.5px;font-weight:800;color:var(--ac-brand-text);text-transform:uppercase;">Báo chí · Học thuật · Văn luận Bậc 5–10 (${ZH_BAND_READINGS.length} bài dài)</div>
            <h1 style="margin:3px 0;font-size:21px;font-weight:900;color:var(--ac-ink);">Thư Viện Đọc Hiểu Chuyên Sâu Bậc 5–10</h1>
            <div style="font-size:13px;color:var(--ac-muted);">Mặc định ẩn Pinyin đúng chuẩn phòng thi Bậc 5–9, chạm từng chữ tra thẳng kho 11.533 từ + lưu FSRS &amp; làm 3 câu đọc hiểu phân tích.</div>
          </div>
          <span class="yw-room-pill">Đã xong ${doneReadingIds.size}/${ZH_BAND_READINGS.length} bài</span>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn btn-sm ${selectedReadingBand === 'all' ? 'btn-comm' : 'btn-soft'}" data-br-filter="all">Tất cả (${ZH_BAND_READINGS.length})</button>
          ${([5, 6, 7, 8, 9, 10] as const)
            .map((b) => `<button type="button" class="btn btn-sm ${selectedReadingBand === b ? 'btn-comm' : 'btn-soft'}" data-br-filter="${b}">Bậc ${b}</button>`)
            .join('')}
        </div>
      </section>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,310px),1fr));gap:12px;">
        ${filtered
          .map((r) => {
            const isDone = doneReadingIds.has(r.id);
            const totalChars = r.paragraphs.reduce((acc, p) => acc + p.zh.replace(/[^\u4e00-\u9fff]/g, '').length, 0);
            return `
              <article class="clay-card" data-band-reading-card="${r.id}" style="padding:16px 18px;display:flex;flex-direction:column;gap:8px;justify-content:space-between;">
                <div>
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
                    <span class="yw-room-pill" style="font-size:11px;padding:2px 8px;">Bậc ${r.band}/10</span>
                    <span style="font-size:11.5px;font-weight:700;color:${isDone ? 'var(--ac-brand-text)' : 'var(--ac-muted)'};">${isDone ? '✓ Đã hoàn thành' : `${totalChars} chữ Hán · ${r.estimatedMinutes}p`}</span>
                  </div>
                  <h3 class="hanzi" style="margin:6px 0 3px;font-size:18px;font-weight:900;color:var(--ac-ink);">${escapeHtml(formatHanziForDisplay(r.titleZh))}</h3>
                  <div style="font-size:13px;font-weight:700;color:var(--ac-ink-2);">${escapeHtml(r.titleVi)}</div>
                  <div style="margin-top:6px;font-size:12px;color:var(--ac-muted);">Thể loại: <strong>${escapeHtml(r.genreVi)}</strong> · ${r.keyTerms.length} thuật ngữ · ${r.questions.length} câu đọc hiểu</div>
                </div>
                <button type="button" class="btn btn-sm btn-comm" data-br-open="${r.id}" style="width:100%;justify-content:center;">${isDone ? 'Đọc lại bài này →' : 'Bắt đầu đọc chuyên sâu →'}</button>
              </article>
            `;
          })
          .join('')}
      </div>
    `;
  };

  const renderGenZTab = () => {
    if (!canSeeGenZ) {
      return `
        <section class="clay-card" style="padding:26px;text-align:center;">
          <h2 style="margin:0 0 8px;font-size:19px;color:var(--ac-ink);">Chặng Gen Z chỉ mở cho nhóm tuổi 12+ và Người lớn</h2>
          <p style="margin:0 0 14px;font-size:13.5px;color:var(--ac-muted);">Nội dung tiếng lóng mạng xã hội được khóa an toàn với hồ sơ trẻ em 4–11 tuổi.</p>
          <a href="#/path" class="btn btn-sm btn-comm">Quay về Lộ trình học</a>
        </section>
      `;
    }

    if (quizActive) {
      const q = quizPool[quizIdx];
      if (!q) {
        return `
          <section class="clay-card" data-genz-quiz-done style="padding:28px;text-align:center;">
            <span class="yw-room-pill">Hoàn thành Mini Quiz Gen Z</span>
            <h2 style="margin:10px 0 6px;font-size:22px;color:var(--ac-ink);">Đúng ${quizScore}/${quizPool.length} thuật ngữ hot!</h2>
            <p style="margin:0 0 16px;font-size:13.5px;color:var(--ac-muted);">Bạn đã bắt kịp ngôn ngữ mạng Trung Quốc đời thực rồi đấy.</p>
            <div style="display:flex;justify-content:center;gap:8px;">
              <button type="button" class="btn btn-sm btn-comm" data-genz-start-quiz>Chơi lượt mới</button>
              <button type="button" class="btn btn-sm btn-soft" data-genz-exit-quiz>Về danh sách từ</button>
            </div>
          </section>
        `;
      }
      const opts = quizOptionsByIdx[quizIdx] ?? [q.meaningVi];
      return `
        <section class="clay-card" data-genz-quiz-card style="padding:22px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
            <span class="yw-room-pill">Mini Quiz Gen Z · Câu ${quizIdx + 1}/${quizPool.length}</span>
            <button type="button" class="btn btn-sm btn-soft" data-genz-exit-quiz>Thoát Quiz</button>
          </div>
          <div style="text-align:center;margin-bottom:16px;">
            <div class="hanzi" style="font-size:36px;font-weight:900;color:var(--ac-ink);">${escapeHtml(formatHanziForDisplay(q.hanzi))}</div>
            <div class="pinyin" style="font-size:16px;margin-top:4px;">${colorizeTonePinyin(q.pinyin)}</div>
            <button type="button" class="btn btn-sm btn-listen" data-genz-speak="${escapeHtml(q.hanzi)}" style="margin-top:8px;">${UI_STROKE_ICONS.soundOn} Nghe phát âm</button>
          </div>
          <div style="display:grid;gap:8px;">
            ${opts
              .map((opt) => {
                const isRight = opt === q.meaningVi;
                const isPick = quizPicked === opt;
                const cls = quizPicked
                  ? isRight
                    ? 'border-color:var(--ac-brand);background:var(--ac-brand-soft);'
                    : isPick
                      ? 'border-color:var(--ac-err);background:var(--ac-err-soft);'
                      : ''
                  : '';
                return `<button type="button" class="yw-match-card" data-genz-quiz-opt="${escapeHtml(opt)}" ${quizPicked ? 'disabled' : ''} style="padding:11px 14px;text-align:left;${cls}">${escapeHtml(opt)}</button>`;
              })
              .join('')}
          </div>
          ${
            quizPicked
              ? `<div style="margin-top:12px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 12px;border-radius:12px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);">
                   <div style="font-size:12.5px;color:var(--ac-ink-2);"><strong>Từ chuẩn tương đương:</strong> ${escapeHtml(q.standardEquiv)}</div>
                   <button type="button" class="btn btn-sm btn-comm" data-genz-quiz-next>${quizIdx + 1 >= quizPool.length ? 'Xem kết quả →' : 'Câu tiếp →'}</button>
                 </div>`
              : ''
          }
        </section>
      `;
    }

    const qLower = searchQ.trim().toLowerCase();
    const list = ZH_GENZ_SLANG.filter((item) => {
      if (selectedCat !== 'all' && item.category !== selectedCat) return false;
      if (!qLower) return true;
      return `${item.hanzi} ${item.pinyin} ${item.meaningVi} ${item.originVi}`.toLowerCase().includes(qLower);
    });

    return `
      <section class="clay-card" style="padding:18px 20px;margin-bottom:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
          <div>
            <div style="font-size:11.5px;font-weight:800;color:var(--ac-brand-text);text-transform:uppercase;">Chặng Đặc Biệt · Mở song song từ Bậc 1</div>
            <h1 style="margin:3px 0;font-size:21px;font-weight:900;color:var(--ac-ink);">Gen Z &amp; Thuật Ngữ Hot Mạng Trung (${ZH_GENZ_SLANG.length} từ)</h1>
            <div style="font-size:13px;color:var(--ac-muted);">Mỗi từ kèm nguồn gốc meme, cảnh báo ngữ cảnh sử dụng &amp; từ chuẩn tương đương để không bao giờ dùng hớ.</div>
          </div>
          <button type="button" class="btn btn-sm btn-comm" data-genz-start-quiz>Mini Quiz 5 câu →</button>
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px;">
          <input type="search" data-genz-search value="${escapeHtml(searchQ)}" placeholder="Tìm: yyds, 躺平, City, 社恐, 摸鱼..." style="flex:1;min-width:200px;padding:8px 12px;border-radius:11px;border:1px solid var(--ac-border-strong);background:var(--ac-surface);color:var(--ac-ink);font-size:13.5px;" />
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn btn-sm ${selectedCat === 'all' ? 'btn-comm' : 'btn-soft'}" data-genz-cat="all">Tất cả (${ZH_GENZ_SLANG.length})</button>
          ${GENZ_CATEGORIES.map((c) => {
            const cnt = ZH_GENZ_SLANG.filter((x) => x.category === c.id).length;
            return `<button type="button" class="btn btn-sm ${selectedCat === c.id ? 'btn-comm' : 'btn-soft'}" data-genz-cat="${c.id}">${escapeHtml(c.labelVi)} (${cnt})</button>`;
          }).join('')}
        </div>
        ${savedToast ? `<div style="margin-top:10px;font-size:12.5px;font-weight:700;color:var(--ac-brand-text);">${escapeHtml(savedToast)}</div>` : ''}
      </section>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,310px),1fr));gap:12px;">
        ${list
          .map(
            (w) => `
          <article class="clay-card" data-genz-card="${w.id}" style="padding:15px 16px;display:flex;flex-direction:column;gap:7px;">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
              <div>
                <div class="hanzi" style="font-size:24px;font-weight:900;color:var(--ac-ink);">${escapeHtml(formatHanziForDisplay(w.hanzi))}</div>
                <div class="pinyin" style="font-size:13px;">${colorizeTonePinyin(w.pinyin)}</div>
              </div>
              <div style="display:flex;gap:5px;">
                <button type="button" class="btn btn-sm btn-listen" data-genz-speak="${escapeHtml(w.hanzi)}" style="padding:4px 9px;min-height:30px;">${UI_STROKE_ICONS.soundOn}</button>
                <button type="button" class="btn btn-sm btn-soft" data-genz-add-srs="${w.id}" style="padding:4px 9px;min-height:30px;font-size:11.5px;">+ Ôn</button>
              </div>
            </div>
            <div style="font-size:14.5px;font-weight:800;color:var(--ac-ink);">${escapeHtml(w.meaningVi)}</div>
            <div style="font-size:12px;color:var(--ac-ink-2);line-height:1.45;"><strong>Nguồn gốc:</strong> ${escapeHtml(w.originVi)}</div>
            <div style="padding:7px 9px;border-radius:9px;background:var(--ac-warn-soft);color:var(--ac-warn);font-size:11.5px;font-weight:700;line-height:1.4;">
              ⚠ Ngữ cảnh: ${escapeHtml(w.registerWarnVi)}
            </div>
            <div style="font-size:12px;color:var(--ac-brand-text);font-weight:700;">
              Từ chuẩn tương đương: ${escapeHtml(w.standardEquiv)}
            </div>
            <div style="padding:8px 10px;border-radius:10px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <div>
                <div class="hanzi" style="font-size:14px;font-weight:700;color:var(--ac-ink);">${escapeHtml(formatHanziForDisplay(w.exampleZh))}</div>
                <div style="font-size:12px;color:var(--ac-muted);">${escapeHtml(w.exampleVi)}</div>
              </div>
              <button type="button" class="btn btn-sm btn-soft" data-genz-speak="${escapeHtml(w.exampleZh)}" style="flex:none;padding:4px 8px;min-height:28px;">${UI_STROKE_ICONS.speaker}</button>
            </div>
          </article>
        `,
          )
          .join('')}
      </div>
    `;
  };

  const render = () => {
    body.innerHTML = `
      <div data-mastery-genz-screen>
        <div class="yc-hub-header">
          <div class="yc-seg-tabs" role="tablist">
            <a href="#/path" class="yc-seg-tab">← Lộ trình Giao tiếp</a>
            <button type="button" role="tab" aria-selected="${tab === 'mastery'}" class="yc-seg-tab ${tab === 'mastery' ? 'is-active' : ''}" data-mg-tab="mastery">Trọn bộ 10 Bậc</button>
            <button type="button" role="tab" aria-selected="${tab === 'readings'}" class="yc-seg-tab ${tab === 'readings' ? 'is-active' : ''}" data-mg-tab="readings">Đọc Học Thuật 5–10</button>
            ${
              canSeeGenZ
                ? `<button type="button" role="tab" aria-selected="${tab === 'genz'}" class="yc-seg-tab ${tab === 'genz' ? 'is-active' : ''}" data-mg-tab="genz">Gen Z &amp; Hot Mạng Trung</button>`
                : ''
            }
          </div>
          <a href="#/exam-hall" class="btn btn-sm btn-soft" style="border-color:var(--ac-brand);color:var(--ac-brand-text);">Phòng Thi Thực Tế →</a>
        </div>
        ${tab === 'mastery' ? renderMasteryTab() : tab === 'readings' ? renderReadingsTab() : renderGenZTab()}
      </div>
    `;

    body.querySelectorAll<HTMLButtonElement>('[data-mg-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        const nextTab = b.dataset.mgTab;
        tab = nextTab === 'genz' ? 'genz' : nextTab === 'readings' ? 'readings' : 'mastery';
        quizActive = false;
        activeReadingId = null;
        readingLookupCard = null;
        render();
      });
    });
    body.querySelectorAll<HTMLButtonElement>('[data-open-band-readings]').forEach((b) => {
      b.addEventListener('click', () => {
        const num = Number(b.dataset.openBandReadings);
        selectedReadingBand = num >= 5 && num <= 10 ? (num as 5 | 6 | 7 | 8 | 9 | 10) : 'all';
        activeReadingId = null;
        tab = 'readings';
        render();
      });
    });
    body.querySelectorAll<HTMLButtonElement>('[data-br-filter]').forEach((b) => {
      b.addEventListener('click', () => {
        const v = b.dataset.brFilter;
        selectedReadingBand = v === 'all' ? 'all' : (Number(v) as 5 | 6 | 7 | 8 | 9 | 10);
        render();
      });
    });
    body.querySelectorAll<HTMLButtonElement>('[data-br-open]').forEach((b) => {
      b.addEventListener('click', () => {
        activeReadingId = b.dataset.brOpen ?? null;
        readingAnswers = {};
        readingLookupCard = null;
        savedToast = '';
        render();
      });
    });
    body.querySelector('[data-br-back]')?.addEventListener('click', () => {
      stopLangSpeech();
      activeReadingId = null;
      readingLookupCard = null;
      render();
    });
    body.querySelector('[data-br-toggle-pinyin]')?.addEventListener('click', () => {
      readingShowPinyin = !readingShowPinyin;
      render();
    });
    body.querySelector('[data-br-toggle-vi]')?.addEventListener('click', () => {
      readingShowVi = !readingShowVi;
      render();
    });
    body.querySelectorAll<HTMLButtonElement>('[data-br-speak]').forEach((b) => {
      b.addEventListener('click', () => {
        const txt = b.dataset.brSpeak ?? '';
        const rate = Number(b.dataset.brRate ?? '0.95') || 0.95;
        if (txt) {
          stopLangSpeech();
          void speakChineseTts(txt, rate);
        }
      });
    });
    body.querySelectorAll<HTMLElement>('[data-br-lookup-term]').forEach((el) => {
      el.addEventListener('click', () => {
        const hz = el.dataset.brLookupTerm ?? '';
        const p = ZH_BAND_READINGS.find((r) => r.id === activeReadingId);
        const term = p?.keyTerms.find((t) => t.hanzi === hz);
        const dictHit = dictByHanzi.get(hz);
        readingLookupCard = term
          ? { hanzi: term.hanzi, pinyin: term.pinyin, hanViet: term.hanViet, meaningVi: term.meaningVi }
          : {
              hanzi: hz,
              pinyin: dictHit?.p || pinyinForHanzi(hz) || '',
              hanViet: dictHit?.hv,
              meaningVi: dictHit?.v || 'Chạm loa để nghe phát âm chuẩn.',
            };
        stopLangSpeech();
        void speakChineseTts(hz, 0.9);
        render();
      });
    });
    body.querySelectorAll<HTMLElement>('[data-br-lookup-char]').forEach((el) => {
      el.addEventListener('click', () => {
        const ch = el.dataset.brLookupChar ?? '';
        if (!ch) return;
        const dictHit = dictByHanzi.get(ch);
        readingLookupCard = {
          hanzi: ch,
          pinyin: dictHit?.p || pinyinForHanzi(ch) || '',
          hanViet: dictHit?.hv,
          meaningVi: dictHit?.v || 'Chữ Hán trong đoạn văn — bấm loa nghe chuẩn.',
        };
        stopLangSpeech();
        void speakChineseTts(ch, 0.9);
        render();
      });
    });
    body.querySelector('[data-br-save-lookup]')?.addEventListener('click', async () => {
      if (!readingLookupCard) return;
      await addCardToSrs({
        itemId: `br-term-${readingLookupCard.hanzi}`,
        facet: 'vocab',
        hanzi: readingLookupCard.hanzi,
        pinyin: readingLookupCard.pinyin,
        meaningVi: readingLookupCard.meaningVi,
        tags: ['zh', 'academic-reading'],
      }).catch(() => {});
      savedToast = `Đã lưu "${readingLookupCard.hanzi}" vào hàng đợi Ôn tập FSRS!`;
      audioService.playSfx('ok');
      render();
    });
    body.querySelectorAll<HTMLButtonElement>('[data-br-save-term]').forEach((b) => {
      b.addEventListener('click', async () => {
        const hz = b.dataset.brSaveTerm ?? '';
        const p = ZH_BAND_READINGS.find((r) => r.id === activeReadingId);
        const term = p?.keyTerms.find((t) => t.hanzi === hz);
        if (!term) return;
        await addCardToSrs({
          itemId: `br-term-${term.hanzi}`,
          facet: 'vocab',
          hanzi: term.hanzi,
          pinyin: term.pinyin,
          meaningVi: term.meaningVi,
          tags: ['zh', `band-${p!.band}`, 'academic-reading'],
        }).catch(() => {});
        savedToast = `Đã lưu thuật ngữ "${term.hanzi}" vào hàng đợi Ôn tập FSRS!`;
        audioService.playSfx('ok');
        render();
      });
    });
    body.querySelectorAll<HTMLButtonElement>('[data-br-opt]').forEach((b) => {
      b.addEventListener('click', async () => {
        const [qId, idxStr] = (b.dataset.brOpt ?? '').split(':');
        if (!qId || typeof readingAnswers[qId] === 'number') return;
        const pickedIdx = Number(idxStr);
        readingAnswers[qId] = pickedIdx;
        const p = ZH_BAND_READINGS.find((r) => r.id === activeReadingId);
        const q = p?.questions.find((item) => item.id === qId);
        if (q && pickedIdx === q.correctIndex) {
          audioService.playSfx('ok');
        } else {
          audioService.playSfx('err');
        }
        if (p && p.questions.every((item) => typeof readingAnswers[item.id] === 'number')) {
          doneReadingIds = new Set(markBandReadingCompleted(p.id));
          const okCnt = p.questions.filter((item) => readingAnswers[item.id] === item.correctIndex).length;
          await recordStudyActivity({
            completedLessonId: `band-reading:${p.id}`,
            xpEarned: 20 + okCnt * 5,
            source: 'story',
            activityKey: `band-reading:${p.id}`,
          }).catch(() => {});
        }
        render();
      });
    });
    body.querySelector<HTMLInputElement>('[data-genz-search]')?.addEventListener('input', (e) => {
      searchQ = (e.target as HTMLInputElement).value;
      render();
    });
    body.querySelectorAll<HTMLButtonElement>('[data-genz-cat]').forEach((b) => {
      b.addEventListener('click', () => {
        selectedCat = (b.dataset.genzCat as 'all' | GenZCategoryId) ?? 'all';
        render();
      });
    });
    body.querySelectorAll<HTMLButtonElement>('[data-genz-speak]').forEach((b) => {
      b.addEventListener('click', () => {
        const txt = b.dataset.genzSpeak ?? '';
        if (txt) {
          stopLangSpeech();
          speakChineseTts(txt, 0.92);
        }
      });
    });
    body.querySelectorAll<HTMLButtonElement>('[data-genz-add-srs]').forEach((b) => {
      b.addEventListener('click', async () => {
        const id = b.dataset.genzAddSrs;
        const item = ZH_GENZ_SLANG.find((x) => x.id === id);
        if (!item) return;
        await addCardToSrs({
          itemId: `genz-${item.id}`,
          facet: 'vocab',
          hanzi: item.hanzi,
          pinyin: item.pinyin,
          meaningVi: item.meaningVi,
          example: { hanzi: item.exampleZh, pinyin: '', vi: item.exampleVi },
          tags: ['zh', 'genz'],
        }).catch(() => {});
        savedToast = `Đã đưa "${item.hanzi}" vào hàng đợi Ôn tập hôm nay!`;
        audioService.playSfx('ok');
        render();
      });
    });
    body.querySelector('[data-genz-start-quiz]')?.addEventListener('click', () => {
      startGenZQuiz();
      render();
    });
    body.querySelector('[data-genz-exit-quiz]')?.addEventListener('click', () => {
      quizActive = false;
      render();
    });
    body.querySelectorAll<HTMLButtonElement>('[data-genz-quiz-opt]').forEach((b) => {
      b.addEventListener('click', () => {
        if (quizPicked) return;
        const opt = b.dataset.genzQuizOpt ?? '';
        quizPicked = opt;
        if (quizPool[quizIdx] && opt === quizPool[quizIdx].meaningVi) {
          quizScore += 1;
          audioService.playSfx('ok');
        } else {
          audioService.playSfx('err');
        }
        render();
      });
    });
    body.querySelector('[data-genz-quiz-next]')?.addEventListener('click', () => {
      quizIdx += 1;
      quizPicked = null;
      render();
    });
  };

  render();
  return () => {
    stopLangSpeech();
    audioService.stop();
  };
}
