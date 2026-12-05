import React from 'react';

/** Boolean toggles captured at order creation (contactless / fragile /
 *  notify / return). Structurally identical on the merchant `DummyOrder`
 *  and the customer `delivery_options` payload, so it is declared here as
 *  a primitive shape rather than importing either surface's order type. */
export interface OrderNotesDeliveryOptions {
  fragile?: boolean | null;
  contactless_dropoff?: boolean | null;
  notify_customer?: boolean | null;
  return_if_unavailable?: boolean | null;
}

export interface OrderNotesSectionProps {
  /** Dispatcher-facing free text on the order. */
  notes?: string | null;
  /** Driver-facing instructions captured by the order wizard. */
  driverInstructions?: string | null;
  /** Ops-only routing notes. Only rendered when `showDispatchNotes` is on. */
  dispatchNotes?: string | null;
  /** Already-resolved single-stop "Notes for driver". Callers decide whether a
   *  multi-stop order surfaces its notes here or in the stops list. */
  dropoffNote?: string | null;
  /** Pickup guidance for the driver. */
  pickupNote?: string | null;
  /** Tag labels already rendered above this section — matching flags are
   *  skipped so nothing shows twice. */
  tags?: string[] | null;
  deliveryOptions?: OrderNotesDeliveryOptions | null;
  /** Ops-only notes are merchant-scoped; off unless the caller opts in. */
  showDispatchNotes?: boolean;
  /** The "Notify customer" flag is merchant-internal; off unless opted in. */
  showNotifyCustomerFlag?: boolean;
}

/**
 * Notes + dispatch surface for an order detail page. Renders the distinct
 * note fields the order carries — driver instructions, ops-only dispatch
 * notes, pickup guidance, and the checkout option flags — each in its own
 * labeled block. Read-only; edits happen in the full edit wizard. Hidden
 * when nothing is set.
 */
export const OrderNotesSection: React.FC<OrderNotesSectionProps> = ({
  notes,
  driverInstructions,
  dispatchNotes,
  dropoffNote,
  pickupNote,
  tags,
  deliveryOptions,
  showDispatchNotes = false,
  showNotifyCustomerFlag = false,
}) => {
  const opts = deliveryOptions;
  // These flags are derived from the same tags/handling the Tag chips above
  // already render, so skip any whose label is already a tag — otherwise
  // e.g. "Notify customer" shows once as a tag and again here.
  const tagSet = new Set((tags ?? []).map((t) => t.trim().toLowerCase()));
  const flags = ([
    opts?.contactless_dropoff && { label: 'Contactless dropoff', cls: 'bg-blue-50 text-blue-700' },
    opts?.fragile && { label: 'Fragile', cls: 'bg-amber-50 text-amber-700' },
    showNotifyCustomerFlag && opts?.notify_customer && { label: 'Notify customer', cls: 'bg-emerald-50 text-emerald-700' },
    opts?.return_if_unavailable && { label: 'Return if away', cls: 'bg-gray-100 text-gray-700' },
  ].filter(Boolean) as Array<{ label: string; cls: string }>)
    .filter((f) => !tagSet.has(f.label.toLowerCase()));

  const hasNotes = !!notes;
  const hasSpecial = !!driverInstructions?.trim();
  const hasDispatch = showDispatchNotes && !!dispatchNotes?.trim();
  const hasPickup = !!pickupNote?.trim();
  const singleStopNote = dropoffNote?.trim() || undefined;
  const hasDropoff = !!singleStopNote;
  const hasFlags = flags.length > 0;

  if (!hasNotes && !hasSpecial && !hasDispatch && !hasPickup && !hasDropoff && !hasFlags) {
    return null;
  }

  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
        <h4 className="text-[13px] font-semibold text-gray-900">Notes &amp; instructions</h4>
      </div>

      {hasFlags && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {flags.map((f) => (
            <span key={f.label} className={`inline-flex items-center rounded-full px-2 py-[2px] text-[10px] font-semibold ${f.cls}`}>
              {f.label}
            </span>
          ))}
        </div>
      )}

      <div className="space-y-2">
        {hasNotes && (
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-1">Notes</p>
            <p className="text-[12px] text-gray-600 bg-gray-50 rounded-lg p-3 whitespace-pre-wrap">{notes}</p>
          </div>
        )}
        {hasSpecial && (
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-1">Driver instructions</p>
            <p className="text-[12px] text-gray-700 bg-blue-50/40 border border-blue-100 rounded-lg p-3 whitespace-pre-wrap">{driverInstructions}</p>
          </div>
        )}
        {hasDispatch && (
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-1">Dispatch notes <span className="ml-1 text-[9px] text-gray-400 normal-case">(ops only)</span></p>
            <p className="text-[12px] text-gray-700 bg-gray-50 rounded-lg p-3 whitespace-pre-wrap">{dispatchNotes}</p>
          </div>
        )}
        {hasPickup && (
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-1">Pickup notes for driver</p>
            <p className="text-[12px] text-gray-700 bg-emerald-50/40 border border-emerald-100 rounded-lg p-3 whitespace-pre-wrap">{pickupNote}</p>
          </div>
        )}
        {hasDropoff && (
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 mb-1">Drop off notes for driver</p>
            <p className="text-[12px] text-gray-700 bg-rose-50/40 border border-rose-100 rounded-lg p-3 whitespace-pre-wrap">{singleStopNote}</p>
          </div>
        )}
      </div>
    </div>
  );
};
