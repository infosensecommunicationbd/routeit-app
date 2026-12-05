import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { helpCenterHref } from '../../../components/common/HelpCenterButton';
import { findSetupAnchor } from './anchors';
import type { SetupWaypoint } from './paths';
import type { ResolvedSetupStep } from './steps';

/**
 * The setup guide's focus: it dims the dashboard, leaves the one control that
 * matters lit, and parks a small card beside it.
 *
 * One card is one step. Previous and Next move between steps, and Skip moves
 * on as well. Inside a step the light finds its own way: it rests on the
 * menu item, then the tab, then lands on the button or field where the step
 * is done, so the merchant sees the route without having to click through
 * it. The card names the same route in words.
 *
 * The lit control is live. On the way, clicking it moves the light on; at
 * the place itself the click goes through to the page and the guide steps
 * aside so the work can be done. Everything else is held still.
 *
 * When a control cannot be found on this screen (the menu folded away on a
 * phone, a page still opening) the card sits in the middle and carries on.
 */

type Rect = { top: number; left: number; width: number; height: number };

/** One step as the card's progress strip shows it. */
export interface SetupCoachProgress {
  key: string;
  required: boolean;
  done: boolean;
  /** The step the guide is on right now. */
  current: boolean;
}

/** Breathing room between the control and the edge of the light. */
const PAD = 6;
/** Space between the light and the card. */
const GAP = 14;
/** The card never touches the window edge. */
const MARGIN = 12;
/** How long the light takes to travel from one control to the next. */
const MOVE_MS = 460;
/** A soft landing: quick away, slow to settle. */
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
/** How long the light rests on a stop on the way before moving on (travel included). */
const DWELL_MS = 1000;
/** A control missing for less than this is a page redrawing, not a reason to close the light. */
const CLOSE_AFTER_MS = 160;
/** How long a stop on the way may be missing before the light moves on without it. */
const PASS_AFTER_MS = 1500;
/** How long the last control may be missing before the card stops waiting for it. */
const LOST_AFTER_MS = 4000;

const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined'
  && typeof window.matchMedia === 'function'
  && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const sameRect = (a: Rect | null, b: Rect): boolean =>
  a !== null && a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height;

const isTypingTarget = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
};

export const SetupCoach: React.FC<{
  step: ResolvedSetupStep;
  /** "Step 2 of 15": where this step sits among all of them. */
  eyebrow: string;
  /** Every step of the guide, in order, so the card can show the whole walk. */
  progress: SetupCoachProgress[];
  path: SetupWaypoint[];
  /** Which stop of the path is lit. */
  stop: number;
  /** There is a step before this one. */
  hasPrevStep: boolean;
  /** There is a step after this one; without one, Next reads "Finish". */
  hasNextStep: boolean;
  /** Move the light to the following stop of this step (the caller navigates). */
  onAdvance: () => void;
  onPrevStep: () => void;
  /** On to the next step, or out of the guide after the last one. */
  onNextStep: () => void;
  /** Step aside: the merchant is at the place and doing it. */
  onDoIt: () => void;
  onClose: () => void;
}> = ({ step, eyebrow, progress, path, stop, hasPrevStep, hasNextStep, onAdvance, onPrevStep, onNextStep, onDoIt, onClose }) => {
  const waypoint = path[stop];
  const isLast = stop >= path.length - 1;
  const target = path[path.length - 1];
  const route = path.slice(0, -1);

  const [rect, setRect] = useState<Rect | null>(null);
  /** The control has been missing long enough to stop waiting for it. */
  const [lost, setLost] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const anchorRef = useRef<HTMLElement | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const found = rect !== null;

  // What is drawn, as opposed to what can be clicked. The light keeps its
  // last place while the next control is being found, then travels to it in
  // one movement; `rect` alone decides where a click can go through.
  const spotRef = useRef<Rect | null>(null);
  if (rect) spotRef.current = rect;
  const spot = rect ?? spotRef.current;
  /** No control to light for a moment: the light closes where it stands. */
  const [closed, setClosed] = useState(true);
  /** The light has reached this stop: from here it follows the page exactly, with no lag. */
  const [settled, setSettled] = useState(false);

  // Find the control, bring it into view once, then follow it: pages load,
  // lists grow and the window is resized while the light is on.
  useEffect(() => {
    if (!waypoint) return;
    let scrolled = false;
    let missingSince = performance.now();
    setLost(false);
    setSettled(false);
    anchorRef.current = null;

    const measure = () => {
      const el = findSetupAnchor(waypoint.anchor);
      anchorRef.current = el;
      if (!el) {
        setRect(null);
        // On the page but not on screen (the menu folded away on a phone):
        // there is nothing to wait for. Not on the page at all: it may still
        // be opening, so give it a moment.
        const hidden = document.querySelector(waypoint.anchor) !== null;
        if (hidden || performance.now() - missingSince > LOST_AFTER_MS) setLost(true);
        return;
      }
      missingSince = performance.now();
      setLost(false);
      if (!scrolled) {
        scrolled = true;
        // Only move the page when the control is not comfortably in view:
        // a page that scrolls on every step makes the whole thing jumpy.
        const box = el.getBoundingClientRect();
        const inView = box.top >= 72 && box.bottom <= window.innerHeight - 24;
        if (!inView) {
          el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
        }
      }
      const r = el.getBoundingClientRect();
      const next: Rect = { top: Math.round(r.top), left: Math.round(r.left), width: Math.round(r.width), height: Math.round(r.height) };
      setRect((prev) => (sameRect(prev, next) ? prev : next));
    };

    measure();
    const timer = window.setInterval(measure, 150);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [waypoint]);

  // The light opens as soon as there is a control to show, and closes only
  // when one has been missing for a moment (a page still opening), so a tab
  // redrawing does not make it blink.
  useEffect(() => {
    if (found) {
      setClosed(false);
      return;
    }
    const timer = window.setTimeout(() => setClosed(true), CLOSE_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [found]);

  // Once the light has travelled to this stop it stops easing and follows
  // the control exactly, so scrolling the page does not leave it trailing.
  useEffect(() => {
    if (!found) return;
    const timer = window.setTimeout(() => setSettled(true), MOVE_MS + 60);
    return () => window.clearTimeout(timer);
  }, [found, waypoint]);

  // On the way to the place the light moves on by itself: a short rest on
  // each stop so the route registers, straight past a stop that is not on
  // this screen, and not for ever on one that never appears.
  useEffect(() => {
    if (isLast) return;
    const delay = found ? (prefersReducedMotion() ? 0 : DWELL_MS) : lost ? 150 : PASS_AFTER_MS;
    const timer = window.setTimeout(onAdvance, delay);
    return () => window.clearTimeout(timer);
  }, [isLast, found, lost, onAdvance, stop, step.key]);

  // A click on the lit control. On the way it moves the light on (the guide
  // does the navigating itself, so the result is the same either way). At
  // the place itself the click belongs to the page.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const el = anchorRef.current;
      if (!el || !(event.target instanceof Node) || !el.contains(event.target)) return;
      if (isLast) {
        onDoIt();
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      onAdvance();
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [isLast, onAdvance, onDoIt]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        onNextStep();
      } else if (event.key === 'ArrowLeft' && hasPrevStep) {
        event.preventDefault();
        onPrevStep();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [hasPrevStep, onNextStep, onPrevStep, onClose]);

  // Each step is announced, and the keyboard lands on the card.
  useEffect(() => {
    cardRef.current?.focus({ preventScroll: true });
  }, [step.key]);

  // Park the card beside the light: to the right of a menu item, otherwise
  // below, above, or to either side, wherever there is room.
  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const cw = card.offsetWidth;
    const ch = card.offsetHeight;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const clampX = (x: number) => Math.min(Math.max(MARGIN, x), Math.max(MARGIN, vw - cw - MARGIN));
    const clampY = (y: number) => Math.min(Math.max(MARGIN, y), Math.max(MARGIN, vh - ch - MARGIN));
    const centre = { top: clampY((vh - ch) / 2), left: clampX((vw - cw) / 2) };

    if (!rect) {
      // Still looking for the control: stay put. Given up on it: the middle.
      setPos((prev) => (lost || prev === null ? centre : prev));
      return;
    }

    const hole = { top: rect.top - PAD, left: rect.left - PAD, right: rect.left + rect.width + PAD, bottom: rect.top + rect.height + PAD };
    const midX = (hole.left + hole.right) / 2;
    const midY = (hole.top + hole.bottom) / 2;
    const fitsRight = hole.right + GAP + cw <= vw - MARGIN;
    const fitsLeft = hole.left - GAP - cw >= MARGIN;
    const fitsBelow = hole.bottom + GAP + ch <= vh - MARGIN;
    const fitsAbove = hole.top - GAP - ch >= MARGIN;
    const isMenuItem = hole.right < vw * 0.4 && rect.height < 80;

    let next: { top: number; left: number };
    if (isMenuItem && fitsRight) next = { top: clampY(midY - 44), left: hole.right + GAP };
    else if (fitsBelow) next = { top: hole.bottom + GAP, left: clampX(midX - cw / 2) };
    else if (fitsAbove) next = { top: hole.top - GAP - ch, left: clampX(midX - cw / 2) };
    else if (fitsRight) next = { top: clampY(midY - ch / 2), left: hole.right + GAP };
    else if (fitsLeft) next = { top: clampY(midY - ch / 2), left: hole.left - GAP - cw };
    else next = { top: clampY(vh - ch - MARGIN), left: clampX(midX - cw / 2) };

    setPos((prev) => {
      if (prev && prev.top === next.top && prev.left === next.left) return prev;
      // While the light is still on its way the card stays where it is, so
      // it moves once, to the place itself, and not at every stop. It only
      // gives way early when it would be covering the lit control.
      if (!isLast && prev) {
        const covers = !(prev.left + cw + GAP <= hole.left || prev.left >= hole.right + GAP
          || prev.top + ch + GAP <= hole.top || prev.top >= hole.bottom + GAP);
        if (!covers) return prev;
      }
      return next;
    });
  }, [rect, lost, stop, step.key, isLast]);

  if (!waypoint || !target || typeof document === 'undefined') return null;

  const reduced = prefersReducedMotion();
  const travel = reduced || settled
    ? 'box-shadow 240ms ease, opacity 240ms ease'
    : `top ${MOVE_MS}ms ${EASE}, left ${MOVE_MS}ms ${EASE}, width ${MOVE_MS}ms ${EASE}, height ${MOVE_MS}ms ${EASE}, box-shadow 240ms ease, opacity 240ms ease`;
  // The portal mounts on <body>, outside the `.dashboard-shell` element that
  // carries the `.dark-mode` class, so it is re-applied here (as GuidedTour does).
  const darkClass = document.querySelector('.dashboard-shell.dark-mode') ? 'dark-mode' : '';

  // Where the light is drawn. Open: around the control. Closed: a point at
  // the middle of where it last was (or of the window, before the first
  // control), so it shrinks away and later grows out again instead of
  // switching off and on.
  const open = !closed && spot !== null;
  const midX = spot ? spot.left + spot.width / 2 : window.innerWidth / 2;
  const midY = spot ? spot.top + spot.height / 2 : window.innerHeight / 2;
  const light = open && spot
    ? { top: spot.top - PAD, left: spot.left - PAD, width: spot.width + PAD * 2, height: spot.height + PAD * 2 }
    : { top: midY, left: midX, width: 0, height: 0 };

  // Where a click can go through: only around a control that is really there.
  const hole = rect
    ? { top: rect.top - PAD, left: rect.left - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2 }
    : null;
  const holeBottom = hole ? hole.top + hole.height : 0;
  const holeRight = hole ? hole.left + hole.width : 0;

  return createPortal(
    <div className={darkClass}>
      {/* The light: one element whose outward shadow dims everything else.
          It is always there, so it can travel and resize instead of being
          swapped for another one. */}
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          zIndex: 1200,
          top: light.top,
          left: light.left,
          width: light.width,
          height: light.height,
          borderRadius: 12,
          boxShadow: open
            ? '0 0 0 2px #ffffff, 0 0 0 5px rgba(37, 72, 171, 0.95), 0 0 0 9999px rgba(15, 23, 42, 0.62)'
            : '0 0 0 0 #ffffff, 0 0 0 0 rgba(37, 72, 171, 0.95), 0 0 0 9999px rgba(15, 23, 42, 0.62)',
          pointerEvents: 'none',
          transition: travel,
        }}
      />
      <div
        aria-hidden="true"
        className="animate-pulse motion-reduce:animate-none"
        style={{
          position: 'fixed',
          zIndex: 1200,
          top: light.top - 6,
          left: light.left - 6,
          width: light.width + 12,
          height: light.height + 12,
          borderRadius: 16,
          boxShadow: '0 0 0 3px rgba(96, 140, 255, 0.55)',
          opacity: open ? 1 : 0,
          pointerEvents: 'none',
          transition: travel,
        }}
      />
      {hole ? (
        <>
          {/* Four unseen panels hold the rest of the page still; the gap
              between them is the lit control, which stays clickable. */}
          <div aria-hidden="true" style={{ position: 'fixed', zIndex: 1200, top: 0, left: 0, right: 0, height: Math.max(0, hole.top) }} />
          <div aria-hidden="true" style={{ position: 'fixed', zIndex: 1200, top: holeBottom, left: 0, right: 0, bottom: 0 }} />
          <div aria-hidden="true" style={{ position: 'fixed', zIndex: 1200, top: hole.top, left: 0, width: Math.max(0, hole.left), height: hole.height }} />
          <div aria-hidden="true" style={{ position: 'fixed', zIndex: 1200, top: hole.top, left: holeRight, right: 0, height: hole.height }} />
        </>
      ) : (
        <div aria-hidden="true" className="fixed inset-0 z-[1200]" />
      )}

      <div
        ref={cardRef}
        role="dialog"
        aria-label={`Setup guide: ${step.title}`}
        tabIndex={-1}
        style={{ position: 'fixed', zIndex: 1201, top: pos?.top ?? 0, left: pos?.left ?? 0, visibility: pos ? 'visible' : 'hidden', transition: reduced ? 'none' : `top ${MOVE_MS}ms ${EASE}, left ${MOVE_MS}ms ${EASE}` }}
        className="w-[340px] max-w-[calc(100vw-24px)] rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl outline-none dark:border-slate-700 dark:bg-slate-900"
      >
        <div className="flex items-start justify-between gap-3">
          {/* No `uppercase`: the dashboard shows its small labels in sentence
              case, and this card is drawn outside the dashboard shell. */}
          <p className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px] font-semibold tracking-wide text-[#2548AB] dark:text-blue-300">
            <span>{eyebrow}</span>
            {!step.required && (
              <span className="rounded-full bg-slate-100 px-1.5 py-px text-[10px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">Optional</span>
            )}
            {step.done && (
              <span className="rounded-full bg-emerald-50 px-1.5 py-px text-[10px] font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">Done</span>
            )}
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close the setup guide"
            title="Close the setup guide"
            className="-mr-1 -mt-1 rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        {/* The whole walk, one mark per step: green is done, blue is this one.
            The optional steps follow the required ones after a small gap. */}
        <div className="mt-1.5 flex items-center gap-[3px]" aria-hidden="true">
          {progress.map((p, i) => (
            <span
              key={p.key}
              className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${p.current
                ? 'bg-[#2548AB] ring-2 ring-[#2548AB]/25'
                : p.done
                  ? 'bg-emerald-500'
                  : p.required ? 'bg-slate-300 dark:bg-slate-600' : 'bg-slate-200 dark:bg-slate-700'} ${!p.required && progress[i - 1]?.required ? 'ml-1.5' : ''}`}
            />
          ))}
        </div>

        {/* The words ease in when the step changes; the frame around them stays. */}
        <div key={step.key} className="animate-setup-coach-in">
        <h2 className="mt-2.5 text-[15px] font-semibold leading-snug text-slate-900 dark:text-slate-100">{step.title}</h2>

        {/* Where it lives, in words. The place the light is on is picked out. */}
        {route.length > 0 && (
          <p className="mt-1.5 flex flex-wrap items-center gap-x-1 gap-y-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <svg className="mr-0.5 h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            {route.map((place, i) => (
              <React.Fragment key={place.anchor}>
                {i > 0 && <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">›</span>}
                <span className={`rounded px-1 transition-colors duration-300 ${i === stop ? 'bg-[#2548AB]/10 text-[#2548AB] dark:bg-blue-500/15 dark:text-blue-300' : ''}`}>{place.label}</span>
              </React.Fragment>
            ))}
          </p>
        )}

        <p className="mt-2 text-[13px] leading-relaxed text-slate-700 dark:text-slate-200">{target.text}</p>
        <p className="mt-1.5 text-[12px] leading-relaxed text-slate-500 dark:text-slate-400">{step.body}</p>
        {isLast && !found && !lost && (
          // The page this step is on is still opening.
          <p className="mt-1.5 animate-pulse text-[11px] text-slate-400 motion-reduce:animate-none dark:text-slate-500" role="status">One moment…</p>
        )}
        </div>

        {/* Previous and Next move between steps. "Do it now" steps aside so
            the work can be done here. */}
        <div className="mt-4 flex items-center justify-end gap-2">
          {hasPrevStep && (
            <button
              type="button"
              onClick={onPrevStep}
              className="mr-auto rounded-lg border border-slate-200 px-3 py-1.5 text-[12px] font-semibold text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Previous
            </button>
          )}
          <button
            type="button"
            onClick={onDoIt}
            className="rounded-lg border border-[#2548AB]/40 px-3 py-1.5 text-[12px] font-semibold text-[#2548AB] transition-colors hover:bg-[#2548AB]/5 dark:border-blue-400/40 dark:text-blue-300 dark:hover:bg-blue-500/10"
          >
            Do it now
          </button>
          <button
            type="button"
            onClick={onNextStep}
            className="rounded-lg bg-[#2548AB] px-3.5 py-1.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#1e3d8f]"
          >
            {hasNextStep ? 'Next' : 'Finish'}
          </button>
        </div>

        {(hasNextStep || step.helpSlug) && (
          <div className="mt-3 flex items-center justify-between gap-3 border-t border-slate-100 pt-2.5 dark:border-slate-800">
            {hasNextStep ? (
              <button
                type="button"
                onClick={onNextStep}
                className="text-[11px] font-semibold text-slate-500 transition-colors hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
              >
                Skip this step
              </button>
            ) : <span />}
            {step.helpSlug && (
              <a
                href={`${helpCenterHref()}/${step.helpSlug}`}
                target="_blank"
                rel="noreferrer"
                className="text-[11px] font-semibold text-[#2548AB] hover:underline dark:text-blue-300"
              >
                Read how it works
              </a>
            )}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
};

export default SetupCoach;
