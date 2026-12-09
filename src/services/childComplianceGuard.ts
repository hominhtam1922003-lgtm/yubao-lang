/**
 * Tầng chính sách tuân thủ bảo vệ dữ liệu trẻ em COPPA / Kids-Safe (`childComplianceGuard.ts` — YL-140).
 *
 * - Áp dụng mức bảo vệ nghiêm ngặt nhất (`isCoppaProtected = true`) cho nhóm tuổi `4-6`, `7-11`
 *   và mọi hồ sơ cũ chưa khai tuổi (mặc định an toàn `< 13` tuổi).
 * - Chặn trẻ tự mở `AuthModal` (gửi email/SĐT/Google lên Firebase) nếu chưa qua `ParentGateModal`.
 * - Khoá cứng `allowAnonymousTelemetry = false` (D-02) và `allowLiveAiConversation = false` (DT2-012) cho trẻ em.
 */

import { openAuthModal, type AuthModalOptions } from '../components/AuthModal';
import { openParentGateModal } from '../components/ParentGateModal';
import { isAgeBandExplicitlySet, resolveEffectiveAgeBand } from './ageBandPolicy';
import type { SettingsRecord } from './db';

export interface ChildCompliancePolicy {
  /** True với band '4-6', '7-11', hoặc hồ sơ chưa khai tuổi (an toàn mặc định < 13 tuổi theo COPPA). */
  isCoppaProtected: boolean;
  /** True với mọi nhóm dưới 18 ('4-6', '7-11', '12+'). */
  isMinor: boolean;
  /** Yêu cầu vượt ParentGateModal trước khi mở AuthModal (đăng nhập/đăng ký gửi email/SĐT lên Firebase). */
  requireParentGateForAuth: boolean;
  /** Yêu cầu vượt ParentGateModal trước khi mở bất kỳ link https:// ra ngoài domain app. */
  requireParentGateForExternalLinks: boolean;
  /** Cấm cứng gửi thống kê ẩn danh tập thể (D-02 / YL-146). */
  allowAnonymousTelemetry: boolean;
  /** Cấm cứng bật AI chat/call tự do cho tới khi hoàn tất bộ lọc an toàn trẻ em DT2-012. */
  allowLiveAiConversation: boolean;
  /** Mặc định tắt Web Speech gửi Apple/Google (DT2-007). */
  defaultVoiceCloudAllowed: boolean;
}

export function resolveChildCompliancePolicy(
  settings?: Partial<SettingsRecord> | null,
): ChildCompliancePolicy {
  const explicit = isAgeBandExplicitlySet(settings);
  const band = resolveEffectiveAgeBand(settings);
  if (!explicit || band === '4-6' || band === '7-11') {
    return {
      isCoppaProtected: true,
      isMinor: true,
      requireParentGateForAuth: true,
      requireParentGateForExternalLinks: true,
      allowAnonymousTelemetry: false,
      allowLiveAiConversation: false,
      defaultVoiceCloudAllowed: false,
    };
  }
  if (band === '12+') {
    return {
      isCoppaProtected: false,
      isMinor: true,
      requireParentGateForAuth: false,
      requireParentGateForExternalLinks: false,
      allowAnonymousTelemetry: false,
      allowLiveAiConversation: false,
      defaultVoiceCloudAllowed: false,
    };
  }
  return {
    isCoppaProtected: false,
    isMinor: false,
    requireParentGateForAuth: false,
    requireParentGateForExternalLinks: false,
    allowAnonymousTelemetry: false,
    allowLiveAiConversation: false,
    defaultVoiceCloudAllowed: true,
  };
}

/**
 * Cổng mở AuthModal thống nhất có kiểm tra COPPA (YL-140):
 * - Nếu hồ sơ thuộc nhóm `4-6` hoặc `7-11` (hoặc chưa khai tuổi): bắt buộc vượt `ParentGateModal` (requireFresh: true)
 *   rồi mới mở `AuthModal` ở chế độ `isParentalAccountSetup: true`.
 * - Nếu hồ sơ là `12+` hoặc `adult`: mở thẳng `AuthModal`.
 */
export function openAuthModalWithComplianceGate(
  settings: Partial<SettingsRecord> | null | undefined,
  opts?: AuthModalOptions,
): void {
  const policy = resolveChildCompliancePolicy(settings);
  if (policy.requireParentGateForAuth) {
    openParentGateModal({
      actionLabelVi: 'đăng nhập hoặc tạo tài khoản đồng bộ cho hồ sơ trẻ em',
      requireFresh: true,
      onPass: () => {
        openAuthModal({
          ...opts,
          isParentalAccountSetup: true,
        });
      },
    });
    return;
  }
  openAuthModal(opts);
}
