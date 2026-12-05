import React from 'react';
import { TRACKING_STEPS, STORE_PICKUP_TRACKING_STEPS, statusToStepIndex, storePickupStepIndex } from '../../services/orderStatus';

export interface OrderStatusStepperProps {
  /**
   * Granular backend status. Typed as a plain string on purpose so the customer
   * surfaces (which carry the raw wire status) can call this without casting;
   * `statusToStepIndex` / `storePickupStepIndex` already accept strings.
   */
  current: string;
  /**
   * Merchant-only: appends "(Attempt n)" to the failed row. The merchant rail
   * does not pass it today either, so the default keeps output unchanged.
   */
  attemptCount?: number;
  /** Walk the 3-step store-pickup lifecycle instead of the 5-step delivery one. */
  storePickup?: boolean;
}

/**
 * Horizontal order-progress stepper.
 *
 * Promoted verbatim out of `views/dashboard/orders/components/StatusBadge.tsx`
 * so the merchant order-detail rail and the customer order-details rail render
 * the SAME stepper — same node sizing, same connector, same label typography.
 * Props are primitives on purpose: no `DummyOrder` / `OrderStatus` coupling, so
 * customer + driver surfaces can call it directly.
 *
 * Every class string here is byte-identical to the merchant original.
 */
export const OrderStatusStepper: React.FC<OrderStatusStepperProps> = ({ current, attemptCount, storePickup }) => {
  if (current === 'cancelled') {
    return (
      <div className="flex items-center gap-2 py-3">
        <div className="w-6 h-6 rounded-full bg-red-100 flex items-center justify-center">
          <svg className="w-3.5 h-3.5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
        </div>
        <span className="text-xs font-medium text-red-600">Order cancelled</span>
      </div>
    );
  }
  if (current === 'failed') {
    return (
      <div className="flex items-center gap-2 py-3">
        <div className="w-6 h-6 rounded-full bg-rose-100 flex items-center justify-center">
          <svg className="w-3.5 h-3.5 text-rose-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
        </div>
        <span className="text-xs font-medium text-rose-600">Delivery failed {attemptCount ? `(Attempt ${attemptCount})` : ''}</span>
      </div>
    );
  }
  // Render the canonical lifecycle from the shared vocabulary — the same
  // source the customer, driver and public tracker steppers use. Delivery
  // orders walk the 5-step Pending → Driver assigned → Picked up → On the
  // way → Delivered; store-pickup orders walk the 3-step Preparing → Ready
  // for pickup → Picked up (no driver leg).
  const steps = storePickup ? STORE_PICKUP_TRACKING_STEPS : TRACKING_STEPS;
  const currentIdx = storePickup ? storePickupStepIndex(current) : statusToStepIndex(current);
  return (
    <div className="flex items-center gap-0 py-3">
      {steps.map((step, i) => {
        const done = i <= currentIdx;
        const active = i === currentIdx;
        return (
          <React.Fragment key={step.key}>
            {i > 0 && <div className={`flex-1 h-0.5 ${i <= currentIdx ? 'bg-[#2548AB]' : 'bg-gray-200'} transition-colors`} />}
            <div className="flex flex-col items-center gap-1 relative">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold transition-colors ${
                done ? 'bg-[#2548AB] text-white' : 'bg-gray-100 text-gray-400'
              } ${active ? 'ring-2 ring-[#2548AB]/30' : ''}`}>
                {done && i < currentIdx ? (
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                ) : (i + 1)}
              </div>
              <span className={`text-[11px] font-medium whitespace-nowrap ${active ? 'text-[#2548AB]' : done ? 'text-gray-600' : 'text-gray-400'}`}>
                {step.label}
              </span>
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
};

export default OrderStatusStepper;
