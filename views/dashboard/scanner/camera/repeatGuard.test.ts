import { describe, expect, it } from 'vitest';
import { REPEAT_HOLD_MS, createRepeatGuard } from './repeatGuard';

describe('createRepeatGuard', () => {
  it('passes a code the first time it is seen', () => {
    const guard = createRepeatGuard();
    expect(guard.accept('LBL-000001', 0)).toBe(true);
  });

  it('ignores a code for as long as it stays in view', () => {
    const guard = createRepeatGuard();
    expect(guard.accept('LBL-000001', 0)).toBe(true);
    // Read five times a second for a full minute: still one scan.
    for (let now = 200; now <= 60_000; now += 200) {
      expect(guard.accept('LBL-000001', now)).toBe(false);
    }
  });

  it('passes the same code again once it has been out of view long enough', () => {
    const guard = createRepeatGuard();
    expect(guard.accept('LBL-000001', 0)).toBe(true);
    expect(guard.accept('LBL-000001', 1000)).toBe(false);
    // Gone from 1000 until just short of the hold: not yet.
    expect(guard.accept('LBL-000001', 1000 + REPEAT_HOLD_MS - 1)).toBe(false);
    // The near-miss above was itself a sighting, so the wait starts over.
    expect(guard.accept('LBL-000001', 1000 + REPEAT_HOLD_MS + 500)).toBe(false);
    expect(guard.accept('LBL-000001', 1000 + REPEAT_HOLD_MS * 3)).toBe(true);
  });

  it('passes a different code at once', () => {
    const guard = createRepeatGuard();
    expect(guard.accept('LBL-000001', 0)).toBe(true);
    expect(guard.accept('LBL-000002', 200)).toBe(true);
    // Going back to the first parcel is a new presentation of it.
    expect(guard.accept('LBL-000001', 400)).toBe(true);
  });

  it('does not rescan a parcel that stayed in view through a slow answer', () => {
    const guard = createRepeatGuard();
    expect(guard.accept('LBL-000001', 0)).toBe(true);
    // The check takes four seconds; the parcel is in view the whole time.
    for (let now = 200; now <= 4000; now += 200) guard.seen('LBL-000001', now);
    expect(guard.accept('LBL-000001', 4200)).toBe(false);
  });

  it('accepts a new parcel shown during a slow answer once scanning is free', () => {
    const guard = createRepeatGuard();
    expect(guard.accept('LBL-000001', 0)).toBe(true);
    guard.seen('LBL-000002', 500);
    guard.seen('LBL-000002', 700);
    expect(guard.accept('LBL-000002', 900)).toBe(true);
  });

  it('starts over after a reset', () => {
    const guard = createRepeatGuard();
    expect(guard.accept('LBL-000001', 0)).toBe(true);
    guard.reset();
    expect(guard.accept('LBL-000001', 100)).toBe(true);
  });
});
