import { describe, expect, it } from 'vitest';
import { codeOf, defaultCountry, e164 } from '../src/domain/phone';

describe('phone numbers for 手机号登录', () => {
  it('makes international numbers and refuses ones that cannot be', () => {
    expect(e164('86', '138 1234 5678')).toBe('+8613812345678');
    expect(e164('86', '23812345678')).toBeNull();
    expect(e164('1', '(415) 555-0132')).toBe('+14155550132');
    expect(e164('1', '415555013')).toBeNull();
    // A typed trunk 0 is dropped (UK 07…).
    expect(e164('44', '07700 900123')).toBe('+447700900123');
    expect(e164('852', '')).toBeNull();
  });

  it('starts from the device region when listed, else the US', () => {
    expect(defaultCountry('zh-CN')).toBe('CN');
    expect(defaultCountry('zh-Hant-HK')).toBe('HK');
    expect(defaultCountry('en-US')).toBe('US');
    expect(defaultCountry('fr')).toBe('US');
    expect(codeOf('CA')).toBe('1');
  });
});
