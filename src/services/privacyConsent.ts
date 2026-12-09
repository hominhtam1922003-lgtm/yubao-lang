/**
 * Quản lý phiên bản Chính sách Bảo vệ Dữ liệu Cá nhân & bằng chứng đồng ý (YL-141 NĐ 13/2023/NĐ-CP & YL-140 COPPA).
 *
 * - Điều 11 NĐ 13/2023/NĐ-CP: sự đồng ý phải tường minh, KHÔNG tick sẵn, có thể kiểm chứng thời điểm & phiên bản.
 * - Lưu đồng thời vào `localStorage` thiết bị và `SettingsRecord` (`privacyPolicyVersion`, `privacyConsentAt` trong IndexedDB/cloud sync)
 *   kèm mốc thời gian tin cậy từ `getTrustedNowIso()`.
 */

import { saveSettings } from './srsEngine';
import { safeStorageGetItem, safeStorageRemoveItem, safeStorageSetItem } from './storageGuard';
import { getTrustedNowIso } from './trustedClock';

export const CURRENT_PRIVACY_POLICY_VERSION = '2026-12-v1';

/**
 * Đầu mối liên hệ tiếp nhận yêu cầu bảo vệ dữ liệu cá nhân / phụ huynh (cấu hình tập trung 1 chỗ duy nhất).
 * Chủ sản phẩm cập nhật email thực tế tại đây trước khi phát hành quy mô rộng.
 */
export const PRIVACY_CONTACT_EMAIL = 'privacy@yubao.online';

export type PrivacyConsentChannel = 'google' | 'phone' | 'email';

export interface PrivacyConsentRecord {
  accepted: boolean;
  policyVersion: string;
  consentedAt: string;
  channel: PrivacyConsentChannel;
  /** True khi phụ huynh tích chọn xác nhận đồng ý tạo tài khoản cho hồ sơ trẻ em (YL-140 / Điều 20 NĐ 13). */
  parentalConsentAccepted?: boolean;
}

const PRIVACY_CONSENT_STORAGE_KEY = 'yubao-privacy-consent-v1';

/** Ghi nhận bằng chứng đồng ý chính sách bảo mật (lưu cả localStorage và SettingsRecord theo Điều 11 Khoản 5 NĐ 13). */
export async function recordPrivacyConsent(
  channel: PrivacyConsentChannel,
  opts?: { parentalConsentAccepted?: boolean },
): Promise<PrivacyConsentRecord> {
  const record: PrivacyConsentRecord = {
    accepted: true,
    policyVersion: CURRENT_PRIVACY_POLICY_VERSION,
    consentedAt: getTrustedNowIso(),
    channel,
    ...(opts?.parentalConsentAccepted ? { parentalConsentAccepted: true } : {}),
  };
  try {
    safeStorageSetItem(PRIVACY_CONSENT_STORAGE_KEY, JSON.stringify(record), 'privacyConsent:record');
  } catch {
    // ignore storage quota errors
  }
  try {
    await saveSettings({
      privacyPolicyVersion: record.policyVersion,
      privacyConsentAt: record.consentedAt,
    });
  } catch {
    // ignore IndexedDB fallback errors
  }
  return record;
}

/** Đọc bản ghi đồng ý chính sách bảo mật gần nhất được lưu trên thiết bị này. */
export function getLatestPrivacyConsent(): PrivacyConsentRecord | null {
  try {
    const raw = safeStorageGetItem(PRIVACY_CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PrivacyConsentRecord>;
    if (
      parsed.accepted === true &&
      typeof parsed.policyVersion === 'string' &&
      parsed.policyVersion.length > 0 &&
      typeof parsed.consentedAt === 'string' &&
      parsed.consentedAt.length > 0 &&
      (parsed.channel === 'google' || parsed.channel === 'phone' || parsed.channel === 'email')
    ) {
      return {
        accepted: true,
        policyVersion: parsed.policyVersion,
        consentedAt: parsed.consentedAt,
        channel: parsed.channel,
        ...(parsed.parentalConsentAccepted === true ? { parentalConsentAccepted: true } : {}),
      };
    }
    return null;
  } catch {
    return null;
  }
}

/** Kiểm tra đã có bằng chứng đồng ý đúng phiên bản chính sách hiện hành chưa. */
export function hasRecordedPrivacyConsent(
  settings?: { privacyPolicyVersion?: string; privacyConsentAt?: string } | null,
): boolean {
  if (
    settings &&
    settings.privacyPolicyVersion === CURRENT_PRIVACY_POLICY_VERSION &&
    typeof settings.privacyConsentAt === 'string' &&
    settings.privacyConsentAt.length > 0
  ) {
    return true;
  }
  const local = getLatestPrivacyConsent();
  return local !== null && local.accepted && local.policyVersion === CURRENT_PRIVACY_POLICY_VERSION;
}

/** Xoá bản ghi đồng ý cục bộ (dùng trong test tự động). */
export function clearPrivacyConsentForTests(): void {
  try {
    safeStorageRemoveItem(PRIVACY_CONSENT_STORAGE_KEY, 'privacyConsent:clear');
  } catch {
    // ignore
  }
}
