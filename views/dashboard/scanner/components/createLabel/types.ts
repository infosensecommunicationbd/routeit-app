import React from 'react';
import type { Order as ApiOrder } from '../../../../../services/orders';

export interface FieldErrors {
  source?: string;
  orderId?: string;
  orderNumber?: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  pickupAddress?: string;
  dropoffAddress?: string;
}

export interface CreateLabelProps {
  /**
   * Optional — if omitted, the component fetches its own order list.
   * Retained for legacy callers that pre-load orders.
   */
  orders?: ApiOrder[];
}

export interface FromOrderDraft {
  pickupAddress: string;
  dropoffAddress: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
}

export type ManualDeliveryType =
  | 'standard'
  | 'express'
  | 'scheduled'
  | 'food'
  | 'grocery'
  | 'parcel'
  | 'documents';

export type ManualPriority = 'normal' | 'high' | 'urgent';
export type ManualPaymentMethod = 'cash' | 'card' | 'online' | 'other';

export interface ManualDraft {
  orderNumber: string;
  pickupAddress: string;
  dropoffAddress: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  deliveryType: ManualDeliveryType;
  priority: ManualPriority;
  paymentMethod: ManualPaymentMethod;
  totalAmount: string;
  weight: string;
  itemCount: string;
  notes: string;
  tags: string[];
}

export type Mode = 'existing' | 'manual';

export type SetFieldErrors = React.Dispatch<React.SetStateAction<FieldErrors>>;
export type SetFromOrderDraft = React.Dispatch<React.SetStateAction<FromOrderDraft>>;
export type SetManualDraft = React.Dispatch<React.SetStateAction<ManualDraft>>;
