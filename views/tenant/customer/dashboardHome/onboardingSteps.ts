import type { OnboardingStep } from '../../../../components/common/OnboardingChecklist';

/** localStorage namespace for the customer "Getting started" card. */
export const CUSTOMER_ONBOARDING_STORAGE_KEY = 'routeit_customer_onboarding';

/**
 * Customer onboarding steps. `rewards` is only offered when the tenant's
 * loyalty program is on, so we never advertise a disabled feature — the
 * progress denominator adapts to 6 or 7 accordingly.
 *
 * `profile`, `address` and `order` auto-tick from real data (see
 * `CustomerDashboardHome`); the rest are manual checkboxes.
 */
export function buildCustomerOnboardingSteps({ pointsEnabled }: { pointsEnabled: boolean }): OnboardingStep[] {
  const steps: OnboardingStep[] = [
    {
      id: 'profile',
      label: 'Complete your profile',
      description: 'Add your photo, phone & delivery notes',
      link: '/customer/dashboard/profile',
      icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z',
    },
    {
      id: 'address',
      label: 'Save a delivery address',
      description: 'Add where your orders should go',
      link: '/customer/dashboard/addresses',
      icon: 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z',
    },
    {
      id: 'payment',
      label: 'Add a payment method',
      description: 'Set up how you pay for orders',
      link: '/customer/dashboard/wallet',
      icon: 'M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z',
    },
    {
      id: 'topup',
      label: 'Top up your wallet',
      description: 'Load balance for faster checkout',
      link: '/customer/dashboard/wallet',
      icon: 'M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
    },
    {
      id: 'order',
      label: 'Place your first order',
      description: 'Try the full delivery flow',
      link: '/customer/dashboard/orders?action=create',
      icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01',
    },
  ];

  if (pointsEnabled) {
    steps.push({
      id: 'rewards',
      label: 'Explore rewards',
      description: 'See your points and redeem offers',
      link: '/customer/dashboard/rewards',
      icon: 'M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5.5A2.5 2.5 0 109.5 8H12zm-7 4h14M5 12a2 2 0 110-4h14a2 2 0 110 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7',
    });
  }

  steps.push({
    id: 'notifications',
    label: 'Set notification preferences',
    description: 'Choose how we keep you posted',
    link: '/customer/dashboard/notifications',
    icon: 'M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9',
  });

  return steps;
}
