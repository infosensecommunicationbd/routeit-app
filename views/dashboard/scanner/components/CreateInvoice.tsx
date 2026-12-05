import React, { useEffect, useMemo, useState } from 'react';
import {
  printInvoices,
  apiInvoiceToInvoiceData,
  formatInvoiceDate,
  amountToWords,
  type InvoiceData,
  type InvoiceLineItem,
} from './Invoice';
import {
  createInvoiceForOrder,
  createManualInvoice,
  fetchInvoice,
  markInvoicePrinted,
  type ApiInvoice,
  type InvoicePaymentMethod,
} from '../../../../services/invoices';
import { fetchOrders, fetchOrder, type Order as ApiOrder } from '../../../../services/orders';
import { useMerchantBrand } from '../../../../services/merchantBrand';
import { formatMoney } from '../../../../utils/money';
import { EMAIL_REGEX } from './inputSanitisers';
import { deliveryTypeLabel } from './invoice/formatters';
import type { FieldErrors, ManualItem, ManualDraft, ShipToDraft, InvoiceMode } from './createInvoice/types';
import { paymentLabel } from './createInvoice/helpers';
import { FormHeader } from './createInvoice/components/FormHeader';
import { ModeToggle } from './createInvoice/components/ModeToggle';
import { ExistingOrderSection } from './createInvoice/components/ExistingOrderSection';
import { ManualEntrySection } from './createInvoice/components/ManualEntrySection';
import { ShipToSection } from './createInvoice/components/ShipToSection';
import { PrintButton } from './createInvoice/components/PrintButton';
import { PreviewPane } from './createInvoice/components/PreviewPane';

export const CreateInvoice: React.FC = () => {
  const merchantBrand = useMerchantBrand();

  /* ------- Orders source ------- */
  const [orders, setOrders] = useState<ApiOrder[]>([]);
  const [isLoadingOrders, setIsLoadingOrders] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setIsLoadingOrders(true);
    void fetchOrders({ per_page: 100, sort_by: 'created_at', sort_dir: 'desc' })
      .then((res) => { if (!cancelled) setOrders(res.orders); })
      .catch(() => { if (!cancelled) setOrders([]); })
      .finally(() => { if (!cancelled) setIsLoadingOrders(false); });
    return () => { cancelled = true; };
  }, []);

  /* ------- Form state ------- */
  const [mode, setMode] = useState<InvoiceMode>('existing');
  const [selectedOrderId, setSelectedOrderId] = useState<string>('');
  const [selectedOrderFull, setSelectedOrderFull] = useState<ApiOrder | null>(null);

  const [manualDraft, setManualDraft] = useState<ManualDraft>({
    orderReference: '',
    customerName: '',
    customerPhone: '',
    customerEmail: '',
    customerAddress: '',
    paymentMethod: 'cash' as InvoicePaymentMethod,
    shippingFee: '',
    notes: '',
  });
  const [manualItems, setManualItems] = useState<ManualItem[]>([
    { name: '', quantity: 1, price: 0 },
  ]);

  /* ------- Ship-to handling (both modes) -------
   *
   * The default flow has Ship to = Bill to, which covers ~90% of orders.
   * Unchecking the box reveals three optional fields (name / phone /
   * address) that override the ship-to block on the printed invoice.
   * The same state powers both From order and Manual entry modes —
   * switching between them keeps the merchant's last-entered ship-to
   * intact so they don't have to retype after a misclick. */
  const [shipToSameAsBill, setShipToSameAsBill] = useState(true);
  const [shipToDraft, setShipToDraft] = useState<ShipToDraft>({
    name: '',
    phone: '',
    address: '',
  });

  const [errors, setErrors] = useState<FieldErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  /** Preview pane is hidden by default; toggled via the eye chip in the
   *  form-card header. Keeps the form full-width until the merchant
   *  wants to verify. */
  const [showPreview, setShowPreview] = useState(false);

  /* ------- When an order is selected, pull its full record ------- */
  useEffect(() => {
    if (mode !== 'existing' || !selectedOrderId) {
      setSelectedOrderFull(null);
      return;
    }
    const stub = orders.find((o) => String(o.id) === selectedOrderId) ?? null;
    setSelectedOrderFull(stub);
    let cancelled = false;
    void fetchOrder(Number(selectedOrderId))
      .then(({ order }) => { if (!cancelled) setSelectedOrderFull(order); })
      .catch(() => { /* keep the stub */ });
    return () => { cancelled = true; };
  }, [mode, selectedOrderId, orders]);

  /* ------- Manual item helpers ------- */
  const addManualItem = () => setManualItems((p) => [...p, { name: '', quantity: 1, price: 0 }]);
  const removeManualItem = (idx: number) => setManualItems((p) => p.filter((_, i) => i !== idx));
  const updateManualItem = (idx: number, patch: Partial<ManualItem>) =>
    setManualItems((p) => p.map((it, i) => i === idx ? { ...it, ...patch } : it));

  /* ------- Validation ------- */
  const validate = (): FieldErrors => {
    const next: FieldErrors = {};
    // Ship-to fields apply in both modes when the override is on.
    if (!shipToSameAsBill) {
      const s = shipToDraft;
      if (!s.address.trim()) {
        next.shipToAddress = 'Ship-to address is required when different from bill-to.';
      }
      if (s.name && !/^[\p{L} \-']+$/u.test(s.name.trim())) {
        next.shipToName = 'Use letters, spaces, hyphens, apostrophes only.';
      }
      if (s.phone && !/^[0-9+\-\s()]+$/.test(s.phone)) {
        next.shipToPhone = 'Use digits, +, -, spaces, parentheses only.';
      }
    }
    if (mode === 'existing') {
      if (!selectedOrderId) next.orderId = 'Select an order to continue.';
      return next;
    }
    const d = manualDraft;
    if (!d.customerName.trim()) {
      next.customerName = 'Customer name is required.';
    } else if (!/^[\p{L} \-']+$/u.test(d.customerName.trim())) {
      next.customerName = 'Use letters, spaces, hyphens, apostrophes only.';
    }
    if (d.customerPhone && !/^[0-9+\-\s()]+$/.test(d.customerPhone)) {
      next.customerPhone = 'Use digits, +, -, spaces, parentheses only.';
    }
    if (d.customerEmail && !EMAIL_REGEX.test(d.customerEmail)) {
      next.customerEmail = 'Email format looks invalid.';
    }
    if (d.orderReference && !/^[A-Za-z0-9#\-_]+$/.test(d.orderReference)) {
      next.orderReference = 'Only letters, numbers, and - _ # allowed.';
    }
    const filledItems = manualItems.filter((i) => i.name.trim() && i.quantity > 0 && i.price >= 0);
    if (filledItems.length === 0) {
      next.items = 'Add at least one line item.';
    }
    return next;
  };
  const liveErrors = useMemo(validate, [mode, selectedOrderId, manualDraft, manualItems, shipToSameAsBill, shipToDraft]);
  const isValid = Object.values(liveErrors).every((v) => !v);

  /* ------- Preview data ------- */
  const previewData: InvoiceData | null = useMemo(() => {
    const merchantName = merchantBrand.name || '';
    const tagline = merchantBrand.tagline;

    if (mode === 'existing') {
      const order = selectedOrderFull;
      if (!order) return null;
      const items: InvoiceLineItem[] = (order.items ?? []).map((i) => ({
        name: i.name,
        quantity: i.quantity,
        unitPrice: Number(i.price),
      }));
      const subtotal = items.reduce((s, i) => s + i.quantity * i.unitPrice, 0);
      const shippingFee = typeof order.delivery_fee === 'number'
        ? order.delivery_fee
        : Math.max(0, Number(order.total) - subtotal);
      return {
        merchantName,
        merchantTagline: tagline,
        merchantAddress: merchantBrand.address,
        merchantPhone: merchantBrand.phone,
        merchantEmail: merchantBrand.email,
        merchantWebsite: merchantBrand.website,
        merchantLogoUrl: merchantBrand.logoUrl,
        invoiceNumber: order.order_number,
        invoiceDate: formatInvoiceDate(order.created_at ?? new Date().toISOString()),
        orderNumber: order.order_number,
        paymentMethodLabel: paymentLabel(order.payment_method as InvoicePaymentMethod),
        deliveryTypeLabel: order.delivery_type ? deliveryTypeLabel(order.delivery_type) : undefined,
        barcodeValue: order.order_number.replace('#', ''),
        billToName: order.customer?.name ?? '',
        billToAddress: order.customer?.address ?? '',
        billToEmail: order.customer?.email ?? null,
        billToPhone: order.customer?.phone ?? null,
        shipToName: shipToSameAsBill ? (order.customer?.name ?? '') : (shipToDraft.name.trim() || order.customer?.name || ''),
        shipToAddress: shipToSameAsBill ? (order.customer?.address ?? '') : shipToDraft.address,
        shipToPhone: shipToSameAsBill ? null : (shipToDraft.phone.trim() || null),
        items,
        subtotal,
        shippingFee,
        shippingMethod: null,
        total: Number(order.total),
        currency: merchantBrand.currency,
        customerNote: order.notes ?? null,
      };
    }

    // Manual
    const d = manualDraft;
    const items: InvoiceLineItem[] = manualItems
      .filter((i) => i.name.trim())
      .map((i) => ({ name: i.name.trim(), quantity: i.quantity, unitPrice: i.price }));
    const subtotal = items.reduce((s, i) => s + i.quantity * i.unitPrice, 0);
    const shippingFee = d.shippingFee.trim() ? Number(d.shippingFee) : 0;
    const total = subtotal + (Number.isFinite(shippingFee) ? shippingFee : 0);
    const ref = d.orderReference.trim() || 'MANUAL';
    return {
      merchantName,
      merchantTagline: tagline,
      merchantAddress: merchantBrand.address,
      merchantPhone: merchantBrand.phone,
      merchantEmail: merchantBrand.email,
      merchantWebsite: merchantBrand.website,
      merchantLogoUrl: merchantBrand.logoUrl,
      invoiceNumber: ref,
      invoiceDate: formatInvoiceDate(),
      orderNumber: ref,
      paymentMethodLabel: paymentLabel(d.paymentMethod),
      deliveryTypeLabel: undefined,
      barcodeValue: ref.replace('#', ''),
      billToName: d.customerName,
      billToAddress: d.customerAddress,
      billToEmail: d.customerEmail || null,
      billToPhone: d.customerPhone || null,
      shipToName: shipToSameAsBill ? d.customerName : (shipToDraft.name.trim() || d.customerName),
      shipToAddress: shipToSameAsBill ? d.customerAddress : shipToDraft.address,
      shipToPhone: shipToSameAsBill ? null : (shipToDraft.phone.trim() || null),
      items,
      subtotal,
      shippingFee,
      shippingMethod: null,
      total,
      currency: merchantBrand.currency,
      customerNote: d.notes || null,
    };
  }, [mode, selectedOrderFull, manualDraft, manualItems, merchantBrand, shipToSameAsBill, shipToDraft]);

  /* ------- Print handler ------- */
  const handlePrint = async () => {
    setSubmitError(null);
    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.values(nextErrors).some((v) => !!v)) return;

    setIsSubmitting(true);
    try {
      // Only forward ship-to fields when the override is on; otherwise let
      // the backend fall back to bill-to so the renderer ships an identical
      // Bill to / Ship to block (the common case).
      const shipToPayload = shipToSameAsBill ? {} : {
        ship_to_name: shipToDraft.name.trim() || undefined,
        ship_to_phone: shipToDraft.phone.trim() || undefined,
        ship_to_address: shipToDraft.address.trim() || undefined,
      };

      let apiInvoice: ApiInvoice;
      if (mode === 'existing') {
        const { invoice } = await createInvoiceForOrder(Number(selectedOrderId), shipToPayload);
        // Re-fetch so the snapshot is the canonical persisted version.
        const { invoice: fresh } = await fetchInvoice(invoice.id);
        apiInvoice = fresh;
      } else {
        const filledItems = manualItems
          .filter((i) => i.name.trim())
          .map((i) => ({ name: i.name.trim(), quantity: Number(i.quantity), price: Number(i.price) }));
        const { invoice } = await createManualInvoice({
          customer_name: manualDraft.customerName.trim(),
          customer_phone: manualDraft.customerPhone.trim() || undefined,
          customer_email: manualDraft.customerEmail.trim() || undefined,
          customer_address: manualDraft.customerAddress.trim() || undefined,
          ...shipToPayload,
          order_reference: manualDraft.orderReference.trim() || undefined,
          payment_method: manualDraft.paymentMethod,
          items: filledItems,
          shipping_fee: manualDraft.shippingFee.trim() ? Number(manualDraft.shippingFee) : undefined,
          notes: manualDraft.notes.trim() || undefined,
        });
        apiInvoice = invoice;
      }
      await printInvoices([apiInvoiceToInvoiceData(apiInvoice, merchantBrand)]);

      // Best-effort: flag the record as printed so it doesn't linger as
      // "Not printed" in the Invoices list. The print already happened, so a
      // failure here only surfaces a soft error (mirrors the list flow).
      try {
        await markInvoicePrinted(apiInvoice.id);
      } catch (markErr) {
        setSubmitError(markErr instanceof Error ? markErr.message : 'Failed to mark invoice as printed.');
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to create invoice.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const printDisabled = !isValid || !previewData || isSubmitting;
  const totalsPreview = previewData ? `${formatMoney(previewData.total, previewData.currency)} - ${amountToWords(previewData.total, previewData.currency)}` : '';

  return (
    <div className={`grid grid-cols-1 gap-6 ${showPreview ? 'lg:grid-cols-2' : ''}`}>
      {/* Left: Form */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <FormHeader showPreview={showPreview} onTogglePreview={() => setShowPreview(v => !v)} />

        <div className="p-5 space-y-5">
          <ModeToggle
            mode={mode}
            onChange={(m) => { setMode(m); setErrors({}); setSubmitError(null); }}
          />

          {mode === 'existing' ? (
            <ExistingOrderSection
              orders={orders}
              isLoadingOrders={isLoadingOrders}
              selectedOrderId={selectedOrderId}
              setSelectedOrderId={setSelectedOrderId}
              selectedOrderFull={selectedOrderFull}
              errors={errors}
              currency={merchantBrand.currency}
            />
          ) : (
            <ManualEntrySection
              manualDraft={manualDraft}
              setManualDraft={setManualDraft}
              manualItems={manualItems}
              addManualItem={addManualItem}
              removeManualItem={removeManualItem}
              updateManualItem={updateManualItem}
              errors={errors}
              setErrors={setErrors}
            />
          )}

          {/* Ship-to override — applies in both modes. Default is Same as
              bill-to (which renders an identical Bill to / Ship to block);
              unchecking reveals fields the merchant can override. */}
          <ShipToSection
            shipToSameAsBill={shipToSameAsBill}
            setShipToSameAsBill={setShipToSameAsBill}
            shipToDraft={shipToDraft}
            setShipToDraft={setShipToDraft}
            errors={errors}
          />

          {submitError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] font-medium text-rose-700">
              {submitError}
            </div>
          )}

          {previewData ? (
            <div className="rounded-lg border border-gray-100 bg-gray-50 px-3 py-2 text-[11.5px] text-gray-600">
              <span className="font-semibold text-gray-800">Total:</span> {totalsPreview}
            </div>
          ) : null}

          <PrintButton
            disabled={printDisabled}
            isSubmitting={isSubmitting}
            onClick={() => { void handlePrint(); }}
          />
        </div>
      </div>

      {/* Right: Live preview — only rendered when the merchant toggles it on. */}
      {showPreview && <PreviewPane previewData={previewData} mode={mode} />}
    </div>
  );
};
