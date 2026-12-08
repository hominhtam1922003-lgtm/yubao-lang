import { describe, expect, it } from 'vitest';
import { getVietPhoneticHint, isVietBridgeEnabled, setVietBridgeEnabled } from './vietPhoneticBridge';

describe('vietPhoneticBridge', () => {
  it('keeps viet phonetic bridge feature disabled', () => {
    setVietBridgeEnabled(true);
    expect(isVietBridgeEnabled()).toBe(false);
  });

  it('returns accurate Vietnamese pronunciation bridges for ZH tone sandhi and aspirated pairs', () => {
    expect(getVietPhoneticHint('zh', '很好')?.approxVi).toBe('hấn hảo');
    expect(getVietPhoneticHint('zh', '不要')?.approxVi).toBe('pú iào');
    expect(getVietPhoneticHint('zh', '一共')?.approxVi).toBe('í cung (rơi mạnh)');
    expect(getVietPhoneticHint('zh', '爸，怕')?.approxVi).toContain('pa');
  });

  it('returns accurate Vietnamese rhythm bridges for JA and EN without misleading tones or uwu/ư traps', () => {
    expect(getVietPhoneticHint('ja', 'おはよう')?.approxVi).toBe('ô-ha-yôô');
    expect(getVietPhoneticHint('ja', 'すし')?.approxVi).toBe('su-shi');
    expect(getVietPhoneticHint('ja', 'いぬ')?.approxVi).toBe('i-nu');
    expect(getVietPhoneticHint('en', "How's it going?")?.approxVi).toBe('hao-zịt GÂU-inh');
    expect(getVietPhoneticHint('en', 'chair, job')?.approxVi).toContain('dóp');
  });
});
