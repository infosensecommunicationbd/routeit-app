import { describe, expect, it } from 'vitest';
import { isPhoneOverLimit, sanitizePhone } from './phoneValidation';

describe('sanitizePhone', () => {
  it('keeps a clean international number untouched', () => {
    expect(sanitizePhone('+8801799999999')).toBe('+8801799999999');
  });

  it('strips spaces, dashes and parentheses', () => {
    expect(sanitizePhone('+880 1799-999(999)')).toBe('+8801799999999');
  });

  it('removes a plus anywhere but the start', () => {
    expect(sanitizePhone('880+1799')).toBe('8801799');
  });

  it('trims a bare number to 16 digits', () => {
    expect(sanitizePhone('12345678901234567890')).toBe('1234567890123456');
  });

  it('trims a "+" number to 15 digits', () => {
    expect(sanitizePhone('+12345678901234567890')).toBe('+123456789012345');
  });
});

describe('isPhoneOverLimit', () => {
  it('flags 17 digits', () => {
    expect(isPhoneOverLimit('12345678901234567')).toBe(true);
  });

  it('allows 16 digits', () => {
    expect(isPhoneOverLimit('1234567890123456')).toBe(false);
  });

  it('ignores formatting characters when counting', () => {
    expect(isPhoneOverLimit('+880 1799-999999')).toBe(false);
  });
});
