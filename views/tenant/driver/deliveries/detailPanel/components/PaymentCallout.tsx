import React from 'react';
import { useTranslator } from '../../../../../../services/i18n';
import type { Order } from '../../../../../../data/mockDashboardData';
import type { DriverPanelOrder } from '../types';
import { paymentMethodLabel } from '../constants';
import { formatMoney } from '../../../../../../utils/money';

interface PaymentCalloutProps {
  orderData: DriverPanelOrder | null;
  /** Delivered — cash reads as collected. */
  isDone?: boolean;
  /** Cancelled / failed — cash reads as not collected. */
  isEnded?: boolean;
}

// Payment - top-of-panel callout so the driver sees the payment method
// and (for cash) the amount-to-collect before anything else. On a finished
// run (the history detail) the cash line switches tense so a delivered order
// never reads as an outstanding "collect", and a cancelled one never as
// money the driver should have.
const PaymentCallout: React.FC<PaymentCalloutProps> = ({ orderData, isDone = false, isEnded = false }) => {
  const { t } = useTranslator();
  if (!orderData) return null;
  const method = (orderData.paymentMethod ?? 'other') as Order['paymentMethod'];
  const label = paymentMethodLabel(method, t);
  const isCash = method === 'cash';
  // Cash orders collect the merchant's COD figure, which can differ from the
  // order total (partial prepayment etc.). Fall back to total when the payload
  // predates cod_amount.
  const collectAmount = orderData.cod_amount != null && orderData.cod_amount > 0
    ? orderData.cod_amount
    : Number(orderData.total) || 0;
  const totalLabel = formatMoney(collectAmount, orderData.currency ?? undefined);
  // Free-text instructions the merchant typed for the 'other' payment method —
  // without them the driver only sees the opaque "Other" label.
  const paymentDetails = method === 'other' ? orderData.payment_details?.trim() : undefined;
  // Prepaid orders: show the order value beside the "Already paid" chip so
  // the driver knows what the parcel is worth — same figure the merchant
  // total shows. Zero/legacy totals keep the plain chip.
  const orderTotal = Number(orderData.total) || 0;
  const paidLabel = orderTotal > 0
    ? t('driver.payment.paidAmount', { amount: formatMoney(orderTotal, orderData.currency ?? undefined) })
    : t('driver.payment.paid');
  return (
    <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800">
      {isCash ? (
        <div className="rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-500/10 dark:border-amber-500/40 px-3 py-2.5">
          <div className="flex items-center gap-2 mb-1">
            <svg className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 7h18M3 12h18M3 17h18" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M7 7v10M17 7v10" />
            </svg>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">{label}</span>
          </div>
          <p className="text-[13px] font-bold text-amber-900 dark:text-amber-100 leading-tight">
            {isDone
              ? t('driver.payment.collected', { amount: totalLabel })
              : isEnded
                ? t('driver.payment.notCollected', { amount: totalLabel })
                : t('driver.payment.collect', { amount: totalLabel })}
          </p>
        </div>
      ) : (
        <div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <svg className="w-3.5 h-3.5 text-gray-500 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M5 6h14a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2z" />
              </svg>
              <span className="text-[11px] font-medium text-gray-700 dark:text-gray-200 truncate">{label}</span>
            </div>
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300 px-2 py-[2px]">
              <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
              {paidLabel}
            </span>
          </div>
          {paymentDetails && (
            <p className="mt-1.5 text-[11px] text-gray-600 dark:text-gray-300 leading-snug whitespace-pre-wrap">{paymentDetails}</p>
          )}
        </div>
      )}
    </div>
  );
};

export default PaymentCallout;
