import { EMAIL_REGEX } from '../inputSanitisers';
import { formatLabelDate, parseDestinationZone, type ShippingLabelData } from '../ShippingLabel';
import type { Order as ApiOrder } from '../../../../../services/orders';
import type { MerchantBrand } from '../../../../../services/merchantBrand';
import type { FieldErrors, FromOrderDraft, ManualDraft, Mode } from './types';

interface ValidateArgs {
  mode: Mode;
  selectedOrderId: string;
  fromOrderDraft: FromOrderDraft;
  manualDraft: ManualDraft;
}

export function validateForm({ mode, selectedOrderId, manualDraft }: ValidateArgs): FieldErrors {
  const next: FieldErrors = {};
  if (mode === 'existing') {
    // The label prints the order as it is, so the order is all there is to
    // choose. Its details are not judged here: the same label prints from the
    // Orders page and the Labels tab without a form in the way.
    if (!selectedOrderId) next.orderId = 'Select an order to continue.';
    return next;
  }
  const draft = manualDraft;
  if (draft.orderNumber && !/^[A-Za-z0-9#\-_]+$/.test(draft.orderNumber)) {
    next.orderNumber = 'Only letters, numbers, and - _ # allowed.';
  }
  if (!draft.customerName.trim()) {
    next.customerName = 'Customer name is required.';
  } else if (!/^[\p{L} \-']+$/u.test(draft.customerName.trim())) {
    next.customerName = 'Use letters, spaces, hyphens, apostrophes only.';
  }
  if (!draft.pickupAddress.trim()) {
    next.pickupAddress = 'Pickup address is required.';
  } else if (!/^[\p{L}\p{N} ,.\-#/]+$/u.test(draft.pickupAddress.trim())) {
    next.pickupAddress = 'Address contains invalid characters.';
  }
  if (!draft.dropoffAddress.trim()) {
    next.dropoffAddress = 'Dropoff address is required.';
  } else if (!/^[\p{L}\p{N} ,.\-#/]+$/u.test(draft.dropoffAddress.trim())) {
    next.dropoffAddress = 'Address contains invalid characters.';
  }
  if (draft.customerPhone && !/^[0-9+\-\s()]+$/.test(draft.customerPhone)) {
    next.customerPhone = 'Use digits, +, -, spaces, parentheses only.';
  }
  if (draft.customerEmail && !EMAIL_REGEX.test(draft.customerEmail)) {
    next.customerEmail = 'Email format looks invalid.';
  }
  return next;
}

/** Stand-ins on a preview for the codes a label only gets when it is saved. */
const PENDING_LABEL_NUMBER = 'LBL-······';
const PENDING_CODE = 'Set when printed';

interface BuildPreviewArgs {
  mode: Mode;
  selectedOrderId: string;
  orders: ApiOrder[];
  fromOrderDraft: FromOrderDraft;
  manualDraft: ManualDraft;
  merchantBrand: MerchantBrand;
}

export function buildPreviewData({
  mode,
  selectedOrderId,
  orders,
  fromOrderDraft,
  manualDraft,
  merchantBrand,
}: BuildPreviewArgs): ShippingLabelData | null {
  const merchantName = merchantBrand.name || '';
  const tagline = merchantBrand.tagline;

  if (mode === 'existing') {
    if (!selectedOrderId) return null;
    const selectedOrder = orders.find((o) => String(o.id) === selectedOrderId);
    if (!selectedOrder) return null;
    const draft = fromOrderDraft;
    const orderNumber = selectedOrder.order_number;
    // Shown only until the order's real label arrives (or if it cannot be
    // read): a made-up number here would look like one to copy down.
    const trackingId = PENDING_CODE;
    const codAmount = selectedOrder.payment_method === 'cash' && Number(selectedOrder.total) > 0
      ? Number(selectedOrder.total)
      : undefined;
    return {
      merchantName,
      merchantTagline: tagline,
      labelNumber: PENDING_LABEL_NUMBER,
      trackingId,
      orderNumber,
      deliveryType: (selectedOrder.delivery_type || 'standard').toUpperCase(),
      // Preview uses a placeholder QR payload — the real one is generated
      // server-side on save (CRC-verified) and used for print.
      qrPayload: `RTIT|preview|${orderNumber}`,
      barcodeValue: orderNumber.replace('#', ''),
      pickupAddress: draft.pickupAddress,
      dropoffAddress: draft.dropoffAddress,
      customerName: draft.customerName,
      customerPhone: draft.customerPhone,
      customerEmail: draft.customerEmail || undefined,
      itemCount: selectedOrder.items?.length ?? 0,
      printedAt: formatLabelDate(),
      codAmount,
      totalAmount: Number(selectedOrder.total) > 0 ? Number(selectedOrder.total) : undefined,
      currency: merchantBrand.currency,
      destinationZone: parseDestinationZone(draft.dropoffAddress),
      notes: selectedOrder.notes ?? null,
      tags: Array.isArray(selectedOrder.tags) && selectedOrder.tags.length ? selectedOrder.tags : undefined,
    };
  }

  const draft = manualDraft;
  const orderNumber = draft.orderNumber.trim() || 'MANUAL';
  // A hand-made label gets its number and tracking code when it is saved.
  const trackingId = PENDING_CODE;
  const totalAmount = draft.totalAmount.trim() ? Number(draft.totalAmount) : undefined;
  const codAmount = draft.paymentMethod === 'cash' && totalAmount && totalAmount > 0 ? totalAmount : undefined;
  return {
    merchantName,
    merchantTagline: tagline,
    labelNumber: PENDING_LABEL_NUMBER,
    trackingId,
    orderNumber,
    deliveryType: draft.deliveryType.toUpperCase(),
    qrPayload: `RTIT|preview|${orderNumber}`,
    barcodeValue: orderNumber.replace('#', ''),
    pickupAddress: draft.pickupAddress,
    dropoffAddress: draft.dropoffAddress,
    customerName: draft.customerName,
    customerPhone: draft.customerPhone,
    customerEmail: draft.customerEmail || undefined,
    itemCount: Number(draft.itemCount) || 0,
    weight: draft.weight.trim() || undefined,
    printedAt: formatLabelDate(),
    codAmount,
    totalAmount,
    currency: merchantBrand.currency,
    destinationZone: parseDestinationZone(draft.dropoffAddress),
    notes: draft.notes.trim() || null,
    tags: draft.tags.length ? draft.tags : undefined,
    priority: draft.priority,
  };
}

