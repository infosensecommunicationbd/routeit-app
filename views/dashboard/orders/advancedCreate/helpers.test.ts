import { describe, expect, it } from 'vitest';
import { pickupLocationIssue } from './helpers';

const PIN = { lat: 32.7157, lng: -117.1611 };

describe('pickupLocationIssue', () => {
  it('passes a pickup that is on the map', () => {
    expect(pickupLocationIssue({ coords: PIN }, { status: 'success' }, false)).toBeNull();
    // A saved store prefilled with its own coordinates was never looked up.
    expect(pickupLocationIssue({ coords: PIN }, { status: 'idle' }, true)).toBeNull();
    // A pin that was kept because the retyped text could not be matched.
    expect(pickupLocationIssue({ coords: PIN }, { status: 'error' }, false)).toBeNull();
  });

  it('holds a typed address that was never found', () => {
    expect(pickupLocationIssue({ coords: null }, { status: 'error' }, false)).toMatch(/could not be found/);
  });

  it('takes a saved store as it stands', () => {
    expect(pickupLocationIssue({ coords: null }, { status: 'error' }, true)).toBeNull();
    expect(pickupLocationIssue({ coords: null }, { status: 'loading' }, true)).toBeNull();
  });

  it('asks to wait while the address is still being looked up', () => {
    expect(pickupLocationIssue({ coords: null }, { status: 'loading' }, false)).toMatch(/Still finding/);
    expect(pickupLocationIssue({ coords: PIN }, { status: 'loading' }, false)).toMatch(/Still finding/);
    // Typed, and Continue pressed before the lookup had started.
    expect(pickupLocationIssue({ coords: null }, { status: 'idle' }, false)).toMatch(/Still finding/);
  });

  it('holds a one-off address that only matched loosely, but not a saved store', () => {
    expect(pickupLocationIssue({ coords: PIN }, { status: 'approximate' }, false)).toMatch(/approximately/);
    expect(pickupLocationIssue({ coords: PIN }, { status: 'approximate' }, true)).toBeNull();
  });
});
