/**
 * Cổng Xác Thực Công Khai Hồ Sơ Năng Lực Số (`CertificateVerifyScreen.ts` — Đợt 5):
 * - Route `#/verify/:certId`: Kiểm tra toàn vẹn SHA-256/Ed25519 của Giấy Xác Thực Năng Lực Yubao (Open Badges 3.0).
 * - Hiển thị Khung Hồ Sơ song ngữ chuẩn in PDF 300 DPI (`window.print()`), bảng điểm 4 kỹ năng,
 *   cấp độ giám sát (Tier 1–4), nút Add to LinkedIn & tải tệp Open Badges 3.0 JSON-LD.
 * - Minh bạch pháp lý 100%: nêu rõ không thay thế văn bằng/chứng chỉ nhà nước theo Luật Giáo dục 2019 & TT 21/2019/TT-BGDĐT.
 */
import { renderAppShell } from '../components/AppShell';
import {
  buildLinkedInAddCertUrl,
  fetchVerifiedCredentialById,
  verifyIssuedCredentialHash,
  type IssuedCredentialRecord,
} from '../services/examHallEngine';
import { ensureProgress, ensureSettings } from '../services/srsEngine';
import { escapeHtml } from '../utils/html';

/** Vẽ ma trận dấu vân tay xác thực xác định từ certId + payloadSha256 (100% offline, không gọi CDN ngoài). */
function buildVerifySealMatrix(seedText: string): number[][] {
  const size = 15;
  const grid: number[][] = Array.from({ length: size }, () => Array(size).fill(0));
  const paintFinder = (ox: number, oy: number) => {
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const border = r === 0 || r === 4 || c === 0 || c === 4;
        const center = r === 2 && c === 2;
        grid[oy + r][ox + c] = border || center ? 1 : 0;
      }
    }
  };
  paintFinder(0, 0);
  paintFinder(size - 5, 0);
  paintFinder(0, size - 5);

  let h = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    h ^= seedText.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inFinder = (r < 6 && c < 6) || (r < 6 && c >= size - 6) || (r >= size - 6 && c < 6);
      if (inFinder) continue;
      h ^= (r * 31 + c * 17) & 0xff;
      h = Math.imul(h, 16777619);
      grid[r][c] = (h >>> 31) ^ ((h >>> 15) & 1);
    }
  }
  return grid;
}

export function renderVerifySealSvg(certId: string, payloadSha256: string): string {
  const grid = buildVerifySealMatrix(`${certId}:${payloadSha256}`);
  const cell = 5;
  const pad = 6;
  const dim = grid.length * cell + pad * 2;
  const rects: string[] = [];
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      if (grid[r][c]) {
        rects.push(`<rect x="${pad + c * cell}" y="${pad + r * cell}" width="${cell}" height="${cell}" rx="0.8" fill="currentColor" />`);
      }
    }
  }
  return `<svg viewBox="0 0 ${dim} ${dim}" width="84" height="84" role="img" aria-label="Dấu vân tay xác thực ${escapeHtml(certId)}" style="color:var(--ac-ink);display:block;">${rects.join('')}</svg>`;
}

/** Xuất ảnh Giấy Xác Thực Năng Lực độ phân giải HD (1200×800 PNG) ngay trên trình duyệt, 100% offline. */
export function renderCredentialCardToCanvas(record: IssuedCredentialRecord, langLabel: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 800;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // Nền giấy kem sang trọng + viền đôi xanh ngọc & ánh kim
  ctx.fillStyle = '#f8faf8';
  ctx.fillRect(0, 0, 1200, 800);
  ctx.strokeStyle = '#0f766e';
  ctx.lineWidth = 10;
  ctx.strokeRect(24, 24, 1152, 752);
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(40, 40, 1120, 720);

  // Header
  ctx.fillStyle = '#0f766e';
  ctx.font = '700 20px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText('YUBAO LANG · DIGITAL PROFICIENCY CREDENTIAL (OPEN BADGES 3.0)', 72, 98);

  ctx.fillStyle = '#0f172a';
  ctx.font = '800 40px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText('GIẤY XÁC THỰC NĂNG LỰC NGOẠI NGỮ', 72, 154);

  ctx.fillStyle = '#475569';
  ctx.font = '600 20px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText(`${langLabel} · Khung Năng Lực Bậc ${record.band}/10 · Hạng ${record.grade} · Giám sát Tier ${record.proctoringTier}`, 72, 192);

  // Dấu xác thực góc phải
  const matrix = buildVerifySealMatrix(`${record.certId}:${record.payloadSha256}`);
  const cell = 7;
  const mx = 1015;
  const my = 72;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(mx - 10, my - 10, matrix.length * cell + 20, matrix.length * cell + 20);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(mx - 10, my - 10, matrix.length * cell + 20, matrix.length * cell + 20);
  ctx.fillStyle = '#0f172a';
  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix[r].length; c++) {
      if (matrix[r][c]) ctx.fillRect(mx + c * cell, my + r * cell, cell - 0.6, cell - 0.6);
    }
  }

  // Học viên
  ctx.textAlign = 'center';
  ctx.fillStyle = '#64748b';
  ctx.font = '700 18px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText('CHỨNG NHẬN HỌC VIÊN', 600, 276);

  ctx.fillStyle = '#0f172a';
  ctx.font = '800 48px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText(record.holderName.slice(0, 36), 600, 340);

  ctx.fillStyle = '#334155';
  ctx.font = '600 22px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText(
    `Hoàn thành bài kiểm tra 4 kỹ năng đạt tổng điểm ${record.scores.totalPct}% · Độ liêm chính phòng thi ${record.integrityScore}/100`,
    600,
    388,
  );

  // 4 hộp điểm kỹ năng
  const skills: Array<[string, number]> = [
    ['NGHE', record.scores.listening],
    ['ĐỌC', record.scores.reading],
    ['VIẾT', record.scores.writing],
    ['NÓI', record.scores.speaking],
  ];
  const boxW = 225;
  const gap = 30;
  const startX = (1200 - (boxW * 4 + gap * 3)) / 2;
  skills.forEach(([label, val], idx) => {
    const bx = startX + idx * (boxW + gap);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(bx, 430, boxW, 124);
    ctx.strokeStyle = '#99f6e4';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, 430, boxW, 124);
    ctx.fillStyle = '#0f766e';
    ctx.font = '700 17px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(label, bx + boxW / 2, 472);
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 38px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(`${val}%`, bx + boxW / 2, 526);
  });

  // Footer xác thực & minh bạch pháp lý
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0f172a';
  ctx.font = '700 16px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText(`Mã hồ sơ: ${record.certId}   ·   Ngày cấp: ${record.issuedAt.slice(0, 10)}   ·   Tra cứu: https://yubao.online/#/verify/${record.certId}`, 72, 622);

  ctx.fillStyle = '#475569';
  ctx.font = '500 14px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText(`Chữ ký số: ${record.signaturePreview} · Đề xuất đánh giá lại: ${record.recommendedRenewalAt.slice(0, 10)}`, 72, 654);
  ctx.fillText('Tuyên bố minh bạch: Hồ sơ ghi nhận kết quả học tập & kiểm tra nội bộ trên nền tảng Yubao Lang (Open Badges 3.0),', 72, 692);
  ctx.fillText('không thay thế văn bằng/chứng chỉ nhà nước theo Luật Giáo dục 2019 & Thông tư 21/2019/TT-BGDĐT.', 72, 716);

  return canvas;
}

export async function renderCertificateVerifyScreen(root: HTMLElement, rawCertId: string): Promise<() => void> {
  const certId = decodeURIComponent((rawCertId || '').trim());
  const [progress, settings] = await Promise.all([ensureProgress(), ensureSettings()]);
  const body = renderAppShell({ root, lang: settings.activeLang ?? 'zh', progress, settings });

  let record: IssuedCredentialRecord | null = await fetchVerifiedCredentialById(certId);
  let hashValid = false;
  const isDemo = !record && certId.toUpperCase() === 'DEMO';

  if (isDemo) {
    record = {
      certId: 'YB-ZH-B5-2026-DEMO8888',
      holderName: 'Học viên Minh Họa Yubao',
      lang: 'zh',
      band: 5,
      tier: 'verified_proctored',
      grade: 'Merit',
      proctoringTier: 3,
      reviewStatus: 'ISSUED_AI_VERIFIED',
      scores: { listening: 86, reading: 88, writing: 84, speaking: 82, totalPct: 85 },
      integrityScore: 98,
      issuedAt: '2026-12-16T08:00:00.000Z',
      recommendedRenewalAt: '2028-12-16T08:00:00.000Z',
      payloadSha256: 'demo-sha256-verified',
      signaturePreview: 'ed25519:demo-verified-signature',
      weakTags: [],
      vcJsonLd: {
        '@context': ['https://www.w3.org/ns/credentials/v2', 'https://purl.imsglobal.org/spec/ob/v3p0/context-3.0.3.json'],
        id: 'https://yubao.online/#/verify/YB-ZH-B5-2026-DEMO8888',
        type: ['VerifiableCredential', 'OpenBadgeCredential'],
      },
    };
    hashValid = true;
  } else if (record) {
    hashValid = await verifyIssuedCredentialHash(record);
  }

  if (!record) {
    body.innerHTML = `
      <section class="clay-card" style="padding:24px;max-width:620px;margin:24px auto;text-align:center;">
        <div class="yw-room-pill" style="margin-bottom:10px;">Cổng Tra Cứu Công Khai</div>
        <h1 style="margin:0 0 8px;font-size:21px;font-weight:900;color:var(--ac-ink);">Không tìm thấy mã hồ sơ "${escapeHtml(certId || '(trống)')}"</h1>
        <p style="margin:0 0 16px;font-size:13.5px;color:var(--ac-muted);line-height:1.55;">
          Mã hồ sơ không tồn tại trên thiết bị này hoặc đã bị thu hồi. Bạn có thể xem bản mẫu hoặc vào Phòng Thi Thực Tế để thi lấy Hồ Sơ Năng Lực Số mới.
        </p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
          <a href="#/verify/DEMO" class="btn btn-soft">Xem bản mẫu xác thực</a>
          <a href="#/exam-hall" class="btn btn-comm">Mở Phòng Thi Thực Tế →</a>
        </div>
      </section>
    `;
    return () => {};
  }

  const linkedInUrl = buildLinkedInAddCertUrl(record);
  const langLabel = record.lang === 'zh' ? 'Tiếng Trung' : record.lang === 'en' ? 'Tiếng Anh' : 'Tiếng Nhật';
  const reviewBadge =
    record.reviewStatus === 'PROVISIONAL_PENDING_HUMAN_REVIEW'
      ? 'Điểm tạm thời AI · Đang chờ Hội đồng Giám khảo duyệt (24–48h)'
      : 'Hợp lệ · Đã xác thực toàn vẹn chữ ký số Ed25519 / Open Badges 3.0';

  body.innerHTML = `
    <div style="max-width:820px;margin:0 auto;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <span style="padding:5px 12px;border-radius:999px;background:${hashValid ? 'var(--ac-brand-soft)' : 'var(--ac-err-soft)'};color:${hashValid ? 'var(--ac-brand-text)' : 'var(--ac-err)'};font-size:12px;font-weight:800;">
            ${hashValid ? '✓ XÁC THỰC HỢP LỆ' : '✕ CẢNH BÁO SAI LỆCH DỮ LIỆU'}
          </span>
          <span style="font-size:12px;color:var(--ac-muted);font-weight:700;">${escapeHtml(reviewBadge)}</span>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-sm btn-comm" data-cert-download-png>Tải Ảnh Bằng HD (.png)</button>
          <button type="button" class="btn btn-sm btn-soft" data-cert-print>In / Lưu PDF 300 DPI</button>
          <button type="button" class="btn btn-sm btn-soft" data-cert-download-vc>Tải Open Badges 3.0 (.json)</button>
          <button type="button" class="btn btn-sm btn-soft" data-cert-copy-link>Sao chép link xác thực</button>
          <a href="${escapeHtml(linkedInUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-soft">Thêm vào LinkedIn ↗</a>
        </div>
      </div>

      <article class="clay-card" data-printable-credential style="padding:28px 30px;border:2px solid var(--ac-brand);">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;border-bottom:1px solid var(--ac-border);padding-bottom:14px;margin-bottom:18px;">
          <div>
            <div style="font-size:12px;font-weight:900;letter-spacing:0.08em;color:var(--ac-brand-text);text-transform:uppercase;">YUBAO LANG · DIGITAL PROFICIENCY CREDENTIAL</div>
            <h1 style="margin:5px 0 3px;font-size:24px;font-weight:900;color:var(--ac-ink);">Giấy Xác Thực Năng Lực Ngoại Ngữ Yubao</h1>
            <div style="font-size:13px;color:var(--ac-muted);">Ngôn ngữ: ${escapeHtml(langLabel)} · Khung năng lực Bậc ${record.band}/10 · Hạng ${escapeHtml(record.grade)}</div>
          </div>
          <div style="display:flex;align-items:center;gap:12px;">
            <div style="text-align:right;font-size:12px;color:var(--ac-muted);">
              <div><strong>Mã hồ sơ:</strong> ${escapeHtml(record.certId)}</div>
              <div><strong>Cấp giám sát:</strong> Tier ${record.proctoringTier}${record.proctoringTier >= 3 ? ' (2 Camera DET)' : ''}</div>
              <div><strong>Ngày cấp:</strong> ${escapeHtml(record.issuedAt.slice(0, 10))}</div>
            </div>
            <div data-cert-verify-seal style="padding:4px;border-radius:10px;background:var(--ac-surface-soft);border:1px solid var(--ac-border-strong);" title="Dấu vân tay xác thực SHA-256">
              ${renderVerifySealSvg(record.certId, record.payloadSha256)}
            </div>
          </div>
        </div>

        <div style="text-align:center;margin:14px 0 20px;">
          <div style="font-size:12.5px;color:var(--ac-muted);text-transform:uppercase;letter-spacing:0.05em;">Xác nhận học viên</div>
          <div style="font-size:28px;font-weight:900;color:var(--ac-ink);margin:6px 0;">${escapeHtml(record.holderName)}</div>
          <div style="font-size:14px;color:var(--ac-ink-2);">
            Đã hoàn thành bài kiểm tra thực tế 4 kỹ năng trên hệ thống Yubao Lang đạt tổng điểm <strong>${record.scores.totalPct}%</strong> (Độ liêm chính phòng thi: <strong>${record.integrityScore}/100</strong>).
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:18px;">
          <div style="padding:11px;border-radius:11px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);text-align:center;">
            <div style="font-size:11px;color:var(--ac-muted);font-weight:700;">NGHE</div>
            <div style="font-size:20px;font-weight:900;color:var(--ac-ink);">${record.scores.listening}%</div>
          </div>
          <div style="padding:11px;border-radius:11px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);text-align:center;">
            <div style="font-size:11px;color:var(--ac-muted);font-weight:700;">ĐỌC</div>
            <div style="font-size:20px;font-weight:900;color:var(--ac-ink);">${record.scores.reading}%</div>
          </div>
          <div style="padding:11px;border-radius:11px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);text-align:center;">
            <div style="font-size:11px;color:var(--ac-muted);font-weight:700;">VIẾT</div>
            <div style="font-size:20px;font-weight:900;color:var(--ac-ink);">${record.scores.writing}%</div>
          </div>
          <div style="padding:11px;border-radius:11px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);text-align:center;">
            <div style="font-size:11px;color:var(--ac-muted);font-weight:700;">NÓI</div>
            <div style="font-size:20px;font-weight:900;color:var(--ac-ink);">${record.scores.speaking}%</div>
          </div>
        </div>

        <div style="padding:12px 14px;border-radius:11px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);font-size:11.5px;color:var(--ac-muted);line-height:1.55;">
          <div><strong>Chữ ký số:</strong> <code>${escapeHtml(record.signaturePreview)}</code> · <strong>Khuyến nghị đánh giá lại:</strong> ${escapeHtml(record.recommendedRenewalAt.slice(0, 10))}</div>
          <div style="margin-top:4px;">
            <strong>Tuyên bố pháp lý:</strong> Giấy Xác Thực Năng Lực này ghi nhận kết quả học tập và kiểm tra nội bộ trên nền tảng Yubao Lang (chuẩn Open Badges 3.0), <strong>không phải văn bằng/chứng chỉ thuộc hệ thống giáo dục quốc dân và không thay thế chứng chỉ ngoại ngữ quốc tế do cơ quan khảo thí nhà nước cấp</strong> theo Luật Giáo dục 2019 &amp; Thông tư 21/2019/TT-BGDĐT.
          </div>
        </div>
      </article>

      <div style="margin-top:14px;display:flex;gap:10px;flex-wrap:wrap;">
        <a href="#/exam-hall" class="btn btn-sm btn-soft">← Quay về Phòng Thi Thực Tế</a>
        <a href="#/mastery-path" class="btn btn-sm btn-soft">Xem Lộ Trình 10 Bậc</a>
      </div>
    </div>
  `;

  body.querySelector<HTMLButtonElement>('[data-cert-download-png]')?.addEventListener('click', () => {
    if (!record) return;
    const canvas = renderCredentialCardToCanvas(record, langLabel);
    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${record.certId}.png`;
    a.click();
  });

  body.querySelector<HTMLButtonElement>('[data-cert-copy-link]')?.addEventListener('click', async (ev) => {
    if (!record) return;
    const btn = ev.currentTarget as HTMLButtonElement;
    const verifyUrl = `https://yubao.online/#/verify/${encodeURIComponent(record.certId)}`;
    try {
      await navigator.clipboard.writeText(verifyUrl);
      btn.textContent = '✓ Đã sao chép link';
    } catch {
      btn.textContent = verifyUrl;
    }
  });

  body.querySelector<HTMLButtonElement>('[data-cert-print]')?.addEventListener('click', () => {
    window.print();
  });

  body.querySelector<HTMLButtonElement>('[data-cert-download-vc]')?.addEventListener('click', () => {
    if (!record) return;
    const blob = new Blob([JSON.stringify(record.vcJsonLd, null, 2)], { type: 'application/ld+json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${record.certId}.openbadges3.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  return () => {};
}
