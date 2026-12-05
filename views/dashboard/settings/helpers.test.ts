import { describe, expect, it } from 'vitest';
import { formatClock12, isHttpUrl, isInAppPath, isValidHexColor, summarizeWeeklyHours } from './helpers';
import type { OperatingHours } from './types';

describe('isValidHexColor', () => {
  it('accepts #RGB and #RRGGBB only', () => {
    expect(isValidHexColor('#abc')).toBe(true);
    expect(isValidHexColor('#2548AB')).toBe(true);
    expect(isValidHexColor('zzz')).toBe(false);
    expect(isValidHexColor('#12345')).toBe(false);
  });
});

describe('banner links', () => {
  it('accepts in-app paths and rejects anything else', () => {
    expect(isInAppPath('/customer/dashboard/orders')).toBe(true);
    expect(isInAppPath('orders')).toBe(false);
    expect(isInAppPath('//evil.example')).toBe(false);
  });
  it('accepts full http(s) URLs only', () => {
    expect(isHttpUrl('https://example.com/promo')).toBe(true);
    expect(isHttpUrl('not a url')).toBe(false);
    expect(isHttpUrl('javascript:alert(1)')).toBe(false);
  });
});

describe('operating hours', () => {
  it('formats 24-hour times as 12-hour', () => {
    expect(formatClock12('00:00')).toBe('12:00 am');
    expect(formatClock12('09:05')).toBe('9:05 am');
    expect(formatClock12('12:00')).toBe('12:00 pm');
    expect(formatClock12('17:30')).toBe('5:30 pm');
  });
  it('summarises a week with 12-hour times', () => {
    const open: OperatingHours = { open: '09:00', close: '18:00', closed: false };
    const closed: OperatingHours = { open: '09:00', close: '18:00', closed: true };
    const week = { monday: open, tuesday: open, wednesday: open, thursday: open, friday: open, saturday: open, sunday: closed } as Record<string, OperatingHours>;
    expect(summarizeWeeklyHours(week)).toBe('Mon–Sat 9:00 am–6:00 pm · Sun closed');
  });
});
