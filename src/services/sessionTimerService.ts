/**
 * Điểm dừng phiên học mềm theo nhóm tuổi & màn hình nghỉ ngơi không phạt (`sessionTimerService.ts` — DT2-003):
 * - Giới hạn phiên mặc định theo band (4–6 ngắn nhất: 8 phút · 7–11: 15 phút · 12+: 25 phút · người lớn: 30 phút).
 * - Tôn trọng giới hạn mềm do phụ huynh đặt riêng (`settings.sessionLimitMinutes`).
 * - Hết phiên là kết thúc đẹp (tổng kết + khen + lưu trọn tiến độ), TUYỆT ĐỐI không phạt, không trừ chuỗi ngày/Ngọc.
 */

import {
  getAgeBandPolicy,
  getEffectiveSessionLimitMinutes,
  isChildAgeBand,
  resolveEffectiveAgeBand,
  type AgeBand,
} from './ageBandPolicy';
import type { SettingsRecord } from './db';
import { PRESCHOOL_TOUCH_MIN_PX } from './earlyLearnerAdapter';
import { escapeHtml } from '../utils/html';

let customClockNowMs: (() => number) | null = null;

export function getSessionNowMs(): number {
  return customClockNowMs ? customClockNowMs() : Date.now();
}

export function setSessionClockForTests(fn: (() => number) | null): void {
  customClockNowMs = fn;
}

export interface StudySessionTracker {
  readonly ageBand: AgeBand;
  readonly startedAtMs: number;
  limitMinutes: number;
  getElapsedMs: () => number;
  getElapsedMinutes: () => number;
  getRemainingMinutes: () => number;
  hasReachedLimit: () => boolean;
  extendMinutes: (extraMinutes: number) => void;
}

export function createStudySessionTracker(
  settings?: Pick<Partial<SettingsRecord>, 'ageBand' | 'sessionLimitMinutes'> | null,
): StudySessionTracker {
  const ageBand = resolveEffectiveAgeBand(settings);
  const startedAtMs = getSessionNowMs();
  let limitMinutes = getEffectiveSessionLimitMinutes(settings);

  return {
    ageBand,
    startedAtMs,
    get limitMinutes() {
      return limitMinutes;
    },
    set limitMinutes(v: number) {
      limitMinutes = v;
    },
    getElapsedMs() {
      return Math.max(0, getSessionNowMs() - startedAtMs);
    },
    getElapsedMinutes() {
      return this.getElapsedMs() / 60_000;
    },
    getRemainingMinutes() {
      return Math.max(0, Math.ceil((limitMinutes * 60_000 - this.getElapsedMs()) / 60_000));
    },
    hasReachedLimit() {
      return this.getElapsedMs() >= limitMinutes * 60_000;
    },
    extendMinutes(extraMinutes: number) {
      const add = Math.max(1, Math.min(30, Math.round(extraMinutes)));
      limitMinutes += add;
    },
  };
}

export function renderSessionRestScreenHtml(opts: {
  ageBand: AgeBand;
  limitMinutes: number;
  answeredCount: number;
  savedXp: number;
  streak: number;
  backHref: string;
}): string {
  const policy = getAgeBandPolicy(opts.ageBand);
  const isPreschool = opts.ageBand === '4-6';
  const isYoungKid = opts.ageBand === '4-6' || opts.ageBand === '7-11';
  const canSoftExtend = !isYoungKid;
  const praiseSpeech = isPreschool
    ? `Hoan hô! Bé đã học rất chăm chỉ suốt ${opts.limitMinutes} phút rồi! Giờ mình cho mắt nghỉ ngơi một chút nhé!`
    : `Tuyệt vời! Bạn đã hoàn thành phiên học ${opts.limitMinutes} phút — toàn bộ tiến độ đã được lưu an toàn.`;

  const heading = isPreschool
    ? 'Hoan hô! Đến giờ nghỉ mắt rồi bé ơi!'
    : isChildAgeBand(opts.ageBand)
      ? 'Tuyệt vời! Đã hết phiên học nhẹ nhàng rồi!'
      : 'Đã đến mốc nghỉ ngơi của phiên học';

  const subtitle = isPreschool
    ? `Bé đã chăm chỉ học đủ ${opts.limitMinutes} phút. Cho mắt nghỉ ngơi, uống ngụm nước rồi hôm sau mình lại chơi tiếp nhé!`
    : `Bạn đã học đủ ${opts.limitMinutes} phút theo nhịp ${policy.shortLabelVi}. Nghỉ ngắn giúp não ghi nhớ sâu hơn mà không bị mỏi.`;

  return `
    <section class="clay-card" data-session-rest-screen data-rest-band="${escapeHtml(opts.ageBand)}" data-rest-limit="${opts.limitMinutes}" style="padding:32px 26px;max-width:600px;margin:16px auto 0;text-align:center;">
      <div style="width:74px;height:74px;border-radius:22px;background:${policy.badgeBg};color:${policy.badgeColor};border:2px solid ${policy.badgeColor}33;display:inline-flex;align-items:center;justify-content:center;margin-bottom:14px;">
        <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9"/>
          <path d="M8 14s1.5 2 4 2 4-2 4-2"/>
          <line x1="9" y1="9" x2="9.01" y2="9"/>
          <line x1="15" y1="9" x2="15.01" y2="9"/>
        </svg>
      </div>
      <div style="margin-bottom:10px;">
        <span class="yw-room-pill" style="background:${policy.badgeBg};color:${policy.badgeColor};border-color:${policy.badgeColor}44;">
          Hết phiên ${opts.limitMinutes} phút · ${escapeHtml(policy.shortLabelVi)}
        </span>
      </div>
      <h1 style="margin:0 0 8px;font-size:24px;font-weight:800;color:var(--ac-ink);">${escapeHtml(heading)}</h1>
      <p style="margin:0 0 18px;font-size:14.5px;color:var(--ac-muted);line-height:1.6;">${escapeHtml(subtitle)}</p>

      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:18px;">
        <div style="padding:14px 10px;border-radius:14px;background:var(--ac-brand-soft);border:1.5px solid var(--ac-brand);">
          <div style="font-size:11px;font-weight:800;color:var(--ac-brand-text);text-transform:uppercase;">Đã làm</div>
          <div style="font-size:22px;font-weight:800;color:var(--ac-ink);margin-top:2px;">${opts.answeredCount} câu</div>
        </div>
        <div style="padding:14px 10px;border-radius:14px;background:var(--ac-gold-soft);border:1.5px solid rgba(245,158,11,0.35);">
          <div style="font-size:11px;font-weight:800;color:var(--ac-gold-deep);text-transform:uppercase;">Đã lưu</div>
          <div style="font-size:22px;font-weight:800;color:var(--ac-ink);margin-top:2px;">+${opts.savedXp} XP</div>
        </div>
        <div style="padding:14px 10px;border-radius:14px;background:var(--ac-sky-soft);border:1.5px solid rgba(14,165,233,0.35);">
          <div style="font-size:11px;font-weight:800;color:var(--ac-sky-deep);text-transform:uppercase;">Chuỗi ngày</div>
          <div style="font-size:22px;font-weight:800;color:var(--ac-ink);margin-top:2px;">${opts.streak} ngày</div>
        </div>
      </div>

      <div data-rest-no-penalty-note style="padding:11px 14px;border-radius:13px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);font-size:13px;font-weight:700;color:var(--ac-ink-2);margin-bottom:20px;">
        ✓ Toàn bộ tiến độ đã được lưu an toàn · Không phạt · Không trừ chuỗi ngày hay Ngọc.
      </div>

      <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
        ${
          isPreschool
            ? `<button type="button" class="btn btn-listen" data-kids-speak-prompt="${escapeHtml(praiseSpeech)}" style="min-height:${PRESCHOOL_TOUCH_MIN_PX}px;min-width:${PRESCHOOL_TOUCH_MIN_PX}px;">Nghe lời khen</button>`
            : ''
        }
        <a href="${escapeHtml(opts.backHref)}" class="btn btn-comm" data-rest-go-path style="${isPreschool ? `min-height:${PRESCHOOL_TOUCH_MIN_PX}px;display:inline-flex;align-items:center;font-size:17px;` : ''}">
          Nghỉ ngơi · Về Lộ trình
        </a>
        ${
          canSoftExtend
            ? `<button type="button" class="btn btn-soft" data-rest-extend-5>Học tiếp thêm 5 phút</button>`
            : ''
        }
      </div>
    </section>
  `;
}
