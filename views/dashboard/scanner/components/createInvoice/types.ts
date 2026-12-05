import type { InvoicePaymentMethod } from '../../../../../services/invoices';

export interface FieldErrors {
  orderId?: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  customerAddress?: string;
  orderReference?: string;
  items?: string;
  shipToName?: string;
  shipToPhone?: string;
  shipToAddress?: string;
}

export interface ManualItem {
  name: string;
  quantity: number;
  price: number;
}

export interface ManualDraft {
  orderReference: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  customerAddress: string;
  paymentMethod: InvoicePaymentMethod;
  shippingFee: string;
  notes: string;
}

export interface ShipToDraft {
  name: string;
  phone: string;
  address: string;
}

export type InvoiceMode = 'existing' | 'manual';
