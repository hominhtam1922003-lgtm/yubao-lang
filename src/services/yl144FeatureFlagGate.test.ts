import { describe, expect, it } from 'vitest';
import {
  D08_CALIBRATION_THRESHOLDS,
  ENABLE_AUTO_F0_TONE_GRADING,
  evaluateD08CalibrationGate,
} from '../config/featureFlags';

describe('YL-144 / YL-147: Cổng điều kiện cứng D-08 khoá tắt chấm thanh F0 tự động trước khi có dữ liệu hiệu chuẩn thật', () => {
  it('ENABLE_AUTO_F0_TONE_GRADING mặc định khoá cứng false trên production', () => {
    expect(ENABLE_AUTO_F0_TONE_GRADING).toBe(false);
    expect(D08_CALIBRATION_THRESHOLDS.minSamples).toBe(300);
    expect(D08_CALIBRATION_THRESHOLDS.minInterRaterKappa).toBe(0.8);
    expect(evaluateD08CalibrationGate(null).passed).toBe(false);
  });

  it('chỉ mở cổng khi vượt đồng thời cả 4 ngưỡng Holdout speaker-disjoint & được Gaia ký duyệt', () => {
    const passing = {
      sampleCount: 320,
      interRaterKappa: 0.84,
      speakerDisjointHoldout: true,
      syllableAccuracy: 0.88,
      falseConfidentRate: 0.06,
      uncertainOnCleanRate: 0.14,
      pair23AndHalfThirdAccuracy: 0.83,
      approvedByGaia: true,
    };
    expect(evaluateD08CalibrationGate(passing).passed).toBe(true);

    // Trượt bất kỳ 1 ngưỡng nào (vd chấm sai khẳng định 10% > 8%) -> chặn cứng
    expect(evaluateD08CalibrationGate({ ...passing, falseConfidentRate: 0.1 }).passed).toBe(false);
    expect(evaluateD08CalibrationGate({ ...passing, sampleCount: 150 }).passed).toBe(false);
    expect(evaluateD08CalibrationGate({ ...passing, approvedByGaia: false }).passed).toBe(false);
  });
});
