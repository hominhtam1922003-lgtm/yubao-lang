/**
 * Bảng Xếp Hạng Tuần & Kết Bạn So Hành Trình (`LeaderboardScreen.ts` — DT2-005 + Friends):
 * - 100% dữ liệu học THẬT (Bạn + Bạn bè thật đã kết nối qua mã/link `YB1-...`) — tuyệt đối 0 đối thủ giả / 0 XP mô phỏng.
 * - Tự động reset số chữ tuần & XP tuần về 0 mỗi 00:00 Thứ 2 đầu tuần ISO mới (`currentWeekKey()`), giữ nguyên tổng tiến trình.
 * - Hồ sơ trẻ em (4–6 / 7–11 / 12+): tắt hẳn bảng xếp hạng, chỉ hiện tiến trình cá nhân nhẹ nhàng không so sánh.
 */

import { renderAppShell } from '../components/AppShell';
import { getAgeBandPolicy, isChildAgeBand, resolveEffectiveAgeBand } from '../services/ageBandPolicy';
import { getAuthState } from '../services/authService';
import type { ActiveLanguage } from '../services/db';
import {
  buildFriendInviteUrl,
  buildWeeklyFriendsRankings,
  computeAndSyncMyWeeklyWords,
  decodeFriendSnapshotCode,
  encodeFriendSnapshotCode,
  listRealFriends,
  removeRealFriend,
  upsertRealFriend,
  type FriendJourneySnapshot,
} from '../services/friendsWeeklyService';
import { getStageUnlockStatus } from '../services/stageUnlockPolicy';
import { currentWeekKey, ensureProgress, ensureSettings, getAllCards } from '../services/srsEngine';
import { getYubaoScore } from '../services/yubaoScore';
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
  if (d > 0) return `Reset Thứ 2 · Còn ${d} ngày ${h} giờ`;
  return `Reset Thứ 2 · Còn ${h} giờ ${m} phút`;
}

function langShortVi(lang: ActiveLanguage): string {
  if (lang === 'en') return 'Tiếng Anh';
  if (lang === 'ja') return 'Tiếng Nhật';
  return 'Tiếng Trung';
}

function resolveMyFriendId(learnerName: string): string {
  const auth = getAuthState();
  if (auth.kind === 'signed-in' && auth.user.uid) {
    return `u_${auth.user.uid.slice(0, 14)}`;
  }
  const slug = (learnerName || 'learner')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 10);
  return `local_${slug || 'me'}`;
}

export async function renderLeaderboardScreen(root: HTMLElement): Promise<() => void> {
  const [progress, settings, allCards] = await Promise.all([
    ensureProgress(),
    ensureSettings(),
    getAllCards().catch(() => []),
  ]);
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

  const activeLang: ActiveLanguage = settings.activeLang ?? 'zh';
  const weekKey = currentWeekKey();
  const [zhScore, enScore, jaScore] = [
    getYubaoScore('zh'),
    getYubaoScore('en'),
    getYubaoScore('ja'),
  ];
  const activeScore = activeLang === 'en' ? enScore : activeLang === 'ja' ? jaScore : zhScore;
  const unlockInfo = getStageUnlockStatus(activeLang, settings, progress);
  const myStage = Math.max(activeScore.coverage.currentStage, unlockInfo.maxUnlockedStage);
  const totalWordsAllLangs = Math.max(
    allCards.length,
    zhScore.coverage.symbolsMastered + enScore.coverage.symbolsMastered + jaScore.coverage.symbolsMastered,
  );
  const myWeeklyWords = computeAndSyncMyWeeklyWords(totalWordsAllLangs, weekKey);
  const myId = resolveMyFriendId(settings.learnerName || 'Bạn');

  const mySnapshot: FriendJourneySnapshot = {
    id: myId,
    name: settings.learnerName || 'Bạn',
    lang: activeLang,
    stage: myStage,
    coveragePct: activeScore.coverage.coveragePct,
    totalWords: totalWordsAllLangs,
    weeklyWords: myWeeklyWords,
    weeklyXp: Math.max(0, progress.weeklyXp),
    streak: Math.max(0, progress.streak),
    weekKey,
    updatedAtIso: new Date().toISOString(),
  };

  let friends = listRealFriends();
  let friendNotice = '';
  let friendNoticeIsErr = false;
  let activeTab: 'weekly' | 'friends' = 'weekly';

  // Tự động nhận lời mời kết bạn nếu mở link `#/leaderboard?friend=YB1-...`
  if (typeof window !== 'undefined' && /[?&]friend=/i.test(window.location.hash)) {
    const incoming = decodeFriendSnapshotCode(window.location.hash);
    if (incoming) {
      const res = upsertRealFriend(incoming, myId);
      friends = res.friends;
      if (res.ok) {
        friendNotice =
          res.status === 'updated'
            ? `Đã cập nhật hành trình tuần mới nhất của ${incoming.name}!`
            : `Đã kết bạn thành công với ${incoming.name} — cùng thi đua tuần này nhé!`;
        activeTab = 'friends';
      }
      try {
        const cleanHash = window.location.hash.split('?')[0] || '#/leaderboard';
        window.history.replaceState(null, '', cleanHash);
      } catch {
        // ignore history error
      }
    }
  }

  const myLeagueIdx = Math.max(
    0,
    LEAGUES.reduce((acc, lg, i) => (progress.xp >= lg.minXp ? i : acc), 0),
  );
  const myLeague = LEAGUES[myLeagueIdx];
  const nextLeague = LEAGUES[myLeagueIdx + 1];
  let selectedLeagueIdx = myLeagueIdx;

  const myCode = encodeFriendSnapshotCode(mySnapshot);
  const myInviteUrl = buildFriendInviteUrl(mySnapshot);

  const renderBoard = () => {
    const inspected = LEAGUES[selectedLeagueIdx] ?? myLeague;
    const xpNeeded = Math.max(0, inspected.minXp - progress.xp);
    const ranked = buildWeeklyFriendsRankings(mySnapshot, friends, weekKey);
    const myRankRow = ranked.find((r) => r.isMe) ?? ranked[0];
    const top3 = ranked.slice(0, 3);

    const podiumHtml =
      friends.length > 0
        ? `
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-bottom:14px;">
            ${top3
              .map((p) => {
                const medal = p.rank === 1 ? '#1 Dẫn đầu' : p.rank === 2 ? '#2 Á quân' : '#3 Hạng 3';
                const accent = p.rank === 1 ? 'var(--ac-gold)' : p.rank === 2 ? 'var(--ac-sky)' : 'var(--ac-brand)';
                return `
                  <div style="padding:14px;border-radius:16px;background:var(--ac-bg-soft);border:1.5px solid ${p.isMe ? 'var(--ac-brand)' : 'var(--ac-border)'};display:grid;gap:4px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                      <span style="font-size:11px;font-weight:800;color:${accent};">${medal}</span>
                      <span style="font-size:11px;font-weight:700;color:var(--ac-muted);">Chặng ${p.stage} · ${p.coveragePct}%</span>
                    </div>
                    <div style="font-size:15px;font-weight:800;color:var(--ac-ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(p.name)}${p.isMe ? ' (Bạn)' : ''}</div>
                    <div style="font-size:12.5px;font-weight:700;color:var(--ac-brand-text);">+${p.effectiveWeeklyWords} chữ tuần · ${p.effectiveWeeklyXp} XP</div>
                    <div style="font-size:11.5px;color:var(--ac-muted);">Tổng: ${p.totalWords} chữ · Chuỗi ${p.streak} ngày</div>
                  </div>
                `;
              })
              .join('')}
          </div>
        `
        : '';

    const weeklyTabHtml = `
      <div class="clay-card" style="padding:18px 20px;margin-bottom:16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
          <div>
            <strong style="font-size:15.5px;color:var(--ac-ink);">Bảng Xếp Hạng Tuần ${escapeHtml(weekKey)}</strong>
            <div style="font-size:12px;color:var(--ac-muted);margin-top:2px;">Xếp theo XP tuần · Số chữ học trong tuần · Tiến trình tổng. Tự động đặt lại về 0 vào 00:00 Thứ 2 hàng tuần.</div>
          </div>
          <span class="yw-room-pill" data-real-only-badge>100% dữ liệu thật · 0 đối thủ giả</span>
        </div>

        ${podiumHtml}

        <div style="display:flex;flex-direction:column;gap:8px;">
          ${ranked
            .map((p) => {
              const rowAttr = p.isMe ? 'real-me' : `friend-${escapeHtml(p.id)}`;
              return `
                <div data-leaderboard-row="${rowAttr}" style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:12px 14px;border-radius:14px;border:1.5px solid ${p.isMe ? 'var(--ac-brand)' : 'var(--ac-border)'};background:${p.isMe ? 'var(--ac-brand-soft)' : 'var(--ac-bg-soft)'};">
                  <div style="display:flex;align-items:center;gap:12px;min-width:0;flex:1 1 220px;">
                    <span style="width:28px;height:28px;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;font-size:12.5px;font-weight:800;background:${p.rank === 1 ? 'var(--ac-gold-soft)' : 'var(--ac-surface)'};color:${p.rank === 1 ? 'var(--ac-gold)' : 'var(--ac-ink)'};border:1px solid var(--ac-border);flex:none;">#${p.rank}</span>
                    <div style="min-width:0;">
                      <div style="font-weight:800;font-size:14.5px;color:var(--ac-ink);display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                        <span>${escapeHtml(p.name)}</span>
                        ${
                          p.isMe
                            ? '<span class="yw-room-pill" style="padding:1px 7px;font-size:10.5px;">Người học thật</span>'
                            : `<span class="yw-room-pill is-sky" style="padding:1px 7px;font-size:10.5px;">${escapeHtml(langShortVi(p.lang))}</span>`
                        }
                        ${p.isStaleWeek ? '<span style="font-size:11px;font-weight:700;color:var(--ac-muted);">(Tuần mới đã reset · chờ bạn gửi mã mới)</span>' : ''}
                      </div>
                      <div style="font-size:12px;color:var(--ac-muted);margin-top:2px;">
                        Chặng ${p.stage}/4 (${p.coveragePct}%) · Tổng ${p.totalWords} chữ · Chuỗi ${p.streak} ngày
                      </div>
                    </div>
                  </div>
                  <div style="display:flex;align-items:center;gap:12px;flex:none;">
                    <div style="text-align:right;">
                      <div style="font-size:13px;font-weight:800;color:var(--ac-ink);">+${p.effectiveWeeklyWords} chữ tuần</div>
                      <div style="font-size:12px;font-weight:800;color:var(--ac-brand-text);">${p.effectiveWeeklyXp} XP</div>
                    </div>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>

        ${
          friends.length === 0
            ? `<div style="margin-top:12px;padding:11px 14px;border-radius:12px;background:var(--ac-bg-soft);border:1px dashed var(--ac-border-strong);display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
                 <span style="font-size:12.5px;color:var(--ac-ink-2);">Chưa có bạn bè nào trên bảng tuần — mời bạn bè học cùng để so tiến độ &amp; số chữ mỗi tuần!</span>
                 <button type="button" class="btn btn-sm btn-comm" data-lb-jump-friends>+ Kết bạn ngay</button>
               </div>`
            : ''
        }
      </div>

      <div class="clay-card" style="padding:18px 20px;">
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;" role="tablist" aria-label="Cột mốc XP cá nhân">
          ${LEAGUES.map(
            (lg, i) => `
            <button type="button" role="tab" aria-selected="${i === selectedLeagueIdx ? 'true' : 'false'}" data-league-chip="${i}" style="padding:7px 12px;border-radius:11px;white-space:nowrap;font-family:inherit;font-size:12px;font-weight:800;cursor:pointer;border:1.5px solid ${i === selectedLeagueIdx ? 'var(--ac-brand)' : 'var(--ac-border)'};background:${i === selectedLeagueIdx ? 'var(--ac-brand-soft)' : 'var(--ac-bg-soft)'};color:${i === selectedLeagueIdx ? 'var(--ac-brand-text)' : 'var(--ac-ink-2)'};">
              ${escapeHtml(lg.name)}${i === myLeagueIdx ? ' · Hiện tại' : ''}
            </button>
          `,
          ).join('')}
        </div>
        <div data-league-chip-detail role="status" style="margin-bottom:12px;padding:9px 12px;border-radius:11px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);font-size:12.5px;color:var(--ac-ink-2);">
          <strong>${escapeHtml(inspected.name)}</strong> (mốc từ ${inspected.minXp.toLocaleString('en-US')} XP tổng):
          ${
            xpNeeded === 0
              ? `<strong style="color:var(--ac-brand-text);">Bạn đã đạt mốc này (${progress.xp.toLocaleString('en-US')} XP)!</strong>`
              : `Cần thêm <strong>${xpNeeded.toLocaleString('en-US')} XP</strong> nữa để đạt mốc này.`
          }
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
          <div>
            <div style="font-size:16px;font-weight:800;color:var(--ac-brand-text);">${escapeHtml(myLeague.name)} · Cột mốc cá nhân</div>
            <div style="font-size:12.5px;color:var(--ac-muted);margin-top:2px;">
              Tuần này: <strong>${progress.weeklyXp} XP</strong> · Tổng: <strong>${progress.xp} XP</strong> · Ngày đã học: <strong>${progress.activeDates.length}</strong>
            </div>
            ${
              nextLeague
                ? `<div style="margin-top:8px;max-width:340px;">
                     <div style="font-size:11.5px;font-weight:700;color:var(--ac-muted);margin-bottom:4px;">Tiến tới ${escapeHtml(nextLeague.name)} (${progress.xp}/${nextLeague.minXp} XP tổng)</div>
                     <div class="progress-track" style="height:7px;"><div class="progress-fill" style="--p:${Math.min(1, progress.xp / nextLeague.minXp)};background:var(--ac-brand);"></div></div>
                   </div>`
                : ''
            }
          </div>
          <a href="${settings.activeLang === 'zh' ? '#/path' : `#/${settings.activeLang}/path`}" class="btn btn-sm btn-comm">Tiếp tục học →</a>
        </div>
      </div>
    `;

    const friendsTabHtml = `
      <div style="display:grid;gap:16px;">
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:14px;">
          <section class="clay-card" style="padding:18px;display:grid;gap:10px;">
            <div>
              <div style="font-size:15px;font-weight:800;color:var(--ac-ink);">Mã hành trình của bạn</div>
              <div style="font-size:12.5px;color:var(--ac-muted);margin-top:2px;">Gửi link hoặc mã này qua Zalo / Messenger — khi bạn bè bấm vào sẽ tự kết bạn và hiện trên Bảng Tuần.</div>
            </div>
            <div style="padding:9px 11px;border-radius:11px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);font-family:monospace;font-size:12px;color:var(--ac-ink-2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
              ${escapeHtml(myCode)}
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm btn-comm" data-lb-copy-invite style="flex:1;justify-content:center;">Sao chép link kết bạn</button>
              <button type="button" class="btn btn-sm btn-soft" data-lb-copy-code>Sao chép mã</button>
            </div>
          </section>

          <form class="clay-card" data-lb-add-friend-form style="padding:18px;display:grid;gap:10px;">
            <div>
              <div style="font-size:15px;font-weight:800;color:var(--ac-ink);">Thêm bạn &amp; cập nhật hành trình</div>
              <div style="font-size:12.5px;color:var(--ac-muted);margin-top:2px;">Dán mã <code>YB1-...</code> hoặc link bạn bè gửi để so kè tiến trình học.</div>
            </div>
            <input type="text" data-lb-friend-input required maxlength="850" placeholder="Dán mã YB1-... hoặc link yubao.online/#/leaderboard?friend=..." style="width:100%;box-sizing:border-box;padding:9px 12px;border-radius:11px;border:1.5px solid var(--ac-border-strong);background:var(--ac-surface);color:var(--ac-ink);font-size:13px;" />
            <button type="submit" class="btn btn-sm btn-comm" data-lb-add-friend-btn style="justify-content:center;">+ Thêm vào danh sách bạn bè</button>
          </form>
        </div>

        ${
          friendNotice
            ? `<div data-lb-friend-notice role="status" style="padding:10px 14px;border-radius:12px;background:${friendNoticeIsErr ? 'var(--ac-err-soft)' : 'var(--ac-brand-soft)'};border:1px solid ${friendNoticeIsErr ? 'var(--ac-err)' : 'var(--ac-brand)'};color:${friendNoticeIsErr ? 'var(--ac-err)' : 'var(--ac-brand-text)'};font-size:13px;font-weight:700;">${escapeHtml(friendNotice)}</div>`
            : ''
        }

        <section class="clay-card" style="padding:18px 20px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
            <strong style="font-size:15.5px;color:var(--ac-ink);">So Sánh Hành Trình (${friends.length} bạn bè)</strong>
            <span style="font-size:12px;color:var(--ac-muted);">So trực tiếp Chặng · % Tiến trình · Số chữ tuần</span>
          </div>
          ${
            friends.length === 0
              ? `<div style="padding:18px;border-radius:14px;background:var(--ac-bg-soft);text-align:center;color:var(--ac-muted);font-size:13.5px;">
                   Chưa có bạn bè nào. Hãy bấm <strong>Sao chép link kết bạn</strong> ở trên gửi cho bạn bè cùng học nhé!
                 </div>`
              : `<div style="display:grid;gap:12px;">
                  ${friends
                    .map((f) => {
                      const sameWeek = f.weekKey === weekKey;
                      const fWeekWords = sameWeek ? f.weeklyWords : 0;
                      const fWeekXp = sameWeek ? f.weeklyXp : 0;
                      const ahead = mySnapshot.coveragePct > f.coveragePct || (mySnapshot.coveragePct === f.coveragePct && mySnapshot.totalWords >= f.totalWords);
                      const statusLabel =
                        mySnapshot.totalWords === f.totalWords && mySnapshot.coveragePct === f.coveragePct
                          ? 'Đang ngang sức'
                          : ahead
                            ? 'Bạn đang dẫn trước'
                            : 'Bạn ấy đang nhỉnh hơn';
                      return `
                        <article data-friend-compare-card="${escapeHtml(f.id)}" style="padding:14px 16px;border-radius:15px;background:var(--ac-bg-soft);border:1px solid var(--ac-border);display:grid;gap:10px;">
                          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                              <strong style="font-size:15px;color:var(--ac-ink);">${escapeHtml(f.name)}</strong>
                              <span class="yw-room-pill is-sky" style="font-size:11px;padding:1px 8px;">${escapeHtml(langShortVi(f.lang))} · Chặng ${f.stage}/4</span>
                              <span class="yw-room-pill" style="font-size:11px;padding:1px 8px;">${escapeHtml(statusLabel)}</span>
                            </div>
                            <button type="button" class="btn btn-sm btn-soft" data-lb-remove-friend="${escapeHtml(f.id)}" style="padding:4px 9px;font-size:11.5px;">Gỡ</button>
                          </div>
                          <div style="display:grid;gap:7px;">
                            <div>
                              <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:3px;">
                                <span style="font-weight:700;color:var(--ac-brand-text);">Bạn · Chặng ${mySnapshot.stage} (${mySnapshot.coveragePct}%)</span>
                                <span style="color:var(--ac-ink-2);font-weight:700;">${mySnapshot.totalWords} chữ · Tuần +${mySnapshot.weeklyWords} chữ (${mySnapshot.weeklyXp} XP)</span>
                              </div>
                              <div class="progress-track" style="height:7px;"><div class="progress-fill" style="--p:${Math.max(0.03, mySnapshot.coveragePct / 100)};background:var(--ac-brand);"></div></div>
                            </div>
                            <div>
                              <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:3px;">
                                <span style="font-weight:700;color:var(--ac-sky);">${escapeHtml(f.name)} · Chặng ${f.stage} (${f.coveragePct}%)</span>
                                <span style="color:var(--ac-ink-2);font-weight:700;">${f.totalWords} chữ · Tuần +${fWeekWords} chữ (${fWeekXp} XP)</span>
                              </div>
                              <div class="progress-track" style="height:7px;"><div class="progress-fill" style="--p:${Math.max(0.03, f.coveragePct / 100)};background:var(--ac-sky);"></div></div>
                            </div>
                          </div>
                        </article>
                      `;
                    })
                    .join('')}
                </div>`
          }
        </section>
      </div>
    `;

    body.innerHTML = `
      <div data-real-learner-board style="max-width:920px;margin:0 auto;">
        <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-bottom:14px;">
          <div>
            <h1 style="margin:0 0 4px;font-size:23px;font-weight:800;color:var(--ac-ink);">Tiến Độ Tuần &amp; Bạn Bè</h1>
            <div style="font-size:13.5px;color:var(--ac-muted);">Hồ sơ: <strong>${escapeHtml(settings.learnerName || 'Bạn')}</strong> · Hạng hiện tại: <strong>#${myRankRow.rank}/${ranked.length}</strong></div>
          </div>
          <span class="yw-room-pill" data-lb-reset-countdown>${escapeHtml(getWeeklyResetCountdown())}</span>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-bottom:16px;">
          <div class="clay-card" style="padding:13px 15px;">
            <div style="font-size:11.5px;font-weight:800;color:var(--ac-muted);">CHỮ HỌC TUẦN NÀY</div>
            <div style="font-size:22px;font-weight:800;color:var(--ac-brand-text);margin-top:2px;">+${myWeeklyWords} chữ</div>
          </div>
          <div class="clay-card" style="padding:13px 15px;">
            <div style="font-size:11.5px;font-weight:800;color:var(--ac-muted);">XP TUẦN NÀY</div>
            <div style="font-size:22px;font-weight:800;color:var(--ac-ink);margin-top:2px;">${progress.weeklyXp} XP</div>
          </div>
          <div class="clay-card" style="padding:13px 15px;">
            <div style="font-size:11.5px;font-weight:800;color:var(--ac-muted);">HÀNH TRÌNH HIỆN TẠI</div>
            <div style="font-size:22px;font-weight:800;color:var(--ac-ink);margin-top:2px;">Chặng ${myStage} · ${activeScore.coverage.coveragePct}%</div>
          </div>
          <div class="clay-card" style="padding:13px 15px;">
            <div style="font-size:11.5px;font-weight:800;color:var(--ac-muted);">BẠN BÈ ĐÃ KẾT NỐI</div>
            <div style="font-size:22px;font-weight:800;color:var(--ac-sky);margin-top:2px;">${friends.length} bạn</div>
          </div>
        </div>

        <div class="ac-segment" role="tablist" aria-label="Chuyển bảng xếp hạng tuần và bạn bè" style="margin-bottom:16px;">
          <button type="button" role="tab" class="ac-segment-btn ${activeTab === 'weekly' ? 'is-active' : ''}" data-lb-tab="weekly" aria-selected="${activeTab === 'weekly'}">Bảng Xếp Hạng Tuần</button>
          <button type="button" role="tab" class="ac-segment-btn ${activeTab === 'friends' ? 'is-active' : ''}" data-lb-tab="friends" aria-selected="${activeTab === 'friends'}">Bạn Bè &amp; So Hành Trình (${friends.length})</button>
        </div>

        ${activeTab === 'weekly' ? weeklyTabHtml : friendsTabHtml}
      </div>
    `;

    body.querySelectorAll<HTMLButtonElement>('[data-lb-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.dataset.lbTab === 'friends' ? 'friends' : 'weekly';
        renderBoard();
      });
    });

    body.querySelector('[data-lb-jump-friends]')?.addEventListener('click', () => {
      activeTab = 'friends';
      renderBoard();
    });

    body.querySelectorAll<HTMLButtonElement>('[data-league-chip]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedLeagueIdx = Number(btn.dataset.leagueChip) || 0;
        renderBoard();
      });
    });

    body.querySelector('[data-lb-copy-invite]')?.addEventListener('click', async () => {
      const text = `Kết bạn cùng học ngoại ngữ miễn phí trên Yubao Lang và so tiến trình tuần với ${mySnapshot.name} nhé: ${myInviteUrl}`;
      try {
        await navigator.clipboard.writeText(text);
        friendNotice = 'Đã sao chép link kết bạn — gửi qua Zalo / Messenger cho bạn bè nhé!';
        friendNoticeIsErr = false;
      } catch {
        friendNotice = myInviteUrl;
        friendNoticeIsErr = false;
      }
      renderBoard();
    });

    body.querySelector('[data-lb-copy-code]')?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(myCode);
        friendNotice = 'Đã sao chép mã hành trình YB1 của bạn!';
        friendNoticeIsErr = false;
      } catch {
        friendNotice = myCode;
        friendNoticeIsErr = false;
      }
      renderBoard();
    });

    body.querySelector<HTMLFormElement>('[data-lb-add-friend-form]')?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const input = body.querySelector<HTMLInputElement>('[data-lb-friend-input]');
      const parsed = decodeFriendSnapshotCode(input?.value ?? '');
      if (!parsed) {
        friendNotice = 'Mã hoặc link kết bạn chưa đúng định dạng YB1-... — hãy sao chép trọn vẹn mã bạn bè gửi nhé.';
        friendNoticeIsErr = true;
        renderBoard();
        return;
      }
      const res = upsertRealFriend(parsed, myId);
      friends = res.friends;
      if (res.status === 'self') {
        friendNotice = 'Đây là mã của chính bạn — hãy dán mã của một người bạn khác nhé!';
        friendNoticeIsErr = true;
      } else if (res.status === 'full') {
        friendNotice = 'Danh sách đã đạt tối đa 40 bạn bè.';
        friendNoticeIsErr = true;
      } else {
        friendNotice =
          res.status === 'updated'
            ? `Đã cập nhật hành trình tuần mới nhất của ${parsed.name}!`
            : `Đã thêm ${parsed.name} vào danh sách bạn bè & Bảng Xếp Hạng Tuần!`;
        friendNoticeIsErr = false;
      }
      renderBoard();
    });

    body.querySelectorAll<HTMLButtonElement>('[data-lb-remove-friend]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const fid = btn.dataset.lbRemoveFriend ?? '';
        if (!fid) return;
        friends = removeRealFriend(fid);
        friendNotice = 'Đã gỡ khỏi danh sách bạn bè.';
        friendNoticeIsErr = false;
        renderBoard();
      });
    });
  };

  renderBoard();
  return () => {};
}
