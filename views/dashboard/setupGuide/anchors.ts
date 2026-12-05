import type { SetupWaypoint } from './paths';

/**
 * Finding the control a setup stop points at.
 *
 * A selector can match more than one element (the Settings tabs exist once
 * as a phone strip and once as a desktop rail) or one that is off screen (the
 * menu while it is folded away on a phone). Only an element that is really
 * laid out within the width of the window counts.
 */
export function findSetupAnchor(selector: string): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const matches = document.querySelectorAll<HTMLElement>(selector);
  for (const el of matches) {
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0 && rect.right > 0 && rect.left < window.innerWidth) {
      return el;
    }
  }
  return null;
}

/**
 * The furthest stop whose control is on screen right now. Starting there
 * means a merchant who is already on the right page is not walked back to the
 * menu first. Zero when none is.
 */
export function furthestVisibleStop(path: SetupWaypoint[]): number {
  for (let i = path.length - 1; i >= 0; i -= 1) {
    if (findSetupAnchor(path[i].anchor)) return i;
  }
  return 0;
}
