import { describe, expect, it } from 'vitest';
import { isPointInAnyPolygon, isPointInPolygon } from './serviceArea';

const square = {
  rings: [
    [
      { lat: 0, lng: 0 },
      { lat: 0, lng: 10 },
      { lat: 10, lng: 10 },
      { lat: 10, lng: 0 },
    ],
  ],
};

const squareWithHole = {
  rings: [
    square.rings[0],
    [
      { lat: 4, lng: 4 },
      { lat: 4, lng: 6 },
      { lat: 6, lng: 6 },
      { lat: 6, lng: 4 },
    ],
  ],
};

describe('isPointInPolygon', () => {
  it('finds a point inside the square', () => {
    expect(isPointInPolygon({ lat: 5, lng: 5 }, square)).toBe(true);
  });

  it('rejects points outside the square', () => {
    expect(isPointInPolygon({ lat: 15, lng: 5 }, square)).toBe(false);
    expect(isPointInPolygon({ lat: 5, lng: -3 }, square)).toBe(false);
  });

  it('excludes points that fall inside a hole', () => {
    expect(isPointInPolygon({ lat: 5, lng: 5 }, squareWithHole)).toBe(false);
    expect(isPointInPolygon({ lat: 2, lng: 2 }, squareWithHole)).toBe(true);
  });

  it('rejects a degenerate polygon (fewer than 3 outer points)', () => {
    const line = { rings: [[{ lat: 0, lng: 0 }, { lat: 1, lng: 1 }]] };
    expect(isPointInPolygon({ lat: 0, lng: 0 }, line)).toBe(false);
  });
});

describe('isPointInAnyPolygon', () => {
  it('is true when any polygon contains the point', () => {
    expect(isPointInAnyPolygon({ lat: 5, lng: 5 }, [squareWithHole, square])).toBe(true);
  });

  it('is false for an empty polygon list', () => {
    expect(isPointInAnyPolygon({ lat: 5, lng: 5 }, [])).toBe(false);
  });
});
