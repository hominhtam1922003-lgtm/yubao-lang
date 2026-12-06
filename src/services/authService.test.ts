import { describe, expect, it } from 'vitest';
import { normalizeVietnamPhoneE164 } from './authService';

describe('authService — Chuẩn hóa SĐT Việt Nam (+84)', () => {
  it('chuyển đổi chính xác đầu số Việt Nam 09/03/07/08/05 sang E.164', () => {
    expect(normalizeVietnamPhoneE164('0912 345 678')).toBe('+84912345678');
    expect(normalizeVietnamPhoneE164('0388-111-222')).toBe('+84388111222');
    expect(normalizeVietnamPhoneE164('+84901234567')).toBe('+84901234567');
    expect(normalizeVietnamPhoneE164('+84 0912 345 678')).toBe('+84912345678');
    expect(normalizeVietnamPhoneE164('912345678')).toBe('+84912345678');
    expect(normalizeVietnamPhoneE164('0123')).toBeNull();
    expect(normalizeVietnamPhoneE164('123')).toBeNull();
  });
});
