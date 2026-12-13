/**
 * Popup Nhắc Nhở Sức Khỏe Sau 2 Giờ Học (`WellnessBreakModal.ts`):
 * - Nhắc người học nghỉ mắt (quy tắc 20-20-20 + massage mắt/thái dương) và vận động giãn cơ cổ–vai–gáy nhẹ nhàng.
 * - Có đồng hồ hướng dẫn nghỉ 60 giây tích hợp (3 nhịp × 20 giây: Nhìn xa → Massage mắt → Giãn cổ vai),
 *   kèm nút "Nhắc lại sau 30 phút" và "Đã nghỉ, học tiếp".
 * - Singleton monitor chạy nhẹ toàn ứng dụng (tick mỗi 30 giây khi tab hiển thị, không tạo listener trùng).
 */

import { audioService } from '../services/audioPlayer';
import { stopLangSpeech } from '../services/langSpeech';
import {
  advanceStudyWellnessSeconds,
  loadStudyWellnessState,
  markWellnessBreakCompleted,
  snoozeWellnessBreak,
} from '../services/studyWellnessService';
import { escapeHtml } from '../utils/html';
import { UI_STROKE_ICONS } from './uiFlags';

let activeWellnessModal: HTMLElement | null = null;
let activeWellnessTeardown: (() => void) | null = null;
let monitorTimeoutId: number | null = null;
let monitorActive = false;
let visibleSinceMs: number | null = null;
let lastActivityMs = 0;
let lastInteractiveFlushMs = 0;
let visibilityHandler: (() => void) | null = null;
let pageHideHandler: (() => void) | null = null;
let activityHandler: (() => void) | null = null;

const IDLE_SLEEP_CUTOFF_MS = 6 * 60 * 1000; // 6 phút không tương tác -> coi như nghỉ/ngủ máy, không cộng dồn giả

function clearMonitorTimeout(): void {
  if (monitorTimeoutId !== null && typeof window !== 'undefined') {
    window.clearTimeout(monitorTimeoutId);
    monitorTimeoutId = null;
  }
}

function flushElapsedWellnessSeconds(opts?: {
  allowHiddenFlush?: boolean;
  maxDeltaSec?: number;
}): {
  shouldRemind: boolean;
  activeSeconds: number;
  nextRemindAtSec: number;
} {
  const now = Date.now();
  const isVisible = typeof document === 'undefined' || document.visibilityState === 'visible';
  if (!isVisible && !opts?.allowHiddenFlush) {
    visibleSinceMs = null;
    const cur = loadStudyWellnessState();
    return {
      shouldRemind: false,
      activeSeconds: cur.activeSeconds,
      nextRemindAtSec: cur.nextRemindAtSec,
    };
  }
  const deltaSec = visibleSinceMs !== null ? Math.max(0, Math.round((now - visibleSinceMs) / 1000)) : 0;
  visibleSinceMs = isVisible ? now : null;
  if (deltaSec <= 0) {
    const cur = loadStudyWellnessState();
    return {
      shouldRemind: false,
      activeSeconds: cur.activeSeconds,
      nextRemindAtSec: cur.nextRemindAtSec,
    };
  }
  const { state, shouldRemind } = advanceStudyWellnessSeconds(deltaSec, {
    maxDeltaSec: opts?.maxDeltaSec ?? 300,
  });
  return {
    shouldRemind,
    activeSeconds: state.activeSeconds,
    nextRemindAtSec: state.nextRemindAtSec,
  };
}

function scheduleNextWellnessCheck(): void {
  clearMonitorTimeout();
  if (!monitorActive || typeof window === 'undefined' || typeof document === 'undefined') return;
  if (document.visibilityState !== 'visible') return;
  if (activeWellnessModal && activeWellnessModal.isConnected) return;
  const st = loadStudyWellnessState();
  const remainingSec = Math.max(1, st.nextRemindAtSec - st.activeSeconds);
  if (visibleSinceMs === null) visibleSinceMs = Date.now();
  monitorTimeoutId = window.setTimeout(() => {
    monitorTimeoutId = null;
    if (!monitorActive) return;
    if (activeWellnessModal && activeWellnessModal.isConnected) return;
    const now = Date.now();
    // Chống bật popup giả sau khi ngủ laptop nhiều giờ: nếu không có bất kỳ tương tác nào >6 phút thì không cộng vượt cap
    const recentlyActive = lastActivityMs > 0 && now - lastActivityMs <= IDLE_SLEEP_CUTOFF_MS;
    if (!recentlyActive) {
      visibleSinceMs = document.visibilityState === 'visible' ? now : null;
      return;
    }
    const res = flushElapsedWellnessSeconds({ maxDeltaSec: Math.min(remainingSec + 60, 7500) });
    if (res.shouldRemind) {
      openWellnessBreakModal({ totalMinutesToday: Math.round(res.activeSeconds / 60) });
    } else if (document.visibilityState === 'visible') {
      scheduleNextWellnessCheck();
    }
  }, remainingSec * 1000);
}

export function closeWellnessBreakModal(): void {
  if (activeWellnessTeardown) {
    const fn = activeWellnessTeardown;
    activeWellnessTeardown = null;
    fn();
  }
  activeWellnessModal?.remove();
  activeWellnessModal = null;
}

const GUIDED_BREAK_PHASES: ReadonlyArray<{
  labelVi: string;
  guideVi: string;
  startSec: number;
  endSec: number;
}> = [
  {
    labelVi: 'Nhịp 1/3 · Nhìn xa 6 mét',
    guideVi: 'Đưa mắt nhìn ra cửa sổ hoặc vật cách xa khoảng 6 mét và chớp mắt chậm 10 lần để mắt thư giãn.',
    startSec: 60,
    endSec: 41,
  },
  {
    labelVi: 'Nhịp 2/3 · Massage mắt & thái dương',
    guideVi: 'Xoa hai lòng bàn tay cho ấm, áp nhẹ lên mắt nhắm rồi xoay tròn nhẹ hai bên huyệt thái dương.',
    startSec: 40,
    endSec: 21,
  },
  {
    labelVi: 'Nhịp 3/3 · Giãn cơ cổ vai & uống nước',
    guideVi: 'Xoay chậm cổ trái–phải, đan tay duỗi thẳng lên cao, hít thở sâu và uống một ngụm nước ấm.',
    startSec: 20,
    endSec: 0,
  },
];

export function openWellnessBreakModal(opts?: { totalMinutesToday?: number }): void {
  if (typeof document === 'undefined') return;
  if (activeWellnessModal && activeWellnessModal.isConnected) return;

  // Tạm dừng âm thanh đang phát để người học nghỉ ngơi êm ái
  audioService.stop();
  stopLangSpeech();

  const st = loadStudyWellnessState();
  const totalMin = Math.max(120, Math.round(opts?.totalMinutesToday ?? st.activeSeconds / 60));
  const hoursLabel =
    totalMin % 60 === 0 ? `${Math.round(totalMin / 60)} giờ` : `${Math.floor(totalMin / 60)} giờ ${totalMin % 60} phút`;

  let guidedSecLeft: number | null = null;
  let guidedTimer: ReturnType<typeof setInterval> | null = null;
  let guidedDone = false;

  const stopGuidedTimer = () => {
    if (guidedTimer !== null) {
      clearInterval(guidedTimer);
      guidedTimer = null;
    }
  };

  const backdrop = document.createElement('div');
  backdrop.className = 'yw-guidebook-modal';
  backdrop.setAttribute('data-wellness-break-modal', '1');
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('aria-label', 'Nhắc nghỉ mắt và giãn cơ sau 2 giờ học');

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      cleanupAndClose('snooze');
    }
  };
  const teardownModalListeners = () => {
    stopGuidedTimer();
    document.removeEventListener('keydown', onKeyDown);
  };
  activeWellnessTeardown = teardownModalListeners;
  document.addEventListener('keydown', onKeyDown);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) cleanupAndClose('snooze');
  });

  const cleanupAndClose = (mode: 'completed' | 'snooze') => {
    teardownModalListeners();
    if (activeWellnessTeardown === teardownModalListeners) activeWellnessTeardown = null;
    if (mode === 'snooze') snoozeWellnessBreak();
    else markWellnessBreakCompleted();
    backdrop.remove();
    if (activeWellnessModal === backdrop) activeWellnessModal = null;
    if (monitorActive) {
      visibleSinceMs = document.visibilityState === 'visible' ? Date.now() : null;
      lastActivityMs = Date.now();
      scheduleNextWellnessCheck();
    }
  };

  const render = () => {
    const activePhase =
      guidedSecLeft !== null
        ? (GUIDED_BREAK_PHASES.find((p) => guidedSecLeft! <= p.startSec && guidedSecLeft! >= p.endSec) ??
          GUIDED_BREAK_PHASES[2])
        : null;

    backdrop.innerHTML = `
      <div class="yw-guidebook-card" style="max-width:520px;padding:24px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:14px;">
          <div>
            <span class="yw-room-pill" style="margin-bottom:6px;display:inline-flex;">Chăm sóc sức khỏe · Đã học ${escapeHtml(hoursLabel)}</span>
            <h2 style="margin:4px 0 4px;font-size:20px;font-weight:800;color:var(--ac-ink);">Nghỉ mắt &amp; Giãn cơ nhẹ 1–2 phút nhé!</h2>
            <div style="font-size:13px;color:var(--ac-muted);line-height:1.5;">
              Nghỉ ngắn giúp mắt hết mỏi, cổ vai nhẹ nhõm và não bộ ghi nhớ từ vựng sâu hơn hẳn.
            </div>
          </div>
          <button type="button" class="ac-exit-btn" data-wellness-close aria-label="Đóng">${UI_STROKE_ICONS.close}</button>
        </div>

        ${
          guidedSecLeft !== null
            ? `<div data-wellness-guided-active style="padding:16px;border-radius:16px;background:var(--ac-brand-soft);border:1.5px solid var(--ac-brand);margin-bottom:16px;text-align:center;">
                <div style="font-size:12px;font-weight:800;color:var(--ac-brand-text);text-transform:uppercase;">${escapeHtml(activePhase?.labelVi ?? '')}</div>
                <div data-wellness-countdown style="font-size:38px;font-weight:800;color:var(--ac-ink);margin:6px 0;font-variant-numeric:tabular-nums;">${guidedSecLeft}s</div>
                <div style="font-size:13.5px;color:var(--ac-ink-2);line-height:1.55;max-width:420px;margin:0 auto;">${escapeHtml(activePhase?.guideVi ?? '')}</div>
              </div>`
            : guidedDone
              ? `<div data-wellness-guided-done style="padding:14px 16px;border-radius:15px;background:var(--ac-brand-soft);border:1.5px solid var(--ac-brand);margin-bottom:16px;font-size:13.5px;font-weight:700;color:var(--ac-brand-text);">
                  Tuyệt vời! Bạn đã hoàn thành 1 phút thư giãn mắt và giãn cơ — sẵn sàng tiếp tục với tinh thần sảng khoái!
                </div>`
              : `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px;margin-bottom:16px;">
                  <div style="padding:13px 14px;border-radius:14px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);">
                    <div style="font-size:13.5px;font-weight:800;color:var(--ac-ink);margin-bottom:6px;">1. Massage &amp; Bảo vệ mắt</div>
                    <ul style="margin:0;padding-left:16px;font-size:12.5px;color:var(--ac-ink-2);line-height:1.55;">
                      <li>Nhìn xa 6 mét trong <strong>20 giây</strong> (quy tắc 20–20–20).</li>
                      <li>Chớp mắt chậm 10 lần để cấp ẩm tự nhiên.</li>
                      <li>Xoa ấm lòng bàn tay áp nhẹ lên mắt &amp; xoa huyệt thái dương 30 giây.</li>
                    </ul>
                  </div>
                  <div style="padding:13px 14px;border-radius:14px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);">
                    <div style="font-size:13.5px;font-weight:800;color:var(--ac-ink);margin-bottom:6px;">2. Giãn cơ cổ vai &amp; Vận động</div>
                    <ul style="margin:0;padding-left:16px;font-size:12.5px;color:var(--ac-ink-2);line-height:1.55;">
                      <li>Xoay chậm cổ trái–phải, nâng–hạ vai 5 nhịp.</li>
                      <li>Đan tay vươn thẳng lên cao, hít thở sâu 3 nhịp.</li>
                      <li>Đứng dậy đi lại vài bước và uống 1 ngụm nước ấm.</li>
                    </ul>
                  </div>
                </div>`
        }

        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-sm btn-soft" data-wellness-snooze>Nhắc sau 30 phút</button>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${
              guidedSecLeft === null && !guidedDone
                ? `<button type="button" class="btn btn-sm btn-listen" data-wellness-start-timer>Bắt đầu nghỉ 1 phút</button>`
                : ''
            }
            <button type="button" class="btn btn-sm btn-comm" data-wellness-done>Đã nghỉ, học tiếp →</button>
          </div>
        </div>
      </div>
    `;

    backdrop.querySelector('[data-wellness-close]')?.addEventListener('click', () => cleanupAndClose('snooze'));
    backdrop.querySelector('[data-wellness-snooze]')?.addEventListener('click', () => cleanupAndClose('snooze'));
    backdrop.querySelector('[data-wellness-done]')?.addEventListener('click', () => cleanupAndClose('completed'));
    backdrop.querySelector('[data-wellness-start-timer]')?.addEventListener('click', () => {
      stopGuidedTimer();
      guidedSecLeft = 60;
      guidedDone = false;
      render();
      guidedTimer = setInterval(() => {
        if (guidedSecLeft === null) return;
        guidedSecLeft -= 1;
        if (guidedSecLeft <= 0) {
          stopGuidedTimer();
          guidedSecLeft = null;
          guidedDone = true;
          audioService.playSfx('ok');
        }
        render();
      }, 1000);
    });
  };

  render();
  document.body.appendChild(backdrop);
  activeWellnessModal = backdrop;
}

/** Khởi chạy bộ đếm sức khỏe 2 giờ tiết kiệm pin toàn ứng dụng (flush khi đổi trang/ẩn tab/tương tác 60s + single-shot timer chống sleep giả). */
export function startStudyWellnessMonitor(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const now = Date.now();
  lastActivityMs = now;
  if (monitorActive) {
    // Mỗi lần chuyển màn hình (AppShell mount) đều ghi nhận thời gian vừa học để không mất mốc nếu đóng tab đột ngột
    if (document.visibilityState === 'visible' && (!activeWellnessModal || !activeWellnessModal.isConnected)) {
      const res = flushElapsedWellnessSeconds({ maxDeltaSec: 300 });
      if (res.shouldRemind) {
        openWellnessBreakModal({ totalMinutesToday: Math.round(res.activeSeconds / 60) });
      } else if (monitorTimeoutId === null) {
        scheduleNextWellnessCheck();
      }
    }
    return;
  }
  monitorActive = true;
  visibleSinceMs = document.visibilityState === 'visible' ? now : null;
  lastInteractiveFlushMs = now;

  activityHandler = () => {
    if (!monitorActive || document.visibilityState !== 'visible') return;
    const t = Date.now();
    lastActivityMs = t;
    if (activeWellnessModal && activeWellnessModal.isConnected) return;
    if (t - lastInteractiveFlushMs >= 60_000) {
      lastInteractiveFlushMs = t;
      const res = flushElapsedWellnessSeconds({ maxDeltaSec: 180 });
      if (res.shouldRemind) {
        openWellnessBreakModal({ totalMinutesToday: Math.round(res.activeSeconds / 60) });
      } else if (monitorTimeoutId === null) {
        scheduleNextWellnessCheck();
      }
    } else if (monitorTimeoutId === null) {
      scheduleNextWellnessCheck();
    }
  };

  visibilityHandler = () => {
    if (!monitorActive) return;
    if (document.visibilityState === 'hidden') {
      // allowHiddenFlush: true để lưu trọn vẹn thời gian học ngay trước lúc tab chuyển sang hidden
      flushElapsedWellnessSeconds({ allowHiddenFlush: true, maxDeltaSec: 300 });
      clearMonitorTimeout();
    } else {
      visibleSinceMs = Date.now();
      lastActivityMs = Date.now();
      scheduleNextWellnessCheck();
    }
  };
  pageHideHandler = () => {
    if (!monitorActive) return;
    flushElapsedWellnessSeconds({ allowHiddenFlush: true, maxDeltaSec: 300 });
    clearMonitorTimeout();
  };
  document.addEventListener('visibilitychange', visibilityHandler);
  window.addEventListener('pagehide', pageHideHandler);
  window.addEventListener('pointerdown', activityHandler, { passive: true });
  window.addEventListener('keydown', activityHandler, { passive: true });
  scheduleNextWellnessCheck();
}

export function stopStudyWellnessMonitorForTests(): void {
  monitorActive = false;
  visibleSinceMs = null;
  lastActivityMs = 0;
  lastInteractiveFlushMs = 0;
  clearMonitorTimeout();
  if (visibilityHandler && typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', visibilityHandler);
    visibilityHandler = null;
  }
  if (pageHideHandler && typeof window !== 'undefined') {
    window.removeEventListener('pagehide', pageHideHandler);
    pageHideHandler = null;
  }
  if (activityHandler && typeof window !== 'undefined') {
    window.removeEventListener('pointerdown', activityHandler);
    window.removeEventListener('keydown', activityHandler);
    activityHandler = null;
  }
  closeWellnessBreakModal();
}
