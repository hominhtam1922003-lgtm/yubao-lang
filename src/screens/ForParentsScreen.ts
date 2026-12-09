/**
 * Trang Thông Tin "Dành cho phụ huynh" (`ForParentsScreen.ts` — DT2-011):
 * Đủ 3 phần minh bạch theo tiêu chí kiểm toán:
 * 1. Ứng dụng dạy gì (3 ngôn ngữ, lộ trình theo nhóm tuổi 4–6 / 7–11 / 12+ / người lớn, không phạt mất Tim, không quảng cáo).
 * 2. Dữ liệu của con gồm gì và đi đâu (lưu cục bộ, đồng bộ Firebase khi phụ huynh đăng nhập, công bố rõ luồng giọng nói Web Speech tới Apple/Google — DT2-007).
 * 3. Cách xuất và xoá toàn bộ dữ liệu của con (đi qua Cổng phụ huynh, thực thi đầy đủ đến hết).
 */

import { renderAppShell } from '../components/AppShell';
import { requestDeleteAccountFlow } from '../components/DeleteAccountModal';
import { openParentGateModal } from '../components/ParentGateModal';
import { getAgeBandPolicy, isVoiceCloudAllowedForSettings, resolveEffectiveAgeBand } from '../services/ageBandPolicy';
import { exportFullBackup, getAuthState, resetAllProgressAndCloud } from '../services/authService';
import { signBackupEnvelope } from '../services/securityGuard';
import { ensureProgress, ensureSettings, saveSettings } from '../services/srsEngine';
import { escapeHtml } from '../utils/html';

export async function renderForParentsScreen(root: HTMLElement): Promise<() => void> {
  const [progress, settings] = await Promise.all([ensureProgress(), ensureSettings()]);
  const body = renderAppShell({ root, progress, settings });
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
            <span class="yw-room-pill" style="margin-bottom:8px;">Minh bạch & An toàn trẻ em</span>
            <h1 style="margin:6px 0 4px;font-size:25px;font-weight:800;color:var(--ac-ink);">Dành cho phụ huynh</h1>
            <div style="font-size:14px;color:var(--ac-muted);">Giải thích rõ Yubao Lang dạy gì, dữ liệu của con đi đâu và cách phụ huynh kiểm soát hoặc xoá toàn bộ dữ liệu.</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <a href="#/parents" class="btn btn-sm btn-comm">Mở Khu vực phụ huynh →</a>
            <a href="#/privacy" class="btn btn-sm btn-soft" data-fp-privacy-link>Chính sách bảo mật</a>
            <a href="#/profile" class="btn btn-sm btn-soft">Về Hồ sơ</a>
          </div>
        </div>

        ${
          statusMsg
            ? `<div data-fp-status role="status" style="padding:12px 15px;border-radius:14px;margin-bottom:16px;font-size:13.5px;font-weight:700;background:${statusIsErr ? 'var(--ac-err-soft)' : 'var(--ac-brand-soft)'};border:1.5px solid ${statusIsErr ? 'var(--ac-err)' : 'var(--ac-brand)'};color:${statusIsErr ? 'var(--ac-err-deep)' : 'var(--ac-brand-text)'};">${escapeHtml(statusMsg)}</div>`
            : ''
        }

        <!-- PHẦN 1: ỨNG DỤNG DẠY GÌ -->
        <section class="clay-card" data-fp-section="what-we-teach" style="padding:22px;margin-bottom:16px;">
          <h2 style="margin:0 0 10px;font-size:18px;font-weight:800;color:var(--ac-ink);">1. Ứng dụng dạy gì cho con?</h2>
          <p style="margin:0 0 12px;font-size:14px;color:var(--ac-ink-2);line-height:1.6;">
            Yubao Lang dạy 3 ngôn ngữ <strong>Tiếng Trung (HSK 1–4)</strong>, <strong>Tiếng Anh (CEFR A1–B2)</strong> và <strong>Tiếng Nhật (JLPT N5–N3)</strong> cho người học Việt Nam, hoàn toàn <strong>miễn phí và không quảng cáo</strong>.
          </p>
          <ul style="margin:0;padding-left:20px;display:grid;gap:7px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.55;">
            <li><strong>Nhóm 4–6 tuổi (Mầm non):</strong> Học bằng nghe tiếng và chạm hình lớn (nút chạm ≥ 2 cm), mỗi bài chỉ 2–3 từ lõi, <strong>không bắt viết nét hay gõ chữ</strong>; phiên nghỉ tự động sau <strong>8 phút</strong>.</li>
            <li><strong>Nhóm 7–11 tuổi (Tiểu học):</strong> Ẩn toàn bộ nội dung công sở/người lớn (như BCT thương mại), tắt bảng xếp hạng đối thủ giả; phiên nghỉ tự động sau <strong>15 phút</strong>.</li>
            <li><strong>Nhóm 12+ & Người lớn:</strong> Lộ trình mở rộng dần theo độ tuổi, nhắc nghỉ mềm sau 25–30 phút.</li>
            <li><strong>Không cơ chế phạt mất Tim:</strong> Học sai là để ôn lại nhẹ nhàng cùng lịch lặp ngắt quãng FSRS, không trừ điểm hay gây áp lực tâm lý.</li>
          </ul>
        </section>

        <!-- PHẦN 2: DỮ LIỆU CỦA CON GỒM GÌ VÀ ĐI ĐÂU -->
        <section class="clay-card" data-fp-section="data-privacy" style="padding:22px;margin-bottom:16px;">
          <h2 style="margin:0 0 10px;font-size:18px;font-weight:800;color:var(--ac-ink);">2. Dữ liệu của con gồm gì và đi đâu?</h2>
          <ul style="margin:0 0 14px;padding-left:20px;display:grid;gap:8px;font-size:13.5px;color:var(--ac-ink-2);line-height:1.55;">
            <li><strong>Dữ liệu học tập:</strong> Tên hiển thị, nhóm tuổi (${escapeHtml(policy.labelVi)}), các bài đã học, lịch ôn từ vựng FSRS và danh sách từ hay nhầm. Mặc định mọi thứ chỉ lưu <strong>cục bộ trên thiết bị này</strong> (IndexedDB & localStorage) ở chế độ Khách.</li>
            <li><strong>Đồng bộ đám mây (tuỳ chọn):</strong> Chỉ khi phụ huynh chủ động đăng nhập (Google / Email / SĐT), bản sao lưu mới được gửi lên Firebase Firestore dưới quyền truy cập riêng của chính tài khoản đó.</li>
            <li><strong>Công bố luồng giọng nói (Web Speech API):</strong> Khi bật tính năng chấm phát âm tự động bằng Web Speech API, trình duyệt sẽ gửi đoạn âm thanh giọng nói tới <strong>máy chủ của Apple (trên Safari/iOS) hoặc Google (trên Chrome)</strong> để nhận dạng văn bản. Bản thu tự nghe WAV chỉ lưu tạm trong bộ nhớ RAM của bài học hiện tại và tự xoá khi rời bài — <strong>không tải lên máy chủ Yubao</strong>.</li>
          </ul>

          <div data-voice-lifecycle-table style="margin-bottom:14px;border-radius:14px;border:1.5px solid var(--ac-border);overflow:hidden;background:var(--ac-surface);">
            <div style="padding:10px 14px;background:var(--ac-bg-soft);border-bottom:1px solid var(--ac-border);font-size:13px;font-weight:800;color:var(--ac-ink);">
              Chính sách vòng đời bản thu giọng nói của con (4 cam kết kỹ thuật)
            </div>
            <div style="display:grid;font-size:13px;color:var(--ac-ink-2);line-height:1.55;">
              <div style="display:grid;grid-template-columns:130px 1fr;gap:10px;padding:10px 14px;border-bottom:1px solid var(--ac-border);">
                <strong style="color:var(--ac-ink);">Lưu ở đâu?</strong>
                <span>Chỉ trong <strong>RAM tạm thời</strong> của trình duyệt (0 byte ghi xuống localStorage, IndexedDB, Cache Storage hay máy chủ Yubao/Firebase).</span>
              </div>
              <div style="display:grid;grid-template-columns:130px 1fr;gap:10px;padding:10px 14px;border-bottom:1px solid var(--ac-border);">
                <strong style="color:var(--ac-ink);">Lưu bao lâu?</strong>
                <span>Tối đa <strong>1 bản thu duy nhất</strong> của câu đang luyện; tự huỷ ngay khi thu câu mới, chuyển câu, rời màn hình, khoá máy/đóng tab, đổi hồ sơ con hoặc quá <strong>5 phút</strong>.</span>
              </div>
              <div style="display:grid;grid-template-columns:130px 1fr;gap:10px;padding:10px 14px;border-bottom:1px solid var(--ac-border);">
                <strong style="color:var(--ac-ink);">Ai nghe được?</strong>
                <span>Chỉ người dùng trực tiếp trên máy. Chấm văn bản Web Speech gửi Apple (Safari/iOS) hoặc Google (Chrome) luôn <strong>tắt mặc định với trẻ em</strong> và chỉ mở khi phụ huynh bật qua Cổng phụ huynh.</span>
              </div>
              <div style="display:grid;grid-template-columns:130px 1fr;gap:10px;padding:10px 14px;">
                <strong style="color:var(--ac-ink);">Xoá thế nào?</strong>
                <span>Tự huỷ tức thì và ghi đè 0 lên vùng nhớ sóng âm (zero-fill) không cần thao tác tay; phụ huynh có thể tắt công tắc Web Speech hoặc xoá toàn bộ dữ liệu bất cứ lúc nào.</span>
              </div>
            </div>
          </div>

          <div style="padding:13px 15px;border-radius:14px;background:var(--ac-bg-soft);border:1.5px solid var(--ac-border);display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
            <div>
              <div style="font-size:13.5px;font-weight:800;color:var(--ac-ink);">Công tắc gửi giọng nói qua Web Speech (Apple/Google)</div>
              <div style="font-size:12.5px;color:var(--ac-muted);">Trạng thái hiện tại: <strong data-fp-voice-state>${voiceAllowed ? 'Đang bật' : 'Đang tắt (an toàn cho trẻ)'}</strong></div>
            </div>
            <button type="button" class="btn btn-sm ${voiceAllowed ? 'btn-soft' : 'btn-comm'}" data-fp-toggle-voice>
              ${voiceAllowed ? 'Tắt gửi giọng nói' : 'Bật gửi giọng nói'}
            </button>
          </div>
        </section>

        <!-- PHẦN 3: CÁCH XUẤT & XOÁ DỮ LIỆU CỦA CON -->
        <section class="clay-card" data-fp-section="export-delete" style="padding:22px;margin-bottom:18px;">
          <h2 style="margin:0 0 10px;font-size:18px;font-weight:800;color:var(--ac-ink);">3. Cách xuất và xoá dữ liệu của con</h2>
          <p style="margin:0 0 14px;font-size:14px;color:var(--ac-ink-2);line-height:1.6;">
            Phụ huynh có toàn quyền xuất toàn bộ lịch sử học thành tệp JSON để lưu trữ riêng, hoặc <strong>xoá sạch vĩnh viễn</strong> toàn bộ dữ liệu học trên máy này và trên đám mây (kèm dấu xoá chống hồi sinh từ thiết bị cũ). Mọi thao tác đều đi qua <strong>Cổng phụ huynh</strong>.
          </p>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <button type="button" class="btn btn-soft" data-fp-export>Xuất bản sao lưu JSON</button>
            <button type="button" class="btn btn-soft" data-fp-delete-all style="color:var(--ac-err);border-color:rgba(239,68,68,0.4);">Xoá toàn bộ dữ liệu của con</button>
            ${
              isSignedIn
                ? `<button type="button" class="btn btn-soft" data-fp-delete-account style="color:#FFFFFF;background:#DC2626;border-color:#B91C1C;font-weight:800;">Xoá vĩnh viễn tài khoản &amp; toàn bộ dữ liệu</button>`
                : ''
            }
          </div>
        </section>
      </div>
    `;

    body.querySelector('[data-fp-toggle-voice]')?.addEventListener('click', () => {
      openParentGateModal({
        actionLabelVi: voiceAllowed ? 'tắt gửi giọng nói qua Web Speech' : 'bật gửi giọng nói qua Web Speech (Apple/Google)',
        onPass: async () => {
          const next = !voiceAllowed;
          await saveSettings({ voiceCloudAllowed: next });
          settings.voiceCloudAllowed = next;
          statusIsErr = false;
          statusMsg = next
            ? 'Đã bật công tắc nhận dạng giọng nói qua Web Speech (Apple/Google) cho hồ sơ hiện tại.'
            : 'Đã tắt gửi giọng nói qua Web Speech — hồ sơ sẽ không gửi âm thanh giọng nói tới máy chủ ngoài.';
          render();
        },
      });
    });

    body.querySelector('[data-fp-export]')?.addEventListener('click', () => {
      openParentGateModal({
        actionLabelVi: 'xuất bản sao lưu dữ liệu JSON của con',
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
          statusMsg = 'Đã xuất xong tệp sao lưu JSON dữ liệu học của con.';
          render();
        },
      });
    });

    body.querySelector('[data-fp-delete-all]')?.addEventListener('click', () => {
      openParentGateModal({
        actionLabelVi: 'xoá toàn bộ dữ liệu học của con (cục bộ và đám mây)',
        requireFresh: true,
        onPass: async () => {
          const res = await resetAllProgressAndCloud();
          statusIsErr = !res.ok;
          statusMsg = res.ok
            ? 'Đã xoá sạch toàn bộ dữ liệu học của con (cục bộ và đám mây) thành công.'
            : (res.error ?? 'Đã dọn sạch dữ liệu cục bộ; phần đám mây sẽ cập nhật khi có mạng.');
          render();
        },
      });
    });

    body.querySelector('[data-fp-delete-account]')?.addEventListener('click', () => {
      requestDeleteAccountFlow({
        onDeleted: () => {
          statusIsErr = false;
          statusMsg = 'Đã xoá vĩnh viễn tài khoản và toàn bộ dữ liệu cục bộ + đám mây. Ứng dụng đã chuyển về chế độ Khách sạch.';
          render();
        },
      });
    });
  };

  render();
  return () => {};
}
