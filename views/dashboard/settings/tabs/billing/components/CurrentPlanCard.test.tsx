import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CurrentPlanCard } from './CurrentPlanCard';
import type { Subscription } from '../../../../../../services/platformBilling';

// The price/date formatters are not what is under test here; the card's own
// rows are. Stand-ins keep this test on the component's logic alone.
vi.mock('../helpers', () => ({
  describePrice: (cents: number) => ({ amount: `$${(cents / 100).toFixed(2)}`, per: 'per month' }),
  formatDate: (iso: string | null | undefined) => (iso ? 'Dec 1, 2026' : '—'),
}));

const baseSubscription: Subscription = {
  id: 1,
  tenant_id: '01TESTTENANT',
  status: 'active',
  status_label: 'Active',
  grants_access: true,
  access_level: 'full',
  access_message: null,
  plan: { id: 2, key: 'growth', name: 'Growth', price_cents: 21900, currency: 'USD', interval: 'month' },
  effective_price_cents: 21900,
  price_cents_override: null,
  currency: 'USD',
  mrr_cents: 21900,
  seats: null,
  collection_method: 'stripe',
  trial_ends_at: null,
  trial_days_remaining: null,
  current_period_start: '2026-11-01T00:00:00.000Z',
  current_period_end: '2026-12-01T00:00:00.000Z',
  cancel_at: null,
  canceled_at: null,
  notes: null,
  is_stripe_billed: true,
  is_cancel_scheduled: false,
  stripe_status: 'active',
  stripe_synced_at: null,
  restricted_since: null,
  bonus_days_granted: 0,
  offers: [],
};

describe('CurrentPlanCard seats row', () => {
  it('shows Unlimited when the plan seat limit is null', () => {
    render(<CurrentPlanCard subscription={baseSubscription} />);
    expect(screen.getByText('Seats')).toBeInTheDocument();
    expect(screen.getByText('Unlimited')).toBeInTheDocument();
  });

  it('shows the numeric limit when a plan carries one', () => {
    render(<CurrentPlanCard subscription={{ ...baseSubscription, seats: 5 }} />);
    expect(screen.getByText('5')).toBeInTheDocument();
    expect(screen.queryByText('Unlimited')).not.toBeInTheDocument();
  });
});
