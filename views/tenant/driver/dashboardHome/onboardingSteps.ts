import type { OnboardingStep } from '../../../../components/common/OnboardingChecklist';
import type { GuidedTourStep } from '../../../../components/common/GuidedTour';

/** localStorage namespace for the driver "Getting started" card. */
export const DRIVER_ONBOARDING_STORAGE_KEY = 'routeit_driver_onboarding';

/**
 * Driver onboarding steps. `profile`, `vehicle`, `documents` and `delivery`
 * auto-tick from the driver profile the dashboard already loads (see
 * `DriverDashboardHome`); `availability`, `payout` and `notifications` are
 * manual checkboxes. Vehicle + documents share the "Vehicle & docs" settings
 * tab, so both link to `?tab=vehicle`.
 */
export const driverOnboardingSteps: OnboardingStep[] = [
  {
    id: 'profile',
    label: 'Complete your profile',
    description: 'Add your name, phone & photo',
    link: '/driver/dashboard/settings?tab=profile',
    icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z',
  },
  {
    id: 'vehicle',
    label: 'Add your vehicle',
    description: 'Type, model & license plate',
    link: '/driver/dashboard/settings?tab=vehicle',
    icon: 'M5 17h14M5 17a2 2 0 01-2-2v-3a1 1 0 011-1h1l2-4h10l2 4h1a1 1 0 011 1v3a2 2 0 01-2 2M5 17a2 2 0 002 2h1a2 2 0 002-2M14 17a2 2 0 002 2h1a2 2 0 002-2',
  },
  {
    id: 'documents',
    label: 'Verify your documents',
    description: 'Upload license & insurance',
    link: '/driver/dashboard/settings?tab=vehicle',
    icon: 'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.031 9-11.622 0-1.042-.133-2.052-.382-3.016z',
  },
  {
    id: 'availability',
    label: 'Set your availability',
    description: 'Working hours & preferred zones',
    link: '/driver/dashboard/settings?tab=availability',
    icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z',
  },
  {
    id: 'payout',
    label: 'Add a payout method',
    description: 'Where your earnings get paid',
    link: '/driver/dashboard/settings?tab=bank-accounts',
    icon: 'M3 21h18M3 10h18M5 6l7-3 7 3M4 10v11m16-11v11M8 14v3m4-3v3m4-3v3',
  },
  {
    id: 'delivery',
    label: 'Complete your first delivery',
    description: 'Accept a job and deliver it',
    link: '/driver/dashboard/deliveries',
    icon: 'M9 17a2 2 0 11-4 0 2 2 0 014 0zM20 17a2 2 0 11-4 0 2 2 0 014 0zM13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1',
  },
  {
    id: 'notifications',
    label: 'Set notification preferences',
    description: 'Choose how you get alerted about jobs',
    link: '/driver/dashboard/settings?tab=notifications',
    icon: 'M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9',
  },
];

/* ------------------------------------------------------------------------ *
 * First-run walkthrough — separate from the checklist above.
 *
 * The checklist is a to-do list the driver ticks off over days; the tour is a
 * one-off "here's what this page is" pass over the cards. They share nothing
 * but this file, and dismissing one must never silence the other, so they keep
 * distinct storage keys.
 * ------------------------------------------------------------------------ */

/** localStorage namespace for the one-time driver dashboard walkthrough. */
export const DRIVER_TOUR_STORAGE_KEY = 'routeit_driver_dashboard_tour';

/**
 * DOM ids `DriverDashboardHome` stamps on the cards the tour points at. Every
 * anchor lives inside that view's own subtree — the tour deliberately doesn't
 * reach into the shared driver layout (header / sidebar), which is rendered
 * and owned elsewhere.
 */
export const DRIVER_TOUR_ANCHORS = {
  checklist: 'driver-tour-checklist',
  stats: 'driver-tour-stats',
  delivery: 'driver-tour-delivery',
  earnings: 'driver-tour-earnings',
} as const;

export const driverTourSteps: GuidedTourStep[] = [
  {
    id: 'checklist',
    anchorId: DRIVER_TOUR_ANCHORS.checklist,
    title: 'Start with your setup checklist',
    body: 'Each step links straight to the setting it needs. Your profile, vehicle, documents and first delivery tick themselves off as you finish them.',
  },
  {
    id: 'stats',
    anchorId: DRIVER_TOUR_ANCHORS.stats,
    title: 'Your numbers at a glance',
    body: "Earnings, on-time rate, acceptance rate and rating update as you deliver. They stay blank until your first completed delivery, so nothing here is a guess.",
  },
  {
    id: 'delivery',
    anchorId: DRIVER_TOUR_ANCHORS.delivery,
    title: 'Track the job you are on',
    body: 'Your active delivery sits here with its next stop, next to what you have earned and what is still waiting to be paid out.',
  },
  {
    id: 'earnings',
    anchorId: DRIVER_TOUR_ANCHORS.earnings,
    title: 'Check what you have earned',
    body: 'Switch between today, this week, this month and all time. Recent activity beside it lists what changed on your deliveries.',
  },
];

/**
 * Storage access throws outright in a private window or when site data is
 * blocked, so both helpers are guarded. A failed read reports "already seen":
 * we can't remember a dismissal in that browser, and re-opening the tour on
 * every reload would be worse than never auto-opening it — the "Take the tour"
 * link still works.
 */
/** One key per account, so a second driver on the same browser still gets the
 *  tour once, and the first one is not shown it again. */
const tourKey = (userId?: string | number | null): string =>
  userId == null ? DRIVER_TOUR_STORAGE_KEY : `${DRIVER_TOUR_STORAGE_KEY}:${userId}`;

export const hasSeenDriverTour = (userId?: string | number | null): boolean => {
  try {
    return window.localStorage.getItem(tourKey(userId)) === 'seen'
      // Dismissals made before the key was per account still count.
      || window.localStorage.getItem(DRIVER_TOUR_STORAGE_KEY) === 'seen';
  } catch {
    return true;
  }
};

export const markDriverTourSeen = (userId?: string | number | null): void => {
  try {
    window.localStorage.setItem(tourKey(userId), 'seen');
  } catch {
    /* nothing to do — the tour simply won't be remembered in this browser */
  }
};
