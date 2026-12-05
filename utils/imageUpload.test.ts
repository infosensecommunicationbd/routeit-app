import { describe, expect, it } from 'vitest';
import { fileNeedsPreparation, planImageDownscale } from './imageUpload';

describe('planImageDownscale', () => {
  it('leaves an image that already fits untouched', () => {
    expect(planImageDownscale(1200, 800, 1920)).toEqual({ width: 1200, height: 800, scaled: false });
  });

  it('caps the longest side and keeps the aspect ratio', () => {
    expect(planImageDownscale(4000, 3000, 1920)).toEqual({ width: 1920, height: 1440, scaled: true });
    expect(planImageDownscale(3000, 4000, 1920)).toEqual({ width: 1440, height: 1920, scaled: true });
  });

  it('handles a square favicon source against a small cap', () => {
    expect(planImageDownscale(1024, 1024, 512)).toEqual({ width: 512, height: 512, scaled: true });
  });

  it('never produces a zero dimension', () => {
    const plan = planImageDownscale(10000, 10, 100);
    expect(plan.width).toBe(100);
    expect(plan.height).toBeGreaterThanOrEqual(1);
  });
});

describe('fileNeedsPreparation', () => {
  const BUDGET = 900_000;

  it('skips files already under the budget', () => {
    expect(fileNeedsPreparation({ size: 120_000, type: 'image/jpeg' }, BUDGET)).toBe(false);
    expect(fileNeedsPreparation({ size: BUDGET, type: 'image/png' }, BUDGET)).toBe(false);
  });

  it('prepares oversized raster images', () => {
    expect(fileNeedsPreparation({ size: 4_200_000, type: 'image/jpeg' }, BUDGET)).toBe(true);
    expect(fileNeedsPreparation({ size: 2_000_000, type: 'image/png' }, BUDGET)).toBe(true);
    expect(fileNeedsPreparation({ size: 2_000_000, type: 'image/webp' }, BUDGET)).toBe(true);
  });

  it('never prepares svg, ico or gif, however large', () => {
    expect(fileNeedsPreparation({ size: 5_000_000, type: 'image/svg+xml' }, BUDGET)).toBe(false);
    expect(fileNeedsPreparation({ size: 5_000_000, type: 'image/x-icon' }, BUDGET)).toBe(false);
    expect(fileNeedsPreparation({ size: 5_000_000, type: 'image/gif' }, BUDGET)).toBe(false);
    expect(fileNeedsPreparation({ size: 5_000_000, type: '' }, BUDGET)).toBe(false);
  });
});
