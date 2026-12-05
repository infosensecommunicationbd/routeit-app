import { useCallback, useEffect, useMemo, useState } from 'react';

interface UseOnboardingChecklistOptions {
  /**
   * localStorage namespace. Two keys are derived: `${storageKey}_dismissed`
   * (value `"true"`) and `${storageKey}_steps` (JSON array of ticked step ids).
   * e.g. `'routeit_customer_onboarding'`.
   */
  storageKey: string;
  /** Total number of steps in the card — the progress denominator. */
  totalSteps: number;
  /** Step ids proven complete from real app state (merged with manual ticks). */
  autoCompleted: string[];
  /**
   * Gate the card until the module's data has loaded. While `false` the card
   * stays hidden, so a fully-onboarded user never sees it flash before it
   * auto-dismisses. Defaults to `true` (merchant, whose data is optional).
   */
  ready?: boolean;
}

interface UseOnboardingChecklistResult {
  show: boolean;
  expanded: boolean;
  completedSteps: string[];
  toggleStep: (id: string) => void;
  toggleExpanded: () => void;
  dismiss: () => void;
}

/**
 * Shared state + persistence for the "Getting started" onboarding card.
 * Mirrors the original merchant-dashboard behaviour: dismissal and manually
 * ticked steps persist to localStorage; the card auto-dismisses ~800ms after
 * every step is complete.
 *
 * `completedSteps` is the union of `autoCompleted` (derived from real data by
 * the caller) and the user's manual ticks, so a step the user can't complete
 * from within the card (e.g. "connect a bank") is still checkable by hand.
 */
export function useOnboardingChecklist({
  storageKey,
  totalSteps,
  autoCompleted,
  ready = true,
}: UseOnboardingChecklistOptions): UseOnboardingChecklistResult {
  const dismissedKey = `${storageKey}_dismissed`;
  const stepsKey = `${storageKey}_steps`;

  const [manualSteps, setManualSteps] = useState<string[]>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(stepsKey) || '[]');
      return Array.isArray(raw) ? raw.filter((s): s is string => typeof s === 'string') : [];
    } catch {
      return [];
    }
  });
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(dismissedKey) === 'true');
  const [expanded, setExpanded] = useState(true);
  // Becomes true once the card has been shown while still incomplete. Lets us
  // tell "user just finished the last step" (celebrate, then dismiss) apart from
  // "already fully onboarded on load" (suppress instantly, no flash).
  const [shownIncomplete, setShownIncomplete] = useState(false);

  const completedSteps = useMemo(
    () => Array.from(new Set([...autoCompleted, ...manualSteps])),
    [autoCompleted, manualSteps],
  );

  const allComplete = totalSteps > 0 && completedSteps.length >= totalSteps;

  const dismiss = useCallback(() => {
    setDismissed(true);
    localStorage.setItem(dismissedKey, 'true');
  }, [dismissedKey]);

  const toggleStep = useCallback((id: string) => {
    setManualSteps(prev => {
      const next = prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id];
      localStorage.setItem(stepsKey, JSON.stringify(next));
      return next;
    });
  }, [stepsKey]);

  const toggleExpanded = useCallback(() => setExpanded(prev => !prev), []);

  useEffect(() => {
    if (dismissed || !ready) return;
    if (!allComplete) {
      if (!shownIncomplete) setShownIncomplete(true);
      return;
    }
    if (shownIncomplete) {
      // Completed live in this session — brief celebratory pause, then hide.
      const t = setTimeout(dismiss, 800);
      return () => clearTimeout(t);
    }
    // Already complete when data first resolved — dismiss without ever showing.
    dismiss();
  }, [dismissed, ready, allComplete, shownIncomplete, dismiss]);

  const show = !dismissed && ready && !(allComplete && !shownIncomplete);

  return { show, expanded, completedSteps, toggleStep, toggleExpanded, dismiss };
}
