import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * Dependency-free first-run walkthrough.
 *
 * Each step names an element by DOM id; the tour spotlights it and parks a
 * small card beside it. Steps whose anchor isn't mounted are dropped when the
 * tour opens, so a page can describe conditional cards (an onboarding
 * checklist that's already been dismissed, an empty current-delivery slot)
 * without the tour pointing at nothing.
 *
 * Deliberately calm: a soft fade, no confetti, no animation beyond the
 * spotlight moving, and every surface is one click from gone.
 */

export interface GuidedTourStep {
  /** Stable key for the step. */
  id: string;
  /** `id` of the element to spotlight. */
  anchorId: string;
  title: string;
  body: string;
}

interface GuidedTourProps {
  steps: GuidedTourStep[];
  open: boolean;
  /**
   * `completed` is true when the last step's "Done" was pressed, false when the
   * tour was skipped / dismissed. Either way the caller should stop auto-opening
   * it — the distinction is only there for callers that want to log it.
   */
  onClose: (completed: boolean) => void;
  /** Accessible name for the dialog. */
  label?: string;
}

type AnchorRect = { top: number; left: number; width: number; height: number };

/** Breathing room between the anchor and the spotlight edge. */
const SPOTLIGHT_PAD = 8;
const CARD_WIDTH = 320;
const CARD_GAP = 12;
/** Card height is content-driven; this is only used to decide above vs below
 *  and to keep the card inside the viewport before it has laid out. */
const CARD_HEIGHT_ESTIMATE = 190;

const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const GuidedTour: React.FC<GuidedTourProps> = ({ steps, open, onClose, label = 'Guided tour' }) => {
  const [activeSteps, setActiveSteps] = useState<GuidedTourStep[]>([]);
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<AnchorRect | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  /** Whatever had focus before the tour took over gets it back on close. */
  const returnFocusRef = useRef<HTMLElement | null>(null);

  // Resolve the anchors once per open. Doing it here (rather than in a memo)
  // keeps the step list stable while the tour runs, so a card that disappears
  // mid-tour doesn't renumber the steps under the driver.
  useEffect(() => {
    if (!open || typeof document === 'undefined') {
      setActiveSteps([]);
      setIndex(0);
      return;
    }
    returnFocusRef.current = document.activeElement as HTMLElement | null;
    setActiveSteps(steps.filter((s) => document.getElementById(s.anchorId)));
    setIndex(0);
  }, [open, steps]);

  const step = activeSteps[index] ?? null;
  const isLast = index >= activeSteps.length - 1;

  const close = useCallback(
    (completed: boolean) => {
      onClose(completed);
      // Restoring focus matters most for keyboard users, who reached the tour
      // from wherever they were on the page.
      returnFocusRef.current?.focus?.();
    },
    [onClose],
  );

  const goNext = useCallback(() => {
    if (isLast) close(true);
    else setIndex((i) => i + 1);
  }, [isLast, close]);

  const goBack = useCallback(() => setIndex((i) => Math.max(0, i - 1)), []);

  const measure = useCallback(() => {
    if (!step) return;
    const el = document.getElementById(step.anchorId);
    if (!el) {
      setRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
  }, [step]);

  // Bring the anchor into view, then track it. A smooth scroll keeps moving
  // after this effect runs, so we re-measure on the scroll events it emits
  // (the short interval covers browsers that coalesce them away).
  useLayoutEffect(() => {
    if (!open || !step) return;
    const el = document.getElementById(step.anchorId);
    el?.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    measure();
    const settle = window.setInterval(measure, 100);
    const stopSettling = window.setTimeout(() => window.clearInterval(settle), 700);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.clearInterval(settle);
      window.clearTimeout(stopSettling);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [open, step, measure]);

  // Move focus onto each step's card so a screen reader announces it and the
  // trap below has something to cycle around.
  useEffect(() => {
    if (!open || !step) return;
    cardRef.current?.focus();
  }, [open, step]);

  useEffect(() => {
    if (!open || !step) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close(false);
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goBack();
        return;
      }
      if (e.key !== 'Tab') return;
      // The tour is modal, so Tab cycles inside the card instead of walking
      // into the (visually dimmed, non-interactive) page behind it.
      const focusables = cardRef.current?.querySelectorAll<HTMLElement>('button:not([disabled])');
      if (!focusables || focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === cardRef.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || active === cardRef.current)) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, step, close, goNext, goBack]);

  const cardPos = useMemo(() => {
    if (!rect) return null;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(CARD_WIDTH, vw - 24);
    const below = rect.top + rect.height + SPOTLIGHT_PAD + CARD_GAP;
    const fitsBelow = below + CARD_HEIGHT_ESTIMATE <= vh - 12;
    const top = fitsBelow
      ? below
      : Math.max(12, Math.min(rect.top - SPOTLIGHT_PAD - CARD_GAP - CARD_HEIGHT_ESTIMATE, vh - CARD_HEIGHT_ESTIMATE - 12));
    const left = Math.min(Math.max(12, rect.left), Math.max(12, vw - width - 12));
    return { top, left, width };
  }, [rect]);

  if (!open || !step || typeof document === 'undefined') return null;

  const reduced = prefersReducedMotion();
  // The portal mounts on <body>, outside the `.dashboard-shell` element that
  // carries the `.dark-mode` class driving this project's `dark:` variant —
  // re-apply it here so the card's dark styling resolves (same trick as
  // LocationSelect's portalled dropdown).
  const darkClass = document.querySelector('.dashboard-shell.dark-mode, .admin-shell.dark-mode') ? 'dark-mode ' : '';

  return createPortal(
    <div className={`${darkClass}fixed inset-0 z-[1200]`}>
      {/* One ring element whose very large outward shadow dims everything else:
          a spotlight with no SVG mask and no extra dependency. */}
      {rect && (
        <div
          aria-hidden="true"
          style={{
            position: 'fixed',
            top: rect.top - SPOTLIGHT_PAD,
            left: rect.left - SPOTLIGHT_PAD,
            width: rect.width + SPOTLIGHT_PAD * 2,
            height: rect.height + SPOTLIGHT_PAD * 2,
            borderRadius: 16,
            boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.55)',
            transition: reduced ? 'none' : 'top 200ms ease, left 200ms ease, width 200ms ease, height 200ms ease',
            pointerEvents: 'none',
          }}
        />
      )}
      {/* Catches clicks on the dimmed page: anywhere outside the card ends the
          tour, so it's always one click from gone. */}
      <button
        type="button"
        aria-label="Close the tour"
        onClick={() => close(false)}
        className="absolute inset-0 h-full w-full cursor-default"
      />

      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        style={{ position: 'fixed', ...(cardPos ?? { top: 24, left: 24, width: CARD_WIDTH }) }}
        className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl outline-none dark:border-slate-700 dark:bg-slate-900 ${reduced ? '' : 'transition-opacity duration-200'}`}
      >
        <p className="text-[10px] font-semibold uppercase tracking-wider text-[#2548AB] dark:text-blue-300">
          Step {index + 1} of {activeSteps.length}
        </p>
        <h2 className="mt-1 text-[14px] font-semibold text-slate-900 dark:text-slate-100">{step.title}</h2>
        <p className="mt-1.5 text-[12px] leading-relaxed text-slate-600 dark:text-slate-300">{step.body}</p>

        <div className="mt-4 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => close(false)}
            className="text-[11px] font-semibold text-slate-500 transition-colors hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
          >
            Skip tour
          </button>
          <div className="flex items-center gap-2">
            {index > 0 && (
              <button
                type="button"
                onClick={goBack}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Back
              </button>
            )}
            <button
              type="button"
              onClick={goNext}
              className="rounded-lg bg-[#2548AB] px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#1e3d8f]"
            >
              {isLast ? 'Done' : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default GuidedTour;
