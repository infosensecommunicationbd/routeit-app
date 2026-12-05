import {
  normalizeOrderNumber,
  buildTrackingUrl,
  type Order as ApiOrder,
} from '../../../services/orders';
import { resolveAvatarUrl as resolveCustomerAvatarUrl } from '../../../services/customers';
import { resolveDriverAvatarUrl } from '../../../services/drivers';
import { localYmd } from '../../../utils/date';
import { assignedByLabel, cancelledByLabel, completedByLabel, createdByLabel } from './timelineActors';
import type {
  DummyOrder,
  OrderStatus,
  DeliveryType,
  OrderPriority,
  PaymentMethod,
  OrderSource,
  OrderStop,
  TimelineEvent,
} from './types';

/**
 * Convert a backend Order row into the shape the OrdersView UI + filters expect.
 * Pulls every field the backend exposes — priority, tags, multi-stop recipient,
 * scheduled_at, driver.id — with sensible fallbacks for UI-only concerns
 * (parcel dims, POD photos, activity timeline) the API does not carry yet.
 */
export function apiOrderToDummy(o: ApiOrder): DummyOrder {
  const items = (o.items ?? []).map((i) => ({
    name: i.name,
    quantity: Number(i.quantity) || 0,
    price: Number(i.price) || 0,
    description: i.description ?? null,
    image: i.image ?? null,
    // Carry the catalog linkage the backend snapshots on each line so the
    // detail modal can render the product thumbnail and link the row through
    // to its inventory entry. Null for free-text / imported lines.
    productId: i.product_id ?? null,
    productVariantId: i.product_variant_id ?? null,
    sku: i.sku ?? null,
  }));
  const subtotal = items.reduce((sum, it) => sum + it.quantity * it.price, 0);
  const total = Number(o.total ?? subtotal);
  // Prefer the persisted `delivery_fee` column when the backend exposes
  // it; fall back to the difference for legacy rows that pre-date the
  // delivery_fee migration.
  const deliveryFee = typeof o.delivery_fee === 'number'
    ? Math.round(o.delivery_fee * 100) / 100
    : Math.max(0, Math.round((total - subtotal) * 100) / 100);
  // Snapshot of the engine's base / distance / zone / surcharge lines
  // at creation time. Older rows lack the field — leave undefined and
  // the detail panel falls back to the single-line summary.
  const deliveryFeeBreakdown = Array.isArray(o.delivery_fee_breakdown)
    ? o.delivery_fee_breakdown.map((line) => ({
        label: String(line?.label ?? ''),
        amount: Number(line?.amount ?? 0),
      }))
    : undefined;
  const createdAt = o.created_at ? new Date(o.created_at) : new Date();
  const updatedAt = o.updated_at ? new Date(o.updated_at) : createdAt;
  const deletedAt = o.deleted_at ? new Date(o.deleted_at) : null;
  const deliveryTime = o.delivery_time ? new Date(o.delivery_time) : null;
  const scheduledAt = o.scheduled_at ? new Date(o.scheduled_at) : null;
  // Local calendar day of the scheduled instant — toISOString() gave the UTC
  // day, so an order scheduled for 2 am local rendered the previous date.
  const scheduledDate = scheduledAt ? localYmd(scheduledAt) : null;

  // When the order is a multi-stop batch, the first stop's recipient doubles
  // as the "Recipient" contact in the detail modal — customer_name is the
  // dispatcher/merchant-facing label.
  const firstStop = o.stops?.[0];
  const recipient = firstStop?.full_name || firstStop?.phone
    ? { name: firstStop.full_name ?? '', phone: firstStop.phone ?? '' }
    : null;

  // Driver ref now carries the avatar/presence/rating the backend emits on
  // the order row itself, so the Driver column renders the photo and status
  // even when the driver is outside the separately fetched assignable roster
  // (unverified/suspended drivers, or beyond its page cap).
  const driverStatus = ((): 'online' | 'available' | 'busy' | 'idle' | 'offline' | undefined => {
    const s = o.driver?.status;
    if (!s) return undefined;
    return s === 'online' || s === 'available' || s === 'busy' || s === 'idle' || s === 'offline' ? s : undefined;
  })();
  const driverRef = o.driver
    ? {
        id: o.driver.id != null ? String(o.driver.id) : '',
        name: o.driver.name ?? '-',
        avatar: resolveDriverAvatarUrl(o.driver.avatar_url ?? null) ?? undefined,
        status: driverStatus,
        rating: o.driver.rating != null ? Number(o.driver.rating) : null,
      }
    : null;

  // Carry the wizard's geographic + multi-stop payload straight through so
  // the detail modal can render the exact same pickup → dropoff → driver map
  // the merchant saw on Review. Falls back to nulls when the API row predates
  // the structured-route migration.
  const pickup = o.pickup
    ? {
        address: o.pickup.address ?? null,
        lat: typeof o.pickup.lat === 'number' ? o.pickup.lat : null,
        lng: typeof o.pickup.lng === 'number' ? o.pickup.lng : null,
        notes: o.pickup.notes ?? null,
      }
    : null;
  // Warehouse coords for the compact distance/ETA route's middle anchor — the
  // SAME tenant_location the live tracking map uses, so the Orders-table figure
  // routes Driver → warehouse → customer and matches the map's combined total.
  const warehouse = o.warehouse && o.warehouse.lat != null && o.warehouse.lng != null
    ? { lat: o.warehouse.lat, lng: o.warehouse.lng }
    : null;
  const dropoff = o.dropoff
    ? {
        address: o.dropoff.address ?? null,
        lat: typeof o.dropoff.lat === 'number' ? o.dropoff.lat : null,
        lng: typeof o.dropoff.lng === 'number' ? o.dropoff.lng : null,
      }
    : null;
  const stops: OrderStop[] = (o.stops ?? []).map((s) => ({
    fullName: s.full_name ?? null,
    phone: s.phone ?? null,
    email: s.email ?? null,
    address: s.address ?? '',
    lat: typeof s.lat === 'number' ? s.lat : null,
    lng: typeof s.lng === 'number' ? s.lng : null,
    notes: s.notes ?? null,
    dropoffType: s.dropoff_type ?? null,
    proofRequired: Boolean(s.proof_required),
    scheduledAt: s.scheduled_at ?? null,
  }));

  const resolvedStatus: OrderStatus = (o.status as OrderStatus) ?? 'pending';
  const deliveredAt = o.delivered_at ? new Date(o.delivered_at) : null;
  const podCompletedAt = o.pod_completed_at ? new Date(o.pod_completed_at) : null;
  const cancelledAt = o.cancelled_at ? new Date(o.cancelled_at) : null;
  const failedAt = o.failed_at ? new Date(o.failed_at) : null;
  const isTerminal =
    resolvedStatus === 'delivered' ||
    resolvedStatus === 'failed' ||
    resolvedStatus === 'cancelled';
  // Per-stage lifecycle timestamps come straight from the backend
  // (assigned_at / picked_up_at / in_transit_at / delivered_at / …). When a
  // real per-stage stamp is ABSENT we leave it null rather than substituting
  // `updatedAt` (the order's last-modified time): doing so made every earlier
  // stage display the latest update time — e.g. an in-transit/delivered order
  // showed the delivery time for "assigned" and "picked up" too. The
  // Time-tracking timeline instead treats a stage as reached (done, no time)
  // from the order STATUS, so a null stamp never renders a wrong time.
  const assignedAt = o.assigned_at ? new Date(o.assigned_at) : null;
  const pickedUpAt = o.picked_up_at ? new Date(o.picked_up_at) : null;
  const inTransitAt = o.in_transit_at ? new Date(o.in_transit_at) : null;
  const completedAt = isTerminal
    ? deliveredAt ?? cancelledAt ?? failedAt ?? podCompletedAt ?? updatedAt
    : null;

  // Synthesize a timeline from the status progression the backend actually
  // records. There is no per-order event log, so we only emit the events we
  // can prove happened. WHO did each one comes from the attribution columns
  // the backend stamps at every write site (see timelineActors.ts); legacy
  // rows without them get an empty actor (the rail hides the line) instead of
  // a guessed name. (failure_reason / failure_notes are surfaced on the order
  // detail, not the timeline.)
  const timeline: TimelineEvent[] = [
    { id: `t_create_${o.id}`, action: 'Order created', actor: createdByLabel(o), timestamp: createdAt, type: 'status' },
  ];
  if (driverRef && resolvedStatus !== 'pending') {
    timeline.push({
      id: `t_assigned_${o.id}`,
      // The driver goes in the title; the actor line is whoever assigned
      // them (a team member, auto-dispatch, or the driver accepting an offer).
      action: driverRef.name && driverRef.name !== '-' ? `Assigned to ${driverRef.name}` : 'Driver assigned',
      actor: assignedByLabel(o),
      timestamp: assignedAt ?? updatedAt,
      type: 'assignment',
    });
  }
  // The picked-up and on-the-way stamps the backend records. Only real stamps
  // become events (an absent stamp is never invented). Actor is left empty:
  // nothing records who made these changes, and an empty actor hides the line.
  const isStorePickupRow = o.fulfillment_type === 'store_pickup';
  if (pickedUpAt) {
    timeline.push({
      id: `t_picked_up_${o.id}`,
      action: isStorePickupRow ? 'Ready for pickup' : 'Order picked up',
      actor: '',
      timestamp: pickedUpAt,
      type: 'status',
    });
  }
  if (inTransitAt && !isStorePickupRow) {
    timeline.push({
      id: `t_in_transit_${o.id}`,
      action: 'On the way to the customer',
      actor: '',
      timestamp: inTransitAt,
      type: 'status',
    });
  }
  if (resolvedStatus === 'delivered') {
    timeline.push({
      id: `t_delivered_${o.id}`,
      action: 'Order delivered',
      actor: completedByLabel(o),
      timestamp: completedAt ?? updatedAt,
      type: 'status',
    });
  } else if (resolvedStatus === 'failed') {
    timeline.push({
      id: `t_failed_${o.id}`,
      action: 'Delivery failed',
      actor: completedByLabel(o),
      timestamp: completedAt ?? updatedAt,
      type: 'status',
    });
  } else if (resolvedStatus === 'cancelled') {
    timeline.push({
      id: `t_cancelled_${o.id}`,
      action: 'Order cancelled',
      actor: cancelledByLabel(o),
      timestamp: completedAt ?? updatedAt,
      type: 'status',
    });
  }
  timeline.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

  return {
    id: String(o.id),
    orderNumber: normalizeOrderNumber(o.order_number?.startsWith('#') ? o.order_number : `#${o.order_number ?? o.id}`),
    driverUnreadMessages: Number(o.driver_unread_messages ?? 0) || 0,
    customer: {
      id: o.customer_id != null ? String(o.customer_id) : undefined,
      name: o.customer?.name ?? '-',
      email: o.customer?.email ?? '',
      phone: o.customer?.phone ?? '',
      address: o.customer?.address ?? '',
      avatar: resolveCustomerAvatarUrl(o.customer?.avatar_url ?? null) ?? undefined,
      rating: o.customer?.rating ?? null,
    },
    customerId: o.customer_id ?? null,
    customerRatings: o.customer_ratings ?? null,
    recipient,
    branchName: o.warehouse?.name ?? null,
    items,
    subtotal: Math.round(subtotal * 100) / 100,
    deliveryFee,
    deliveryFeeBreakdown,
    // Coupon discount lives in its own columns (never a negative breakdown
    // line) — receipts render it as a separate row.
    discountAmount: typeof o.discount_amount === 'number' ? Math.round(o.discount_amount * 100) / 100 : null,
    discountCode: o.discount_code ?? null,
    total: Math.round(total * 100) / 100,
    status: resolvedStatus,
    deliveryType: (o.delivery_type as DeliveryType) ?? 'standard',
    fulfillmentType: o.fulfillment_type ?? undefined,
    paymentMethod: (o.payment_method as PaymentMethod) ?? 'cash',
    paymentDetails: o.payment_details ?? null,
    priority: (o.priority as OrderPriority) ?? 'normal',
    tags: Array.isArray(o.tags) ? [...o.tags] : [],
    driver: driverRef,
    notes: o.notes ?? o.special_instructions ?? '',
    createdAt,
    updatedAt,
    deletedAt,
    deliveryTime,
    scheduledDate,
    assignedAt,
    pickedUpAt,
    inTransitAt,
    completedAt,
    timeline,
    cancelReason: o.cancellation_reason ?? null,
    cancelledBy: o.cancelled_by ?? null,
    cancelledAt,
    failureReason: o.failure_reason ?? null,
    failureNotes: o.failure_notes ?? null,
    attemptCount: resolvedStatus === 'failed' ? 1 : 0,
    // Surface the package dimensions / weight / handling
    // the wizard captures. The backend bundles them under `package_details`;
    // older rows (or orders created before the migration) carry null and
    // the detail modal hides the section. `weight`/`length`/`width`/`height`
    // are required by the ParcelDimensions shape, so we default missing
    // values to 0 — the section keeps rendering and the merchant can tell
    // which fields the wizard didn't capture rather than the whole block
    // being invisible.
    parcel: o.package_details
      ? {
          weight: Number(o.package_details.weight_kg ?? 0),
          length: Number(o.package_details.length_cm ?? 0),
          width: Number(o.package_details.width_cm ?? 0),
          height: Number(o.package_details.height_cm ?? 0),
          volume: typeof o.package_details.volume_l === 'number' ? o.package_details.volume_l : null,
          packageType: o.package_details.package_type ?? null,
          handling: Array.isArray(o.package_details.handling) ? o.package_details.handling : null,
        }
      : null,
    pod: null,
    trackingToken: o.tracking_token ?? '',
    trackingUrl: buildTrackingUrl(o.tracking_token),
    deliveryWindow: null,
    estimatedDelivery: scheduledAt,
    // Heuristic SLA breach: a non-terminal order whose expected time (the
    // scheduled_at we surface as estimatedDelivery) is already in the past.
    // Only scheduled orders carry an expected time, so unscheduled orders
    // never read as breached — there is no backend SLA-deadline field yet.
    slaBreached: !['delivered', 'failed', 'cancelled'].includes(resolvedStatus)
      && scheduledAt != null
      && scheduledAt.getTime() < Date.now(),
    // Resolve the order's origin into a merchant-facing source badge.
    // Plain whitelist values (web/api/csv/phone/integration) pass through
    // verbatim. The customer storefront stamps `customer:<service_type>`
    // (food / parcel / etc.) — collapse any such prefix to the `customer`
    // badge so the merchant sees these as customer-originated rather than
    // misclassified as "web". Falls back to `web` for unknown values.
    source: ((): OrderSource => {
      const raw = o.order_origin ?? '';
      if ((['web', 'api', 'csv', 'phone', 'integration'] as const).includes(raw as any)) {
        return raw as OrderSource;
      }
      if (raw.startsWith('customer:') || raw === 'customer') return 'customer';
      return 'web';
    })(),
    rawOrderOrigin: o.order_origin ?? null,
    codAmount: typeof o.cod_amount === 'number' ? o.cod_amount : null,
    refId: o.ref_id ?? null,
    specialInstructions: o.special_instructions ?? null,
    dispatchNotes: o.dispatch_notes ?? null,
    vehiclePreference: o.vehicle_preference ?? null,
    dispatchStrategy: o.dispatch_strategy ?? null,
    deliveryOptions: o.delivery_options
      ? {
          fragile: o.delivery_options.fragile ?? null,
          contactless_dropoff: o.delivery_options.contactless_dropoff ?? null,
          notify_customer: o.delivery_options.notify_customer ?? null,
          return_if_unavailable: o.delivery_options.return_if_unavailable ?? null,
        }
      : null,
    // Real lifetime order count from the backend (customers.total_orders,
    // emitted as customer.order_count). Null for walk-in / guest orders or
    // payloads predating the field — the New/Repeat chip hides on null
    // instead of faking "New customer" (the old hardcoded 1 did exactly that).
    customerOrderCount: typeof o.customer?.order_count === 'number' ? o.customer.order_count : null,
    pickup,
    warehouse,
    dropoff,
    stops,
    isMultiStop: Boolean(o.is_multi_stop),
    podPhotoUrl: o.pod_photo_url ?? null,
    deliveredAtIso: o.delivered_at ?? null,
    podCompletedAtIso: o.pod_completed_at ?? null,
    deliveryCodeRequired: Boolean(o.delivery_code_required),
    deliveryCode: o.delivery_code ?? null,
    deliveryCodeConfirmedAtIso: o.delivery_code_confirmed_at ?? null,
    deliveryReview: o.delivery_review
      ? {
          id: o.delivery_review.id,
          rating: o.delivery_review.rating,
          comment: o.delivery_review.comment,
          tags: o.delivery_review.tags ?? [],
          customerName: o.delivery_review.customer_name,
          createdAt: o.delivery_review.created_at,
        }
      : null,
  };
}
