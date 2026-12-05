import type { Order as ApiOrder } from '../../../services/orders';

/**
 * Actor lines for the order detail's "Recent events" rail, built from the
 * attribution columns the backend stamps at every write site
 * (created_by_* / assigned_by_* / completed_by_* / cancelled_by + _name).
 *
 * Legacy rows that predate those columns carry nulls. For them we return ''
 * (the rail then hides the actor line) rather than guessing — the old
 * synthesizer credited the driver for every assignment and delivery and
 * "Merchant" for every creation / cancellation, which was often wrong.
 */

const ROLE_LABEL = {
  merchant: 'Merchant',
  customer: 'Customer',
  driver: 'Driver',
} as const;

function clean(name: string | null | undefined): string {
  return (name ?? '').trim();
}

/** "Merchant · Maria Garcia", or just "Merchant" when no name was captured. */
function roleWithName(role: keyof typeof ROLE_LABEL, name: string | null | undefined): string {
  const n = clean(name);
  return n ? `${ROLE_LABEL[role]} · ${n}` : ROLE_LABEL[role];
}

/** Merchant-side channel the order came in through (merchant-chosen origin). */
const ORIGIN_SUFFIX: Record<string, string> = {
  api: 'via API',
  csv: 'via CSV import',
  integration: 'via integration',
  phone: 'by phone',
};

export function createdByLabel(o: ApiOrder): string {
  const origin = o.order_origin ?? '';
  const suffix = ORIGIN_SUFFIX[origin];
  if (o.created_by_type === 'customer') return roleWithName('customer', o.created_by_name);
  if (o.created_by_type === 'merchant') {
    const base = roleWithName('merchant', o.created_by_name);
    return suffix ? `${base} ${suffix}` : base;
  }
  // Legacy fallback — no creator recorded. The origin stamp is server-set and
  // only says which side placed it, so name the side, never a person.
  if (origin === 'customer' || origin.startsWith('customer:')) return ROLE_LABEL.customer;
  if (origin === 'web' || suffix) return suffix ? `${ROLE_LABEL.merchant} ${suffix}` : ROLE_LABEL.merchant;
  return '';
}

export function assignedByLabel(o: ApiOrder): string {
  switch (o.assigned_by_type) {
    case 'merchant':
      return roleWithName('merchant', o.assigned_by_name);
    case 'auto_dispatch':
      return 'Auto-dispatch';
    case 'driver':
      return `${roleWithName('driver', o.assigned_by_name)} (accepted offer)`;
    default:
      // Legacy fallback — unknown assigner; the driver is already named in
      // the event title, so leave the actor line empty instead of guessing.
      return '';
  }
}

/** Who marked the order delivered / failed. */
export function completedByLabel(o: ApiOrder): string {
  if (o.completed_by_type === 'merchant') return roleWithName('merchant', o.completed_by_name);
  if (o.completed_by_type === 'driver') return roleWithName('driver', o.completed_by_name);
  // Legacy fallback — a merchant can mark delivered/failed from the dashboard
  // too, so the assigned driver is NOT a safe guess. Stay neutral.
  return '';
}

export function cancelledByLabel(o: ApiOrder): string {
  const by = o.cancelled_by;
  if (by === 'merchant' || by === 'customer' || by === 'driver') {
    return roleWithName(by, o.cancelled_by_name);
  }
  // Legacy fallback — `cancelled_by` missing; don't assume the merchant.
  return '';
}
