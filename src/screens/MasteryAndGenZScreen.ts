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
import { resolveEffectiveAgeBand } from '../services/ageBandPolicy';
import { audioService } from '../services/audioPlayer';
import { speakChineseTts, stopLangSpeech } from '../services/langSpeech';
import { addCardToSrs, ensureProgress, ensureSettings, getAllCards } from '../services/srsEngine';
import {
  getBandCompletionSummary,
  loadTenBandDictionaryWords,
  partitionWordsByTenBands,
  WORDS_PER_BAND_UNIT,
} from '../services/tenBandCurriculumEngine';
import { formatHanziForDisplay } from '../utils/hanziScript';
import { escapeHtml } from '../utils/html';
import { colorizeTonePinyin } from '../utils/pinyinLookup';

export async function renderMasteryAndGenZScreen(
  root: HTMLElement,
  initialTab: 'mastery' | 'genz' = 'mastery',
): Promise<() => void> {
  const [progress, settings, allCards, tenBandDictWords] = await Promise.all([
    ensureProgress(),
    ensureSettings(),
    getAllCards().catch(() => []),
    loadTenBandDictionaryWords().catch(() => []),
  ]);
  const wordsByBand = partitionWordsByTenBands(tenBandDictWords);
  const activeBand = resolveEffectiveAgeBand(settings);
  const canSeeGenZ = activeBand === 'adult' || activeBand === '12+';
  const body = renderAppShell({ root, lang: 'zh', progress, settings });

  let tab: 'mastery' | 'genz' = initialTab === 'genz' && canSeeGenZ ? 'genz' : 'mastery';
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
            <div style="font-size:11.5px;font-weight:800;color:var(--ac-brand-text);text-transform:uppercase;letter-spacing:0.04em;">Động cơ N-Chặng · Shared Mastery Graph · Đã nạp thực tế ${tenBandDictWords.length.toLocaleString('vi-VN')}/11.000 từ</div>
            <h1 style="margin:3px 0 4px;font-size:21px;font-weight:900;color:var(--ac-ink);">Lộ Trình Trọn Bộ 10 Bậc (300 → 12.000+ từ)</h1>
            <div style="font-size:13px;color:var(--ac-muted);">Mọi từ vựng đã học ở Lộ trình Giao tiếp tự động cộng dồn vào đồ thị 10 Bậc (Bậc 1–6 phủ trọn kho từ điển 4.973 từ; Bậc 7–10 đang ở bản nâng cao sơ bộ 1.358 từ và tiếp tục mở rộng đủ 11.000 từ).</div>
          </div>
          <a href="#/exam-hall" class="btn btn-sm btn-comm">Mở Phòng Thi Thực Tế →</a>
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
                    const totalBandUnits = Math.max(1, Math.ceil(bandWordsCount / WORDS_PER_BAND_UNIT));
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
            ${
              canSeeGenZ
                ? `<button type="button" role="tab" aria-selected="${tab === 'genz'}" class="yc-seg-tab ${tab === 'genz' ? 'is-active' : ''}" data-mg-tab="genz">Gen Z &amp; Hot Mạng Trung</button>`
                : ''
            }
          </div>
          <a href="#/exam-hall" class="btn btn-sm btn-soft" style="border-color:var(--ac-brand);color:var(--ac-brand-text);">Phòng Thi Thực Tế →</a>
        </div>
        ${tab === 'mastery' ? renderMasteryTab() : renderGenZTab()}
      </div>
    `;

    body.querySelectorAll<HTMLButtonElement>('[data-mg-tab]').forEach((b) => {
      b.addEventListener('click', () => {
        tab = b.dataset.mgTab === 'genz' ? 'genz' : 'mastery';
        quizActive = false;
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
