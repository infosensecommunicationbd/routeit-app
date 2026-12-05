import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatElapsed, formatRelativeTime } from './relativeTime';

const NOW = new Date('2026-11-06T12:00:00Z').getTime();
const secondsAgo = (s: number) => new Date(NOW - s * 1000);

describe('formatRelativeTime', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('says "just now" under five seconds', () => {
    expect(formatRelativeTime(secondsAgo(2))).toBe('just now');
  });

  it('formats seconds, minutes, hours, days and weeks', () => {
    expect(formatRelativeTime(secondsAgo(30))).toBe('30s ago');
    expect(formatRelativeTime(secondsAgo(5 * 60))).toBe('5m ago');
    expect(formatRelativeTime(secondsAgo(3 * 3600))).toBe('3h ago');
    expect(formatRelativeTime(secondsAgo(2 * 86400))).toBe('2d ago');
    expect(formatRelativeTime(secondsAgo(14 * 86400))).toBe('2w ago');
  });

  it('accepts ISO strings as well as Dates', () => {
    expect(formatRelativeTime(secondsAgo(90).toISOString())).toBe('1m ago');
  });

  it('returns empty for missing or unparseable input', () => {
    expect(formatRelativeTime(null)).toBe('');
    expect(formatRelativeTime(undefined)).toBe('');
    expect(formatRelativeTime('not a date')).toBe('');
  });
});

describe('formatElapsed', () => {
  it('shows <1m for a fresh order', () => {
    expect(formatElapsed(secondsAgo(30), NOW)).toBe('<1m');
  });

  it('shows bare minutes under an hour', () => {
    expect(formatElapsed(secondsAgo(14 * 60), NOW)).toBe('14m');
  });

  it('keeps the minutes once hours appear (2h 05m, not 2h)', () => {
    expect(formatElapsed(secondsAgo(2 * 3600 + 5 * 60), NOW)).toBe('2h 05m');
    expect(formatElapsed(secondsAgo(2 * 3600), NOW)).toBe('2h');
  });

  it('shows days with remaining hours under a week, then bare days', () => {
    expect(formatElapsed(secondsAgo(3 * 86400 + 4 * 3600), NOW)).toBe('3d 4h');
    expect(formatElapsed(secondsAgo(10 * 86400), NOW)).toBe('10d');
  });

  it('clamps a future timestamp to zero instead of going negative', () => {
    expect(formatElapsed(new Date(NOW + 60000), NOW)).toBe('<1m');
  });

  it('returns empty for missing or unparseable input', () => {
    expect(formatElapsed(null, NOW)).toBe('');
    expect(formatElapsed('junk', NOW)).toBe('');
  });
});
