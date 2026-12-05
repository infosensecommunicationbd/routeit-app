import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  fetchOrder,
  createOrder,
  updateOrderStatus as apiUpdateOrderStatus,
  updateOrderDetails,
  publishDraft as apiPublishDraft,
  type Order as ApiOrder,
} from '../../../services/orders';
import { fetchDrivers, isAssignableDriver } from '../../../services/drivers';
import { canDo, usePermissionsVersion } from '../layout/permissions';
import { getCachedMerchantBrand } from '../../../services/merchantBrand';
import { createLabelForOrder, markLabelPrinted } from '../../../services/labels';
import { printInvoices, dummyOrderToInvoiceData } from '../scanner/components/Invoice';
import { printShippingLabels, apiLabelToLabelData } from '../scanner/components/ShippingLabel';
import { apiOrderToDummy } from './apiOrderToDummy';
import { apiDriverToAvailable } from './apiDriverToAvailable';
import { OrderDetailModal } from './dialogs/OrderDetailModal';
import { ReassignDriverModal, type ReassignDriverCandidate } from '../../../components/common/ReassignDriverModal';
import { FailedDeliveryDialog } from './dialogs/FailedDeliveryDialog';
import type { DummyOrder, OrderStatus, AvailableDriver } from './types';
import { OrdersToast } from './main/components/OrdersToast';
import { errorToast, type ToastState } from './main/toast';
import { orderStatusLabelFor } from '../../../services/orderStatus';
import { isStorePickupOrder } from './fulfillment';
import { classifyOrderLoadError, type OrderLoadErrorKind } from './loadErrorKind';

const OrderDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [order, setOrder] = useState<DummyOrder | null>(null);
  const [drivers, setDrivers] = useState<AvailableDriver[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadErrorKind, setLoadErrorKind] = useState<OrderLoadErrorKind>('failed');
  const [toast, setToast] = useState<ToastState>(null);

  const [assignTarget, setAssignTarget] = useState<DummyOrder | null>(null);
  const [failTarget, setFailTarget] = useState<DummyOrder | null>(null);
  const [printingLabel, setPrintingLabel] = useState(false);

  const orderApiId = id ? Number(id) : NaN;

  const reload = useCallback(async () => {
    if (!Number.isFinite(orderApiId)) {
      setLoadError('Invalid order id');
      setLoadErrorKind('not_found');
      setIsLoading(false);
      return;
    }
    try {
      const { order: apiOrder } = await fetchOrder(orderApiId);
      setOrder(apiOrderToDummy(apiOrder));
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load order');
      setLoadErrorKind(classifyOrderLoadError(err));
    } finally {
      setIsLoading(false);
    }
  }, [orderApiId]);

  useEffect(() => {
    setIsLoading(true);
    void reload();
  }, [reload]);

  // Re-render on a permissions refresh so the actions follow the role.
  usePermissionsVersion();

  useEffect(() => {
    // Only roles that can assign (or read drivers) load the roster.
    if (!canDo('viewDriverRoster')) return undefined;
    let cancelled = false;
    // assignable: the detail-page reassign roster must never offer a blocked,
    // unverified, or archived driver (isAssignableDriver documents why).
    fetchDrivers({ per_page: 100, assignable: true })
      .then((r) => { if (!cancelled) setDrivers(r.drivers.filter(isAssignableDriver).map(apiDriverToAvailable)); })
      .catch(() => { if (!cancelled) setDrivers([]); });
    return () => { cancelled = true; };
  }, []);

  // Keep the browser tab title in sync with the loaded order reference so
  // the merchant can identify the tab without looking at the URL.
  useEffect(() => {
    if (order?.orderNumber) {
      // The stored number may already start with "#": show exactly one.
      document.title = `Order #${order.orderNumber.replace(/^#+/, '')} · Routeit`;
    } else {
      document.title = 'Order · Routeit';
    }
    return () => { document.title = 'Routeit'; };
  }, [order?.orderNumber]);

  // Legacy ?edit=1 deep links now forward to the full edit wizard (same
  // UX as Add order) instead of the old inline edit mode.
  useEffect(() => {
    if (searchParams.get('edit') === '1' && order) {
      navigate(`/dashboard/orders/${order.id}/edit`, { replace: true });
    }
  }, [searchParams, order, navigate]);

  /* ----- Handlers ----- */

  const handleStatusUpdate = useCallback(async (orderId: string, newStatus: OrderStatus) => {
    try {
      // A draft never reaches this status-change handler, so narrow off the
      // 'draft' member the status-update endpoint doesn't accept.
      await apiUpdateOrderStatus(Number(orderId), { status: newStatus as Exclude<OrderStatus, 'draft'> });
      await reload();
      // Same wording as the status badge and the action button (store-pickup
      // aware), never the raw token.
      const label = orderStatusLabelFor(newStatus, { storePickup: order ? isStorePickupOrder(order) : false });
      setToast(`Order marked as ${label.charAt(0).toLowerCase()}${label.slice(1)}`);
    } catch (err) {
      setToast(errorToast(err instanceof Error ? err.message : 'Status update failed'));
    }
  }, [reload, order]);

  const handleAssignDriver = useCallback(async (driver: ReassignDriverCandidate) => {
    if (!order) return;
    try {
      await apiUpdateOrderStatus(Number(order.id), {
        status: 'assigned',
        driver_id: Number(driver.id),
        driver_name: driver.name,
      });
      setAssignTarget(null);
      await reload();
      setToast(`Driver ${driver.name} assigned`);
    } catch (err) {
      setToast(errorToast(err instanceof Error ? err.message : 'Assignment failed'));
      throw err;
    }
  }, [order, reload]);

  const handlePublish = useCallback(async () => {
    if (!order || order.status !== 'draft') return;
    try {
      await apiPublishDraft(Number(order.id));
      await reload();
      setToast('Draft published — the order is now live');
    } catch (err) {
      setToast(errorToast(err instanceof Error ? err.message : 'Publish failed'));
    }
  }, [order, reload]);

  const handleFailOrder = useCallback(async (reason: string, notes?: string) => {
    if (!order) return;
    try {
      await apiUpdateOrderStatus(Number(order.id), {
        status: 'failed',
        failure_reason: reason,
        failure_notes: notes ?? null,
      });
      setFailTarget(null);
      await reload();
      setToast('Order marked failed');
    } catch (err) {
      setToast(errorToast(err instanceof Error ? err.message : 'Mark failed failed'));
    }
  }, [order, reload]);

  const handleDuplicate = useCallback(async (o: DummyOrder) => {
    // Only forward phone numbers that satisfy the merchant order validator's
    // E.164 rule (^\+[0-9]{7,16}$). Customer-placed orders can store looser
    // recipient / customer phones (that flow validates them as
    // nullable|string|max:30), and re-submitting one raw would 422 the whole
    // duplicate. Drop a non-conforming number instead of failing the copy.
    const e164 = (p: string | null | undefined) => (p && /^\+[0-9]{7,16}$/.test(p) ? p : undefined);
    // Same idea for email: a phone-only customer can carry a malformed recipient
    // email the backend stored unvalidated (dropoff email has no format rule),
    // which would 422 the merchant `email` rule on customer_email. Drop it if it
    // isn't a plausible address rather than fail the whole duplicate.
    const validEmail = (e: string | null | undefined) => (e && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : undefined);
    try {
      const { order: apiOrder }: { order: ApiOrder } = await createOrder({
        customer_name: o.customer.name,
        customer_email: validEmail(o.customer.email),
        customer_phone: e164(o.customer.phone),
        customer_address: o.customer.address || undefined,
        payment_method: o.paymentMethod,
        delivery_type: o.deliveryType,
        notes: o.notes || undefined,
        priority: o.priority,
        tags: o.tags.length ? [...o.tags] : undefined,
        // Forward the original's priced fee + coordinates + COD so the
        // backend reprices the duplicate identically instead of falling
        // back to the per-type base rate (it otherwise reprices with ~0
        // distance because no coords were sent).
        delivery_fee: o.deliveryFee,
        pickup_address: o.pickup?.address || undefined,
        pickup_lat: o.pickup?.lat ?? undefined,
        pickup_lng: o.pickup?.lng ?? undefined,
        cod_amount: o.codAmount ?? undefined,
        dropoffs: (o.stops.length ? o.stops : [{
          fullName: o.customer.name, phone: o.customer.phone, email: o.customer.email,
          address: o.dropoff?.address ?? o.customer.address ?? '',
          lat: o.dropoff?.lat ?? null, lng: o.dropoff?.lng ?? null,
          notes: null, dropoffType: null, proofRequired: false, scheduledAt: null,
        }]).map(s => ({
          full_name: s.fullName || undefined, phone: e164(s.phone), email: s.email || undefined,
          address: s.address, lat: s.lat ?? undefined, lng: s.lng ?? undefined,
        })),
        items: o.items.length > 0 ? o.items.map(i => ({
          name: i.name, quantity: i.quantity, price: i.price,
        })) : [{ name: 'Duplicated order', quantity: 1, price: Math.max(0, o.subtotal) }],
      });
      navigate(`/dashboard/orders/${apiOrder.id}`);
    } catch (err) {
      setToast(errorToast(err instanceof Error ? err.message : 'Duplicate failed'));
    }
  }, [navigate]);

  const handlePrintInvoice = useCallback(async (o: DummyOrder) => {
    try {
      const data = dummyOrderToInvoiceData(o, getCachedMerchantBrand());
      await printInvoices([data]);
    } catch (err) {
      setToast(errorToast(err instanceof Error ? err.message : 'Failed to open invoice print window.'));
    }
  }, []);

  const handlePrintLabel = useCallback(async (o: DummyOrder) => {
    const orderIdNum = Number(o.id);
    if (!Number.isFinite(orderIdNum)) {
      setToast(errorToast('Cannot print label for this order.'));
      return;
    }
    if (printingLabel) return;
    setPrintingLabel(true);
    try {
      const { label } = await createLabelForOrder(orderIdNum);
      await printShippingLabels([apiLabelToLabelData(label)]);
      try {
        await markLabelPrinted(label.id);
      } catch {
        setToast(errorToast('Label printed, but failed to update print status.'));
        return;
      }
      setToast(`Label ${label.label_number} printed.`);
    } catch (err) {
      setToast(errorToast(err instanceof Error ? err.message : 'Failed to print label.'));
    } finally {
      setPrintingLabel(false);
    }
  }, [printingLabel]);

  const handleTagUpdate = useCallback(async (orderId: string, tags: string[]) => {
    if (!order || order.id !== orderId) return;
    // Optimistically reflect the new tags, persist them through the
    // lightweight-details channel, then reload off real state. Revert on
    // failure so the chip UI never diverges from what the backend stored.
    const previousTags = order.tags;
    setOrder({ ...order, tags });
    try {
      await updateOrderDetails(orderApiId, { tags });
      await reload();
    } catch (err) {
      setOrder((current) => (current ? { ...current, tags: previousTags } : current));
      setToast(errorToast(err instanceof Error ? err.message : 'Failed to update tags'));
    }
  }, [order, orderApiId, reload]);

  /* ----- Render ----- */

  if (isLoading) {
    return (
      <div className="dashboard-page min-h-screen flex items-center justify-center">
        <div className="text-center">
          <svg className="w-8 h-8 animate-spin text-[#2548AB] mx-auto" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
          </svg>
          <p className="text-[12px] text-gray-500 mt-3">Loading order…</p>
        </div>
      </div>
    );
  }

  if (loadError || !order) {
    // Only a real 404 is "not found"; a refusal and a failed request each say
    // what happened, and a failed request can be retried.
    const heading = loadErrorKind === 'not_found'
      ? 'Order not found'
      : loadErrorKind === 'forbidden'
        ? "You don't have access to this order"
        : "Couldn't load this order";
    const detail = loadErrorKind === 'not_found'
      ? 'No order with that id.'
      : loadErrorKind === 'forbidden'
        ? 'Ask an owner or manager to give your role access to orders.'
        : (loadError || 'Check your connection and try again.');
    return (
      <div className="dashboard-page min-h-screen p-6">
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 max-w-xl">
          <h2 className="text-[14px] font-semibold text-red-800">{heading}</h2>
          <p className="text-[12px] text-red-700 mt-1">{detail}</p>
          <div className="mt-4 flex items-center gap-2">
            {loadErrorKind === 'failed' && (
              <button
                onClick={() => { setIsLoading(true); void reload(); }}
                className="px-4 py-2 text-[12px] font-medium text-white bg-[#2548AB] rounded-lg hover:bg-[#1e3d8f]"
              >
                Try again
              </button>
            )}
            <button
              onClick={() => navigate('/dashboard/orders')}
              className={loadErrorKind === 'failed'
                ? 'px-4 py-2 text-[12px] font-medium text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50'
                : 'px-4 py-2 text-[12px] font-medium text-white bg-[#2548AB] rounded-lg hover:bg-[#1e3d8f]'}
            >
              Back to orders
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <OrderDetailModal
        variant="page"
        order={order}
        dummyDrivers={drivers}
        onClose={() => navigate('/dashboard/orders')}
        // Actions the member's role cannot use are omitted (hidden).
        onEdit={canDo('editOrder') ? () => navigate(`/dashboard/orders/${order.id}/edit`) : undefined}
        onStatusUpdate={canDo('dispatchOrder') ? handleStatusUpdate : undefined}
        onAssignDriver={canDo('dispatchOrder') ? setAssignTarget : undefined}
        onFailOrder={canDo('dispatchOrder') ? setFailTarget : undefined}
        onDuplicate={canDo('createOrder') ? handleDuplicate : undefined}
        onPublish={order.status === 'draft' && canDo('editOrder') ? handlePublish : undefined}
        onPrint={handlePrintInvoice}
        onPrintLabel={canDo('printLabel') ? handlePrintLabel : undefined}
        onTagUpdate={handleTagUpdate}
        onReload={reload}
        onToast={setToast}
      />

      {assignTarget && (
        <ReassignDriverModal
          orderLabel={assignTarget.orderNumber}
          currentDriverId={assignTarget.driver?.id ?? null}
          drivers={drivers.map<ReassignDriverCandidate>(d => ({
            id: d.id,
            name: d.name,
            vehicle: d.vehicle,
            status: d.status,
            rating: d.rating,
            onTimeRate: d.onTimeRate,
            activeOrders: d.activeOrders,
            openTickets: d.openTickets ?? 0,
            lastActiveAt: d.lastActiveAt ?? null,
            avatar: d.avatar ?? null,
          }))}
          onAssign={async (driver) => { await handleAssignDriver(driver); }}
          onClose={() => setAssignTarget(null)}
        />
      )}

      {failTarget && (
        <FailedDeliveryDialog
          order={failTarget}
          onConfirm={(reason, notes) => { void handleFailOrder(reason, notes); }}
          onClose={() => setFailTarget(null)}
        />
      )}

      {/* Shared with the orders list rather than hand-rolled here — this used to
          be a copy of the same markup, which meant it also hard-coded the green
          success check on every failure message. */}
      <OrdersToast toast={toast} onDismiss={() => setToast(null)} />
    </>
  );
};

export default OrderDetailPage;
