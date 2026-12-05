import React from 'react';
import { InlineEditPill, type InlineEditOption } from '../../../../components/common/InlineEditPill';
import { STATUS_LABELS, STATUS_COLORS } from '../types';
import { orderStatusLabelFor } from '../../../../services/orderStatus';

/* ================================================================================
 * Shared status cells for the Print page tables (Labels + Invoices).
 *
 * The order Status pill is deliberately READ-ONLY here — order lifecycle
 * changes happen on the Orders/Deliveries surfaces, not from the print
 * station. Only the Print pill doubles as an inline dropdown (same
 * InlineEditPill chrome as the Orders/Customers lists) so the merchant can
 * flip Printed / Not printed straight from the row.
 * ================================================================================ */

/** Lifecycle statuses the Status chip can display. `draft` is rendered by the
 *  callers with their own slate chip, so it is not part of this union. */
export type LiveOrderStatus = 'pending' | 'assigned' | 'picked_up' | 'in_transit' | 'delivered' | 'failed' | 'cancelled';

const PILL_BASE = 'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold';

/** Order status chip — static display only. */
export const OrderStatusCell: React.FC<{ status: LiveOrderStatus; storePickup?: boolean }> = ({ status, storePickup = false }) => {
  const colors = STATUS_COLORS[status];
  return (
    <span className={`${PILL_BASE} ${colors.text} ${colors.bg} ${colors.border}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${colors.dot}`} />
      {storePickup ? orderStatusLabelFor(status, { storePickup: true }) : STATUS_LABELS[status]}
    </span>
  );
};

const PRINTED_STYLE = { text: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200', dot: 'bg-emerald-500', label: 'Printed' };
const NOT_PRINTED_STYLE = { text: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200', dot: 'bg-amber-500', label: 'Not printed' };

/**
 * Print status pill — Printed / Not printed. With `onSelect` it becomes a
 * two-option dropdown wired to the mark-printed / reset endpoints; without
 * one it renders the static chip (trash view).
 */
export const PrintStatusCell: React.FC<{
  printed: boolean;
  onSelect?: (printed: boolean) => void;
}> = ({ printed, onSelect }) => {
  const current = printed ? PRINTED_STYLE : NOT_PRINTED_STYLE;

  if (!onSelect) {
    return (
      <span className={`${PILL_BASE} ${current.text} ${current.bg} ${current.border}`}>
        <span className={`w-1.5 h-1.5 rounded-full ${current.dot}`} />
        {current.label}
      </span>
    );
  }

  const options: InlineEditOption[] = [
    { value: 'printed', label: PRINTED_STYLE.label, dot: PRINTED_STYLE.dot },
    { value: 'not_printed', label: NOT_PRINTED_STYLE.label, dot: NOT_PRINTED_STYLE.dot },
  ];

  return (
    <InlineEditPill
      title="Change print status"
      triggerClass={`${PILL_BASE} ${current.text} ${current.bg} ${current.border}`}
      triggerContent={
        <>
          <span className={`w-1.5 h-1.5 rounded-full ${current.dot}`} />
          {current.label}
        </>
      }
      currentValue={printed ? 'printed' : 'not_printed'}
      options={options}
      onSelect={(v) => onSelect(v === 'printed')}
    />
  );
};
