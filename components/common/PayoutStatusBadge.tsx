import React from 'react';
import type { MerchantPayoutStatus } from '../../services/driverPayouts';

/* ----------------------------------------------------------------- */
/*  Payout status badge — single source of truth.                     */
/*  Shared by the merchant Driver payouts table/filters, the admin    */
/*  payouts console, and the driver Earnings surface so a status      */
/*  always renders with the same colour everywhere.                   */
/* ----------------------------------------------------------------- */

export const PAYOUT_STATUS_STYLES: Record<MerchantPayoutStatus, { text: string; bg: string; border: string; dot: string }> = {
  Paid:       { text: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200', dot: 'bg-emerald-500' },
  Pending:    { text: 'text-amber-700',   bg: 'bg-amber-50',   border: 'border-amber-200',   dot: 'bg-amber-500' },
  Processing: { text: 'text-blue-700',    bg: 'bg-blue-50',    border: 'border-blue-200',    dot: 'bg-blue-500' },
  Rejected:   { text: 'text-rose-700',    bg: 'bg-rose-50',    border: 'border-rose-200',    dot: 'bg-rose-500' },
  Cancelled:  { text: 'text-gray-600',    bg: 'bg-gray-50',    border: 'border-gray-200',    dot: 'bg-gray-400' },
};

export const PayoutStatusBadge: React.FC<{ status: MerchantPayoutStatus }> = ({ status }) => {
  const c = PAYOUT_STATUS_STYLES[status] ?? PAYOUT_STATUS_STYLES.Pending;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-[3px] text-[11px] font-semibold ${c.text} ${c.bg} ${c.border}`}>
      <span className={`h-[6px] w-[6px] rounded-full ${c.dot}`} />
      {status}
    </span>
  );
};
