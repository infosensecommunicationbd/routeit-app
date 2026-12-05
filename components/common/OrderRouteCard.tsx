import React from 'react';

export interface OrderRouteCardProps {
  /** Store pickup has no dropoff leg — there is one location (the store) and
   *  the second row names WHO collects there instead of a delivery address. */
  storePickup: boolean;
  /** Pickup identity — the same one the map's `Pickup · {brand}` caption
   *  shows, so the summary card and the pin on the same screen never
   *  disagree. Callers pass `merchantBrand.name || 'Pickup'`. */
  pickupName: string;
  pickupAddress?: string | null;
  /** Delivery leg's recipient. A blank recipient/phone on the stop means
   *  "same as the customer", so callers resolve the fallback before passing. */
  recipientName: string;
  recipientPhone?: string | null;
  dropoffAddress?: string | null;
  /** Already-resolved handoff label (Customer handoff / Safe drop / …). */
  dropoffWorkflow?: string | null;
  proofRequired?: boolean | null;
  /** Store-pickup only — who collects at the store. */
  collectorName?: string;
}

/**
 * Route summary card shared by the merchant order-detail modal and the
 * customer order-details page. Takes primitives only so neither surface's
 * order shape leaks into the other.
 */
export const OrderRouteCard: React.FC<OrderRouteCardProps> = ({
  storePickup,
  pickupName,
  pickupAddress,
  recipientName,
  recipientPhone,
  dropoffAddress,
  dropoffWorkflow,
  proofRequired,
  collectorName,
}) => {
  return (
    <div className="bg-gray-50 rounded-xl p-3">
      <p className="text-[10px] font-semibold text-gray-400 tracking-wider mb-2">{storePickup ? 'Pickup at store' : 'Route'}</p>
      <div className="space-y-2.5">
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
          <div className="min-w-0">
            <p className="text-[10px] text-emerald-600 font-semibold">{storePickup ? 'Store' : 'Pickup'}</p>
            <p className="text-[11px] font-medium text-gray-900 truncate">{pickupName}</p>
            {pickupAddress && (
              <p className="text-[10px] text-gray-500 truncate">{pickupAddress}</p>
            )}
          </div>
        </div>
        {storePickup ? (
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-blue-500 shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] text-blue-600 font-semibold">Picked up by</p>
              <p className="text-[11px] font-medium text-gray-900 truncate">{collectorName}</p>
              <p className="text-[10px] text-gray-500 truncate">Collects at the store — no delivery</p>
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-2">
            <div className="mt-1 w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] text-rose-600 font-semibold">Dropoff</p>
              <p className="text-[11px] font-medium text-gray-900 truncate">{recipientName}</p>
              <p className="text-[10px] text-gray-500 truncate">{dropoffAddress}</p>
              {recipientPhone && (
                <a href={`tel:${recipientPhone}`} className="text-[10px] text-[#2548AB] hover:underline">
                  {recipientPhone}
                </a>
              )}
              {/* Handoff instructions the merchant set on this stop — how the
                  driver should complete it, and whether proof is mandatory. */}
              <div className="mt-1 flex flex-wrap items-center gap-1">
                {dropoffWorkflow && (
                  <span className="inline-flex items-center rounded-full bg-blue-50 px-2 py-[1px] text-[10px] font-semibold text-blue-700">
                    {dropoffWorkflow}
                  </span>
                )}
                <span
                  className={`inline-flex items-center rounded-full px-2 py-[1px] text-[10px] font-semibold ${
                    proofRequired
                      ? 'bg-amber-50 text-amber-700'
                      : 'bg-gray-100 text-gray-500'
                  }`}
                >
                  {proofRequired ? 'Proof required' : 'Proof not required'}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
