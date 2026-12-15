/**
 * Cờ tính năng an toàn & cổng hiệu chuẩn cứng (`featureFlags.ts`) — YL-144 / YL-147 / D-08.
 *
 * Luật bất biến `D-08` (`SPEC-THANH-DIEU.md` Mục 4 & 6.3):
 * - `ENABLE_AUTO_F0_TONE_GRADING` BẮT BUỘC giữ cứng `false` trên production cho tới khi có tập hiệu chuẩn
 *   >= 300 bản thu người học Việt Nam được giám khảo người chấm tay (κ >= 0,80), chia speaker-disjoint 60/40,
 *   và báo cáo Holdout ký bởi Gaia vượt đồng thời cả 4 ngưỡng:
 *   (1) Độ chính xác âm tiết có kết luận >= 85%,
 *   (2) Tỉ lệ chấm sai khẳng định <= 8%,
 *   (3) Tỉ lệ 'uncertain' trên bản thu đạt chuẩn <= 20%,
 *   (4) Độ chính xác nhóm 2-3 / 3-2 & nửa thanh 3 >= 80%.
 */

export const ENABLE_AUTO_F0_TONE_GRADING = false as const;

export const D08_CALIBRATION_THRESHOLDS = Object.freeze({
  minSamples: 300,
  minInterRaterKappa: 0.8,
  minSyllableAccuracy: 0.85,
  maxFalseConfidentRate: 0.08,
  maxUncertainOnCleanRate: 0.2,
  minPair23AndHalfThirdAccuracy: 0.8,
});

export interface D08CalibrationReport {
  sampleCount: number;
  interRaterKappa: number;
  speakerDisjointHoldout: boolean;
  syllableAccuracy: number;
  falseConfidentRate: number;
  uncertainOnCleanRate: number;
  pair23AndHalfThirdAccuracy: number;
  approvedByGaia: boolean;
}

export function evaluateD08CalibrationGate(report: D08CalibrationReport | null | undefined): {
  passed: boolean;
  failedReasons: string[];
} {
  if (!report) {
    return {
      passed: false,
      failedReasons: ['Chưa có tập hiệu chuẩn D-08 (>= 300 bản thu người Việt chấm tay).'],
    };
  }
  const failedReasons: string[] = [];
  if (report.sampleCount < D08_CALIBRATION_THRESHOLDS.minSamples) {
    failedReasons.push(`Cỡ mẫu ${report.sampleCount} < ${D08_CALIBRATION_THRESHOLDS.minSamples}.`);
  }
  if (report.interRaterKappa < D08_CALIBRATION_THRESHOLDS.minInterRaterKappa) {
    failedReasons.push(`Độ đồng thuận giám khảo κ=${report.interRaterKappa} < ${D08_CALIBRATION_THRESHOLDS.minInterRaterKappa}.`);
  }
  if (!report.speakerDisjointHoldout) {
    failedReasons.push('Holdout chưa tách biệt người nói (speaker-disjoint 60/40).');
  }
  if (report.syllableAccuracy < D08_CALIBRATION_THRESHOLDS.minSyllableAccuracy) {
    failedReasons.push(`Độ chính xác âm tiết ${report.syllableAccuracy} < ${D08_CALIBRATION_THRESHOLDS.minSyllableAccuracy}.`);
  }
  if (report.falseConfidentRate > D08_CALIBRATION_THRESHOLDS.maxFalseConfidentRate) {
    failedReasons.push(`Tỉ lệ chấm sai khẳng định ${report.falseConfidentRate} > ${D08_CALIBRATION_THRESHOLDS.maxFalseConfidentRate}.`);
  }
  if (report.uncertainOnCleanRate > D08_CALIBRATION_THRESHOLDS.maxUncertainOnCleanRate) {
    failedReasons.push(`Tỉ lệ uncertain ${report.uncertainOnCleanRate} > ${D08_CALIBRATION_THRESHOLDS.maxUncertainOnCleanRate}.`);
  }
  if (report.pair23AndHalfThirdAccuracy < D08_CALIBRATION_THRESHOLDS.minPair23AndHalfThirdAccuracy) {
    failedReasons.push(
      `Độ chính xác nhóm 2-3/3-2 & nửa thanh 3 (${report.pair23AndHalfThirdAccuracy}) < ${D08_CALIBRATION_THRESHOLDS.minPair23AndHalfThirdAccuracy}.`,
    );
  }
  if (!report.approvedByGaia) {
    failedReasons.push('Chưa có xác nhận phê duyệt Holdout từ Gaia.');
  }
  return { passed: failedReasons.length === 0, failedReasons };
}

/**
 * Công tắc tắt/mở tính năng từ xa đọc từ tệp cấu hình tĩnh `/flags.json` hoặc Cloudflare Worker (PHẦN 6):
 * - Mặc định mọi cờ đều `true` (khớp trạng thái hiện tại).
 * - Khi có sự cố khẩn cấp, chỉ cần đổi giá trị về `false` trong `flags.json` (hoặc Worker) để tắt ngay
 *   không cần đẩy bản build mới.
 * - Tuyệt đối KHÔNG cho phép cờ từ xa ghi đè `ENABLE_AUTO_F0_TONE_GRADING` (luật bất biến D-08).
 */
export const REMOTE_FEATURE_FLAG_DEFAULTS = Object.freeze({
  aiTutor: true,
  liveVoiceCall: true,
  voiceScoring: true,
  cloudSync: true,
  weeklyPracticePass: true,
  stories: true,
  radio: true,
  matchMadness: true,
  mockTest: true,
  brainEventIdempotency: true,
  brainBktMastery: true,
  brainCandidateRanker: true,
  brainFsrs7Shadow: false,
});

export type RemoteFeatureFlagKey = keyof typeof REMOTE_FEATURE_FLAG_DEFAULTS;
export type RemoteFeatureFlagsMap = Record<RemoteFeatureFlagKey, boolean>;

let activeRemoteFlags: RemoteFeatureFlagsMap = { ...REMOTE_FEATURE_FLAG_DEFAULTS };
let remoteFlagsLoaded = false;

export function getRemoteFeatureFlagsSnapshot(): Readonly<RemoteFeatureFlagsMap> {
  return { ...activeRemoteFlags };
}

export function isFeatureEnabled(key: RemoteFeatureFlagKey): boolean {
  return activeRemoteFlags[key] !== false;
}

export function hasLoadedRemoteFeatureFlags(): boolean {
  return remoteFlagsLoaded;
}

export function applyRemoteFeatureFlagsPayload(payload: unknown): RemoteFeatureFlagsMap {
  const next: RemoteFeatureFlagsMap = { ...REMOTE_FEATURE_FLAG_DEFAULTS };
  if (payload && typeof payload === 'object') {
    const rawFlags = (payload as { flags?: unknown }).flags;
    if (rawFlags && typeof rawFlags === 'object') {
      const rec = rawFlags as Record<string, unknown>;
      for (const k of Object.keys(REMOTE_FEATURE_FLAG_DEFAULTS) as RemoteFeatureFlagKey[]) {
        if (typeof rec[k] === 'boolean') {
          next[k] = rec[k] as boolean;
        }
      }
    }
  }
  activeRemoteFlags = next;
  return { ...activeRemoteFlags };
}

export async function loadRemoteFeatureFlags(opts?: {
  url?: string;
  fetchImpl?: typeof fetch;
}): Promise<RemoteFeatureFlagsMap> {
  const fetchFn = opts?.fetchImpl ?? (typeof fetch === 'function' ? fetch : undefined);
  if (!fetchFn) {
    remoteFlagsLoaded = true;
    return getRemoteFeatureFlagsSnapshot();
  }
  const base = ((import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/').replace(/\/?$/, '/');
  const targetUrl = opts?.url ?? `${base}flags.json`;
  try {
    const res = await fetchFn(targetUrl, { cache: 'no-store' });
    if (res.ok) {
      const json: unknown = await res.json();
      applyRemoteFeatureFlagsPayload(json);
    }
  } catch {
    // Offline hoặc lỗi mạng -> giữ nguyên giá trị mặc định an toàn
  } finally {
    remoteFlagsLoaded = true;
  }
  return getRemoteFeatureFlagsSnapshot();
}

export function resetRemoteFeatureFlagsForTests(): void {
  activeRemoteFlags = { ...REMOTE_FEATURE_FLAG_DEFAULTS };
  remoteFlagsLoaded = false;
}
