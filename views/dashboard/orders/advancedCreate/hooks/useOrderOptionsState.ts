import { useState } from 'react';
import type { OrderType, PaymentMethodOption } from '../types';

/**
 * Order-options state cluster for the create-order wizard — order type +
 * schedule, payment, priority, tags, and dispatch notes. Pure state (no
 * effects); moved verbatim out of AdvancedCreateOrderView.
 */
export function useOrderOptionsState() {
  const [orderType, setOrderType] = useState<OrderType>('on_demand');
  const [scheduledDate, setScheduledDate] = useState('');
  const [scheduledTime, setScheduledTime] = useState('');
  const [scheduleViewMonth, setScheduleViewMonth] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodOption>('cash');
  const [otherPaymentDetails, setOtherPaymentDetails] = useState('');
  const [cashOnDelivery, setCashOnDelivery] = useState(false);
  const [codAmount, setCodAmount] = useState('');
  // True once the merchant typed their own COD figure — the auto-sync effect
  // in useAdvancedCreateOrder stops tracking the order total then. Clearing
  // the field resumes syncing; edit-mode prefill marks it dirty so a
  // deliberately different persisted amount is never clobbered.
  const [codAmountDirty, setCodAmountDirty] = useState(false);
  const [priority, setPriority] = useState<'normal' | 'high' | 'urgent'>('normal');
  const [tags, setTags] = useState<string[]>(['Notify customer']);
  const [customTagInput, setCustomTagInput] = useState('');
  // Ops-facing routing notes that don't reach the driver — used by the
  // dispatcher / merchant team. Backend column `dispatch_notes`. Driver-
  // facing notes live per dropoff (each stop's "Notes for driver").
  const [dispatchNotes, setDispatchNotes] = useState<string>('');

  return {
    orderType, setOrderType,
    scheduledDate, setScheduledDate,
    scheduledTime, setScheduledTime,
    scheduleViewMonth, setScheduleViewMonth,
    showScheduleModal, setShowScheduleModal,
    paymentMethod, setPaymentMethod,
    otherPaymentDetails, setOtherPaymentDetails,
    cashOnDelivery, setCashOnDelivery,
    codAmount, setCodAmount,
    codAmountDirty, setCodAmountDirty,
    priority, setPriority,
    tags, setTags,
    customTagInput, setCustomTagInput,
    dispatchNotes, setDispatchNotes,
  };
}
