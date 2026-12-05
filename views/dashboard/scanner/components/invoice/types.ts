/* ================================================================================
 * View-model — every caller (Orders row, Labels row, Order detail modal) maps its
 * source shape into this so the renderer + print stylesheet stay identical.
 * ================================================================================ */

export interface InvoiceLineItem {
  name: string;
  quantity: number;
  unitPrice: number;
}

export interface InvoiceData {
  /** Merchant brand info — title row + From block on the invoice. */
  merchantName: string;
  merchantTagline?: string | null;
  merchantAddress?: string | null;
  merchantPhone?: string | null;
  merchantEmail?: string | null;
  merchantWebsite?: string | null;
  merchantLogoUrl?: string | null;

  invoiceNumber: string;
  invoiceDate: string;          // pre-formatted DD-MM-YYYY
  orderNumber: string;
  paymentMethodLabel: string;   // "Cash on delivery", "Card", "Online", "Other"
  /** Whether the money is in, when the source knows. Absent means unknown:
   *  the invoice then states the method and claims nothing about payment. */
  paymentStatus?: 'paid' | 'due' | 'cancelled';
  deliveryTypeLabel?: string;   // "Standard delivery", "Express", etc.

  /** Code128 barcode shown beside the title — typically the tracking/order id. */
  barcodeValue: string;

  /** Recipient block — billing identity. */
  billToName: string;
  billToAddress?: string | null;
  billToEmail?: string | null;
  billToPhone?: string | null;

  /** Ship-to block — frequently identical to bill-to. The phone only renders
   *  when the merchant entered a distinct ship-to contact (otherwise the
   *  bill-to phone already covers it). */
  shipToName: string;
  shipToAddress?: string | null;
  shipToPhone?: string | null;

  items: InvoiceLineItem[];

  subtotal: number;
  shippingFee: number;
  shippingMethod?: string | null;  // e.g. "via 1-3 days delivery"
  total: number;
  currency: string;

  customerNote?: string | null;
}
