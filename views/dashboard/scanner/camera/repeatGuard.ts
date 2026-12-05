/**
 * One scan per parcel, however long it sits in front of the camera.
 *
 * A camera reads the same label several times a second. Each read sent on
 * would be recorded as another scan — and the second one already counts as
 * "this parcel was scanned twice", which is exactly the warning that must
 * mean something. So a code is passed on once, and then ignored for as long
 * as it stays in view (every sighting restarts the wait) and for a short
 * while after it has gone.
 *
 * Showing the same parcel again after that pause is a deliberate second scan
 * and goes through.
 */

/** How long a code must be out of view before it counts as shown again. */
export const REPEAT_HOLD_MS = 2500;

export interface RepeatGuard {
  /** True when this read is a new presentation of the code and should be scanned. */
  accept: (code: string, nowMs: number) => boolean;
  /**
   * The code is in view, but nothing can be scanned right now (the last scan
   * is still being checked). If it is the code just scanned, this counts as a
   * sighting, so a slow answer cannot make it look as if the parcel had been
   * taken away and shown again. Any other code is left alone, to be accepted
   * as soon as scanning is free.
   */
  seen: (code: string, nowMs: number) => void;
  reset: () => void;
}

export function createRepeatGuard(holdMs: number = REPEAT_HOLD_MS): RepeatGuard {
  let lastCode: string | null = null;
  let lastSeenAt = 0;

  return {
    accept(code, nowMs) {
      const repeat = code === lastCode && nowMs - lastSeenAt < holdMs;
      lastCode = code;
      lastSeenAt = nowMs;
      return !repeat;
    },
    seen(code, nowMs) {
      if (code === lastCode) lastSeenAt = nowMs;
    },
    reset() {
      lastCode = null;
      lastSeenAt = 0;
    },
  };
}
