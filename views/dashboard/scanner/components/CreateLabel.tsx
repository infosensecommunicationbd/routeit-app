import React, { useEffect, useMemo, useState } from 'react';
import {
  printShippingLabels,
  apiLabelToLabelData,
} from './ShippingLabel';
import {
  createLabelForOrder,
  createManualLabel,
  markLabelPrinted,
  type ApiLabel,
} from '../../../../services/labels';
import { fetchOrders, type Order as ApiOrder } from '../../../../services/orders';
import { useMerchantBrand } from '../../../../services/merchantBrand';

import { INITIAL_FROM_ORDER_DRAFT, INITIAL_MANUAL_DRAFT } from './createLabel/constants';
import { buildPreviewData, validateForm } from './createLabel/helpers';
import type { CreateLabelProps, FieldErrors, Mode } from './createLabel/types';
import { FormHeader } from './createLabel/components/FormHeader';
import { ModeToggle } from './createLabel/components/ModeToggle';
import { FromOrderForm } from './createLabel/components/FromOrderForm';
import { ManualLabelForm } from './createLabel/components/ManualLabelForm';
import { PrintLabelButton } from './createLabel/components/PrintLabelButton';
import { LabelPreviewPanel } from './createLabel/components/LabelPreviewPanel';

/** One empty list for "not loaded yet", so effects that depend on the order
 *  list do not see a new array on every render. */
const NO_ORDERS: ApiOrder[] = [];

export const CreateLabel: React.FC<CreateLabelProps> = ({ orders: ordersProp }) => {
  const merchantBrand = useMerchantBrand();

  /* ------- Orders source (real API, falls back to prop if supplied) ------- */
  const [ordersFromApi, setOrdersFromApi] = useState<ApiOrder[] | null>(null);
  const [isLoadingOrders, setIsLoadingOrders] = useState(false);
  const allOrders = ordersProp ?? ordersFromApi ?? NO_ORDERS;
  // A shipping label only makes sense for orders still in flight — exclude
  // delivered/cancelled rows so the "From order" dropdown stays useful.
  // (fetchOrders only accepts a single status param, so we filter client-side.)
  const orders = useMemo(
    () => allOrders.filter((o) => o.status !== 'delivered' && o.status !== 'cancelled'),
    [allOrders],
  );

  useEffect(() => {
    if (ordersProp) return;
    let cancelled = false;
    setIsLoadingOrders(true);
    void fetchOrders({ per_page: 100, sort_by: 'created_at', sort_dir: 'desc' })
      .then((res) => {
        if (!cancelled) setOrdersFromApi(res.orders);
      })
      .catch(() => {
        if (!cancelled) setOrdersFromApi([]);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingOrders(false);
      });
    return () => { cancelled = true; };
  }, [ordersProp]);

  /* ------------------------- Form state ------------------------- */
  const [mode, setMode] = useState<Mode>('existing');
  const [selectedOrderId, setSelectedOrderId] = useState<string>('');
  const [fromOrderDraft, setFromOrderDraft] = useState(INITIAL_FROM_ORDER_DRAFT);
  /** The selected order's own label: the one that will print. */
  const [orderLabel, setOrderLabel] = useState<ApiLabel | null>(null);
  const [manualDraft, setManualDraft] = useState(INITIAL_MANUAL_DRAFT);

  const [errors, setErrors] = useState<FieldErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  /** Preview panel starts hidden so the form takes the full width by
   *  default. Merchant clicks the eye chip in the form header to slide
   *  the preview in beside it. */
  const [showPreview, setShowPreview] = useState(false);

  /* ------- When an order is selected, show what its label carries ------- */
  useEffect(() => {
    setOrderLabel(null);
    if (mode !== 'existing' || !selectedOrderId) {
      if (mode === 'existing') setFromOrderDraft(INITIAL_FROM_ORDER_DRAFT);
      return;
    }
    const selectedOrder = orders.find((o) => String(o.id) === selectedOrderId);
    if (!selectedOrder) return;
    // Shown at once from the order list, then replaced by the label itself.
    setFromOrderDraft({
      pickupAddress: merchantBrand.address ?? '',
      dropoffAddress: selectedOrder.customer?.address ?? '',
      customerName: selectedOrder.customer?.name ?? '',
      customerPhone: selectedOrder.customer?.phone ?? '',
      customerEmail: selectedOrder.customer?.email ?? '',
    });

    // Every order has one label, so this returns the label that will print
    // (same number, tracking code and QR code as on the Labels tab) with the
    // order's current details — the preview and the printout cannot differ.
    let cancelled = false;
    void createLabelForOrder(Number(selectedOrder.id))
      .then(({ label }) => {
        if (cancelled) return;
        setOrderLabel(label);
        setFromOrderDraft({
          pickupAddress: label.pickup_address ?? '',
          dropoffAddress: label.dropoff_address ?? '',
          customerName: label.customer_name ?? '',
          customerPhone: label.customer_phone ?? '',
          customerEmail: label.customer_email ?? '',
        });
      })
      .catch(() => { /* keep the order-list values; printing reports the reason */ });
    return () => { cancelled = true; };
  }, [mode, selectedOrderId, orders, merchantBrand.address]);

  /* ------------------------- Validation ------------------------- */
  // Re-compute errors whenever the form changes so the Print button gates correctly.
  const liveErrors = useMemo(
    () => validateForm({ mode, selectedOrderId, fromOrderDraft, manualDraft }),
    [mode, selectedOrderId, fromOrderDraft, manualDraft],
  );
  const isValid = Object.values(liveErrors).every((v) => !v);

  /* ------------------------- Preview data ------------------------- */
  const previewData = useMemo(
    () => (mode === 'existing' && orderLabel
      // The real label, through the same adapter the printout uses.
      ? apiLabelToLabelData(orderLabel)
      : buildPreviewData({ mode, selectedOrderId, orders, fromOrderDraft, manualDraft, merchantBrand })),
    [mode, orderLabel, selectedOrderId, fromOrderDraft, manualDraft, orders, merchantBrand],
  );

  /* ------------------------- Print handler ------------------------- */
  const handlePrint = async () => {
    setSubmitError(null);
    const nextErrors = validateForm({ mode, selectedOrderId, fromOrderDraft, manualDraft });
    setErrors(nextErrors);
    if (Object.values(nextErrors).some((v) => !!v)) return;

    setIsSubmitting(true);
    try {
      let apiLabel: ApiLabel;
      if (mode === 'existing') {
        // Asked again at print time so the label carries the order as it is
        // this second, not as it was when it was picked from the list.
        const { label } = await createLabelForOrder(Number(selectedOrderId));
        apiLabel = label;
        setOrderLabel(label);
      } else {
        const totalAmount = manualDraft.totalAmount.trim() ? Number(manualDraft.totalAmount) : undefined;
        const itemCount = manualDraft.itemCount.trim() ? Math.max(0, Number(manualDraft.itemCount) | 0) : undefined;
        const { label } = await createManualLabel({
          customer_name: manualDraft.customerName.trim(),
          customer_phone: manualDraft.customerPhone.trim() || undefined,
          customer_email: manualDraft.customerEmail.trim() || undefined,
          pickup_address: manualDraft.pickupAddress.trim(),
          dropoff_address: manualDraft.dropoffAddress.trim(),
          order_reference: manualDraft.orderNumber.trim() || undefined,
          priority: manualDraft.priority,
          delivery_type: manualDraft.deliveryType,
          payment_method: manualDraft.paymentMethod,
          weight: manualDraft.weight.trim() || undefined,
          item_count: itemCount,
          total_amount: totalAmount,
          notes: manualDraft.notes.trim() || undefined,
          tags: manualDraft.tags.length ? manualDraft.tags : undefined,
        });
        apiLabel = label;
      }

      // Funnel through the canonical adapter so every new field (printedAt,
      // codAmount, currency, destinationZone, notes, merchant footer) renders
      // identically here and in the Labels list / Orders print flow.
      const labelData = apiLabelToLabelData(apiLabel);
      // Backfill brand fields when the cached merchant brand wasn't loaded in
      // time for the adapter — keeps the printed label from showing "—".
      if (!labelData.merchantName) labelData.merchantName = merchantBrand.name || '';
      if (labelData.merchantTagline == null) labelData.merchantTagline = merchantBrand.tagline;
      if (!labelData.currency) labelData.currency = merchantBrand.currency;
      await printShippingLabels([labelData]);

      // Best-effort: flag the record as printed so it doesn't linger as
      // "Not printed" in the Labels list. The print already happened, so a
      // failure here only surfaces a soft error (mirrors the list flow).
      try {
        await markLabelPrinted(apiLabel.id);
      } catch (markErr) {
        setSubmitError(markErr instanceof Error ? markErr.message : 'Failed to mark label as printed.');
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to create label.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const printDisabled = !isValid || isSubmitting;

  /* ------------------------- Render ------------------------- */
  return (
    <div className={`grid grid-cols-1 gap-6 ${showPreview ? 'lg:grid-cols-2' : ''}`}>
      {/* Left: Form */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <FormHeader showPreview={showPreview} onTogglePreview={() => setShowPreview(v => !v)} />

        <div className="p-5 space-y-5">
          <ModeToggle
            mode={mode}
            onSelect={(next) => { setMode(next); setErrors({}); setSubmitError(null); }}
          />

          {mode === 'existing' ? (
            <FromOrderForm
              orders={orders}
              isLoadingOrders={isLoadingOrders}
              selectedOrderId={selectedOrderId}
              onSelectOrder={setSelectedOrderId}
              fromOrderDraft={fromOrderDraft}
              orderLabel={orderLabel}
              errors={errors}
            />
          ) : (
            <ManualLabelForm
              manualDraft={manualDraft}
              setManualDraft={setManualDraft}
              errors={errors}
              setErrors={setErrors}
            />
          )}

          <PrintLabelButton
            submitError={submitError}
            isSubmitting={isSubmitting}
            printDisabled={printDisabled}
            onPrint={() => { void handlePrint(); }}
          />
        </div>
      </div>

      {/* Right: Live preview — only rendered when the merchant toggles it on. */}
      {showPreview && <LabelPreviewPanel previewData={previewData} mode={mode} isFinal={mode === 'existing' && orderLabel !== null} />}
    </div>
  );
};
