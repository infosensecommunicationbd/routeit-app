import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getTenantBrandName } from '../../../utils/tenantBranding';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { mockCustomerOrders } from './orderData';
import {
  cancelCustomerOrder,
  fetchCustomerOrderMapData,
  fetchMyCustomerOrder,
  isRefundInFlight,
  normalizeDeliveryOptions,
  resolvePodPhotoUrl,
  type CustomerOrderDetail,
  type OrderMapData,
} from '../../../services/orders';
import { resolveMerchantLogoUrl } from '../../../services/settings';
import { useMerchantBrand } from '../../../services/merchantBrand';
import type { DriverVehicleType } from '../../../services/drivers';
import { useServiceAreaPolygons } from '../../../services/serviceArea';
import { getAuthSession } from '../../../services/auth';
import { CUSTOMER_AVATAR_UPDATED_EVENT, getStoredCustomerAvatarUrl, resolveAvatarUrl } from '../../../services/customers';
import DeliveryMap, { type DeliveryMapProps, type DeliveryMapStatus } from '../../../components/common/DeliveryMap';
import { type MapPolygon } from '../../../components/common/MapShell';
import ProfileAvatar from '../../../components/common/ProfileAvatar';
import DriverRating from '../../../components/common/DriverRating';
import { DeliveryRouteMap } from '../../dashboard/orders/dialogs/orderDetail/components/DeliveryRouteMap';
import CustomerOrderReviewModal from './dialogs/CustomerOrderReviewModal';
import {
  FULFILLMENT_LABELS,
  TIP_WINDOW_MS,
  deliveryTypeLabel,
  PAYMENT_METHOD_LABELS,
  PRIORITY_LABELS,
} from './orderDetails/constants';
import StatusBadge from '../../../components/common/StatusBadge';
import { orderStatusLabelFor, proofOfHandoverLabel } from '../../../services/orderStatus';
// The store-pickup marker lives in fields this page shows; strip it for display.
import { stripStorePickupMarker } from '../../dashboard/orders/fulfillment';
// Shared handoff-workflow vocabulary with the merchant order detail.
import { dropoffTypeLabels as DROPOFF_TYPE_LABELS } from '../../dashboard/orders/advancedCreate/constants';
// Source badge wording — the SAME map the merchant Order-information tile and
// the order list pills read, so a channel never reads two different words.
import { SOURCE_CONFIG } from '../../dashboard/orders/constants';
import type { OrderSource } from '../../dashboard/orders/types';
import { formatInMerchantTz, formatOrderStamp, parseServerDate } from '../../../utils/date';
import { formatMoney } from '../../../utils/money';
import { formatRouteDistance, formatRouteDuration } from '../../../utils/formatRouteSummary';
import { useOrderRouteEta, type RouteEtaDriver, type RouteEtaOrder } from '../../../utils/useOrderRouteEta';
import { detailToLocal, extractDriverInfo } from './orderDetails/helpers';
import { customerOrderToInvoiceData } from './orderDetails/toInvoiceData';
import { printInvoices } from '../../dashboard/scanner/components/Invoice';
import { LifecycleTimeline } from '../../../components/common/LifecycleTimeline';
import type { CustomerDriverInfo, CustomerOrderWithExtras } from './orderDetails/types';
// Shared order-detail sections — one implementation, rendered by BOTH the
// merchant order detail and this page, so the same order shows the same markup
// from the same source on either surface.
import { StorePickupBadge } from '../../../components/common/StorePickupBadge';
import { OrderRouteCard } from '../../../components/common/OrderRouteCard';
import { OrderRecipientStrip } from '../../../components/common/OrderRecipientStrip';
import { OrderStopsList } from '../../../components/common/OrderStopsList';
import { CancelledBanner, FailedBanner } from '../../../components/common/OrderStatusBanners';
import { InfoTileGrid, type InfoTileItem } from '../../../components/common/InfoTileGrid';
import { OrderTagsSection } from '../../../components/common/OrderTagsSection';
import { OrderNotesSection } from '../../../components/common/OrderNotesSection';
import { OrderParcelSection } from '../../../components/common/OrderParcelSection';
import { OrderItemsSection } from '../../../components/common/OrderItemsSection';
import { ProofOfDeliverySection } from '../../../components/common/ProofOfDeliverySection';
import DeliveryCodeCard from '../../../components/common/DeliveryCodeCard';
import { DeliveryEtaIndicator } from '../../../components/common/DeliveryEtaIndicator';
import { TrackingLinkSection } from '../../../components/common/TrackingLinkSection';
import { OrderStatusStepper } from '../../../components/common/OrderStatusStepper';
import { tagChipLabel } from '../../../components/common/tagCatalog';
import CallAndChatActions from '../chat/CallAndChatActions';
import { TipCallToAction } from './orderDetails/components/TipCallToAction';
import { NotFoundState } from './orderDetails/components/NotFoundState';
import EmptyState from '../../../components/common/EmptyState';
import { formatVehicle } from './orders/components/DriverCell';
import { Toast } from './orderDetails/components/Toast';
import { TipModal } from './orderDetails/dialogs/TipModal';
import { RefundRequestModal } from './orderDetails/dialogs/RefundRequestModal';
import { CancelOrderModal } from './orderDetails/dialogs/CancelOrderModal';
import { PlacedByStoreBadge } from './orders/components/PlacedByStoreBadge';

/** Statuses at which the order is done moving — the map-data poll fetches
 *  once more (to pick up the proof-of-delivery payload) then stops. */
const MAP_TERMINAL_STATUSES = new Set<string>(['delivered', 'failed', 'cancelled']);

/** Order-origin values the merchant adapter passes through verbatim
 *  (`views/dashboard/orders/apiOrderToDummy.ts`). Anything else collapses to
 *  `customer` (for the storefront's `customer:<service>` stamp) or `web`. */
const KNOWN_ORDER_SOURCES = ['web', 'api', 'csv', 'phone', 'integration'] as const;

/** Map the RAW backend order status (granular: pending/assigned/picked_up/
 *  in_transit/delivered/cancelled/failed, plus preparing/ready) onto the
 *  shared `DeliveryMapStatus` set. Used only for the brief pre-map-data
 *  fallback render — the live path takes `order_status` straight from the
 *  map-data payload. Keeping the granularity is what lets the customer map
 *  draw the correct driver→warehouse leg during the `assigned` phase
 *  instead of jumping straight to the driver→customer leg. */
const rawToMapStatus = (raw: string | null | undefined): DeliveryMapStatus => {
  switch (raw) {
    case 'assigned': return 'assigned';
    case 'picked_up': return 'picked_up';
    case 'in_transit': return 'in_transit';
    case 'delivered': return 'delivered';
    case 'cancelled': return 'cancelled';
    case 'failed': return 'failed';
    default: return 'pending'; // pending / preparing / ready → preview
  }
};

const CustomerOrderDetailsView: React.FC = () => {
  const navigate = useNavigate();
  const { orderNumber } = useParams<{ orderNumber: string }>();
  const [searchParams, setSearchParams] = useSearchParams();

  const [order, setOrder] = useState<CustomerOrderWithExtras | null>(null);
  const [driverInfo, setDriverInfo] = useState<CustomerDriverInfo | null>(null);
  // Raw detail payload — we keep the original alongside the UI-shape
  // `order` because the map needs pickup/dropoff coords and vehicle type
  // that the storefront `CustomerOrderWithExtras` doesn't carry.
  const [detail, setDetail] = useState<CustomerOrderDetail | null>(null);
  // Live map payload — polled from the shared `/customer/orders/{id}/map-data`
  // endpoint (the same contract the merchant Track modal + driver app consume),
  // so the customer map renders the merchant logo, granular status, multi-stop
  // completion + live driver pin identically to those surfaces.
  const [mapData, setMapData] = useState<OrderMapData | null>(null);
  // Delivery-route map card. Collapsed by default at every status — the
  // chevron toggle expands the inline preview. The "Track" button opens the
  // full-screen live tracking overlay instead.
  const [mapCollapsed, setMapCollapsed] = useState(true);
  // Full-screen live tracking map overlay — opened by the My-orders "Track"
  // button (?track=1) and the on-page "Track live" buttons.
  const [showTrackMap, setShowTrackMap] = useState(() => searchParams.get('track') === '1');
  useEffect(() => {
    if (!showTrackMap) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setShowTrackMap(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [showTrackMap]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  // Cancel flow — modal visibility + form state, plus a generic toast so
  // success/failure has a place to land without pulling in a global toast
  // dependency.
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  // Picked preset code from CancelOrderModal. Null until the user
  // taps a chip; when 'other' the custom text is required.
  const [cancelReasonCode, setCancelReasonCode] = useState<import('../../../services/orders').CustomerCancelReasonCode | null>(null);
  const [cancelSubmitting, setCancelSubmitting] = useState(false);
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);
  // Review flow — opens the CustomerOrderReviewModal after the order is
  // delivered so customers can rate the delivery without leaving the page.
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [reviewSubmitted, setReviewSubmitted] = useState(false);
  // Bump this to re-fetch the detail after a cancel succeeds, so the
  // page reflects the new status without a manual reload.
  const [refreshKey, setRefreshKey] = useState(0);
  // Tip + refund flows. Both are inline local-only modals so this view
  // owns the entire interaction without growing a new top-level file.
  const [showTipModal, setShowTipModal] = useState(false);
  const [showRefundModal, setShowRefundModal] = useState(false);

  // Deep link from the My-orders "Rate" action (?review=1): once the order
  // has loaded and is delivered + not yet reviewed, auto-open the review
  // modal, then strip the param so a refresh/back doesn't re-trigger it.
  useEffect(() => {
    if (searchParams.get('review') !== '1') return;
    if (!order || order.status !== 'delivered' || reviewSubmitted) return;
    setShowReviewModal(true);
    const next = new URLSearchParams(searchParams);
    next.delete('review');
    setSearchParams(next, { replace: true });
  }, [order, reviewSubmitted, searchParams, setSearchParams]);

  // Keep the browser tab title in sync with the loaded order reference — the
  // same effect the merchant order-detail page runs, so a customer with several
  // orders open can tell the tabs apart without reading the URL.
  useEffect(() => {
    const brand = getTenantBrandName();
    document.title = order?.orderNumber ? `Order #${order.orderNumber} · ${brand}` : `Order · ${brand}`;
    return () => { document.title = brand; };
  }, [order?.orderNumber]);

  useEffect(() => {
    if (!orderNumber) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    fetchMyCustomerOrder(orderNumber)
      .then(({ order: apiDetail }) => {
        if (cancelled) return;
        setOrder(detailToLocal(apiDetail));
        setDriverInfo(extractDriverInfo(apiDetail));
        setDetail(apiDetail);
        // Seed the one-time-review gate from the persisted server flag so a
        // reload/re-navigation can't re-open the rating flow for an order the
        // customer already rated (the local flag alone reset to false on mount).
        if (apiDetail.has_reviewed) setReviewSubmitted(true);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : 'Failed to load order.');
        // Dev-only fallback so the page isn't blank if the API is down while
        // developing. In production we never fabricate an order — `loadError`
        // drives an explicit error/retry state instead of a false "not found".
        if (import.meta.env.DEV) {
          const fallback = mockCustomerOrders.find((o) => o.orderNumber === orderNumber);
          if (fallback) setOrder({ ...fallback, deliveryTypeRaw: fallback.deliveryType, rawStatus: fallback.status, tipCents: null, feeComponents: null, discountAmount: null, discountCode: null, deliveredAt: null, refund: null, podPhotoUrl: null });
        }
        setDriverInfo(null);
        setDetail(null);
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [orderNumber, refreshKey]);

  // Raw backend status of the currently loaded detail — a ref, so the
  // map-data poll below can detect a transition without re-running on
  // every payload.
  const detailStatusRef = useRef<string | null>(null);
  useEffect(() => { detailStatusRef.current = detail ? String(detail.status) : null; }, [detail]);

  // Map-data polling — fetch once on mount (so even a delivered/cancelled
  // order still picks up the proof-of-delivery payload + final overlay),
  // then keep polling every 10 s until the order reaches a terminal state.
  // Same loop shape the merchant Track modal uses, pointed at the customer-
  // scoped endpoint. Re-runs on `refreshKey` so a cancel reflects here.
  useEffect(() => {
    if (!orderNumber) return;
    let cancelled = false;
    let timer: number | undefined;
    const tick = async () => {
      if (cancelled) return;
      try {
        const data = await fetchCustomerOrderMapData(orderNumber);
        if (cancelled) return;
        setMapData(data);
        // The payload carries the fresh granular status. When it moves past
        // what the page loaded, silently re-fetch the detail so the status
        // badge, the Time-tracking timeline, and the Track/Cancel gating
        // advance live — deliberately NOT setRefreshKey, which re-triggers
        // the full-page loader.
        if (detailStatusRef.current !== null && data.order_status !== detailStatusRef.current) {
          try {
            const { order: freshDetail } = await fetchMyCustomerOrder(orderNumber);
            if (!cancelled) setDetail(freshDetail);
          } catch { /* keep the stale detail; a later tick retries */ }
        }
        if (MAP_TERMINAL_STATUSES.has(data.order_status)) return; // stop polling
      } catch {
        /* keep last good payload, retry next tick */
      }
      if (cancelled) return;
      timer = window.setTimeout(tick, 10_000);
    };
    void tick();
    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [orderNumber, refreshKey]);

  const showToast = (message: string, tone: 'success' | 'error' = 'success') => {
    setToast({ message, tone });
    setTimeout(() => setToast(null), 4000);
  };

  const handleConfirmCancel = async () => {
    if (!order) return;
    setCancelSubmitting(true);
    try {
      await cancelCustomerOrder(order.orderNumber, {
        reasonCode: cancelReasonCode ?? undefined,
        reason: cancelReason || undefined,
      });
      showToast('Order cancelled', 'success');
      setShowCancelModal(false);
      setCancelReason('');
      setCancelReasonCode(null);
      // Re-fetch the detail so the cancelled status + any server-side
      // side effects (driver offer expiry, notes marker) surface here.
      setRefreshKey((k) => k + 1);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to cancel order.';
      showToast(msg, 'error');
    } finally {
      setCancelSubmitting(false);
    }
  };

  // Shared map chrome — merchant brand (warehouse pin avatar + label)
  // and the merchant's service-area polygons. Same hooks the merchant
  // OrderDetailModal uses so the customer surface renders identically.
  const merchantBrand = useMerchantBrand();
  const serviceAreaPolygons = useServiceAreaPolygons();

  // Logged-in customer profile — the FALLBACK identity only. The order carries
  // its own `customer{}` contact snapshot (the `customer_*` columns), which is
  // what the merchant order detail reads; editing your profile after ordering
  // must not retroactively rewrite an old order, so the snapshot wins and the
  // session only fills gaps (phone-only / walk-in rows).
  const customerSessionInfo = useMemo(() => {
    const u = getAuthSession()?.user;
    return {
      name: u?.name || 'Customer',
      email: u?.email || '',
      phone: u?.phone || '',
    };
  }, []);
  const orderCustomer = detail?.customer ?? null;
  const customerName = orderCustomer?.name?.trim() || customerSessionInfo.name;
  const customerEmail = orderCustomer?.email?.trim() || customerSessionInfo.email;
  const customerPhone = orderCustomer?.phone?.trim() || customerSessionInfo.phone;
  // Avatar bucket — re-renders on the shared change event so an upload
  // in the Profile page propagates here (and into the map pin below)
  // without a full reload.
  const [customerAvatar, setCustomerAvatar] = useState<string | null>(() => getStoredCustomerAvatarUrl());
  useEffect(() => {
    const refresh = () => setCustomerAvatar(getStoredCustomerAvatarUrl());
    refresh();
    window.addEventListener(CUSTOMER_AVATAR_UPDATED_EVENT, refresh);
    return () => window.removeEventListener(CUSTOMER_AVATAR_UPDATED_EVENT, refresh);
  }, []);
  // Card avatar prefers the order's own snapshot (same resolution the merchant
  // Customer card uses); the live profile bucket is the fallback.
  const customerCardAvatar = resolveAvatarUrl(orderCustomer?.avatar_url ?? null) ?? customerAvatar;
  const mapPolygons = useMemo<MapPolygon[]>(
    () => serviceAreaPolygons.map((p, idx) => ({
      id: `service-area-${idx}`,
      rings: p.rings,
      color: '#0EA5E9',
      fillOpacity: 0.1,
      weight: 2,
    })),
    [serviceAreaPolygons],
  );

  // Live distance/ETA from the SAME shared hook every list surface uses
  // (merchant table, dispatcher board, driver app), computed from the
  // map-data coords with the driver's live position as the origin once
  // in transit. The backend's distance_km/eta_minutes are still null, so
  // this is the real source feeding BOTH the Order-information tiles and
  // the map's status bar — one number everywhere on this page.
  const routeEtaOrders = useMemo<RouteEtaOrder[]>(() => {
    if (!mapData) return [];
    const wl = mapData.warehouse_location;
    const cl = mapData.customer_location;
    return [{
      id: String(mapData.order_id),
      status: mapData.order_status,
      pickup: wl ? { lat: wl.lat, lng: wl.lng } : null,
      dropoff: cl ? { lat: cl.lat, lng: cl.lng } : null,
      stops: mapData.stops.map((s) => ({ lat: s.lat, lng: s.lng })),
      driver: mapData.driver_location ? { id: 'driver' } : null,
    }];
  }, [mapData]);
  const routeEtaDrivers = useMemo<RouteEtaDriver[]>(() => {
    const dl = mapData?.driver_location;
    if (!dl) return [];
    // Rounded to ~110 m so GPS jitter doesn't re-key the route fetch on
    // every poll tick — same rounding the driver app uses.
    return [{
      id: 'driver',
      currentLat: Math.round(dl.lat * 1000) / 1000,
      currentLng: Math.round(dl.lng * 1000) / 1000,
      defaultLat: null,
      defaultLng: null,
    }];
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapData?.driver_location ? Math.round(mapData.driver_location.lat * 1000) : null, mapData?.driver_location ? Math.round(mapData.driver_location.lng * 1000) : null]);
  const routeInfoById = useOrderRouteEta(routeEtaOrders, routeEtaDrivers);
  const liveRouteInfo = mapData ? routeInfoById[String(mapData.order_id)] ?? null : null;
  // Server-computed values win if the backend ever starts filling them.
  const liveDistanceKm = mapData?.distance_km
    ?? (liveRouteInfo && liveRouteInfo.distance > 0 ? liveRouteInfo.distance : null);
  // A server-supplied figure is a road distance; the hook's may be a straight line.
  const liveDistanceApproximate = mapData?.distance_km ? false : liveRouteInfo?.approximate;
  const liveEtaMinutes = mapData?.eta_minutes
    ?? (liveRouteInfo && liveRouteInfo.eta > 0 ? Math.round(liveRouteInfo.eta) : null);

  // Resolved DeliveryMap props. Prefer the live map-data payload — it carries
  // the merchant logo, the GRANULAR order status (so the two-leg route + the
  // warehouse-pin visibility match the merchant/driver maps at every phase),
  // multi-stop completion, and the live driver pin. Falls back to the detail
  // coords for the sub-second before the first map-data response lands so the
  // card paints immediately. Null when there are no usable coords — the map
  // card is hidden rather than rendering an empty preview.
  const deliveryMapProps = useMemo<DeliveryMapProps | null>(() => {
    if (mapData) {
      const wl = mapData.warehouse_location;
      const cl = mapData.customer_location;
      const dl = mapData.driver_location;
      if (!wl && !cl && mapData.stops.length === 0) return null;
      return {
        orderId: String(mapData.order_id),
        // Normalize through the same mapper the fallback branch uses. A raw
        // cast let a legacy 'preparing'/'ready' (or any non-canonical) status
        // reach DeliveryMap, whose route-status switch defaulted to null →
        // useOrderRoute got a null orderId and the route branch matched
        // nothing → the line flashed in from the fallback render then vanished
        // the moment the first poll resolved. rawToMapStatus preserves the
        // granular assigned/picked_up/in_transit statuses the live two-leg
        // route needs and only collapses pending/preparing/ready → 'pending'.
        orderStatus: rawToMapStatus(mapData.order_status),
        viewerRole: 'customer',
        warehouseLocation: wl
          ? {
              lat: wl.lat,
              lng: wl.lng,
              name: wl.name || merchantBrand.name || 'Pickup',
              address: wl.address,
              // Prefer the merchant's resolved profile logo over the map-data
              // warehouse avatar (the backend sometimes ships that as a
              // broken/blank path, which then wins the ?? chain and drops the
              // pickup pin to the plain "P"). Fall back to the resolved
              // warehouse avatar when there's no profile logo.
              avatar: merchantBrand.logoUrl ?? resolveMerchantLogoUrl(wl.avatar) ?? null,
            }
          : null,
        customerLocation: cl
          ? {
              lat: cl.lat,
              lng: cl.lng,
              name: cl.name || 'Delivery address',
              address: cl.address,
              avatar: resolveMerchantLogoUrl(cl.avatar) ?? customerAvatar,
            }
          : null,
        stops: mapData.stops.length > 0
          ? mapData.stops.map((s, idx) => ({
              lat: s.lat,
              lng: s.lng,
              name: s.name ?? undefined,
              address: s.address ?? undefined,
              isCompleted: s.is_completed ?? false,
              // First stop is the customer's own delivery — stamp their photo
              // so the pin matches every other surface (DeliveryMap prefers
              // `stops` over customerLocation, so the avatar must ride here).
              avatar: idx === 0 ? ((cl ? resolveMerchantLogoUrl(cl.avatar) : null) ?? customerAvatar) : null,
            }))
          : undefined,
        driverLocation: dl
          ? {
              lat: dl.lat,
              lng: dl.lng,
              name: dl.name || driverInfo?.name || '',
              avatar: resolveMerchantLogoUrl(dl.avatar) ?? driverInfo?.avatarUrl ?? null,
              vehicleType: (dl.vehicle_type as DriverVehicleType | null) ?? null,
              heading: dl.heading,
              driverStatus: dl.driver_status,
              // Backend sends is_live:false when it fell back to the driver's
              // stored home location (no GPS ping yet). Default true so older
              // payloads keep their live-tracking rendering.
              isLive: dl.is_live !== false,
            }
          : null,
        title: 'Live tracking',
        showTraffic: true,
        // GPS "use my location" button — lets the shopper drop a you-are-here
        // dot and orient the live route against their own position, same as
        // every other tracking surface.
        myLocation: true,
        polygons: mapPolygons,
        customerName: detail?.dropoff_address ?? cl?.address ?? undefined,
        distanceKm: liveDistanceKm ?? undefined,
        etaMinutes: liveEtaMinutes ?? undefined,
        deliveredAt: mapData.delivered_at ? formatInMerchantTz(mapData.delivered_at, { year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' }) : undefined,
        proofOfDeliveryUrl: resolvePodPhotoUrl(mapData.pod_photo_url),
        onViewPod: mapData.pod_photo_url
          ? () => window.open(resolvePodPhotoUrl(mapData.pod_photo_url) ?? '', '_blank', 'noopener')
          : undefined,
      };
    }

    // Fallback (pre-first-poll): pickup + dropoff pins from the detail coords,
    // granular status from the raw payload. No driver pin yet — the first
    // map-data tick (sub-second) upgrades this to the full live render.
    if (!order || !detail) return null;
    const pickupLat = detail.pickup_lat;
    const pickupLng = detail.pickup_lng;
    const dropLat = detail.dropoff_lat;
    const dropLng = detail.dropoff_lng;
    const hasPickup = pickupLat != null && pickupLng != null;
    const hasDrop = dropLat != null && dropLng != null;
    if (!hasPickup && !hasDrop) return null;
    return {
      orderId: String(detail.id),
      orderStatus: rawToMapStatus(detail.status),
      viewerRole: 'customer',
      warehouseLocation: hasPickup
        ? {
            lat: pickupLat as number,
            lng: pickupLng as number,
            name: merchantBrand.name || 'Pickup',
            address: null,
            avatar: merchantBrand.logoUrl || null,
          }
        : null,
      customerLocation: hasDrop
        ? {
            lat: dropLat as number,
            lng: dropLng as number,
            name: detail.dropoff_address || 'Delivery address',
            address: detail.dropoff_address ?? null,
            avatar: customerAvatar,
          }
        : null,
      driverLocation: null,
      title: 'Live tracking',
      showTraffic: true,
      myLocation: true,
      polygons: mapPolygons,
      customerName: detail.dropoff_address ?? undefined,
      deliveredAt: order.deliveredAt ? formatInMerchantTz(order.deliveredAt, { year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' }) : undefined,
      proofOfDeliveryUrl: order.podPhotoUrl ?? null,
      onViewPod: order.podPhotoUrl
        ? () => window.open(order.podPhotoUrl ?? '', '_blank', 'noopener')
        : undefined,
    };
  // liveDistanceKm/liveEtaMinutes are deps so the map's status bar upgrades
  // from the instant haversine fallback to the road-snapped OSRM value as
  // soon as it resolves, instead of waiting for the next 10 s map-data poll.
  }, [mapData, order, detail, driverInfo, merchantBrand.name, merchantBrand.logoUrl, mapPolygons, customerAvatar, liveDistanceKm, liveEtaMinutes]);

  if (loading && !order) {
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

  // Distinguish a failed load from a genuinely missing order — a 500 / network
  // drop must not masquerade as "Order not found". Offer a retry.
  if (loadError && !order) {
    return (
      <div className="dashboard-page min-h-screen">
        <div className="rounded-2xl border border-gray-100 bg-white p-12 shadow-sm">
          <EmptyState message="Couldn't load this order" hint={loadError} />
          <div className="mt-4 flex justify-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/customer/dashboard/orders')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[12px] font-semibold text-gray-700 shadow-sm transition hover:bg-gray-50 hover:text-gray-900"
            >
              Back to orders
            </button>
            <button
              type="button"
              onClick={() => setRefreshKey((k) => k + 1)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2548AB] px-3 py-1.5 text-[12px] font-semibold text-white shadow-sm transition hover:bg-[#1e3d8f]"
            >
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!order) {
    return <NotFoundState orderNumber={orderNumber} onBack={() => navigate('/customer/dashboard/orders')} />;
  }

  // The customer's own dropoff "Notes for driver" (single-stop case). The
  // detail payload carries per-stop notes on `stops[]`; a lone stop's note is
  // the driver instruction for this delivery. Multi-stop orders surface each
  // stop's note in the Stops list instead.
  const singleStopDropoffNote =
    detail?.stops && detail.stops.length === 1 ? detail.stops[0]?.notes ?? null : null;
  // Colour chrome stays keyed on the collapsed UI status; the LABEL is the
  // canonical word for the granular backend status so the badge reads the same
  // as the merchant / driver / public tracker ("Picked up", "On the way",
  // "Failed") rather than the collapsed bucket name.
  const rawStatus = order.rawStatus ?? order.status;
  // Store-pickup order: no delivery leg, so every driver/tracking affordance
  // (live tracking, share-tracking-link, delivery ETA) is hidden and the
  // lifecycle reads placed → picked up.
  const isStorePickup = !!order.isStorePickup;
  // Label for the order's end stamp — "Delivered at", or "Collected at" for a
  // pickup (nothing was delivered). Built from the shared status wording so it
  // always matches the status pill above.
  const completedAtLabel = `${orderStatusLabelFor('delivered', { storePickup: isStorePickup })} at`;

  // Cancellation metadata (all straight from the backend) — who cancelled, when,
  // and why. `cancelled_by` maps to a customer-facing actor; the Time-tracking
  // timeline uses the same `cancelled_at` instant for its "Cancelled" stamp
  // (see the LifecycleTimeline completedAt below).
  const cancelledByLabel =
    detail?.cancelled_by === 'customer' ? 'you' :
    detail?.cancelled_by === 'merchant' ? 'the store' :
    detail?.cancelled_by === 'driver' ? 'the driver' : null;
  const cancelledAtRaw = detail?.cancelled_at ?? null;
  const cancellationReason = detail?.cancellation_reason ?? null;

  const canTrack = !isStorePickup && (order.status === 'assigned' || order.status === 'picked_up' || order.status === 'in_transit');
  // Only the person who placed an order may cancel it; the API refuses it too.
  const canCancel = (order.rawStatus === 'pending' || order.rawStatus === 'assigned') && !order.placedByStore;
  const canReorder = order.status === 'delivered' || order.status === 'cancelled';

  // Tip CTA gating: order must be delivered, no tip yet (null or zero),
  // and delivered within the last 7 days. We bail to false the moment
  // any required value is missing so a missing delivered_at can't
  // mistakenly surface the CTA on a legacy row.
  // A tip goes to the driver, so there has to be one: a store pickup, or a
  // delivery the store closed without assigning anyone, has nobody to tip
  // (the API refuses it) and must not be asked to "tip your driver".
  const hasDriver = !!order.driver;
  const tipCents = order.tipCents ?? 0;
  const deliveredAt = order.deliveredAt ? new Date(order.deliveredAt) : null;
  const deliveredWithinWindow =
    !!deliveredAt && !Number.isNaN(deliveredAt.getTime()) &&
    Date.now() - deliveredAt.getTime() <= TIP_WINDOW_MS;
  const canTip = order.status === 'delivered' && hasDriver && tipCents === 0 && deliveredWithinWindow;

  // Receipt figures. `fee_components` (cents) is authoritative when the backend
  // sent it; otherwise the persisted dollar columns are read straight off the
  // order. NOTHING is derived from a percentage of the total — `delivery_fee`
  // and `subtotal` are always emitted by the customer order formatter, so an
  // invented fee / tax row would be fabricated money on a receipt.
  const receiptTipCents = order.feeComponents ? order.feeComponents.tip_cents : tipCents;
  const receipt = order.feeComponents
    ? {
        subtotal: order.feeComponents.subtotal_cents / 100,
        deliveryFee: order.feeComponents.delivery_fee_cents / 100,
        discountAmount: (order.feeComponents.discount_cents ?? 0) / 100,
        // Stored order total — tip-EXCLUSIVE (the tip is a customer→driver
        // transfer). The shared items section adds the tip back for the
        // customer-facing grand total.
        total: order.feeComponents.total_cents / 100,
      }
    : {
        subtotal: typeof order.subtotal === 'number'
          ? order.subtotal
          : Math.max(0, order.total - (order.deliveryFee ?? 0)),
        deliveryFee: order.deliveryFee ?? 0,
        discountAmount: order.discountAmount ?? 0,
        total: order.total,
      };
  // ONE customer-facing total for this page: tip-inclusive, exactly what the
  // receipt below foots to. The header used to print the tip-exclusive
  // `order.total`, so a tipped order showed two different totals on one screen.
  const customerFacingTotal = receiptTipCents > 0 ? receipt.total + receiptTipCents / 100 : receipt.total;

  // Refund CTA gating: delivered only (the backend's rule — delivery is the
  // one point a payment is confirmed, so cancelled / failed orders aren't
  // refundable) AND no in-flight refund. The customer-facing API exposes the most
  // recent refund row; the OPEN pipeline (pending / under_review /
  // approved — the same set the backend's 409 guard uses) blocks a fresh
  // request, while a rejected row lets the customer retry.
  const refund = order.refund;
  const refundInFlight = isRefundInFlight(refund?.status);
  const canRequestRefund =
    order.status === 'delivered' && !refundInFlight;

  // Delivery-ETA band, computed exactly like the merchant adapter
  // (`apiOrderToDummy`): an in-flight order whose scheduled instant has passed
  // is late. Terminal statuses never read as breached.
  const scheduledAtDate = parseServerDate(order.scheduledAt);
  const etaBreached = !['delivered', 'failed', 'cancelled'].includes(rawStatus)
    && scheduledAtDate != null
    && scheduledAtDate.getTime() < Date.now();

  // First stop drives the recipient identity on single-stop orders — a blank
  // stop name/phone means "same as the customer", so the fallback chain matches
  // the merchant route card exactly.
  const firstStop = detail?.stops?.[0] ?? null;
  const recipientName = firstStop?.full_name?.trim() || customerName;
  const recipientPhone = firstStop?.phone?.trim() || customerPhone;
  // Address line on the "Your details" card — the order's own snapshot first.
  const customerCardAddress = orderCustomer?.address?.trim() || order.address;
  const dropoffWorkflow = firstStop?.dropoff_type
    ? DROPOFF_TYPE_LABELS[firstStop.dropoff_type as string] ?? String(firstStop.dropoff_type).replace(/_/g, ' ')
    : null;

  // Source — the SAME whitelist collapse the merchant adapter applies, so an
  // order reads the same channel on both pages. Rendered only when the order
  // actually carries an origin; we never print a default channel.
  const orderOrigin = detail?.order_origin ?? '';
  const orderSourceLabel = (() => {
    const key: OrderSource = (KNOWN_ORDER_SOURCES as readonly string[]).includes(orderOrigin)
      ? (orderOrigin as OrderSource)
      : (orderOrigin.startsWith('customer:') || orderOrigin === 'customer') ? 'customer' : 'web';
    const base = SOURCE_CONFIG[key]?.label ?? 'Web';
    if (key === 'customer' && orderOrigin.startsWith('customer:')) {
      const svc = orderOrigin.slice('customer:'.length).replace(/_/g, ' ');
      if (svc) return `${base} · ${svc}`;
    }
    return base;
  })();

  const pkg = detail?.package_details ?? null;

  const infoTiles: InfoTileItem[] = [
    // "Created" (not "Placed") to match the merchant order
    // detail's Order information grid.
    { label: 'Created', value: formatOrderStamp(detail?.created_at ?? order.date) },
    // A delivery speed means nothing on an order that is collected at the
    // store, so a pickup has no "Delivery type" tile.
    ...(isStorePickup
      ? []
      : [{ label: 'Delivery type', value: deliveryTypeLabel(order.deliveryTypeRaw) }]),
    // Persistent home for the scheduled slot — the ETA indicator above only
    // shows it while the delivery leg is live, so terminal and store-pickup
    // scheduled orders would otherwise never surface their chosen time. On a
    // pickup it is when the customer comes to collect.
    ...(order.scheduledAt
      ? [{ label: isStorePickup ? 'Pickup time' : 'Scheduled for', value: formatOrderStamp(order.scheduledAt) }]
      : []),
    // Read-only half of the merchant's FulfillmentEditor — the mode itself is
    // the customer's own choice, only changing it is merchant-scoped.
    { label: 'Fulfillment', value: isStorePickup ? FULFILLMENT_LABELS.store_pickup : FULFILLMENT_LABELS.takeaway },
    { label: 'Payment', value: PAYMENT_METHOD_LABELS[order.paymentMethod] },
    ...(order.paymentMethod === 'other' && detail?.payment_details
      ? [{ label: 'Payment details', value: detail.payment_details }]
      : []),
    { label: 'Priority', value: PRIORITY_LABELS[order.priority].label },
    // "Last updated" mirrors the merchant Order information
    // grid; omitted when the payload carries no updated_at.
    ...(detail?.updated_at
      ? [{ label: 'Last updated', value: formatOrderStamp(detail.updated_at) }]
      : []),
    ...(orderOrigin ? [{ label: 'Source', value: orderSourceLabel }] : []),
    // Only an *external* reference is worth a row — the create wizard mirrors
    // ref_id = order_number, which would just repeat the header.
    ...(detail?.ref_id && detail.ref_id.trim().toLowerCase() !== (order.orderNumber ?? '').trim().toLowerCase()
      ? [{ label: 'External ref', value: detail.ref_id }]
      : []),
    ...(typeof detail?.cod_amount === 'number' && detail.cod_amount > 0
      ? [{ label: 'COD amount', value: formatMoney(detail.cod_amount, merchantBrand.currency) }]
      : []),
    ...(order.deliveredAt
      ? [{ label: completedAtLabel, value: formatOrderStamp(order.deliveredAt) }]
      : []),
    // Distance + ETA from the same shared route source the live map's status
    // bar consumes (liveDistanceKm / liveEtaMinutes above) — the tile and the
    // map on this page can never disagree, and the formatters match every
    // other surface ("3.4 km" / "1h 30m"). Deliberately duplicated with the
    // map's status bar: the map is collapsed by default, so the figures need a
    // home in the grid too. Customer-only addition.
    ...(canTrack && liveDistanceKm != null && liveDistanceKm > 0
      ? [{ label: 'Distance', value: formatRouteDistance(liveDistanceKm, liveDistanceApproximate) }]
      : []),
    ...(canTrack && liveEtaMinutes != null && liveEtaMinutes > 0
      ? [{ label: 'ETA', value: `~${formatRouteDuration(liveEtaMinutes)}` }]
      : []),
    // Total intentionally omitted here — it's shown in the
    // Items receipt below, so repeating it in this grid is redundant.
  ];

  const refreshDetail = () => setRefreshKey((k) => k + 1);
  // The dedicated tracking page was removed — "Track" opens the full-screen
  // live tracking map overlay on this page.
  const goToTracking = () => setShowTrackMap(true);
  const goBack = () => navigate('/customer/dashboard/orders');
  const handlePrintReceipt = async () => {
    try {
      const data = customerOrderToInvoiceData(
        order,
        merchantBrand,
        {
          name: customerName,
          email: customerEmail,
          phone: customerPhone,
          address: orderCustomer?.address?.trim() || order.address,
        },
        {
          subtotal: receipt.subtotal,
          deliveryFee: receipt.deliveryFee,
          total: receipt.total,
          createdAt: detail?.created_at,
        },
      );
      await printInvoices([data]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to open the print window.', 'error');
    }
  };

  return (
    <div className="dashboard-page min-h-screen">
      <div className="order-detail-modal-shell bg-white w-full overflow-hidden flex flex-col rounded-2xl border border-gray-100 shadow-sm">
        {/* Header bar — mirrors the merchant OrderDetailModal HeaderBar
            (back arrow + order number + status pill + store-pickup badge +
            delivery type + total subline on the left, actions on the right).
            Merchant-only actions (Edit / Duplicate / Print shipping label)
            are intentionally omitted: each one mutates the order or allocates
            a carrier label. */}
        <div className="border-b px-5 lg:px-6 py-3.5 flex items-center justify-between shrink-0 transition-colors shadow-sm bg-white/95 border-gray-100">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={goBack}
              className="rounded-lg p-1.5 text-gray-400 transition-all hover:bg-gray-100 hover:text-gray-600"
              aria-label="Back to orders"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
            </button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                {/* Opt out of the sentence-case DOM pass — it lowercases the
                    tenant prefix (`#ALEX-0017` → `#alex-0017`). */}
                <h2 className="whitespace-nowrap text-[15px] font-semibold text-gray-900" data-no-sentence-case="true">{order.orderNumber}</h2>
                {/* Canonical shared pill — colour AND label both derive from
                    the same granular backend status, so the detail header
                    reads exactly like the merchant order detail (previously
                    the colour keyed off the collapsed UI status while the
                    label used rawStatus, so the two could disagree). */}
                <StatusBadge status={rawStatus} size="order" storePickup={isStorePickup} />
                {isStorePickup && <StorePickupBadge />}
                {order.placedByStore && <PlacedByStoreBadge />}
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-[11px] text-gray-500">{deliveryTypeLabel(order.deliveryTypeRaw)}</span>
                <span className="text-gray-300">&middot;</span>
                {/* Tip-INCLUSIVE, matching the receipt below — the customer
                    total is what they actually paid, on every surface. */}
                <span className="text-[11px] font-semibold text-gray-700">{formatMoney(customerFacingTotal, merchantBrand.currency)}</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {/* Print receipt — the same client-side invoice renderer the
                merchant prints from, fed by the order's own figures. Labelled
                "receipt", not "invoice": an invoice issued by the buyer would
                be the wrong artifact. */}
            <button onClick={() => { void handlePrintReceipt(); }} className="p-2.5 text-gray-500 border border-gray-200 rounded-lg hover:bg-gray-50 transition-all" title="Print receipt" aria-label="Print receipt">
              <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
            </button>
            {/* Same chat-bubble support glyph as the merchant order-detail
                header — opens the support page's create dialog pre-filled
                with this order's reference. */}
            <button onClick={() => navigate(`/customer/dashboard/support?new=1&order=${encodeURIComponent(order.orderNumber)}`)} className="p-2.5 text-gray-500 border border-gray-200 rounded-lg hover:bg-gray-50 transition-all" title="Report issue" aria-label="Report issue with this order">
              <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h8M8 14h5m-9 6l3.11-3.11a2 2 0 011.414-.586H19a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2h.586a2 2 0 011.414.586L10 20z" /></svg>
            </button>
            <div className="w-px h-6 bg-gray-200 mx-0.5" />
            <button onClick={goBack} aria-label="Close" className="p-2.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-all">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
        </div>

        {/* Two-column body — same grid template as the merchant
            OrderDetailModal in `variant="page"` mode. Left column
            scrolls; right rail keeps the persistent stepper / quick
            actions / tracking link visible at typical desktop sizes. */}
        <div className="grid flex-1 min-h-0 grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(26rem,30rem)]">
          {/* Left column — mirrors the merchant OrderDetailModal layout:
              a 3-up summary row at the top (Route / Driver / Your
              details), the collapsible delivery-route map, recipient +
              stops, terminal banners, then the "Order information" grid,
              tags, notes, parcel, items and proof of delivery. Card
              styling, spacing and breakpoints are the merchant's — only
              the content is trimmed to fields the customer should see. */}
          <div className="min-w-0 overflow-y-auto bg-white">
            <div className="p-5 lg:p-6 space-y-4">
              {/* Top summary cards — three across from tablet width up,
                  matching the merchant grid; stacked on a phone, where three
                  columns cut every name and address short. */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <OrderRouteCard
                  storePickup={isStorePickup}
                  pickupName={merchantBrand.name || 'Pickup'}
                  pickupAddress={order.pickupAddress}
                  recipientName={recipientName}
                  recipientPhone={recipientPhone}
                  dropoffAddress={firstStop?.address?.trim() || order.address}
                  dropoffWorkflow={dropoffWorkflow}
                  proofRequired={firstStop?.proof_required}
                  collectorName={customerName}
                />

                {/* Driver card. Store pickup is collected at the store — no
                    driver ever gets assigned — so it renders the settled
                    "Fulfillment" card instead of a permanent "Not assigned",
                    exactly like the merchant DriverCard. */}
                {isStorePickup && !order.driver ? (
                  <div className="bg-emerald-50 rounded-xl p-3">
                    <p className="text-[10px] font-semibold text-emerald-600 tracking-wider mb-2">Fulfillment</p>
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center shrink-0">
                        <svg className="w-4 h-4 text-emerald-600" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 9.5L12 3l9 6.5M5 10v9a1 1 0 001 1h12a1 1 0 001-1v-9" /><path strokeLinecap="round" strokeLinejoin="round" d="M9 20v-6h6v6" /></svg>
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold text-gray-900">Store pickup</p>
                        <p className="text-[10px] text-gray-500 mt-0.5">No driver — collected at the store</p>
                      </div>
                    </div>
                  </div>
                ) : !order.driver ? (
                  <div className="bg-gray-50 rounded-xl p-3">
                    <p className="text-[10px] font-semibold text-gray-400 tracking-wider mb-2">Driver</p>
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center shrink-0">
                        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                      </div>
                      <div>
                        <p className="text-[11px] text-gray-500">Not assigned</p>
                      </div>
                    </div>
                  </div>
                ) : (
                  // Whole card is the link target, matching the merchant
                  // DriverCard. Merchant-only bits stay out: the presence dot
                  // (workforce shift state), the on-time / active-orders KPIs,
                  // and Reassign (a dispatch mutation).
                  <div
                    onClick={driverInfo?.id != null ? () => navigate(`/customer/dashboard/drivers/${driverInfo.id}`) : undefined}
                    className={driverInfo?.id != null
                      ? 'bg-gray-50 rounded-xl p-3 cursor-pointer hover:bg-gray-100 transition-colors group'
                      : 'bg-gray-50 rounded-xl p-3'}
                    title={driverInfo?.id != null ? `View ${order.driver}'s profile` : undefined}
                  >
                    <p className="text-[10px] font-semibold text-gray-400 tracking-wider mb-2">Driver</p>
                    <div className="flex items-center gap-2">
                      <div className="relative shrink-0">
                        <ProfileAvatar name={order.driver} avatar={driverInfo?.avatarUrl ?? null} size="sm" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] font-semibold text-gray-900 truncate group-hover:text-[#2548AB]" data-no-sentence-case="true">{order.driver}</p>
                        <p className="text-[10px] text-gray-500 truncate">
                          {driverInfo?.vehicle ? formatVehicle(driverInfo.vehicle) : 'Assigned'}
                        </p>
                      </div>
                      {canTrack && (
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); goToTracking(); }}
                          className="shrink-0 rounded-md border border-[#2548AB]/20 bg-white px-2 py-1 text-[10px] font-semibold text-[#2548AB] transition-colors hover:bg-[#2548AB]/5"
                        >
                          Track
                        </button>
                      )}
                    </div>
                    {driverInfo && (driverInfo.plate || driverInfo.rating != null) && (
                      <div className="flex items-center gap-3 mt-2 pt-2 border-t border-gray-200/50 text-[10px] text-gray-500">
                        {driverInfo.rating != null && (
                          driverInfo.rating > 0
                            ? <DriverRating rating={driverInfo.rating} />
                            : <span className="text-gray-400">No ratings yet</span>
                        )}
                        {driverInfo.plate && <span className="font-mono">{driverInfo.plate}</span>}
                      </div>
                    )}
                    {/* Call + Message the driver — the same order-scoped thread
                        the public tracking page and the driver app use, opened
                        here through the authenticated customer endpoints (the
                        portal session, no tracking token needed). Post-delivery
                        the thread is closed server-side and the panel renders
                        the read-only history. stopPropagation keeps the buttons
                        from triggering the card's driver-profile navigation. */}
                    <div className="mt-2 pt-2 border-t border-gray-200/50" onClick={(e) => e.stopPropagation()}>
                      <CallAndChatActions
                        orderId={order.id}
                        role="customer"
                        phoneNumber={driverInfo?.phone ?? null}
                        counterpartName={order.driver}
                        orderNumber={order.orderNumber}
                        calleeRole="driver"
                        avatarUrl={driverInfo?.avatarUrl ?? null}
                        variant="compact"
                        mobileOverlay
                      />
                    </div>
                    {/* The review THIS customer left for this delivery — distinct
                        from the driver's aggregate rating above. Read-only; the
                        one-time-submit rule lives in the backend. */}
                    {detail?.delivery_review && (
                      <div
                        className="mt-2 pt-2 border-t border-gray-200/50"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-between">
                          <p className="text-[10px] font-semibold text-gray-400 tracking-wider">Order review</p>
                          <span className="inline-flex items-center gap-0.5" aria-label={`${detail.delivery_review.rating} out of 5 stars`}>
                            {[1, 2, 3, 4, 5].map((n) => (
                              <svg key={n} width={11} height={11} viewBox="0 0 20 20" className={n <= Math.round(detail.delivery_review!.rating) ? 'text-amber-400' : 'text-gray-200'} fill="currentColor" aria-hidden="true">
                                <path d="M10 1.5l2.6 5.27 5.82.85-4.21 4.1.99 5.79L10 14.77l-5.2 2.73.99-5.79L1.58 7.62l5.82-.85L10 1.5z" />
                              </svg>
                            ))}
                          </span>
                        </div>
                        {detail.delivery_review.comment && (
                          <p className="mt-1 text-[11px] text-gray-700">{detail.delivery_review.comment}</p>
                        )}
                        {detail.delivery_review.tags.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {detail.delivery_review.tags.map((tag) => (
                              <span key={tag} className="rounded-full bg-white px-1.5 py-0.5 text-[9px] font-medium text-gray-600 ring-1 ring-gray-200">{tag}</span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Customer card — same markup as the merchant CustomerCard.
                    The label is DELIBERATELY "Your details" (second person, the
                    reader is the customer); don't "fix" it back to "Customer"
                    on a later parity pass. Merchant-only affordances (the CRM
                    click-through and the repeat-customer chip) stay out. */}
                <div className="bg-gray-50 rounded-xl p-3">
                  <p className="text-[10px] font-semibold text-gray-400 tracking-wider mb-2">Your details</p>
                  <div className="flex items-center gap-2">
                    <ProfileAvatar name={customerName} avatar={customerCardAvatar} size="sm" />
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-gray-900 truncate" data-no-sentence-case="true">{customerName}</p>
                      {customerEmail && <p className="text-[10px] text-gray-500 truncate">{customerEmail}</p>}
                      {customerPhone && <p className="text-[10px] text-gray-500">{customerPhone}</p>}
                    </div>
                  </div>
                  {/* The delivery address. A store pickup has none, so the row
                      (pin icon included) is left out rather than shown empty. */}
                  {customerCardAddress && (
                    <div className="mt-2 flex items-start gap-1.5">
                      <svg className="w-3 h-3 text-gray-400 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /></svg>
                      <p className="text-[10px] text-gray-500">{customerCardAddress}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Delivery route map — collapsed card with chevron
                  toggle, identical chrome to the merchant version.
                  Hidden when the order carries no usable coords, and for a
                  store pickup: there is no route, only the store. */}
              {deliveryMapProps && !isStorePickup && (
                <DeliveryRouteMap
                  mapCollapsed={mapCollapsed}
                  setMapCollapsed={setMapCollapsed}
                  deliveryMapProps={deliveryMapProps}
                />
              )}

              {/* Recipient — only when the delivery is going to someone else.
                  Same strip the merchant renders in this slot. */}
              <OrderRecipientStrip
                name={firstStop?.full_name ?? null}
                phone={firstStop?.phone ?? null}
                customerName={customerName}
                customerPhone={customerPhone}
                omitBlanks
              />

              {/* Multi-stop list — only renders when stops.length > 1.
                  Per-stop email is merchant-only (it can be a third party's),
                  so `showEmail` stays off here. */}
              <OrderStopsList
                stops={(detail?.stops ?? []).map((s) => ({
                  address: s.address,
                  fullName: s.full_name,
                  phone: s.phone,
                  notes: s.notes,
                  dropoffType: s.dropoff_type,
                  proofRequired: s.proof_required,
                  scheduledAt: s.scheduled_at ? formatOrderStamp(s.scheduled_at) : null,
                }))}
              />

              {order.status === 'cancelled' && (
                <CancelledBanner
                  reason={cancellationReason}
                  reasonLabel="Reason:"
                  cancelledAt={cancelledAtRaw}
                  cancelledByLabel={cancelledByLabel}
                  footerHint="You can reorder or contact support if this wasn't intended."
                />
              )}
              {rawStatus === 'failed' && (
                <FailedBanner reason={detail?.failure_reason} notes={detail?.failure_notes} />
              )}

              {/* Order information */}
              <InfoTileGrid heading="Order information" items={infoTiles} />

              {/* Tags — the store's operational labels plus the parcel
                  handling flags, READ-ONLY (the merchant's add/remove
                  affordances are theirs alone). Always rendered so the
                  column's card rhythm matches the merchant page. */}
              <OrderTagsSection
                tags={detail?.tags ?? []}
                readOnlyTags={(pkg?.handling ?? []).map(tagChipLabel)}
              />

              {/* Notes & instructions. Dispatch notes are ops-only (escalations,
                  customer-behaviour notes) and the "Notify customer" flag is a
                  merchant-internal toggle — both stay off here. A pickup order
                  carries the internal store-pickup marker in these fields; it
                  is removed, and a block left with nothing else isn't shown. */}
              <OrderNotesSection
                notes={stripStorePickupMarker(detail?.notes)}
                driverInstructions={stripStorePickupMarker(detail?.special_instructions)}
                dropoffNote={singleStopDropoffNote}
                pickupNote={detail?.pickup_notes}
                tags={detail?.tags ?? []}
                deliveryOptions={normalizeDeliveryOptions(detail?.delivery_options)}
                showDispatchNotes={false}
                showNotifyCustomerFlag={false}
              />

              {/* Parcel details — served from the SAME `orders.package_details`
                  column the merchant order detail reads, so both surfaces show
                  identical figures. Hidden when the order carried no metrics. */}
              <OrderParcelSection
                weightKg={pkg?.weight_kg}
                lengthCm={pkg?.length_cm}
                widthCm={pkg?.width_cm}
                heightCm={pkg?.height_cm}
                volumeL={pkg?.volume_l}
                packageType={pkg?.package_type}
                handling={pkg?.handling}
                hideWhenEmpty
              />

              {/* Items + receipt. `tipCents` is customer-only: it adds the
                  tip row and makes the grand total tip-inclusive. The
                  merchant passes none, so its total stays tip-exclusive.
                  `hasDriver` words that row: `Driver tip`, or plain `Tip` on
                  an order that carries one but has no driver.
                  No product deep-link — that destination is the merchant's
                  inventory record. */}
              <OrderItemsSection
                items={(order.itemsList ?? []).map((i) => ({
                  name: i.name,
                  quantity: i.quantity,
                  price: i.price ?? 0,
                  description: i.description,
                  image: i.image,
                }))}
                subtotal={receipt.subtotal}
                deliveryFee={receipt.deliveryFee}
                deliveryFeeBreakdown={order.deliveryFeeBreakdown ?? null}
                discountAmount={receipt.discountAmount}
                discountCode={order.discountCode}
                total={receipt.total}
                tipCents={receiptTipCents}
                hasDriver={hasDriver}
                deliveryTypeLabel={deliveryTypeLabel(order.deliveryTypeRaw)}
                // A pickup is not delivered: its zero delivery fee is no row.
                hideZeroDeliveryFee={isStorePickup}
                currency={merchantBrand.currency}
              />

              {/* Proof of delivery — same slot the merchant uses (bottom of the
                  left column), gated on the photo existing rather than on the
                  status, so an order with no proof (most store pickups) has no
                  such section at all. A pickup that does carry a photo was
                  collected, not delivered, and is titled to say so.
                  `openMode="lightbox"` is the better mobile affordance;
                  markup and classes are identical either way. */}
              {order.podPhotoUrl && (
                <ProofOfDeliverySection
                  photoUrl={order.podPhotoUrl}
                  title={proofOfHandoverLabel({ storePickup: isStorePickup })}
                  deliveredAtIso={order.deliveredAt}
                  deliveredLabel={completedAtLabel}
                  completedAtIso={detail?.pod_completed_at}
                  openMode="lightbox"
                />
              )}
            </div>
          </div>

          {/* Right rail — same chrome as the merchant RightRail: gradient
              background, status card up top, then tracking link / time
              tracking / recent events. Unlike the merchant it STACKS below
              `xl` instead of hiding: Quick actions, Track and Cancel are the
              customer's primary affordances and this audience is mobile-heavy,
              so the rail keeps its own scroll only at the desktop width where
              the two-column layout actually applies. */}
          <aside className="min-h-0 flex flex-col border-t xl:border-t-0 xl:border-l border-gray-100 bg-gradient-to-b from-slate-50 via-white to-white xl:overflow-hidden">
            <div className="flex-1 min-h-0 xl:overflow-y-auto p-4 space-y-4">
              {/* Delivery code — first in the rail, because it is the one
                  thing here the customer has to act on at the door. */}
              {detail?.delivery_code_required && (
                <DeliveryCodeCard
                  audience="customer"
                  code={detail.delivery_code}
                  confirmedAtIso={detail.delivery_code_confirmed_at}
                />
              )}

              {/* Order progress — the shared stepper, so the customer sees the
                  same nodes, connectors and labels the merchant does. A
                  CANCELLED order drops this card entirely — the header chip
                  and the main-column cancelled banner already carry the state,
                  mirroring the merchant rail's "2 places, not 4" rule — while
                  a failed delivery short-circuits to its own card. Heading
                  stays "Order progress": 'SLA' is internal ops vocabulary. */}
              {rawStatus === 'failed' ? (
                <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-4 shadow-sm">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-full bg-rose-100 flex items-center justify-center shrink-0">
                      <svg className="w-4 h-4 text-rose-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
                    </div>
                    <div className="flex-1">
                      <p className="text-[13px] font-semibold text-rose-800">Delivery failed</p>
                      {detail?.failure_reason && <p className="text-[12px] text-rose-600 mt-1">{detail.failure_reason}</p>}
                      {detail?.failure_notes && <p className="text-[11px] text-rose-500 mt-1 italic">{detail.failure_notes}</p>}
                    </div>
                  </div>
                </div>
              ) : rawStatus === 'cancelled' ? null : (
                <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-[13px] font-semibold text-gray-900">Order progress</h3>
                      <p className="mt-1 text-[11px] text-gray-500">
                        {isStorePickup
                          ? 'Collect your order at the store — we mark it picked up when you do.'
                          : 'Watch your delivery move through each stage.'}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3">
                    <OrderStatusStepper current={rawStatus} storePickup={isStorePickup} />
                  </div>
                  {/* No delivery leg when the customer collects. */}
                  {!isStorePickup && (
                    <div className="mt-3">
                      <DeliveryEtaIndicator
                        estimatedDelivery={order.scheduledAt}
                        status={rawStatus}
                        breached={etaBreached}
                        labels={{
                          heading: 'Scheduled delivery',
                          breached: 'Delayed',
                          atRisk: 'May be delayed',
                          onTrack: 'On time',
                        }}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Customer tracking link — same slot the merchant RightRail
                  places it in. The "Send to customer" mailto is merchant-only.
                  Hidden for store-pickup orders: there is no delivery leg to
                  track. Never silently vanishes — with no token yet it shows
                  the italic hint and disabled actions. */}
              {!isStorePickup && order.status !== 'cancelled' && (
                <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
                  <TrackingLinkSection
                    url={order.trackingUrl}
                    heading="Share tracking link"
                    subtitle="Anyone with this link can follow your delivery - no login needed."
                    showUrlPreview
                    showShareButton
                    compact
                  />
                </div>
              )}

              {/* Time tracking — same per-stage timeline the merchant + driver
                  see, so the customer can watch how long each stage took with
                  real timestamps (created → assigned → picked up → on the way
                  → delivered). Hidden once cancelled — the main-column banner
                  already carries the cancellation instant + actor + reason. */}
              {detail && !isStorePickup && rawStatus !== 'cancelled' && (
                <LifecycleTimeline
                  // Parse every stamp as UTC (never browser-local) so these rows
                  // agree with the "Created" tile, which reads the same
                  // created_at instant.
                  createdAt={parseServerDate(detail.created_at) ?? new Date(detail.created_at)}
                  assignedAt={parseServerDate(detail.assigned_at)}
                  pickedUpAt={parseServerDate(detail.picked_up_at)}
                  inTransitAt={parseServerDate(detail.in_transit_at)}
                  // Terminal stamp: delivered wins; otherwise the cancellation
                  // or failure instant, so a terminal order's last row shows
                  // WHEN it ended instead of "Time not recorded".
                  completedAt={parseServerDate(detail.delivered_at ?? detail.cancelled_at ?? detail.failed_at)}
                  status={detail.status}
                  cancelReason={detail.cancellation_reason}
                  failureReason={detail.failure_reason}
                  failureNotes={detail.failure_notes}
                  storePickup={isStorePickup}
                />
              )}

              {/* Recent events — mirrors the merchant order-detail "Recent
                  events" card (newest first, max 4, action + actor + stamp).
                  The merchant reads a server `timeline`; the customer payload
                  has no such array, so the list is derived from the SAME real
                  lifecycle timestamps the Time-tracking panel above renders —
                  no fabricated entries, and a stage with no stamp is omitted.
                  The card itself always renders, matching the merchant rail. */}
              {(() => {
                if (!detail) return null;
                const events: Array<{ id: string; action: string; actor: string; at: Date }> = [];
                const push = (id: string, action: string, actor: string, raw: string | null | undefined) => {
                  const at = parseServerDate(raw);
                  if (at) events.push({ id, action, actor, at });
                };
                push('created', 'Order created', 'You', detail.created_at);
                if (!isStorePickup) {
                  push('assigned', 'Driver assigned', driverInfo?.name ?? 'Driver', detail.assigned_at);
                }
                push('picked_up', isStorePickup ? 'Ready for pickup' : 'Picked up', isStorePickup ? 'Store' : driverInfo?.name ?? 'Driver', detail.picked_up_at);
                if (!isStorePickup) {
                  push('in_transit', 'On the way', driverInfo?.name ?? 'Driver', detail.in_transit_at);
                }
                push('delivered', isStorePickup ? 'Collected' : 'Delivered', isStorePickup ? 'You' : driverInfo?.name ?? 'Driver', detail.delivered_at);
                push('cancelled', 'Cancelled', cancelledByLabel ?? 'Store', detail.cancelled_at);
                const recent = [...events].sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, 4);
                return (
                  <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
                    <div className="flex items-center justify-between gap-3">
                      <h4 className="text-[13px] font-semibold text-gray-900">Recent events</h4>
                      <span className="text-[10px] text-gray-400">{events.length} events</span>
                    </div>
                    <div className="mt-3 space-y-2">
                      {recent.map((event) => (
                        <div key={event.id} className="rounded-xl bg-gray-50 p-3">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-[11px] font-semibold text-gray-900">{event.action}</p>
                            <span className="text-[10px] text-gray-400">{formatOrderStamp(event.at)}</span>
                          </div>
                          <p className="mt-0.5 text-[10px] text-gray-500">{event.actor}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* Quick actions — the customer's counterpart to the merchant
                  rail's status-advance block (every one of those is a
                  lifecycle mutation the backend scopes to merchant actors).
                  Card heading + button weight follow the rail idiom. The
                  refund button drops to full width when only it (or only the
                  pending pill) is showing. */}
              <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
                <h4 className="text-[13px] font-semibold text-gray-900">Quick actions</h4>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {/* Rate is a DRIVER review — pickup orders have no driver
                      to rate (the backend rejects it with "Order has no
                      assigned driver"), so the button never shows there. */}
                  {order.status === 'delivered' && !reviewSubmitted && !isStorePickup && (
                    <button
                      type="button"
                      onClick={() => setShowReviewModal(true)}
                      className="rounded-lg border border-amber-200 bg-amber-500 px-3 py-2 text-[12px] font-semibold text-white shadow-sm transition-all hover:bg-amber-600 flex items-center justify-center gap-1"
                    >
                      <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.951a1 1 0 00.95.69h4.152c.969 0 1.371 1.24.588 1.81l-3.36 2.44a1 1 0 00-.363 1.118l1.287 3.95c.3.921-.755 1.688-1.54 1.118l-3.36-2.44a1 1 0 00-1.175 0l-3.36 2.44c-.784.57-1.838-.197-1.538-1.118l1.285-3.95a1 1 0 00-.362-1.118l-3.36-2.44c-.785-.57-.38-1.81.588-1.81h4.153a1 1 0 00.95-.69l1.286-3.951z" />
                      </svg>
                      Rate
                    </button>
                  )}
                  {canReorder && (
                    <button
                      type="button"
                      onClick={() => navigate(`/customer/dashboard/orders?action=create&source=${encodeURIComponent(order.orderNumber)}`)}
                      className="rounded-lg border border-[#2548AB]/20 bg-[#2548AB] px-3 py-2 text-[12px] font-semibold text-white shadow-sm transition-all hover:bg-[#1e3d8f]"
                    >
                      Reorder
                    </button>
                  )}
                  {/* Track live — lives here beside Contact support (moved
                      out of the header). Shown only while the order is in
                      motion. */}
                  {canTrack && (
                    <button
                      type="button"
                      onClick={goToTracking}
                      className="flex items-center justify-center gap-1.5 rounded-lg border border-[#2548AB]/20 bg-[#2548AB] px-3 py-2 text-[12px] font-semibold text-white shadow-sm transition-all hover:bg-[#1e3d8f]"
                    >
                      <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0zM15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                      Track live
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => navigate(`/customer/dashboard/support?new=1&order=${encodeURIComponent(order.orderNumber)}`)}
                    className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-[12px] font-semibold text-gray-600 transition-all hover:bg-gray-50"
                  >
                    Contact support
                  </button>
                  {canCancel && (
                    <button
                      type="button"
                      onClick={() => setShowCancelModal(true)}
                      className="rounded-lg border border-red-200 bg-white px-3 py-2 text-[12px] font-semibold text-red-600 transition-all hover:bg-red-50"
                    >
                      Cancel order
                    </button>
                  )}
                  {refundInFlight && (
                    <span className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-700">
                      <svg className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      Refund pending review
                    </span>
                  )}
                  {canRequestRefund && (
                    <button
                      type="button"
                      onClick={() => setShowRefundModal(true)}
                      className="col-span-2 inline-flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-medium text-gray-500 underline-offset-2 transition-colors hover:text-[#2548AB] hover:underline"
                    >
                      Request a refund
                    </button>
                  )}
                </div>
              </div>

              {/* Tip CTA — only inside the 7-day window when no tip
                  has been recorded yet. */}
              {canTip && (
                <TipCallToAction order={order} onOpen={() => setShowTipModal(true)} />
              )}
            </div>
          </aside>
        </div>
      </div>

      {/* Full-screen live tracking map — opened by the My-orders "Track"
          button (?track=1) or the on-page "Track live" buttons. Never for a
          store pickup, which has no route to follow. */}
      {showTrackMap && deliveryMapProps && !isStorePickup && (
        <div className="fixed inset-0 z-[120] flex flex-col bg-white dark:bg-slate-900">
          <div className="flex shrink-0 items-center justify-between border-b border-gray-100 px-4 py-3 dark:border-slate-800">
            <div>
              <p className="text-[13px] font-bold text-gray-900 dark:text-slate-100">Tracking {order.orderNumber}</p>
              <p className="text-[11px] text-gray-500 dark:text-slate-400">Live delivery route</p>
            </div>
            <button
              type="button"
              onClick={() => setShowTrackMap(false)}
              aria-label="Close tracking map"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 text-gray-500 transition-colors hover:bg-gray-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
          <div className="min-h-0 flex-1">
            <DeliveryMap {...deliveryMapProps} hideHeader disableFullscreen />
          </div>
        </div>
      )}

      {/* Cancel confirmation modal */}
      {showCancelModal && (
        <CancelOrderModal
          reason={cancelReason}
          reasonCode={cancelReasonCode}
          paidFrom={order.paymentMethod === 'wallet' ? 'wallet' : order.paymentMethod === 'card' ? 'card' : undefined}
          submitting={cancelSubmitting}
          onReasonChange={setCancelReason}
          onReasonCodeChange={setCancelReasonCode}
          onConfirm={handleConfirmCancel}
          onClose={() => setShowCancelModal(false)}
        />
      )}

      {showTipModal && (
        <TipModal
          orderNumber={order.orderNumber}
          driverFirstName={order.driver ? order.driver.split(' ')[0] : null}
          onClose={() => setShowTipModal(false)}
          onSuccess={() => {
            setShowTipModal(false);
            showToast('Thanks - tip sent!', 'success');
            refreshDetail();
          }}
        />
      )}

      {showRefundModal && (
        <RefundRequestModal
          orderNumber={order.orderNumber}
          fullOrderTotalUsd={order.total}
          onClose={() => setShowRefundModal(false)}
          onSuccess={() => {
            setShowRefundModal(false);
            showToast("Refund requested - we'll follow up soon", 'success');
            refreshDetail();
          }}
        />
      )}

      {showReviewModal && (
        <CustomerOrderReviewModal
          order={order}
          onClose={() => setShowReviewModal(false)}
          onSubmitted={() => {
            setShowReviewModal(false);
            setReviewSubmitted(true);
            showToast('Thanks for your feedback!', 'success');
          }}
        />
      )}

      {toast && (
        <Toast message={toast.message} tone={toast.tone} onDismiss={() => setToast(null)} />
      )}
    </div>
  );
};

export default CustomerOrderDetailsView;
