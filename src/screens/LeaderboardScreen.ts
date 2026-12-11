/**
 * Tiến Độ Tuần Cá Nhân (`LeaderboardScreen.ts` — DT2-005):
 * - Đã gỡ bỏ hoàn toàn danh sách đối thủ giả hardcode & XP mô phỏng.
 * - Hồ sơ trẻ em (4–6 / 7–11 / 12+): tắt hẳn bảng xếp hạng, chỉ hiện tiến trình cá nhân không so sánh.
 * - Hồ sơ Người lớn: chỉ hiển thị dữ kiện học THẬT của chính người học kèm nhãn minh bạch (không số liệu bịa).
 */

import { renderAppShell } from '../components/AppShell';
import { getAgeBandPolicy, isChildAgeBand, resolveEffectiveAgeBand } from '../services/ageBandPolicy';
import { currentWeekKey, ensureProgress, ensureSettings } from '../services/srsEngine';
import { escapeHtml } from '../utils/html';

export const LEAGUES = [
  { name: 'Chặng Đồng', minXp: 0, color: '#B45309' },
  { name: 'Chặng Bạc', minXp: 150, color: '#64748B' },
  { name: 'Chặng Vàng', minXp: 400, color: '#D97706' },
  { name: 'Chặng Lam Ngọc', minXp: 900, color: '#2563EB' },
  { name: 'Chặng Hồng Ngọc', minXp: 1600, color: '#E11D48' },
  { name: 'Chặng Lục Bảo', minXp: 2600, color: '#059669' },
  { name: 'Chặng Kim Cương', minXp: 4000, color: '#7C3AED' },
];

export interface LeagueRow {
  name: string;
  lang: string;
  xp: number;
  isMe: boolean;
}

/**
 * Trả về bảng tiến độ tuần CHỈ gồm người học thật — tuyệt đối không sinh đối thủ giả hay XP mô phỏng (DT2-005).
 */
export function buildWeeklyLeagueStandings(
  _leagueIdx: number,
  myWeeklyXp: number,
  myName: string,
  _weekKey: string,
): LeagueRow[] {
  return [
    {
      name: myName || 'Bạn',
      lang: 'Dữ liệu học thật · Trung · Anh · Nhật',
      xp: Math.max(0, myWeeklyXp),
      isMe: true,
    },
  ];
}

function getWeeklyResetCountdown(): string {
  const now = new Date();
  const day = now.getDay();
  const daysToSunday = day === 0 ? 0 : 7 - day;
  const endOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysToSunday, 23, 59, 59);
  const diffMs = Math.max(0, endOfWeek.getTime() - now.getTime());
  const d = Math.floor(diffMs / 86400000);
  const h = Math.floor((diffMs % 86400000) / 3600000);
  const m = Math.floor((diffMs % 3600000) / 60000);
  if (d > 0) return `Còn ${d} ngày ${h} giờ hết tuần`;
  return `Còn ${h} giờ ${m} phút hết tuần`;
}

export async function renderLeaderboardScreen(root: HTMLElement): Promise<() => void> {
  const [progress, settings] = await Promise.all([ensureProgress(), ensureSettings()]);
  const body = renderAppShell({ root, progress, settings });
  const ageBand = resolveEffectiveAgeBand(settings);

  // Band trẻ em (4–6 / 7–11 / 12+): tắt hẳn bảng xếp hạng, chỉ hiện tiến trình cá nhân không so sánh
  if (isChildAgeBand(ageBand)) {
    const policy = getAgeBandPolicy(ageBand);
    body.innerHTML = `
      <section class="clay-card" data-kids-personal-progress style="padding:28px 24px;max-width:600px;margin:12px auto 0;text-align:center;">
        <div style="display:inline-flex;padding:5px 12px;border-radius:999px;background:${policy.badgeBg};color:${policy.badgeColor};font-size:12px;font-weight:800;margin-bottom:10px;">
          ${escapeHtml(policy.labelVi)} · Tiến trình cá nhân
        </div>
        <h1 style="margin:0 0 8px;font-size:23px;font-weight:800;color:var(--ac-ink);">Học vui theo nhịp của riêng mình!</h1>
        <p style="margin:0 0 18px;font-size:14.5px;color:var(--ac-muted);line-height:1.55;">
          Hồ sơ trẻ em đã tắt hẳn bảng xếp hạng để con học thoải mái, không so sánh và không áp lực.
        </p>
        <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:12px;margin-bottom:20px;">
          <div style="padding:14px;border-radius:14px;background:var(--ac-brand-soft);border:1.5px solid var(--ac-brand);">
            <div style="font-size:12px;font-weight:800;color:var(--ac-brand-text);">BÀI ĐÃ HOÀN THÀNH</div>
            <div style="font-size:24px;font-weight:800;color:var(--ac-ink);margin-top:2px;">${progress.completedLessons.length}</div>
          </div>
          <div style="padding:14px;border-radius:14px;background:var(--ac-gold-soft);border:1.5px solid rgba(245,158,11,0.35);">
            <div style="font-size:12px;font-weight:800;color:var(--ac-gold-deep);">NGÀY ĐÃ HỌC</div>
            <div style="font-size:24px;font-weight:800;color:var(--ac-ink);margin-top:2px;">${progress.activeDates.length}</div>
          </div>
        </div>
        <a href="${settings.activeLang === 'zh' ? '#/path' : `#/${settings.activeLang}/path`}" class="btn btn-comm">Quay lại Lộ trình học →</a>
      </section>
    `;
    return () => {};
  }

  const myLeagueIdx = Math.max(
    0,
    LEAGUES.reduce((acc, lg, i) => (progress.xp >= lg.minXp ? i : acc), 0),
  );
  const myLeague = LEAGUES[myLeagueIdx];
  const nextLeague = LEAGUES[myLeagueIdx + 1];
  const weekKey = currentWeekKey();
  const realRows = buildWeeklyLeagueStandings(myLeagueIdx, progress.weeklyXp, settings.learnerName || 'Bạn', weekKey);
  let selectedLeagueIdx = myLeagueIdx;

  const renderBoard = () => {
    const inspected = LEAGUES[selectedLeagueIdx] ?? myLeague;
    const xpNeeded = Math.max(0, inspected.minXp - progress.xp);
    body.innerHTML = `
      <div data-real-learner-board>
        <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-bottom:18px;">
          <div>
            <h1 style="margin:0 0 4px;font-size:23px;font-weight:800;color:var(--ac-ink);">Tiến Độ Tuần Cá Nhân</h1>
            <div style="font-size:14px;color:var(--ac-muted);">Hồ sơ: <strong>${escapeHtml(settings.learnerName || 'Bạn')}</strong> · Chỉ hiển thị dữ liệu học thật, không đối thủ giả.</div>
          </div>
          <span class="yw-room-pill">${escapeHtml(getWeeklyResetCountdown())}</span>
        </div>

        <div class="clay-card" style="padding:18px 20px;margin-bottom:18px;">
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;" role="tablist" aria-label="Cột mốc XP cá nhân">
            ${LEAGUES.map(
              (lg, i) => `
              <button type="button" role="tab" aria-selected="${i === selectedLeagueIdx ? 'true' : 'false'}" data-league-chip="${i}" style="padding:8px 13px;border-radius:12px;white-space:nowrap;font-family:inherit;font-size:12.5px;font-weight:800;cursor:pointer;border:2px solid ${i === selectedLeagueIdx ? 'var(--ac-brand)' : 'var(--ac-border)'};background:${i === selectedLeagueIdx ? 'var(--ac-brand-soft)' : 'var(--ac-bg-soft)'};color:${i === selectedLeagueIdx ? 'var(--ac-brand-text)' : 'var(--ac-ink-2)'};">
                ${escapeHtml(lg.name)}${i === myLeagueIdx ? ' · Hiện tại' : ''}
              </button>
            `,
            ).join('')}
          </div>
          <div data-league-chip-detail role="status" style="margin-bottom:14px;padding:9px 12px;border-radius:11px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);font-size:12.5px;color:var(--ac-ink-2);">
            <strong>${escapeHtml(inspected.name)}</strong> (mốc từ ${inspected.minXp.toLocaleString('en-US')} XP tổng):
            ${
              xpNeeded === 0
                ? `<strong style="color:var(--ac-brand-text);">Bạn đã đạt mốc này (${progress.xp.toLocaleString('en-US')} XP)!</strong>`
                : `Cần thêm <strong>${xpNeeded.toLocaleString('en-US')} XP</strong> nữa để đạt mốc này.`
            }
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
            <div>
              <div style="font-size:18px;font-weight:800;color:var(--ac-brand-text);">${escapeHtml(myLeague.name)} · Cột mốc cá nhân</div>
              <div style="font-size:13px;color:var(--ac-muted);margin-top:2px;">
                Tuần này: <strong>${progress.weeklyXp} XP</strong> · Tổng tích lũy: <strong>${progress.xp} XP</strong> · Ngày đã học: <strong>${progress.activeDates.length}</strong>
              </div>
              ${
                nextLeague
                  ? `<div style="margin-top:8px;max-width:340px;">
                       <div style="font-size:11.5px;font-weight:700;color:var(--ac-muted);margin-bottom:4px;">Tiến tới ${escapeHtml(nextLeague.name)} (${progress.xp}/${nextLeague.minXp} XP tổng)</div>
                       <div class="progress-track" style="height:8px;"><div class="progress-fill" style="--p:${Math.min(1, progress.xp / nextLeague.minXp)};background:var(--ac-brand);"></div></div>
                     </div>`
                  : ''
              }
            </div>
            <a href="${settings.activeLang === 'zh' ? '#/path' : `#/${settings.activeLang}/path`}" class="btn btn-sm btn-comm">Tiếp tục học →</a>
          </div>
        </div>

        <div class="clay-card" style="padding:16px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
            <strong style="font-size:14.5px;color:var(--ac-ink);">Học viên thật trên tài khoản này</strong>
            <span class="yw-room-pill" data-real-only-badge>100% dữ liệu thật · 0 đối thủ giả</span>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${realRows
              .map(
                (p) => `
                <div data-leaderboard-row="real-me" style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;border-radius:14px;border:1.5px solid var(--ac-brand);background:var(--ac-brand-soft);">
                  <div>
                    <div style="font-weight:800;font-size:14.5px;color:var(--ac-ink);">${escapeHtml(p.name)} <span class="yw-room-pill" style="margin-left:6px;padding:1px 7px;font-size:10.5px;">Người học thật</span></div>
                    <div style="font-size:12px;color:var(--ac-muted);">${escapeHtml(p.lang)}</div>
                  </div>
                  <strong style="font-size:14.5px;color:var(--ac-brand-text);">${p.xp} XP</strong>
                </div>
              `,
              )
              .join('')}
          </div>
        </div>
      </div>
    `;
    body.querySelectorAll<HTMLButtonElement>('[data-league-chip]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedLeagueIdx = Number(btn.dataset.leagueChip) || 0;
        renderBoard();
      });
    });
  };

  renderBoard();
  return () => {};
}
