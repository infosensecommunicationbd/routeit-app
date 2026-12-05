import React, { useState } from 'react';
import type { DummyOrder, OrderStatus } from '../../../types';
import { formatDate } from '../../../constants';
import { StatusStepper } from '../../../components/StatusBadge';
import { TrackingLinkSection, SLAIndicator } from '../../../components/DeliveryInfo';
import { LifecyclePanel } from '../../../components/LifecyclePanel';
import AssignDriverButton from '../../../../../../components/common/AssignDriverButton';
import MarkDeliveredModal from '../../../../../../components/common/MarkDeliveredModal';
import { isStorePickupOrder } from '../../../fulfillment';

interface RightRailProps {
  order: DummyOrder;
  /** Omitted when the role cannot dispatch — the status actions are hidden. */
  onStatusUpdate?: (orderId: string, status: OrderStatus) => void;
  onAssignDriver?: (order: DummyOrder) => void;
  onFailOrder?: (order: DummyOrder) => void;
  /** Publish this draft (drafts only). */
  onPublish?: () => void;
}

export const RightRail: React.FC<RightRailProps> = ({
  order,
  onStatusUpdate,
  onAssignDriver,
  onFailOrder,
  onPublish,
}) => {
  // Store pickup: no driver, no delivery SLA. The lifecycle is Preparing →
  // Ready for pickup → Picked up, advanced by the merchant at the counter.
  const storePickup = isStorePickupOrder(order);
  // A cancelled order already announces itself twice on the left — the header
  // status pill and the big "Order cancelled" banner (which carries the reason
  // + time). So we suppress the two RIGHT-RAIL restatements of the same fact:
  // the Status & SLA stepper (it only collapses to "Order cancelled" with no
  // valid advance action) and the Time-tracking lifecycle panel. Keeps the
  // cancelled state to 2 surfaces instead of 4. The phase timestamps still
  // appear in "Recent events" below and the Order-information cards.
  const isCancelled = order.status === 'cancelled';
  // A draft is not a live order: it has no lifecycle, no SLA and no driver.
  // Rendering the normal stepper made a draft read as "created + awaiting
  // driver" — instead the rail shows a single draft card with the publish
  // action, and the stepper / SLA / time-tracking / tracking-link sections
  // are suppressed until the order is published.
  const isDraft = order.status === 'draft';
  // "Mark delivered" here used to flip the status with no proof step, while the
  // same action on the deliveries board and in both driver views asked for a
  // photo — so whether a delivery had proof depended on which screen the
  // dispatcher happened to use. Same modal, same step, both surfaces.
  // Store pickup completes into the same `delivered` status, so it goes through
  // the same step — worded as a collection, because that is what happened.
  const [podOpen, setPodOpen] = useState(false);
  // Mock/local-only rows have no numeric backend id; the modal then skips the
  // upload and just confirms, matching the deliveries board.
  const apiOrderId = Number(order.id);
  return (
    <aside className="hidden min-h-0 xl:flex flex-col border-l border-gray-100 bg-gradient-to-b from-slate-50 via-white to-white overflow-hidden">
      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
        {(
          <>
            {isDraft ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 shadow-sm">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center shrink-0">
                    <svg className="w-4 h-4 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z" /></svg>
                  </div>
                  <div className="flex-1">
                    <p className="text-[13px] font-semibold text-amber-800">Draft — not published yet</p>
                    <p className="mt-1 text-[11px] text-amber-700">
                      This order isn't live: no driver can be assigned, stock isn't reserved and the customer can't see it. Publish it to start the delivery lifecycle.
                    </p>
                    {onPublish && (
                      <button
                        onClick={onPublish}
                        className="mt-3 w-full rounded-lg bg-[#2548AB] px-3 py-2 text-[12px] font-semibold text-white shadow-sm transition-all hover:bg-[#1e3d8f]"
                      >
                        Publish order
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ) : isCancelled ? null : order.status === 'failed' ? (
              <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-4 shadow-sm">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-rose-100 flex items-center justify-center shrink-0">
                    <svg className="w-4 h-4 text-rose-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
                  </div>
                  <div className="flex-1">
                    <p className="text-[13px] font-semibold text-rose-800">Delivery failed &middot; Attempt #{order.attemptCount}</p>
                    {order.failureReason && <p className="text-[12px] text-rose-600 mt-1">{order.failureReason}</p>}
                    {order.failureNotes && <p className="text-[11px] text-rose-500 mt-1 italic">{order.failureNotes}</p>}
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-[13px] font-semibold text-gray-900">Status & SLA</h3>
                    <p className="mt-1 text-[11px] text-gray-500">Track the lifecycle here without repeating the summary cards on the left.</p>
                  </div>
                </div>
                <div className="mt-3">
                  <StatusStepper current={order.status} storePickup={storePickup} />
                </div>
                {/* Delivery SLA has no meaning when the customer collects. */}
                {!storePickup && (
                  <div className="mt-3">
                    <SLAIndicator order={order} />
                  </div>
                )}
                {/* Primary status-advance action lives with the lifecycle
                    stepper. Utility actions (invoice / label / duplicate) are
                    in the header toolbar — not repeated here. Store pickup
                    walks Preparing → Ready for pickup → Picked up with no
                    driver involved; delivery orders keep the courier flow. */}
                {!onStatusUpdate ? null : storePickup ? (
                  <>
                    {(order.status === 'pending' || order.status === 'assigned') && (
                      <button onClick={() => onStatusUpdate?.(order.id, 'picked_up')} className="mt-3 w-full rounded-lg bg-[#2548AB] px-3 py-2 text-[12px] font-semibold text-white shadow-sm transition-all hover:bg-[#1e3d8f]">
                        Mark ready for pickup
                      </button>
                    )}
                    {(order.status === 'picked_up' || order.status === 'in_transit') && (
                      <button onClick={() => setPodOpen(true)} className="mt-3 w-full rounded-lg bg-emerald-600 px-3 py-2 text-[12px] font-semibold text-white shadow-sm transition-all hover:bg-emerald-700">
                        Mark picked up
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    {order.status === 'pending' && onAssignDriver && (
                      <AssignDriverButton variant="panel" onClick={() => onAssignDriver(order)} className="mt-3 shadow-sm" />
                    )}
                    {order.status === 'assigned' && (
                      <button onClick={() => onStatusUpdate?.(order.id, 'picked_up')} className="mt-3 w-full rounded-lg bg-[#2548AB] px-3 py-2 text-[12px] font-semibold text-white shadow-sm transition-all hover:bg-[#1e3d8f]">
                        Mark picked up
                      </button>
                    )}
                    {order.status === 'picked_up' && (
                      <button onClick={() => onStatusUpdate?.(order.id, 'in_transit')} className="mt-3 w-full rounded-lg bg-[#2548AB] px-3 py-2 text-[12px] font-semibold text-white shadow-sm transition-all hover:bg-[#1e3d8f]">
                        Mark on the way
                      </button>
                    )}
                    {order.status === 'in_transit' && (
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <button onClick={() => setPodOpen(true)} className="rounded-lg bg-emerald-600 px-3 py-2 text-[12px] font-semibold text-white shadow-sm transition-all hover:bg-emerald-700">
                          Mark delivered
                        </button>
                        <button onClick={() => onFailOrder?.(order)} className="rounded-lg bg-rose-600 px-3 py-2 text-[12px] font-semibold text-white shadow-sm transition-all hover:bg-rose-700">
                          Mark failed
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* A draft has no live tracking page or lifecycle to link to. */}
            {!isDraft && (
              <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
                <TrackingLinkSection url={order.trackingUrl} customerEmail={order.customer.email} customerName={order.customer.name} orderNumber={order.orderNumber} compact />
              </div>
            )}

            {!isCancelled && !isDraft && <LifecyclePanel order={order} />}

            <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <h4 className="text-[13px] font-semibold text-gray-900">Recent events</h4>
                <span className="text-[10px] text-gray-400">{order.timeline.length} events</span>
              </div>
              <div className="mt-3 space-y-2">
                {[...order.timeline].sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime()).slice(0, 4).map((event) => (
                  <div key={event.id} className="rounded-xl bg-gray-50 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-semibold text-gray-900">{event.action}</p>
                      <span className="text-[10px] text-gray-400">{formatDate(event.timestamp)}</span>
                    </div>
                    {/* Empty actor = not recorded (legacy order) — hide rather than guess. */}
                    {event.actor && <p className="mt-0.5 text-[10px] text-gray-500">{event.actor}</p>}
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>

      {podOpen && (
        <MarkDeliveredModal
          orderLabel={order.orderNumber.startsWith('#') ? order.orderNumber : `#${order.orderNumber}`}
          orderId={Number.isFinite(apiOrderId) && apiOrderId > 0 ? apiOrderId : null}
          proofRequired={(order.stops ?? []).some((s) => s.proofRequired)}
          onConfirmed={() => {
            setPodOpen(false);
            onStatusUpdate?.(order.id, 'delivered');
          }}
          onClose={() => setPodOpen(false)}
          completion={storePickup ? 'collection' : 'delivery'}
        />
      )}
    </aside>
  );
};
