import React, { useCallback, useRef } from 'react';
import {
  updateOrderStatus as apiUpdateOrderStatus,
  deleteOrder as apiDeleteOrder,
  restoreOrder as apiRestoreOrder,
  bulkDeleteOrders as apiBulkDeleteOrders,
  bulkRestoreOrders as apiBulkRestoreOrders,
  bulkImportOrders,
  newBulkImportKey,
  publishDraft as apiPublishDraft,
  type CreateOrderPayload,
} from '../../../../services/orders';
import type { DataTableApi } from '../../../../components/common/DataTable';
import type { DummyOrder, OrderStatus, AvailableDriver, CSVPreviewRow } from '../types';
import { STATUS_CONFIG, canTransition, STATUS_FLOW, BULK_IMPORT_ORIGIN } from '../constants';
import { isImmediateStorePickup, isStorePickupOrder } from '../fulfillment';
import { apiOrderToDummy } from '../apiOrderToDummy';
import { csvDataLines, parseCsvLine } from '../../../../utils/csv';
import { stripRowPrefix } from '../../../../utils/importReason';
import { printShippingLabels, apiLabelToLabelData } from '../../scanner/components/ShippingLabel';
import { printInvoices, dummyOrderToInvoiceData } from '../../scanner/components/Invoice';
import { getCachedMerchantBrand } from '../../../../services/merchantBrand';
import { createLabelForOrder, markLabelPrinted } from '../../../../services/labels';
import { errorToast, type ToastState } from './toast';
import { normalizeImportedPhone } from '../../../../utils/importPhone';
import useMerchantCountry from '../../../../utils/useMerchantCountry';

interface UseOrderActionsArgs {
  allOrders: DummyOrder[];
  setAllOrders: React.Dispatch<React.SetStateAction<DummyOrder[]>>;
  setSelectedOrders: React.Dispatch<React.SetStateAction<DummyOrder[]>>;
  setTrashedOrderCount: React.Dispatch<React.SetStateAction<number>>;
  setDetailOrder: React.Dispatch<React.SetStateAction<DummyOrder | null>>;
  setAssignOrder: React.Dispatch<React.SetStateAction<DummyOrder | null>>;
  setCancelOrder: React.Dispatch<React.SetStateAction<DummyOrder | null>>;
  setFailOrder: React.Dispatch<React.SetStateAction<DummyOrder | null>>;
  setToast: React.Dispatch<React.SetStateAction<ToastState>>;
  setCsvPreview: React.Dispatch<React.SetStateAction<CSVPreviewRow[] | null>>;
  setCsvRejections: React.Dispatch<React.SetStateAction<CsvImportRejection[]>>;
  setPrintingLabelOrderId: React.Dispatch<React.SetStateAction<string | null>>;
  detailOrder: DummyOrder | null;
  availableDrivers: AvailableDriver[];
  gridApi: DataTableApi | null;
  csvPreview: CSVPreviewRow[] | null;
  selectedOrders: DummyOrder[];
  loadOrders: (opts?: { silent?: boolean }) => Promise<void>;
}

/** One row the server refused during a bulk import, with its 1-based
 *  source-CSV row number when the failure is row-specific (null for a
 *  batch-level failure). Kept in state — not only in a toast — so the
 *  merchant can actually verify what failed after the toast is gone
 *  (item 39: "the notification gives no way to verify"). */
export interface CsvImportRejection {
  row: number | null;
  reason: string;
}

export function useOrderActions(args: UseOrderActionsArgs) {
  const {
    allOrders, setAllOrders, setSelectedOrders, setTrashedOrderCount,
    setDetailOrder, setAssignOrder, setCancelOrder, setFailOrder,
    setToast, setCsvPreview, setCsvRejections, setPrintingLabelOrderId,
    detailOrder, availableDrivers, gridApi, csvPreview, selectedOrders, loadOrders,
  } = args;

  // Merchant dial code, for rebuilding phone numbers a spreadsheet stripped
  // of their "+" (see utils/importPhone).
  const { country: merchantCountry } = useMerchantCountry();
  const dialCode = merchantCountry?.phone_code ?? null;

  // Idempotency key for the file currently in the preview — new per upload,
  // reused on every Import retry so a batch the server already finished is
  // never created twice.
  const csvBatchKeyRef = useRef<string>('');

  const handleStatusUpdate = useCallback(async (orderId: string, newStatus: OrderStatus, cancelReason?: string) => {
    const existing = allOrders.find(o => o.id === orderId);
    if (!existing) return;
    // A delivery order can't move into a driver stage without a courier —
    // "Picked up" / "On the way" / "Delivered" / "Failed" only make sense once
    // a driver is assigned. Block it defensively (a stale dropdown, a bulk
    // action, or any other caller) so an order can't read "Picked up" while it
    // still has no driver. Store pickup has no driver leg, so it's exempt (its
    // own lifecycle is whitelisted below).
    const driverStages: OrderStatus[] = ['picked_up', 'in_transit', 'delivered', 'failed'];
    if (!isStorePickupOrder(existing) && !existing.driver && driverStages.includes(newStatus)) {
      setToast(errorToast(`Assign a driver before moving this order to ${STATUS_CONFIG[newStatus].label}.`));
      return;
    }
    // Store pickup has no driver flow — the customer collects at the counter,
    // so a pending non-scheduled pickup can go straight to delivered ("mark
    // collected"). That jump isn't in the driver-flow VALID_TRANSITIONS, so
    // allow it explicitly here. The backend accepts the direct status update
    // (it stamps delivered_at and credits no payout — there's no courier).
    const isPickupCollected = newStatus === 'delivered' && existing.status === 'pending' && isImmediateStorePickup(existing);
    // Store-pickup orders have no driver leg, so they walk their own 3-stage
    // lifecycle — Preparing (pending/assigned) → Ready for pickup (picked_up) →
    // Picked up (delivered). Those jumps aren't in the driver-flow
    // VALID_TRANSITIONS, so allow them here (the inline status dropdown offers
    // exactly this set). The backend accepts the direct update.
    const isPickupStage = isStorePickupOrder(existing) && (
      ((existing.status === 'pending' || existing.status === 'assigned') && (newStatus === 'picked_up' || newStatus === 'delivered')) ||
      ((existing.status === 'picked_up' || existing.status === 'in_transit') && newStatus === 'delivered')
    );
    // Allow jumping ahead on the canonical lifecycle (e.g. Driver assigned →
    // Delivered) so the inline status dropdown can offer every forward stage
    // the detail-page stepper shows — not just the immediate next one. The
    // backend accepts the direct status update; lifecycle stamps are back-filled
    // below.
    const fromIdx = STATUS_FLOW.indexOf(existing.status);
    const toIdx = STATUS_FLOW.indexOf(newStatus);
    const isForwardFlow = fromIdx !== -1 && toIdx !== -1 && toIdx > fromIdx;
    if (!canTransition(existing.status, newStatus) && !isPickupCollected && !isPickupStage && !isForwardFlow) return;

    // Optimistic local update so the UI feels snappy; we roll back on API error.
    const optimisticUpdatedAt = new Date();
    const nextTimeline = [...existing.timeline, {
      id: `upd_${Date.now()}`,
      action: `Status changed to ${STATUS_CONFIG[newStatus].label}`,
      actor: 'Merchant',
      timestamp: optimisticUpdatedAt,
      type: 'status' as const,
    }];
    setAllOrders(prev => prev.map(o => {
      if (o.id !== orderId) return o;
      const next: DummyOrder = { ...o, status: newStatus, updatedAt: optimisticUpdatedAt, timeline: nextTimeline };
      if (newStatus === 'cancelled' && cancelReason) next.cancelReason = cancelReason;
      if (newStatus === 'delivered') next.deliveryTime = new Date();
      if (newStatus === 'pending' && o.status === 'failed') { next.failureReason = null; next.failureNotes = null; }
      // Lifecycle stamps — record the moment of each transition so the
      // Lifecycle panel can show phase durations. Only set if not already
      // present so a re-transition (e.g. failed → pending → assigned)
      // preserves the original dispatch time.
      if (newStatus === 'assigned' && !next.assignedAt) next.assignedAt = optimisticUpdatedAt;
      if (newStatus === 'picked_up' && !next.pickedUpAt) next.pickedUpAt = optimisticUpdatedAt;
      // `in_transit` still back-fills the pickup stamp as a monotonic safety-net
      // in case a status ever lands here without a discrete pickup step (e.g. a
      // bulk skip) — you can't be on the way without having picked up.
      if (newStatus === 'in_transit') {
        if (!next.pickedUpAt) next.pickedUpAt = optimisticUpdatedAt;
        if (!next.inTransitAt) next.inTransitAt = optimisticUpdatedAt;
      }
      // Delivering straight from an earlier stage (a forward jump in the
      // dropdown) — back-fill the skipped lifecycle stamps so the Lifecycle
      // panel stays monotonic (you can't be delivered without having been
      // assigned / picked up / on the way).
      if (newStatus === 'delivered') {
        if (!next.assignedAt) next.assignedAt = optimisticUpdatedAt;
        if (!next.pickedUpAt) next.pickedUpAt = optimisticUpdatedAt;
        if (!next.inTransitAt) next.inTransitAt = optimisticUpdatedAt;
      }
      if ((newStatus === 'delivered' || newStatus === 'failed' || newStatus === 'cancelled') && !next.completedAt) {
        next.completedAt = optimisticUpdatedAt;
      }
      return next;
    }));
    if (detailOrder?.id === orderId) setDetailOrder(prev => prev ? { ...prev, status: newStatus, cancelReason: newStatus === 'cancelled' && cancelReason ? cancelReason : prev.cancelReason, updatedAt: optimisticUpdatedAt } : null);

    try {
      const { order } = await apiUpdateOrderStatus(Number(orderId), {
        // A draft can't reach here (canTransition('draft', …) is false), so
        // narrow off the 'draft' member the status endpoint doesn't accept.
        status: newStatus as Exclude<OrderStatus, 'draft'>,
        ...(newStatus === 'cancelled' && cancelReason ? { cancel_reason: cancelReason } : {}),
      });
      const mapped = apiOrderToDummy(order);
      // Keep whichever lifecycle stamp we already have — the optimistic one set
      // at the click instant, or the real per-stage timestamp the backend now
      // returns. Spreading `mapped` raw could otherwise null a stamp the
      // response didn't carry for this particular transition.
      setAllOrders(prev => prev.map(o => o.id === orderId ? {
        ...o,
        ...mapped,
        timeline: nextTimeline,
        cancelReason: o.cancelReason ?? mapped.cancelReason,
        assignedAt: o.assignedAt ?? mapped.assignedAt ?? null,
        pickedUpAt: o.pickedUpAt ?? mapped.pickedUpAt ?? null,
        inTransitAt: o.inTransitAt ?? mapped.inTransitAt ?? null,
        completedAt: o.completedAt ?? mapped.completedAt ?? null,
      } : o));
      setToast(`Order marked as ${STATUS_CONFIG[newStatus].label}`);
    } catch (err) {
      // Roll back to the pre-change row on failure — fresh fetch covers any
      // server-side state drift.
      const message = err instanceof Error ? err.message : 'Status change failed';
      setToast(errorToast(`Could not update status: ${message}`));
      void loadOrders({ silent: true });
    }
  }, [allOrders, detailOrder, loadOrders, setAllOrders, setDetailOrder, setToast]);

  const handleBulkStatus = useCallback(async (status: OrderStatus) => {
    const eligible = selectedOrders.filter(o => canTransition(o.status, status));
    // None of the selected orders can legally reach this status — tell the
    // operator instead of silently running an empty Promise.allSettled.
    if (eligible.length === 0) {
      setToast(errorToast(`No selected orders can move to ${STATUS_CONFIG[status].label}.`));
      return;
    }
    // Fire the requests in parallel so bulk transitions don't chain through
    // ~300 ms of sequential latency per row.
    await Promise.allSettled(eligible.map(o => handleStatusUpdate(o.id, status)));
    setSelectedOrders([]); gridApi?.deselectAll();
  }, [selectedOrders, handleStatusUpdate, gridApi, setSelectedOrders, setToast]);

  /**
   * Archive a batch of orders (soft delete — restorable from the Archived
   * list). Optimistic remove from the active list; on failure we reload to
   * reconcile. Bumps the archived count so the kebab badge reflects the new
   * size right away. Mirrors the pattern used in DriversView / CustomersView.
   */
  const moveOrdersToTrash = useCallback(async (orderIds: string[]) => {
    if (orderIds.length === 0) return;
    const ids = [...orderIds];
    const previous = allOrders.filter(o => ids.includes(o.id));
    setAllOrders(prev => prev.filter(o => !ids.includes(o.id)));
    setDetailOrder(prev => prev && ids.includes(prev.id) ? null : prev);
    setSelectedOrders([]); gridApi?.deselectAll();
    try {
      if (ids.length === 1) {
        await apiDeleteOrder(Number(ids[0]));
      } else {
        await apiBulkDeleteOrders(ids.map(Number));
      }
      setTrashedOrderCount(c => c + ids.length);
      setToast(`${ids.length} order${ids.length === 1 ? '' : 's'} archived`);
    } catch (err) {
      setAllOrders(prev => [...previous, ...prev.filter(o => !ids.includes(o.id))]);
      setToast(errorToast(err instanceof Error ? err.message : 'Could not archive.'));
    }
  }, [allOrders, gridApi, setAllOrders, setDetailOrder, setSelectedOrders, setToast, setTrashedOrderCount]);

  const restoreOrdersFromTrash = useCallback(async (orderIds: string[]) => {
    if (orderIds.length === 0) return;
    const ids = [...orderIds];
    const previous = allOrders.filter(o => ids.includes(o.id));
    setAllOrders(prev => prev.filter(o => !ids.includes(o.id)));
    setSelectedOrders([]); gridApi?.deselectAll();
    try {
      if (ids.length === 1) {
        await apiRestoreOrder(Number(ids[0]));
      } else {
        await apiBulkRestoreOrders(ids.map(Number));
      }
      setTrashedOrderCount(c => Math.max(0, c - ids.length));
      setToast(`${ids.length} order${ids.length === 1 ? '' : 's'} restored`);
    } catch (err) {
      setAllOrders(prev => [...previous, ...prev.filter(o => !ids.includes(o.id))]);
      setToast(errorToast(err instanceof Error ? err.message : 'Could not restore.'));
    }
  }, [allOrders, gridApi, setAllOrders, setSelectedOrders, setToast, setTrashedOrderCount]);

  // Permanent deletion was removed on purpose: merchants may only cancel and
  // archive orders. Archived (soft-deleted) orders stay restorable forever.

  const handleAssignDriver = useCallback(async (orderId: string, driverId: string) => {
    const driver = availableDrivers.find(d => d.id === driverId);
    if (!driver) return;
    const driverRef = { id: driver.id, name: driver.name, avatar: driver.avatar };

    // Optimistic — the row and the open detail modal (if any) both flip to
    // "assigned" immediately. A failed API call rolls the row back on refetch.
    const optimisticUpdatedAt = new Date();
    setAllOrders(prev => prev.map(o => {
      if (o.id !== orderId) return o;
      const updated: DummyOrder = { ...o, driver: driverRef, status: 'assigned' as OrderStatus, updatedAt: optimisticUpdatedAt };
      updated.timeline = [...o.timeline, { id: `asgn_${Date.now()}`, action: `Assigned to ${driver.name}`, actor: 'Merchant', timestamp: optimisticUpdatedAt, type: 'assignment' }];
      return updated;
    }));
    setAssignOrder(null);
    if (detailOrder?.id === orderId) setDetailOrder(prev => prev ? { ...prev, driver: driverRef, status: 'assigned' as OrderStatus } : null);

    try {
      const { order } = await apiUpdateOrderStatus(Number(orderId), {
        status: 'assigned',
        driver_id: Number(driverId),
        driver_name: driver.name,
      });
      const mapped = apiOrderToDummy(order);
      setAllOrders(prev => prev.map(o => o.id === orderId ? { ...o, ...mapped } : o));
      setToast(`Driver ${driver.name} assigned`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Assignment failed';
      setToast(errorToast(`Could not assign driver: ${message}`));
      void loadOrders({ silent: true });
    }
  }, [availableDrivers, detailOrder, loadOrders, setAllOrders, setAssignOrder, setDetailOrder, setToast]);

  const handleFailOrder = useCallback(async (orderId: string, reason: string, notes: string) => {
    const existing = allOrders.find(o => o.id === orderId);
    if (!existing || !canTransition(existing.status, 'failed')) return;

    const optimisticUpdatedAt = new Date();
    setAllOrders(prev => prev.map(o => {
      if (o.id !== orderId) return o;
      const updated: DummyOrder = { ...o, status: 'failed' as OrderStatus, updatedAt: optimisticUpdatedAt, failureReason: reason, failureNotes: notes || null, attemptCount: o.attemptCount + 1 };
      updated.timeline = [...o.timeline, { id: `fail_${Date.now()}`, action: `Delivery failed: ${reason}`, actor: 'Merchant', timestamp: optimisticUpdatedAt, type: 'status' as const }];
      return updated;
    }));
    if (detailOrder?.id === orderId) setDetailOrder(prev => prev ? { ...prev, status: 'failed' as OrderStatus, failureReason: reason, failureNotes: notes || null, attemptCount: prev.attemptCount + 1, updatedAt: optimisticUpdatedAt } : null);
    setFailOrder(null);

    try {
      await apiUpdateOrderStatus(Number(orderId), {
        status: 'failed',
        failure_reason: reason,
        failure_notes: notes || undefined,
      });
      setToast('Order marked as failed');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Fail mark failed';
      setToast(errorToast(`Could not mark as failed: ${message}`));
      void loadOrders({ silent: true });
    }
  }, [allOrders, detailOrder, loadOrders, setAllOrders, setDetailOrder, setFailOrder, setToast]);

  const parseCSVForPreview = useCallback((text: string) => {
    // Blank and delimiter-only lines (",,,,", common at the tail of a
    // spreadsheet export) are dropped here, so they are neither counted nor
    // shown as rows full of "missing field" errors. CRLF-safe too.
    const lines = csvDataLines(text);
    if (lines.length < 2) return;
    // Quote-aware parsing via the shared parser (utils/csv). The old
    // `line.split(',')` shifted every column when a field held a comma — e.g.
    // an address like "123 Main St, Apt 4" — silently corrupting the import.
    const headers = parseCsvLine(lines[0]);
    const rows: CSVPreviewRow[] = lines.slice(1).map((line, idx) => {
      const values = parseCsvLine(line);
      const data: Record<string, string> = {};
      headers.forEach((h, i) => { data[h] = values[i] || ''; });
      const errors: string[] = [];
      if (!data.customer_name) errors.push('Missing customer name');
      if (!data.customer_phone) {
        errors.push('Missing phone');
      } else {
        // Rebuild the E.164 number the API requires, or flag a cell Excel
        // damaged (8.80E+12) — one bad phone would otherwise reject the
        // whole all-or-nothing batch with a server error.
        const phone = normalizeImportedPhone(data.customer_phone, dialCode);
        if (phone.error) errors.push(phone.error);
        else data.customer_phone = phone.phone ?? '';
      }
      if (!data.address) errors.push('Missing address');
      // 1-based data-row number (the header is not a row), so the preview's
      // "#" column and any "Row N" error start at 1.
      return { row: idx + 1, data, errors };
    });
    csvBatchKeyRef.current = newBulkImportKey();
    // A new file starts clean — the previous file's failure list must
    // not sit under a fresh preview.
    setCsvRejections([]);
    setCsvPreview(rows);
  }, [setCsvPreview, setCsvRejections, dialCode]);

  /**
   * Persist a confirmed CSV batch through the same backend path the
   * Deliveries bulk import uses (`bulkImportOrders` → POST
   * /platform/merchant/orders/bulk). The previous implementation only
   * built throwaway client-side `DummyOrder` rows and prepended them
   * locally, so the next poll/refetch wiped the imported orders. Now the
   * survivors are mapped to `CreateOrderPayload`s, POSTed as one batch,
   * and `loadOrders()` pulls back the real server-issued rows (ids,
   * order numbers, tracking tokens). Per-row failures and 429 rate-limits
   * are surfaced via the toast instead of a false "imported" message.
   */
  const handleCsvConfirm = useCallback(async (onBatchImportsComplete: (count: number, status: 'completed' | 'failed') => void) => {
    if (!csvPreview) return;
    const validRows = csvPreview.filter(r => r.errors.length === 0);
    if (validRows.length === 0) {
      onBatchImportsComplete(0, 'failed');
      setToast(errorToast('No valid rows to import.'));
      return;
    }

    // Map each validated preview row to the backend's CreateOrderPayload
    // shape — mirroring the Deliveries bulk-import mapping (customer_*
    // fields, a synthesized placeholder item line when the CSV carries no
    // itemised data, order_origin tag) so both import paths land identical
    // orders. The backend re-issues the real order number + tracking token,
    // so we never fabricate those here.
    const payloads: CreateOrderPayload[] = validRows.map((r) => {
      const d = r.data;
      const quantity = parseInt(d.quantity, 10) || 1;
      const price = parseFloat(d.price) || 0;
      const paymentRaw = (d.payment_method || '').toLowerCase();
      const paymentMethod = (['cash', 'card', 'online', 'other'].includes(paymentRaw)
        ? paymentRaw
        : 'cash') as CreateOrderPayload['payment_method'];
      const priorityRaw = (d.priority || '').toLowerCase();
      const priority = (['normal', 'high', 'urgent'].includes(priorityRaw)
        ? priorityRaw
        : undefined) as CreateOrderPayload['priority'];
      return {
        customer_name: d.customer_name || 'Unknown',
        customer_email: d.customer_email || undefined,
        customer_phone: d.customer_phone || undefined,
        customer_address: d.address || undefined,
        payment_method: paymentMethod,
        delivery_type: d.delivery_type || 'standard',
        notes: d.notes || undefined,
        items: [{ name: d.item_name || 'Imported order', quantity, price }],
        priority,
        order_origin: BULK_IMPORT_ORIGIN,
      };
    });

    try {
      const response = await bulkImportOrders(payloads, csvBatchKeyRef.current || undefined);

      // 429 — per-tenant rate limit. Surface the retry window instead of
      // reporting a false success.
      if (response.retry_after !== undefined && !response.success) {
        onBatchImportsComplete(0, 'failed');
        setToast(errorToast(`Too many bulk imports. Try again in ${response.retry_after}s.`));
        return;
      }

      if (response.success) {
        const count = response.data.summary?.created ?? response.data.created.length;
        onBatchImportsComplete(count, 'completed');
        setCsvRejections([]);
        setCsvPreview(null);
        const skipped = csvPreview.length - validRows.length;
        setToast(`${count} order${count === 1 ? '' : 's'} saved as draft${count === 1 ? '' : 's'}. Review and publish ${count === 1 ? 'it' : 'them'} below.${
          skipped > 0 ? ` ${skipped} row${skipped === 1 ? '' : 's'} with errors ${skipped === 1 ? 'was' : 'were'} skipped.` : ''
        }`);
        // Refresh out-of-band: the import already succeeded, so a transient
        // refetch failure must not fall into the catch below and overwrite the
        // success toast with an error (which would bait a duplicate re-import).
        // The list also self-heals on the next 20s poll.
        loadOrders().catch(() => { /* next poll refreshes */ });
        return;
      }

      // 422 — validation failure or an all-or-nothing transaction rollback.
      // Nothing landed, so mark the batch-import row failed (it would otherwise
      // hang in "processing") and keep EVERY per-row reason in the rejection
      // panel under the preview — the old behaviour toasted only the first
      // row's reason, which vanished in seconds and left the merchant no way
      // to verify what failed (item 39). The toast stays as the summary.
      // The preview stays up so the merchant can fix the CSV and retry.
      onBatchImportsComplete(0, 'failed');
      const rejected = response.data.rejected;
      if (rejected.length > 0) {
        // index === -1 is a batch-level failure; otherwise map it back to
        // the source CSV line number for a legible message.
        setCsvRejections(rejected.map((r) => ({
          row: r.index >= 0 ? (validRows[r.index]?.row ?? null) : null,
          // The API's own "Row N:" prefix counts the rows sent, not the file's
          // lines — the row number shown here comes from the source line.
          reason: stripRowPrefix(r.reason),
        })));
        const first = rejected[0];
        const firstRow = first.index >= 0 ? validRows[first.index]?.row : undefined;
        const firstReason = firstRow !== undefined ? `Row ${firstRow}: ${stripRowPrefix(first.reason)}` : first.reason;
        setToast(errorToast(rejected.length === 1
          ? `Import failed. ${firstReason}`
          : `${rejected.length} rows could not be imported — full list below the preview.`));
      } else {
        setCsvRejections([{ row: null, reason: response.message || 'Bulk import failed.' }]);
        setToast(errorToast(response.message || 'Bulk import failed.'));
      }
    } catch (err) {
      onBatchImportsComplete(0, 'failed');
      const message = err instanceof Error ? err.message : 'Bulk import failed.';
      setCsvRejections([{ row: null, reason: message }]);
      setToast(errorToast(message));
    }
  }, [csvPreview, loadOrders, setCsvPreview, setCsvRejections, setToast]);

  /**
   * Print a shipping label for an order using the canonical API-backed pipeline.
   * Same code path the Labels tab uses (apiLabelToLabelData + printShippingLabels +
   * markLabelPrinted) so the printed PDF is byte-identical and the label disappears
   * from the Labels tab's default "not printed" view as soon as printing finishes.
   *
   * The for-order endpoint is idempotent on the backend (LabelService::storeForOrder
   * returns the existing label or creates a new one), so this is safe to call
   * repeatedly — it always lands on the same canonical row.
   */
  /**
   * Open a print window for a one-page A4 invoice. Skips the preview modal so
   * the merchant can fire it straight from the row — same trip the Labels tab
   * shortcut takes. The merchant brand is read from the in-memory cache so the
   * From block carries the merchant's address / contact info.
   */
  const printInvoiceForOrder = useCallback(async (order: DummyOrder) => {
    try {
      const data = dummyOrderToInvoiceData(order, getCachedMerchantBrand());
      await printInvoices([data]);
    } catch (err) {
      setToast(errorToast(err instanceof Error ? err.message : 'Failed to open invoice print window.'));
    }
  }, [setToast]);

  const printLabelForOrder = useCallback(async (order: DummyOrder) => {
    const orderIdNum = Number(order.id);
    if (!Number.isFinite(orderIdNum)) {
      setToast(errorToast('Cannot print label for this order.'));
      return;
    }
    setPrintingLabelOrderId(order.id);
    try {
      const { label } = await createLabelForOrder(orderIdNum);
      // Open the print window inside the user gesture — browsers block popups
      // triggered after an awaited promise, so this must come immediately after
      // we have the label data, not after markLabelPrinted.
      await printShippingLabels([apiLabelToLabelData(label)]);
      try {
        await markLabelPrinted(label.id);
      } catch {
        // Print already happened; if marking fails, the label tab will still
        // surface the row as not-printed. Surface a soft warning rather than
        // failing the whole flow.
        setToast(errorToast('Label printed, but failed to update print status.'));
        return;
      }
      setToast(`Label ${label.label_number} printed.`);
    } catch (err) {
      setToast(errorToast(err instanceof Error ? err.message : 'Failed to print label.'));
    } finally {
      setPrintingLabelOrderId(null);
    }
  }, [setPrintingLabelOrderId, setToast]);

  const handleConfirmCancel = useCallback((orderId: string, reason: string) => {
    void handleStatusUpdate(orderId, 'cancelled', reason);
    setCancelOrder(null);
  }, [handleStatusUpdate, setCancelOrder]);

  /**
   * Publish a draft order — flips it live (the backend re-runs the
   * dispatch/charge/notify effects the draft skipped) then refetches so the row
   * moves out of the Draft tab into the active list. 409 if it isn't a draft.
   */
  const handlePublishDraft = useCallback(async (orderId: string) => {
    try {
      await apiPublishDraft(Number(orderId));
      await loadOrders();
      setToast('Draft published and routed to dispatch.');
    } catch (err) {
      setToast(errorToast(err instanceof Error ? err.message : 'Could not publish the draft.'));
    }
  }, [loadOrders, setToast]);

  return {
    handleStatusUpdate,
    handleBulkStatus,
    moveOrdersToTrash,
    restoreOrdersFromTrash,
    handleAssignDriver,
    handleFailOrder,
    parseCSVForPreview,
    handleCsvConfirm,
    printInvoiceForOrder,
    printLabelForOrder,
    handleConfirmCancel,
    handlePublishDraft,
  };
}
