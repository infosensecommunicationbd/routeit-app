import React, { useEffect } from 'react';
import type { DriverOrder } from '../../../../../../services/driverApp';
import { resolveDriverSharePercent } from '../../../../../../services/drivers';
import { resolvePodPhotoUrl } from '../../../../../../services/orders';
import { orderStatusBadge, orderStatusLabel } from '../../../../../../services/orderStatus';
import { currency } from '../../../dashboardHome/shared/format';
import {
  customerName,
  deliveredAtLabel,
  deliveryLabel,
  earningsLabel,
  orderCurrency,
  orderNoLabel,
  pickupLabel,
} from '../helpers';

const Row: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <div className="flex items-start justify-between gap-3 py-2">
    <span className="text-[11px] font-medium text-gray-400 dark:text-slate-500">{label}</span>
    <span className="min-w-0 text-right text-[12px] font-medium text-gray-900 dark:text-slate-100 break-words">{value}</span>
  </div>
);

/** Read-only detail view for a single completed delivery. Reuses the shared
 *  driver modal shell (fixed inset / backdrop / Escape-to-close). */
const HistoryDetailModal: React.FC<{ order: DriverOrder; onClose: () => void }> = ({ order, onClose }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const pod = resolvePodPhotoUrl(order.pod_photo_url);
  const fc = order.fee_components;
  const cur = orderCurrency(order);
  const statusBadge = orderStatusBadge('delivered');

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Delivery ${orderNoLabel(order)}`}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-3 dark:border-slate-700">
          <div className="flex items-center gap-2">
            <h2 className="text-[14px] font-bold text-gray-900 dark:text-slate-100" data-no-sentence-case="true">{orderNoLabel(order)}</h2>
            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusBadge.text} ${statusBadge.bg}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${statusBadge.dot}`} /> {orderStatusLabel('delivered')}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {pod && (
            <img
              src={pod}
              alt="Proof of delivery"
              className="mb-4 h-44 w-full rounded-xl border border-gray-100 object-cover dark:border-slate-700"
            />
          )}

          <div className="divide-y divide-gray-100 dark:divide-slate-800">
            <Row label="Customer" value={customerName(order)} />
            {order.customer?.phone && <Row label="Phone" value={order.customer.phone} />}
            {order.customer?.email && <Row label="Email" value={order.customer.email} />}
            <Row label="Pickup" value={pickupLabel()} />
            <Row label="Delivery" value={deliveryLabel(order)} />
            <Row label="Delivered" value={deliveredAtLabel(order)} />
            <Row label="Delivery type" value={order.delivery_type || 'Standard'} />
            <Row label="Payment" value={order.payment_method || '-'} />
            <Row label="Order total" value={currency(Number(order.total) || 0, cur)} />
            <Row label="Your earnings" value={<span className="text-emerald-600 dark:text-emerald-400">{earningsLabel(order)}</span>} />
          </div>

          {fc && (() => {
            const baseCents = Number(fc.base_cents) || 0;
            const distanceCents = Number(fc.distance_cents) || 0;
            const weightCents = Number(fc.weight_cents) || 0;
            const tipCents = Number(fc.tip_cents) || 0;
            const takeCents = Number(fc.driver_take_cents) || 0;
            // The take is the backend's share of the fee components (base +
            // distance + weight) PLUS 100% of any tip — tips are never
            // share-scaled. Caption the fee portion only so "N% of $X"
            // reconciles with the shown take; hide zero rows so the listed
            // parts add up to what the caption explains. The share comes off
            // the payload so this caption can't drift from the arithmetic.
            const sharePercent = resolveDriverSharePercent(fc);
            const feesCents = baseCents + distanceCents + weightCents;
            const feesLabel = currency(feesCents / 100, cur);
            const takeCaption = tipCents > 0
              ? `${sharePercent}% of ${feesLabel} + tip`
              : `${sharePercent}% of ${feesLabel}`;
            return (
              <div className="mt-4 rounded-xl border border-gray-100 bg-gray-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-slate-500">Earnings breakdown</p>
                <div className="space-y-1 text-[11px] text-gray-600 dark:text-slate-300">
                  <div className="flex justify-between"><span>Base</span><span>{currency(baseCents / 100, cur)}</span></div>
                  {distanceCents > 0 && <div className="flex justify-between"><span>Distance</span><span>{currency(distanceCents / 100, cur)}</span></div>}
                  {weightCents > 0 && <div className="flex justify-between"><span>Weight</span><span>{currency(weightCents / 100, cur)}</span></div>}
                  {tipCents > 0 && <div className="flex justify-between"><span>Tip</span><span>{currency(tipCents / 100, cur)}</span></div>}
                  <div className="mt-1 flex justify-between border-t border-gray-200 pt-1 font-semibold text-gray-900 dark:border-slate-700 dark:text-slate-100">
                    <span>Your take</span>
                    <span>{currency(takeCents / 100, cur)} <span className="text-[10px] font-normal text-gray-400 dark:text-slate-500">({takeCaption})</span></span>
                  </div>
                </div>
                {/* Same explainer the live delivery panel shows — the caption
                    alone never says what the share is a share OF, or that the
                    tip is exempt from it. */}
                <p className="mt-2 text-[10px] italic text-gray-400 dark:text-slate-500">
                  Your {sharePercent}% share of the delivery fee. Tips are always yours in full.
                </p>
              </div>
            );
          })()}

          {order.notes && (
            <div className="mt-4">
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-slate-500">Notes</p>
              <p className="text-[12px] text-gray-700 dark:text-slate-300">{order.notes}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default HistoryDetailModal;
