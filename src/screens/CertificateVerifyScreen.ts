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
          <button type="button" class="btn btn-sm btn-soft" data-cert-print>In / Lưu PDF 300 DPI</button>
          <button type="button" class="btn btn-sm btn-soft" data-cert-download-vc>Tải Open Badges 3.0 (.json)</button>
          <a href="${escapeHtml(linkedInUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-comm">Thêm vào LinkedIn ↗</a>
        </div>
      </div>

      <article class="clay-card" data-printable-credential style="padding:28px 30px;border:2px solid var(--ac-brand);">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;border-bottom:1px solid var(--ac-border);padding-bottom:14px;margin-bottom:18px;">
          <div>
            <div style="font-size:12px;font-weight:900;letter-spacing:0.08em;color:var(--ac-brand-text);text-transform:uppercase;">YUBAO LANG · DIGITAL PROFICIENCY CREDENTIAL</div>
            <h1 style="margin:5px 0 3px;font-size:24px;font-weight:900;color:var(--ac-ink);">Giấy Xác Thực Năng Lực Ngoại Ngữ Yubao</h1>
            <div style="font-size:13px;color:var(--ac-muted);">Ngôn ngữ: ${escapeHtml(langLabel)} · Khung năng lực Bậc ${record.band}/10 · Hạng ${escapeHtml(record.grade)}</div>
          </div>
          <div style="text-align:right;font-size:12px;color:var(--ac-muted);">
            <div><strong>Mã hồ sơ:</strong> ${escapeHtml(record.certId)}</div>
            <div><strong>Cấp giám sát:</strong> Tier ${record.proctoringTier}${record.proctoringTier >= 3 ? ' (2 Camera DET)' : ''}</div>
            <div><strong>Ngày cấp:</strong> ${escapeHtml(record.issuedAt.slice(0, 10))}</div>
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
