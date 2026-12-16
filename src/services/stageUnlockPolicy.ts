/**
 * Luật mở khoá Chặng 1–4 thống nhất toàn ứng dụng (`stageUnlockPolicy.ts` — Cụm H #47):
 * - Dùng chung cho `LearningPathScreen` (ZH), `LangPathScreen` (EN/JA) và `MockTestScreen` (ZH/EN/JA).
 * - Chặng 1 luôn mở.
 * - Chặng S (2..4) mở khi thoả ÍT NHẤT 1 điều kiện:
 *   1. Người học xếp cấp vào Chặng >= S (`startingLevel` cho ZH, `placedStage` cho EN/JA);
 *   2. Đã đạt mốc kiểm chứng nội bộ của Chặng S-1 (`mockBestPct >= 70%` ở Chặng >= S-1);
 *   3. Đã hoàn thành >= 50% bài/chủ đề của Chặng S-1;
 *   4. Đã có ít nhất 1 bước hoàn thành thuộc Chặng S (bảo toàn tiến độ cũ).
 */
import { isChildAgeBand, resolveEffectiveAgeBand } from './ageBandPolicy';
import type { ActiveLanguage, ProgressRecord, SettingsRecord } from './db';
import { loadLangProgress } from './langProgressStore';
import { getDuoCompletedNodeKeys, getDuoCompletedUnitIds } from './mistakeBank';
import { safeScopedGetItem, safeScopedSetItem } from './storageGuard';
import { getYubaoScore } from './yubaoScore';

const TOPIC_TESTOUT_STORAGE_KEY = 'yubao-topic-testout-v1';

/** Danh sách topicId đã vượt qua bài Test Out nhảy cóc cho từng ngôn ngữ. */
export function getPassedTestOutTopics(lang: ActiveLanguage): Set<number> {
  try {
    const raw = safeScopedGetItem(TOPIC_TESTOUT_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as Partial<Record<ActiveLanguage, number[]>>;
    const arr = parsed?.[lang];
    if (!Array.isArray(arr)) return new Set();
    return new Set(arr.filter((n): n is number => typeof n === 'number' && Number.isInteger(n) && n > 0));
  } catch {
    return new Set();
  }
}

/** Ghi nhận người học đã vượt qua Test Out cho một chủ đề (mở khóa tuần tự hợp pháp). */
export function markTopicTestOutPassed(lang: ActiveLanguage, topicId: number): void {
  if (!Number.isInteger(topicId) || topicId <= 0) return;
  try {
    const raw = safeScopedGetItem(TOPIC_TESTOUT_STORAGE_KEY);
    const parsed: Partial<Record<ActiveLanguage, number[]>> = raw ? (JSON.parse(raw) as Partial<Record<ActiveLanguage, number[]>>) : {};
    const cur = new Set((parsed[lang] ?? []).filter((n) => Number.isInteger(n) && n > 0));
    cur.add(topicId);
    parsed[lang] = Array.from(cur).sort((a, b) => a - b);
    safeScopedSetItem(TOPIC_TESTOUT_STORAGE_KEY, JSON.stringify(parsed), `stageUnlock:testOut(${lang}:${topicId})`);
  } catch {
    // ignore storage quota
  }
}

export interface TopicSequenceLockResult {
  locked: boolean;
  prevRatioPct: number;
  grandfathered: boolean;
  passedTestOut: boolean;
  reasonVi: string;
}

/**
 * Thuật toán Khóa Tuần Tự 2 Lớp + Grandfathering + Test Out (Đợt 1.4):
 * - Chủ đề đầu tiên (topicIdx === 0) luôn mở.
 * - Grandfathering: mọi chủ đề đã có tiến độ (currentDoneCount > 0) không bao giờ bị khóa ngược.
 * - Người xếp cấp từ trình độ >= 2 hoặc trẻ mầm non 4-6 luôn được tự do.
 * - Người mới (level <= 1) ở Chủ đề N >= 2: mở tự động khi hoàn thành >= 70% phần lõi Chủ đề N-1
 *   hoặc khi vượt qua nút "Thi vượt cấp (Test Out)" của Chủ đề N.
 */
export function evaluateTopicSequenceLock(opts: {
  lang: ActiveLanguage;
  topicId: number;
  topicIdx: number;
  displayTopicNum: number;
  prevCoreDone: number;
  prevCoreTotal: number;
  currentDoneCount: number;
  startingLevel: number;
  isPreschool: boolean;
  isLockedByF0: boolean;
  passedTestOutSet?: ReadonlySet<number>;
}): TopicSequenceLockResult {
  const prevTotal = Math.max(1, opts.prevCoreTotal);
  const prevRatioPct = Math.min(100, Math.round((opts.prevCoreDone / prevTotal) * 100));
  if (opts.isLockedByF0 || opts.topicIdx === 0 || opts.isPreschool || opts.startingLevel >= 2) {
    return { locked: false, prevRatioPct, grandfathered: false, passedTestOut: false, reasonVi: '' };
  }
  if (opts.currentDoneCount > 0) {
    return { locked: false, prevRatioPct, grandfathered: true, passedTestOut: false, reasonVi: '' };
  }
  const passedSet = opts.passedTestOutSet ?? getPassedTestOutTopics(opts.lang);
  if (passedSet.has(opts.topicId)) {
    return { locked: false, prevRatioPct, grandfathered: false, passedTestOut: true, reasonVi: '' };
  }
  if (prevRatioPct >= 70) {
    return { locked: false, prevRatioPct, grandfathered: false, passedTestOut: false, reasonVi: '' };
  }
  return {
    locked: true,
    prevRatioPct,
    grandfathered: false,
    passedTestOut: false,
    reasonVi: `Hoàn thành ≥70% bài lõi Chủ đề ${opts.displayTopicNum - 1} (hiện ${prevRatioPct}%) để mở tự động, hoặc bấm "Thi vượt cấp" nếu bạn đã biết chủ đề này.`,
  };
}

export interface StageUnlockStatus {
  maxUnlockedStage: 1 | 2 | 3 | 4;
  unlockedStages: Set<1 | 2 | 3 | 4>;
  isStageUnlocked: (stage: 1 | 2 | 3 | 4) => boolean;
  lockReasonVi: (stage: 1 | 2 | 3 | 4) => string;
}

function clampStage(n: number): 1 | 2 | 3 | 4 {
  if (n >= 4) return 4;
  if (n === 3) return 3;
  if (n === 2) return 2;
  return 1;
}

export function getStageUnlockStatus(
  lang: ActiveLanguage,
  settings: Pick<SettingsRecord, 'startingLevel' | 'track'> &
    Partial<Pick<SettingsRecord, 'ageBand' | 'lockedTracks'>>,
  progress: Pick<ProgressRecord, 'completedLessons'>,
): StageUnlockStatus {
  const unlocked = new Set<1 | 2 | 3 | 4>([1]);
  const yScore = getYubaoScore(lang);
  const ageBand = resolveEffectiveAgeBand(settings);
  const lockedTracks = Array.isArray(settings.lockedTracks) ? settings.lockedTracks : [];
  // Cụm K (87): Khoá phụ huynh & giới hạn nhóm tuổi chặn thật Chặng 3–4 (nâng cao) cho trẻ 4–6 / 7–11 hoặc khi phụ huynh khoá `nang-cao`
  const maxStageAllowedByPolicy: 1 | 2 | 3 | 4 =
    ageBand === '4-6' || lockedTracks.includes('nang-cao') || (ageBand === '7-11' && isChildAgeBand(ageBand))
      ? 2
      : 4;

  // 1. Mở theo kết quả xếp cấp / trình độ khởi điểm
  let placedStage: 1 | 2 | 3 | 4 = 1;
  if (lang === 'zh') {
    const lv = settings.startingLevel ?? 1;
    placedStage = lv >= 5 ? 4 : lv === 4 ? 3 : lv === 3 ? 2 : 1;
  } else {
    const lp = loadLangProgress(lang);
    placedStage = clampStage(lp.placedStage ?? 1);
  }
  for (let s = 1; s <= placedStage; s++) unlocked.add(s as 1 | 2 | 3 | 4);

  // 2. Mở theo điểm kiểm tra nội bộ đã đạt >= 70% của chặng trước
  if (yScore.verified.mockBestPct >= 70) {
    const verifiedStage = clampStage(yScore.verified.verifiedStage || 1);
    for (let s = 1; s <= Math.min(4, verifiedStage + 1); s++) {
      unlocked.add(s as 1 | 2 | 3 | 4);
    }
  }

  // 3. Mở theo tiến độ học thực tế của từng chặng (>= 50% chặng trước hoặc đã có bước ở chặng đó)
  if (lang === 'zh') {
    const doneUnits = new Set(getDuoCompletedUnitIds());
    const doneNodes = getDuoCompletedNodeKeys();
    const realMainLessons = (progress.completedLessons ?? []).filter(
      (k) => !k.startsWith('foundation:') && !k.startsWith('en:') && !k.startsWith('ja:') && !k.startsWith('exam:') && !k.startsWith('lab:') && !k.startsWith('review'),
    );
    // Wave 14 (GỐC 5): Khớp chính xác phạm vi chủ đề thực tế 28 chủ đề (stage 1: t1..8, stage 2: t9..16, stage 3: t17..24, stage 4: t25..28)
    // và khớp đúng khoá node `${track}:t${tid}:l${idx}` / `t${tid}:...` (không chỉ startsWith `t${tid}:`).
    const stageRanges: Array<[1 | 2 | 3 | 4, number, number]> = [
      [1, 1, 8],
      [2, 9, 16],
      [3, 17, 24],
      [4, 25, 28],
    ];
    for (const [st, lo, hi] of stageRanges) {
      let unitsHit = 0;
      for (let tid = lo; tid <= hi; tid++) {
        const nodeRe = new RegExp(`(?:^|:)t${tid}:(?:l\\d+|legendary|comp)$`);
        if (doneUnits.has(tid) || doneNodes.some((k) => nodeRe.test(k))) {
          unitsHit += 1;
        }
      }
      if (unitsHit > 0) unlocked.add(st);
      const stageLen = hi - lo + 1;
      if (unitsHit >= Math.ceil(stageLen * 0.5) && st < 4) {
        unlocked.add((st + 1) as 1 | 2 | 3 | 4);
      }
    }
    if (realMainLessons.length >= 24) unlocked.add(2);
    if (realMainLessons.length >= 60) unlocked.add(3);
    if (realMainLessons.length >= 100) unlocked.add(4);
  } else {
    const lp = loadLangProgress(lang);
    // Wave 14 (GỐC 5): Khớp chính xác 16 chủ đề thực tế EN/JA (stage 1: u1..4, stage 2: u5..8, stage 3: u9..12, stage 4: u13..16)
    const stageRanges: Array<[1 | 2 | 3 | 4, number, number]> = [
      [1, 1, 4],
      [2, 5, 8],
      [3, 9, 12],
      [4, 13, 16],
    ];
    for (const [st, lo, hi] of stageRanges) {
      let unitsWithDone = 0;
      for (let uid = lo; uid <= hi; uid++) {
        const stepRe = new RegExp(`^u${uid}:s\\d+$`);
        if (
          lp.legendaryUnits.includes(uid) ||
          lp.completedSteps.some((k) => stepRe.test(k))
        ) {
          unitsWithDone += 1;
        }
      }
      if (unitsWithDone > 0) unlocked.add(st);
      const stageLen = hi - lo + 1;
      if (unitsWithDone >= Math.ceil(stageLen * 0.5) && st < 4) {
        unlocked.add((st + 1) as 1 | 2 | 3 | 4);
      }
    }
  }

  // Áp trần khoá phụ huynh / nhóm tuổi lên tập Chặng được mở (Cụm K #87)
  for (const s of Array.from(unlocked)) {
    if (s > maxStageAllowedByPolicy) unlocked.delete(s);
  }

  let maxUnlockedStage: 1 | 2 | 3 | 4 = 1;
  for (const s of unlocked) {
    if (s > maxUnlockedStage) maxUnlockedStage = s;
  }

  return {
    maxUnlockedStage,
    unlockedStages: unlocked,
    isStageUnlocked: (stage) => unlocked.has(stage),
    lockReasonVi: (stage) => {
      if (stage > maxStageAllowedByPolicy) {
        if (ageBand === '4-6') {
          return `Chặng ${stage} dành cho độ tuổi lớn hơn — đã khoá an toàn theo hồ sơ 4–6 tuổi.`;
        }
        return `Chặng ${stage} đang khoá theo chế độ Khoá nội dung nâng cao của phụ huynh.`;
      }
      return `Chặng ${stage} đang khóa — hãy hoàn thành ít nhất 50% Chặng ${stage - 1}, đạt ≥ 70% bài kiểm tra Chặng ${stage - 1}, hoặc làm bài Kiểm tra xếp cấp để nhảy chặng nhé!`;
    },
  };
}

let activeToastTimer: number | null = null;

/**
 * Hiển thị thông báo khoá bài ngay trong tầm nhìn người học (fixed-bottom toast, không bị trôi lên đầu trang — Cụm H #47).
 */
export function showViewportLockedToast(message: string, anchorEl?: HTMLElement | null): void {
  if (typeof document === 'undefined') return;
  document.querySelector('[data-locked-toast]')?.remove();
  if (activeToastTimer !== null) {
    window.clearTimeout(activeToastTimer);
    activeToastTimer = null;
  }
  const toast = document.createElement('div');
  toast.setAttribute('data-locked-toast', '1');
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', 'polite');
  toast.style.cssText =
    'position:fixed;bottom:20px;left:50%;transform:translateX(-50%);z-index:9999;max-width:min(520px,calc(100vw - 32px));padding:12px 16px;border-radius:14px;background:var(--ac-ink, #0F172A);color:#FFFFFF;font-size:13.5px;font-weight:700;line-height:1.45;box-shadow:0 12px 30px rgba(15,23,42,0.28);display:flex;align-items:center;gap:10px;';
  toast.innerHTML = `<span style="flex:1;">🔒 ${message.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</span><button type="button" data-locked-toast-close aria-label="Đóng" style="background:rgba(255,255,255,0.16);border:0;color:#FFFFFF;border-radius:8px;padding:3px 8px;cursor:pointer;font-weight:800;">✕</button>`;
  toast.querySelector('[data-locked-toast-close]')?.addEventListener('click', () => toast.remove());
  document.body.appendChild(toast);

  // Đồng thời hiển thị ghi chú ngắn ngay cạnh nút bấm nếu có anchor trong DOM
  if (anchorEl && anchorEl.parentElement) {
    const prev = anchorEl.parentElement.querySelector('[data-inline-lock-hint]');
    prev?.remove();
    const hint = document.createElement('div');
    hint.setAttribute('data-inline-lock-hint', '1');
    hint.style.cssText =
      'grid-column:1 / -1;margin-top:6px;padding:8px 12px;border-radius:10px;background:var(--ac-gold-soft, #FEF3C7);border:1.5px solid var(--ac-gold, #F59E0B);color:var(--ac-ink, #0F172A);font-size:12.5px;font-weight:700;';
    hint.textContent = `🔒 ${message}`;
    anchorEl.insertAdjacentElement('afterend', hint);
  }

  activeToastTimer = window.setTimeout(() => {
    toast.remove();
    activeToastTimer = null;
  }, 5000);
}
