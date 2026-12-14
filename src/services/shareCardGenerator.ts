/**
 * Trình tạo Ảnh Khoe Thành Tích (Canvas PNG 1080×1350) & Link Mời Bạn Miễn Phí (`shareCardGenerator.ts`):
 * - Hoạt động 100% cục bộ trên trình duyệt (0 chi phí server), hỗ trợ Web Share API trên di động và tải PNG trên máy tính.
 * - Kèm nhận diện thương hiệu Yubao Lang (yubao.online) tự nhiên khi học viên chia sẻ lên Facebook / Zalo / TikTok.
 */

export interface AchievementShareStats {
  learnerName: string;
  streakDays: number;
  totalXp: number;
  zhPct: number;
  enPct: number;
  jaPct: number;
  zhWords: number;
  enSymbols: number;
  jaSymbols: number;
  refCode?: string;
}

export function buildReferralInviteLink(refCode?: string): string {
  const clean = String(refCode ?? '')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 16);
  return clean ? `https://yubao.online/?ref=${encodeURIComponent(clean)}` : 'https://yubao.online/';
}

export function buildReferralShareText(stats: Pick<AchievementShareStats, 'learnerName' | 'streakDays' | 'refCode'>): {
  url: string;
  text: string;
} {
  const url = buildReferralInviteLink(stats.refCode);
  const name = stats.learnerName.trim() || 'Mình';
  const streakClause = stats.streakDays > 0 ? ` (đang giữ chuỗi ${stats.streakDays} ngày học liên tiếp)` : '';
  return {
    url,
    text: `${name} đang tự học Tiếng Trung · Tiếng Anh · Tiếng Nhật miễn phí 100%, không quảng cáo trên Yubao Lang${streakClause}. Có đủ Pinyin, 44 âm IPA, Kana, tập viết nét Hán tự, học qua bài hát và chấm phát âm bằng micro. Vào học thử ngay không cần tải app: ${url}`,
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function renderAchievementShareCardCanvas(stats: AchievementShareStats): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Nền than chì êm mắt + ánh hào quang ngọc bích / xanh thiên thanh
  const bg = ctx.createLinearGradient(0, 0, 1080, 1350);
  bg.addColorStop(0, '#14181F');
  bg.addColorStop(0.52, '#1A202A');
  bg.addColorStop(1, '#12161D');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1350);

  const glow1 = ctx.createRadialGradient(220, 220, 10, 220, 220, 520);
  glow1.addColorStop(0, 'rgba(16, 185, 129, 0.22)');
  glow1.addColorStop(1, 'rgba(16, 185, 129, 0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, 1080, 1350);

  const glow2 = ctx.createRadialGradient(880, 1040, 10, 880, 1040, 520);
  glow2.addColorStop(0, 'rgba(14, 165, 233, 0.20)');
  glow2.addColorStop(1, 'rgba(14, 165, 233, 0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, 1080, 1350);

  // Header badge
  drawRoundedRect(ctx, 84, 88, 912, 1174, 44);
  ctx.fillStyle = 'rgba(30, 36, 46, 0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(110, 199, 181, 0.28)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Logo squircle
  const iconGrad = ctx.createLinearGradient(140, 148, 228, 236);
  iconGrad.addColorStop(0, '#2563EB');
  iconGrad.addColorStop(0.55, '#0EA5E9');
  iconGrad.addColorStop(1, '#10B981');
  drawRoundedRect(ctx, 140, 148, 88, 88, 24);
  ctx.fillStyle = iconGrad;
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 54px "Be Vietnam Pro", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Y', 184, 212);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#E8EEF5';
  ctx.font = '800 40px "Be Vietnam Pro", "Segoe UI", sans-serif';
  ctx.fillText('Yubao Lang', 252, 190);
  ctx.fillStyle = '#7DE2D1';
  ctx.font = '700 24px "Be Vietnam Pro", "Segoe UI", sans-serif';
  ctx.fillText('TIẾN ĐỘ TỰ HỌC NGOẠI NGỮ · MIỄN PHÍ 100%', 252, 226);

  // Tên người học
  const safeName = (stats.learnerName.trim() || 'Học viên Yubao').slice(0, 28);
  ctx.fillStyle = '#94A3B8';
  ctx.font = '700 26px "Be Vietnam Pro", "Segoe UI", sans-serif';
  ctx.fillText('HỌC VIÊN', 140, 326);
  ctx.fillStyle = '#F1F5F9';
  ctx.font = '800 58px "Be Vietnam Pro", "Segoe UI", sans-serif';
  ctx.fillText(safeName, 140, 396);

  // 2 thẻ nổi bật: Chuỗi ngày & Tổng XP
  const drawStatTile = (x: number, label: string, value: string, accent: string) => {
    drawRoundedRect(ctx, x, 444, 384, 152, 26);
    ctx.fillStyle = 'rgba(20, 24, 32, 0.85)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.12)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#94A3B8';
    ctx.font = '700 24px "Be Vietnam Pro", "Segoe UI", sans-serif';
    ctx.fillText(label, x + 28, 496);
    ctx.fillStyle = accent;
    ctx.font = '800 54px "Be Vietnam Pro", "Segoe UI", sans-serif';
    ctx.fillText(value, x + 28, 566);
  };
  drawStatTile(140, 'CHUỖI HỌC LIÊN TIẾP', `${Math.max(0, stats.streakDays)} ngày`, '#F5B85B');
  drawStatTile(556, 'ĐIỂM KINH NGHIỆM', `${Math.max(0, stats.totalXp).toLocaleString('en-US')} XP`, '#5EEAD4');

  // 3 Thanh tiến độ ngôn ngữ
  const rows: Array<{ label: string; pct: number; sub: string; color: string }> = [
    { label: 'Tiếng Trung (Pinyin & Hán tự)', pct: stats.zhPct, sub: `${stats.zhWords} Hán tự`, color: '#34D399' },
    { label: 'Tiếng Anh (44 âm IPA & Giao tiếp)', pct: stats.enPct, sub: `${stats.enSymbols} âm/từ`, color: '#38BDF8' },
    { label: 'Tiếng Nhật (Kana & Kanji)', pct: stats.jaPct, sub: `${stats.jaSymbols} Kana/Kanji`, color: '#A78BFA' },
  ];

  rows.forEach((row, i) => {
    const y = 656 + i * 134;
    drawRoundedRect(ctx, 140, y, 800, 112, 24);
    ctx.fillStyle = 'rgba(20, 24, 32, 0.72)';
    ctx.fill();
    ctx.fillStyle = '#E2E8F0';
    ctx.font = '700 28px "Be Vietnam Pro", "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(row.label, 168, y + 46);
    ctx.fillStyle = row.color;
    ctx.textAlign = 'right';
    ctx.font = '800 28px "Be Vietnam Pro", "Segoe UI", sans-serif';
    ctx.fillText(`${Math.max(0, Math.min(100, row.pct))}% · ${row.sub}`, 912, y + 46);

    ctx.textAlign = 'left';
    drawRoundedRect(ctx, 168, y + 68, 744, 18, 9);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.fill();
    const barW = Math.max(22, Math.round((Math.max(0, Math.min(100, row.pct)) / 100) * 744));
    drawRoundedRect(ctx, 168, y + 68, barW, 18, 9);
    ctx.fillStyle = row.color;
    ctx.fill();
  });

  // Footer CTA pill
  const ctaGrad = ctx.createLinearGradient(140, 1084, 940, 1200);
  ctaGrad.addColorStop(0, '#0EA5E9');
  ctaGrad.addColorStop(1, '#10B981');
  drawRoundedRect(ctx, 140, 1086, 800, 116, 30);
  ctx.fillStyle = ctaGrad;
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 44px "Be Vietnam Pro", "Segoe UI", sans-serif';
  ctx.fillText('YUBAO.ONLINE', 540, 1144);
  ctx.font = '700 24px "Be Vietnam Pro", "Segoe UI", sans-serif';
  ctx.fillText('Tự học Trung · Anh · Nhật miễn phí 100% · Không quảng cáo', 540, 1182);

  return canvas;
}

export async function shareOrDownloadAchievementCard(
  stats: AchievementShareStats,
): Promise<{ ok: boolean; method: 'web-share' | 'download' | 'clipboard'; messageVi: string }> {
  const invite = buildReferralShareText(stats);
  const canvas = renderAchievementShareCardCanvas(stats);
  if (canvas && typeof canvas.toBlob === 'function') {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
    if (blob) {
      const fileName = 'yubao-lang-thanh-tich.png';
      try {
        if (typeof File !== 'undefined' && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
          const file = new File([blob], fileName, { type: 'image/png' });
          const nav = navigator as Navigator & { canShare?: (data?: ShareData) => boolean };
          if (typeof nav.canShare === 'function' && nav.canShare({ files: [file] })) {
            await navigator.share({
              title: 'Tiến độ học ngoại ngữ trên Yubao Lang',
              text: invite.text,
              url: invite.url,
              files: [file],
            });
            return { ok: true, method: 'web-share', messageVi: 'Đã mở bảng chia sẻ ảnh thành tích Yubao Lang!' };
          }
        }
      } catch {
        // Fallback tải ảnh nếu người dùng đóng hộp thoại share hoặc trình duyệt không hỗ trợ file share
      }

      if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' && typeof document !== 'undefined') {
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = fileName;
        a.click();
        setTimeout(() => {
          try {
            URL.revokeObjectURL(blobUrl);
          } catch {
            // ignore
          }
        }, 15_000);
        return {
          ok: true,
          method: 'download',
          messageVi: 'Đã tải ảnh thành tích (yubao-lang-thanh-tich.png) — bạn có thể đăng ngay lên Story / Zalo / Facebook!',
        };
      }
    }
  }

  try {
    await navigator.clipboard.writeText(invite.text);
    return { ok: true, method: 'clipboard', messageVi: 'Đã sao chép lời mời & link yubao.online để chia sẻ cho bạn bè!' };
  } catch {
    return { ok: false, method: 'clipboard', messageVi: invite.url };
  }
}
