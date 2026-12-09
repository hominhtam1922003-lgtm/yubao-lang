import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { extractNormalizedF0Contour } from './toneF0Core';

/**
 * Tạo sóng sin biến thiên tần số (FM sweep) mô phỏng 4 thanh tiếng Trung ở bất kỳ dải giọng nào (nam 110Hz, nữ 220Hz, trẻ em 320Hz).
 */
function synthesizeToneSweep(opts: {
  baseHz: number;
  tone: 1 | 2 | 3 | 4;
  sampleRate?: number;
  durationSec?: number;
}): Float32Array {
  const sr = opts.sampleRate ?? 48_000;
  const dur = opts.durationSec ?? 0.45;
  const padSamples = Math.round(0.06 * sr);
  const activeSamples = Math.round(dur * sr);
  const pcm = new Float32Array(padSamples * 2 + activeSamples);

  const stForProgress = (u: number): number => {
    if (opts.tone === 1) return 2.0; // Cao phẳng (55)
    if (opts.tone === 2) return -2.0 + 4.5 * u; // Đi lên đều (35)
    if (opts.tone === 3) {
      // Võng xuống đáy rồi lên (214)
      return u < 0.6 ? -0.5 - 3.5 * (u / 0.6) : -4.0 + 3.0 * ((u - 0.6) / 0.4);
    }
    return 3.0 - 6.0 * u; // Rơi dứt khoát (51)
  };

  let phase = 0;
  for (let i = 0; i < activeSamples; i++) {
    const u = i / Math.max(1, activeSamples - 1);
    const freq = opts.baseHz * Math.pow(2, stForProgress(u) / 12);
    phase += (2 * Math.PI * freq) / sr;
    // Envelope mượt tránh click ở biên
    const env = Math.min(1, i / (0.015 * sr), (activeSamples - 1 - i) / (0.015 * sr));
    pcm[padSamples + i] = 0.35 * env * Math.sin(phase);
  }
  return pcm;
}

describe('YL-143: Lõi F0 YIN thuần TS (toneF0Core.ts) — SPEC-THANH-DIEU Mục 3.1 & 6.2', () => {
  it('Tiêu chí 1 (SPEC-THANH-DIEU 6.2): sóng sin sweep 4 thanh trên 3 dải giọng (nam 110Hz, nữ 220Hz, trẻ em 320Hz) sau chuẩn hoá semitone lệch < 0,3 st', () => {
    const voices = [110, 220, 320];

    for (const tone of [1, 2, 3, 4] as const) {
      const contours = voices.map((baseHz) => {
        const pcm = synthesizeToneSweep({ baseHz, tone, sampleRate: 48_000, durationSec: 0.48 });
        const res = extractNormalizedF0Contour(pcm, 48_000, { syllableCount: 1 });
        expect(res.status, `voice=${baseHz}Hz tone=${tone} reason=${res.unmeasurableReasonVi}`).toBe('ok');
        expect(res.speakerMedianHz).not.toBeNull();
        return res;
      });

      // Lấy các điểm voiced nằm trong phần thân giữa [0.20 .. 0.80] để so sánh hình dáng chuẩn hoá giữa 3 giọng
      const sampleCurve = (pts: Array<{ tNorm: number; st: number | null }>) => {
        const voiced = pts.filter((p): p is { tNorm: number; st: number } => p.st !== null);
        const grid = [0.25, 0.4, 0.55, 0.7, 0.8];
        return grid.map((g) => {
          const idx = Math.min(voiced.length - 1, Math.floor(g * voiced.length));
          return voiced[idx].st;
        });
      };

      const curves = contours.map((c) => sampleCurve(c.points));
      for (let k = 0; k < curves[0].length; k++) {
        const vals = [curves[0][k], curves[1][k], curves[2][k]];
        const spread = Math.max(...vals) - Math.min(...vals);
        expect(spread, `tone=${tone} point=${k} spread=${spread}`).toBeLessThan(0.3);
      }
    }
  });

  it('Tiêu chí 2 (SPEC-THANH-DIEU 6.2): sóng câm, sóng quá ngắn, nhiễu trắng và nhảy octave giả lập 100% trả status !== ok (0 vẽ contour bừa)', () => {
    // 1. Sóng câm (toàn 0)
    const silence = new Float32Array(16_000);
    const resSilent = extractNormalizedF0Contour(silence, 16_000);
    expect(resSilent.status).toBe('too-quiet');
    expect(resSilent.points).toEqual([]);
    expect(resSilent.unmeasurableReasonVi).toBeTruthy();

    // 2. Sóng quá ngắn (< 0.12s cho 1 âm tiết)
    const tiny = synthesizeToneSweep({ baseHz: 200, tone: 1, sampleRate: 16_000, durationSec: 0.05 });
    const resShort = extractNormalizedF0Contour(tiny, 16_000, { syllableCount: 1 });
    expect(resShort.status).not.toBe('ok');
    expect(resShort.points).toEqual([]);

    // 3. Sóng nhiễu trắng (white noise)
    const noise = new Float32Array(16_000);
    let seed = 1337;
    for (let i = 0; i < noise.length; i++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      noise[i] = ((seed / 4294967296) * 2 - 1) * 0.25;
    }
    const resNoise = extractNormalizedF0Contour(noise, 16_000);
    expect(resNoise.status).not.toBe('ok');
    expect(resNoise.points).toEqual([]);

    // 4. Sóng nhảy octave liên tục (+12 semitone xen kẽ mỗi 20ms) -> octave-unstable
    const octaveChaos = new Float32Array(Math.round(0.6 * 16_000));
    let phase = 0;
    for (let i = 0; i < octaveChaos.length; i++) {
      const block = Math.floor(i / 320); // 20ms mỗi khối
      const freq = block % 2 === 0 ? 140 : 320; // nhảy > 14 semitone liên tục
      phase += (2 * Math.PI * freq) / 16_000;
      octaveChaos[i] = 0.3 * Math.sin(phase);
    }
    const resOctave = extractNormalizedF0Contour(octaveChaos, 16_000);
    expect(resOctave.status).toBe('octave-unstable');
    expect(resOctave.points).toEqual([]);
  });

  it('Kiểm tĩnh D-07 & D-13: toneF0Core.ts có 0 tham chiếu ASR và 0 lệnh gửi mạng', () => {
    const src = fs.readFileSync(path.join(process.cwd(), 'src/services/toneF0Core.ts'), 'utf8');
    expect(src).not.toMatch(/speechScore|pronunciationCoach|SpeechRecognition|webkitSpeechRecognition/);
    expect(src).not.toMatch(/\bfetch\s*\(|XMLHttpRequest|sendBeacon/);
  });
});
