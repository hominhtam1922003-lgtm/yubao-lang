import { renderAppShell } from '../components/AppShell';
import { getAgeBandPolicy, isChildAgeBand, resolveEffectiveAgeBand } from '../services/ageBandPolicy';
import { currentWeekKey, ensureProgress, ensureSettings } from '../services/srsEngine';
import { escapeHtml } from '../utils/html';

export const LEAGUES = [
  { name: 'Giải Đồng', minXp: 0, color: '#B45309', peerRange: [25, 190] as const },
  { name: 'Giải Bạc', minXp: 150, color: '#64748B', peerRange: [60, 310] as const },
  { name: 'Giải Vàng', minXp: 400, color: '#D97706', peerRange: [110, 460] as const },
  { name: 'Giải Lam Ngọc', minXp: 900, color: '#2563EB', peerRange: [180, 620] as const },
  { name: 'Giải Hồng Ngọc', minXp: 1600, color: '#E11D48', peerRange: [260, 820] as const },
  { name: 'Giải Ngọc Lục Bảo', minXp: 2600, color: '#059669', peerRange: [360, 1040] as const },
  { name: 'Giải Kim Cương', minXp: 4000, color: '#7C3AED', peerRange: [480, 1380] as const },
];

export interface LeagueRow {
  name: string;
  lang: string;
  xp: number;
  isMe: boolean;
}

const RIVAL_POOL = [
  { name: 'Minh Anh', lang: 'Trung HSK 3 · Anh B1' },
  { name: 'Kenji Trần', lang: 'Nhật N4 · Anh B2' },
  { name: 'Khánh Vy', lang: 'Anh B2 · Trung HSK 2' },
  { name: 'Quốc Bảo', lang: 'Trung HSK 4' },
  { name: 'Ngọc Linh', lang: 'Nhật N5 · Kana' },
  { name: 'Hoàng Nam', lang: 'Anh A2 · IPA' },
  { name: 'Thảo Nhi', lang: 'Nhật N3 · Kanji' },
  { name: 'Gia Huy', lang: 'Trung HSK 2' },
  { name: 'Phương Thảo', lang: 'Anh B1 · Radio' },
];

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Tạo bảng xếp hạng tuần ổn định theo tuần & giải đấu (không dịch chuyển theo điểm người chơi)
 * để người học thực sự vượt qua từng đối thủ lên Top 3 và Top 1 khi tích lũy XP!
 */
export function buildWeeklyLeagueStandings(
  leagueIdx: number,
  myWeeklyXp: number,
  myName: string,
  weekKey: string,
): LeagueRow[] {
  const lg = LEAGUES[Math.max(0, Math.min(LEAGUES.length - 1, leagueIdx))];
  const [lo, hi] = lg.peerRange;
  const seed = hashString(`${weekKey}:${leagueIdx}`);

  const rivals: LeagueRow[] = RIVAL_POOL.map((r, i) => {
    const frac = ((seed + i * 2654435761) % 1000) / 1000;
    // Phân bổ tự nhiên: vài đối thủ thấp, vài đối thủ giữa, 2 đối thủ cạnh tranh đầu bảng
    const shaped = i < 2 ? 0.72 + frac * 0.28 : i < 6 ? 0.28 + frac * 0.45 : frac * 0.3;
    const xp = Math.round((lo + (hi - lo) * shaped) / 5) * 5;
    return { name: r.name, lang: r.lang, xp, isMe: false };
  });

  return [
    ...rivals,
    { name: myName || 'Bạn', lang: 'Đa ngôn ngữ · Trung · Anh · Nhật', xp: Math.max(0, myWeeklyXp), isMe: true },
  ].sort((a, b) => (b.xp !== a.xp ? b.xp - a.xp : a.isMe ? -1 : 1));
}

function getWeeklyResetCountdown(): string {
  const now = new Date();
  const day = now.getDay(); // 0 = Sun
  const daysToSunday = day === 0 ? 0 : 7 - day;
  const endOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysToSunday, 23, 59, 59);
  const diffMs = Math.max(0, endOfWeek.getTime() - now.getTime());
  const d = Math.floor(diffMs / 86400000);
  const h = Math.floor((diffMs % 86400000) / 3600000);
  const m = Math.floor((diffMs % 3600000) / 60000);
  if (d > 0) return `Còn ${d} ngày ${h} giờ chốt bảng`;
  return `Còn ${h} giờ ${m} phút chốt bảng`;
}

export async function renderLeaderboardScreen(root: HTMLElement): Promise<() => void> {
  const [progress, settings] = await Promise.all([ensureProgress(), ensureSettings()]);
  const body = renderAppShell({ root, progress, settings });
  const ageBand = resolveEffectiveAgeBand(settings);
  if (isChildAgeBand(ageBand)) {
    const policy = getAgeBandPolicy(ageBand);
    body.innerHTML = `
      <section class="clay-card" data-kids-personal-progress style="padding:28px 24px;max-width:600px;margin:12px auto 0;text-align:center;">
        <div style="display:inline-flex;padding:5px 12px;border-radius:999px;background:${policy.badgeBg};color:${policy.badgeColor};font-size:12px;font-weight:800;margin-bottom:10px;">
          ${escapeHtml(policy.labelVi)} · Tiến trình cá nhân
        </div>
        <h1 style="margin:0 0 8px;font-size:23px;font-weight:800;color:var(--ac-ink);">Học vui theo nhịp của riêng mình!</h1>
        <p style="margin:0 0 18px;font-size:14.5px;color:var(--ac-muted);line-height:1.55;">
          Hồ sơ trẻ em tắt bảng xếp hạng so sánh để con tập trung học thoải mái, không áp lực.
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
  const peers = buildWeeklyLeagueStandings(myLeagueIdx, progress.weeklyXp, settings.learnerName || 'Bạn', weekKey);
  const myRank = peers.findIndex((p) => p.isMe) + 1;
  const top3Cutoff = peers[2]?.xp ?? 0;
  // Tie-breaker ưu tiên người học khi bằng điểm -> đạt đúng top3Cutoff là vào Top 3 (hết lỗi cộng thừa +5 XP)
  const xpToTop3 = myRank <= 3 ? 0 : Math.max(1, top3Cutoff - progress.weeklyXp);

  body.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-bottom:18px;">
      <div>
        <h1 style="margin:0 0 4px;font-size:23px;font-weight:800;color:var(--ac-ink);">Bảng Xếp Hạng Tuần</h1>
        <div style="font-size:14px;color:var(--ac-muted);">Top 3 mỗi tuần thăng hạng lên Giải kế tiếp — cộng dồn XP từ cả 3 ngôn ngữ Trung · Anh · Nhật.</div>
      </div>
      <span class="yw-room-pill">${escapeHtml(getWeeklyResetCountdown())}</span>
    </div>

    <div class="clay-card" style="padding:18px 20px;margin-bottom:18px;">
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px;">
        ${LEAGUES.map(
          (lg, i) => `
          <div style="padding:8px 13px;border-radius:12px;white-space:nowrap;font-size:12.5px;font-weight:800;border:2px solid ${i === myLeagueIdx ? lg.color : 'var(--ac-border)'};background:${i === myLeagueIdx ? 'var(--ac-brand-soft)' : 'var(--ac-bg-soft)'};color:${i === myLeagueIdx ? lg.color : 'var(--ac-muted)'};">
            ${escapeHtml(lg.name)}
          </div>
        `,
        ).join('')}
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
        <div>
          <div style="font-size:18px;font-weight:800;color:${myLeague.color};">${escapeHtml(myLeague.name)} · Hạng #${myRank}/${peers.length}</div>
          <div style="font-size:13px;color:var(--ac-muted);margin-top:2px;">
            Tuần này: <strong>${progress.weeklyXp} XP</strong> · Tổng tích lũy: <strong>${progress.xp} XP</strong>
            ${myRank <= 3 ? ' · <strong style="color:#059669;">Đang trong Top 3 thăng hạng!</strong>' : ` · Cần thêm <strong>${xpToTop3} XP</strong> để vào Top 3`}
          </div>
          ${
            nextLeague
              ? `<div style="margin-top:8px;max-width:340px;">
                   <div style="font-size:11.5px;font-weight:700;color:var(--ac-muted);margin-bottom:4px;">Tiến tới ${escapeHtml(nextLeague.name)} (${progress.xp}/${nextLeague.minXp} XP tổng)</div>
                   <div class="progress-track" style="height:8px;"><div class="progress-fill" style="--p:${Math.min(1, progress.xp / nextLeague.minXp)};background:${nextLeague.color};"></div></div>
                 </div>`
              : ''
          }
        </div>
        <a href="${settings.activeLang === 'zh' ? '#/path' : `#/${settings.activeLang}/path`}" class="btn btn-sm btn-comm">Học kiếm XP ngay →</a>
      </div>
    </div>

    <div class="clay-card" style="padding:14px;">
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${peers
          .map((p, idx) => {
            const rank = idx + 1;
            const promoDivider =
              idx === 3
                ? `<div style="display:flex;align-items:center;gap:10px;padding:6px 4px;font-size:11.5px;font-weight:800;color:#059669;text-transform:uppercase;letter-spacing:0.05em;">
                     <span style="flex:1;height:1.5px;background:rgba(16,185,129,0.35);"></span>
                     <span>▲ Khu vực thăng hạng (Top 3)</span>
                     <span style="flex:1;height:1.5px;background:rgba(16,185,129,0.35);"></span>
                   </div>`
                : '';
            const demoDivider =
              idx === peers.length - 2
                ? `<div style="display:flex;align-items:center;gap:10px;padding:6px 4px;font-size:11.5px;font-weight:800;color:#DC2626;text-transform:uppercase;letter-spacing:0.05em;">
                     <span style="flex:1;height:1.5px;background:rgba(239,68,68,0.35);"></span>
                     <span>▼ Khu vực nguy cơ rớt hạng</span>
                     <span style="flex:1;height:1.5px;background:rgba(239,68,68,0.35);"></span>
                   </div>`
                : '';
            return `
              ${promoDivider}${demoDivider}
              <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;border-radius:14px;border:1.5px solid ${p.isMe ? 'var(--ac-brand)' : 'var(--ac-border)'};background:${p.isMe ? 'var(--ac-brand-soft)' : 'var(--ac-surface)'};">
                <div style="display:flex;align-items:center;gap:12px;">
                  <span style="width:28px;height:28px;border-radius:9px;display:inline-flex;align-items:center;justify-content:center;font-weight:800;font-size:13px;background:${rank === 1 ? '#F59E0B' : rank === 2 ? '#94A3B8' : rank === 3 ? '#D97706' : 'var(--ac-bg-soft)'};color:${rank <= 3 ? '#FFF' : 'var(--ac-muted)'};">${rank}</span>
                  <div>
                    <div style="font-weight:800;font-size:14.5px;color:var(--ac-ink);">${escapeHtml(p.name)} ${p.isMe ? '<span class="yw-room-pill" style="margin-left:6px;padding:1px 7px;font-size:10.5px;">Bạn</span>' : ''}</div>
                    <div style="font-size:12px;color:var(--ac-muted);">${escapeHtml(p.lang)}</div>
                  </div>
                </div>
                <strong style="font-size:14.5px;color:${p.isMe ? 'var(--ac-brand-text)' : 'var(--ac-ink)'};">${p.xp} XP</strong>
              </div>
            `;
          })
          .join('')}
      </div>
    </div>
  `;
  return () => {};
}
