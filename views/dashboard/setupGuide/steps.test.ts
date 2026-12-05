import { describe, expect, it } from 'vitest';
import { SETUP_PATHS, setupPathFor } from './paths';
import { SETUP_STEPS, firstOpenStepKey, nextOpenStepKey, resolveSetupSteps } from './steps';
import type { SetupGuideStatus } from '../../../services/setupGuide';

const status = (done: string[]): SetupGuideStatus => ({
  complete: false,
  completed_at: null,
  welcome_seen: true,
  percent: 0,
  required_done: 0,
  required_total: 3,
  steps: [
    { key: 'profile', required: true, done: done.includes('profile') },
    { key: 'location', required: true, done: done.includes('location') },
    { key: 'stripe', required: true, done: done.includes('stripe') },
    { key: 'logo', required: false, done: done.includes('logo') },
    { key: 'a_step_from_a_newer_server', required: false, done: false },
  ],
});

describe('setup guide steps', () => {
  it('has a path to walk for every step it has words for', () => {
    for (const key of Object.keys(SETUP_STEPS)) {
      const path = setupPathFor(key);
      expect(path.length, `path for "${key}"`).toBeGreaterThan(0);
      // Every stop on the way names its place and leads somewhere; the last
      // is where the work is done and says what to do.
      path.slice(0, -1).forEach((stop) => {
        expect(stop.go, `"${key}" stop "${stop.anchor}"`).toBeDefined();
        expect(stop.label, `"${key}" stop "${stop.anchor}"`).toBeTruthy();
      });
      expect(path[path.length - 1].go, `last stop of "${key}"`).toBeUndefined();
      expect(path[path.length - 1].text, `last stop of "${key}"`).toBeTruthy();
    }
    expect(Object.keys(SETUP_PATHS).sort()).toEqual(Object.keys(SETUP_STEPS).sort());
  });

  it('skips a step the server knows and this build does not', () => {
    expect(resolveSetupSteps(status([])).map((s) => s.key)).toEqual(['profile', 'location', 'stripe', 'logo']);
    expect(resolveSetupSteps(null)).toEqual([]);
  });

  it('starts at the first required step still to do, then the optional ones', () => {
    expect(firstOpenStepKey(resolveSetupSteps(status([])))).toBe('profile');
    expect(firstOpenStepKey(resolveSetupSteps(status(['profile', 'logo'])))).toBe('location');
    expect(firstOpenStepKey(resolveSetupSteps(status(['profile', 'location', 'stripe'])))).toBe('logo');
  });

  it('once a step is done, offers a required step before an optional one', () => {
    const steps = resolveSetupSteps(status(['location']));
    expect(nextOpenStepKey(steps, 'profile')).toBe('stripe');
    expect(nextOpenStepKey(steps, 'logo')).toBe('profile');
    // Stripe is last of the required steps, but profile was passed over: it comes before the logo.
    expect(nextOpenStepKey(steps, 'stripe')).toBe('profile');
    expect(nextOpenStepKey(resolveSetupSteps(status(['profile', 'location'])), 'stripe')).toBe('logo');
    expect(nextOpenStepKey(resolveSetupSteps(status(['profile', 'location', 'stripe', 'logo'])), 'logo')).toBeNull();
  });
});
