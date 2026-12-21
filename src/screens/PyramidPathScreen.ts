/**
 * Màn Hình Kim Tự Tháp 1 → 2 → 3 → 4+ Chữ Theo Nhu Cầu & Toàn Kho (`PyramidPathScreen.ts`):
 * - Route `#/pyramid?mode=goal|global&goal=travel_crash&level=2`:
 *   Hiển thị trọn vẹn 4 tầng kim tự tháp, khóa cứng tầng trên tới khi xong Tầng 1 (1 chữ đơn),
 *   hiển thị cầu nối bài liên tiếp (`bridgeChars`), và cho người "biết sơ sơ" (level >= 2)
 *   kiểm tra nhanh 5 chữ siêu cơ bản thay vì bỏ qua mù hay bị ném thẳng vào từ 2-3-4 chữ!
 * - Route `#/pyramid-lesson/:mode/:goal/:unit?level=N`:
 *   Học 5 từ thuần độ dài, tái sử dụng `buildBandQuestions` (0 cloze trong bài 1 chữ, 0 nhiễu tương lai),
 *   tách hình vị (`buildMorphemeBreakdown`) và đồng bộ tiến độ sang cả FSRS lẫn Shared Mastery.
 */
import { renderAppShell } from '../components/AppShell';
import { resolveEffectiveAgeBand } from '../services/ageBandPolicy';
import { audioService } from '../services/audioPlayer';
import type { LearningGoalId } from '../services/db';
import { normalizeLearningGoal } from '../services/learnerIntentPlanner';
import {
  preloadLangAudioManifest,
  resolvePackagedAudioPath,
  speakChineseTts,
  stopLangSpeech,
} from '../services/langSpeech';
import {
  compilePyramidCurriculum,
  evaluatePyramidTierLocks,
  findNextPyramidUnit,
  getCumulativeTaughtPyramidContext,
  getMasteredPyramidWords,
  getUnlockedPyramidTiers,
  getVerifiedKnownChars,
  GOAL_PYRAMID_PROFILES,
  hskBandRank,
  isPyramidUnitDone,
  markPyramidWordsMastered,
  markVerifiedKnownChars,
  unlockPyramidTierByDiagnostic,
  type PyramidScopeMode,
  type PyramidTier,
  type PyramidUnit,
} from '../services/pyramidCurriculumEngine';
import {
  addCardToSrs,
  ensureProgress,
  ensureSettings,
  getAllCards,
  recordStudyActivity,
} from '../services/srsEngine';
import { buildMorphemeBreakdown } from '../services/staircaseCurriculumCompiler';
import {
  buildEnrichedSingleCharLookup,
  loadTenBandDictionaryChars,
  loadTenBandDictionaryWords,
  pickZeroLeakBandExample,
  type BandDictWord,
} from '../services/tenBandCurriculumEngine';
import { renderArticulationCoachHtml } from '../services/zhArticulationCoach';
import { formatHanziForDisplay, getHanziScriptMode, setHanziScriptMode } from '../utils/hanziScript';
import { escapeHtml } from '../utils/html';
import { colorizeTonePinyin } from '../utils/pinyinLookup';
import { buildBandQuestions, formatConciseOptionGloss } from './BandLessonScreen';

const ADULT_GOAL_ORDER: LearningGoalId[] = [
  'travel_crash',
  'work_business',
  'daily_life',
  'taiwan_trad',
  'study_abroad',
];
const CHILD_7_11_GOAL_ORDER: LearningGoalId[] = ['kids', 'daily_life', 'travel_crash'];

const LEVEL_LABELS: Record<number, string> = {
  1: 'Mới hoàn toàn',
  2: 'Biết sơ sơ',
  3: 'Giao tiếp cơ bản',
  4: 'Đọc hiểu',
  5: 'Khá vững',
};

function pickDiagDistractors(cur: BandDictWord, allWords: readonly BandDictWord[], seed: number): string[] {
  const curMeanNorm = cur.v.trim().toLowerCase();
  const curLen = cur.h.length;
  const curRank = hskBandRank(cur);
  const pool = allWords.filter(
    (w) =>
      w &&
      w.h !== cur.h &&
      w.h.length === curLen &&
      w.v &&
      w.v.trim().length > 0 &&
      w.v.trim().toLowerCase() !== curMeanNorm &&
      hskBandRank(w) <= Math.min(4, curRank + 1),
  );
  const src = pool.length >= 6 ? pool : allWords.filter((w) => w && w.h !== cur.h && w.v && w.v.trim().toLowerCase() !== curMeanNorm);
  const out: string[] = [];
  const seen = new Set<string>([curMeanNorm]);
  const stride = Math.max(1, Math.floor(src.length / 7));
  for (let k = 0; k < src.length && out.length < 3; k++) {
    const item = src[(seed * 13 + k * stride) % src.length];
    const m = item.v.trim();
    if (!m || seen.has(m.toLowerCase())) continue;
    seen.add(m.toLowerCase());
    out.push(m);
  }
  return out;
}

function mergeSrsMasteredWords(base: Set<string>, cards: readonly { hanzi?: string; card?: { reps?: number } }[]): Set<string> {
  const out = new Set<string>(base);
  for (const c of cards) {
    if (c.hanzi && (c.card?.reps ?? 0) > 0) out.add(c.hanzi.trim());
  }
  return out;
}

export async function renderPyramidPathScreen(
  root: HTMLElement,
  query?: URLSearchParams,
): Promise<() => void> {
  const [progress, settings, allWords, allCards] = await Promise.all([
    ensureProgress(),
    ensureSettings(),
    loadTenBandDictionaryWords(),
    getAllCards().catch(() => []),
  ]);
  const body = renderAppShell({ root, lang: 'zh', progress, settings });
  const activeAgeBand = resolveEffectiveAgeBand(settings);
  const isChild7To11 = activeAgeBand === '7-11';
  const allowedGoals = isChild7To11 ? CHILD_7_11_GOAL_ORDER : ADULT_GOAL_ORDER;

  let mode: PyramidScopeMode = !isChild7To11 && query?.get('mode') === 'global' ? 'global' : 'goal';
  const rawGoal = query?.get('goal');
  let goalId: LearningGoalId =
    !isChild7To11 && rawGoal === 'hsk_full'
      ? 'hsk_full'
      : normalizeLearningGoal(rawGoal ?? settings.learningGoal, settings.reason);
  if (!isChild7To11 && goalId === 'kids') goalId = 'daily_life';
  if (isChild7To11 && !allowedGoals.includes(goalId)) goalId = 'kids';
  if (!isChild7To11 && goalId === 'hsk_full') mode = 'global';
  let level = Math.max(1, Math.min(isChild7To11 ? 2 : 5, Number(query?.get('level')) || settings.startingLevel || 1));
  let activeTierFilter: PyramidTier = 1;
  let searchQ = '';
  let maxShown = 60;
  let diagState: {
    kind: 'basic-skip' | 'tier-unlock';
    targetTier: PyramidTier;
    items: BandDictWord[];
    idx: number;
    passed: BandDictWord[];
    failed: BandDictWord[];
    picked: string | null;
    done: boolean;
  } | null = null;
  let toastVi = '';

  const buildUnitHref = (u: PyramidUnit) =>
    `#/pyramid-lesson/${mode}/${goalId}/${u.unitIndex}?level=${level}`;

  const syncUrl = () => {
    try {
      if (typeof window !== 'undefined' && window.history?.replaceState) {
        window.history.replaceState(null, '', `#/pyramid?mode=${mode}&goal=${goalId}&level=${level}`);
      }
    } catch {
      // ignore sandboxed history
    }
  };

  const onEscapeKey = (ev: KeyboardEvent) => {
    if (ev.key === 'Escape' && diagState) {
      diagState = null;
      render();
    }
  };
  if (typeof window !== 'undefined') window.addEventListener('keydown', onEscapeKey);

  const render = () => {
    const prevSearchEl = body.querySelector<HTMLInputElement>('[data-pyr-search]');
    const restoreSearchFocus = Boolean(prevSearchEl && document.activeElement === prevSearchEl);
    const caretStart = prevSearchEl?.selectionStart ?? null;
    const caretEnd = prevSearchEl?.selectionEnd ?? null;
    const plan = compilePyramidCurriculum(allWords, { mode, goalId, level });
    const masteredWords = mergeSrsMasteredWords(getMasteredPyramidWords(), allCards);
    const verifiedChars = getVerifiedKnownChars();
    const unlockedTiers = getUnlockedPyramidTiers();
    const locks = evaluatePyramidTierLocks(plan, masteredWords, verifiedChars, unlockedTiers);
    const nextUnit = findNextPyramidUnit(plan, masteredWords, verifiedChars);

    const basicRemaining = plan.assumedBasicCandidates.filter(
      (w) => !masteredWords.has(w.h) && !verifiedChars.has(w.h),
    );
    const totalDoneUnits = plan.units.filter((u) => isPyramidUnitDone(u, masteredWords, verifiedChars)).length;
    const totalPct = plan.totalUnits > 0 ? Math.min(100, Math.round((totalDoneUnits / plan.totalUnits) * 100)) : 0;

    if (!plan.tiers.some((t) => t.tier === activeTierFilter)) {
      activeTierFilter = plan.tiers[0]?.tier ?? 1;
    }
    const tierLock = locks[activeTierFilter];
    const qNorm = searchQ.trim().toLowerCase();
    const filteredUnits = plan.units.filter((u) => {
      if (u.tier !== activeTierFilter) return false;
      if (!qNorm) return true;
      return u.words.some(
        (w) =>
          w.h.includes(qNorm) ||
          (w.t ? w.t.includes(qNorm) : false) ||
          formatHanziForDisplay(w.h).includes(qNorm) ||
          w.p.toLowerCase().includes(qNorm) ||
          w.v.toLowerCase().includes(qNorm),
      );
    });
    const shownUnits = filteredUnits.slice(0, maxShown);

    const startDiag = (kind: 'basic-skip' | 'tier-unlock', targetTier: PyramidTier) => {
      const pool =
        kind === 'basic-skip'
          ? basicRemaining
          : plan.units
              .filter((u) => u.tier === Math.max(1, targetTier - 1) && !isPyramidUnitDone(u, masteredWords, verifiedChars))
              .flatMap((u) => u.words);
      if (pool.length === 0) return;
      const sample: BandDictWord[] = [];
      const step = Math.max(1, Math.floor(pool.length / 5));
      for (let i = 0; i < pool.length && sample.length < 5; i += step) {
        sample.push(pool[i]);
      }
      if (sample.length < 5) {
        for (const w of pool) {
          if (!sample.some((x) => x.h === w.h)) sample.push(w);
          if (sample.length >= 5) break;
        }
      }
      diagState = {
        kind,
        targetTier,
        items: sample,
        idx: 0,
        passed: [],
        failed: [],
        picked: null,
        done: false,
      };
      render();
    };

    const diagModalHtml = (() => {
      if (!diagState) return '';
      const ds = diagState;
      if (ds.done) {
        const passAll = ds.failed.length === 0 || ds.passed.length >= Math.max(4, ds.items.length - 1);
        return `
          <div class="yw-guidebook-modal" style="position:fixed;inset:0;z-index:80;background:rgba(15,23,42,0.55);display:flex;align-items:center;justify-content:center;padding:16px;">
            <div class="clay-card" style="max-width:480px;width:100%;max-height:90vh;overflow-y:auto;padding:22px 24px;background:var(--ac-surface);">
              <div class="yw-room-pill" style="margin-bottom:8px;">Kết quả kiểm tra nhanh</div>
              <h2 style="margin:0 0 8px;font-size:20px;font-weight:900;color:var(--ac-ink);">Đúng ${ds.passed.length}/${ds.items.length} chữ</h2>
              <p style="margin:0 0 14px;font-size:13.5px;color:var(--ac-muted);line-height:1.5;">
                ${
                  ds.kind === 'basic-skip'
                    ? ds.passed.length > 0
                      ? `Đã đánh dấu biết ${ds.passed.length} chữ (${ds.passed.map((x) => x.h).join(' · ')}) — ${ds.failed.length} chữ chưa vững vẫn giữ lại ở Tầng 1 để học chắc!`
                      : 'Chưa chữ nào đạt nên giữ nguyên toàn bộ ở Tầng 1 để bạn học chắc nền tảng.'
                    : passAll
                      ? `Vượt ngưỡng! Tầng ${ds.targetTier} đã được mở khóa.`
                      : `Chưa đủ ngưỡng mở khóa Tầng ${ds.targetTier} (cần >= 4/5 chữ đúng). Hãy hoàn thành tiếp Tầng ${ds.targetTier - 1} nhé!`
                }
              </p>
              <button type="button" class="btn btn-comm" style="width:100%;" data-pyr-diag-close>Đóng &amp; cập nhật lộ trình</button>
            </div>
          </div>
        `;
      }
      const cur = ds.items[ds.idx];
      const distractors = pickDiagDistractors(cur, allWords, ds.idx + 1);
      const options = [cur.v.trim(), ...distractors].sort((a, b) => ((a.length + ds.idx) % 5) - ((b.length + ds.idx) % 5));
      return `
        <div class="yw-guidebook-modal" data-pyr-diag-backdrop style="position:fixed;inset:0;z-index:80;background:rgba(15,23,42,0.55);display:flex;align-items:center;justify-content:center;padding:16px;">
          <div class="clay-card" style="max-width:500px;width:100%;max-height:90vh;overflow-y:auto;padding:22px 24px;background:var(--ac-surface);">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
              <span class="yw-room-pill" style="font-size:11px;">${ds.kind === 'basic-skip' ? 'Kiểm tra chữ cơ bản' : `Kiểm tra vượt Tầng ${ds.targetTier}`} · ${ds.idx + 1}/${ds.items.length}</span>
              <button type="button" class="btn btn-sm btn-soft" data-pyr-diag-close>Đóng</button>
            </div>
            <div class="hanzi" style="font-size:44px;font-weight:900;text-align:center;color:var(--ac-ink);margin:8px 0 4px;">${escapeHtml(formatHanziForDisplay(cur.h))}</div>
            <div style="font-size:12.5px;color:var(--ac-muted);text-align:center;margin-bottom:14px;">Chọn nghĩa đúng (không hiện Pinyin để đo nhận mặt chữ thật):</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              ${options
                .map((opt) => {
                  const chosen = ds.picked === opt;
                  const right = opt === cur.v.trim();
                  const border = ds.picked
                    ? right
                      ? 'var(--ac-brand)'
                      : chosen
                        ? 'var(--ac-err)'
                        : 'var(--ac-border)'
                    : 'var(--ac-border-strong)';
                  const bg = ds.picked
                    ? right
                      ? 'var(--ac-brand-soft)'
                      : chosen
                        ? 'var(--ac-err-soft)'
                        : 'var(--ac-surface)'
                    : 'var(--ac-surface)';
                  return `<button type="button" class="clay-card" data-pyr-diag-opt="${escapeHtml(opt)}" ${ds.picked ? 'disabled' : ''} style="padding:11px 12px;text-align:left;cursor:${ds.picked ? 'default' : 'pointer'};border:1.5px solid ${border};background:${bg};color:var(--ac-ink);font-size:13.5px;font-weight:700;">${escapeHtml(formatConciseOptionGloss(opt))}</button>`;
                })
                .join('')}
            </div>
            ${
              ds.picked
                ? `<div style="margin-top:12px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                    <span style="font-size:13px;font-weight:800;color:var(--ac-ink);">${ds.picked === cur.v.trim() ? 'Đúng!' : `Chưa đúng — đáp án: ${escapeHtml(cur.v)} (${escapeHtml(cur.p)})`}</span>
                    <button type="button" class="btn btn-sm btn-comm" data-pyr-diag-next>${ds.idx + 1 < ds.items.length ? 'Câu tiếp →' : 'Hoàn tất'}</button>
                  </div>`
                : ''
            }
          </div>
        </div>
      `;
    })();

    body.innerHTML = `
      <div style="max-width:960px;margin:0 auto;" data-pyramid-path-screen>
        <section class="clay-card" style="padding:18px 20px;margin-bottom:14px;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
            <div style="flex:1;min-width:240px;">
              <div style="font-size:11.5px;font-weight:800;color:var(--ac-brand-text);text-transform:uppercase;letter-spacing:0.04em;">
                Kim Tự Tháp Cứng 1 → 2 → 3 → 4+ · Bao đóng chữ gốc 100%
              </div>
              <h1 style="margin:4px 0 5px;font-size:22px;font-weight:900;color:var(--ac-ink);">
                ${escapeHtml(plan.goalLabelVi)}
              </h1>
              <div style="font-size:13px;color:var(--ac-muted);line-height:1.5;">
                Học trọn bộ <strong>${plan.tiers[0]?.wordCount.toLocaleString('vi-VN') ?? 0} chữ đơn (1 chữ)</strong> rồi mới mở từ 2 chữ → cụm 3 chữ → 4+ chữ.
                Đã khóa <strong>${plan.prerequisiteClosedCount.toLocaleString('vi-VN')}</strong> từ ghép 0 chữ lạ (<strong>${plan.boundMorphemeWordCount.toLocaleString('vi-VN')}</strong> từ có chữ phụ thuộc đẩy xuống cuối tầng kèm tách hình vị).
              </div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
              <a href="#/path" class="btn btn-sm btn-soft">← Lộ trình chính</a>
              ${
                nextUnit
                  ? `<a href="${escapeHtml(buildUnitHref(nextUnit))}" class="btn btn-sm btn-comm">Học tiếp Bài ${nextUnit.unitIndex} (Tầng ${nextUnit.tier}) →</a>`
                  : ''
              }
            </div>
          </div>

          <div style="margin-top:12px;">
            <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:700;color:var(--ac-muted);margin-bottom:4px;">
              <span>Tiến độ chung: ${totalDoneUnits}/${plan.totalUnits} bài (${totalPct}%)</span>
              <span>Tổng: ${plan.totalWords.toLocaleString('vi-VN')} từ</span>
            </div>
            <div style="height:7px;border-radius:999px;background:var(--ac-bg-soft);overflow:hidden;">
              <div style="height:100%;width:${Math.max(1, totalPct)}%;background:var(--ac-brand);border-radius:999px;"></div>
            </div>
          </div>

          <div style="margin-top:14px;display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
            <span style="font-size:12px;font-weight:800;color:var(--ac-muted);margin-right:4px;">Nhu cầu:</span>
            ${allowedGoals.map((gid) => {
              const p = GOAL_PYRAMID_PROFILES[gid];
              const active = mode === 'goal' && goalId === gid;
              return `<button type="button" class="btn btn-sm ${active ? 'btn-comm' : 'btn-soft'}" data-pyr-goal="${gid}">${escapeHtml(p.shortVi)}</button>`;
            }).join('')}
            ${
              !isChild7To11
                ? `<button type="button" class="btn btn-sm ${mode === 'global' ? 'btn-comm' : 'btn-soft'}" data-pyr-global>Toàn kho 11.533 từ</button>`
                : ''
            }
            <button type="button" class="btn btn-sm btn-soft" data-pyr-toggle-script style="margin-left:auto;">
              Chữ: ${getHanziScriptMode() === 'traditional' ? 'Phồn thể' : 'Giản thể'}
            </button>
          </div>

          <div style="margin-top:9px;display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
            <span style="font-size:12px;font-weight:800;color:var(--ac-muted);margin-right:4px;">Trình độ:</span>
            ${(isChild7To11 ? [1, 2] : [1, 2, 3, 4, 5])
              .map(
                (lv) =>
                  `<button type="button" class="btn btn-sm ${level === lv ? 'btn-comm' : 'btn-soft'}" data-pyr-level="${lv}" style="padding:4px 10px;">${lv}. ${escapeHtml(LEVEL_LABELS[lv])}</button>`,
              )
              .join('')}
          </div>
        </section>

        ${
          toastVi
            ? `<div class="clay-card" style="padding:10px 14px;margin-bottom:12px;border:1.5px solid var(--ac-brand);background:var(--ac-brand-soft);font-size:13px;font-weight:700;color:var(--ac-ink);">${escapeHtml(toastVi)}</div>`
            : ''
        }

        ${
          level >= 2 && basicRemaining.length > 0
            ? `<section class="clay-card" data-pyr-level-banner style="padding:14px 18px;margin-bottom:14px;background:var(--ac-surface-soft);border:1.5px solid var(--ac-brand);display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
                <div style="flex:1;min-width:220px;">
                  <div style="font-size:13.5px;font-weight:900;color:var(--ac-ink);">Bạn đang chọn trình độ "${escapeHtml(LEVEL_LABELS[level])}"</div>
                  <div style="font-size:12.5px;color:var(--ac-muted);margin-top:2px;">
                    Còn <strong>${basicRemaining.length} chữ đơn cơ bản</strong> (${escapeHtml(basicRemaining.slice(0, 8).map((x) => x.h).join(' · '))}…).
                    Yubao <strong>không tự bỏ qua mù</strong> — làm nhanh 5 chữ để xác nhận chữ nào bạn thật sự biết, chữ chưa vững vẫn giữ lại ở Tầng 1.
                  </div>
                </div>
                <button type="button" class="btn btn-sm btn-comm" data-pyr-open-basic-diag>Kiểm tra nhanh 5 chữ →</button>
              </section>`
            : ''
        }

        <!-- 4 Tầng Kim Tự Tháp -->
        <section style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,195px),1fr));gap:10px;margin-bottom:14px;">
          ${plan.tiers
            .map((t) => {
              const tUnits = plan.units.filter((u) => u.tier === t.tier);
              const tDone = tUnits.filter((u) => isPyramidUnitDone(u, masteredWords, verifiedChars)).length;
              const lk = locks[t.tier];
              const pct = tUnits.length > 0 ? Math.round((tDone / tUnits.length) * 100) : 0;
              const selected = activeTierFilter === t.tier;
              return `
                <button type="button" class="clay-card" data-pyr-tier="${t.tier}" style="padding:13px 14px;text-align:left;cursor:pointer;border:1.5px solid ${selected ? 'var(--ac-brand)' : 'var(--ac-border)'};background:${selected ? 'var(--ac-brand-soft)' : 'var(--ac-surface)'};display:flex;flex-direction:column;gap:5px;">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;width:100%;">
                    <span style="font-size:11.5px;font-weight:900;color:var(--ac-brand-text);">Tầng ${t.tier} · ${escapeHtml(t.shortLabelVi)}</span>
                    <span style="font-size:11px;font-weight:800;color:${lk.locked ? 'var(--ac-muted)' : 'var(--ac-brand-text)'};">${lk.locked ? 'Đang khóa' : `${pct}%`}</span>
                  </div>
                  <div style="font-size:15px;font-weight:900;color:var(--ac-ink);">${t.wordCount.toLocaleString('vi-VN')} từ · ${t.unitCount} bài</div>
                  <div style="font-size:11px;color:var(--ac-muted);">${t.tier === 1 ? 'Nền tảng bắt buộc' : `0 chữ lạ: ${t.pureWordCount} · phụ thuộc: ${t.boundWordCount}`}</div>
                  <div style="height:5px;border-radius:999px;background:var(--ac-bg-soft);overflow:hidden;width:100%;margin-top:2px;">
                    <div style="height:100%;width:${Math.max(2, pct)}%;background:var(--ac-brand);border-radius:999px;"></div>
                  </div>
                </button>
              `;
            })
            .join('')}
        </section>

        ${
          tierLock?.locked
            ? `<section class="clay-card" data-pyr-tier-locked="${activeTierFilter}" style="padding:18px 20px;margin-bottom:14px;border:1.5px solid var(--ac-border-strong);background:var(--ac-surface-soft);display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
                <div style="flex:1;min-width:220px;">
                  <div style="font-size:14.5px;font-weight:900;color:var(--ac-ink);">Tầng ${activeTierFilter} đang khóa để giữ đúng kim tự tháp</div>
                  <div style="font-size:13px;color:var(--ac-muted);margin-top:3px;">${escapeHtml(tierLock.reasonVi)}</div>
                </div>
                <button type="button" class="btn btn-sm btn-comm" data-pyr-open-tier-diag="${activeTierFilter}">Kiểm tra vượt Tầng ${activeTierFilter}</button>
              </section>`
            : ''
        }

        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
          <div style="font-size:14px;font-weight:800;color:var(--ac-ink);">
            Danh sách Tầng ${activeTierFilter} (${filteredUnits.length} bài)
          </div>
          <input type="search" value="${escapeHtml(searchQ)}" data-pyr-search placeholder="Tìm chữ Hán, pinyin, nghĩa..." style="padding:7px 12px;border-radius:10px;border:1.5px solid var(--ac-border);background:var(--ac-surface);color:var(--ac-ink);font-size:13px;min-width:210px;" />
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:10px;">
          ${shownUnits
            .map((u) => {
              const done = isPyramidUnitDone(u, masteredWords, verifiedChars);
              const bridgeBadge =
                u.bridgeChars.length > 0 && u.bridgeFromUnitIndex
                  ? `<span style="font-size:11px;font-weight:700;color:var(--ac-brand-text);background:var(--ac-brand-soft);padding:2px 7px;border-radius:999px;">Nối Bài ${u.bridgeFromUnitIndex}: ${escapeHtml(u.bridgeChars.join('·'))}</span>`
                  : '';
              const phaseBadge =
                u.tier >= 2
                  ? u.phase === 'pure'
                    ? `<span style="font-size:10.5px;font-weight:800;color:var(--ac-brand-text);">0 chữ lạ</span>`
                    : `<span style="font-size:10.5px;font-weight:800;color:var(--ac-muted);">Có chữ phụ thuộc</span>`
                  : u.isBasicCandidateUnit && level >= 2
                    ? `<span style="font-size:10.5px;font-weight:800;color:var(--ac-muted);">Cơ bản</span>`
                    : '';
              return `
                <article class="clay-card" style="padding:13px 15px;display:flex;flex-direction:column;gap:7px;opacity:${tierLock?.locked ? '0.68' : '1'};">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
                    <span style="font-size:12px;font-weight:900;color:var(--ac-ink);">Bài ${u.unitIndex} · ${u.tierUnitIndex}/${u.tierTotalUnits}</span>
                    <div style="display:flex;gap:6px;align-items:center;">
                      ${phaseBadge}
                      ${done ? `<span style="font-size:11px;font-weight:800;color:var(--ac-brand-text);">Đã xong</span>` : ''}
                    </div>
                  </div>
                  <div class="hanzi" style="font-size:20px;font-weight:800;color:var(--ac-ink);line-height:1.35;">
                    ${escapeHtml(u.words.map((w) => formatHanziForDisplay(w.h)).join(' · '))}
                  </div>
                  <div style="font-size:11.5px;color:var(--ac-muted);line-height:1.35;">
                    ${escapeHtml(u.words.map((w) => `${w.h}: ${w.v.split(/[;,]/)[0].trim()}`).slice(0, 3).join(' · '))}
                  </div>
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-top:auto;padding-top:4px;">
                    ${bridgeBadge || '<span></span>'}
                    ${
                      tierLock?.locked
                        ? `<span style="font-size:11.5px;font-weight:700;color:var(--ac-muted);">Khóa</span>`
                        : `<a href="${escapeHtml(buildUnitHref(u))}" class="btn btn-sm ${done ? 'btn-soft' : 'btn-comm'}" style="padding:4px 12px;">${done ? 'Ôn lại' : 'Học →'}</a>`
                    }
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>

        ${
          filteredUnits.length > maxShown
            ? `<div style="margin-top:14px;text-align:center;">
                <button type="button" class="btn btn-soft" data-pyr-load-more>Xem thêm (${filteredUnits.length - maxShown} bài còn lại)</button>
              </div>`
            : ''
        }
      </div>
      ${diagModalHtml}
    `;

    body.querySelectorAll<HTMLButtonElement>('[data-pyr-goal]').forEach((b) => {
      b.addEventListener('click', () => {
        mode = 'goal';
        goalId = (b.dataset.pyrGoal as LearningGoalId) || 'travel_crash';
        if (goalId === 'taiwan_trad') setHanziScriptMode('traditional');
        activeTierFilter = 1;
        maxShown = 60;
        toastVi = goalId === 'taiwan_trad' ? 'Đã chuyển sang hiển thị chữ Phồn thể (có thể đổi lại ở nút Chữ).' : '';
        syncUrl();
        render();
      });
    });
    body.querySelector('[data-pyr-toggle-script]')?.addEventListener('click', () => {
      const next = getHanziScriptMode() === 'traditional' ? 'simplified' : 'traditional';
      setHanziScriptMode(next);
      render();
    });
    body.querySelector('[data-pyr-global]')?.addEventListener('click', () => {
      mode = 'global';
      goalId = 'hsk_full';
      activeTierFilter = 1;
      maxShown = 60;
      toastVi = '';
      syncUrl();
      render();
    });
    body.querySelectorAll<HTMLButtonElement>('[data-pyr-level]').forEach((b) => {
      b.addEventListener('click', () => {
        level = Number(b.dataset.pyrLevel) || 1;
        toastVi = '';
        syncUrl();
        render();
      });
    });
    body.querySelectorAll<HTMLButtonElement>('[data-pyr-tier]').forEach((b) => {
      b.addEventListener('click', () => {
        activeTierFilter = (Number(b.dataset.pyrTier) || 1) as PyramidTier;
        maxShown = 60;
        render();
      });
    });
    body.querySelector<HTMLInputElement>('[data-pyr-search]')?.addEventListener('input', (ev) => {
      searchQ = (ev.target as HTMLInputElement).value;
      render();
    });
    body.querySelector('[data-pyr-load-more]')?.addEventListener('click', () => {
      maxShown += 80;
      render();
    });
    body.querySelector('[data-pyr-open-basic-diag]')?.addEventListener('click', () => {
      startDiag('basic-skip', 1);
    });
    body.querySelectorAll<HTMLButtonElement>('[data-pyr-open-tier-diag]').forEach((b) => {
      b.addEventListener('click', () => {
        startDiag('tier-unlock', (Number(b.dataset.pyrOpenTierDiag) || 2) as PyramidTier);
      });
    });
    body.querySelectorAll<HTMLButtonElement>('[data-pyr-diag-opt]').forEach((b) => {
      b.addEventListener('click', () => {
        if (!diagState || diagState.picked) return;
        const opt = b.dataset.pyrDiagOpt || '';
        const cur = diagState.items[diagState.idx];
        diagState.picked = opt;
        if (opt === cur.v.trim()) {
          diagState.passed.push(cur);
          audioService.playSfx('ok');
        } else {
          diagState.failed.push(cur);
          audioService.playSfx('err');
        }
        render();
      });
    });
    body.querySelector('[data-pyr-diag-next]')?.addEventListener('click', () => {
      if (!diagState) return;
      if (diagState.idx + 1 < diagState.items.length) {
        diagState.idx += 1;
        diagState.picked = null;
      } else {
        diagState.done = true;
        if (diagState.kind === 'basic-skip' && diagState.passed.length > 0) {
          markVerifiedKnownChars(diagState.passed.map((w) => w.h));
          toastVi = `Đã xác nhận biết ${diagState.passed.length} chữ cơ bản — các chữ chưa đúng vẫn giữ lại ở Tầng 1!`;
        } else if (
          diagState.kind === 'tier-unlock' &&
          (diagState.failed.length === 0 || diagState.passed.length >= Math.max(4, diagState.items.length - 1))
        ) {
          unlockPyramidTierByDiagnostic(diagState.targetTier);
          toastVi = `Đã mở khóa Tầng ${diagState.targetTier}!`;
        }
      }
      render();
    });
    body.querySelectorAll('[data-pyr-diag-close]').forEach((b) => {
      b.addEventListener('click', () => {
        diagState = null;
        render();
      });
    });
    body.querySelector('[data-pyr-diag-backdrop]')?.addEventListener('click', (ev) => {
      if (ev.target === ev.currentTarget) {
        diagState = null;
        render();
      }
    });
    if (restoreSearchFocus) {
      const nextSearchEl = body.querySelector<HTMLInputElement>('[data-pyr-search]');
      if (nextSearchEl) {
        nextSearchEl.focus();
        if (caretStart !== null && caretEnd !== null) {
          try {
            nextSearchEl.setSelectionRange(caretStart, caretEnd);
          } catch {
            // ignore unsupported input selection
          }
        }
      }
    }
  };

  render();
  return () => {
    if (typeof window !== 'undefined') window.removeEventListener('keydown', onEscapeKey);
    stopLangSpeech();
    audioService.stop();
  };
}

export async function renderPyramidLessonScreen(
  root: HTMLElement,
  modeParam: string,
  goalParam: string,
  unitNum: number,
  query?: URLSearchParams,
): Promise<() => void> {
  const mode: PyramidScopeMode = modeParam === 'global' ? 'global' : 'goal';
  const goalId: LearningGoalId =
    goalParam === 'hsk_full' ? 'hsk_full' : normalizeLearningGoal(goalParam);
  const level = Math.max(1, Math.min(5, Number(query?.get('level')) || 1));

  const [progress, settings, allWords, dictChars, allCards] = await Promise.all([
    ensureProgress(),
    ensureSettings(),
    loadTenBandDictionaryWords(),
    loadTenBandDictionaryChars(),
    getAllCards().catch(() => []),
    preloadLangAudioManifest('zh').catch(() => null),
  ]);
  const body = renderAppShell({ root, lang: 'zh', progress, settings });
  const activeAgeBand = resolveEffectiveAgeBand(settings);
  const isChild7To11 = activeAgeBand === '7-11';
  if (isChild7To11 && (mode === 'global' || !CHILD_7_11_GOAL_ORDER.includes(goalId))) {
    body.innerHTML = `
      <section class="clay-card" data-pyr-child-goal-blocked="1" style="padding:24px 26px;max-width:560px;margin:24px auto;text-align:center;">
        <div class="yw-room-pill" style="margin-bottom:10px;">Chế độ Học sinh 7–11 tuổi</div>
        <h1 style="margin:0 0 8px;font-size:20px;font-weight:900;color:var(--ac-ink);">Mục tiêu này dành cho người lớn</h1>
        <p style="margin:0 0 18px;font-size:13.5px;color:var(--ac-muted);line-height:1.55;">Hồ sơ 7–11 tuổi chỉ mở các mục tiêu Trẻ em, Đời sống và Du lịch để giữ từ vựng vừa sức và an toàn.</p>
        <a href="#/pyramid?mode=goal&goal=kids&level=1" class="btn btn-comm">Mở Kim Tự Tháp Trẻ em →</a>
      </section>
    `;
    return () => {};
  }
  const plan = compilePyramidCurriculum(allWords, { mode, goalId, level });
  const safeUnitIdx = Math.max(1, Math.min(plan.units.length, Math.round(unitNum || 1)));
  const unit = plan.units[safeUnitIdx - 1];
  const backHref = `#/pyramid?mode=${mode}&goal=${goalId}&level=${level}`;

  if (!unit) {
    body.innerHTML = `
      <section class="clay-card" style="padding:24px;max-width:560px;margin:24px auto;text-align:center;">
        <h1 style="margin:0 0 8px;font-size:20px;font-weight:900;color:var(--ac-ink);">Không tìm thấy bài học Kim Tự Tháp</h1>
        <a href="${escapeHtml(backHref)}" class="btn btn-comm">← Về Kim Tự Tháp</a>
      </section>
    `;
    return () => {};
  }

  // Khóa tầng cứng cả ở runtime (chặn đi thẳng URL #/pyramid-lesson/... vào Tầng 2/3/4 khi chưa xong Tầng 1!)
  const masteredInit = mergeSrsMasteredWords(getMasteredPyramidWords(), allCards);
  const verifiedInit = getVerifiedKnownChars();
  const tierLocksInit = evaluatePyramidTierLocks(plan, masteredInit, verifiedInit, getUnlockedPyramidTiers());
  const curLock = tierLocksInit[unit.tier];
  if (curLock?.locked) {
    const fallbackUnit = findNextPyramidUnit(plan, masteredInit, verifiedInit);
    const fallbackHref = fallbackUnit
      ? `#/pyramid-lesson/${mode}/${goalId}/${fallbackUnit.unitIndex}?level=${level}`
      : backHref;
    body.innerHTML = `
      <section class="clay-card" data-pyr-runtime-locked="${unit.tier}" style="padding:24px 26px;max-width:580px;margin:24px auto;text-align:center;">
        <div class="yw-room-pill" style="margin-bottom:10px;">Khóa Kim Tự Tháp · Tầng ${unit.tier}</div>
        <h1 style="margin:0 0 8px;font-size:21px;font-weight:900;color:var(--ac-ink);">Chưa mở khóa Tầng ${unit.tier}</h1>
        <p style="margin:0 0 18px;font-size:13.5px;color:var(--ac-muted);line-height:1.55;">${escapeHtml(curLock.reasonVi)}</p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
          <a href="${escapeHtml(fallbackHref)}" class="btn btn-comm">${fallbackUnit ? `Học tiếp Bài ${fallbackUnit.unitIndex} (Tầng ${fallbackUnit.tier}) →` : 'Về Kim Tự Tháp'}</a>
          <a href="${escapeHtml(backHref)}" class="btn btn-soft">Mở Kim Tự Tháp để kiểm tra vượt tầng</a>
        </div>
      </section>
    `;
    return () => {};
  }

  const singleDictMap = new Map<string, BandDictWord>();
  for (const w of allWords) {
    if (w.h.length === 1 && !singleDictMap.has(w.h)) singleDictMap.set(w.h, w);
  }
  const singleCharLookup = buildEnrichedSingleCharLookup(allWords, dictChars);
  const { taughtWords, taughtChars } = getCumulativeTaughtPyramidContext(
    plan,
    unit.unitIndex,
    masteredInit,
    verifiedInit,
    singleDictMap,
  );
  const taughtSingleSet = new Set<string>(taughtWords.filter((w) => w.h.length === 1).map((w) => w.h));
  const questions = buildBandQuestions(unit.words, taughtWords, taughtChars);

  let phase: 'intro' | 'quiz' | 'done' = 'intro';
  let qIdx = 0;
  let correctCount = 0;
  let pickedAnswer: string | null = null;
  let showPinyin = unit.tier <= 2;
  let saved = false;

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

  const finishAndSave = async () => {
    if (saved) return;
    saved = true;
    markPyramidWordsMastered(unit.words.map((w) => w.h));
    for (const w of unit.words) {
      await addCardToSrs({
        itemId: `pyr-${w.h}`,
        facet: 'vocab',
        hanzi: w.h,
        pinyin: w.p,
        meaningVi: w.v,
        audio: w.a,
        example: w.ex?.[0] ? { hanzi: w.ex[0].h, pinyin: w.ex[0].p, vi: w.ex[0].v } : undefined,
        tags: ['zh', `pyramid-t${unit.tier}`, goalId],
      }).catch(() => {});
    }
    await recordStudyActivity({
      completedLessonId: `pyr:${mode}:${goalId}:u${unit.unitIndex}`,
      xpEarned: 25 + correctCount * 3,
      source: 'lesson',
      activityKey: `pyr:${mode}:${goalId}:u${unit.unitIndex}`,
    }).catch(() => {});
  };

  const render = () => {
    if (phase === 'intro') {
      body.innerHTML = `
        <div style="max-width:820px;margin:0 auto;">
          <section class="clay-card" style="padding:18px 20px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
            <div>
              <div style="font-size:11.5px;font-weight:800;color:var(--ac-brand-text);text-transform:uppercase;">
                ${escapeHtml(plan.goalLabelVi)} · Tầng ${unit.tier} (${unit.tier === 1 ? '100% 1 chữ' : unit.tier === 2 ? '100% 2 chữ' : unit.tier === 3 ? '100% 3 chữ' : '100% 4+ chữ'})
              </div>
              <h1 style="margin:3px 0 0;font-size:21px;font-weight:900;color:var(--ac-ink);">Bài ${unit.unitIndex}/${plan.totalUnits} · (${unit.tierUnitIndex}/${unit.tierTotalUnits} Tầng ${unit.tier})</h1>
              ${
                unit.bridgeChars.length > 0 && unit.bridgeFromUnitIndex
                  ? `<div style="font-size:12.5px;color:var(--ac-brand-text);font-weight:700;margin-top:4px;">Cầu nối từ Bài ${unit.bridgeFromUnitIndex}: ${escapeHtml(unit.bridgeChars.join(' · '))}</div>`
                  : ''
              }
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <a href="${escapeHtml(backHref)}" class="btn btn-sm btn-soft">← Kim Tự Tháp</a>
              <button type="button" class="btn btn-sm btn-comm" data-pyr-start-quiz>Bắt đầu luyện (${questions.length} câu) →</button>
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
                      return `<div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:6px;">
                        ${chips
                          .map(
                            (c) => `<span style="display:inline-flex;align-items:center;gap:5px;padding:3px 8px;border-radius:8px;background:var(--ac-bg-soft);border:1px solid ${c.isTaughtSingle ? 'var(--ac-brand)' : 'var(--ac-border)'};font-size:11.5px;color:var(--ac-ink-2);">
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
                    <button type="button" class="btn btn-sm btn-listen" data-pyr-play="${idx}|1">Nghe 1.0×</button>
                    <button type="button" class="btn btn-sm btn-soft" data-pyr-play="${idx}|0.75">Chậm 0.75×</button>
                  </div>
                </div>
                ${renderArticulationCoachHtml(w.h, w.p)}
              </article>
            `,
              )
              .join('')}
          </div>

          <button type="button" class="btn btn-comm" data-pyr-start-quiz style="width:100%;min-height:46px;font-size:15px;">
            Bắt đầu luyện tập ${unit.words.length} từ vừa học (${questions.length} câu) →
          </button>
        </div>
      `;

      body.querySelectorAll<HTMLButtonElement>('[data-pyr-play]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const [iStr, rStr] = (btn.dataset.pyrPlay || '').split('|');
          const w = unit.words[Number(iStr)];
          if (w) playWord(w, Number(rStr) || 1);
        });
      });
      body.querySelectorAll<HTMLButtonElement>('[data-pyr-start-quiz]').forEach((btn) => {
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
              <span style="font-size:12.5px;font-weight:800;color:var(--ac-brand-text);">Tầng ${unit.tier} · Bài ${unit.unitIndex} · Câu ${qIdx + 1}/${questions.length}</span>
              <div style="display:flex;gap:8px;align-items:center;">
                <button type="button" class="btn btn-sm btn-soft" data-pyr-toggle-py>Pinyin: ${showPinyin ? 'Bật' : 'Tắt'}</button>
                <a href="${escapeHtml(backHref)}" class="btn btn-sm btn-soft">Thoát</a>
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
              <button type="button" class="btn btn-sm btn-listen" data-pyr-quiz-audio>Nghe phát âm</button>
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
                    <button type="button" class="clay-card" data-pyr-opt="${escapeHtml(opt)}" ${pickedAnswer ? 'disabled' : ''} style="padding:14px 16px;text-align:left;cursor:${pickedAnswer ? 'default' : 'pointer'};border:1.5px solid ${border};background:${bg};color:var(--ac-ink);font-size:${q.kind === 'hanzi-to-vi' ? '14.5px' : '20px'};font-weight:800;">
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
                    <button type="button" class="btn btn-sm btn-comm" data-pyr-next-q>
                      ${qIdx + 1 < questions.length ? 'Câu tiếp theo →' : 'Hoàn thành bài học →'}
                    </button>
                  </div>`
                : ''
            }
          </section>
        </div>
      `;

      body.querySelector('[data-pyr-toggle-py]')?.addEventListener('click', () => {
        showPinyin = !showPinyin;
        render();
      });
      body.querySelector('[data-pyr-quiz-audio]')?.addEventListener('click', () => {
        playWord(q.word, 1);
      });
      body.querySelectorAll<HTMLButtonElement>('[data-pyr-opt]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (pickedAnswer) return;
          pickedAnswer = btn.dataset.pyrOpt || '';
          if (pickedAnswer === q.correctAnswer) {
            correctCount += 1;
            audioService.playSfx('ok');
          } else {
            audioService.playSfx('err');
          }
          render();
        });
      });
      body.querySelector('[data-pyr-next-q]')?.addEventListener('click', async () => {
        if (qIdx + 1 < questions.length) {
          qIdx += 1;
          pickedAnswer = null;
          render();
          playWord(questions[qIdx].word, 1);
        } else {
          await finishAndSave();
          phase = 'done';
          render();
        }
      });
      return;
    }

    // Dùng findNextPyramidUnit sau khi lưu để không bao giờ trỏ nhảy vào Tầng 2 khi còn sót bài Tầng 1!
    const freshMastered = mergeSrsMasteredWords(getMasteredPyramidWords(), allCards);
    const nextUnit = findNextPyramidUnit(plan, freshMastered, getVerifiedKnownChars());
    const nextHref = nextUnit
      ? `#/pyramid-lesson/${mode}/${goalId}/${nextUnit.unitIndex}?level=${level}`
      : backHref;
    const accPct = Math.round((correctCount / Math.max(1, questions.length)) * 100);
    body.innerHTML = `
      <section class="clay-card" style="padding:26px 28px;max-width:640px;margin:16px auto;text-align:center;">
        <div class="yw-room-pill" style="margin-bottom:10px;">Hoàn thành Tầng ${unit.tier} · Bài ${unit.unitIndex}/${plan.totalUnits}</div>
        <h1 style="margin:0 0 8px;font-size:24px;font-weight:900;color:var(--ac-ink);">Đạt ${correctCount}/${questions.length} câu (${accPct}%)</h1>
        <p style="margin:0 0 18px;font-size:14px;color:var(--ac-muted);line-height:1.55;">
          Đã lưu <strong>${unit.words.length} từ</strong> vào bộ nhớ Kim Tự Tháp (dùng chung mọi mục tiêu) &amp; Ôn tập thông minh FSRS.
        </p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
          <a href="${escapeHtml(nextHref)}" class="btn btn-comm">${nextUnit ? `Học tiếp Bài ${nextUnit.unitIndex} (Tầng ${nextUnit.tier}) →` : 'Về Kim Tự Tháp'}</a>
          <a href="${escapeHtml(backHref)}" class="btn btn-soft">Danh sách bài</a>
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
