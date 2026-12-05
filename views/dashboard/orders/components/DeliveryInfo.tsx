import React from 'react';
import type { ProofOfDelivery, DummyOrder } from '../types';
import { formatDate, formatTimeWindow } from '../constants';
import { ProofOfDeliverySection } from '../../../../components/common/ProofOfDeliverySection';
import { DeliveryEtaIndicator } from '../../../../components/common/DeliveryEtaIndicator';
import { TrackingLinkSection as SharedTrackingLinkSection } from '../../../../components/common/TrackingLinkSection';

/**
 * Server-side proof-of-delivery panel — renders the real photo + ISO
 * timestamps that come back from the driver-app POD endpoint, distinct
 * from the legacy mock `PODSection` below which expected the structured
 * `ProofOfDelivery` shape (photos array + signature SVG). Used by
 * OrderDetailModal so the merchant can see what was actually captured
 * once the driver finishes the run.
 *
 * The panel itself now lives in `components/common/ProofOfDeliverySection`
 * so the customer order detail renders the identical card; this is a thin
 * merchant adapter kept in place for existing importers. Merchant output is
 * unchanged — it takes the default `openMode="newtab"`.
 */
export const ServerPODSection: React.FC<{
  photoUrl: string;
  deliveredAtIso?: string | null;
  completedAtIso?: string | null;
}> = ({ photoUrl, deliveredAtIso, completedAtIso }) => (
  <ProofOfDeliverySection
    photoUrl={photoUrl}
    deliveredAtIso={deliveredAtIso}
    completedAtIso={completedAtIso}
  />
);

export const PODSection: React.FC<{ pod: ProofOfDelivery }> = ({ pod }) => {
  const locMatch = pod.locationMatch;
  const locVerified = locMatch === 'within_range';
  const locWarning = locMatch === 'outside_range_warning';
  const locException = locMatch === 'outside_range_exception';

  return (
    <div>
      <h4 className="text-[13px] font-semibold text-gray-900 mb-3">Proof of delivery</h4>
      <div className="bg-emerald-50/50 rounded-xl border border-emerald-200/60 p-4 space-y-4">
        {/* Location verification badge */}
        {locMatch && (
          <div className={`rounded-lg border p-3 flex items-center gap-2.5 ${
            locVerified ? 'border-emerald-200 bg-emerald-50' :
            locWarning ? 'border-amber-200 bg-amber-50' :
            locException ? 'border-rose-200 bg-rose-50' :
            'border-gray-200 bg-gray-50'
          }`}>
            <svg className={`w-4 h-4 flex-shrink-0 ${
              locVerified ? 'text-emerald-600' : locWarning ? 'text-amber-600' : locException ? 'text-rose-600' : 'text-gray-400'
            }`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
            <div className="flex-1 min-w-0">
              <p className={`text-[11px] font-bold ${
                locVerified ? 'text-emerald-800' : locWarning ? 'text-amber-800' : locException ? 'text-rose-800' : 'text-gray-700'
              }`}>
                {locVerified ? `Location verified - ${pod.distanceFromDropoff ?? 0}m from address` :
                 locWarning ? `Delivered ${pod.distanceFromDropoff ?? 0}m from address - review recommended` :
                 locException ? `Delivered ${pod.distanceFromDropoff ?? 0}m from address - flagged` :
                 'Location not captured'}
              </p>
              {pod.driverName && <p className="text-[10px] text-gray-500 mt-0.5">Scanned by {pod.driverName}</p>}
            </div>
          </div>
        )}

        <div>
          <p className="text-[11px] font-medium text-gray-500 tracking-wider mb-2">Delivery photos</p>
          <div className="flex gap-2">
            {pod.photos.map((_, idx) => (
              <div key={idx} className="w-20 h-20 rounded-lg bg-gray-200 border border-gray-300 flex items-center justify-center overflow-hidden">
                <div className="text-center">
                  <svg className="w-6 h-6 text-gray-400 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                  <span className="text-[8px] text-gray-400 mt-1 block">Photo {idx + 1}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div>
          <p className="text-[11px] font-medium text-gray-500 tracking-wider mb-2">Recipient signature</p>
          <div className="bg-white rounded-lg border border-gray-200 p-3 inline-block">
            <div className="w-40 h-14 flex items-center justify-center">
              <svg width="160" height="50" viewBox="0 0 200 80" className="text-gray-700">
                <path d="M10 40 Q 30 10 50 40 T 90 40 T 130 40 T 170 40" stroke="currentColor" fill="none" strokeWidth="2"/>
              </svg>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-[11px] font-medium text-gray-500">Received by</p>
            <p className="text-[12px] font-medium text-gray-900 mt-0.5">{pod.recipientName}</p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-gray-500">Delivered at</p>
            <p className="text-[12px] font-medium text-gray-900 mt-0.5">{formatDate(pod.deliveredAt)}</p>
          </div>
          {pod.driverName && (
            <div>
              <p className="text-[11px] font-medium text-gray-500">Driver</p>
              <p className="text-[12px] font-medium text-gray-900 mt-0.5">{pod.driverName}</p>
            </div>
          )}
          {pod.distanceFromDropoff != null && (
            <div>
              <p className="text-[11px] font-medium text-gray-500">Distance from dropoff</p>
              <p className="text-[12px] font-medium text-gray-900 mt-0.5">{pod.distanceFromDropoff}m</p>
            </div>
          )}
        </div>
        {pod.notes && (
          <div>
            <p className="text-[11px] font-medium text-gray-500">Driver notes</p>
            <p className="text-[11px] text-gray-600 mt-0.5">{pod.notes}</p>
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * Merchant adapter over the shared `components/common/TrackingLinkSection`.
 * Kept at this path so `RightRail` (and any future merchant caller) compiles
 * untouched. `showSendToCustomer` is opted into here — the shared component
 * defaults it off so the customer surface can never mail itself a link.
 */
export const TrackingLinkSection: React.FC<{
  url: string;
  customerEmail?: string;
  customerName?: string;
  orderNumber?: string;
  compact?: boolean;
}> = ({ url, customerEmail, customerName, orderNumber, compact = false }) => (
  <SharedTrackingLinkSection
    url={url}
    showSendToCustomer
    customerEmail={customerEmail}
    customerName={customerName}
    orderNumber={orderNumber}
    compact={compact}
  />
);

/**
 * Merchant adapter over the shared `components/common/DeliveryEtaIndicator`.
 * Keeps the `DummyOrder` signature its callers already pass and forwards the
 * (always-null on API-sourced orders, non-null on seed data) delivery window
 * so the "Window: …" line renders exactly as before.
 */
export const SLAIndicator: React.FC<{ order: DummyOrder }> = ({ order }) => (
  <DeliveryEtaIndicator
    estimatedDelivery={order.estimatedDelivery}
    status={order.status}
    breached={order.slaBreached}
    windowLabel={order.deliveryWindow ? formatTimeWindow(order.deliveryWindow) : null}
    // A scheduled order's instant is the merchant-chosen delivery time, not a
    // computed ETA — presenting it as "Estimated delivery / On track" made the
    // scheduled slot read like a live SLA. Same strip, scheduled vocabulary.
    labels={order.scheduledDate ? {
      heading: 'Scheduled delivery',
      onTrack: 'Scheduled',
      atRisk: 'Due soon',
      breached: 'Overdue',
    } : undefined}
  />
);
