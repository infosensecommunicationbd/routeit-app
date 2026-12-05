import { describe, expect, it } from 'vitest';
import { validateAccountNumber, validateRoutingNumber } from './payoutValidation';

describe('validateAccountNumber', () => {
  it('rejects empty, short, long and non-digit values', () => {
    expect(validateAccountNumber('')).not.toBeNull();
    expect(validateAccountNumber('12')).not.toBeNull();
    expect(validateAccountNumber('123')).not.toBeNull();
    expect(validateAccountNumber('1'.repeat(18))).not.toBeNull();
    expect(validateAccountNumber('12ab5678')).not.toBeNull();
  });
  it('accepts 4 to 17 digits, ignoring spaces and hyphens', () => {
    expect(validateAccountNumber('1234')).toBeNull();
    expect(validateAccountNumber('0123456789')).toBeNull();
    expect(validateAccountNumber('1234-5678 9012')).toBeNull();
    expect(validateAccountNumber('1'.repeat(17))).toBeNull();
  });
});

describe('validateRoutingNumber', () => {
  it('requires exactly 9 digits in the United States', () => {
    expect(validateRoutingNumber('1234', true)).not.toBeNull();
    expect(validateRoutingNumber('0210000211', true)).not.toBeNull();
    expect(validateRoutingNumber('021000021', true)).toBeNull();
  });
  it('accepts 4 to 11 digits elsewhere', () => {
    expect(validateRoutingNumber('123', false)).not.toBeNull();
    expect(validateRoutingNumber('1234', false)).toBeNull();
    expect(validateRoutingNumber('1'.repeat(11), false)).toBeNull();
    expect(validateRoutingNumber('1'.repeat(12), false)).not.toBeNull();
    expect(validateRoutingNumber('', false)).not.toBeNull();
  });
});
