import React, { useState } from 'react';
import type { DummyOrder } from '../../../types';
import { type FulfillmentMode, isStorePickupOrder } from '../../../fulfillment';
import { updateOrderFulfillment } from '../../../../../../services/orders';

interface FulfillmentEditorProps {
  order: DummyOrder;
  /** Ask the parent to re-fetch the order after a successful change so the
   *  whole detail re-renders off authoritative backend state. */
  onReload: () => void | Promise<void>;
  /** Surface a message in the parent's toast (success or error copy). */
  onToast: (message: string) => void;
}

const MODES: Array<{ mode: FulfillmentMode; label: string }> = [
  { mode: 'takeaway', label: 'Delivery' },
  { mode: 'store_pickup', label: 'Store pickup' },
];

/**
 * Pending-only editor that lets the merchant flip how an order is fulfilled —
 * Takeaway (a driver delivers to the customer) vs Store pickup (the customer
 * collects at the store). Renders only while `order.status === 'pending'`;
 * once dispatched the mode is locked (the backend also rejects the change).
 *
 * The current mode is read from the order's `fulfillmentType` when set,
 * falling back to the store-pickup marker for legacy rows that pre-date the
 * column. On change we PATCH the backend, ask the parent to reload, and on
 * failure revert the toggle and surface an error toast.
 */
export const FulfillmentEditor: React.FC<FulfillmentEditorProps> = ({ order, onReload, onToast }) => {
  const initialMode: FulfillmentMode =
    order.fulfillmentType ?? (isStorePickupOrder(order) ? 'store_pickup' : 'takeaway');
  const [mode, setMode] = useState<FulfillmentMode>(initialMode);
  const [saving, setSaving] = useState(false);

  if (order.status !== 'pending') return null;

  const handleSelect = async (next: FulfillmentMode) => {
    if (next === mode || saving) return;
    const previous = mode;
    setMode(next);
    setSaving(true);
    try {
      await updateOrderFulfillment(Number(order.id), next);
      onToast(next === 'store_pickup' ? 'Order set to store pickup' : 'Order set to delivery');
      await onReload();
    } catch (err) {
      setMode(previous);
      onToast(err instanceof Error ? err.message : 'Failed to update fulfillment');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex items-center gap-2 mb-1">
        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" /></svg>
        <h4 className="text-[13px] font-semibold text-gray-900">Fulfillment</h4>
      </div>
      <p className="text-[11px] text-gray-500 mb-3">You can change this while the order is pending.</p>
      <div className="grid grid-cols-2 gap-2">
        {MODES.map((option) => {
          const isSelected = mode === option.mode;
          return (
            <button
              key={option.mode}
              type="button"
              disabled={saving}
              aria-pressed={isSelected}
              onClick={() => void handleSelect(option.mode)}
              className={`rounded-lg border px-3 py-2 text-[12px] font-semibold transition-all disabled:opacity-60 ${
                isSelected
                  ? 'border-[#2548AB] bg-[#2548AB]/5 text-[#2548AB]'
                  : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};
