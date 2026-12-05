import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getAuthSession } from '../../../services/auth';
import { isImpersonating } from '../../../services/impersonation';
import { fetchSetupGuide, markSetupWelcomeSeen, type SetupGuideStatus } from '../../../services/setupGuide';
import { canAny } from '../../../services/team';
import { useWindowFocusRefresh } from '../../../utils/useWindowFocusRefresh';
import { usePermissionsVersion } from '../layout/permissions';
import { furthestVisibleStop } from './anchors';
import { setupPathFor } from './paths';
import { SetupCoach } from './SetupCoach';
import { SetupResumeCard } from './SetupResumeCard';
import { SetupWelcome } from './SetupWelcome';
import { firstOpenStepKey, nextOpenStepKey, resolveSetupSteps, type ResolvedSetupStep } from './steps';

/**
 * The store setup guide, shared across the merchant dashboard.
 *
 * One provider in the dashboard layout loads the store's progress, shows the
 * welcome screen the first time, and runs the guide itself: it walks the
 * merchant to where a step is done by putting the focus on the menu item,
 * the tab and the button in turn, then steps aside while they do it and
 * comes back with the next step once the store really has the thing.
 *
 * The account menu and the dashboard card read progress from here, so the
 * figure is the same everywhere and any of them starts the same guide.
 *
 * It guides and never blocks: nothing in the dashboard waits on it, and a
 * failed load simply leaves the guide off screen.
 */
interface SetupGuideContextValue {
  /** Null until loaded, and for a member who does not manage the store. */
  status: SetupGuideStatus | null;
  steps: ResolvedSetupStep[];
  /** The guide belongs on screen: loaded and not yet at 100%. */
  active: boolean;
  /** The store reached 100% during this visit. */
  justCompleted: boolean;
  dismissCompleted: () => void;
  /** Walk the merchant to a step: the one named, or the next still to do. */
  startGuide: (stepKey?: string) => void;
}

const SetupGuideContext = createContext<SetupGuideContextValue>({
  status: null,
  steps: [],
  active: false,
  justCompleted: false,
  dismissCompleted: () => {},
  startGuide: () => {},
});

export const useSetupGuide = (): SetupGuideContextValue => useContext(SetupGuideContext);

/**
 * Where the guide is. `coach`: the focus is on a stop of the step's path.
 * `doing`: the merchant is at the place and working; the guide waits in the
 * corner until the step is done.
 */
interface GuideState {
  stepKey: string;
  stop: number;
  mode: 'coach' | 'doing';
}

/** How often progress is re-read while the guide is not at 100%. */
const REFRESH_MS = 45_000;
/** How often while the merchant is in the middle of a step. */
const DOING_REFRESH_MS = 5_000;

export const SetupGuideProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();

  // Setting a store up is the owner's and managers' job. A dispatcher or a
  // support agent cannot open most of these pages, so they are not shown it.
  const permissionsVersion = usePermissionsVersion();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const eligible = useMemo(() => canAny(['org.settings', 'branding.manage']), [permissionsVersion]);

  const [status, setStatus] = useState<SetupGuideStatus | null>(null);
  const [guide, setGuide] = useState<GuideState | null>(null);
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const [justCompleted, setJustCompleted] = useState(false);

  const completeRef = useRef(false);
  const sawIncompleteRef = useRef(false);
  const welcomeOfferedRef = useRef(false);
  const requestRef = useRef(0);

  const apply = useCallback((next: SetupGuideStatus) => {
    if (next.complete) {
      if (sawIncompleteRef.current && !completeRef.current) setJustCompleted(true);
    } else {
      sawIncompleteRef.current = true;
    }
    completeRef.current = next.complete;
    setStatus(next);

    // The welcome is for the people who run the store. Support staff looking
    // at the account on the merchant's behalf must not use it up.
    if (!next.welcome_seen && !next.complete && !welcomeOfferedRef.current && !isImpersonating()) {
      welcomeOfferedRef.current = true;
      setWelcomeOpen(true);
    }
  }, []);

  const refresh = useCallback(() => {
    if (!eligible) return;
    const request = ++requestRef.current;
    fetchSetupGuide()
      .then((next) => { if (request === requestRef.current) apply(next); })
      .catch(() => { /* the guide stays as it was; the dashboard is unaffected */ });
  }, [eligible, apply]);

  // Progress changes when the merchant does something on another page, so it
  // is re-read on every navigation, on returning to the tab, and on a slow
  // timer for work done in a dialog without leaving the page. All three stop
  // once the store is set up.
  useEffect(() => {
    if (!completeRef.current) refresh();
  }, [location.pathname, refresh]);

  useWindowFocusRefresh(() => { if (!completeRef.current) refresh(); });

  useEffect(() => {
    if (!eligible) return;
    const id = window.setInterval(() => {
      if (!completeRef.current && document.visibilityState === 'visible') refresh();
    }, REFRESH_MS);
    return () => window.clearInterval(id);
  }, [eligible, refresh]);

  // While the merchant is in the middle of a step the corner card is waiting
  // to say "done", so progress is read often enough for that to feel prompt.
  const doing = guide?.mode === 'doing';
  useEffect(() => {
    if (!doing) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, DOING_REFRESH_MS);
    return () => window.clearInterval(id);
  }, [doing, refresh]);

  const steps = useMemo(() => resolveSetupSteps(status), [status]);
  const requiredSteps = useMemo(() => steps.filter((s) => s.required), [steps]);
  const active = eligible && status !== null && !status.complete && steps.length > 0;

  const startGuide = useCallback((stepKey?: string) => {
    const key = stepKey ?? firstOpenStepKey(steps);
    if (!key) return;
    const path = setupPathFor(key);
    if (path.length === 0) return;
    // Someone already on the right page starts at the control itself rather
    // than being walked back to the menu.
    setGuide({ stepKey: key, stop: furthestVisibleStop(path), mode: 'coach' });
    refresh();
  }, [steps, refresh]);

  const closeGuide = useCallback(() => setGuide(null), []);

  const guideStep = guide ? steps.find((s) => s.key === guide.stepKey) ?? null : null;
  const guidePath = useMemo(() => (guide ? setupPathFor(guide.stepKey) : []), [guide]);
  const guideStepIndex = guide ? steps.findIndex((s) => s.key === guide.stepKey) : -1;

  /**
   * Move the light to the following stop of the step in hand, navigating as
   * that stop says. The card does this by itself on the way to the place.
   */
  const guideAdvance = useCallback(() => {
    if (!guide) return;
    const path = setupPathFor(guide.stepKey);
    if (guide.stop >= path.length - 1) return;
    const go = path[guide.stop].go;
    if (go) navigate(go.to, go.state ? { state: go.state } : undefined);
    setGuide({ ...guide, stop: guide.stop + 1 });
  }, [guide, navigate]);

  const guideTo = useCallback((stepKey: string | null) => {
    if (!stepKey) {
      setGuide(null);
      return;
    }
    // Someone already at the place starts there; otherwise the light sets
    // off from the furthest point of the route that is on screen.
    setGuide({ stepKey, stop: furthestVisibleStop(setupPathFor(stepKey)), mode: 'coach' });
  }, []);

  /**
   * Previous and Next (and Skip) move between steps, one at a time and in
   * order, whether or not a step is done. Next after the last step closes
   * the guide.
   */
  const guideNextStep = useCallback(() => {
    if (!guide) return;
    const at = steps.findIndex((s) => s.key === guide.stepKey);
    guideTo(steps[at + 1]?.key ?? null);
  }, [guide, steps, guideTo]);

  const guidePrevStep = useCallback(() => {
    if (!guide) return;
    const at = steps.findIndex((s) => s.key === guide.stepKey);
    if (at > 0) guideTo(steps[at - 1].key);
  }, [guide, steps, guideTo]);

  /**
   * "Continue", once the step in hand is done: a required step still to do
   * comes before any optional one, wherever it sits in the list.
   */
  const guideContinue = useCallback(() => {
    if (guide) guideTo(nextOpenStepKey(steps, guide.stepKey));
  }, [guide, steps, guideTo]);

  const guideDoIt = useCallback(() => {
    setGuide((current) => (current ? { ...current, mode: 'doing' } : current));
  }, []);

  const guideShowAgain = useCallback(() => {
    setGuide((current) => (current
      ? { ...current, stop: furthestVisibleStop(setupPathFor(current.stepKey)), mode: 'coach' }
      : current));
  }, []);

  const closeWelcome = useCallback((thenStart: boolean) => {
    setWelcomeOpen(false);
    markSetupWelcomeSeen()
      .then((next) => { requestRef.current += 1; apply(next); })
      .catch(() => { /* shown again next visit, which is the safe side */ });
    if (thenStart) startGuide();
  }, [apply, startGuide]);

  const dismissCompleted = useCallback(() => setJustCompleted(false), []);

  const value = useMemo<SetupGuideContextValue>(
    () => ({ status: eligible ? status : null, steps, active, justCompleted, dismissCompleted, startGuide }),
    [eligible, status, steps, active, justCompleted, dismissCompleted, startGuide],
  );

  // The guide counts every step, the optional ones included, so "Step 3 of
  // 15" and the strip of marks on the card describe the same walk. (The
  // percentage elsewhere still counts required steps only.)
  const eyebrow = guideStep ? `Step ${guideStepIndex + 1} of ${steps.length}` : '';
  const progress = useMemo(
    () => steps.map((s) => ({ key: s.key, required: s.required, done: s.done, current: s.key === guide?.stepKey })),
    [steps, guide?.stepKey],
  );
  const hasPrevStep = guideStepIndex > 0;
  const hasNextStep = guideStepIndex >= 0 && guideStepIndex < steps.length - 1;
  const nextKey = guideStep ? nextOpenStepKey(steps, guideStep.key) : null;
  const nextStep = nextKey ? steps.find((s) => s.key === nextKey) ?? null : null;

  return (
    <SetupGuideContext.Provider value={value}>
      {children}
      {eligible && status && (
        <>
          <SetupWelcome
            open={welcomeOpen}
            storeName={getAuthSession()?.tenant?.name ?? ''}
            steps={requiredSteps}
            onStart={() => closeWelcome(true)}
            onLater={() => closeWelcome(false)}
          />
          {guide && guideStep && guidePath.length > 0 && !welcomeOpen && guide.mode === 'coach' && (
            <SetupCoach
              step={guideStep}
              eyebrow={eyebrow}
              progress={progress}
              path={guidePath}
              stop={Math.min(guide.stop, guidePath.length - 1)}
              hasPrevStep={hasPrevStep}
              hasNextStep={hasNextStep}
              onAdvance={guideAdvance}
              onPrevStep={guidePrevStep}
              onNextStep={guideNextStep}
              onDoIt={guideDoIt}
              onClose={closeGuide}
            />
          )}
          {guide && guideStep && guide.mode === 'doing' && (
            <SetupResumeCard
              step={guideStep}
              eyebrow={eyebrow}
              nextStep={nextStep}
              storeComplete={status.complete}
              onShowAgain={guideShowAgain}
              onContinue={guideContinue}
              onNextStep={hasNextStep ? guideNextStep : undefined}
              onClose={closeGuide}
            />
          )}
        </>
      )}
    </SetupGuideContext.Provider>
  );
};
