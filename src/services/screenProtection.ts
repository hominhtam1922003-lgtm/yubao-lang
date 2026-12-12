/**
 * Lớp Bảo Vệ Chống Chụp / Quay Màn Hình Theo Từng Nền Tảng (`screenProtection.ts`):
 * - Android (.apk Capacitor): khóa cứng ở tầng hệ điều hành qua `WindowManager.LayoutParams.FLAG_SECURE` (`MainActivity.java`).
 * - Windows (.exe Tauri 2): khóa cứng ở tầng hệ điều hành qua `set_content_protected(true)` / `contentProtected: true` (`SetWindowDisplayAffinity`).
 * - Web / PWA: trình duyệt KHÔNG có API hệ điều hành để chặn tuyệt đối quay/chụp màn hình bằng công cụ OS hay thiết bị ngoài;
 *   module này chỉ áp dụng các lớp hạn chế tối đa trong phạm vi trình duyệt (chặn in trang qua `@media print`,
 *   bắt `PrintScreen` che màn tạm + xóa vùng chọn, chặn `Ctrl/Cmd+P` & `Ctrl/Cmd+S`, chặn kéo/menu chuột phải trên ảnh/SVG)
 *   và công bố minh bạch giới hạn từng nền tảng.
 */
import { getNativePlatform, type NativePlatformKind } from './nativeShell';

export interface ScreenProtectionStatus {
  platform: NativePlatformKind;
  enforcement: 'os-flag-secure' | 'os-display-affinity' | 'browser-best-effort';
  blocksOsScreenshots: boolean;
  blocksOsScreenRecording: boolean;
  summaryVi: string;
  limitationsVi: string[];
}

const VEIL_DURATION_MS = 1500;

let bound = false;
let veilTimer: ReturnType<typeof setTimeout> | null = null;
let keydownHandler: ((e: KeyboardEvent) => void) | null = null;
let contextmenuHandler: ((e: MouseEvent) => void) | null = null;
let dragstartHandler: ((e: DragEvent) => void) | null = null;
let beforeprintHandler: (() => void) | null = null;

export function getScreenProtectionStatus(platform = getNativePlatform()): ScreenProtectionStatus {
  if (platform === 'android-capacitor') {
    return {
      platform,
      enforcement: 'os-flag-secure',
      blocksOsScreenshots: true,
      blocksOsScreenRecording: true,
      summaryVi: 'Android (.apk): Đã bật FLAG_SECURE ở tầng hệ điều hành để chặn chụp ảnh và quay màn hình ứng dụng.',
      limitationsVi: [
        'Không thể chặn việc dùng điện thoại hoặc máy ảnh khác chụp trực tiếp vào màn hình.',
      ],
    };
  }
  if (platform === 'windows-tauri') {
    return {
      platform,
      enforcement: 'os-display-affinity',
      blocksOsScreenshots: true,
      blocksOsScreenRecording: true,
      summaryVi: 'Windows (.exe): Đã bật bảo vệ cửa sổ hệ điều hành (SetWindowDisplayAffinity) để công cụ chụp/quay màn hình chỉ thu được khung đen.',
      limitationsVi: [
        'Không thể chặn camera/điện thoại ngoài chụp trực tiếp màn hình máy tính.',
      ],
    };
  }
  return {
    platform,
    enforcement: 'browser-best-effort',
    blocksOsScreenshots: false,
    blocksOsScreenRecording: false,
    summaryVi:
      'Web / PWA: Áp dụng mức hạn chế tối đa phía trình duyệt (che màn khi nhấn PrintScreen, chặn in trang mặc định, chặn lưu/kéo thả ảnh bài học).',
    limitationsVi: [
      'Trình duyệt Web không có quyền hệ điều hành nên KHÔNG thể ngăn hoàn toàn phím/công cụ chụp màn hình OS (Snipping Tool, macOS Cmd+Shift+3/4/5), phần mềm quay màn hình (OBS, Zoom) hoặc camera ngoài.',
      'Nếu cần chặn ở mức hệ điều hành, hãy cài bản Android (.apk) hoặc Windows (.exe).',
    ],
  };
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

function isProtectedMediaTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (target.tagName === 'IMG') return true;
  if (target.closest('.kids-visual-icon, .duo-word-card, .yw-study-stage svg, [data-protected-media]')) {
    return true;
  }
  return false;
}

export function hideScreenProtectionVeil(): void {
  if (veilTimer !== null) {
    clearTimeout(veilTimer);
    veilTimer = null;
  }
  if (typeof document !== 'undefined') {
    document.querySelector('[data-screen-protection-veil]')?.remove();
  }
}

export function triggerScreenProtectionVeil(reasonVi = 'Nội dung bài học được bảo vệ khỏi chụp/in nhanh trên trình duyệt.'): void {
  if (typeof document === 'undefined' || !document.body) return;
  try {
    window.getSelection()?.removeAllRanges();
  } catch {
    // ignore selection clear error
  }
  hideScreenProtectionVeil();
  const veil = document.createElement('div');
  veil.setAttribute('data-screen-protection-veil', '1');
  veil.setAttribute('role', 'status');
  veil.setAttribute('aria-live', 'polite');
  veil.className = 'yb-screen-veil';
  const card = document.createElement('div');
  card.className = 'yb-screen-veil-card';
  const title = document.createElement('div');
  title.style.cssText = 'font-size:16px;font-weight:800;margin-bottom:6px;';
  title.textContent = 'Bảo vệ nội dung học';
  const desc = document.createElement('div');
  desc.style.cssText = 'font-size:13px;line-height:1.5;opacity:0.9;';
  desc.textContent = reasonVi;
  card.appendChild(title);
  card.appendChild(desc);
  veil.appendChild(card);
  document.body.appendChild(veil);
  veilTimer = setTimeout(() => {
    veilTimer = null;
    veil.remove();
  }, VEIL_DURATION_MS);
}

export function initScreenProtection(): () => void {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return () => {};
  }
  const status = getScreenProtectionStatus();
  document.documentElement.dataset.screenProtection = status.enforcement;
  document.documentElement.classList.add('yb-screen-protected');

  if (bound) {
    return () => resetScreenProtectionForTests();
  }
  bound = true;

  keydownHandler = (e: KeyboardEvent) => {
    const allowPrint = document.body?.dataset?.allowPrint === '1';
    const keyLow = (e.key || '').toLowerCase();
    if (keyLow === 'printscreen' || e.code === 'PrintScreen') {
      try {
        e.preventDefault();
      } catch {
        // ignore
      }
      triggerScreenProtectionVeil('Đã tạm che màn hình khi phát hiện phím PrintScreen. Trên Web, trình duyệt không thể chặn công cụ chụp của hệ điều hành.');
      return;
    }
    if ((e.ctrlKey || e.metaKey) && !isEditableElement(e.target)) {
      if ((keyLow === 'p' && !allowPrint) || keyLow === 's') {
        e.preventDefault();
        triggerScreenProtectionVeil(
          keyLow === 'p'
            ? 'In nhanh trang học bị tắt trên trình duyệt (chỉ mở in ở Phiếu ôn tập dành cho phụ huynh).'
            : 'Lưu nhanh trang web bị hạn chế để bảo vệ học liệu.',
        );
      }
    }
  };

  contextmenuHandler = (e: MouseEvent) => {
    if (isEditableElement(e.target)) return;
    if (isProtectedMediaTarget(e.target)) {
      e.preventDefault();
    }
  };

  dragstartHandler = (e: DragEvent) => {
    if (isProtectedMediaTarget(e.target)) {
      e.preventDefault();
    }
  };

  beforeprintHandler = () => {
    if (document.body?.dataset?.allowPrint !== '1') {
      triggerScreenProtectionVeil('Chế độ in trang học đang được khoá trên trình duyệt.');
    }
  };

  window.addEventListener('keydown', keydownHandler, true);
  document.addEventListener('contextmenu', contextmenuHandler);
  document.addEventListener('dragstart', dragstartHandler);
  window.addEventListener('beforeprint', beforeprintHandler);

  return () => resetScreenProtectionForTests();
}

export function resetScreenProtectionForTests(): void {
  hideScreenProtectionVeil();
  if (typeof window !== 'undefined') {
    if (keydownHandler) window.removeEventListener('keydown', keydownHandler, true);
    if (beforeprintHandler) window.removeEventListener('beforeprint', beforeprintHandler);
  }
  if (typeof document !== 'undefined') {
    if (contextmenuHandler) document.removeEventListener('contextmenu', contextmenuHandler);
    if (dragstartHandler) document.removeEventListener('dragstart', dragstartHandler);
    delete document.documentElement.dataset.screenProtection;
    document.documentElement.classList.remove('yb-screen-protected');
  }
  keydownHandler = null;
  contextmenuHandler = null;
  dragstartHandler = null;
  beforeprintHandler = null;
  bound = false;
}
