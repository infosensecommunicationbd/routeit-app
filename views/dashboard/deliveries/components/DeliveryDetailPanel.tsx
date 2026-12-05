import React from 'react';
import { useNavigate } from 'react-router-dom';
import type { Delivery } from '../../../../data/mockDashboardData';
import ProfileAvatar from '../../../../components/common/ProfileAvatar';
import DriverRating from '../../../../components/common/DriverRating';
import ContactLine from '../../../../components/common/ContactLine';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import { resolveDeliveryOrderId, formatScheduledLabel, getStatusBadge, getStatusDot } from '../main/helpers';
import type { BoardDelivery, DeliveryCustomerKey } from '../main/types';
import { ORDER_STATUS_LABELS, orderStatusLabel } from '../../../../services/orderStatus';
import { canDo } from '../../layout/permissions';
import { formatRouteDistance, formatRouteDuration } from '../../../../utils/formatRouteSummary';

interface DeliveryDetailPanelProps {
  delivery: Delivery;
  /** Live customer contact (name / phone / email) threaded from the page,
   *  keyed by Delivery.id. Replaces the old mock getOrderById lookup so the
   *  contact block renders for real API deliveries. */
  customerContact?: DeliveryCustomerKey | null;
  onClose: () => void;
  onStatusChange: (delivery: Delivery, newStatus: Delivery['status']) => void;
  onReassign: (delivery: Delivery) => void;
  formatTime: (date: Date) => string;
  inline?: boolean;
}

const STATUS_ORDER: Delivery['status'][] = ['pending', 'assigned', 'picked_up', 'in_transit', 'delivered'];

// Labels from the shared vocabulary so the merchant deliveries panel reads the
// same word for a status as the customer, driver, and public tracker.
const STATUS_LABELS: Record<string, string> = {
  pending: ORDER_STATUS_LABELS.pending,
  assigned: ORDER_STATUS_LABELS.assigned,
  picked_up: ORDER_STATUS_LABELS.picked_up,
  in_transit: ORDER_STATUS_LABELS.in_transit,
  delivered: ORDER_STATUS_LABELS.delivered,
  failed: ORDER_STATUS_LABELS.failed,
};

const DeliveryDetailPanel: React.FC<DeliveryDetailPanelProps> = ({
  delivery,
  customerContact,
  onClose,
  onStatusChange,
  onReassign,
  formatTime,
  inline = false,
}) => {
  const navigate = useNavigate();
  // Assigning and status changes both go through the order status endpoint;
  // a role without dispatch rights sees neither.
  const canDispatch = canDo('assignDelivery');
  const [copied, setCopied] = React.useState(false);
  // "Mark failed" is terminal, so it waits for confirmation in the shared
  // ConfirmDialog. The other quick actions advance the normal lifecycle and
  // stay one-click.
  const [confirmFail, setConfirmFail] = React.useState(false);
  const isFailed = delivery.status === 'failed';
  const isDone = delivery.status === 'delivered';
  const approximate = (delivery as BoardDelivery).distanceApproximate;

  // Copy the tracking link with the same try/catch + textarea fallback the
  // shared TrackingHeader uses, so a clipboard rejection (insecure context /
  // denied permission) never throws an unhandled promise.
  const handleCopyTrackingLink = async () => {
    const url = delivery.trackingUrl;
    if (!url) return;
    try {
      await navigator.clipboard?.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); setCopied(true); window.setTimeout(() => setCopied(false), 1500); } catch { /* swallow */ }
      document.body.removeChild(ta);
    }
  };
  const currentStepIndex = isFailed ? -1 : STATUS_ORDER.indexOf(delivery.status);
  // Live customer contact threaded from the page. The old mock getOrderById /
  // getDriverById lookups never matched real API ids, so the contact block and
  // "Open order to edit" link never rendered in production.
  const customer = customerContact ?? null;
  // Real backend order id for the "Open order to edit" deep-link.
  const orderId = resolveDeliveryOrderId(delivery);

  return (
    <div className={inline
      ? 'w-full bg-white dark:bg-gray-900/95 overflow-hidden'
      : 'absolute top-3 right-3 w-80 bg-white dark:bg-gray-900/95 backdrop-blur-md rounded-xl shadow-2xl border border-gray-200 dark:border-gray-700/50 overflow-hidden z-10 animate-slide-in'
    }>
      {!inline && (
        <div className="px-4 pt-3.5 pb-3 border-b border-gray-100 dark:border-gray-800">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-bold text-gray-900 dark:text-white">{delivery.orderId.startsWith('#') ? delivery.orderId : `#${delivery.orderId}`}</span>
              {/* Badge colour + label come from the canonical status palette
                  (via main/helpers), the same source DeliveryCard uses, so the
                  panel never diverges on pending (orange, not gray/amber). */}
              <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${getStatusBadge(delivery.status)}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${getStatusDot(delivery.status)}`} />
                {orderStatusLabel(delivery.status)}
              </span>
            </div>
            <button
              onClick={onClose}
              className="w-6 h-6 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center justify-center text-gray-400 hover:text-gray-600 dark:hover:text-white transition-colors"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {delivery.driver ? (
            <div className="flex items-center gap-2.5">
              <ProfileAvatar name={delivery.driver.name} avatar={delivery.driver.avatar} size="sm" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-[13px] font-semibold text-gray-900 dark:text-white" data-no-sentence-case="true">{delivery.driver.name}</p>
                  {delivery.driver.rating != null && delivery.driver.rating > 0 && <DriverRating rating={delivery.driver.rating} className="shrink-0" />}
                </div>
                <p className="text-[11px] text-gray-500 dark:text-gray-400">
                  {delivery.driver.vehicle}
                </p>
              </div>
              {delivery.distance > 0 && (
                <div className="text-right">
                  <p className="text-[13px] font-bold text-gray-900 dark:text-white">{formatRouteDistance(delivery.distance, approximate)}</p>
                  {delivery.duration > 0 && (
                    <p className="text-[11px] text-gray-400">~{formatRouteDuration(delivery.duration)}</p>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between text-[12px] text-gray-500 italic">
              <span>No driver assigned yet</span>
              {delivery.distance > 0 && (
                <span className="text-gray-400 not-italic font-medium">{formatRouteDistance(delivery.distance, approximate)}</span>
              )}
            </div>
          )}
        </div>
      )}

      {/* Route */}
      <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800">
        <div className="flex gap-3">
          <div className="flex flex-col items-center pt-1">
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-emerald-100" />
            <div className="w-px flex-1 bg-gray-200 dark:bg-gray-700 my-1" />
            <div className={`w-2.5 h-2.5 rounded-full ring-2 ${isDone ? 'bg-emerald-500 ring-emerald-100' : 'bg-rose-500 ring-rose-100'}`} />
          </div>
          <div className="flex-1 space-y-3">
            <div>
              <p className="text-[12px] font-semibold text-gray-800 dark:text-white leading-tight">{delivery.pickup.address}</p>
              <p className="text-[11px] text-gray-400 mt-0.5">{formatTime(delivery.pickup.time)}</p>
            </div>
            <div>
              <p className="text-[12px] font-semibold text-gray-800 dark:text-white leading-tight">{delivery.dropoff.address}</p>
              {/* Real times only: delivered timestamp, live route ETA, or the
                  scheduled slot — never the old fabricated arrival time. */}
              {isDone ? (
                <p className="text-[11px] text-gray-400 mt-0.5">Delivered at {formatTime(delivery.dropoff.estimatedTime)}</p>
              ) : delivery.scheduledAt ? (
                <p className="text-[11px] text-gray-400 mt-0.5">{formatScheduledLabel(delivery.scheduledAt)}</p>
              ) : delivery.duration > 0 ? (
                <p className="text-[11px] text-gray-400 mt-0.5">ETA {formatTime(delivery.dropoff.estimatedTime)} · {formatRouteDuration(delivery.duration)}</p>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {/* Contact info — the customer only. The driver (with its phone/email)
          is shown once, in the top driver summary on the delivery card, so it
          is not repeated here. */}
      {customer && (
        <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <ProfileAvatar name={customer.name} avatar={customer.avatar ?? undefined} size="xs" />
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-semibold text-gray-700 dark:text-gray-200 truncate">{customer.name}</p>
                <p className="text-[10px] text-gray-400">Customer</p>
              </div>
            </div>
            <div className="ml-7 space-y-1">
              {customer.phone && <ContactLine kind="phone" value={customer.phone} />}
              {customer.email && <ContactLine kind="email" value={customer.email} />}
            </div>
          </div>
        </div>
      )}

      {/* Status progress */}
      <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800">
        {isFailed ? (
          <div className="flex items-center gap-2 px-3 py-2 bg-rose-50 dark:bg-rose-500/10 rounded-lg">
            <div className="w-2 h-2 rounded-full bg-rose-500" />
            <span className="text-[12px] font-semibold text-rose-700 dark:text-rose-400">Delivery failed</span>
          </div>
        ) : (
          <div className="flex items-center gap-1">
            {STATUS_ORDER.map((step, i) => {
              const isCompleted = i < currentStepIndex;
              const isCurrent = i === currentStepIndex;
              return (
                <div key={step} className="flex-1 flex flex-col items-center gap-1.5">
                  <div className={`h-1.5 w-full rounded-full transition-all ${
                    isCompleted ? 'bg-[#2548AB]' :
                    isCurrent ? 'bg-[#2548AB] ring-2 ring-[#2548AB]/20' :
                    'bg-gray-100 dark:bg-gray-700'
                  }`} />
                  <span className={`text-[10px] font-medium ${
                    isCompleted || isCurrent ? 'text-[#2548AB] dark:text-blue-400' : 'text-gray-400 dark:text-gray-500'
                  }`}>
                    {STATUS_LABELS[step]}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="px-4 py-3">
        {canDispatch && !isDone && !isFailed && (
          <div className="flex gap-2 mb-3">
            {delivery.status === 'pending' && (
              <button
                onClick={() => onReassign(delivery)}
                className="flex-1 py-2 text-[12px] font-semibold rounded-lg bg-[#2548AB] text-white hover:bg-[#1e3d8f] transition-colors"
              >
                Assign driver
              </button>
            )}
            {delivery.status === 'assigned' && (
              <button
                onClick={() => onStatusChange(delivery, 'picked_up')}
                className="flex-1 py-2 text-[12px] font-semibold rounded-lg bg-[#2548AB] text-white hover:bg-[#1e3d8f] transition-colors"
              >
                Mark picked up
              </button>
            )}
            {delivery.status === 'picked_up' && (
              <button
                onClick={() => onStatusChange(delivery, 'in_transit')}
                className="flex-1 py-2 text-[12px] font-semibold rounded-lg bg-[#2548AB] text-white hover:bg-[#1e3d8f] transition-colors"
              >
                Mark on the way
              </button>
            )}
            {delivery.status === 'in_transit' && (
              <button
                onClick={() => onStatusChange(delivery, 'delivered')}
                className="flex-1 py-2 text-[12px] font-semibold rounded-lg bg-[#2548AB] text-white hover:bg-[#1e3d8f] transition-colors"
              >
                Mark delivered
              </button>
            )}
            <button
              onClick={() => setConfirmFail(true)}
              className="py-2 px-3 text-[12px] font-semibold rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 transition-colors"
            >
              Mark failed
            </button>
          </div>
        )}

        <div className="flex items-center gap-3 flex-wrap">
          <button
            onClick={handleCopyTrackingLink}
            className="flex items-center gap-1.5 text-[11px] text-gray-500 font-medium hover:text-blue-600 transition-colors"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
            </svg>
            {copied ? 'Copied' : 'Copy tracking link'}
          </button>
          {orderId != null && (
            <button
              onClick={() => navigate(`/dashboard/orders?focus=${orderId}`)}
              className="flex items-center gap-1.5 text-[11px] text-gray-500 font-medium hover:text-[#2548AB] transition-colors"
              title="Open this order on the Orders page"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 9l4 4m0 0l-4 4m4-4H9" />
              </svg>
              Open order
            </button>
          )}
          {canDispatch && !isDone && !isFailed && (
            <button
              onClick={() => onReassign(delivery)}
              className="flex items-center gap-1.5 text-[11px] text-gray-500 font-medium hover:text-emerald-600 transition-colors"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 11l2 2-2 2" />
              </svg>
              {delivery.driver ? 'Reassign driver' : 'Assign driver'}
            </button>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmFail}
        title="Mark this delivery failed?"
        message="This is a terminal status — the driver and customer are notified."
        confirmLabel="Mark failed"
        variant="danger"
        onConfirm={() => { setConfirmFail(false); onStatusChange(delivery, 'failed'); }}
        onCancel={() => setConfirmFail(false)}
      />
    </div>
  );
};

export default DeliveryDetailPanel;
