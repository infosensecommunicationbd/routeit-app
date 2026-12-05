import { describe, expect, it } from 'vitest';
import { merchantNowWall } from './merchantNow';

describe('merchantNowWall', () => {
  it('reads the merchant wall clock, not the viewer clock', () => {
    // 2026-12-05T01:30Z is still 8:30 pm on Dec 4 in New York (UTC-5).
    const wall = merchantNowWall(new Date('2026-12-05T01:30:00Z'), 'America/New_York');
    expect([wall.getFullYear(), wall.getMonth(), wall.getDate()]).toEqual([2026, 11, 4]);
    expect([wall.getHours(), wall.getMinutes()]).toEqual([20, 30]);
  });

  it('moves to the next day east of UTC', () => {
    const wall = merchantNowWall(new Date('2026-12-04T20:00:00Z'), 'Asia/Phnom_Penh');
    expect([wall.getDate(), wall.getHours()]).toEqual([5, 3]);
  });
});
