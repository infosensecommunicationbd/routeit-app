import React from 'react';
import { Link } from 'react-router-dom';
import {
  FIELD_LABEL_CLASS,
  FIELD_INPUT_CLASS,
  FIELD_INPUT_ERROR,
  FIELD_ERROR_TEXT,
} from '../../inputSanitisers';
import type { Order as ApiOrder } from '../../../../../../services/orders';
import type { ApiLabel } from '../../../../../../services/labels';
import type { FieldErrors, FromOrderDraft } from '../types';

interface FromOrderFormProps {
  orders: ApiOrder[];
  isLoadingOrders: boolean;
  selectedOrderId: string;
  onSelectOrder: (id: string) => void;
  /** What the label will carry, taken from the order. */
  fromOrderDraft: FromOrderDraft;
  /** The order's own label, once it has been looked up. */
  orderLabel: ApiLabel | null;
  errors: FieldErrors;
}

const Detail: React.FC<{ label: string; value: string; mono?: boolean; wide?: boolean }> = ({ label, value, mono, wide }) => (
  <div className={wide ? 'sm:col-span-2' : undefined}>
    <dt className="text-[11px] font-semibold text-gray-500">{label}</dt>
    <dd
      className={`mt-0.5 text-[13px] text-gray-900 ${mono ? 'font-mono' : ''}`}
      // Names, addresses and codes are shown exactly as the order has them.
      data-no-sentence-case="true"
    >
      {value || '-'}
    </dd>
  </div>
);

/**
 * Pick an order and see what its label will carry.
 *
 * The details are shown, not edited: a label made from an order always
 * prints the order itself, so a correction belongs on the order — it then
 * reaches the label, the invoice and the driver together.
 */
export const FromOrderForm: React.FC<FromOrderFormProps> = ({
  orders,
  isLoadingOrders,
  selectedOrderId,
  onSelectOrder,
  fromOrderDraft,
  orderLabel,
  errors,
}) => (
  <div className="space-y-3">
    <div>
      <label htmlFor="create-label-order" className={FIELD_LABEL_CLASS}>Select order</label>
      <select
        id="create-label-order"
        value={selectedOrderId}
        onChange={(e) => onSelectOrder(e.target.value)}
        className={`${FIELD_INPUT_CLASS} ${errors.orderId ? FIELD_INPUT_ERROR : ''} cursor-pointer`}
      >
        <option value="">{isLoadingOrders ? 'Loading orders…' : 'Choose an order…'}</option>
        {orders.map((o) => (
          <option key={o.id} value={String(o.id)}>
            {o.order_number} - {o.customer?.name || 'Unknown'}{o.customer?.phone ? ` - ${o.customer.phone}` : ''}
          </option>
        ))}
      </select>
      {errors.orderId && <p className={FIELD_ERROR_TEXT}>{errors.orderId}</p>}
      <p className="mt-1.5 text-[11px] text-gray-400">
        Your newest open orders are listed. For any other order, print its label from the list of labels.
      </p>
    </div>

    {selectedOrderId && (
      <div className="rounded-lg border border-gray-100 bg-gray-50 p-3.5">
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          <Detail label="Customer" value={fromOrderDraft.customerName} />
          <Detail label="Phone" value={fromOrderDraft.customerPhone} />
          <Detail
            label="Pick up from"
            value={fromOrderDraft.pickupAddress || 'Not set. Add a pickup address to the order, or your store address in Settings.'}
            wide
          />
          <Detail label="Deliver to" value={fromOrderDraft.dropoffAddress} wide />
          {orderLabel && <Detail label="Label number" value={orderLabel.label_number} mono />}
          {orderLabel && <Detail label="Tracking code" value={orderLabel.tracking_code} mono />}
        </dl>
        <p className="mt-3 border-t border-gray-200/70 pt-2.5 text-[11px] text-gray-500">
          These details come from the order, and the label follows the order.{' '}
          <Link to={`/dashboard/orders/${selectedOrderId}`} className="font-semibold text-[#2548AB] hover:underline">
            Open the order
          </Link>{' '}
          to change them.
        </p>
      </div>
    )}
  </div>
);
