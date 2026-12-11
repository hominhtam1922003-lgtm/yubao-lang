/**
 * Trang Thông Tin "Dành cho phụ huynh" (`ForParentsScreen.ts` — DT2-011 / PHẦN 4):
 * Viết gọn gàng, thân thiện đúng 4 điều phụ huynh cần:
 * 1. Con học gì và mỗi buổi bao lâu
 * 2. Dữ liệu của con ở đâu & quyền riêng tư giọng nói (Apple/Google Web Speech tắt mặc định)
 * 3. Cách tải bản sao lưu và xoá toàn bộ dữ liệu của con (qua Cổng phụ huynh)
 */

import { renderAppShell } from '../components/AppShell';
import { requestDeleteAccountFlow } from '../components/DeleteAccountModal';
import { openParentGateModal } from '../components/ParentGateModal';
import { getAgeBandPolicy, isVoiceCloudAllowedForSettings, resolveEffectiveAgeBand } from '../services/ageBandPolicy';
import { exportFullBackup, getAuthState, resetAllProgressAndCloud } from '../services/authService';
import { syncActiveProfileMetaFromSettings } from '../services/parentProfileStore';
import { signBackupEnvelope } from '../services/securityGuard';
import { ensureProgress, ensureSettings, saveSettings } from '../services/srsEngine';
import { escapeHtml } from '../utils/html';

export async function renderForParentsScreen(root: HTMLElement): Promise<() => void> {
  const [progress, settings] = await Promise.all([ensureProgress(), ensureSettings()]);
  const activeLang = settings.activeLang ?? 'zh';
  const backPathHref = activeLang === 'zh' ? '#/path' : `#/${activeLang}/path`;
  const body = renderAppShell({ root, lang: activeLang, progress, settings });
  let statusMsg = '';
  let statusIsErr = false;

  const render = () => {
    const band = resolveEffectiveAgeBand(settings);
    const policy = getAgeBandPolicy(band);
    const voiceAllowed = isVoiceCloudAllowedForSettings(settings);
    const isSignedIn = getAuthState().kind === 'signed-in';

    body.innerHTML = `
      <div style="max-width:760px;margin:0 auto;">
        <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-bottom:18px;">
          <div>
            <span class="yw-room-pill" style="margin-bottom:8px;">Minh bạch &amp; An toàn trẻ em</span>
            <h1 style="margin:6px 0 4px;font-size:25px;font-weight:800;color:var(--ac-ink);">Dành cho phụ huynh</h1>
            <div style="font-size:14px;color:var(--ac-muted);">Con học gì, mỗi buổi bao lâu, dữ liệu nằm ở đâu và cách xoá dữ liệu của con.</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <a href="${backPathHref}" class="btn btn-sm btn-soft" data-fp-path-link>← Về Lộ trình học</a>
            <a href="#/parents" class="btn btn-sm btn-comm">Mở Khu vực phụ huynh →</a>
            <a href="#/privacy" class="btn btn-sm btn-soft" data-fp-privacy-link>Chính sách bảo mật</a>
            <a href="#/terms" class="btn btn-sm btn-soft" data-fp-terms-link>Điều khoản &amp; Hoàn tiền</a>
            <a href="#/profile" class="btn btn-sm btn-soft">Về Hồ sơ</a>
          </div>
        </div>

        ${
          statusMsg
            ? `<div data-fp-status role="status" style="padding:12px 15px;border-radius:14px;margin-bottom:16px;font-size:13.5px;font-weight:700;background:${statusIsErr ? 'var(--ac-err-soft)' : 'var(--ac-brand-soft)'};border:1.5px solid ${statusIsErr ? 'var(--ac-err)' : 'var(--ac-brand)'};color:${statusIsErr ? 'var(--ac-err-deep)' : 'var(--ac-brand-text)'};">${escapeHtml(statusMsg)}</div>`
            : ''
        }

        <!-- PHẦN 1: CON HỌC GÌ & MỖI BUỔI BAO LÂU -->
        <section class="clay-card" data-fp-section="what-we-teach" style="padding:22px;margin-bottom:16px;">
          <h2 style="margin:0 0 10px;font-size:18px;font-weight:800;color:var(--ac-ink);">1. Con học gì và mỗi buổi bao lâu?</h2>
          <p style="margin:0 0 12px;font-size:14px;color:var(--ac-ink-2);line-height:1.6;">
            Yubao Lang giúp con làm quen 3 ngôn ngữ <strong>Tiếng Trung</strong>, <strong>Tiếng Anh</strong> và <strong>Tiếng Nhật</strong> theo lộ trình chia theo từng độ tuổi, hoàn toàn <strong>miễn phí và không quảng cáo</strong>.
          </p>
          <ul style="margin:0;padding-left:20px;display:grid;gap:7px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.55;">
            <li><strong>4–6 tuổi (Mầm non):</strong> Học bằng nghe giọng đọc và chạm hình minh hoạ, mỗi bài ngắn 2–3 từ quen thuộc, không bắt viết hay gõ chữ. Ứng dụng nhắc nghỉ sau <strong>8 phút</strong> mỗi buổi.</li>
            <li><strong>7–11 tuổi (Tiểu học):</strong> Học từ vựng, câu giao tiếp đời thường, đọc truyện và luyện nghe — ẩn toàn bộ nội dung dành cho người lớn và không có bảng xếp hạng so sánh. Nhắc nghỉ sau <strong>15 phút</strong> mỗi buổi.</li>
            <li><strong>12+ tuổi &amp; Người lớn:</strong> Mở rộng dần từ vựng, đọc hiểu và hội thoại thực tế; nhắc nghỉ sau <strong>25–30 phút</strong>.</li>
            <li><strong>Học thoải mái, không phạt:</strong> Khi chọn nhầm, con được ôn lại nhẹ nhàng để nhớ lâu, không trừ điểm hay gây áp lực.</li>
          </ul>
        </section>

        <!-- PHẦN 2: DỮ LIỆU CỦA CON Ở ĐÂU -->
        <section class="clay-card" data-fp-section="data-privacy" style="padding:22px;margin-bottom:16px;">
          <h2 style="margin:0 0 10px;font-size:18px;font-weight:800;color:var(--ac-ink);">2. Dữ liệu của con ở đâu?</h2>
          <ul style="margin:0 0 14px;padding-left:20px;display:grid;gap:8px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.55;">
            <li><strong>Dữ liệu nằm trên máy của con:</strong> Tên hiển thị, nhóm tuổi (${escapeHtml(policy.labelVi)}), các bài đã học và từ cần ôn đều lưu trực tiếp trên thiết bị này khi học không đăng nhập.</li>
            <li><strong>Đồng bộ sang máy khác (tuỳ chọn):</strong> Chỉ khi cha/mẹ chủ động đăng nhập tài khoản trong mục Hồ sơ, tiến độ mới được sao lưu lên tài khoản riêng của gia đình.</li>
            <li><strong>Không dùng camera, vị trí hay thanh toán:</strong> Ứng dụng không xin quyền máy ảnh, định vị, danh bạ hay thu phí.</li>
            <li><strong>Giọng nói khi luyện phát âm:</strong> Bản thu tự nghe lại chỉ giữ tạm trên máy rồi tự xoá ngay khi rời bài, không tải lên máy chủ. Tính năng chấm đọc tự động của trình duyệt <strong>Apple (Safari/iPhone/iPad)</strong> hoặc <strong>Google (Chrome)</strong> luôn <strong>tắt mặc định</strong> với hồ sơ trẻ em.</li>
          </ul>

          <div data-voice-lifecycle-table style="margin-bottom:14px;border-radius:14px;border:1.5px solid var(--ac-border);overflow:hidden;background:var(--ac-surface);">
            <div style="padding:10px 14px;background:var(--ac-bg-soft);border-bottom:1px solid var(--ac-border);font-size:13px;font-weight:800;color:var(--ac-ink);">
              Cam kết bảo vệ bản thu giọng nói của con
            </div>
            <div style="display:grid;font-size:13px;color:var(--ac-ink-2);line-height:1.55;">
              <div style="display:grid;grid-template-columns:130px 1fr;gap:10px;padding:10px 14px;border-bottom:1px solid var(--ac-border);">
                <strong style="color:var(--ac-ink);">Lưu ở đâu?</strong>
                <span>Chỉ giữ tạm ngay <strong>trên máy của con</strong> trong lúc luyện (không lưu thành tệp trên máy và không gửi lên máy chủ).</span>
              </div>
              <div style="display:grid;grid-template-columns:130px 1fr;gap:10px;padding:10px 14px;border-bottom:1px solid var(--ac-border);">
                <strong style="color:var(--ac-ink);">Lưu bao lâu?</strong>
                <span>Chỉ giữ tối đa <strong>1 câu đang luyện</strong>; tự xoá ngay khi thu câu mới, chuyển câu, rời màn hình, khoá máy/đóng trang, đổi hồ sơ con hoặc sau tối đa <strong>5 phút</strong>.</span>
              </div>
              <div style="display:grid;grid-template-columns:130px 1fr;gap:10px;padding:10px 14px;border-bottom:1px solid var(--ac-border);">
                <strong style="color:var(--ac-ink);">Ai nghe được?</strong>
                <span>Chỉ người đang cầm máy. Chấm đọc tự động của trình duyệt Apple (Safari/iPhone/iPad) hoặc Google (Chrome) luôn <strong>tắt mặc định</strong> với trẻ em và chỉ bật khi cha/mẹ cho phép qua Cổng phụ huynh.</span>
              </div>
              <div style="display:grid;grid-template-columns:130px 1fr;gap:10px;padding:10px 14px;">
                <strong style="color:var(--ac-ink);">Xoá thế nào?</strong>
                <span>Tự xoá sạch tức thì ngay khi rời câu học mà không cần thao tác tay; cha/mẹ có thể tắt nhận dạng giọng nói hoặc xoá toàn bộ dữ liệu bất cứ lúc nào.</span>
              </div>
            </div>
          </div>

          <div style="padding:13px 15px;border-radius:14px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
            <div>
              <div style="font-size:13.5px;font-weight:800;color:var(--ac-ink);">Nhận dạng giọng nói qua trình duyệt (Apple / Google)</div>
              <div style="font-size:12.5px;color:var(--ac-muted);">Trạng thái hiện tại: <strong data-fp-voice-state>${voiceAllowed ? 'Đang bật' : 'Đang tắt (an toàn cho trẻ)'}</strong></div>
            </div>
            <button type="button" class="btn btn-sm ${voiceAllowed ? 'btn-soft' : 'btn-comm'}" data-fp-toggle-voice>
              ${voiceAllowed ? 'Tắt nhận dạng giọng nói' : 'Bật nhận dạng giọng nói'}
            </button>
          </div>
        </section>

        <!-- PHẦN 3: CÁCH TẢI & XOÁ DỮ LIỆU CỦA CON -->
        <section class="clay-card" data-fp-section="export-delete" style="padding:22px;margin-bottom:18px;">
          <h2 style="margin:0 0 10px;font-size:18px;font-weight:800;color:var(--ac-ink);">3. Xoá dữ liệu của con như thế nào?</h2>
          <p style="margin:0 0 14px;font-size:14px;color:var(--ac-ink-2);line-height:1.6;">
            Cha/mẹ có thể tải bản sao lưu tiến độ về máy để cất giữ, hoặc <strong>xoá sạch vĩnh viễn</strong> toàn bộ dữ liệu học của con trên máy này (và bản đồng bộ nếu đã đăng nhập). Mọi thao tác đều có <strong>Cổng phụ huynh</strong> xác nhận để tránh bấm nhầm.
          </p>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <button type="button" class="btn btn-soft" data-fp-export>Tải bản sao lưu về máy</button>
            <button type="button" class="btn btn-soft" data-fp-delete-all style="color:var(--ac-err);border-color:rgba(239,68,68,0.4);">Xoá toàn bộ dữ liệu của con</button>
            ${
              isSignedIn
                ? `<button type="button" class="btn btn-soft" data-fp-delete-account style="color:#FFFFFF;background:#DC2626;border-color:#B91C1C;font-weight:800;">Xoá tài khoản &amp; toàn bộ dữ liệu</button>`
                : ''
            }
          </div>
        </section>
      </div>
    `;

    body.querySelector('[data-fp-toggle-voice]')?.addEventListener('click', () => {
      openParentGateModal({
        actionLabelVi: voiceAllowed ? 'tắt nhận dạng giọng nói qua trình duyệt' : 'bật nhận dạng giọng nói qua trình duyệt (Apple/Google)',
        requireFresh: true,
        onPass: async () => {
          const next = !voiceAllowed;
          const saved = await saveSettings({ voiceCloudAllowed: next });
          settings.voiceCloudAllowed = next;
          syncActiveProfileMetaFromSettings(saved);
          statusIsErr = false;
          statusMsg = next
            ? 'Đã bật nhận dạng giọng nói qua trình duyệt (Apple/Google) cho hồ sơ hiện tại.'
            : 'Đã tắt nhận dạng giọng nói — hồ sơ sẽ không gửi âm thanh giọng nói ra ngoài máy.';
          render();
        },
      });
    });

    body.querySelector('[data-fp-export]')?.addEventListener('click', () => {
      openParentGateModal({
        actionLabelVi: 'tải bản sao lưu dữ liệu học của con',
        requireFresh: true,
        onPass: async () => {
          const data = signBackupEnvelope(await exportFullBackup());
          const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `yubao-lang-parent-export-${new Date().toISOString().slice(0, 10)}.json`;
          a.click();
          URL.revokeObjectURL(url);
          statusIsErr = false;
          statusMsg = 'Đã tải xong bản sao lưu dữ liệu học của con.';
          render();
        },
      });
    });

    body.querySelector('[data-fp-delete-all]')?.addEventListener('click', () => {
      openParentGateModal({
        actionLabelVi: 'xoá vĩnh viễn toàn bộ dữ liệu học của con (bài học, thẻ ôn, chuỗi ngày, XP, Ngọc) trên máy này và bản đồng bộ',
        requireFresh: true,
        onPass: async () => {
          const res = await resetAllProgressAndCloud();
          statusIsErr = !res.ok;
          statusMsg = res.ok
            ? 'Đã xoá sạch toàn bộ dữ liệu học của con thành công.'
            : (res.error ?? 'Đã dọn sạch dữ liệu trên máy; phần đồng bộ sẽ cập nhật khi có mạng.');
          render();
        },
      });
    });

    body.querySelector('[data-fp-delete-account]')?.addEventListener('click', () => {
      requestDeleteAccountFlow({
        onDeleted: () => {
          statusIsErr = false;
          statusMsg = 'Đã xoá vĩnh viễn tài khoản và toàn bộ dữ liệu học. Ứng dụng đã trở về trạng thái sạch trên máy.';
          render();
        },
      });
    });
  };

  render();
  return () => {};
}
