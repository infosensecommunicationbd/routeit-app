import React from 'react';
import type { Order as ApiOrder } from '../../../../../../services/orders';
import { formatMoney } from '../../../../../../utils/money';
import { FIELD_LABEL_CLASS, FIELD_INPUT_CLASS, FIELD_INPUT_ERROR, FIELD_ERROR_TEXT } from '../../inputSanitisers';
import type { FieldErrors } from '../types';

interface ExistingOrderSectionProps {
  orders: ApiOrder[];
  isLoadingOrders: boolean;
  selectedOrderId: string;
  setSelectedOrderId: (id: string) => void;
  selectedOrderFull: ApiOrder | null;
  errors: FieldErrors;
  currency: string;
}

export const ExistingOrderSection: React.FC<ExistingOrderSectionProps> = ({
  orders,
  isLoadingOrders,
  selectedOrderId,
  setSelectedOrderId,
  selectedOrderFull,
  errors,
  currency,
}) => (
  <div className="space-y-3">
    <div>
      <label className={FIELD_LABEL_CLASS}>Select order</label>
      <select
        value={selectedOrderId}
        onChange={(e) => setSelectedOrderId(e.target.value)}
        className={`${FIELD_INPUT_CLASS} ${errors.orderId ? FIELD_INPUT_ERROR : ''} cursor-pointer`}
      >
        <option value="">{isLoadingOrders ? 'Loading orders…' : 'Choose an order…'}</option>
        {orders.map((o) => (
          <option key={o.id} value={String(o.id)}>
            {o.order_number} - {o.customer?.name || 'Unknown'} - {formatMoney(Number(o.total), currency)}
          </option>
        ))}
      </select>
      {errors.orderId && <p className={FIELD_ERROR_TEXT}>{errors.orderId}</p>}
    </div>
    {selectedOrderFull ? (
      <div className="rounded-lg border border-gray-100 bg-gray-50 p-3 text-[12px] text-gray-600 leading-relaxed">
        <p>The invoice will snapshot the order's customer, items and totals at this moment. Editing the order later won't change this invoice.</p>
      </div>
    ) : null}
  </div>
);
