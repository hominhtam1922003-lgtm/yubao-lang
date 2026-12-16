/**
 * Màn hình Camera Phụ Điện Thoại 2 (`CompanionCameraScreen.ts` — Đợt 5):
 * - Route `#/cam/:token`: Chuẩn giám sát 2 Camera DET (Dual-Camera Room Scan 360° + 45–60° Side View).
 * - Checklist cắm sạc + Không làm phiền (DND) + Wake Lock API giữ sáng màn hình.
 * - Quy trình quét 360° mặt bàn, dưới gầm bàn, 2 tai (không đeo tai nghe ẩn) & đồng thuận NĐ 13/2023/NĐ-CP (tự xóa sau 30 ngày).
 */
import { renderAppShell } from '../components/AppShell';
import {
  isCompanionRoomScanComplete,
  markCompanionRoomScanCompleteAsync,
} from '../services/examHallEngine';
import { ensureProgress, ensureSettings } from '../services/srsEngine';
import { escapeHtml } from '../utils/html';

export async function renderCompanionCameraScreen(root: HTMLElement, rawToken: string): Promise<() => void> {
  const token = (rawToken || 'DEMO').trim();
  const [progress, settings] = await Promise.all([ensureProgress(), ensureSettings()]);
  const body = renderAppShell({ root, lang: settings.activeLang ?? 'zh', progress, settings });

  let chargerReady = false;
  let dndReady = false;
  let privacyConsent = false;
  let cameraActive = false;
  let cameraErr = '';
  let scanStep: 0 | 1 | 2 | 3 = isCompanionRoomScanComplete(token) ? 3 : 0;
  let activeStream: MediaStream | null = null;
  let wakeLockSentinel: { release: () => Promise<void> } | null = null;

  const stopCamera = () => {
    if (activeStream) {
      activeStream.getTracks().forEach((t) => t.stop());
      activeStream = null;
    }
    if (wakeLockSentinel) {
      void wakeLockSentinel.release().catch(() => {});
      wakeLockSentinel = null;
    }
    cameraActive = false;
  };

  const render = () => {
    const done = scanStep === 3 || isCompanionRoomScanComplete(token);
    body.innerHTML = `
      <section class="clay-card" style="padding:20px 22px;max-width:680px;margin:0 auto;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
          <div>
            <div style="font-size:11.5px;font-weight:800;color:var(--ac-brand-text);text-transform:uppercase;">Camera 2 DET · Giám sát góc nghiêng 45–60°</div>
            <h1 style="margin:3px 0 4px;font-size:21px;font-weight:900;color:var(--ac-ink);">Ghép Đôi Điện Thoại Quét Phòng 360°</h1>
            <div style="font-size:12.5px;color:var(--ac-muted);">Mã phiên: <strong>${escapeHtml(token)}</strong></div>
          </div>
          <a href="#/exam-hall" class="btn btn-sm btn-soft">← Phòng Thi Thực Tế</a>
        </div>

        <div style="padding:12px 14px;border-radius:12px;background:var(--ac-surface-soft);border:1px solid var(--ac-border);margin-bottom:12px;font-size:12.5px;color:var(--ac-ink-2);line-height:1.55;">
          <strong>Checklist đặt điện thoại (Chuẩn DET 4 vùng khung hình):</strong>
          <div style="margin-top:6px;display:flex;flex-direction:column;gap:6px;">
            <label style="display:flex;gap:8px;align-items:center;cursor:pointer;">
              <input type="checkbox" data-cam-charger ${chargerReady ? 'checked' : ''} />
              <span>Đã cắm dây sạc pin và đặt máy ngang ở góc chéo 45–60° cách bàn 1–1,5m</span>
            </label>
            <label style="display:flex;gap:8px;align-items:center;cursor:pointer;">
              <input type="checkbox" data-cam-dnd ${dndReady ? 'checked' : ''} />
              <span>Đã bật chế độ Không làm phiền (Do Not Disturb) để cuộc gọi không làm ngắt phiên</span>
            </label>
            <label style="display:flex;gap:8px;align-items:flex-start;cursor:pointer;">
              <input type="checkbox" data-cam-privacy ${privacyConsent ? 'checked' : ''} style="margin-top:3px;" />
              <span>Đồng ý lưu ảnh chốt khung định kỳ phục vụ Hội đồng chấm duyệt theo Nghị định 13/2023/NĐ-CP (mã hóa riêng, tự động xóa sạch sau tối đa 30 ngày).</span>
            </label>
          </div>
        </div>

        <div style="position:relative;border-radius:14px;overflow:hidden;border:1.5px dashed var(--ac-border-strong);background:var(--ac-bg-soft);min-height:220px;display:flex;align-items:center;justify-content:center;margin-bottom:12px;">
          <video data-cam2-video autoplay playsinline muted style="width:100%;max-height:280px;object-fit:cover;display:${cameraActive ? 'block' : 'none'};"></video>
          ${
            !cameraActive
              ? `<div style="padding:20px;text-align:center;">
                  <div style="font-size:14px;font-weight:800;color:var(--ac-ink);margin-bottom:4px;">Khung định vị 4 vùng: [Đầu &amp; Vai] · [Màn hình] · [Bàn phím] · [2 Tay]</div>
                  <div style="font-size:12px;color:var(--ac-muted);margin-bottom:10px;">Bấm mở camera sau hoặc xác nhận mô phỏng nếu bạn đang kiểm tra trên PC không gắn webcam phụ.</div>
                  <button type="button" class="btn btn-sm btn-comm" data-cam2-open>Mở Camera 2 + Khóa sáng màn hình</button>
                </div>`
              : `<div style="position:absolute;inset:10px;border:2px dashed rgba(16,185,129,0.75);border-radius:10px;pointer-events:none;display:flex;align-items:flex-end;justify-content:center;padding:6px;">
                  <span style="padding:3px 10px;border-radius:999px;background:rgba(15,23,42,0.75);color:#FFFFFF;font-size:11px;font-weight:800;">Giữ đủ 4 vùng: Đầu+Vai · Màn hình · Bàn phím · 2 Tay</span>
                </div>`
          }
        </div>

        ${
          cameraErr
            ? `<div style="padding:9px 12px;border-radius:10px;background:var(--ac-warn-soft);color:var(--ac-ink);font-size:12px;font-weight:700;margin-bottom:10px;">${escapeHtml(cameraErr)}</div>`
            : ''
        }

        <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-bottom:14px;">
          <button type="button" class="btn btn-sm ${scanStep >= 1 ? 'btn-comm' : 'btn-soft'}" data-cam-step="1">
            ${scanStep >= 1 ? '✓ 1. Quét bàn 360°' : '1. Quét mặt bàn 360°'}
          </button>
          <button type="button" class="btn btn-sm ${scanStep >= 2 ? 'btn-comm' : 'btn-soft'}" data-cam-step="2">
            ${scanStep >= 2 ? '✓ 2. Quét 2 tai &amp; gầm bàn' : '2. Quét 2 tai &amp; gầm bàn'}
          </button>
          <button type="button" class="btn btn-sm ${done ? 'btn-comm' : 'btn-soft'}" data-cam-step="3">
            ${done ? '✓ 3. Chốt góc 45–60°' : '3. Chốt góc 45–60°'}
          </button>
        </div>

        ${
          done
            ? `<div style="padding:12px 14px;border-radius:12px;background:var(--ac-brand-soft);border:1.5px solid var(--ac-brand);color:var(--ac-brand-text);font-size:13px;font-weight:800;">
                ✓ Đã hoàn tất quét phòng 360° và đồng bộ trạng thái về máy tính thi! Giữ nguyên điện thoại ở góc nghiêng 45–60° trong suốt ca thi.
              </div>`
            : `<div style="font-size:12px;color:var(--ac-muted);">Hoàn thành đủ 3 bước quét phía trên để mở khóa nút Bắt đầu ca thi trên màn hình máy tính.</div>`
        }
      </section>
    `;

    body.querySelector<HTMLInputElement>('[data-cam-charger]')?.addEventListener('change', (ev) => {
      chargerReady = (ev.target as HTMLInputElement).checked;
    });
    body.querySelector<HTMLInputElement>('[data-cam-dnd]')?.addEventListener('change', (ev) => {
      dndReady = (ev.target as HTMLInputElement).checked;
    });
    body.querySelector<HTMLInputElement>('[data-cam-privacy]')?.addEventListener('change', (ev) => {
      privacyConsent = (ev.target as HTMLInputElement).checked;
    });

    body.querySelector<HTMLButtonElement>('[data-cam2-open]')?.addEventListener('click', async () => {
      cameraErr = '';
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('Thiết bị không hỗ trợ getUserMedia');
        }
        activeStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 640 }, height: { ideal: 360 } },
          audio: false,
        });
        cameraActive = true;
        const navWithWake = navigator as Navigator & { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } };
        if (navWithWake.wakeLock?.request) {
          wakeLockSentinel = await navWithWake.wakeLock.request('screen').catch(() => null);
        }
        render();
        const videoEl = body.querySelector<HTMLVideoElement>('[data-cam2-video]');
        if (videoEl && activeStream) videoEl.srcObject = activeStream;
      } catch {
        cameraErr = 'Không mở được camera trên thiết bị này — bạn vẫn có thể hoàn tất 3 bước kiểm tra mô phỏng để kiểm thử luồng ghép đôi.';
        render();
      }
    });

    body.querySelectorAll<HTMLButtonElement>('[data-cam-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const s = Number(btn.dataset.camStep) as 1 | 2 | 3;
        if (s === 3) {
          scanStep = 3;
          void markCompanionRoomScanCompleteAsync(token);
        } else {
          scanStep = Math.max(scanStep, s) as 1 | 2;
        }
        render();
      });
    });

    if (cameraActive && activeStream) {
      const videoEl = body.querySelector<HTMLVideoElement>('[data-cam2-video]');
      if (videoEl) videoEl.srcObject = activeStream;
    }
  };

  render();

  return () => {
    stopCamera();
  };
}
