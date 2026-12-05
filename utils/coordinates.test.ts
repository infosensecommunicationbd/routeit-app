import { describe, expect, it } from 'vitest';
import {
  NULL_ISLAND_EPSILON,
  isUsableCoordinate,
  isUsablePoint,
  toUsablePoint,
} from './coordinates';

// Mirrors App\Support\Concerns\ValidatesCoordinates in routeit-api.

describe('isUsableCoordinate', () => {
  it('accepts a real Dhaka coordinate pair', () => {
    expect(isUsableCoordinate(23.7461, 90.3742)).toBe(true);
  });

  it('accepts numeric strings (Laravel decimal columns arrive as strings)', () => {
    expect(isUsableCoordinate('23.7461', '90.3742')).toBe(true);
  });

  it('rejects Null Island (0, 0)', () => {
    expect(isUsableCoordinate(0, 0)).toBe(false);
  });

  it('rejects float noise inside the epsilon dead zone', () => {
    expect(isUsableCoordinate(NULL_ISLAND_EPSILON / 2, 0)).toBe(false);
  });

  it('accepts a point just outside the dead zone', () => {
    expect(isUsableCoordinate(NULL_ISLAND_EPSILON * 10, 0)).toBe(true);
  });

  it.each([
    [91, 10],
    [-91, 10],
    [10, 181],
    [10, -181],
    [null, 10],
    [10, undefined],
    ['abc', 10],
    ['', 10],
    [Number.NaN, 10],
    [Number.POSITIVE_INFINITY, 10],
  ])('rejects (%j, %j)', (lat, lng) => {
    expect(isUsableCoordinate(lat, lng)).toBe(false);
  });

  it('accepts the range boundaries', () => {
    expect(isUsableCoordinate(90, 180)).toBe(true);
    expect(isUsableCoordinate(-90, -180)).toBe(true);
  });
});

describe('point helpers', () => {
  it('isUsablePoint handles objects and nullish input', () => {
    expect(isUsablePoint({ lat: 23.7461, lng: 90.3742 })).toBe(true);
    expect(isUsablePoint({ lat: 0, lng: 0 })).toBe(false);
    expect(isUsablePoint(null)).toBe(false);
    expect(isUsablePoint(undefined)).toBe(false);
  });

  it('toUsablePoint coerces strings to numbers', () => {
    expect(toUsablePoint('23.7461', '90.3742')).toEqual({ lat: 23.7461, lng: 90.3742 });
  });

  it('toUsablePoint returns null for an unusable pair', () => {
    expect(toUsablePoint(0, 0)).toBeNull();
    expect(toUsablePoint('x', 1)).toBeNull();
  });
});
