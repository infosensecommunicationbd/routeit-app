import React from 'react';
import { useTranslator } from '../../../../../../services/i18n';
import type { Delivery } from '../../../../../../data/mockDashboardData';
import type { DriverPanelOrder } from '../types';

interface DeliveryNotesProps {
  delivery: Delivery;
  orderData: DriverPanelOrder | null;
  /** Chip labels already rendered elsewhere in the panel (Parcel's handling
   *  flags + reporting tags). A delivery-option flag with the same label is
   *  skipped here so "Fragile" never shows twice — the same dedupe the
   *  merchant Notes & instructions section applies against its tags. */
  skipFlagLabels?: string[];
}

/** Delivery-option toggles the driver acts on, worded exactly as the merchant
 *  Notes & instructions section words them. `notify_customer` never reaches
 *  the driver payload, so it has no entry here. */
const DELIVERY_OPTION_FLAGS: Array<{
  key: 'contactless_dropoff' | 'fragile' | 'return_if_unavailable';
  label: string;
  className: string;
}> = [
  { key: 'contactless_dropoff', label: 'Contactless dropoff', className: 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/40 dark:bg-blue-500/10 dark:text-blue-200' },
  { key: 'fragile', label: 'Fragile', className: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200' },
  { key: 'return_if_unavailable', label: 'Return if away', className: 'border-gray-200 bg-gray-100 text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200' },
];

// "Notes for driver" — the operationally-critical instructions the merchant /
// customer set for this run: the per-dropoff note (gate code, leave-at-door),
// the pickup note (loading bay, handoff, store instructions), and any
// order-level note. The dropoff + pickup notes ride on the `Delivery` object
// (mapped from the DriverOrder `stops[].notes` + `pickup_notes` in toDelivery);
// the order-level note is on the panel order. Each block is hidden when empty
// and the whole section is omitted when nothing is set, so we never render
// dead space. Long notes wrap and preserve line breaks rather than overflowing.
// Handoff-style labels for the final dropoff — the same vocabulary the
// merchant wizard + customer wizard use for `dropoff_type`.
const DROPOFF_TYPE_LABELS: Record<string, string> = {
  customer: 'Hand to customer',
  reception: 'Leave at reception',
  safe_drop: 'Safe drop',
  call_before_arrival: 'Call before arrival',
};

const DeliveryNotes: React.FC<DeliveryNotesProps> = ({ delivery, orderData, skipFlagLabels = [] }) => {
  const { t } = useTranslator();
  const dropoffNote = delivery.dropoff.notes?.trim();
  const pickupNote = delivery.pickup.notes?.trim();
  const orderNote = orderData?.notes?.trim();
  // "Driver instructions" — the wizard field written FOR the courier (the
  // merchant detail shows it under that exact heading). Leads the blocks
  // because it is the most driver-specific text on the order.
  const driverInstructions = orderData?.special_instructions?.trim();
  // Handoff chips: how the dropoff should happen + whether proof of delivery
  // is required there. 'customer' is the default handoff so it only earns a
  // chip when proof is also involved — alone it's noise.
  const dropoffType = orderData?.dropoff_type ?? null;
  const proofRequired = orderData?.proof_required === true;
  const handoffLabel = dropoffType && (dropoffType !== 'customer' || proofRequired)
    ? (DROPOFF_TYPE_LABELS[dropoffType] ? t(`driver.notes.handoff.${dropoffType}`) : null)
    : null;
  // Delivery-option toggles (contactless / fragile / return if away), minus
  // any whose label the Parcel chips already carry.
  const skip = new Set(skipFlagLabels.map((l) => l.trim().toLowerCase()));
  const options = orderData?.delivery_options ?? null;
  const optionFlags = options
    ? DELIVERY_OPTION_FLAGS.filter((f) => options[f.key] === true && !skip.has(f.label.toLowerCase()))
    : [];
  const hasHandoff = Boolean(handoffLabel) || proofRequired || optionFlags.length > 0;
  if (!dropoffNote && !pickupNote && !orderNote && !driverInstructions && !hasHandoff) return null;

  return (
    <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800">
      <div className="flex items-center gap-1.5 mb-2">
        <svg className="w-3.5 h-3.5 text-gray-500 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-300">{t('driver.notes.title')}</h4>
      </div>
      <div className="space-y-2">
        {hasHandoff && (
          <div className="flex flex-wrap gap-1.5">
            {handoffLabel && (
              <span className="inline-flex items-center text-[11px] font-medium rounded-full border border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/40 dark:bg-sky-500/10 dark:text-sky-200 px-2 py-[2px]">
                {handoffLabel}
              </span>
            )}
            {proofRequired && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium rounded-full border border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200 px-2 py-[2px]">
                <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                {t('driver.notes.podRequired')}
              </span>
            )}
            {optionFlags.map((flag) => (
              <span
                key={flag.key}
                className={`inline-flex items-center text-[11px] font-medium rounded-full border px-2 py-[2px] ${flag.className}`}
              >
                {t(`driver.notes.flag.${flag.key}`)}
              </span>
            ))}
          </div>
        )}
        {driverInstructions && (
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500 mb-1">{t('driver.notes.instructions')}</p>
            <p className="text-[12px] text-gray-800 dark:text-gray-100 leading-snug whitespace-pre-wrap rounded-lg border border-blue-100 bg-blue-50/60 px-2.5 py-2 dark:border-blue-900/40 dark:bg-blue-950/20">{driverInstructions}</p>
          </div>
        )}
        {dropoffNote && (
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500 mb-1">{t('driver.notes.dropoff')}</p>
            <p className="text-[12px] text-gray-800 dark:text-gray-100 leading-snug whitespace-pre-wrap rounded-lg border border-rose-100 bg-rose-50/60 px-2.5 py-2 dark:border-rose-900/40 dark:bg-rose-950/20">{dropoffNote}</p>
          </div>
        )}
        {pickupNote && (
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500 mb-1">{t('driver.delivery.pickup')}</p>
            <p className="text-[12px] text-gray-800 dark:text-gray-100 leading-snug whitespace-pre-wrap rounded-lg border border-emerald-100 bg-emerald-50/60 px-2.5 py-2 dark:border-emerald-900/40 dark:bg-emerald-950/20">{pickupNote}</p>
          </div>
        )}
        {orderNote && (
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500 mb-1">{t('driver.notes.orderNotes')}</p>
            <p className="text-[12px] text-gray-800 dark:text-gray-100 leading-snug whitespace-pre-wrap rounded-lg bg-gray-50 px-2.5 py-2 dark:bg-gray-800/60">{orderNote}</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default DeliveryNotes;
